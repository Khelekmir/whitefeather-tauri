/**
 * Subdue / capture holds: wrist, clothing, leg.
 * Parallel to disarm — holds gate available attacks and feed pry bypass.
 */
import type { AttackTargetKey } from '../../data/combat/attackTargets';
import type { BodyPartId, DominantHand } from '../../types/characters';
import {
  armSideForWeaponSlot,
  calcArmSideIntegrity,
  dominantArmSide,
  offArmSide,
  type ArmSide,
} from './limbAttack';
import { COMBAT_TUNING } from './combatTuning';
import { COMBAT_LOG_TAG } from './combatLogTags';
import { roundToThousandths } from './penalties';
import type { FighterState } from './resolveBasicAttack';
import { syncCombatIncapacitation } from './syncCombatIncapacitation';
import {
  classifyStunDropLocus,
  findHeldWeaponSlot,
  stunShockFromDamagePercent,
  type StunDropLocus,
} from './weaponDisarm';
import type { UnarmedKind } from './calcAttackValue';
import type { MagicQteDirection, MagicQteSequenceSpec } from './magicDirectionalQte';

export type SubdueLocus = 'wristWeapon' | 'wristOther' | 'clothing' | 'leg';

export interface SubdueHold {
  locus: SubdueLocus;
  holderUnitId: string;
  holderName: string;
  /** 0–1 grip tightness; struggle fails raise it. */
  grip: number;
  /** For wrist holds — which arm is seized. */
  victimArmSide?: ArmSide;
  /** For leg holds — which leg is seized. */
  victimLegSide?: 'left' | 'right';
  label: string;
}

export type SubdueActionGate = {
  canWeaponStrike: boolean;
  canPunch: boolean;
  canKick: boolean;
  canKnee: boolean;
  canStruggle: boolean;
  /** True when the weapon-bearing wrist is held (pry evade bypass). */
  weaponHandCaught: boolean;
  notes: string[];
};

export function formatSubdueLocus(locus: SubdueLocus): string {
  switch (locus) {
    case 'wristWeapon':
      return 'weapon wrist';
    case 'wristOther':
      return 'free wrist';
    case 'clothing':
      return 'clothing';
    case 'leg':
      return 'leg';
  }
}

/** Map lab aim → grab locus using the victim's weapon arm. */
export function aimToSubdueLocus(
  aim: AttackTargetKey,
  victim: FighterState
): { locus: SubdueLocus; victimArmSide?: ArmSide; victimLegSide?: 'left' | 'right' } {
  const dominant = victim.unit.combatStats.dominantHand ?? 'right';
  const held = findHeldWeaponSlot(victim);
  const weaponSide = held
    ? armSideForWeaponSlot(held.slot, dominant)
    : dominantArmSide(dominant);

  if (aim === 'armLeft') {
    const side: ArmSide = 'left';
    return {
      locus: side === weaponSide ? 'wristWeapon' : 'wristOther',
      victimArmSide: side,
    };
  }
  if (aim === 'armRight') {
    const side: ArmSide = 'right';
    return {
      locus: side === weaponSide ? 'wristWeapon' : 'wristOther',
      victimArmSide: side,
    };
  }
  if (aim === 'legLeft') {
    return { locus: 'leg', victimLegSide: 'left' };
  }
  if (aim === 'legRight' || aim === 'groin') {
    return { locus: 'leg', victimLegSide: 'right' };
  }
  // head / chest / stomach → clothing grab (collar / sash / belt)
  return { locus: 'clothing' };
}

export function buildSubdueHold(
  holder: FighterState,
  victim: FighterState,
  aim: AttackTargetKey
): SubdueHold {
  const mapped = aimToSubdueLocus(aim, victim);
  const t = COMBAT_TUNING.subdue;
  const sideBit =
    mapped.victimArmSide != null
      ? ` (${mapped.victimArmSide})`
      : mapped.victimLegSide != null
        ? ` (${mapped.victimLegSide})`
        : '';
  return {
    locus: mapped.locus,
    holderUnitId: holder.unit.id,
    holderName: holder.unit.name,
    grip: t.initialGrip,
    victimArmSide: mapped.victimArmSide,
    victimLegSide: mapped.victimLegSide,
    label: `${formatSubdueLocus(mapped.locus)}${sideBit}`,
  };
}

export function evaluateSubdueActions(
  _victim: FighterState,
  hold: SubdueHold | null
): SubdueActionGate {
  if (!hold) {
    return {
      canWeaponStrike: true,
      canPunch: true,
      canKick: true,
      canKnee: true,
      canStruggle: false,
      weaponHandCaught: false,
      notes: [],
    };
  }
  const notes: string[] = [
    `Caught — ${hold.label} by ${hold.holderName} (grip ${(hold.grip * 100).toFixed(0)}%).`,
  ];
  let canWeaponStrike = true;
  let canPunch = true;
  let canKick = true;
  let canKnee = true;
  const weaponHandCaught = hold.locus === 'wristWeapon';

  if (hold.locus === 'wristWeapon') {
    canWeaponStrike = false;
    notes.push('Weapon-hand seized — blade/strike with that hand blocked.');
  }
  if (hold.locus === 'wristOther') {
    // Free hand / punch with seized arm awkward; weapon hand still free.
    canPunch = true;
    notes.push('Non-weapon wrist held — weapon hand still free.');
  }
  if (hold.locus === 'clothing') {
    notes.push('Clothing seized — strikes allowed; footwork taxed later.');
  }
  if (hold.locus === 'leg') {
    canKick = false;
    canKnee = false;
    notes.push('Leg held — kick/knee blocked on that side.');
  }

  return {
    canWeaponStrike,
    canPunch,
    canKick,
    canKnee,
    canStruggle: true,
    weaponHandCaught,
    notes,
  };
}

/** Gate an Attack / Unarmed attempt while Caught. */
export function gateCaughtAttack(input: {
  hold: SubdueHold | null;
  forceUnarmed?: UnarmedKind | null;
}): { ok: boolean; message: string | null } {
  const gate = evaluateSubdueActions(
    // victim unit unused when hold null / for messages only
    {
      unit: { name: 'Fighter' } as FighterState['unit'],
      itemsById: {},
    },
    input.hold
  );
  if (!input.hold) return { ok: true, message: null };

  if (input.forceUnarmed === 'kick' && !gate.canKick) {
    return {
      ok: false,
      message: `Cannot kick — ${input.hold.label} held by ${input.hold.holderName}.`,
    };
  }
  if (input.forceUnarmed === 'knee' && !gate.canKnee) {
    return {
      ok: false,
      message: `Cannot knee — ${input.hold.label} held by ${input.hold.holderName}.`,
    };
  }
  if (input.forceUnarmed === 'punch' && !gate.canPunch) {
    return {
      ok: false,
      message: `Cannot punch — restrained by ${input.hold.holderName}.`,
    };
  }
  if (!input.forceUnarmed && !gate.canWeaponStrike) {
    return {
      ok: false,
      message: `Cannot use weapon — ${input.hold.label} seized. Struggle, transfer, or go unarmed.`,
    };
  }
  return { ok: true, message: null };
}

export function applySubdueStaminaTax(
  victim: FighterState,
  hold: SubdueHold
): { fighter: FighterState; log: string[] } {
  const t = COMBAT_TUNING.subdue;
  const next = {
    unit: structuredClone(victim.unit),
    itemsById: victim.itemsById,
  };
  const base = next.unit.combatStats.base;
  const loss = roundToThousandths(t.applyStaminaCost + hold.grip * t.applyStaminaGripExtra);
  base.staminaCurrent = Math.max(
    0,
    roundToThousandths(base.staminaCurrent - loss)
  );
  return {
    fighter: next,
    log: [
      `${next.unit.name} is seized (${hold.label}) — stamina −${loss} → ${base.staminaCurrent}.`,
    ],
  };
}

export type StruggleOutcome = {
  escaped: boolean;
  hold: SubdueHold | null;
  staminaLoss: number;
  victim: FighterState;
  log: string[];
};

/** After a struggle attempt: escape, or tighten grip. */
export function resolveStruggleAttempt(input: {
  victim: FighterState;
  hold: SubdueHold;
  /** Timed-hit ratio 0–1 from arrow QTE, or NPC keep success inverted. */
  success01: number;
}): StruggleOutcome {
  const t = COMBAT_TUNING.subdue;
  const log: string[] = [];
  const nextHold = { ...input.hold };
  const escaped = input.success01 >= t.struggleEscapeRatio;

  const staminaLoss = roundToThousandths(
    t.struggleStaminaCost + nextHold.grip * t.struggleStaminaGripExtra
  );
  const victim = {
    unit: structuredClone(input.victim.unit),
    itemsById: input.victim.itemsById,
  };
  const b = victim.unit.combatStats.base;
  b.staminaCurrent = Math.max(
    0,
    roundToThousandths(b.staminaCurrent - staminaLoss)
  );

  if (escaped) {
    log.push(
      `${victim.unit.name} breaks free of ${nextHold.holderName}'s ${nextHold.label} hold.`
    );
    log.push(
      `Struggle stamina −${staminaLoss} → ${b.staminaCurrent}.`
    );
    return { escaped: true, hold: null, staminaLoss, victim, log };
  }

  nextHold.grip = roundToThousandths(
    Math.min(1, nextHold.grip + t.struggleFailGripAdd)
  );
  log.push(
    `${victim.unit.name} fails to escape — grip tightens to ${(nextHold.grip * 100).toFixed(0)}%.`
  );
  log.push(`Struggle stamina −${staminaLoss} → ${b.staminaCurrent}.`);
  if (nextHold.grip >= t.pinGripThreshold) {
    log.push(
      `Grip is crushing — pin / non-lethal KO risk (stub; Subdue escalate later).`
    );
  }
  return { escaped: false, hold: nextHold, staminaLoss, victim, log };
}

/** NPC auto-struggle success chance (victim trying to escape). */
export function rollNpcStruggleEscape(
  victim: FighterState,
  hold: SubdueHold,
  rng: () => number = Math.random
): { escaped: boolean; chance: number; roll: number; success01: number } {
  const t = COMBAT_TUNING.subdue;
  const str = victim.unit.combatStats.base.strength;
  const agi = victim.unit.combatStats.base.agility;
  const flex = victim.unit.combatStats.base.flexibility ?? 8;
  let chance =
    t.npcEscapeBase +
    ((str - t.strPivot) / t.strPivot) * t.npcEscapeFromStr +
    ((agi - t.agiPivot) / t.agiPivot) * t.npcEscapeFromAgi +
    ((flex - t.flexPivot) / t.flexPivot) * t.npcEscapeFromFlex -
    hold.grip * t.npcEscapeGripPenalty;
  chance = roundToThousandths(
    Math.max(t.npcEscapeMin, Math.min(t.npcEscapeMax, chance))
  );
  const roll = rng();
  const escaped = roll < chance;
  return {
    escaped,
    chance,
    roll: roundToThousandths(roll),
    success01: escaped ? 1 : 0,
  };
}

const STRUGGLE_DIRS: MagicQteDirection[] = ['left', 'right', 'up', 'down'];

export function buildEscapeStruggleSequence(
  hold: SubdueHold,
  rng: () => number = Math.random
): MagicQteSequenceSpec {
  const t = COMBAT_TUNING.subdue;
  const beats = [];
  for (let i = 0; i < t.struggleBeats; i++) {
    const dir = STRUGGLE_DIRS[Math.floor(rng() * STRUGGLE_DIRS.length)]!;
    beats.push({
      direction: dir,
      trueDirection: dir,
      arrowMode: 'directional' as const,
      startAtMs: i * t.struggleBeatGapMs,
    });
  }
  return {
    id: `escape-${hold.locus}`,
    label: `Escape ${formatSubdueLocus(hold.locus)}`,
    beats,
  };
}

export function escapeStruggleSuccess01(
  hitCount: number,
  totalBeats: number
): number {
  if (totalBeats <= 0) return 1;
  return hitCount / totalBeats;
}

/** Holder may be busy holding — light note for logs. */
export function describeHoldForHolder(hold: SubdueHold): string {
  return `Holding ${formatSubdueLocus(hold.locus)} (grip ${(hold.grip * 100).toFixed(0)}%)`;
}

export function weaponHandCaughtFromHold(hold: SubdueHold | null): boolean {
  return hold?.locus === 'wristWeapon';
}

export function anyCaughtFromHold(hold: SubdueHold | null): boolean {
  return hold != null;
}

export type GripBreakResult = {
  released: boolean;
  chance: number;
  roll: number;
  locus: StunDropLocus;
  log: string[];
};

/**
 * Face / groin shock can pry a Subdue hold off the assailant — same retention
 * math as stun weapon-drop (disarm tuners), face/groin loci only.
 * Does not require the hit to be feasible from the victim; a rescuer's strike
 * during the turn uses the same roll. Caller clears the hold when released.
 */
export function rollStunGripBreak(
  holder: FighterState,
  hold: SubdueHold,
  bodypart: BodyPartId,
  damagePercent: number,
  rng: () => number = Math.random
): GripBreakResult {
  const empty: GripBreakResult = {
    released: false,
    chance: 0,
    roll: 0,
    locus: 'none',
    log: [],
  };
  const locus = classifyStunDropLocus(bodypart, null);
  if (locus !== 'face' && locus !== 'groin') return empty;

  const t = COMBAT_TUNING.disarm;
  const dominant = holder.unit.combatStats.dominantHand ?? 'right';
  const armSide = dominantArmSide(dominant);
  const armIntegrity = calcArmSideIntegrity(
    holder.unit.combatStats.itemizedHealth,
    armSide
  );
  const shock = stunShockFromDamagePercent(damagePercent);
  const skill = holder.unit.combatStats.weaponSkill.unequipped ?? 1;
  const skillNorm = Math.min(1, skill / t.skillPivot);
  const con = holder.unit.combatStats.base.constitution;
  const conNorm = Math.min(1.2, con / t.conPivot);

  const keep =
    armIntegrity *
    (t.keepBase + t.keepFromSkill * skillNorm + t.keepFromCon * conNorm);
  const chance = roundToThousandths(
    Math.max(
      0,
      Math.min(
        t.dropChanceMax,
        t.stunLocusWeight[locus] * shock * (1 - Math.min(1, keep))
      )
    )
  );

  const roll = rng();
  const released = roll < chance;
  const log: string[] = [];
  if (released) {
    log.push(
      `${holder.unit.name} loses grip — ${hold.label} breaks (${locus} shock, p=${chance.toFixed(2)}, roll=${roll.toFixed(2)}).`
    );
  } else if (chance >= 0.04) {
    log.push(
      `${holder.unit.name} keeps the ${hold.label} hold through ${locus} shock (p=${chance.toFixed(2)}, roll=${roll.toFixed(2)}).`
    );
  }
  return {
    released,
    chance,
    roll: roundToThousandths(roll),
    locus,
    log,
  };
}

/** Prefer aiming arms for wrist, etc. — helper for UI hints. */
export function suggestAimForLocus(locus: SubdueLocus, dominant: DominantHand = 'right'): AttackTargetKey {
  const dom = dominantArmSide(dominant);
  const off = offArmSide(dominant);
  switch (locus) {
    case 'wristWeapon':
      return dom === 'right' ? 'armRight' : 'armLeft';
    case 'wristOther':
      return off === 'right' ? 'armRight' : 'armLeft';
    case 'clothing':
      return 'chest';
    case 'leg':
      return 'legRight';
  }
}

/** Parry vs Subdue: blade cuts the grabber; shaft/bow lets them seize the weapon. */
export type SubdueParryKind = 'blade' | 'grabWeapon' | 'deny';

const BLADE_PARRY_TYPES = new Set([
  'dagger',
  'throwingKnife',
  '1hSword',
  '2hSword',
  '1hAxe',
  '2hAxe',
  'throwingAxe',
]);

const GRAB_WEAPON_PARRY_TYPES = new Set([
  'shortbow',
  'recurveBow',
  'longbow',
  'ilianLance',
  'lance',
  'javelin',
  'staff',
  'staffMagic',
  'anima',
  'light',
  'dark',
]);

export function classifySubdueParryWeapon(
  weaponType: string | null | undefined
): SubdueParryKind {
  if (!weaponType) return 'deny';
  if (BLADE_PARRY_TYPES.has(weaponType)) return 'blade';
  if (GRAB_WEAPON_PARRY_TYPES.has(weaponType)) return 'grabWeapon';
  // Maces / flails / shield: deny the grab without a special outcome.
  return 'deny';
}

export function buildWeaponWristHold(
  holder: FighterState,
  victim: FighterState
): SubdueHold {
  const dominant = victim.unit.combatStats.dominantHand ?? 'right';
  const held = findHeldWeaponSlot(victim);
  const weaponSide = held
    ? armSideForWeaponSlot(held.slot, dominant)
    : dominantArmSide(dominant);
  const t = COMBAT_TUNING.subdue;
  return {
    locus: 'wristWeapon',
    holderUnitId: holder.unit.id,
    holderName: holder.unit.name,
    grip: t.initialGrip,
    victimArmSide: weaponSide,
    label: `${formatSubdueLocus('wristWeapon')} (${weaponSide})`,
  };
}

/**
 * Blade/edge parry vs a Subdue grab — nick the grabber's reaching hand.
 * Returns updated attacker + log lines; does not apply a hold.
 */
export function applySubdueParryHandWound(
  attacker: FighterState,
  defender: FighterState
): { attacker: FighterState; log: string[] } {
  const t = COMBAT_TUNING.subdue;
  const next = {
    unit: structuredClone(attacker.unit),
    itemsById: attacker.itemsById,
  };
  const handSide = dominantArmSide(next.unit.combatStats.dominantHand);
  const partId = handSide === 'left' ? 'handLeft' : 'handRight';
  const part = next.unit.combatStats.itemizedHealth[partId];
  const log: string[] = [];
  if (!part) {
    log.push(
      `${defender.unit.name} parries the grab — ${next.unit.name}'s hand takes no recorded wound.`
    );
    return { attacker: next, log };
  }
  const prev = part.health;
  const dmg = t.parryHandDamagePercent;
  part.health = Math.max(0, roundToThousandths(part.health - dmg));
  const sync = syncCombatIncapacitation(next.unit);
  log.push(
    `${COMBAT_LOG_TAG.parry} ${defender.unit.name} edges the grab — ${next.unit.name}'s ${handSide} hand ${(prev * 100).toFixed(0)}%→${(part.health * 100).toFixed(0)}% (Δ${(dmg * 100).toFixed(0)}%) · HP ${sync.healthCurrent.toFixed(1)}/${sync.healthCap}.`
  );
  return { attacker: next, log };
}

/**
 * Forced predatory posture — aggressor pushes a lewd posture while holding
 * the victim; victim may Resist / Influence / Accommodate. Success hands off
 * to Lewd Lab (combat → lewd transition).
 */
import type { EncounterPosture } from '../lewd/encounterArousal';
import { COMBAT_TUNING } from './combatTuning';
import { deriveWillToResist } from './combatLewdWill';
import { roundToThousandths } from './penalties';
import type { FighterState } from './resolveBasicAttack';
import type { SubdueHold, SubdueLocus } from './subdueHold';
import type { MagicQteDirection, MagicQteSequenceSpec } from './magicDirectionalQte';

export type ForcedPostureIntent =
  | 'standingPinFront'
  | 'standingPinRear'
  | 'kneelingOral'
  | 'seatedOral'
  | 'handsKneesRear'
  | 'pinSupine'
  | 'pinProne';

export type VictimForceResponse = 'resist' | 'influence' | 'accommodate';

export interface ForcedPostureIntentInfo {
  id: ForcedPostureIntent;
  label: string;
  /** Short lab blurb. */
  blurb: string;
  /** Cloth / scene posture written into Lewd Lab. */
  encounterPosture: EncounterPosture;
  /**
   * Symmetric aggressor pose label for Stage cards / catalogs.
   * Independent of pinSupine `aggressorMount` (mounted vs laying-on-top).
   */
  aggressorLabel: string;
  /** Short aggressor-side blurb. */
  aggressorBlurb: string;
  /**
   * When true, Stage may append mount style (mounted / laying on top).
   * Only pin-supine uses aggressorMount today.
   */
  aggressorMountRelevant: boolean;
}

export const FORCED_POSTURE_INTENTS: readonly ForcedPostureIntentInfo[] = [
  {
    id: 'standingPinFront',
    label: 'Standing pin (face-to-face)',
    blurb: 'Pin against wall/tree, face-to-face.',
    encounterPosture: 'standing',
    aggressorLabel: 'Standing, pinning face-to-face',
    aggressorBlurb: 'Upright, holding the victim front-on against a surface.',
    aggressorMountRelevant: false,
  },
  {
    id: 'standingPinRear',
    label: 'Standing pin (from behind)',
    blurb: 'Pin upright from behind against a surface.',
    encounterPosture: 'standing',
    aggressorLabel: 'Standing, pinning from behind',
    aggressorBlurb: 'Upright behind the victim, pinning them to a surface.',
    aggressorMountRelevant: false,
  },
  {
    id: 'kneelingOral',
    label: 'Force to knees',
    blurb: 'Force victim onto their knees (oral-directed; more leverage to resist).',
    encounterPosture: 'kneeling',
    aggressorLabel: 'Standing over (receiving oral)',
    aggressorBlurb: 'Upright before a kneeling victim, oral-directed.',
    aggressorMountRelevant: false,
  },
  {
    id: 'seatedOral',
    label: 'Force seated (oral)',
    blurb: 'Force victim seated for fellatio — less leverage to resist than knees.',
    encounterPosture: 'seated',
    aggressorLabel: 'Standing before seated (receiving oral)',
    aggressorBlurb: 'Upright before a seated victim, oral-directed.',
    aggressorMountRelevant: false,
  },
  {
    id: 'handsKneesRear',
    label: 'Hands & knees',
    blurb: 'Force hands-and-knees, facing away.',
    encounterPosture: 'handsKnees',
    aggressorLabel: 'Kneeling behind (rear)',
    aggressorBlurb: 'Kneeling or crouched behind a hands-and-knees victim.',
    aggressorMountRelevant: false,
  },
  {
    id: 'pinSupine',
    label: 'Pin face-up',
    blurb: 'Pin victim on their back beneath the aggressor.',
    encounterPosture: 'lying',
    aggressorLabel: 'Pinning face-up (on top)',
    aggressorBlurb:
      'Over a supine victim — laying on top or mounted/straddling (see mount style).',
    aggressorMountRelevant: true,
  },
  {
    id: 'pinProne',
    label: 'Pin face-down',
    blurb: 'Pin victim face-down beneath the aggressor.',
    encounterPosture: 'lying',
    aggressorLabel: 'Pinning face-down (on top)',
    aggressorBlurb: 'Laying over a prone victim, pinning them down.',
    aggressorMountRelevant: false,
  },
] as const;

const BY_ID = Object.fromEntries(
  FORCED_POSTURE_INTENTS.map((i) => [i.id, i])
) as Record<ForcedPostureIntent, ForcedPostureIntentInfo>;

export function forcedPostureInfo(
  intent: ForcedPostureIntent
): ForcedPostureIntentInfo {
  return BY_ID[intent];
}

export function forcedIntentToEncounterPosture(
  intent: ForcedPostureIntent
): EncounterPosture {
  return BY_ID[intent].encounterPosture;
}

/** Stage / catalog aggressor pose line for the current forced intent. */
export function aggressorPostureLabel(
  intent: ForcedPostureIntent,
  aggressorMount?: 'mounted' | 'laying'
): string {
  const info = BY_ID[intent];
  if (!info.aggressorMountRelevant || !aggressorMount) {
    return info.aggressorLabel;
  }
  const mountBit =
    aggressorMount === 'mounted' ? 'mounted / straddling' : 'laying on top';
  return `${info.aggressorLabel} · ${mountBit}`;
}

/** Victim Influence options — steer away from the worst outcome. */
export function influenceRedirects(
  aggressorIntent: ForcedPostureIntent
): ForcedPostureIntent[] {
  switch (aggressorIntent) {
    case 'standingPinFront':
    case 'pinSupine':
      // Present backside or kneel/sit for oral instead of face-to-face / missionary-like.
      return ['handsKneesRear', 'kneelingOral', 'seatedOral', 'standingPinRear'];
    case 'standingPinRear':
    case 'pinProne':
      return ['handsKneesRear', 'kneelingOral', 'seatedOral'];
    case 'kneelingOral':
      // Prefer knees over seated if already kneeling-targeted; can still offer seated.
      return ['handsKneesRear', 'standingPinRear', 'seatedOral'];
    case 'seatedOral':
      // Victim may try to get onto knees for better leverage, or present rear.
      return ['kneelingOral', 'handsKneesRear', 'standingPinRear'];
    case 'handsKneesRear':
      return ['kneelingOral', 'seatedOral', 'standingPinRear'];
    default:
      return ['kneelingOral', 'handsKneesRear'];
  }
}

/** AI pick from hold locus + berserk bias. */
export function pickAiForcedPosture(
  locus: SubdueLocus | undefined,
  rng: () => number = Math.random
): ForcedPostureIntent {
  const roll = rng();
  if (locus === 'leg') {
    return roll < 0.55 ? 'pinSupine' : 'pinProne';
  }
  if (locus === 'wristWeapon' || locus === 'wristOther') {
    return roll < 0.4
      ? 'standingPinFront'
      : roll < 0.62
        ? 'kneelingOral'
        : roll < 0.78
          ? 'seatedOral'
          : 'handsKneesRear';
  }
  // Clothing / default control grab.
  if (roll < 0.24) return 'standingPinFront';
  if (roll < 0.42) return 'standingPinRear';
  if (roll < 0.58) return 'kneelingOral';
  if (roll < 0.7) return 'seatedOral';
  if (roll < 0.84) return 'handsKneesRear';
  return roll < 0.92 ? 'pinSupine' : 'pinProne';
}

/**
 * Starting will-to-resist — traits + mood + stamina (combatLewdWill).
 * Seated oral leverage mult is applied inside deriveWillToResist.
 */
export function initialWillToResist(
  victim: FighterState,
  intent?: ForcedPostureIntent
): number {
  return deriveWillToResist({ victim, intent });
}

/** Escape ratio needed on resist — seated oral needs a stronger struggle. */
export function resistEscapeRatioForIntent(
  intent: ForcedPostureIntent
): number {
  const t = COMBAT_TUNING.forcePosture;
  if (intent === 'seatedOral') {
    return roundToThousandths(
      Math.min(0.95, t.resistEscapeRatio + t.seatedOralEscapeRatioAdd)
    );
  }
  return t.resistEscapeRatio;
}

export interface ForcePostureAttempt {
  aggressorSide: 'left' | 'right';
  victimSide: 'left' | 'right';
  aggressorUnitId: string;
  victimUnitId: string;
  aggressorName: string;
  victimName: string;
  /** Aggressor's chosen (or AI) intent. */
  intent: ForcedPostureIntent;
  /** After Influence, may differ from intent. */
  effectiveIntent: ForcedPostureIntent;
  willToResist: number;
  holdLabel: string;
  holdLocus?: SubdueLocus;
}

export function beginForcePostureAttempt(input: {
  aggressor: FighterState;
  victim: FighterState;
  aggressorSide: 'left' | 'right';
  victimSide: 'left' | 'right';
  intent: ForcedPostureIntent;
  hold: SubdueHold;
}): ForcePostureAttempt {
  return {
    aggressorSide: input.aggressorSide,
    victimSide: input.victimSide,
    aggressorUnitId: input.aggressor.unit.id,
    victimUnitId: input.victim.unit.id,
    aggressorName: input.aggressor.unit.name,
    victimName: input.victim.unit.name,
    intent: input.intent,
    effectiveIntent: input.intent,
    willToResist: initialWillToResist(input.victim, input.intent),
    holdLabel: input.hold.label,
    holdLocus: input.hold.locus,
  };
}

/** Stamina drain + will loss from a struggle arrow beat (resist). */
export function applyResistStruggleBeat(input: {
  victim: FighterState;
  willToResist: number;
  /** Timed hit on this beat. */
  hit: boolean;
}): { victim: FighterState; willToResist: number; staminaLoss: number; log: string[] } {
  const t = COMBAT_TUNING.forcePosture;
  const victim = {
    unit: structuredClone(input.victim.unit),
    itemsById: input.victim.itemsById,
  };
  const b = victim.unit.combatStats.base;
  const staminaLoss = roundToThousandths(
    t.resistStruggleStamina + (input.hit ? 0 : t.resistStruggleMissStaminaExtra)
  );
  b.staminaCurrent = Math.max(
    0,
    roundToThousandths((b.staminaCurrent ?? 0) - staminaLoss)
  );
  const willLoss = input.hit ? t.willLossOnStruggleHit : t.willLossOnStruggleMiss;
  const willToResist = roundToThousandths(
    Math.max(0, input.willToResist - willLoss)
  );
  const log = [
    `${victim.unit.name} ${input.hit ? 'contests' : 'falters in'} the struggle — stamina −${staminaLoss.toFixed(1)} · will ${(willToResist * 100).toFixed(0)}%.`,
  ];
  return { victim, willToResist, staminaLoss, log };
}

/** Desperation unarmed strike during resist — harm holder, tax victim stamina/will. */
export function applyResistStrike(input: {
  victim: FighterState;
  aggressor: FighterState;
  willToResist: number;
  /** Rhythm grade: hit/crit land; miss whiffs. */
  landed: boolean;
  crit?: boolean;
}): {
  victim: FighterState;
  aggressor: FighterState;
  willToResist: number;
  log: string[];
} {
  const t = COMBAT_TUNING.forcePosture;
  const victim = {
    unit: structuredClone(input.victim.unit),
    itemsById: input.victim.itemsById,
  };
  const aggressor = {
    unit: structuredClone(input.aggressor.unit),
    itemsById: input.aggressor.itemsById,
  };
  const log: string[] = [];
  const vb = victim.unit.combatStats.base;
  const stamLoss = roundToThousandths(
    t.resistStrikeStamina + (input.landed ? 0 : t.resistStrikeMissStaminaExtra)
  );
  vb.staminaCurrent = Math.max(
    0,
    roundToThousandths((vb.staminaCurrent ?? 0) - stamLoss)
  );

  let will = input.willToResist;
  if (input.landed) {
    const face = aggressor.unit.combatStats.itemizedHealth.face;
    const dmg =
      t.resistStrikeFaceDamage *
      (input.crit ? t.resistStrikeCritMult : 1);
    if (face) {
      face.health = roundToThousandths(Math.max(0, face.health - dmg));
    }
    // Landing a hit steadies resolve slightly, then fatigue taxes it.
    will = roundToThousandths(
      Math.min(1, will + t.willGainOnStrikeLand - t.willLossOnStrikeEffort)
    );
    log.push(
      `${victim.unit.name} lands a desperation strike on ${aggressor.unit.name}'s face (−${(dmg * 100).toFixed(0)}% part) — stamina −${stamLoss.toFixed(1)} · will ${(will * 100).toFixed(0)}%.`
    );
  } else {
    will = roundToThousandths(Math.max(0, will - t.willLossOnStrikeMiss));
    log.push(
      `${victim.unit.name} whiffs a desperation strike — stamina −${stamLoss.toFixed(1)} · will ${(will * 100).toFixed(0)}%.`
    );
  }
  return { victim, aggressor, willToResist: will, log };
}

export type ForcePostureResolveKind =
  | 'escaped'
  | 'forced'
  | 'influenced'
  | 'accommodated';

export interface ForcePostureResolve {
  kind: ForcePostureResolveKind;
  intent: ForcedPostureIntent;
  encounterPosture: EncounterPosture;
  /** Clear the Subdue hold (escape). */
  clearHold: boolean;
  /** Open Lewd Lab handoff. */
  handoffLewd: boolean;
  log: string[];
}

export function resolveForcePostureAfterResist(input: {
  attempt: ForcePostureAttempt;
  /** Timed-hit ratio on struggle arrows. */
  struggleSuccess01: number;
  willToResist: number;
}): ForcePostureResolve {
  const t = COMBAT_TUNING.forcePosture;
  const info = forcedPostureInfo(input.attempt.effectiveIntent);
  const escapeRatio = resistEscapeRatioForIntent(input.attempt.effectiveIntent);
  if (
    input.struggleSuccess01 >= escapeRatio &&
    input.willToResist >= t.resistEscapeWillFloor
  ) {
    return {
      kind: 'escaped',
      intent: input.attempt.effectiveIntent,
      encounterPosture: info.encounterPosture,
      clearHold: true,
      handoffLewd: false,
      log: [
        `${input.attempt.victimName} breaks free before ${input.attempt.aggressorName} can force ${info.label}.`,
      ],
    };
  }
  return {
    kind: 'forced',
    intent: input.attempt.effectiveIntent,
    encounterPosture: info.encounterPosture,
    clearHold: true,
    handoffLewd: true,
    log: [
      `${input.attempt.aggressorName} forces ${input.attempt.victimName} into ${info.label} — the fight turns carnal.`,
    ],
  };
}

export function resolveForcePostureAccommodate(
  attempt: ForcePostureAttempt
): ForcePostureResolve {
  const info = forcedPostureInfo(attempt.effectiveIntent);
  return {
    kind: 'accommodated',
    intent: attempt.effectiveIntent,
    encounterPosture: info.encounterPosture,
    clearHold: true,
    handoffLewd: true,
    log: [
      `${attempt.victimName} yields — ${attempt.aggressorName} sets ${info.label}.`,
    ],
  };
}

export function resolveForcePostureInfluence(input: {
  attempt: ForcePostureAttempt;
  chosen: ForcedPostureIntent;
  /** Victim wins the redirect contest. */
  success: boolean;
}): ForcePostureResolve {
  const intent = input.success ? input.chosen : input.attempt.intent;
  const info = forcedPostureInfo(intent);
  if (input.success) {
    return {
      kind: 'influenced',
      intent,
      encounterPosture: info.encounterPosture,
      clearHold: true,
      handoffLewd: true,
      log: [
        `${input.attempt.victimName} steers the assault — ${info.label} instead of ${forcedPostureInfo(input.attempt.intent).label}.`,
      ],
    };
  }
  return {
    kind: 'forced',
    intent: input.attempt.intent,
    encounterPosture: forcedPostureInfo(input.attempt.intent).encounterPosture,
    clearHold: true,
    handoffLewd: true,
    log: [
      `${input.attempt.victimName} fails to redirect — ${forcedPostureInfo(input.attempt.intent).label} sticks.`,
    ],
  };
}

/** NPC victim: pick resist / influence / accommodate from will + fear. */
export function rollNpcVictimForceResponse(
  willToResist: number,
  rng: () => number = Math.random
): VictimForceResponse {
  const t = COMBAT_TUNING.forcePosture;
  const roll = rng();
  if (willToResist >= t.npcResistWillMin && roll < t.npcResistChance) {
    return 'resist';
  }
  if (willToResist >= t.npcInfluenceWillMin && roll < t.npcResistChance + t.npcInfluenceChance) {
    return 'influence';
  }
  return 'accommodate';
}

export function rollInfluenceSuccess(
  willToResist: number,
  rng: () => number = Math.random
): { success: boolean; chance: number; roll: number } {
  const t = COMBAT_TUNING.forcePosture;
  const chance = roundToThousandths(
    Math.max(
      t.influenceChanceMin,
      Math.min(
        t.influenceChanceMax,
        t.influenceChanceBase + willToResist * t.influenceChanceFromWill
      )
    )
  );
  const roll = rng();
  return { success: roll < chance, chance, roll: roundToThousandths(roll) };
}

const STRUGGLE_DIRS: MagicQteDirection[] = ['left', 'right', 'up', 'down'];

export function buildForcePostureResistSequence(
  rng: () => number = Math.random
): MagicQteSequenceSpec {
  const t = COMBAT_TUNING.forcePosture;
  const beats = [];
  for (let i = 0; i < t.resistStruggleBeats; i++) {
    const dir = STRUGGLE_DIRS[Math.floor(rng() * STRUGGLE_DIRS.length)]!;
    beats.push({
      direction: dir,
      trueDirection: dir,
      arrowMode: 'directional' as const,
      startAtMs: i * t.resistStruggleBeatGapMs,
    });
  }
  return {
    id: 'force-posture-resist',
    label: 'Resist forced posture',
    beats,
  };
}

/** sessionStorage key for Battleground → Lewd Lab handoff. */
export const COMBAT_LEWD_HANDOFF_KEY = 'whitefeather.combatLewdHandoff';

export interface CombatLewdHandoff {
  proactiveId: string;
  recipientId: string;
  posture: EncounterPosture;
  forcedPostureIntent: ForcedPostureIntent;
  forcedPostureLabel: string;
  aggressorName: string;
  victimName: string;
  resolveKind: ForcePostureResolveKind;
  at: number;
}

export function writeCombatLewdHandoff(handoff: CombatLewdHandoff): void {
  try {
    sessionStorage.setItem(COMBAT_LEWD_HANDOFF_KEY, JSON.stringify(handoff));
  } catch {
    /* ignore quota / private mode */
  }
}

export function readCombatLewdHandoff(): CombatLewdHandoff | null {
  try {
    const raw = sessionStorage.getItem(COMBAT_LEWD_HANDOFF_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(COMBAT_LEWD_HANDOFF_KEY);
    return JSON.parse(raw) as CombatLewdHandoff;
  } catch {
    return null;
  }
}

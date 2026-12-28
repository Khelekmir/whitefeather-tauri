/**
 * Hit telegraph presentation + victim defend gates (ward / cover / twist / brace).
 */
import type {
  CombatLewdHitKind,
  CombatLewdHitTargetId,
  CombatLewdPendingIntent,
} from '../../data/combat/combatLewdActions';
import { presentationFacingForIntent } from '../../data/combat/combatLewdActions';
import type { BodyPartId, Unit as DetailedUnit } from '../../types/characters';
import type { ForcedPostureIntent } from './forcePosture';
import type { CombatLewdSession } from './combatLewdSession';
import type { MagicQteDirection } from './magicDirectionalQte';
import { COMBAT_TUNING } from './combatTuning';
import { roundToThousandths } from './penalties';
import { readVictimFear } from './combatLewdWill';

/** Coarse strike zones shown to a facing victim. */
export type HitGeneralArea = 'face' | 'upperBody' | 'lowerBody' | 'backside';

/** Rear guess-cover zones (wrong guess = ineffective). */
export type VictimCoverZone =
  | HitGeneralArea
  | 'headNeck'
  | 'groin';

export type VictimHitDefendId =
  | 'wardOffBlow'
  | 'cover'
  | 'lookBack'
  | 'twistAway'
  | 'brace'
  | 'cower'
  | 'plead'
  | 'desperateProposition';

/** Part health at/below this (or fracture/broken) is too hurt to ward/cover with that limb. */
export const ARM_SERIOUS_INJURY_HEALTH = 0.35;

/**
 * Map a coarse strike zone to the directional arrow the victim must match
 * when shielding a seen blow (or reading a spinning tip when blind).
 */
export function directionForHitArea(area: HitGeneralArea | VictimCoverZone): MagicQteDirection {
  switch (area) {
    case 'face':
    case 'headNeck':
      return 'up';
    case 'upperBody':
      return 'left';
    case 'lowerBody':
    case 'groin':
      return 'down';
    case 'backside':
      return 'right';
    default:
      return 'left';
  }
}

/** True when the victim can see the incoming blow (facing or already glanced). */
export function victimCanSeeIncomingBlow(input: {
  postureIntent: ForcedPostureIntent;
  hitAreaRevealed?: HitGeneralArea | null;
  /** Look-back as the defend itself counts as seeing. */
  defendId?: VictimHitDefendId;
}): boolean {
  if (input.defendId === 'lookBack') return true;
  if (victimFacingAggressor(input.postureIntent)) return true;
  return !!input.hitAreaRevealed;
}

/**
 * Chip hands (and later arms) from a successful shield. Flavor at first;
 * repeated blocks under a beating batter the chain and tank combat ability
 * via existing limbAttack / armSideUsable gates.
 */
export function applyShieldHandChip(
  unit: DetailedUnit,
  priorShieldCount: number
): { unit: DetailedUnit; log: string[]; nextShieldCount: number } {
  const t = COMBAT_TUNING.combatLewd;
  const next = structuredClone(unit) as DetailedUnit;
  const log: string[] = [];
  const count = priorShieldCount + 1;
  const handChip = t.shieldHandChipBase + t.shieldHandChipPerPrior * priorShieldCount;
  const arms = usableArmCount(unit);
  const sides: ('left' | 'right')[] =
    arms >= 2 ? ['left', 'right'] : armSideUsable(unit, 'left') ? ['left'] : ['right'];
  for (const side of sides) {
    const handId = side === 'left' ? 'handLeft' : 'handRight';
    const hand = next.combatStats.itemizedHealth[handId];
    if (!hand || hand.broken) continue;
    const before = hand.health;
    hand.health = roundToThousandths(Math.max(0, before - handChip));
    if (before - hand.health > 0.001) {
      log.push(
        `${unit.name}'s ${side} hand takes the blow (−${(handChip * 100).toFixed(0)}% hand).`
      );
    }
  }
  // Relentless shielding: after N blocks, lower arms bruise too.
  if (count >= t.shieldArmChipAfterBlocks) {
    const armChip = t.shieldArmChipBase;
    for (const side of sides) {
      const armId = side === 'left' ? 'lowerArmLeft' : 'lowerArmRight';
      const arm = next.combatStats.itemizedHealth[armId];
      if (!arm || arm.broken) continue;
      const before = arm.health;
      arm.health = roundToThousandths(Math.max(0, before - armChip));
      if (before - arm.health > 0.001) {
        log.push(
          `${unit.name}'s ${side} forearm batters (−${(armChip * 100).toFixed(0)}%).`
        );
      }
    }
  }
  if (count >= t.shieldBatteredThreshold) {
    log.push(
      `${unit.name}'s hands are battered from shielding — wards will suffer.`
    );
  }
  return { unit: next, log, nextShieldCount: count };
}

const LEFT_ARM_PARTS: BodyPartId[] = [
  'upperArmLeft',
  'lowerArmLeft',
  'handLeft',
];
const RIGHT_ARM_PARTS: BodyPartId[] = [
  'upperArmRight',
  'lowerArmRight',
  'handRight',
];

function partUnusable(unit: DetailedUnit, partId: BodyPartId): boolean {
  const part = unit.combatStats?.itemizedHealth?.[partId];
  if (!part) return false;
  if (part.broken || part.fracture) return true;
  return part.health <= ARM_SERIOUS_INJURY_HEALTH;
}

/** True when that arm/hand chain can still ward or cover. */
export function armSideUsable(
  unit: DetailedUnit,
  side: 'left' | 'right'
): boolean {
  const parts = side === 'left' ? LEFT_ARM_PARTS : RIGHT_ARM_PARTS;
  // Need the hand itself usable, and not both upper arm + wrist ruined.
  const hand = side === 'left' ? 'handLeft' : 'handRight';
  if (partUnusable(unit, hand)) return false;
  const chainHurt = parts.filter((p) => partUnusable(unit, p)).length;
  return chainHurt < 2;
}

export function usableArmCount(unit: DetailedUnit): 0 | 1 | 2 {
  const l = armSideUsable(unit, 'left');
  const r = armSideUsable(unit, 'right');
  if (l && r) return 2;
  if (l || r) return 1;
  return 0;
}

export function victimFacingAggressor(intent: ForcedPostureIntent): boolean {
  return presentationFacingForIntent(intent) === 'front';
}

export function generalAreaForHitTarget(
  target: CombatLewdHitTargetId
): HitGeneralArea {
  switch (target) {
    case 'head':
    case 'face':
      return 'face';
    case 'shoulders':
    case 'chest':
    case 'stomach':
      return 'upperBody';
    case 'groin':
    case 'innerThigh':
    case 'shin':
    case 'calves':
      return 'lowerBody';
    case 'backOfHead':
    case 'shouldersRear':
    case 'back':
    case 'buttock':
    case 'backOfThigh':
    case 'vulvaRear':
      return 'backside';
    default:
      return 'upperBody';
  }
}

export function formatHitGeneralAreaLabel(area: HitGeneralArea): string {
  switch (area) {
    case 'face':
      return 'face';
    case 'upperBody':
      return 'upper body';
    case 'lowerBody':
      return 'lower body';
    case 'backside':
      return 'backside';
  }
}

export function formatCoverZoneLabel(zone: VictimCoverZone): string {
  switch (zone) {
    case 'face':
      return 'face';
    case 'upperBody':
      return 'upper body';
    case 'lowerBody':
      return 'lower body';
    case 'backside':
      return 'backside';
    case 'headNeck':
      return 'head & neck';
    case 'groin':
      return 'groin';
  }
}

/** Act severity line — no specific target. */
export function hitActSeverityPhrase(
  hitKind: CombatLewdHitKind,
  aggressorSex: 'M' | 'F' | string
): string {
  const his = aggressorSex === 'F' ? 'her' : 'his';
  switch (hitKind) {
    case 'slap':
      return 'raises an open hand';
    case 'backhand':
      return `prepares to strike with the back of ${his} hand`;
    case 'scratch':
      return 'bares nails for a rake';
    case 'punch':
      return 'raises a closed fist';
    case 'kick':
      return 'prepares to kick';
  }
}

/**
 * Victim-visible telegraph. Facing victims also see a coarse body area;
 * rear / ground victims only see the act severity.
 */
export function formatVictimHitTelegraph(input: {
  intent: Extract<CombatLewdPendingIntent, { family: 'hit' }>;
  aggressorName: string;
  aggressorSex: 'M' | 'F' | string;
  postureIntent: ForcedPostureIntent;
  /** After successful Look back — show the revealed area even from rear. */
  revealedArea?: HitGeneralArea | null;
}): string {
  const act = hitActSeverityPhrase(input.intent.hitKind, input.aggressorSex);
  const facing = victimFacingAggressor(input.postureIntent);
  const area =
    input.revealedArea ??
    (facing ? generalAreaForHitTarget(input.intent.target) : null);
  if (!area) return `${input.aggressorName} ${act}.`;
  return `${input.aggressorName} ${act} — ${formatHitGeneralAreaLabel(area)}.`;
}

/** Aggressor menu / log label (keeps precise target for resolve). */
export function formatAggressorHitLabel(
  hitKindLabel: string,
  targetLabel: string
): string {
  return `${hitKindLabel} → ${targetLabel}`;
}

export function handsFreeForDefend(session: CombatLewdSession): boolean {
  return !session.handsRestrained;
}

export function canWardOrCover(input: {
  session: CombatLewdSession;
  victim: DetailedUnit;
}): { ok: boolean; reason?: string; arms: 0 | 1 | 2 } {
  const arms = usableArmCount(input.victim);
  if (!handsFreeForDefend(input.session)) {
    return { ok: false, reason: 'Hands restrained', arms };
  }
  if (arms <= 0) {
    return { ok: false, reason: 'Arms / hands too injured', arms };
  }
  return { ok: true, arms };
}

export interface VictimHitDefendChoice {
  id: VictimHitDefendId;
  label: string;
  blurb: string;
  available: boolean;
  reason?: string;
  /** Required for id === 'cover'. */
  coverZone?: VictimCoverZone;
}

export function listVictimHitDefendChoices(input: {
  session: CombatLewdSession;
  victim: DetailedUnit;
  pending: Extract<CombatLewdPendingIntent, { family: 'hit' }>;
}): VictimHitDefendChoice[] {
  const t = COMBAT_TUNING.combatLewd;
  const facing = victimFacingAggressor(input.session.intent);
  const gate = canWardOrCover({
    session: input.session,
    victim: input.victim,
  });
  const fear = readVictimFear(input.victim);
  const will = input.session.willToResist;
  const willDepleted = will <= 0.001;
  const fearBlocksWard = fear >= t.defendFearBlockWard;
  const area = generalAreaForHitTarget(input.pending.target);
  const revealed = input.session.hitAreaRevealed;
  const out: VictimHitDefendChoice[] = [];

  if (facing) {
    let wardReason = gate.reason;
    let wardOk = gate.ok;
    if (fearBlocksWard) {
      wardOk = false;
      wardReason = 'Too afraid to intercept';
    }
    out.push({
      id: 'wardOffBlow',
      label:
        gate.arms === 1 ? 'Ward off blow (one hand)' : 'Ward off blow',
      blurb:
        gate.arms === 1
          ? 'Hard directional QTE — intercept early. Stronger soften on hit/crit; miss flinches.'
          : 'Hard directional QTE — arrest the blow early. Stronger soften on hit/crit; miss flinches.',
      available: wardOk,
      reason: wardReason,
    });
    out.push({
      id: 'cover',
      label: `Cover ${formatHitGeneralAreaLabel(area)}`,
      blurb: `Easy timing square — shield the ${formatHitGeneralAreaLabel(area)} as it lands. Weaker soften than a ward; miss has no flinch spike.`,
      available: gate.ok && !willDepleted,
      reason: willDepleted
        ? 'No will left to cover'
        : gate.reason,
      coverZone: area,
    });
  } else {
    // Rear: no ward — cover / glance / twist / brace / plead paths.
    out.push({
      id: 'lookBack',
      label: 'Look back & cover',
      blurb:
        'Glance + directional cover — you see the line. Cover-tier soften; miss flinches.',
      available:
        !input.session.lookBackAttempted && !willDepleted,
      reason: willDepleted
        ? 'No will left to cover'
        : input.session.lookBackAttempted
          ? 'Already tried'
          : undefined,
    });
    const zones: { zone: VictimCoverZone; label: string; blurb: string }[] = [
      {
        zone: 'headNeck',
        label: 'Cover head & neck',
        blurb:
          'Blind directional cover — match the arrow for this guess. Wrong zone still eats the hit; miss has no flinch spike.',
      },
      {
        zone: 'backside',
        label: 'Cover backside',
        blurb:
          'Blind directional cover — match the arrow for this guess. Wrong zone still eats the hit; miss has no flinch spike.',
      },
      {
        zone: 'groin',
        label: 'Cover groin',
        blurb:
          'Blind directional cover — match the arrow for this guess. Wrong zone still eats the hit; miss has no flinch spike.',
      },
    ];
    for (const z of zones) {
      const known =
        !!revealed &&
        coverProtectsHit(z.zone, input.pending.target) &&
        generalAreaForHitTarget(input.pending.target) === revealed;
      out.push({
        id: 'cover',
        label: known ? `${z.label} (seen)` : z.label,
        blurb: known
          ? `Seen line — easy timing square cover. Weaker soften than a ward.`
          : z.blurb,
        available: gate.ok && !willDepleted,
        reason: willDepleted
          ? 'No will left to cover'
          : gate.reason,
        coverZone: z.zone,
      });
    }
  }

  out.push({
    id: 'twistAway',
    label: 'Twist away',
    blurb:
      'Wrench aside — struggle QTE; avoidance = arrows timed / beats.',
    available: !willDepleted,
    reason: willDepleted ? 'No will left to twist away' : undefined,
  });
  out.push({
    id: 'brace',
    label: 'Brace',
    blurb: 'Tense for the blow — less will lost, less fear gained.',
    available: true,
  });

  if (fear >= t.defendFearPleadMin) {
    out.push({
      id: 'plead',
      label: 'Plead',
      blurb:
        'Beg for reprieve — cools anger, or chips berserk rage while berserked (hesitation/reroll TBD). Hit still lands for now.',
      available: true,
    });
  }
  if (fear >= t.defendFearDesperateMin) {
    out.push({
      id: 'desperateProposition',
      label: 'Desperate proposition',
      blurb:
        'Plead and offer yourself — cools anger (or chips berserk), spikes arousal. Hesitation/reroll TBD. Hit still lands for now.',
      available: true,
    });
  }
  if (fear >= t.defendFearCowerMin && willDepleted) {
    out.push({
      id: 'cower',
      label: 'Cower',
      blurb: 'Curl in — nothing useful. The blow lands.',
      available: true,
    });
  }

  return out;
}

/**
 * Whether a cover zone protects the telegraphed hit target.
 * Facing zones (face / upper / lower) match the coarse area; rear guesses
 * (headNeck / backside / groin) key off the precise target.
 */
export function coverProtectsHit(
  zone: VictimCoverZone,
  target: CombatLewdHitTargetId
): boolean {
  const area = generalAreaForHitTarget(target);
  if (zone === 'face' || zone === 'upperBody' || zone === 'lowerBody') {
    return zone === area;
  }
  if (zone === 'headNeck') {
    return (
      target === 'backOfHead' ||
      target === 'head' ||
      target === 'face' ||
      target === 'shouldersRear'
    );
  }
  if (zone === 'backside') {
    return (
      target === 'buttock' || target === 'back' || target === 'backOfThigh'
    );
  }
  if (zone === 'groin') {
    return (
      target === 'vulvaRear' || target === 'groin' || target === 'innerThigh'
    );
  }
  return false;
}

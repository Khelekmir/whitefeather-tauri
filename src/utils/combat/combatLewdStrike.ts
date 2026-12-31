/**
 * Bridge: combat-lewd strikes → Battleground resolveBasicAttack (forceUnarmed).
 * Pins hit loci from lewd catalogs via hitRatioOverride; skips shield block rolls
 * (victim defend already resolved in the lewd beat).
 */
import type { AttackTargetKey } from '../../data/combat/attackTargets';
import {
  hitTargetInfo,
  type CombatLewdHitKind,
  type CombatLewdHitTargetId,
  type CombatLewdPresentationFacing,
} from '../../data/combat/combatLewdActions';
import type {
  VictimAttackId,
  VictimAttackTargetId,
} from '../../data/combat/combatLewdVictimActions';
import type { BodyPartId } from '../../types/characters';
import type { UnarmedKind } from './calcAttackValue';
import {
  resolveBasicAttack,
  type BasicAttackResult,
  type FighterState,
} from './resolveBasicAttack';

/** Map aggressor hit kind → unarmed weapon type. */
export function unarmedKindForLewdHit(kind: CombatLewdHitKind): UnarmedKind {
  switch (kind) {
    case 'slap':
      return 'slap';
    case 'backhand':
      return 'backhand';
    case 'scratch':
      return 'scratch';
    case 'punch':
      return 'punch';
    case 'kick':
      return 'kick';
  }
}

/** Map victim attack id → unarmed weapon type. */
export function unarmedKindForVictimAttack(id: VictimAttackId): UnarmedKind {
  switch (id) {
    case 'punch':
      return 'punch';
    case 'slap':
      return 'slap';
    case 'scratch':
      return 'scratch';
    case 'knee':
      return 'knee';
    case 'kick':
    case 'muleKick':
      return 'kick';
    case 'headbutt':
      return 'headbutt';
    case 'rearElbow':
      return 'elbow';
    case 'biteGenital':
      return 'bite';
  }
}

/** Coarse aim zone for Battleground tables from a concrete body part. */
export function aimZoneForBodyPart(part: BodyPartId): AttackTargetKey {
  switch (part) {
    case 'head':
    case 'face':
    case 'neck':
    case 'eyeLeft':
    case 'eyeRight':
    case 'earLeft':
    case 'earRight':
      return 'head';
    case 'shoulderLeft':
    case 'shoulderRight':
    case 'chestLeft':
    case 'chestRight':
    case 'upperArmLeft':
    case 'upperArmRight':
    case 'lowerArmLeft':
    case 'lowerArmRight':
    case 'handLeft':
    case 'handRight':
      return 'chest';
    case 'stomachUpper':
    case 'stomachLower':
    case 'obliqueLeft':
    case 'obliqueRight':
      return 'stomach';
    case 'groin':
      return 'groin';
    case 'hipLeft':
    case 'thighOuterLeft':
    case 'thighInnerLeft':
    case 'kneeLeft':
    case 'lowerLegLeft':
    case 'footLeft':
    case 'buttockLeft':
      return 'legLeft';
    case 'hipRight':
    case 'thighOuterRight':
    case 'thighInnerRight':
    case 'kneeRight':
    case 'lowerLegRight':
    case 'footRight':
    case 'buttockRight':
      return 'legRight';
    default:
      return 'chest';
  }
}

/** Equal-weight pin so pickBodyPartWithStance stays inside the lewd locus. */
export function hitRatioOverrideForParts(
  parts: readonly BodyPartId[]
): Partial<Record<BodyPartId, number>> {
  if (parts.length === 0) return { chestLeft: 1 };
  const w = 1 / parts.length;
  const out: Partial<Record<BodyPartId, number>> = {};
  for (const p of parts) {
    out[p] = (out[p] ?? 0) + w;
  }
  return out;
}

export function aimAndOverrideForParts(parts: readonly BodyPartId[]): {
  aim: AttackTargetKey;
  hitRatioOverride: Partial<Record<BodyPartId, number>>;
} {
  const primary = parts[0] ?? ('chestLeft' as BodyPartId);
  return {
    aim: aimZoneForBodyPart(primary),
    hitRatioOverride: hitRatioOverrideForParts(parts),
  };
}

/** Body parts for an aggressor hit target (facing-aware catalog). */
export function bodyPartsForLewdHitTarget(
  target: CombatLewdHitTargetId,
  facing: CombatLewdPresentationFacing = 'front'
): BodyPartId[] {
  const info = hitTargetInfo(target, facing);
  if (info) return [info.bodyPart];
  // Fallback when facing mismatches (rear id looked up as front, etc.).
  const rear = facing === 'front' ? hitTargetInfo(target, 'rear') : null;
  if (rear) return [rear.bodyPart];
  return ['face'];
}

export function resolveLewdUnarmedStrike(input: {
  attacker: FighterState;
  defender: FighterState;
  unarmedKind: UnarmedKind;
  /** Concrete parts to pin (lewd catalog locus). */
  parts: readonly BodyPartId[];
  crit?: boolean;
  rng?: () => number;
}): {
  result: BasicAttackResult;
  attacker: FighterState;
  defender: FighterState;
} {
  const { aim, hitRatioOverride } = aimAndOverrideForParts(input.parts);
  const result = resolveBasicAttack(input.attacker, input.defender, aim, {
    forceUnarmed: input.unarmedKind,
    hitRatioOverride,
    woundFear: false,
    blockOutcome: 'skip',
    skipStunDisarm: true,
    critMultiplier: input.crit ? 1.5 : 1,
    rng: input.rng,
  });
  return {
    result,
    attacker: result.attacker,
    defender: result.defender,
  };
}

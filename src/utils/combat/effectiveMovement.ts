/**
 * Effective tile movement — broken-leg caps (unless mounted).
 */
import type {
  BodyPartId,
  ItemizedHealth,
  Unit as DetailedUnit,
} from '../../types/characters';
import { COMBAT_TUNING } from './combatTuning';
import { highestTrauma } from './traumaFlags';

/** Weight-bearing chain — any `broken` trauma counts that leg as broken. */
export const LEG_LEFT_BREAK_PARTS: readonly BodyPartId[] = [
  'hipLeft',
  'thighOuterLeft',
  'thighInnerLeft',
  'kneeLeft',
  'lowerLegLeft',
  'footLeft',
] as const;

export const LEG_RIGHT_BREAK_PARTS: readonly BodyPartId[] = [
  'hipRight',
  'thighOuterRight',
  'thighInnerRight',
  'kneeRight',
  'lowerLegRight',
  'footRight',
] as const;

export function legChainBroken(
  itemized: ItemizedHealth,
  side: 'left' | 'right'
): boolean {
  const parts = side === 'left' ? LEG_LEFT_BREAK_PARTS : LEG_RIGHT_BREAK_PARTS;
  return parts.some((p) => highestTrauma(itemized[p]) === 'broken');
}

export interface BrokenLegStatus {
  leftBroken: boolean;
  rightBroken: boolean;
  brokenCount: 0 | 1 | 2;
  /** Unmounted + both legs broken — cannot support standing weight. */
  cannotStand: boolean;
  mounted: boolean;
  /** Cap applied (null if no cap / mounted). */
  movementCap: number | null;
}

export function assessBrokenLegs(
  unit: Pick<DetailedUnit, 'combatStats'>
): BrokenLegStatus {
  const itemized = unit.combatStats.itemizedHealth;
  const leftBroken = legChainBroken(itemized, 'left');
  const rightBroken = legChainBroken(itemized, 'right');
  const brokenCount = ((leftBroken ? 1 : 0) + (rightBroken ? 1 : 0)) as
    | 0
    | 1
    | 2;
  const mounted = !!unit.combatStats.mounted;
  const t = COMBAT_TUNING.brokenLegMovement;
  let movementCap: number | null = null;
  if (!mounted) {
    if (brokenCount >= 2) movementCap = t.twoLegCap;
    else if (brokenCount === 1) movementCap = t.oneLegCap;
  }
  return {
    leftBroken,
    rightBroken,
    brokenCount,
    cannotStand: !mounted && brokenCount >= 2,
    mounted,
    movementCap,
  };
}

/**
 * Map / encounter movement budget after broken-leg caps.
 * Does not mutate base.movement — read-only effective value.
 */
export function getEffectiveMovement(
  unit: Pick<DetailedUnit, 'combatStats'>
): number {
  const base = Math.max(0, unit.combatStats.base.movement ?? 0);
  const legs = assessBrokenLegs(unit);
  if (legs.movementCap == null) return base;
  return Math.min(base, legs.movementCap);
}

export interface CannotStandCombatMods {
  cannotStand: boolean;
  /** Multiplies attack value (standing leverage). 1 when standing / mounted. */
  attackMult: number;
  /** Multiplies attack period (slower cadence when downed). 1 when standing / mounted. */
  periodMult: number;
}

/** Offense mods when both legs are broken and the fighter is unmounted. */
export function getCannotStandCombatMods(
  unit: Pick<DetailedUnit, 'combatStats'>
): CannotStandCombatMods {
  const legs = assessBrokenLegs(unit);
  const t = COMBAT_TUNING.brokenLegMovement;
  if (!legs.cannotStand) {
    return { cannotStand: false, attackMult: 1, periodMult: 1 };
  }
  return {
    cannotStand: true,
    attackMult: t.cannotStandAttackMult,
    periodMult: t.cannotStandPeriodMult,
  };
}

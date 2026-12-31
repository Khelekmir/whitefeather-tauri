/**
 * BAC during a lewd act: mental warmth early, body numbness once drunk.
 * Warmth reuses the inhibition curve's raw01 (onset/gain), then restraint.
 * Numbness is the drink itself. Desire and the budget credit stay elsewhere.
 */

import type { Unit as DetailedUnit } from '../../types/characters';
import { alcoholInhibitionBreakdown } from './bacLewdInhibition';
import { LEWD_TUNING as T } from './lewdTuning';

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

export interface AlcoholLewdShape {
  bac: number;
  /** Inhibition curve before restraint. 0 until personal onset. */
  raw01: number;
  /** raw01 × restraint. May sit a little above 1 when restraint is low. */
  warmth01: number;
  /** 0 at 0.05% BAC, ~0.3 at 0.08, 1 by 0.15. */
  numb01: number;
}

/** 5 → 1. High restraint damps. Low restraint opens a little. */
export function restraintWarmthMult(restraint: number): number {
  const A = T.bond.alcoholArousal;
  const r = Number.isFinite(restraint) ? restraint : 5;
  if (r >= 5) {
    return Math.max(0.5, 1 - A.restraintDampPerPoint * (r - 5));
  }
  return Math.min(1.25, 1 + A.restraintOpenPerPoint * (5 - r));
}

export function alcoholLewdShape(
  unit: Pick<DetailedUnit, 'lewdStats' | 'socialStats'>
): AlcoholLewdShape {
  const bac = Math.max(0, unit.socialStats?.dynamic?.BAC ?? 0);
  const raw01 = unit.socialStats
    ? alcoholInhibitionBreakdown(unit).raw01
    : 0;
  const restraint = unit.socialStats?.static?.disposition?.restraint;
  const warmth01 =
    raw01 * restraintWarmthMult(restraint != null ? restraint : 5);
  const A = T.bond.alcoholArousal;
  const span = Math.max(0.01, A.numbFullBac - A.numbStartBac);
  const numb01 = clamp01((bac - A.numbStartBac) / span);
  return { bac, raw01, warmth01, numb01 };
}

/** Psych-gain multiplier. Sober is 1. */
export function alcoholPsychGainMult(warmth01: number): number {
  const w = Math.max(0, warmth01);
  return 1 + T.bond.alcoholArousal.psychGainAtFullWarmth * w;
}

/** needA multiplier. A full warmth eases about 8%. */
export function alcoholNeedEaseMult(warmth01: number): number {
  const w = Math.max(0, warmth01);
  return Math.max(
    0.85,
    1 - T.bond.alcoholArousal.needAEaseAtFullWarmth * w
  );
}

/** Act-embarrassment multiplier. Accidents keep sheet composure. */
export function alcoholEmbarrassmentMult(
  unit: Pick<DetailedUnit, 'lewdStats' | 'socialStats'>
): number {
  const w = alcoholLewdShape(unit).warmth01;
  return Math.max(
    0.6,
    1 - T.bond.alcoholArousal.embarrassmentEaseAtFullWarmth * w
  );
}

/** Touch landing. Sober is 1. */
export function alcoholPhysioMult(numb01: number): number {
  return 1 - T.bond.alcoholArousal.physioDampAtFullNumb * clamp01(numb01);
}

/** Edge accrue. Sober is 1. Full numb leaves under half. */
export function alcoholEdgeMult(numb01: number): number {
  return 1 - T.bond.alcoholArousal.edgeDampAtFullNumb * clamp01(numb01);
}

export function alcoholErectionRiseMult(numb01: number): number {
  return (
    1 - T.bond.alcoholArousal.erectionRiseDampAtFullNumb * clamp01(numb01)
  );
}

/** Firmness ceiling. Full numb caps near 0.5. */
export function alcoholErectionCap(numb01: number): number {
  return (
    1 - T.bond.alcoholArousal.erectionCapDropAtFullNumb * clamp01(numb01)
  );
}

export function alcoholSecretionMult(numb01: number): number {
  return 1 - T.bond.alcoholArousal.secretionDampAtFullNumb * clamp01(numb01);
}

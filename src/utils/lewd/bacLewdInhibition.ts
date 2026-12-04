/**
 * BAC → recipient intimacy-budget credit (inhibition relax).
 * Situational only — does not write Desire / desireHeat.
 */

import {
  parseTemperament,
  type TemperamentPrimary,
} from '../../data/social/temperaments';
import type { Unit as DetailedUnit } from '../../types/characters';
import { LEWD_TUNING as T } from './lewdTuning';

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

/** Temperament paint on alcohol inhibition credit (~0.8–1.25). */
export function temperamentAlcoholInhibitionMult(
  temperamentRaw: string
): number {
  const table = T.bond.alcoholInhibition.temperament;
  const t = parseTemperament(temperamentRaw);
  const p = table[t.primary as TemperamentPrimary] ?? 1;
  const s = table[t.secondary as TemperamentPrimary] ?? 1;
  const w = t.primaryWeight ?? 0.65;
  return Math.max(0.7, Math.min(1.35, p * w + s * (1 - w)));
}

export interface AlcoholInhibitionBreakdown {
  bac: number;
  onset: number;
  gain: number;
  excessBac: number;
  raw01: number;
  temperamentMult: number;
  /** Budget points added to intimacyBudgetFromBond. */
  credit: number;
}

/**
 * How much extra intimacy budget the recipient has from current BAC.
 * Uses personal onset/gain; temperament scales the result.
 */
export function alcoholInhibitionBudgetCredit(
  unit: Pick<DetailedUnit, 'lewdStats' | 'socialStats'>
): number {
  return alcoholInhibitionBreakdown(unit).credit;
}

export function alcoholInhibitionBreakdown(
  unit: Pick<DetailedUnit, 'lewdStats' | 'socialStats'>
): AlcoholInhibitionBreakdown {
  const A = T.bond.alcoholInhibition;
  const s = unit.lewdStats.static;
  const bac = Math.max(0, unit.socialStats.dynamic.BAC ?? 0);
  const onset =
    s.alcoholInhibitionOnsetBac != null &&
    Number.isFinite(s.alcoholInhibitionOnsetBac)
      ? s.alcoholInhibitionOnsetBac
      : 0.05;
  const gainRaw =
    s.alcoholInhibitionGain != null && Number.isFinite(s.alcoholInhibitionGain)
      ? s.alcoholInhibitionGain
      : 5;
  const gain = Math.max(0, Math.min(10, gainRaw));
  const excessBac = Math.max(0, bac - onset);
  const temper = temperamentAlcoholInhibitionMult(
    unit.socialStats.static.temperament
  );

  if (excessBac <= 1e-6 || gain <= 0 || A.maxCredit <= 0) {
    return {
      bac,
      onset,
      gain,
      excessBac: 0,
      raw01: 0,
      temperamentMult: temper,
      credit: 0,
    };
  }

  const raw01 = clamp01(
    1 - Math.exp(-A.curveK * excessBac * (gain / 5))
  );
  const credit = raw01 * A.maxCredit * temper;
  return {
    bac,
    onset,
    gain,
    excessBac,
    raw01,
    temperamentMult: temper,
    credit,
  };
}

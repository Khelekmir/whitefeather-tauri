/**
 * Bowel load beside satiety. Both sexes.
 * Food solids fill it. Time adds a slow basal. A private errand empties it.
 * This module does not import the pantry.
 */

import type { Unit as DetailedUnit } from '../../types/characters';
import { relieveBladder } from '../lewd/bodyWaterEvents';

export const BOWEL = {
  omittedFill01: 0.35,
  omittedHours: 8,
  basalPerHour: 0.02,
  /** First crossing notes stress and energy once. */
  noteAt: 0.72,
  residual: 0.06,
  stressOnNote: 4,
  energyOnNote: -3,
  urgeFrom: 0.55,
  urgeFull: 0.95,
} as const;

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function clamp100(n: number): number {
  return Math.max(0, Math.min(100, n));
}

function writeDynamic(
  unit: DetailedUnit,
  patch: Partial<DetailedUnit['socialStats']['dynamic']>
): DetailedUnit {
  if (!unit.socialStats) return unit;
  return {
    ...unit,
    socialStats: {
      ...unit.socialStats,
      dynamic: { ...unit.socialStats.dynamic, ...patch },
    },
  };
}

export function bowelFillFor(unit: DetailedUnit): number {
  const raw = unit.socialStats?.dynamic?.bowelFill01;
  if (raw == null || !Number.isFinite(raw)) return BOWEL.omittedFill01;
  return clamp01(raw);
}

export function hoursSinceBowel(unit: DetailedUnit): number {
  const raw = unit.socialStats?.dynamic?.hoursSinceBowel;
  if (raw == null || !Number.isFinite(raw)) return BOWEL.omittedHours;
  return Math.max(0, raw);
}

/** 0 under a comfortable load, 1 when they need to go. Display only. */
export function bowelUrge01(unit: DetailedUnit): number {
  const fill = bowelFillFor(unit);
  if (fill <= BOWEL.urgeFrom) return 0;
  return clamp01((fill - BOWEL.urgeFrom) / (BOWEL.urgeFull - BOWEL.urgeFrom));
}

/**
 * Basal rise and the hours clock.
 * The first time fill reaches the note line, stress and energy move once.
 */
export function advanceBowel(unit: DetailedUnit, hours: number): DetailedUnit {
  if (!(hours > 0) || !unit.socialStats) return unit;
  const before = bowelFillFor(unit);
  const fill = clamp01(before + hours * BOWEL.basalPerHour);
  const since = hoursSinceBowel(unit) + hours;
  const dyn = unit.socialStats.dynamic;
  let noted = Boolean(dyn.bowelNoted);
  let stress = dyn.stress ?? 30;
  let energy = dyn.energy ?? 70;
  if (!noted && fill >= BOWEL.noteAt && before < BOWEL.noteAt) {
    noted = true;
    stress = clamp100(stress + BOWEL.stressOnNote);
    energy = clamp100(energy + BOWEL.energyOnNote);
  }
  return writeDynamic(unit, {
    bowelFill01: fill,
    hoursSinceBowel: since,
    bowelNoted: noted,
    stress,
    energy,
  });
}

/**
 * Solids from one bite. A watery bite counts for less.
 * A bite with no satiety adds nothing.
 */
export function loadBowelFromBite(
  unit: DetailedUnit,
  satietyGain: number,
  hydrationGain: number
): DetailedUnit {
  if (!(satietyGain > 0) || !unit.socialStats) return unit;
  const hydration = Math.max(0, hydrationGain);
  const share = satietyGain / (satietyGain + hydration);
  const fill = clamp01(bowelFillFor(unit) + satietyGain * share);
  return writeDynamic(unit, { bowelFill01: fill });
}

/** Private errand. Leaves a small residual and clears the note. */
export function emptyBowel(
  unit: DetailedUnit,
  opts?: { alsoBladder?: boolean }
): DetailedUnit {
  let next = writeDynamic(unit, {
    bowelFill01: BOWEL.residual,
    hoursSinceBowel: 0,
    bowelNoted: false,
  });
  if (opts?.alsoBladder) next = relieveBladder(next).unit;
  return next;
}

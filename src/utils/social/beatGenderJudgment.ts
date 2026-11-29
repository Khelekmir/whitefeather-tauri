/**
 * Gender-coded competence judgment for formulaic beats.
 * Beat genderCode (−1 fem … +1 masc) × performer sex.
 */

import { BEAT_FORMULA_TUNING as T } from '../../data/social/beatFeelMatrices';
import type { Unit as DetailedUnit } from '../../types/characters';

/** +1 masculine signal, −1 feminine (from binary sex). */
export function sexMascSignal(unit: DetailedUnit): number {
  return unit.sex === 'M' ? 1 : -1;
}

/**
 * 0 = fully out-of-lane for this beat’s genderCode, 1 = fully in-lane.
 * Neutral genderCode → ~0.5 for everyone.
 */
export function inLaneExpect(unit: DetailedUnit, genderCode: number): number {
  const code = Math.max(-1, Math.min(1, genderCode));
  const align = sexMascSignal(unit) * code; // −1…+1
  return (align + 1) / 2;
}

/** Opposite binary sex. */
export function isOppositeSex(a: DetailedUnit, b: DetailedUnit): boolean {
  return a.sex !== b.sex;
}

/**
 * Scale failure / shortfall judgment: in-lane failures sting more;
 * out-of-lane (woman on masc / man on fem) judged softer.
 */
export function genderFailureJudgeMult(
  unit: DetailedUnit,
  genderCode: number
): number {
  const lane = inLaneExpect(unit, genderCode);
  return T.genderSoftJudgeFloor + (1 - T.genderSoftJudgeFloor) * lane;
}

/**
 * Extra impressiveness when succeeding out-of-lane (cross-coded excellence).
 * Returns a 0+ addend for crossSuccess felt (not a mult).
 */
export function genderCrossSuccessFelt(
  unit: DetailedUnit,
  genderCode: number,
  quality: number
): number {
  const outOfLane = 1 - inLaneExpect(unit, genderCode);
  const q = Math.max(0, Math.min(1, quality));
  return outOfLane * q * T.genderCrossSuccessGain;
}

/**
 * Self-image hit when outclassed in-lane by opposite sex.
 * Waived when `prideInPartner` (relationship pride reaction).
 */
export function outclassedSelfFelt(input: {
  self: DetailedUnit;
  other: DetailedUnit;
  genderCode: number;
  selfQuality: number;
  otherQuality: number;
  prideInPartner?: boolean;
}): number {
  if (input.prideInPartner) return 0;
  if (!isOppositeSex(input.self, input.other)) return 0;
  const gap = input.otherQuality - input.selfQuality;
  if (gap <= 0.05) return 0;
  const lane = inLaneExpect(input.self, input.genderCode);
  return gap * lane * T.outclassedGain;
}

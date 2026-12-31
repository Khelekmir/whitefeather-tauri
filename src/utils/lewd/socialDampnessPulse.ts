/**
 * Phase E: social-facing dampness writer.
 * Emotion weather arousal (+ small lust bias) → vaginal secretion → crotch cloth.
 * Does not write encounter arousal or standing lust.
 */

import type { Unit as DetailedUnit } from '../../types/characters';
import { readEmotion } from '../social/emotionState';
import type { EncounterPosture } from './encounterArousal';
import { applyCrotchFluidSeepage } from './fluidSoil';
import { LEWD_TUNING as T } from './lewdTuning';
import { accrueVaginalSecretion } from './vaginalSecretion';

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

export interface SocialDampnessPulseInput {
  /** Beat / equivalent hold length (seconds). */
  holdSeconds: number;
  /** Beat heat 0–1 (scales hold). Default socialDampness.intensityDefault. */
  intensity01?: number;
  /** Genital-adjacent social beat (uses genital secrete mult). Default false. */
  genitalFocus?: boolean;
  /**
   * Emotion weather arousal 0–1. When omitted, reads unit emotion `arousal`.
   */
  emotionArousal01?: number;
  /** Standing lust 0–1. When omitted, reads unit.lewdStats.dynamic.lust. */
  lust01?: number;
  posture?: EncounterPosture;
  beatQuality01?: number;
}

export interface SocialDampnessPulseResult {
  unit: DetailedUnit;
  produced01: number;
  orifice01: number;
  cloth01: number;
  /** Effective arousal 0–100 fed into secrete gates. */
  effectiveArousal: number;
  gate01: number;
  note: string | null;
}

/**
 * Map Pass Time hours → secretion-equivalent hold seconds for social damp.
 */
export function socialDampHoldSecondsForHours(hours: number): number {
  if (!(hours > 0)) return 0;
  return hours * T.cycle.socialDampness.passTimeSecondsPerHour;
}

/**
 * Effective secrete-gate arousal from emotion weather + small lust bias.
 * Lust alone stays below secreteArousalBelow so Pass Time idle lust trickle
 * remains the lust path (no double-write).
 */
export function socialDampEffectiveArousal(
  emotionArousal01: number,
  lust01: number
): number {
  const emo = clamp01(emotionArousal01) * 100;
  const lustBias = clamp01(lust01) * T.cycle.socialDampness.lustArousalBias;
  return Math.max(0, Math.min(100, emo + lustBias));
}

/**
 * Social / overworld damp pulse — compose live secretion + crotch seepage.
 */
export function applySocialDampnessPulse(
  unit: DetailedUnit,
  input: SocialDampnessPulseInput
): SocialDampnessPulseResult {
  const empty: SocialDampnessPulseResult = {
    unit,
    produced01: 0,
    orifice01: 0,
    cloth01: 0,
    effectiveArousal: 0,
    gate01: 0,
    note: null,
  };
  if (unit.sex !== 'F') return empty;

  const Sd = T.cycle.socialDampness;
  const intensity = clamp01(input.intensity01 ?? Sd.intensityDefault);
  const hold = Math.max(0, input.holdSeconds) * Math.max(0.05, intensity);
  if (!(hold > 0)) return empty;

  const emotionArousal01 =
    input.emotionArousal01 ?? readEmotion(unit, 'arousal') / 100;
  const lust01 =
    input.lust01 ?? clamp01((unit.lewdStats.dynamic.lust ?? 0) / 100);
  const effectiveArousal = socialDampEffectiveArousal(emotionArousal01, lust01);

  const secreted = accrueVaginalSecretion({
    unit,
    encounterArousal: effectiveArousal,
    holdSeconds: hold,
    genitalPlay: !!input.genitalFocus,
    beatQuality01: input.beatQuality01,
  });

  if (secreted.produced01 < Sd.minProduced01) {
    return {
      ...empty,
      unit: secreted.unit,
      produced01: secreted.produced01,
      orifice01: secreted.orifice01,
      cloth01: secreted.cloth01,
      effectiveArousal,
      gate01: secreted.gate01,
    };
  }

  let next = secreted.unit;
  let clothApplied = 0;
  if (secreted.cloth01 >= Sd.minProduced01) {
    const seep = applyCrotchFluidSeepage(
      next,
      'arousalFluid',
      secreted.cloth01,
      { posture: input.posture ?? 'standing' }
    );
    next = seep.unit;
    clothApplied = secreted.cloth01;
  }

  const note =
    clothApplied > 0.008
      ? `social damp · gate ${(secreted.gate01 * 100).toFixed(0)}% · cloth +${clothApplied.toFixed(3)}`
      : secreted.orifice01 > 0.008
        ? `social damp · orifice +${secreted.orifice01.toFixed(3)}`
        : null;

  return {
    unit: next,
    produced01: secreted.produced01,
    orifice01: secreted.orifice01,
    cloth01: clothApplied,
    effectiveArousal,
    gate01: secreted.gate01,
    note,
  };
}

/**
 * Pass Time helper: hours → social damp from current emotion arousal + lust bias.
 */
export function applySocialDampnessForPassTime(
  unit: DetailedUnit,
  hours: number,
  opts?: {
    intensity01?: number;
    genitalFocus?: boolean;
    posture?: EncounterPosture;
  }
): SocialDampnessPulseResult {
  return applySocialDampnessPulse(unit, {
    holdSeconds: socialDampHoldSecondsForHours(hours),
    intensity01: opts?.intensity01,
    genitalFocus: opts?.genitalFocus,
    posture: opts?.posture,
  });
}

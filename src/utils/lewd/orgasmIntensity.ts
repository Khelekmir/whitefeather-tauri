/**
 * Orgasm intensity01 — Lab-visible derived score at tip.
 * Bridges attentive play → wet/squirt stream gates (hybrid B+C+A).
 * Not a fluid volume meter.
 */

import { LEWD_TUNING as T } from './lewdTuning';

export type OrgasmIntensityBand =
  | 'quiet'
  | 'full'
  | 'peak'
  | 'transcendent';

export interface OrgasmIntensityInput {
  edgeAtClimax: number;
  arousalAtClimax: number;
  /** Raw tip push from encounter tip check. */
  tipPush: number;
  /** Scene seconds of genital/anal attentive focus. */
  attentiveFocusSeconds: number;
  /** 0–1 preferred-intensity match (best / primary channel). */
  intensityMatch01: number;
  /** Beat psych/physio quality 0–1. */
  beatQuality01: number;
  /** Effective preference debt 0–1 (higher = worse match / reluctance). */
  preferenceDebt01?: number;
  /** Mind strain 0–100. */
  discomfortPsych?: number;
}

export interface OrgasmIntensityResult {
  intensity01: number;
  band: OrgasmIntensityBand;
  /** Short Lab tag, e.g. "peak 72%". */
  label: string;
  tipPush01: number;
  edge01: number;
  /** Arousal 0–1 at tip (before afterglow settle). */
  arousal01: number;
  focus01: number;
  strainPenalty01: number;
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

export function orgasmIntensityBand(intensity01: number): OrgasmIntensityBand {
  const B = T.encounter.orgasmIntensity.bands;
  if (intensity01 < B.full) return 'quiet';
  if (intensity01 < B.peak) return 'full';
  if (intensity01 < B.transcendent) return 'peak';
  return 'transcendent';
}

/**
 * Derive orgasm intensity at tip from edge craft + attentive signals.
 */
export function computeOrgasmIntensity(
  input: OrgasmIntensityInput
): OrgasmIntensityResult {
  const O = T.encounter.orgasmIntensity;
  const edge01 = clamp01(input.edgeAtClimax / 100);
  const arousal01 = clamp01(input.arousalAtClimax / 100);
  const tipPush01 = clamp01(input.tipPush / Math.max(0.5, O.tipPushRef));
  const focus01 = clamp01(
    input.attentiveFocusSeconds / Math.max(1, O.focusSecondsRef)
  );
  const match01 = clamp01(input.intensityMatch01);
  const quality01 = clamp01(input.beatQuality01);
  const debt = clamp01(input.preferenceDebt01 ?? 0);
  const psych = Math.max(0, input.discomfortPsych ?? 0);
  const strainPenalty01 = clamp01(
    Math.max(0, psych - O.strainFreeBelow) /
      Math.max(1, O.strainFullAt - O.strainFreeBelow)
  );

  let intensity01 =
    O.wEdge * edge01 +
    O.wTipPush * tipPush01 +
    O.wArousal * arousal01 +
    O.wFocus * focus01 +
    O.wMatch * match01 +
    O.wQuality * quality01;
  intensity01 -= O.wStrain * strainPenalty01;
  intensity01 -= O.wDebt * debt;
  intensity01 = clamp01(intensity01);

  const band = orgasmIntensityBand(intensity01);
  return {
    intensity01,
    band,
    label: `${band} ${(intensity01 * 100).toFixed(0)}%`,
    tipPush01,
    edge01,
    arousal01,
    focus01,
    strainPenalty01,
  };
}

export interface HybridStreamGateInput extends OrgasmIntensityInput {
  /** Climaxes so far after this tip (1 = first). */
  climaxCountAfter: number;
  /** True if a squirt peak already spent this encounter. */
  squirtPeakSpent: boolean;
  /** This finishing beat includes genital/anal focus. */
  attentiveBeat: boolean;
}

export interface HybridStreamGateResult {
  emitEjaculate: boolean;
  emitSquirt: boolean;
  intensity: OrgasmIntensityResult;
  /** Why streams fired or not (Lab). */
  note: string;
}

/**
 * Hybrid gates:
 * - Ejaculate: Set B (attentive focus) + Set A tipPush floor
 * - Squirt: Set C first-peak + peak intensity + tipPush floor + care window
 *   + hard edgeAtClimax floor (early tips stay quiet-wet)
 */
export function resolveHybridClimaxStreams(
  input: HybridStreamGateInput
): HybridStreamGateResult {
  const H = T.encounter.orgasmIntensity.hybrid;
  const intensity = computeOrgasmIntensity(input);
  const tipOkWet = input.tipPush >= H.tipPushWetMin;
  const tipOkSquirt = input.tipPush >= H.tipPushSquirtMin;
  const psych = input.discomfortPsych ?? 0;
  const mindClear = psych < H.psychClearBelow;
  const debtOk = (input.preferenceDebt01 ?? 0) <= H.debtWetMax;
  const focusOkWet =
    input.attentiveFocusSeconds >= H.focusSecondsWetMin || input.attentiveBeat;
  const matchOk = input.intensityMatch01 >= H.matchWetMin;
  const qualityOk = input.beatQuality01 >= H.qualityWetMin;

  const emitEjaculate =
    tipOkWet &&
    mindClear &&
    debtOk &&
    focusOkWet &&
    matchOk &&
    qualityOk &&
    intensity.intensity01 >= H.intensityWetMin;

  const careWindow = input.attentiveFocusSeconds >= H.focusSecondsSquirtMin;
  const firstPeak =
    !input.squirtPeakSpent && input.climaxCountAfter <= H.squirtMaxClimaxIndex;
  const edgeOkSquirt = input.edgeAtClimax >= H.edgeSquirtMin;
  const emitSquirt =
    emitEjaculate &&
    tipOkSquirt &&
    careWindow &&
    firstPeak &&
    edgeOkSquirt &&
    intensity.intensity01 >= H.intensitySquirtMin &&
    intensity.band !== 'quiet' &&
    intensity.band !== 'full';

  const bits: string[] = [intensity.label];
  if (emitSquirt) bits.push('squirt');
  else if (emitEjaculate) bits.push('wet');
  else bits.push('dry');
  if (!tipOkWet) bits.push('weak tipPush');
  if (!focusOkWet) bits.push('low focus');
  if (!matchOk) bits.push('intensity mismatch');
  if (!mindClear) bits.push('mind strain');
  if (emitEjaculate && !emitSquirt && !firstPeak) bits.push('peak spent');
  if (emitEjaculate && !emitSquirt && !careWindow) bits.push('short care window');
  if (emitEjaculate && !emitSquirt && firstPeak && careWindow && !edgeOkSquirt) {
    bits.push(`edge ${input.edgeAtClimax.toFixed(0)}<${H.edgeSquirtMin}`);
  }

  return {
    emitEjaculate,
    emitSquirt,
    intensity,
    note: bits.join(' · '),
  };
}

/** Genital + anal loci count as attentive lovemaking focus. */
export function isAttentiveFocusTarget(targetPart: string): boolean {
  return (
    /^(clitoris|labia|mons|vagina|urethra|perin|anus|rectum)/i.test(
      targetPart
    ) || /anus|rectum|perin/i.test(targetPart)
  );
}

/**
 * Accrue genital/anal focus seconds for hybrid wet/squirt gates.
 * Returns the new cumulative focus total.
 */
export function accrueAttentiveFocusSeconds(
  priorSeconds: number | undefined,
  holdSeconds: number,
  targetParts: string[]
): number {
  const attentive = targetParts.some(isAttentiveFocusTarget);
  if (!attentive) return Math.max(0, priorSeconds ?? 0);
  return Math.max(0, priorSeconds ?? 0) + Math.max(0, holdSeconds);
}

/**
 * Build hybrid gate input from a climax beat (partnered / solo / combat).
 * Uses best channel intensityMatch + worst preferenceDebt among attentive loci
 * (falls back to all channels when none are attentive).
 */
export function buildHybridGateInput(opts: {
  tipPush: number;
  edgeAtClimax: number;
  arousalAtClimax: number;
  climaxCountAfter: number;
  attentiveFocusSeconds: number;
  squirtPeakSpent: boolean;
  discomfortPsych: number;
  channels: Array<{
    targetPart: string;
    intensityMatch: number;
    preferenceDebt01: number;
    psychQuality: number;
    physioQuality: number;
  }>;
  /** Override beat quality (0–1); default soft-OR of channel qualities. */
  beatQuality01?: number;
}): HybridStreamGateInput {
  const attentive = opts.channels.filter((c) =>
    isAttentiveFocusTarget(c.targetPart)
  );
  const pool = attentive.length > 0 ? attentive : opts.channels;
  const intensityMatch01 =
    pool.length > 0
      ? Math.max(...pool.map((c) => clamp01(c.intensityMatch)))
      : 0.5;
  const preferenceDebt01 =
    pool.length > 0
      ? Math.max(...pool.map((c) => clamp01(c.preferenceDebt01)))
      : 0;
  const beatQuality01 =
    opts.beatQuality01 != null
      ? clamp01(opts.beatQuality01)
      : pool.length > 0
        ? clamp01(
            Math.max(
              ...pool.map((c) => (c.psychQuality + c.physioQuality) / 2)
            )
          )
        : 0.4;
  const attentiveBeat =
    opts.channels.some((c) => isAttentiveFocusTarget(c.targetPart)) ||
    opts.attentiveFocusSeconds >=
      T.encounter.orgasmIntensity.hybrid.focusSecondsWetMin;

  return {
    tipPush: opts.tipPush,
    edgeAtClimax: opts.edgeAtClimax,
    arousalAtClimax: opts.arousalAtClimax,
    attentiveFocusSeconds: opts.attentiveFocusSeconds,
    intensityMatch01,
    beatQuality01,
    preferenceDebt01,
    discomfortPsych: opts.discomfortPsych,
    climaxCountAfter: opts.climaxCountAfter,
    squirtPeakSpent: opts.squirtPeakSpent,
    attentiveBeat,
  };
}

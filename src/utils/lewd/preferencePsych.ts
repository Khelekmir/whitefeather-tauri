import {
  PREFERENCE_NEUTRAL,
  preferenceFlavorFor,
  type PreferenceBand,
} from '../../data/lewd/preferenceLexicon';
import { LEWD_TUNING as T } from './lewdTuning';

export interface PreferencePsychContribution {
  /** Signed preference leg for psychRaw (negative when below neutral). */
  term: number;
  /** Effective debt 0–1 after forgiveness (0 at/above neutral). */
  debt01: number;
  /** Debt before coax forgiveness. */
  debtRaw01: number;
  /** 0–1 relief applied (heat + concurrent). */
  forgiveness01: number;
  /** Flat psych discomfort fee (pre hold-scale) from aversion. */
  discomfortFlat: number;
  band: PreferenceBand;
  preference: number;
}

export interface PreferenceDebtForgivenessInput {
  encounterArousal?: number;
  edge?: number;
  /** 0–1 relief already computed from sibling liked channels. */
  concurrentRelief01?: number;
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Heat/edge → debt relief (does not touch arousal readiness needA).
 * Tip-plateau A + tip-zone edge → strong coax forgiveness.
 */
export function preferenceDebtHeatRelief01(
  encounterArousal: number,
  edge: number
): number {
  const F = T.psych.preferenceDebt.forgiveness;
  const a = smoothstep(F.arousalOnset, F.arousalFull, encounterArousal);
  const e = smoothstep(F.edgeOnset, F.edgeFull, edge);
  const heat01 = clamp01(F.arousalWeight * a + F.edgeWeight * e);
  return heat01 * F.heatReliefMax;
}

/**
 * Strongest liked sibling channel → concurrent relief.
 * like01 from preference≥5, leaned by that channel’s psychQuality.
 */
export function preferenceDebtConcurrentRelief01(
  siblings: ReadonlyArray<{ preference: number; psychQuality: number }>
): number {
  const F = T.psych.preferenceDebt.forgiveness;
  const neutral = T.psych.preferenceDebt.neutral ?? PREFERENCE_NEUTRAL;
  let best = 0;
  for (const s of siblings) {
    if (s.preference < neutral - 1e-6) continue;
    const like01 = clamp01((s.preference - neutral) / Math.max(1e-6, 10 - neutral));
    const lean = 0.65 + 0.35 * clamp01(s.psychQuality);
    best = Math.max(best, like01 * lean);
  }
  return best * F.concurrentReliefMax;
}

/** Multiplicative stack of heat + concurrent, soft-capped. */
export function preferenceDebtForgiveness01(
  heatRelief01: number,
  concurrentRelief01: number
): number {
  const cap = T.psych.preferenceDebt.forgiveness.reliefCap;
  const stacked =
    1 - (1 - clamp01(heatRelief01)) * (1 - clamp01(concurrentRelief01));
  return Math.min(cap, stacked);
}

/**
 * Preference → psych term + optional debt.
 * 5 = neutral; below → signed debt (softened by forgiveness01); at/above → like.
 */
export function preferencePsychContribution(
  preference: number,
  /** action intimacy shaped 0.15–1 (same as intimacyPsych in channels). */
  intimacyPsych = 1,
  forgiveness01 = 0
): PreferencePsychContribution {
  const D = T.psych.preferenceDebt;
  const P = T.psych;
  const pref = Math.max(1, Math.min(10, preference));
  const band = preferenceFlavorFor(pref).band;
  const neutral = D.neutral ?? PREFERENCE_NEUTRAL;
  const intimacyScale =
    D.intimacyFloor +
    (1 - D.intimacyFloor) * Math.max(0, Math.min(1, intimacyPsych));
  const forgive = clamp01(forgiveness01);

  if (pref >= neutral - 1e-6) {
    const likeSpan = Math.max(1e-6, 10 - neutral);
    const like01 = Math.max(0, Math.min(1, (pref - neutral) / likeSpan));
    const term = P.preferenceWeight * (0.5 + 0.5 * like01);
    return {
      term,
      debt01: 0,
      debtRaw01: 0,
      forgiveness01: 0,
      discomfortFlat: 0,
      band,
      preference: pref,
    };
  }

  const debtSpan = Math.max(1e-6, neutral - 1);
  const debtRaw01 = Math.max(0, Math.min(1, (neutral - pref) / debtSpan));
  const debt01 = debtRaw01 * (1 - forgive);
  const term = -D.debtWeight * debt01 * intimacyScale;
  const deep = pref <= D.deepBelow;
  const discomfortFlat =
    D.discomfortFlat *
    debt01 *
    intimacyScale *
    (deep ? D.deepDiscomfortMult : 1);

  return {
    term,
    debt01,
    debtRaw01,
    forgiveness01: forgive,
    discomfortFlat,
    band,
    preference: pref,
  };
}

/** Convenience: heat + optional concurrent → contribution. */
export function preferencePsychContributionWithScene(
  preference: number,
  intimacyPsych: number,
  scene: PreferenceDebtForgivenessInput
): PreferencePsychContribution {
  const heat = preferenceDebtHeatRelief01(
    scene.encounterArousal ?? 0,
    scene.edge ?? 0
  );
  const forgive = preferenceDebtForgiveness01(
    heat,
    scene.concurrentRelief01 ?? 0
  );
  return preferencePsychContribution(preference, intimacyPsych, forgive);
}

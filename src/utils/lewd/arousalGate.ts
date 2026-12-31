import { alcoholNeedEaseMult } from './alcoholLewdArousal';
import {
  arousalSoftCapForErogenous,
  erogenousRank,
} from './erogenous';
import { LEWD_TUNING as T } from './lewdTuning';

export type ArousalReadiness = 'ok' | 'softUnready' | 'hardUnready';

export interface RequiredArousalOpts {
  /**
   * Bond affinity 0–1 (typically loverCoaxAffinity01).
   * Softens needA for lovers; intimacy budget still gates permission.
   */
  bondEase01?: number;
  /**
   * Alcohol warmth 0–~1.25. A small ease on top of bond.
   * Permission stays on the intimacy budget.
   */
  alcoholWarmth01?: number;
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

/**
 * Catalog intimacy → 0–1 depth for softCap-fraction readiness.
 * Kiss/hold ~0; fingerProbe/thrust ~0.8–1.
 */
export function arousalActDepth01(
  actionIntimacy: number,
  targetIntimacy: number
): number {
  const G = T.arousalGate;
  const actSpan = Math.max(1e-6, G.deepActIntimacy - G.softActIntimacy);
  const tgtSpan = Math.max(
    1e-6,
    G.deepTargetIntimacy - G.targetIntimacyBonusStart
  );
  const actDepth = clamp01((actionIntimacy - G.softActIntimacy) / actSpan);
  const tgtDepth = clamp01(
    (targetIntimacy - G.targetIntimacyBonusStart) / tgtSpan
  );
  return clamp01(
    actDepth * G.depthActWeight + tgtDepth * G.depthTargetWeight
  );
}

/** Bond affinity → multiplier on required arousal (lovers lower). */
export function bondArousalEaseMult(bondEase01 = 0): number {
  const E = T.arousalGate.bondEase;
  const ease = E.easeSpan * clamp01(bondEase01);
  return Math.max(E.minMult, Math.min(E.maxMult, 1 - ease));
}

/**
 * SoftSlack used for readiness bands. Orifice acts get a wider softUnready
 * window so tip-adjacent heat can be reluctant-but-possible.
 */
export function arousalSoftSlackForAct(isOrificeAccess = false): number {
  const G = T.arousalGate;
  return G.softSlack + (isOrificeAccess ? G.orificeSoftSlackExtra : 0);
}

/**
 * How much arousal the recipient needs before this act/target feels welcome.
 *
 * SoftCap-fraction model: need tracks what the zone can sustain (tip plateau
 * ~45–56), not a 100-cap ladder. Bond ease lowers need for lovers; intimacy
 * budget still decides whether the partner is allowed at all.
 */
export function requiredArousalForAct(
  actionIntimacy: number,
  targetIntimacy: number,
  targetCatalogSensitivity?: number,
  opts?: RequiredArousalOpts
): number {
  const G = T.arousalGate;
  const depth01 = arousalActDepth01(actionIntimacy, targetIntimacy);
  if (depth01 <= 1e-6 && actionIntimacy <= G.softActIntimacy) {
    return 0;
  }

  let softCap = G.fallbackSoftCap;
  if (targetCatalogSensitivity != null && targetCatalogSensitivity > 0) {
    softCap = arousalSoftCapForErogenous(
      erogenousRank(targetCatalogSensitivity)
    );
  }

  const shaped = Math.pow(depth01, G.depthCurve);
  const fraction =
    G.softCapFractionMin +
    (G.softCapFractionMax - G.softCapFractionMin) * shaped;
  let required = softCap * fraction;

  required *= bondArousalEaseMult(opts?.bondEase01 ?? 0);
  required *= alcoholNeedEaseMult(opts?.alcoholWarmth01 ?? 0);

  // Leave room so “ok” at the ceiling isn’t instantly soft-unready on a dip.
  const sustainMax = Math.max(0, softCap - G.softSlack);
  required = Math.min(G.maxRequired, required, sustainMax);

  return Math.max(0, required);
}

/**
 * ♀ testosterone slightly lowers required arousal for lewd acts.
 * T is ~1–2.8 (not E-scale); linear (T−1) is appropriate.
 */
export function testosteroneRequiredMult(testosterone: number): number {
  const M = T.arousalGate.testosteroneRequiredMult;
  const t = Math.max(0.5, testosterone);
  return Math.max(M.min, Math.min(M.max, 1 - M.weight * (t - 1)));
}

/**
 * Openness credit after climaxes — used only for the readiness gate,
 * not added to the visible arousal meter.
 */
export function afterglowGateCredit(
  climaxCount: number,
  receptivity: number
): number {
  if (!(climaxCount > 0)) return 0;
  const A = T.arousalGate.afterglow;
  const fromClimaxes =
    A.creditFirstClimax + Math.max(0, climaxCount - 1) * A.creditPerExtraClimax;
  const fromRecv = Math.max(0, receptivity - 1) * A.receptivityCreditPerUnit;
  return Math.min(A.creditCap, fromClimaxes + fromRecv);
}

/** Arousal as seen by the gate (meter + afterglow openness). */
export function effectiveArousalForGate(
  currentArousal: number,
  climaxCount: number,
  receptivity: number
): number {
  return (
    currentArousal + afterglowGateCredit(climaxCount, receptivity)
  );
}

export function evaluateArousalReadiness(
  currentArousal: number,
  required: number,
  opts?: {
    climaxCount?: number;
    receptivity?: number;
    /** Override softSlack (e.g. orifice extra). */
    softSlack?: number;
  }
): ArousalReadiness {
  if (required <= 0.5) return 'ok';
  const effective = effectiveArousalForGate(
    currentArousal,
    opts?.climaxCount ?? 0,
    opts?.receptivity ?? 1
  );
  const slack = opts?.softSlack ?? T.arousalGate.softSlack;
  if (effective >= required) return 'ok';
  if (effective >= required - slack) return 'softUnready';
  return 'hardUnready';
}

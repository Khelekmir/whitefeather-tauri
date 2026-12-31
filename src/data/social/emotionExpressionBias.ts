import type { DurablePressureId } from './durablePressures';
import {
  UNIT_EMOTIONS,
  type UnitEmotionId,
} from './emotionCatalog';

/**
 * Expression bias (table 2): durable climate shapes which emotion weather
 * lands harder when a beat writes emotions.
 *
 *   mult[emotion] = clamp(1 + Σ softBand(pressure) × coeff, multMin..multMax)
 *
 * Additive contributions + clamp (same family as Option-4 ST receptivity).
 * Catalog + pure helper only — writers not wired yet.
 *
 * See EMOTION_EXPRESSION_BIAS.md.
 */

/** Pressure lenses that feed expression bias (includes derived painLoad). */
export type ExpressionBiasPressureId = DurablePressureId;

export type EmotionBiasWeights = Partial<Record<UnitEmotionId, number>>;

/**
 * Per-pressure contribution when that meter is **high** (softHigh).
 * Values are signed additives to (mult − 1), not crystallize weights.
 */
export const PRESSURE_HIGH_TO_EMOTION_BIAS: Record<
  ExpressionBiasPressureId,
  EmotionBiasWeights
> = {
  stress: {
    fear: 0.22,
    sorrow: 0.14,
    anger: 0.08,
    surprise: 0.06,
    shock: 0.14,
    vulnerability: 0.08,
    joy: -0.2,
    love: -0.12,
    arousal: -0.06,
    triumph: -0.1,
  },
  energy: {
    joy: 0.12,
    anger: 0.06,
    surprise: 0.05,
    triumph: 0.08,
    fear: -0.08,
    sorrow: -0.1,
    shock: -0.06,
  },
  belonging: {
    love: 0.2,
    joy: 0.14,
    embarrassment: 0.06,
    sorrow: 0.05,
    vulnerability: 0.1,
    fear: -0.08,
    anger: -0.06,
  },
  agency: {
    anger: 0.18,
    surprise: 0.06,
    joy: 0.05,
    triumph: 0.14,
    fear: -0.2,
    sorrow: -0.1,
    embarrassment: -0.06,
    shock: -0.1,
    vulnerability: -0.12,
  },
  pride: {
    anger: 0.2,
    joy: 0.08,
    love: 0.04,
    embarrassment: 0.1,
    triumph: 0.16,
    fear: -0.18,
    sorrow: -0.08,
    vulnerability: -0.08,
  },
  shame: {
    embarrassment: 0.24,
    sorrow: 0.12,
    fear: 0.08,
    anger: 0.05,
    vulnerability: 0.14,
    joy: -0.16,
    love: -0.12,
    arousal: 0.04,
    triumph: -0.1,
  },
  lust: {
    arousal: 0.22,
    love: 0.08,
    embarrassment: 0.08,
    joy: 0.04,
    vulnerability: 0.06,
    fear: -0.04,
  },
  painLoad: {
    fear: 0.24,
    sorrow: 0.16,
    surprise: 0.12,
    anger: 0.1,
    embarrassment: 0.06,
    shock: 0.18,
    vulnerability: 0.1,
    joy: -0.22,
    love: -0.14,
    arousal: -0.1,
    triumph: -0.12,
  },
};

/**
 * Per-pressure contribution when that meter is **low** (softLow).
 * agency/pride/energy lows matter as much as highs for injury expression.
 */
export const PRESSURE_LOW_TO_EMOTION_BIAS: Partial<
  Record<ExpressionBiasPressureId, EmotionBiasWeights>
> = {
  stress: {
    joy: 0.1,
    love: 0.06,
    fear: -0.06,
    sorrow: -0.05,
  },
  energy: {
    sorrow: 0.12,
    fear: 0.08,
    joy: -0.14,
    anger: -0.06,
    surprise: -0.04,
  },
  belonging: {
    sorrow: 0.14,
    fear: 0.1,
    anger: 0.06,
    love: -0.18,
    joy: -0.12,
  },
  agency: {
    fear: 0.24,
    sorrow: 0.12,
    embarrassment: 0.08,
    shock: 0.12,
    vulnerability: 0.16,
    anger: -0.16,
    surprise: -0.04,
    joy: -0.08,
    triumph: -0.12,
  },
  pride: {
    fear: 0.14,
    sorrow: 0.1,
    embarrassment: 0.12,
    vulnerability: 0.1,
    anger: -0.12,
    joy: -0.08,
    triumph: -0.1,
  },
  shame: {
    joy: 0.06,
    love: 0.05,
    embarrassment: -0.08,
  },
  lust: {
    arousal: -0.16,
    love: -0.04,
  },
  // painLoad low: healthy body — slight openness, less dread
  painLoad: {
    joy: 0.06,
    love: 0.04,
    fear: -0.08,
    sorrow: -0.06,
  },
};

export const EMOTION_EXPRESSION_BIAS_TUNING = {
  /** Final emotion write multiplier clamp. */
  multMin: 0.55,
  multMax: 1.55,
  /**
   * Snap near 1.0 so mid meters do not jitter writers.
   * |mult − 1| ≤ this → 1.
   */
  snapEpsilon: 0.02,
} as const;

/** Levels shape expected by the helper (0–100), matches resolveMood AffectLevels. */
export interface ExpressionBiasLevels {
  stress: number;
  energy: number;
  belonging: number;
  agency: number;
  pride: number;
  shame: number;
  lust: number;
  painLoad: number;
}

function soft01(value: number): number {
  const t = Math.max(0, Math.min(1, value / 100));
  return t * t * (3 - 2 * t);
}

/** Match resolveMood softHigh curve. */
function softHigh(value: number): number {
  return Math.pow(soft01(value), 1.15);
}

/** Match resolveMood softLow curve. */
function softLow(value: number): number {
  return Math.pow(1 - soft01(value), 1.15);
}

function clampMult(n: number): number {
  const T = EMOTION_EXPRESSION_BIAS_TUNING;
  return Math.max(T.multMin, Math.min(T.multMax, n));
}

const ALL_EMOTION_IDS: UnitEmotionId[] = UNIT_EMOTIONS.map((e) => e.id);

const PRESSURE_LEVEL_KEYS: ExpressionBiasPressureId[] = [
  'stress',
  'energy',
  'belonging',
  'agency',
  'pride',
  'shame',
  'lust',
  'painLoad',
];

/**
 * Emotion write multipliers from current durable climate.
 * Mid meters ≈ 1.0. Injury example: high pride + high pain → anger↑ fear relative↓;
 * low agency + high pain → fear↑ anger↓.
 */
export function computeExpressionBiasMults(
  levels: ExpressionBiasLevels
): Record<UnitEmotionId, number> {
  const acc = Object.fromEntries(ALL_EMOTION_IDS.map((id) => [id, 0])) as Record<
    UnitEmotionId,
    number
  >;

  for (const pressure of PRESSURE_LEVEL_KEYS) {
    const value = levels[pressure];
    const hi = softHigh(value);
    const lo = softLow(value);
    const highMap = PRESSURE_HIGH_TO_EMOTION_BIAS[pressure];
    const lowMap = PRESSURE_LOW_TO_EMOTION_BIAS[pressure];

    if (highMap && hi > 0.02) {
      for (const [emotion, coeff] of Object.entries(highMap) as [
        UnitEmotionId,
        number | undefined,
      ][]) {
        if (coeff == null || coeff === 0) continue;
        acc[emotion] += hi * coeff;
      }
    }
    if (lowMap && lo > 0.02) {
      for (const [emotion, coeff] of Object.entries(lowMap) as [
        UnitEmotionId,
        number | undefined,
      ][]) {
        if (coeff == null || coeff === 0) continue;
        acc[emotion] += lo * coeff;
      }
    }
  }

  const out = {} as Record<UnitEmotionId, number>;
  const eps = EMOTION_EXPRESSION_BIAS_TUNING.snapEpsilon;
  for (const id of ALL_EMOTION_IDS) {
    let mult = clampMult(1 + acc[id]);
    if (Math.abs(mult - 1) <= eps) mult = 1;
    out[id] = mult;
  }
  return out;
}

/**
 * Apply bias to a raw emotion delta map (future writers).
 * delta' = delta × mult[emotion]
 */
export function applyExpressionBiasToDeltas(
  deltas: Partial<Record<UnitEmotionId, number>>,
  levels: ExpressionBiasLevels
): Partial<Record<UnitEmotionId, number>> {
  const mults = computeExpressionBiasMults(levels);
  const out: Partial<Record<UnitEmotionId, number>> = {};
  for (const [id, delta] of Object.entries(deltas) as [
    UnitEmotionId,
    number | undefined,
  ][]) {
    if (delta == null || delta === 0) continue;
    out[id] = delta * mults[id];
  }
  return out;
}

import type { PersonalizedPressureId } from './durablePressures';
import type { PrimaryEmotionId } from './emotionCatalog';
import { PRIMARY_EMOTION_IDS } from './emotionCatalog';

/**
 * Emotion weather → durable pressure climate (crystallize table 1).
 *
 * Future runtime (not wired yet):
 *   pressureDelta[id] += fadedEmotion × weight[id] × EMOTION_CRYSTAL_TUNING.emotionCrystalGain
 *
 * Embarrassment is in-layer for reads but crystallizes as an intensifier of
 * co-present primaries (+ thin contextual direct map). See EMOTION_CRYSTALLIZE.md.
 *
 * Scale (same language as relationshipPressureCrystallization.ts):
 *   marginal ≈ 0.04–0.06 · slight ≈ 0.08–0.10 ·
 *   moderate ≈ 0.12–0.16 · significant ≈ 0.18–0.24
 *
 * Sign: positive weight raises the meter; negative lowers it.
 * painLoad is derived — never targeted here.
 */

export type PressureCrystalWeights = Partial<
  Record<PersonalizedPressureId, number>
>;

/** Context tag for Embarrassment’s thin direct climate path (writer-supplied later). */
export const EMBARRASSMENT_CRYSTAL_CONTEXTS = [
  'hostile',
  'lover',
  'neutral',
] as const;
export type EmbarrassmentCrystalContext =
  (typeof EMBARRASSMENT_CRYSTAL_CONTEXTS)[number];

export const EMOTION_CRYSTAL_TUNING = {
  /**
   * Global scale on emotion → pressure chips.
   * Mirrors RELATIONSHIP_DRIFT_TUNING.pressureCrystalGain until retuned.
   */
  emotionCrystalGain: 0.35,

  /**
   * At embarrassmentIntensity01 = 1, multiply co-primary weights by
   * (1 + embarrassmentIntensify), then clamp to embarrassmentIntensifyCap.
   */
  embarrassmentIntensify: 0.35,

  /** Max multiplier applied to co-primary crystallize weights. */
  embarrassmentIntensifyCap: 1.4,

  /**
   * Embarrassment score (0–100) must be ≥ this for the intensifier to engage.
   * Aligns with fleeting-swing tell salience (~8).
   */
  embarrassmentSalienceMin: 8,
} as const;

/**
 * Primary emotions only. Every row has ≥2 sinks (multi-pressure rule).
 * Embarrassment is omitted — see intensifier + EMBARRASSMENT_DIRECT_ON_CRYSTALLIZE.
 */
export const EMOTION_TO_PRESSURE_ON_CRYSTALLIZE: Record<
  PrimaryEmotionId,
  PressureCrystalWeights
> = {
  joy: {
    stress: -0.1,
    energy: 0.08,
    belonging: 0.12,
    agency: 0.06,
    pride: 0.1,
  },
  sorrow: {
    stress: 0.16,
    energy: -0.1,
    belonging: -0.08,
    agency: -0.06,
    pride: -0.05,
    shame: 0.04,
  },
  anger: {
    stress: 0.14,
    energy: 0.04,
    belonging: -0.06,
    agency: 0.1,
    pride: 0.08,
  },
  fear: {
    stress: 0.18,
    energy: -0.08,
    belonging: -0.04,
    agency: -0.14,
    pride: -0.06,
    shame: 0.05,
  },
  love: {
    stress: -0.08,
    belonging: 0.16,
    pride: 0.06,
    shame: -0.04,
    lust: 0.08,
  },
  surprise: {
    stress: 0.08,
    energy: 0.06,
    agency: 0.05,
  },
  arousal: {
    stress: 0.06,
    energy: -0.04,
    shame: 0.04,
    lust: 0.16,
  },
  shock: {
    stress: 0.2,
    energy: -0.12,
    agency: -0.14,
    pride: -0.06,
  },
  triumph: {
    pride: 0.18,
    agency: 0.12,
    stress: -0.1,
    energy: 0.06,
  },
  vulnerability: {
    belonging: 0.1,
    shame: 0.08,
    stress: 0.06,
    agency: -0.08,
    lust: 0.04,
  },
};

/**
 * Thin direct Embarrassment → climate chips by social frame.
 * Hostile may stain shame; lover does not. Intensifier remains the main path.
 */
export const EMBARRASSMENT_DIRECT_ON_CRYSTALLIZE: Record<
  EmbarrassmentCrystalContext,
  PressureCrystalWeights
> = {
  hostile: {
    stress: 0.08,
    shame: 0.14,
    pride: -0.06,
    belonging: -0.04,
  },
  lover: {
    pride: 0.05,
    belonging: 0.04,
  },
  neutral: {
    stress: 0.04,
  },
};

/** Multiplier for co-primary weights given Embarrassment on 0–100. */
export function embarrassmentIntensifyMult(embarrassment01to100: number): number {
  if (!(embarrassment01to100 >= EMOTION_CRYSTAL_TUNING.embarrassmentSalienceMin)) {
    return 1;
  }
  const intensity01 = Math.max(0, Math.min(1, embarrassment01to100 / 100));
  const raw =
    1 + intensity01 * EMOTION_CRYSTAL_TUNING.embarrassmentIntensify;
  return Math.min(EMOTION_CRYSTAL_TUNING.embarrassmentIntensifyCap, raw);
}

/** Scale a primary weight map by the Embarrassment intensifier. */
export function intensifyPrimaryWeights(
  weights: PressureCrystalWeights,
  embarrassment01to100: number
): PressureCrystalWeights {
  const mult = embarrassmentIntensifyMult(embarrassment01to100);
  if (mult === 1) return { ...weights };
  const out: PressureCrystalWeights = {};
  for (const [k, v] of Object.entries(weights) as [PersonalizedPressureId, number][]) {
    if (v == null || v === 0) continue;
    out[k] = v * mult;
  }
  return out;
}

/** Dev/assert helper: every primary must crystallize into ≥2 pressures. */
export function assertPrimaryMultiSink(
  table: Record<PrimaryEmotionId, PressureCrystalWeights> = EMOTION_TO_PRESSURE_ON_CRYSTALLIZE
): void {
  for (const id of PRIMARY_EMOTION_IDS) {
    const n = Object.values(table[id] ?? {}).filter((v) => v != null && v !== 0)
      .length;
    if (n < 2) {
      throw new Error(
        `Emotion crystallize multi-sink rule: ${id} has ${n} pressure weight(s); need ≥2`
      );
    }
  }
}

assertPrimaryMultiSink();

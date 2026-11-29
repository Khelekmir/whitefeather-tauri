/**
 * Felt-experience → emotion / relationship-ST weight tables for formulaic beats.
 * Axes are post-character “felt” scalars (0+), not raw template.feel.
 * See SOCIAL_BEAT_FORMULA.md.
 */

import type { UnitEmotionId } from './emotionCatalog';
import type { ShortTermRelationshipId } from './relationships';

/** Derived felt channels after unit modulators. */
export const FELT_AXES = [
  'physicalEffort',
  'mentalEffort',
  'hazard',
  'discomfort',
  'comfort',
  'duty',
  'play',
  'masterySuccess',
  'masteryFail',
  'togetherness',
  'careGiven',
  'careReceived',
  'exposure',
  'intimacy',
  'vulnerability',
  /** Temperament-scaled emotional tax of labor (not body energy). */
  'laborEmotion',
  /** Cross-coded excellence impressiveness. */
  'crossSuccess',
  /** In-lane outclassed-by-opposite-sex self hit. */
  'outclassed',
] as const;

export type FeltAxisId = (typeof FELT_AXES)[number];

export type EmotionWeightRow = Partial<Record<UnitEmotionId, number>>;
export type StWeightRow = Partial<Record<ShortTermRelationshipId, number>>;

/**
 * felt[axis] × weight → raw emotion delta (before expression bias).
 * Magnitudes tuned so typical mid-feel beats land ~4–18 before bias.
 */
export const FELT_TO_EMOTION: Record<FeltAxisId, EmotionWeightRow> = {
  physicalEffort: { sorrow: 0.8 },
  mentalEffort: { fear: 0.4, sorrow: 0.5 },
  hazard: { fear: 10, surprise: 2.5, joy: -1.5 },
  discomfort: { anger: 2, sorrow: 2.5, embarrassment: 1 },
  comfort: { joy: 6, love: 1.5, fear: -1, sorrow: -1.5 },
  duty: { sorrow: 1.2, anger: 0.8 },
  play: { joy: 7, arousal: 1, sorrow: -1 },
  masterySuccess: { joy: 8, love: 1, embarrassment: -1 },
  masteryFail: { embarrassment: 7, sorrow: 5, anger: 2, joy: -2 },
  togetherness: { love: 3, joy: 2.5 },
  careGiven: { love: 2.5, joy: 1.5 },
  careReceived: { love: 5, joy: 3, fear: -1.5 },
  exposure: { embarrassment: 8, arousal: 1.5 },
  intimacy: { arousal: 9, love: 3, embarrassment: 2 },
  vulnerability: { love: 4, fear: 2.5, embarrassment: 2 },
  laborEmotion: { anger: 3.5, sorrow: 3, joy: -1.5 },
  crossSuccess: { joy: 6, love: 1.5 },
  outclassed: { embarrassment: 6, sorrow: 4 },
};

/**
 * Base ST weights from felt (routing/roles applied in resolveBeatEffects).
 * Values are pre–Option-4 mood mult.
 */
export const FELT_TO_ST: Record<FeltAxisId, StWeightRow> = {
  physicalEffort: {},
  mentalEffort: {},
  hazard: { warmth: 3, admiration: 4 },
  discomfort: { irritation: 2 },
  comfort: { warmth: 4 },
  duty: {},
  play: { warmth: 3 },
  masterySuccess: { admiration: 8, warmth: 2 },
  masteryFail: { irritation: 5, admiration: -2 },
  togetherness: { warmth: 10 },
  careGiven: { warmth: 6 },
  careReceived: { gratitude: 12, admiration: 5, warmth: 3 },
  exposure: { warmth: 1 },
  intimacy: { desireHeat: 10, warmth: 4 },
  vulnerability: { warmth: 5 },
  laborEmotion: { irritation: 2 },
  crossSuccess: { admiration: 7, warmth: 2 },
  outclassed: {},
};

export const BEAT_FORMULA_TUNING = {
  /** Scale all emotion emissions. */
  emotionGain: 1,
  /** Scale all ST emissions. */
  stGain: 1,
  /** energy delta = −this × feltPhysical (full-duration total). */
  energyPerPhysical: 14,
  /** Optional acute stress when feltHazard above threshold. */
  hazardStressThreshold: 0.35,
  hazardStressPerFelt: 6,
  /** Pack-out / nasty-chore body load → thin stress exception. */
  discomfortStressPerFelt: 5,
  dutyPackStressPerFelt: 2.5,
  dutyPackStressMinDuty: 0.65,
  dutyPackStressMinPhysical: 0.35,
  /** Reference minutes for duration soft-scale (sqrt curve). */
  durationRefMinutes: 45,
  /** Default outcome quality when caller omits per-unit quality (0–1). */
  defaultQuality: 0.75,
  /** Gender: in-lane failure judged harder; out-of-lane softer. */
  genderSoftJudgeFloor: 0.45,
  /** Extra admiration mult for cross-coded success. */
  genderCrossSuccessGain: 0.55,
  /** Self-image outclassed scale. */
  outclassedGain: 0.7,
  /** Snap tiny deltas to 0. */
  snapEpsilon: 0.35,
  /** Clamp raw emotion per axis contribution after matrix (pre-sum still free). */
  emotionDeltaClamp: 28,
  stDeltaClamp: 22,
} as const;

import type {
  LongTermRelationshipId,
  ShortTermRelationshipId,
} from './relationships';

/**
 * Relative ST → LT crystallization weights.
 * Applied to the *faded* short-term residual each idle tick:
 *   ltDelta += faded × weight × RELATIONSHIP_DRIFT_TUNING.crystallizeGain
 *
 * Sign convention: short-term axes are unipolar intensities (0–100).
 * Negative weights on faded irritation/hurt reduce standing respect/affection.
 *
 * Desire-targeted rows crystallize when softCap &gt; 0 (see drift apply:
 * `sexualDesireSoftCap`); writes clamp to that cap. Native attraction is
 * not required — F→F can fill Desire up to the erodable softCap.
 */
export type CrystallizationWeights = Partial<
  Record<LongTermRelationshipId, number>
>;

/** marginal ≈ 0.02 · slight ≈ 0.05 · moderate ≈ 0.10 · significant ≈ 0.18 */
export const ST_TO_LT_CRYSTALLIZATION: Record<
  ShortTermRelationshipId,
  CrystallizationWeights
> = {
  irritation: {
    respect: -0.05,
    affection: -0.05,
  },
  hurt: {
    trust: -0.18,
    respect: -0.02,
    affection: -0.18,
  },
  suspicion: {
    trust: -0.1,
    affection: -0.05,
    fear: 0.05,
  },
  /**
   * Guilt is a strong emotion: faded guilt chips most positive standing bond
   * axes (incl. Desire). Obligation rises slightly (moral debt), rivalry may
   * tick up. Trust is hit — working bonds suffer when guilt crystallizes, but
   * writers only apply guilt toward high-affection commitments.
   */
  guilt: {
    trust: -0.12,
    respect: -0.08,
    affection: -0.14,
    familiarity: -0.04,
    desire: -0.12,
    obligation: 0.08,
    rivalry: 0.03,
  },
  gratitude: {
    trust: 0.05,
    respect: 0.05,
    affection: 0.05,
    obligation: 0.02,
  },
  admiration: {
    trust: 0.1,
    respect: 0.18,
    desire: 0.02,
  },
  warmth: {
    affection: 0.1,
    familiarity: 0.02,
    intimacy: 0.03,
  },
  desireHeat: {
    affection: 0.05,
    desire: 0.1,
    intimacy: 0.06,
  },
  threat: {
    fear: 0.18,
    trust: -0.12,
  },
};

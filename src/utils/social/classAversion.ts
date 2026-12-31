/**
 * Rare class aversion (SocialStatic.socialAversions).
 * A context flag, not a disposition axis and not orientation.
 *
 * Live consumer: men. Omit or 0 = none.
 * Diminishes affiliative approach toward that class, adds a closeness-scaled
 * threat chip (which can crystallize into fear of that person), and spikes
 * lewd fear/shock when the scare comes from that class.
 * Does not enter the bond-gate budget, Desire, or standing fear of the class.
 */

export const CLASS_AVERSION = {
  /** Positive warmth / gratitude / admiration keep factor: × (1 − this × a). */
  affiliativeKeep: 0.45,
  /** Net familiarity keep after the warmth tax is given back at crystallize. */
  familiarityKeep: 0.12,
  /** Continuous threat ST per closeness, before duration scale. */
  threatPerCloseness: 14,
  /** Fear-emotion chip per closeness, before bravery and duration scale. */
  fearEmotionPerCloseness: 18,
  /** Below this closeness the beat does not spend threat or fear. */
  closenessSkip: 0.05,
  /** Extra lewd fear and shock when the source is the aversive class. */
  lewdFearShock: 0.35,
} as const;

const AFFILIATIVE_ST = new Set(['warmth', 'gratitude', 'admiration']);

export type ClassAversionReadable = {
  sex?: string | null;
  socialStats?: {
    static?: {
      socialAversions?: { men?: number } | null;
      disposition?: { bravery?: number } | null;
    } | null;
  } | null;
};

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function clamp01(n: number): number {
  return clamp(n, 0, 1);
}

/** 0–1 aversion the feeler holds toward the other's class. 0 if none. */
export function classAversion01(
  feeler: ClassAversionReadable | null | undefined,
  other: ClassAversionReadable | null | undefined
): number {
  if (!feeler || !other) return 0;
  if (other.sex !== 'M') return 0;
  const raw = feeler.socialStats?.static?.socialAversions?.men;
  if (raw == null || !Number.isFinite(raw) || raw <= 0) return 0;
  return clamp01(raw);
}

/** Scale on positive affiliative ST. 1 when aversion is 0. */
export function affiliativeStMult(aversion: number): number {
  return 1 - CLASS_AVERSION.affiliativeKeep * clamp01(aversion);
}

/**
 * Warmth→familiarity crystallize weight boost.
 * Warmth ST is already × (1 − 0.45a). This gives familiarity back to × (1 − 0.12a)
 * relative to unscaled warmth. Other LT weights, including affection, stay put.
 */
export function familiarityCrystallizeBoost(aversion: number): number {
  const a = clamp01(aversion);
  if (a <= 0) return 1;
  const keep = affiliativeStMult(a);
  if (keep <= 0.05) return 1;
  return (1 - CLASS_AVERSION.familiarityKeep * a) / keep;
}

/**
 * Lewd fear / shock multiplier when the scare's source is the aversive class.
 * Stacks on disposition. 1 when the source is absent or not that class.
 */
export function classAversionFearMult(
  victim: ClassAversionReadable | null | undefined,
  source: ClassAversionReadable | null | undefined
): number {
  return 1 + CLASS_AVERSION.lewdFearShock * classAversion01(victim, source);
}

/**
 * Bravery swing on fear. Matches dispositionLewd (invert 0.36, clamp 0.62–1.38).
 * Inlined so this module does not import the lewd reader.
 */
export function braveryFearMult(
  unit: ClassAversionReadable | null | undefined
): number {
  const score = unit?.socialStats?.static?.disposition?.bravery;
  const s = score != null && Number.isFinite(score) ? score : 5;
  const t = clamp((s - 5) / 5, -1, 1);
  return clamp(1 + -t * 0.36, 0.62, 1.38);
}

/** Togetherness-heavy closeness. Intimacy and vulnerability add. */
export function beatCloseness01(felt: {
  togetherness?: number;
  intimacy?: number;
  vulnerability?: number;
}): number {
  const t = felt.togetherness ?? 0;
  const i = felt.intimacy ?? 0;
  const v = felt.vulnerability ?? 0;
  return clamp01(t * 0.75 + i * 0.45 + v * 0.25);
}

/** Positive affiliative ST only. Other axes and relief deltas pass through. */
export function scaleAffiliativeStDelta(
  from: ClassAversionReadable | null | undefined,
  to: ClassAversionReadable | null | undefined,
  id: string,
  delta: number
): number {
  if (!(delta > 0) || !AFFILIATIVE_ST.has(id)) return delta;
  const a = classAversion01(from, to);
  if (a <= 0) return delta;
  return delta * affiliativeStMult(a);
}

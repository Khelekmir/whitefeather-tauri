/**
 * Disposition sheet → lewd writers.
 * Static traits (0–10, 5 = ordinary) scale existing lewd outcomes.
 * They do not replace fear, embarrassment, arousal, or partner regard.
 *
 * Positive emotion spikes are scaled. Relief (negative deltas) is left alone.
 */

import type {
  CharacterDisposition,
  Unit as DetailedUnit,
} from '../../types/characters';
import { NEUTRAL_DISPOSITION } from '../../types/characters';
import type { UnitEmotionId } from '../../data/social/emotionCatalog';
import {
  nudgeEmotionsBiased,
  type NudgeEmotionsBiasedOptions,
} from '../social/emotionState';
import { classAversionFearMult } from '../social/classAversion';

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

/** Score 5 → 0, 0 → -1, 10 → +1. */
function axis01(score: number): number {
  const s = Number.isFinite(score) ? score : 5;
  return clamp((s - 5) / 5, -1, 1);
}

/**
 * 5 → 1. `invert` means a high score shrinks the outcome (bravery vs fear).
 * swing is the fraction at the 0/10 extremes.
 */
export function dispositionAxisMult(
  score: number,
  swing: number,
  invert = false
): number {
  const t = axis01(score);
  const signed = invert ? -t : t;
  return clamp(1 + signed * swing, 0.62, 1.38);
}

export function readDisposition(unit: DetailedUnit): CharacterDisposition {
  const d = unit.socialStats?.static?.disposition;
  return {
    ...NEUTRAL_DISPOSITION,
    ...d,
  };
}

/** Multiplier on a positive lewd emotion spike. */
export function lewdEmotionDeltaMult(
  unit: DetailedUnit,
  id: UnitEmotionId
): number {
  const d = readDisposition(unit);
  switch (id) {
    case 'fear':
      return dispositionAxisMult(d.bravery, 0.36, true);
    case 'shock':
      return (
        dispositionAxisMult(d.bravery, 0.28, true) *
        dispositionAxisMult(d.composure, 0.12, true)
      );
    case 'embarrassment':
      // Composure holds the body; pride makes the face hotter.
      return (
        dispositionAxisMult(d.composure, 0.34, true) *
        dispositionAxisMult(d.pride, 0.1, false)
      );
    case 'vulnerability':
      // Composure and pride both resist collapsing open.
      return (
        dispositionAxisMult(d.composure, 0.3, true) *
        dispositionAxisMult(d.pride, 0.22, true)
      );
    case 'anger':
      return dispositionAxisMult(d.restraint, 0.28, true);
    case 'arousal':
      return dispositionAxisMult(d.restraint, 0.32, true);
    case 'love':
      return dispositionAxisMult(d.warmth, 0.24, false);
    case 'triumph':
      return dispositionAxisMult(d.pride, 0.22, false);
    default:
      return 1;
  }
}

export function scaleLewdEmotionDeltas(
  unit: DetailedUnit,
  raw: Partial<Record<UnitEmotionId, number>>,
  fearSource?: DetailedUnit | null
): Partial<Record<UnitEmotionId, number>> {
  const classFear =
    fearSource != null ? classAversionFearMult(unit, fearSource) : 1;
  const out: Partial<Record<UnitEmotionId, number>> = {};
  for (const [id, value] of Object.entries(raw) as [UnitEmotionId, number][]) {
    if (value == null || value === 0) continue;
    if (value < 0) {
      out[id] = value;
      continue;
    }
    let mult = lewdEmotionDeltaMult(unit, id);
    if ((id === 'fear' || id === 'shock') && classFear !== 1) {
      mult *= classFear;
    }
    out[id] = value * mult;
  }
  return out;
}

export type NudgeLewdEmotionsOptions = NudgeEmotionsBiasedOptions & {
  /** Who the scare comes from. Class aversion reads their sex. Fear and shock only. */
  fearSource?: DetailedUnit | null;
};

/** Lewd emotion write: disposition scale, then durable-pressure expression bias. */
export function nudgeLewdEmotions(
  unit: DetailedUnit,
  raw: Partial<Record<UnitEmotionId, number>>,
  opts?: NudgeLewdEmotionsOptions
) {
  const biasOpts: NudgeEmotionsBiasedOptions | undefined = opts?.levels
    ? { levels: opts.levels }
    : undefined;
  return nudgeEmotionsBiased(
    unit,
    scaleLewdEmotionDeltas(unit, raw, opts?.fearSource),
    biasOpts
  );
}

/** Encounter arousal climb. High restraint slows the heat. */
export function restraintArousalMult(unit: DetailedUnit): number {
  return dispositionAxisMult(readDisposition(unit).restraint, 0.22, true);
}

/**
 * Mind-strain from a violation / humiliation beat.
 * Pride and composure soften the psych chip; they do not erase it.
 */
export function humiliationPsychMult(unit: DetailedUnit): number {
  const d = readDisposition(unit);
  return (
    dispositionAxisMult(d.pride, 0.18, true) *
    dispositionAxisMult(d.composure, 0.12, true)
  );
}

/** Added to partnerRegard (points). Warmth holds back; cold pushes. */
export function warmthRegardPaint(unit: DetailedUnit): number {
  return axis01(readDisposition(unit).warmth) * 1.4;
}

/**
 * Added to NPC cruel-approach lift. Ordinary warmth is 0.
 * Low warmth lifts cruel / deny / dry; high warmth softens them.
 */
export function warmthCruelLift(unit: DetailedUnit): number {
  return -axis01(readDisposition(unit).warmth) * 0.18;
}

/**
 * How loudly distress reads (protest), not how much fear they feel.
 * Candor shows it; pride refuses to swallow humiliation quietly.
 */
export function lewdProtestReadMult(unit: DetailedUnit): number {
  const d = readDisposition(unit);
  return (
    dispositionAxisMult(d.candor, 0.18, false) *
    dispositionAxisMult(d.pride, 0.1, false)
  );
}

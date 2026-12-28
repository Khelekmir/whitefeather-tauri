/**
 * Perceived physical attraction: face/hair absolute beauty + preference-matched
 * body traits + per-character (or fallback gendered) height. Clothing `allure`
 * is separate (later).
 */

import type {
  AttractionPrefs,
  GenderedBodyPrefs,
  PhysicalAppearance,
  Unit as DetailedUnit,
} from '../../types/characters';
import {
  createDefaultAttractionPrefs,
  createDefaultPhysicalAppearance,
} from '../../types/characters';
import { LEWD_TUNING as T } from './lewdTuning';

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function clamp01(n: number): number {
  return clamp(n, 0, 1);
}

function appearanceOf(unit: DetailedUnit): PhysicalAppearance {
  return createDefaultPhysicalAppearance(unit.lewdStats.static.appearance);
}

function prefsRoot(unit: DetailedUnit): AttractionPrefs {
  return createDefaultAttractionPrefs(unit.lewdStats.static.attractionPrefs);
}

/** Prefs the observer applies when scoring a target of the given sex. */
export function prefsToward(
  observer: DetailedUnit,
  targetSex: 'M' | 'F'
): GenderedBodyPrefs {
  const root = prefsRoot(observer);
  return targetSex === 'F' ? root.towardFemale : root.towardMale;
}

/** 1 at value===preferred; falls off with sharpness (higher = pickier). */
export function preferenceMatch01(
  value: number,
  preferred: number,
  sharpness = 2.2
): number {
  const tol = Math.max(0.6, sharpness);
  const d = (value - preferred) / tol;
  return clamp01(Math.exp(-d * d));
}

/**
 * Height match 0–1.
 * Prefer authored `preferredHeightIn` on the gendered prefs; else fall back to
 * F→M +idealDelta / M→F −idealDelta / same-sex similar height.
 */
export function heightMatch01(
  observer: DetailedUnit,
  target: DetailedUnit
): number {
  const P = T.bond.physicalAttraction;
  const prefs = prefsToward(observer, target.sex);
  const band = Math.max(1, P.heightBandIn);

  let idealHeight: number;
  if (prefs.preferredHeightIn != null && Number.isFinite(prefs.preferredHeightIn)) {
    idealHeight = prefs.preferredHeightIn;
  } else if (observer.sex === 'F' && target.sex === 'M') {
    idealHeight = observer.height + P.idealHeightDeltaIn;
  } else if (observer.sex === 'M' && target.sex === 'F') {
    idealHeight = observer.height - P.idealHeightDeltaIn;
  } else {
    idealHeight = observer.height;
  }

  const err = Math.abs(target.height - idealHeight);
  const raw = clamp01(1 - err / (band * 1.6));
  return P.heightMatchFloor + (1 - P.heightMatchFloor) * raw;
}

function femaleBodyMatch01(
  app: PhysicalAppearance,
  prefs: GenderedBodyPrefs
): number {
  const W = T.bond.physicalAttraction.femaleBodyTraitWeights;
  const sharp = prefs.preferenceSharpness ?? 2.2;
  const breast = preferenceMatch01(app.breastSize, prefs.preferredBreastSize, sharp);
  const hip = preferenceMatch01(app.hipWidth, prefs.preferredHipWidth, sharp);
  const butt = preferenceMatch01(
    app.buttockFullness,
    prefs.preferredButtockFullness,
    sharp
  );
  const fit = preferenceMatch01(app.fitness, prefs.preferredFitness, sharp);
  const sum = W.breast + W.hip + W.buttock + W.fitness;
  return (
    (breast * W.breast + hip * W.hip + butt * W.buttock + fit * W.fitness) /
    Math.max(0.01, sum)
  );
}

function maleBodyMatch01(
  app: PhysicalAppearance,
  prefs: GenderedBodyPrefs
): number {
  const W = T.bond.physicalAttraction.maleBodyTraitWeights;
  const sharp = prefs.preferenceSharpness ?? 2.2;
  const shoulder = preferenceMatch01(
    app.shoulderChestWidth,
    prefs.preferredShoulderChestWidth,
    sharp
  );
  const fit = preferenceMatch01(app.fitness, prefs.preferredFitness, sharp);
  const sum = W.shoulderChest + W.fitness;
  return (shoulder * W.shoulderChest + fit * W.fitness) / Math.max(0.01, sum);
}

export interface PhysicalAttractionBreakdown {
  /** Combined 0–10 score (5 ≈ ordinary match). */
  score: number;
  face01: number;
  hair01: number;
  body01: number;
  height01: number;
  weights: { face: number; hair: number; body: number; height: number };
}

/**
 * How attractive `target` looks to `observer` from body/face/hair/height.
 * Does not consult clothing allure.
 */
export function physicalAttractionBreakdown(
  observer: DetailedUnit,
  target: DetailedUnit
): PhysicalAttractionBreakdown {
  const app = appearanceOf(target);
  const prefs = prefsToward(observer, target.sex);
  const P = T.bond.physicalAttraction;
  const weights =
    observer.sex === 'F' ? P.observerWeights.F : P.observerWeights.M;

  const face01 = clamp01(app.faceBeauty / 10);
  const hairLen = preferenceMatch01(
    app.hairLength,
    prefs.preferredHairLength,
    prefs.preferenceSharpness ?? 2.2
  );
  const hairApp = clamp01(app.hairAppearance / 10);
  const hair01 =
    hairLen * P.hairLengthShare + hairApp * (1 - P.hairLengthShare);

  const body01 =
    target.sex === 'F'
      ? femaleBodyMatch01(app, prefs)
      : maleBodyMatch01(app, prefs);

  const height01 = heightMatch01(observer, target);

  const score01 =
    face01 * weights.face +
    hair01 * weights.hair +
    body01 * weights.body +
    height01 * weights.height;

  return {
    score: clamp(score01 * 10, 0, 10),
    face01,
    hair01,
    body01,
    height01,
    weights,
  };
}

export function physicalAttractionScore(
  observer: DetailedUnit,
  target: DetailedUnit
): number {
  return physicalAttractionBreakdown(observer, target).score;
}

/** Score 5 → ×1; used for desireHeat accrual toward target. */
export function physicalAttractionHeatMult(
  observer: DetailedUnit,
  target: DetailedUnit
): number {
  const span = T.bond.desireHeatDrip.allureHeatHalfSpan;
  const score = physicalAttractionScore(observer, target);
  const m = 1 + ((score - 5) / 5) * span;
  return Math.max(1 - span, Math.min(1 + span, m));
}

/** Milder span for giver push interest. */
export function physicalAttractionPushMult(
  observer: DetailedUnit,
  target: DetailedUnit
): number {
  const span = T.bond.allurePushHalfSpan;
  const score = physicalAttractionScore(observer, target);
  const m = 1 + ((score - 5) / 5) * span;
  return Math.max(1 - span, Math.min(1 + span, m));
}

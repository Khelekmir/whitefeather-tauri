/**
 * Thin unit emotion weather state: read / biased write / fade→pressure crystallize.
 *
 * Storage: socialStats.dynamic.emotions
 * Table 2 (write): emotionExpressionBias.ts
 * Table 1 (fade): emotionPressureCrystallization.ts
 *
 * Absorbed fleeting mood swings (mood paint, ST overlay, public exposure).
 * SocialLab Pass Time: `driftEmotionsAndApplyPressures` after ST→pressure crystallize.
 * Embarrassment frame: opts, else unit.embarrassmentCrystalContext, else neutral.
 */

import {
  EMOTION_TELLS,
  UNIT_EMOTIONS,
  isPrimaryEmotion,
  type PrimaryEmotionId,
  type UnitEmotionId,
  type UnitEmotionScores,
} from '../../data/social/emotionCatalog';
import type { PersonalizedPressureId } from '../../data/social/durablePressures';
import {
  EMBARRASSMENT_DIRECT_ON_CRYSTALLIZE,
  EMOTION_CRYSTAL_TUNING,
  EMOTION_TO_PRESSURE_ON_CRYSTALLIZE,
  embarrassmentIntensifyMult,
  intensifyPrimaryWeights,
  type EmbarrassmentCrystalContext,
} from '../../data/social/emotionPressureCrystallization';
import {
  applyExpressionBiasToDeltas,
  type ExpressionBiasLevels,
} from '../../data/social/emotionExpressionBias';
import type { Sex, Unit as DetailedUnit } from '../../types/characters';
import { derivePainLoad } from './painLoad';
import {
  applyPressureCrystalNudges,
  nudgePersonalizedPressure,
  readPersonalizedValue,
} from './durablePressureState';

/** Local levels read — avoids import cycle with resolveMood (which paints from emotions). */
function levelsForBias(unit: DetailedUnit): ExpressionBiasLevels {
  return {
    stress: readPersonalizedValue(unit, 'stress'),
    energy: readPersonalizedValue(unit, 'energy'),
    belonging: readPersonalizedValue(unit, 'belonging'),
    agency: readPersonalizedValue(unit, 'agency'),
    pride: readPersonalizedValue(unit, 'pride'),
    shame: readPersonalizedValue(unit, 'shame'),
    lust: readPersonalizedValue(unit, 'lust'),
    painLoad: derivePainLoad(unit.combatStats.itemizedHealth),
  };
}

export const EMOTION_STATE_TUNING = {
  /**
   * Decay toward 0 (per hour). Between ST relationship λ (0.7) and fleeting swings (1.4).
   * ~half residual gone in ~40–50 min; mostly cleared in a few hours.
   */
  lambdaPerHour: 1.0,
  snapEpsilon: 0.5,
  /** Ignore faded residuals smaller than this for crystallize. */
  crystallizeEpsilon: 0.25,
  /** Cap |pressure chip| per pressure id within one drift call. */
  pressureCrystalPerTickCap: 8,
  /** Salience for tells / UI (align with embarrassment intensifier min). */
  salientMin: 8,
  max: 100,
  /**
   * Arousal soft-floor from standing lust climate.
   * Lust below lustFloor → no underwrite; at lust 100 → floorMax.
   * Drift may not decay arousal below this; floor may raise idle arousal toward it.
   */
  arousalSoftFloor: {
    lustFloor: 18,
    floorMax: 18,
  },
} as const;

/** Standing lust (0–100) → minimum weather arousal that Pass Time should hold. */
export function arousalSoftFloorFromLust(lust0to100: number): number {
  const lust = Math.max(0, Math.min(100, lust0to100));
  const { lustFloor, floorMax } = EMOTION_STATE_TUNING.arousalSoftFloor;
  if (lust < lustFloor) return 0;
  const t = (lust - lustFloor) / Math.max(1, 100 - lustFloor);
  const floor = t * floorMax;
  return floor <= EMOTION_STATE_TUNING.snapEpsilon ? 0 : floor;
}

function clampEmotion(n: number): number {
  return Math.max(0, Math.min(EMOTION_STATE_TUNING.max, n));
}

function decayTowardZero(value: number, hours: number): number {
  if (value <= EMOTION_STATE_TUNING.snapEpsilon) return 0;
  const next = value * Math.exp(-EMOTION_STATE_TUNING.lambdaPerHour * hours);
  return next <= EMOTION_STATE_TUNING.snapEpsilon ? 0 : clampEmotion(next);
}

export function readEmotions(unit: DetailedUnit): UnitEmotionScores {
  return { ...(unit.socialStats.dynamic.emotions ?? {}) };
}

export function readEmotion(unit: DetailedUnit, id: UnitEmotionId): number {
  const v = unit.socialStats.dynamic.emotions?.[id];
  return typeof v === 'number' ? v : 0;
}

export function writeEmotions(
  unit: DetailedUnit,
  scores: UnitEmotionScores
): DetailedUnit {
  const next: UnitEmotionScores = {};
  for (const row of UNIT_EMOTIONS) {
    const v = scores[row.id];
    if (typeof v !== 'number') continue;
    const c = clampEmotion(v);
    if (c > EMOTION_STATE_TUNING.snapEpsilon) next[row.id] = c;
  }
  return {
    ...unit,
    socialStats: {
      ...unit.socialStats,
      dynamic: {
        ...unit.socialStats.dynamic,
        emotions: next,
      },
    },
  };
}

export function setEmotion(
  unit: DetailedUnit,
  id: UnitEmotionId,
  value: number
): DetailedUnit {
  const scores = readEmotions(unit);
  const v = clampEmotion(value);
  if (v <= EMOTION_STATE_TUNING.snapEpsilon) delete scores[id];
  else scores[id] = v;
  return writeEmotions(unit, scores);
}

/** Raw nudge (no expression bias). */
export function nudgeEmotion(
  unit: DetailedUnit,
  id: UnitEmotionId,
  delta: number
): DetailedUnit {
  if (!delta) return unit;
  return setEmotion(unit, id, readEmotion(unit, id) + delta);
}

export function nudgeEmotions(
  unit: DetailedUnit,
  deltas: Partial<Record<UnitEmotionId, number>>
): DetailedUnit {
  let next = unit;
  for (const [id, delta] of Object.entries(deltas) as [
    UnitEmotionId,
    number | undefined,
  ][]) {
    if (delta == null || !delta) continue;
    next = nudgeEmotion(next, id, delta);
  }
  return next;
}

export interface NudgeEmotionsBiasedOptions {
  /** Defaults to levelsFromUnit(unit). */
  levels?: ExpressionBiasLevels;
}

/**
 * Apply expression bias (table 2) then nudge emotion meters.
 * Use for beat writers: propose raw deltas, climate reweights them.
 */
export function nudgeEmotionsBiased(
  unit: DetailedUnit,
  rawDeltas: Partial<Record<UnitEmotionId, number>>,
  opts?: NudgeEmotionsBiasedOptions
): {
  unit: DetailedUnit;
  raw: Partial<Record<UnitEmotionId, number>>;
  scaled: Partial<Record<UnitEmotionId, number>>;
} {
  const levels = opts?.levels ?? levelsForBias(unit);
  const scaled = applyExpressionBiasToDeltas(rawDeltas, levels);
  return {
    unit: nudgeEmotions(unit, scaled),
    raw: rawDeltas,
    scaled,
  };
}

export interface EmotionDriftDelta {
  id: UnitEmotionId;
  from: number;
  to: number;
  faded: number;
}

export interface EmotionPressureCrystalDelta {
  id: PersonalizedPressureId;
  delta: number;
  fromEmotion: UnitEmotionId;
}

export interface EmotionDriftResult {
  unit: DetailedUnit;
  hours: number;
  deltas: EmotionDriftDelta[];
  pressureDeltas: EmotionPressureCrystalDelta[];
  /** Embarrassment intensifier mult used for primary crystallize this tick. */
  embarrassmentMult: number;
}

export interface DriftEmotionsOptions {
  /**
   * Frame for Embarrassment’s thin direct climate path.
   * Omitted → unit.embarrassmentCrystalContext → `neutral`.
   */
  embarrassmentContext?: EmbarrassmentCrystalContext;
}

export function setEmbarrassmentCrystalContext(
  unit: DetailedUnit,
  ctx: EmbarrassmentCrystalContext | undefined
): DetailedUnit {
  const dynamic = { ...unit.socialStats.dynamic };
  if (ctx == null) delete dynamic.embarrassmentCrystalContext;
  else dynamic.embarrassmentCrystalContext = ctx;
  return {
    ...unit,
    socialStats: { ...unit.socialStats, dynamic },
  };
}

export function readEmbarrassmentCrystalContext(
  unit: DetailedUnit
): EmbarrassmentCrystalContext {
  return unit.socialStats.dynamic.embarrassmentCrystalContext ?? 'neutral';
}

/**
 * Idle fade of emotion weather toward 0, crystallizing faded residual into
 * durable pressure chips (table 1). Embarrassment intensifies co-primary
 * crystallize; its own fade uses the contextual direct map only.
 *
 * Does **not** apply pressure chips to the unit — use
 * `applyEmotionPressureCrystals` or `driftEmotionsAndApplyPressures`.
 */
export function driftEmotions(
  unit: DetailedUnit,
  hours: number,
  opts?: DriftEmotionsOptions
): EmotionDriftResult {
  if (!(hours > 0)) {
    return {
      unit,
      hours: 0,
      deltas: [],
      pressureDeltas: [],
      embarrassmentMult: 1,
    };
  }

  const T = EMOTION_STATE_TUNING;
  const scores = readEmotions(unit);
  const embFrom = scores.embarrassment ?? 0;
  const embarrassmentMult = embarrassmentIntensifyMult(embFrom);

  const deltas: EmotionDriftDelta[] = [];
  const nextScores: UnitEmotionScores = {};
  /** Keyed by pressure id + source emotion so intensifier/direct paths stay attributable. */
  const pressureAcc = new Map<string, EmotionPressureCrystalDelta>();
  /** Running total per pressure id for the per-tick cap. */
  const pressureTotals = new Map<PersonalizedPressureId, number>();

  const addPressure = (
    id: PersonalizedPressureId,
    rawDelta: number,
    fromEmotion: UnitEmotionId
  ) => {
    if (Math.abs(rawDelta) < 0.01) return;
    const total0 = pressureTotals.get(id) ?? 0;
    const room =
      rawDelta >= 0
        ? T.pressureCrystalPerTickCap - total0
        : -T.pressureCrystalPerTickCap - total0;
    if (rawDelta >= 0 && room <= 0) return;
    if (rawDelta < 0 && room >= 0) return;
    const delta =
      rawDelta >= 0 ? Math.min(rawDelta, room) : Math.max(rawDelta, room);
    if (Math.abs(delta) < 0.01) return;

    const accKey = `${id}::${fromEmotion}`;
    const prev = pressureAcc.get(accKey);
    pressureAcc.set(accKey, {
      id,
      delta: (prev?.delta ?? 0) + delta,
      fromEmotion,
    });
    pressureTotals.set(id, total0 + delta);
  };

  const lustClimate = readPersonalizedValue(unit, 'lust');
  const arousalFloor = arousalSoftFloorFromLust(lustClimate);

  for (const row of UNIT_EMOTIONS) {
    const from = scores[row.id] ?? 0;
    let to: number;
    if (row.id === 'arousal') {
      // Soft-floor: decay toward floor (not always to 0); may raise idle toward floor.
      const decayed = from > 0 ? decayTowardZero(from, hours) : 0;
      to = Math.max(decayed, arousalFloor);
      if (to <= T.snapEpsilon) to = 0;
    } else {
      if (from <= 0) continue;
      to = decayTowardZero(from, hours);
    }
    if (row.id !== 'arousal' && from <= 0 && to <= 0) continue;
    if (row.id === 'arousal' && from <= 0 && to <= 0) continue;

    const faded = Math.max(0, from - to);
    if (Math.abs(to - from) >= 0.05 || from !== to) {
      deltas.push({ id: row.id, from, to, faded });
    }
    if (to > 0) nextScores[row.id] = to;

    if (Math.abs(faded) < T.crystallizeEpsilon) continue;

    if (row.id === 'embarrassment') {
      const ctx =
        opts?.embarrassmentContext ??
        unit.socialStats.dynamic.embarrassmentCrystalContext ??
        'neutral';
      const direct = EMBARRASSMENT_DIRECT_ON_CRYSTALLIZE[ctx];
      for (const [pId, weight] of Object.entries(direct) as [
        PersonalizedPressureId,
        number,
      ][]) {
        if (!weight) continue;
        addPressure(
          pId,
          faded * weight * EMOTION_CRYSTAL_TUNING.emotionCrystalGain,
          'embarrassment'
        );
      }
      continue;
    }

    if (!isPrimaryEmotion(row.id)) continue;
    const primaryId = row.id as PrimaryEmotionId;
    const baseWeights = EMOTION_TO_PRESSURE_ON_CRYSTALLIZE[primaryId];
    const weights = intensifyPrimaryWeights(baseWeights, embFrom);
    for (const [pId, weight] of Object.entries(weights) as [
      PersonalizedPressureId,
      number,
    ][]) {
      if (!weight) continue;
      addPressure(
        pId,
        faded * weight * EMOTION_CRYSTAL_TUNING.emotionCrystalGain,
        primaryId
      );
    }
  }

  let nextUnit = writeEmotions(unit, nextScores);
  const embTo = nextScores.embarrassment ?? 0;
  if (
    embTo <= T.snapEpsilon &&
    unit.socialStats.dynamic.embarrassmentCrystalContext != null
  ) {
    nextUnit = setEmbarrassmentCrystalContext(nextUnit, undefined);
  }
  return {
    unit: nextUnit,
    hours,
    deltas,
    pressureDeltas: [...pressureAcc.values()].filter((d) => Math.abs(d.delta) >= 0.01),
    embarrassmentMult,
  };
}

/** Apply emotion-crystallize pressure chips to durable meters. */
export function applyEmotionPressureCrystals(
  unit: DetailedUnit,
  pressureDeltas: ReadonlyArray<EmotionPressureCrystalDelta>
): DetailedUnit {
  let next = unit;
  for (const d of pressureDeltas) {
    next = nudgePersonalizedPressure(next, d.id, d.delta);
  }
  return next;
}

/** Fade emotions and apply resulting pressure chips in one step. */
export function driftEmotionsAndApplyPressures(
  unit: DetailedUnit,
  hours: number,
  opts?: DriftEmotionsOptions
): EmotionDriftResult & { unitBeforePressures: DetailedUnit } {
  const drifted = driftEmotions(unit, hours, opts);
  return {
    ...drifted,
    unitBeforePressures: drifted.unit,
    unit: applyEmotionPressureCrystals(drifted.unit, drifted.pressureDeltas),
  };
}

/** Batch helper matching ST pressure-crystal apply shape. */
export function applyEmotionPressureCrystalsToUnits(
  unitsById: Record<string, DetailedUnit>,
  nudges: ReadonlyArray<{ unitId: string } & EmotionPressureCrystalDelta>
): ReturnType<typeof applyPressureCrystalNudges> {
  return applyPressureCrystalNudges(
    unitsById,
    nudges.map((n) => ({ unitId: n.unitId, id: n.id, delta: n.delta }))
  );
}

export function listSalientEmotions(
  unit: DetailedUnit
): { id: UnitEmotionId; value: number }[] {
  const out: { id: UnitEmotionId; value: number }[] = [];
  for (const row of UNIT_EMOTIONS) {
    const v = readEmotion(unit, row.id);
    if (v >= EMOTION_STATE_TUNING.salientMin) out.push({ id: row.id, value: v });
  }
  return out.sort((a, b) => b.value - a.value);
}

export function emotionTellLine(
  unit: DetailedUnit,
  sex: Sex = unit.sex
): string | null {
  const top = listSalientEmotions(unit)[0];
  if (!top) return null;
  return EMOTION_TELLS[top.id][sex === 'M' ? 'M' : 'F'];
}

/**
 * Public exposure beat (absorbed from fleeting `applyPublicExposureSwing`).
 * Lover → embarrassment + love + arousal + joy + durable pride.
 * Hostile → embarrassment + durable shame.
 * Stashes Embarrassment crystallize context for Pass Time fade.
 */
export function applyPublicExposureEmotions(
  unit: DetailedUnit,
  kind: 'lover' | 'hostile',
  intensity01 = 0.7
): DetailedUnit {
  const amp = Math.max(0, Math.min(1, intensity01)) * 100;
  let next = nudgeEmotions(unit, {
    embarrassment: amp * 0.55,
    ...(kind === 'lover'
      ? {
          love: amp * 0.25,
          arousal: amp * 0.15,
          joy: amp * 0.15,
        }
      : {}),
  });
  next = setEmbarrassmentCrystalContext(
    next,
    kind === 'lover' ? 'lover' : 'hostile'
  );
  if (kind === 'lover') {
    const pride = next.socialStats.dynamic.pride ?? 0;
    next = {
      ...next,
      socialStats: {
        ...next.socialStats,
        dynamic: {
          ...next.socialStats.dynamic,
          pride: Math.max(0, Math.min(100, pride + amp * 0.12)),
        },
      },
    };
  } else {
    const shame = next.socialStats.dynamic.shame ?? 0;
    next = {
      ...next,
      socialStats: {
        ...next.socialStats,
        dynamic: {
          ...next.socialStats.dynamic,
          shame: Math.max(0, Math.min(100, shame + amp * 0.22)),
        },
      },
    };
  }
  return next;
}

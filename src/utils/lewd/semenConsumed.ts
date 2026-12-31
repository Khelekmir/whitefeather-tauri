/**
 * Phase F: semen consumed counters (swallow / mucosal data harvest).
 * No absorb gameplay effects yet — volume + by-fromId only.
 * Future V/A mucosal absorb can credit the same map while retiring cohorts.
 */

import type { Unit as DetailedUnit } from '../../types/characters';
import {
  GENERIC_UNTRACKED_FROM_ID,
  normalizeSpermFromId,
} from './conception';
import { LEWD_TUNING as T } from './lewdTuning';

export { GENERIC_UNTRACKED_FROM_ID, normalizeSpermFromId };

export type SemenConsumeLocus = 'mouth' | 'vagina' | 'anus';

export interface RecordSemenConsumedOpts {
  /** Where volume was taken (mouth swallow now; V/A later). */
  locus?: SemenConsumeLocus;
}

export interface RecordSemenConsumedResult {
  unit: DetailedUnit;
  /** Volume actually added to counters. */
  consumed01: number;
  fromId: string;
  totalVolume01: number;
  note: string | null;
}

/** Oral / mouth receive targets for climax swallow detection. */
export function isOralReceiveTarget(targetPart: string): boolean {
  const p = targetPart.toLowerCase();
  return (
    p === 'mouth' ||
    p.startsWith('mouth') ||
    p.includes('throat') ||
    p === 'lips' ||
    p.startsWith('lips') ||
    p.includes('tongue')
  );
}

export function channelsIncludeOralReceive(targetParts: string[]): boolean {
  return targetParts.some(isOralReceiveTarget);
}

export function readSemenConsumedVolume01(unit: DetailedUnit): number {
  return Math.max(0, unit.lewdStats.dynamic.semenConsumedVolume01 ?? 0);
}

export function readSemenConsumedByFromId(
  unit: DetailedUnit
): Record<string, number> {
  return { ...(unit.lewdStats.dynamic.semenConsumedByFromId ?? {}) };
}

/**
 * Increment cumulative consumed semen (identity retained by fromId).
 */
export function recordSemenConsumed(
  unit: DetailedUnit,
  volume01: number,
  fromId: string | null | undefined,
  _opts?: RecordSemenConsumedOpts
): RecordSemenConsumedResult {
  const empty: RecordSemenConsumedResult = {
    unit,
    consumed01: 0,
    fromId: normalizeSpermFromId(fromId),
    totalVolume01: readSemenConsumedVolume01(unit),
    note: null,
  };
  if (!(volume01 > 1e-6)) return empty;

  const id = normalizeSpermFromId(fromId);
  const prevTotal = readSemenConsumedVolume01(unit);
  const byId = readSemenConsumedByFromId(unit);
  const consumed01 = volume01;
  const nextTotal = prevTotal + consumed01;
  byId[id] = (byId[id] ?? 0) + consumed01;

  const next: DetailedUnit = {
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      dynamic: {
        ...unit.lewdStats.dynamic,
        semenConsumedVolume01: nextTotal,
        semenConsumedByFromId: byId,
      },
    },
  };

  const locus = _opts?.locus ?? 'mouth';
  return {
    unit: next,
    consumed01,
    fromId: id,
    totalVolume01: nextTotal,
    note: `consumed ${consumed01.toFixed(3)} @ ${locus} ← ${id} (Σ ${nextTotal.toFixed(2)})`,
  };
}

/**
 * Swallow stub — oral ingest. Applies oralSwallowShare of the deposit volume.
 * Does not clear mouth slick or apply mucosal effects.
 */
export function swallowSemen(
  unit: DetailedUnit,
  depositVolume01: number,
  fromId: string | null | undefined
): RecordSemenConsumedResult {
  const share = T.cycle.semenConsumed.oralSwallowShare;
  return recordSemenConsumed(unit, depositVolume01 * share, fromId, {
    locus: 'mouth',
  });
}

/**
 * Apply swallowed flags on discharge list → counters on the recipient.
 */
export function applySwallowedDischargesToConsumed(
  recipient: DetailedUnit,
  discharges: Array<{
    kind: string;
    volume: number;
    fromId: string;
    swallowed?: boolean;
  }>
): RecordSemenConsumedResult {
  let unit = recipient;
  let consumed01 = 0;
  let lastFrom = GENERIC_UNTRACKED_FROM_ID;
  const notes: string[] = [];
  for (const d of discharges) {
    if (!d.swallowed) continue;
    if (d.kind !== 'semen' && d.kind !== 'preEjaculate') continue;
    const r = swallowSemen(unit, d.volume, d.fromId);
    unit = r.unit;
    consumed01 += r.consumed01;
    lastFrom = r.fromId;
    if (r.note) notes.push(r.note);
  }
  return {
    unit,
    consumed01,
    fromId: lastFrom,
    totalVolume01: readSemenConsumedVolume01(unit),
    note: notes.length ? notes.join(' · ') : null,
  };
}

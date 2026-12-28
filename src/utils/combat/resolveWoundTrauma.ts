import type { BodyPartId, ItemizedHealth } from '../../types/characters';
import type { AttackMode } from './damageTypes';
import { COMBAT_TUNING } from './combatTuning';
import { roundToThousandths } from './penalties';
import {
  highestTrauma,
  setTraumaFlag,
  traumaSeverityPoints,
  type TraumaLevel,
} from './traumaFlags';

export interface ResolveWoundTraumaInput {
  itemized: ItemizedHealth;
  bodypart: BodyPartId;
  /** 0–1 wound applied this hit (after mit / glance). */
  damagePercent: number;
  attackValue: number;
  attackMode: AttackMode;
  /** When true, mutate itemized if upgraded. Default true. */
  apply?: boolean;
}

export interface ResolveWoundTraumaResult {
  severityScore: number;
  desired: TraumaLevel;
  /** After absolute attackValue floors. */
  gated: TraumaLevel;
  previous: TraumaLevel;
  /** Flag written (or that would write); none if no upgrade. */
  applied: TraumaLevel;
  upgraded: boolean;
}

function bandFromScore(score: number): TraumaLevel {
  const T = COMBAT_TUNING.traumaOnHit;
  if (score >= T.brokenMinScore) return 'broken';
  if (score >= T.fractureMinScore) return 'fracture';
  if (score >= T.sprainMinScore) return 'sprain';
  return 'none';
}

/** Gate trauma by absolute attackValue (weak vs weak cannot break bone). */
export function traumaAfterAbsFloor(
  desired: TraumaLevel,
  attackValue: number
): TraumaLevel {
  const T = COMBAT_TUNING.traumaOnHit;
  const atk = Math.max(0, attackValue);
  if (desired === 'broken' && atk < T.brokenMinAtk) {
    if (atk >= T.fractureMinAtk) return 'fracture';
    if (atk >= T.sprainMinAtk) return 'sprain';
    return 'none';
  }
  if (desired === 'fracture' && atk < T.fractureMinAtk) {
    if (atk >= T.sprainMinAtk) return 'sprain';
    return 'none';
  }
  if (desired === 'sprain' && atk < T.sprainMinAtk) return 'none';
  return desired;
}

/**
 * Structural trauma from a wounding connect.
 * Upgrades only (never clears a worse flag). No-op when damagePercent ≤ 0.
 */
export function resolveWoundTrauma(
  input: ResolveWoundTraumaInput
): ResolveWoundTraumaResult {
  const T = COMBAT_TUNING.traumaOnHit;
  const dmg = Math.max(0, Math.min(1, input.damagePercent));
  const previous = highestTrauma(input.itemized[input.bodypart]);

  if (dmg <= 0) {
    return {
      severityScore: 0,
      desired: 'none',
      gated: 'none',
      previous,
      applied: 'none',
      upgraded: false,
    };
  }

  const bias = T.modeBias[input.attackMode] ?? 1;
  let score = dmg * bias;
  if (input.bodypart === 'head') {
    score *= T.headScoreMult;
  }
  score = roundToThousandths(score);

  const desired = bandFromScore(score);
  const gated = traumaAfterAbsFloor(desired, input.attackValue);

  let applied: TraumaLevel = 'none';
  let upgraded = false;
  if (
    gated !== 'none' &&
    traumaSeverityPoints(gated) > traumaSeverityPoints(previous)
  ) {
    applied = gated;
    upgraded = true;
    if (input.apply !== false) {
      setTraumaFlag(input.itemized, input.bodypart, gated);
    }
  }

  return {
    severityScore: score,
    desired,
    gated,
    previous,
    applied,
    upgraded,
  };
}

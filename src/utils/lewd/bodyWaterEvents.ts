/**
 * Drink, relieve, startle leak, and fear-void.
 * All of them spend or fill the same bladder squirt already drains.
 */

import type { Unit as DetailedUnit } from '../../types/characters';
import { readEmotion } from '../social/emotionState';
import { nudgeLewdEmotions } from './dispositionLewd';
import { applySoilToEquippedCloth } from './fluidSoil';
import {
  BODY_WATER,
  alcoholComposureDrop,
  bladderFillAny,
  bladderUrge01,
  gutSicknessForUnit,
  ingestFluid,
  setBladderFill01,
} from './bladderFill';

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function writeWater(
  unit: DetailedUnit,
  patch: Partial<DetailedUnit['lewdStats']['dynamic']>
): DetailedUnit {
  return {
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      dynamic: { ...unit.lewdStats.dynamic, ...patch },
    },
  };
}

function composureOf(unit: DetailedUnit): number {
  const raw = unit.socialStats?.static?.disposition?.composure;
  return raw != null && Number.isFinite(raw) ? raw : 5;
}

/** Sheet composure, loosened by BAC. Used for hold, not for the blush. */
function controlComposure(unit: DetailedUnit): number {
  return Math.max(0, composureOf(unit) - alcoholComposureDrop(unit));
}

function fearGate(unit: DetailedUnit): number {
  return (
    BODY_WATER.fearGateBase +
    controlComposure(unit) * BODY_WATER.fearGatePerComposure
  );
}

export function drinkClean(unit: DetailedUnit): DetailedUnit {
  return ingestFluid(unit, BODY_WATER.drinkClean);
}

export function drinkUnsafe(unit: DetailedUnit): DetailedUnit {
  return ingestFluid(unit, BODY_WATER.drinkUnsafe, BODY_WATER.unsafeSickness);
}

export function easeGutSickness(unit: DetailedUnit): DetailedUnit {
  return writeWater(unit, {
    gutSickness01: clamp01(gutSicknessForUnit(unit) - BODY_WATER.sicknessEase),
  });
}

export interface RelieveResult {
  unit: DetailedUnit;
  /** How much fill was passed. */
  emptied01: number;
}

/** A latrine trip. Empties to a small residual. No cloth soil. */
export function relieveBladder(unit: DetailedUnit): RelieveResult {
  const fill = bladderFillAny(unit);
  const left = Math.min(fill, BODY_WATER.relieveResidual);
  const emptied01 = Math.max(0, fill - left);
  let next = setBladderFill01(unit, left);
  if (emptied01 > 0.25 && bladderUrge01(unit) > 0.65) {
    next = nudgeLewdEmotions(next, { embarrassment: -4, joy: 3 }).unit;
  }
  return { unit: next, emptied01 };
}

function depositUrine(unit: DetailedUnit, fillSpent: number): DetailedUnit {
  if (!(fillSpent > 0.02)) return unit;
  return applySoilToEquippedCloth(unit, 'urine', fillSpent * 0.9).unit;
}

export interface LeakResult {
  unit: DetailedUnit;
  leaked: boolean;
  note: string;
}

/**
 * Jump scare. Women leak once the bladder is up and composure is ordinary-or-low.
 * Men leak only when very full and unsteady.
 */
export function startleLeak(unit: DetailedUnit): LeakResult {
  const fill = bladderFillAny(unit);
  const comp = composureOf(unit);
  const pressure = fill * (1.2 - controlComposure(unit) / 10);
  const female = unit.sex === 'F';
  const gate = female ? 0.4 : 0.82;
  const minFill = female ? 0.4 : 0.8;
  if (pressure < gate || fill < minFill) {
    return { unit, leaked: false, note: '' };
  }
  const spent = Math.max(
    0.05,
    Math.min(female ? 0.22 : 0.1, 0.06 + (pressure - gate) * 0.35)
  );
  let next = setBladderFill01(unit, fill - spent);
  next = depositUrine(next, spent);
  const emb = female ? 10 + (5 - comp) * 0.8 : 6;
  next = nudgeLewdEmotions(next, {
    embarrassment: emb,
    vulnerability: female ? 6 : 3,
    shock: 4,
  }).unit;
  return {
    unit: next,
    leaked: true,
    note: `${next.name} startles and leaks a little.`,
  };
}

export interface FearVoidResult {
  unit: DetailedUnit;
  voided: boolean;
  note: string;
}

/**
 * Fear at the continence gate empties a share of the bladder onto cloth.
 * One void per fear peak. Bravery changes how fear gets here, not the gate.
 * Alcohol lowers the composure the gate reads.
 */
export function applyFearIncontinence(unit: DetailedUnit): FearVoidResult {
  const fear = readEmotion(unit, 'fear');
  const gate = fearGate(unit);
  const latched = unit.lewdStats?.dynamic?.incontinenceLatch === true;
  if (fear < gate - BODY_WATER.fearLatchDrop) {
    if (!latched) return { unit, voided: false, note: '' };
    return {
      unit: writeWater(unit, { incontinenceLatch: false }),
      voided: false,
      note: '',
    };
  }
  const fill = bladderFillAny(unit);
  if (latched || fear < gate || fill < BODY_WATER.minFillToVoid) {
    return { unit, voided: false, note: '' };
  }
  const over = (fear - gate) / 22;
  const female = unit.sex === 'F';
  const frac =
    Math.max(0.25, Math.min(0.9, 0.25 + over * 0.5)) * (female ? 1 : 0.65);
  const spent = fill * frac;
  let next = setBladderFill01(unit, fill - spent);
  next = depositUrine(next, spent);
  next = writeWater(next, { incontinenceLatch: true });
  const comp = composureOf(unit);
  next = nudgeLewdEmotions(next, {
    embarrassment: 12 + Math.max(0, 5 - comp) * 1.2,
    vulnerability: 10,
    shock: 6,
  }).unit;
  return {
    unit: next,
    voided: true,
    note: `${next.name} loses hold of their bladder.`,
  };
}

/** Non-lewd wound fear, then the same continence check. */
export function applyWoundFear(
  unit: DetailedUnit,
  damagePercent: number
): { unit: DetailedUnit; note: string } {
  if (!(damagePercent > 0.05)) return { unit, note: '' };
  const feared = nudgeLewdEmotions(unit, {
    fear: 7 + damagePercent * 34,
  });
  const held = applyFearIncontinence(feared.unit);
  return { unit: held.unit, note: held.note };
}

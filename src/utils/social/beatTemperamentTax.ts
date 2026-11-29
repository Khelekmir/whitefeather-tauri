/**
 * Temperament + mood modulators for beat labor emotional tax and failure tax.
 */

import {
  parseTemperament,
  type TemperamentPrimary,
} from '../../data/social/temperaments';
import type { Unit as DetailedUnit } from '../../types/characters';
import { resolveMood, softHigh, softLow, levelsFromUnit } from './resolveMood';

function temperamentWeight(
  unit: DetailedUnit,
  targets: TemperamentPrimary[]
): number {
  const parsed = parseTemperament(unit.socialStats.static.temperament);
  let w = 0;
  if (targets.includes(parsed.primary)) w += parsed.primaryWeight;
  if (targets.includes(parsed.secondary)) w += 1 - parsed.primaryWeight;
  return Math.max(0, Math.min(1, w));
}

/**
 * Emotional tax mult on labor (duty × effort), distinct from body energy.
 * Melancholic/Phlegmatic: lower tax on solitary hard labor.
 * Sanguine/Choleric: higher restless tax alone on duty; company softens.
 */
export function temperamentLaborEmotionMult(
  unit: DetailedUnit,
  solo: boolean
): number {
  const calmLabor = temperamentWeight(unit, ['Melancholic', 'Phlegmatic']);
  const restless = temperamentWeight(unit, ['Sanguine', 'Choleric']);
  let m = 1 + restless * 0.4 - calmLabor * 0.4;
  if (!solo) m *= 0.82;
  const mood = resolveMood(unit).moodClass;
  if (mood === 'tired' || mood === 'overwhelmed') m *= 1.15;
  if (mood === 'driven') m *= 0.85;
  if (mood === 'playful') m *= 0.9;
  return Math.max(0.5, Math.min(1.55, m));
}

/**
 * Failure / mistake emotional tax.
 * Melancholic/Phlegmatic take being bad at the task hard; Sanguine/Choleric shrug.
 */
export function temperamentFailureMult(unit: DetailedUnit): number {
  const ruminative = temperamentWeight(unit, ['Melancholic', 'Phlegmatic']);
  const shrug = temperamentWeight(unit, ['Sanguine', 'Choleric']);
  let m = 1 + ruminative * 0.5 - shrug * 0.45;
  const levels = levelsFromUnit(unit);
  m *= 1 + 0.12 * softHigh(levels.shame) - 0.08 * softHigh(levels.pride);
  return Math.max(0.4, Math.min(1.7, m));
}

/** Body fatigue mult for physicalEffort → energy (CON / stamina / tired). */
export function bodyPhysicalFatigueMult(unit: DetailedUnit): number {
  const con = unit.combatStats.base.constitution ?? 8;
  const stam = unit.combatStats.base.staminaCap ?? 60;
  const mood = resolveMood(unit).moodClass;
  let m = 1 + (8 - con) * 0.045 + (70 - stam) * 0.004;
  if (mood === 'tired' || mood === 'overwhelmed') m *= 1.2;
  if (mood === 'driven') m *= 0.92;
  const energy = levelsFromUnit(unit).energy;
  m *= 1 + 0.15 * softLow(energy);
  return Math.max(0.65, Math.min(1.55, m));
}

/** Mental fatigue — energy/agency/mood; no strength gate. */
export function mentalFatigueMult(unit: DetailedUnit): number {
  const levels = levelsFromUnit(unit);
  const mood = resolveMood(unit).moodClass;
  let m =
    1 +
    0.18 * softLow(levels.energy) +
    0.16 * softLow(levels.agency) +
    0.12 * softHigh(levels.stress);
  if (mood === 'anxious' || mood === 'overwhelmed') m *= 1.12;
  if (mood === 'driven') m *= 0.88;
  return Math.max(0.7, Math.min(1.45, m));
}

/** Hazard sensitivity — worriers / low agency feel danger harder. */
export function hazardSensitivityMult(unit: DetailedUnit): number {
  const levels = levelsFromUnit(unit);
  const calm = temperamentWeight(unit, ['Phlegmatic']);
  const volatile = temperamentWeight(unit, ['Choleric', 'Melancholic']);
  let m =
    1 +
    0.28 * softHigh(levels.stress) +
    0.2 * softLow(levels.agency) -
    0.12 * calm +
    0.1 * volatile;
  return Math.max(0.55, Math.min(1.65, m));
}

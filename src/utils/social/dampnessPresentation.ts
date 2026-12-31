/**
 * Adult presentation tells for ♀ overworld / social dampness.
 *
 * Bodily track only — cycle ambient wetness + cloth soil + orifice film.
 * Not an emotion or durable pressure. Affect systems may *react* when soil
 * is noticed; they do not store dampness here.
 */

import type { Unit as DetailedUnit } from '../../types/characters';
import {
  bodilyStateFromHormones,
  feltWetnessForUnit,
  type CycleBodilyState,
} from '../lewd/cycleBodilyState';
import { hormonesForUnit } from '../lewd/ovulationCycle';
import {
  describeUnderwearWetness,
  type UnderwearWetnessReport,
} from '../lewd/undergarmentWetnessFlavor';

export type DampnessHintLevel =
  | 'dry'
  | 'hint'
  | 'noticeable'
  | 'marked'
  | 'soaked';

export interface DampnessPresentation {
  /** Female units only; null for male / no cycle. */
  applicable: boolean;
  level: DampnessHintLevel;
  /** 0–1 combined hint strength for UI / gates. */
  strength01: number;
  /** Cycle ambient floor 0–1 (mucus/hormones). */
  cycleWetness01: number;
  /** Mucus band blurb when available. */
  cycleBlurb: string | null;
  cloth: UnderwearWetnessReport | null;
  /** Short lab / HUD tag. */
  label: string;
  /** Player-facing social tell (empty when dry). */
  tell: string;
}

function levelFromStrength(s: number): DampnessHintLevel {
  if (s < 0.08) return 'dry';
  if (s < 0.22) return 'hint';
  if (s < 0.45) return 'noticeable';
  if (s < 0.7) return 'marked';
  return 'soaked';
}

function cycleTell(wetness01: number, blurb: string | null): string | null {
  if (wetness01 < 0.12) return null;
  if (wetness01 < 0.28) {
    return blurb
      ? `a faint natural slick (${blurb})`
      : 'a faint natural slick today';
  }
  if (wetness01 < 0.55) {
    return blurb
      ? `she reads naturally damp (${blurb})`
      : 'she reads naturally damp today';
  }
  return blurb
    ? `her cycle leaves her openly slick (${blurb})`
    : 'her cycle leaves her openly slick';
}

function clothTell(cloth: UnderwearWetnessReport): string | null {
  if (cloth.size === 'none') return null;
  return cloth.flavor;
}

/**
 * Read ♀ dampness presentation for social / overworld tells.
 * Combines cycle floor with cloth evidence; prefers cloth flavor when stained.
 */
export function describeDampnessPresentation(
  unit: DetailedUnit
): DampnessPresentation {
  if (unit.sex !== 'F') {
    return {
      applicable: false,
      level: 'dry',
      strength01: 0,
      cycleWetness01: 0,
      cycleBlurb: null,
      cloth: null,
      label: 'n/a',
      tell: '',
    };
  }

  const h = hormonesForUnit(unit);
  let bodily: CycleBodilyState | null = null;
  if (h) {
    bodily = bodilyStateFromHormones(
      h,
      unit.lewdStats.static.ovulationCycleLength || 28,
      {
        ambientSlickBias:
          unit.lewdStats.static.cycleFluidTraits?.ambientSlickBias,
      }
    );
  }

  const cycleWetness01 = bodily?.wetness01 ?? 0;
  const cycleBlurb = bodily?.blurb ?? null;
  const cloth = describeUnderwearWetness(unit);
  const felt = feltWetnessForUnit(unit, { bodily });

  const cloth01 = cloth.totalScore / 100;
  const felt01 = felt?.feltWetness ?? cycleWetness01;
  const strength01 = Math.max(
    0,
    Math.min(1, Math.max(cycleWetness01 * 0.85, cloth01, felt01 * 0.55))
  );
  const level = levelFromStrength(strength01);

  const cTell = clothTell(cloth);
  const cyTell = cycleTell(cycleWetness01, cycleBlurb);
  let tell = '';
  if (cTell && cyTell) tell = `${cTell} — ${cyTell}`;
  else if (cTell) tell = cTell;
  else if (cyTell) tell = cyTell;

  const label =
    level === 'dry'
      ? cyTell
        ? `hint · cycle`
        : 'dry'
      : cTell
        ? `${level} · cloth`
        : `${level} · cycle`;

  return {
    applicable: true,
    level,
    strength01,
    cycleWetness01,
    cycleBlurb,
    cloth,
    label,
    tell,
  };
}

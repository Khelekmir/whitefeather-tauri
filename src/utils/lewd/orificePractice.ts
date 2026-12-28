/**
 * Lived orifice practice → accommodation (background).
 * LewdExperience.anal / .vaginal.encounters drive milder stretch / jumps.
 * Giver sexual skill → pleasure is separate (not wired here).
 */

import type {
  LewdExperience,
  Unit as DetailedUnit,
} from '../../types/characters';
import { createDefaultLewdExperience } from '../../types/characters';
import { LEWD_TUNING as T } from './lewdTuning';
import type { OrificePlayFamily } from './orificePlayState';
import { practice01FromSessions } from './sexualTechnique';

export function experienceForFamily(
  unit: DetailedUnit,
  family: OrificePlayFamily
): LewdExperience {
  const exp = unit.lewdStats.static.experience;
  if (family === 'anal') return createDefaultLewdExperience(exp?.anal);
  if (family === 'vagina') return createDefaultLewdExperience(exp?.vaginal);
  return createDefaultLewdExperience();
}

/**
 * 0 = first times; →1 with diminishing returns from session count.
 * ~8 sessions ≈ 0.63; ~16 ≈ “significant” (~0.86).
 */
export function orificePractice01(
  unit: DetailedUnit,
  family: OrificePlayFamily
): number {
  if (family === 'mouth') return 0;
  const half = Math.max(1, T.orificePlay.orificePractice.halfLifeEncounters);
  const n = Math.max(0, experienceForFamily(unit, family).encounters);
  return practice01FromSessions(n, half);
}

export interface OrificePracticeMods {
  practice01: number;
  /** Added to openCapacity rank. */
  capacityBonus: number;
  /** Multiplies gentle stretch phys. */
  stretchMult: number;
  /** Multiplies jump phys. */
  jumpPhysMult: number;
}

export function orificePracticeMods(
  unit: DetailedUnit,
  family: OrificePlayFamily
): OrificePracticeMods {
  const P = T.orificePlay.orificePractice;
  const practice01 = orificePractice01(unit, family);
  return {
    practice01,
    capacityBonus: practice01 * P.capacityBonusAtFull,
    stretchMult: 1 - practice01 * (1 - P.stretchMultAtFull),
    jumpPhysMult: 1 - practice01 * (1 - P.jumpPhysMultAtFull),
  };
}

function patchFamilyExperience(
  unit: DetailedUnit,
  family: 'anal' | 'vaginal',
  patch: (prev: LewdExperience) => LewdExperience
): DetailedUnit {
  const prev = createDefaultLewdExperience(
    unit.lewdStats.static.experience?.[family]
  );
  return {
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      static: {
        ...unit.lewdStats.static,
        experience: {
          ...unit.lewdStats.static.experience,
          [family]: patch(prev),
        },
      },
    },
  };
}

/** +encounters (and optional partner tally). Marks first once practiced. */
export function addOrificeEncounters(
  unit: DetailedUnit,
  family: OrificePlayFamily,
  amount: number,
  partnerId?: string
): DetailedUnit {
  if (family === 'mouth' || !(amount > 0)) return unit;
  const key = family === 'anal' ? 'anal' : 'vaginal';
  return patchFamilyExperience(unit, key, (prev) => {
    const partners = { ...prev.partners };
    if (partnerId) {
      partners[partnerId] = (partners[partnerId] ?? 0) + amount;
    }
    const encounters = prev.encounters + amount;
    const first =
      prev.first === 'virgin' && encounters > 0 ? 'experienced' : prev.first;
    return { ...prev, encounters, partners, first };
  });
}

/**
 * Convert accepting practice seconds into encounter credit.
 * Returns whole encounters to grant and leftover seconds.
 */
export function practiceSecondsToEncounters(
  seconds: number,
  carrySeconds = 0
): { grant: number; remainderSeconds: number } {
  const need = Math.max(5, T.orificePlay.orificePractice.secondsPerEncounter);
  const total = Math.max(0, carrySeconds) + Math.max(0, seconds);
  const grant = Math.floor(total / need);
  return { grant, remainderSeconds: total - grant * need };
}

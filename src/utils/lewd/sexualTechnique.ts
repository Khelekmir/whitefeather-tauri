/**
 * Giver sexual technique from LewdExperience sessions → pleasure mult.
 * Same logarithmic session curve as orifice practice (see lewdTuning).
 *
 * Session unit: one meaningful scene of that act (not one Lab thrust).
 * Lab may drip toward at most one session credit per scene.
 */

import type {
  LewdExperience,
  Unit as DetailedUnit,
} from '../../types/characters';
import { createDefaultLewdExperience } from '../../types/characters';
import type { LewdChannel } from './lewdChannels';
import { LEWD_TUNING as T } from './lewdTuning';

export type LewdExperienceKey =
  | 'anal'
  | 'vaginal'
  | 'oralPitchMale'
  | 'oralPitchFemale'
  | 'oralReceiveMale'
  | 'oralReceiveFemale'
  | 'penisPitch'
  | 'fingerPitch';

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

/** Shared curve: sessions → 0..1 with half-life. */
export function practice01FromSessions(
  sessions: number,
  halfLife: number
): number {
  const half = Math.max(1, halfLife);
  return clamp01(1 - Math.exp(-Math.max(0, sessions) / half));
}

export function experienceEntry(
  unit: DetailedUnit,
  key: LewdExperienceKey
): LewdExperience {
  return createDefaultLewdExperience(unit.lewdStats.static.experience?.[key]);
}

export function techniquePractice01(
  unit: DetailedUnit,
  key: LewdExperienceKey
): number {
  const half = T.orificePlay.sexualTechnique.halfLifeSessions;
  return practice01FromSessions(experienceEntry(unit, key).encounters, half);
}

/**
 * Novice ~0.82 → full ~1.18. At ~16 sessions (2× half-life) ≈ 1.13 — “significant.”
 */
export function techniqueMultFromPractice01(practice01: number): number {
  const S = T.orificePlay.sexualTechnique;
  return S.multAtZero + (S.multAtFull - S.multAtZero) * clamp01(practice01);
}

export function techniqueMult(unit: DetailedUnit, key: LewdExperienceKey): number {
  return techniqueMultFromPractice01(techniquePractice01(unit, key));
}

/**
 * Which experience ledger a channel trains / reads for giver technique.
 * - Oral on ♀ / ♂ genitals → oralPitchFemale / oralPitchMale
 * - Penis into vagina/anus/rectum → penisPitch (orifice-agnostic)
 * - Finger/thumb on genitals or into orifice (incl. clit/labia tease) → fingerPitch
 */
export function techniqueKeyForGiverChannel(
  channel: LewdChannel,
  recipientSex: 'M' | 'F'
): LewdExperienceKey | null {
  const actor = channel.actorPart;
  const target = channel.targetPart;

  const oralActor = /^(tongue|lips|teeth|mouth)/i.test(actor);
  if (oralActor) {
    const femaleGenital =
      /^(clitoris|labia|mons|vagina|urethra|perin)/i.test(target);
    const maleGenital = /^(penis|testicles|urethra)/i.test(target);
    if (femaleGenital) return 'oralPitchFemale';
    if (maleGenital) return 'oralPitchMale';
    return null;
  }

  if (/^penis/i.test(actor)) {
    if (/^(vagina|anus|rectum)/i.test(target)) return 'penisPitch';
    return null;
  }

  if (/^(handFinger|handThumb|thumb)/i.test(actor)) {
    const femaleDigital =
      /^(clitoris|labia|mons|vagina|urethra|perin|anus|rectum)/i.test(target);
    const maleDigital = /^(penis|testicles|urethra|anus|rectum)/i.test(target);
    if (recipientSex === 'F' && femaleDigital) return 'fingerPitch';
    if (recipientSex === 'M' && maleDigital) return 'fingerPitch';
    return null;
  }

  return null;
}

export function giverTechniqueMultForChannel(
  giver: DetailedUnit,
  channel: LewdChannel,
  recipientSex: 'M' | 'F'
): number {
  const key = techniqueKeyForGiverChannel(channel, recipientSex);
  if (!key) return 1;
  return techniqueMult(giver, key);
}

function patchExperience(
  unit: DetailedUnit,
  key: LewdExperienceKey,
  patch: (prev: LewdExperience) => LewdExperience
): DetailedUnit {
  const prev = experienceEntry(unit, key);
  return {
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      static: {
        ...unit.lewdStats.static,
        experience: {
          ...unit.lewdStats.static.experience,
          [key]: patch(prev),
        },
      },
    },
  };
}

export function addTechniqueSessions(
  unit: DetailedUnit,
  key: LewdExperienceKey,
  amount: number,
  partnerId?: string
): DetailedUnit {
  if (!(amount > 0)) return unit;
  return patchExperience(unit, key, (prev) => {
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

export function techniqueSecondsToSessions(
  seconds: number,
  carrySeconds = 0
): { grant: number; remainderSeconds: number } {
  const need = Math.max(5, T.orificePlay.sexualTechnique.secondsPerSession);
  const total = Math.max(0, carrySeconds) + Math.max(0, seconds);
  const grant = Math.floor(total / need);
  return { grant, remainderSeconds: total - grant * need };
}

/**
 * Ephemeral will-to-resist + fear/bond helpers for mid-combat lewd.
 */
import type { Unit as DetailedUnit } from '../../types/characters';
import type { BondSnapshot } from '../lewd/intimacyBond';
import { derivePainLoad } from '../social/painLoad';
import { readEmotion } from '../social/emotionState';
import { readPersonalizedValue } from '../social/durablePressureState';
import { COMBAT_TUNING } from './combatTuning';
import { roundToThousandths } from './penalties';
import type { FighterState } from './resolveBasicAttack';
import type { ForcedPostureIntent } from './forcePosture';

function temperamentHardiness01(temperament: string): number {
  const t = COMBAT_TUNING.combatLewd.temperamentHardiness;
  const parts = temperament.split(/[-–—/]/).map((p) => p.trim());
  if (parts.length === 0) return 0.5;
  let sum = 0;
  let w = 0;
  parts.forEach((p, i) => {
    const key = Object.keys(t).find(
      (k) => k.toLowerCase() === p.toLowerCase()
    );
    const add = key ? t[key]! : 0;
    const weight = i === 0 ? 0.65 : 0.35;
    sum += (0.5 + add) * weight;
    w += weight;
  });
  return Math.max(0, Math.min(1, sum / Math.max(0.01, w)));
}

function personalityHardinessBias(personality: string): number {
  const table = COMBAT_TUNING.combatLewd.personalityHardiness;
  const lower = personality.toLowerCase();
  let bias = 0;
  for (const [kw, v] of Object.entries(table)) {
    if (lower.includes(kw)) bias += v;
  }
  return bias;
}

export function readVictimFear(unit: DetailedUnit): number {
  return readEmotion(unit, 'fear');
}

export function isTrustedBond(bond: BondSnapshot): boolean {
  const t = COMBAT_TUNING.combatLewd;
  return (
    bond.trust >= t.trustedTrustMin ||
    bond.affection >= t.trustedAffectionMin ||
    bond.warmth >= t.trustedWarmthMin
  );
}

/** Cold / enemy-ish: low trust+affection and not warm. */
export function isColdOrHostileBond(bond: BondSnapshot): boolean {
  return (
    !isTrustedBond(bond) &&
    bond.trust < 40 &&
    bond.affection < 35 &&
    bond.warmth < 25
  );
}

export function trustedBerserkFearMult(input: {
  aggressorBerserk: boolean;
  bond: BondSnapshot;
}): number {
  if (input.aggressorBerserk && isTrustedBond(input.bond)) {
    return COMBAT_TUNING.combatLewd.trustedBerserkFearMult;
  }
  return 1;
}

export function stress01FromVictim(unit: DetailedUnit): number {
  const fear01 = readVictimFear(unit) / 100;
  const stress = readPersonalizedValue(unit, 'stress') / 100;
  const agency = readPersonalizedValue(unit, 'agency') / 100;
  const pain = Math.min(1, derivePainLoad(unit.combatStats.itemizedHealth) / 40);
  const lowAgency = Math.max(0, 1 - agency);
  return Math.max(
    0,
    Math.min(1, fear01 * 0.35 + stress * 0.3 + pain * 0.25 + lowAgency * 0.2)
  );
}

export function hardiness01FromVictim(unit: DetailedUnit): number {
  const t = COMBAT_TUNING.combatLewd;
  const b = unit.combatStats.base;
  const social = unit.socialStats?.static;
  const temp =
    temperamentHardiness01(social?.temperament ?? 'neutral') +
    personalityHardinessBias(social?.personality ?? '');
  const con01 = Math.min(1.2, (b.constitution ?? 8) / t.conHardinessPivot);
  const flex01 = Math.min(1.2, (b.flexibility ?? 8) / t.flexHardinessPivot);
  const raw = temp * 0.55 + con01 * 0.28 + flex01 * 0.17;
  return Math.max(0, Math.min(1, raw));
}

export function deriveWillToResist(input: {
  victim: FighterState;
  intent?: ForcedPostureIntent;
}): number {
  const t = COMBAT_TUNING.combatLewd;
  const unit = input.victim.unit;
  const b = unit.combatStats.base;
  const stam = Math.max(0, b.staminaCurrent ?? 0);
  const stamCap = Math.max(1, b.staminaCap ?? 100);
  const stam01 = stam / stamCap;
  const hardiness01 = hardiness01FromVictim(unit);
  const stress01 = stress01FromVictim(unit);
  const fear01 = readVictimFear(unit) / 100;

  let raw =
    t.willDeriveBase +
    t.willFromHardiness * hardiness01 +
    t.willFromStamina * stam01 -
    t.willFromStress * stress01 -
    t.willFromFear * fear01;

  if (input.intent === 'seatedOral') {
    raw *= COMBAT_TUNING.forcePosture.seatedOralWillMult;
  }

  return roundToThousandths(
    Math.max(t.willMin, Math.min(t.willMax, raw))
  );
}

export function physicalProwess01(fighter: FighterState): number {
  const t = COMBAT_TUNING.combatLewd;
  const b = fighter.unit.combatStats.base;
  const raw =
    t.prowessSpdWeight * (b.speed ?? 8) +
    t.prowessReflexWeight * (b.reflex ?? 8) +
    t.prowessStrWeight * (b.strength ?? 8) +
    t.prowessConWeight * (b.constitution ?? 8) +
    t.prowessFlexWeight * (b.flexibility ?? 8);
  // Normalize roughly around pivot 10 × sum weights ≈ 10.
  return raw / 10;
}

export function struggleBeatGapMs(
  victim: FighterState,
  aggressor: FighterState
): number {
  const t = COMBAT_TUNING.combatLewd;
  const gap =
    (physicalProwess01(aggressor) - physicalProwess01(victim)) *
    t.prowessGapScale;
  // Higher aggressor prowess → shorter gaps (harder).
  const ms = 330 - gap * 8;
  return Math.round(
    Math.max(t.struggleGapMinMs, Math.min(t.struggleGapMaxMs, ms))
  );
}

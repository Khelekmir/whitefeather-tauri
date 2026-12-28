/**
 * Unarmed melee helpers: kick reach vs flexibility/height, robe/dress taxes,
 * and aim clamping for over-reach kicks.
 */
import type { AttackTargetKey } from '../../data/combat/attackTargets';
import type { Unit as DetailedUnit } from '../../types/characters';
import type { Item, ItemTemplate } from '../../types/items';
import { getItemTemplate } from '../../data/catalog/itemTemplates';
import { COMBAT_TUNING } from './combatTuning';
import type { UnarmedKind } from './calcAttackValue';
import { roundToThousandths } from './penalties';

/** Aim zones ordered high → low for kick reach clamp. */
export const KICK_AIM_HEIGHT_ORDER: readonly AttackTargetKey[] = [
  'head',
  'armLeft',
  'armRight',
  'chest',
  'stomach',
  'groin',
  'legLeft',
  'legRight',
] as const;

/**
 * Fraction of *defender* height (ground → crown) for the center of each aim zone.
 * Used with attacker kick reach (inches) to gate high kicks.
 */
export const AIM_ZONE_HEIGHT_FRAC: Record<AttackTargetKey, number> = {
  head: 0.97,
  armLeft: 0.8,
  armRight: 0.8,
  chest: 0.72,
  stomach: 0.58,
  groin: 0.48,
  legLeft: 0.3,
  legRight: 0.3,
};

export type RestrictiveHem = {
  restricts: boolean;
  /** Template that caused the restriction (if any). */
  garment: ItemTemplate | null;
  reason: string | null;
};

/**
 * Closed long/full hems (robe / dress) restrict high kicks unless slitHem.
 * Lyn's Sacaean tunic is long + slitHem → free movement.
 */
export function findRestrictiveHem(
  unit: DetailedUnit,
  itemsById: Record<string, Item>
): RestrictiveHem {
  const slots: Array<keyof DetailedUnit['equipment']> = [
    'shirt',
    'chest',
    'leg',
    'undershirt',
  ];
  for (const slot of slots) {
    const id = unit.equipment[slot];
    if (!id) continue;
    const item = itemsById[id];
    if (!item) continue;
    const tpl =
      getItemTemplate(item.templateId) ??
      (item as unknown as ItemTemplate);
    const len = tpl.garmentLength;
    if (len !== 'long' && len !== 'full') continue;
    if (tpl.flags?.slitHem || item.flags?.slitHem) continue;
    return {
      restricts: true,
      garment: tpl,
      reason: `${tpl.name} (closed ${len} hem)`,
    };
  }
  return { restricts: false, garment: null, reason: null };
}

/**
 * Max kick height as a multiple of the attacker's own height.
 * Calibrated: flex 11 ≈ shoulder (0.84), 15 ≈ crown (1.00), 17 ≈ slightly above (1.08).
 */
export function kickReachHeightMult(flexibility: number): number {
  const t = COMBAT_TUNING.unarmedMelee;
  const flex = Math.max(0, flexibility);
  const mult = t.reachMultBase + t.reachMultPerFlex * flex;
  return Math.max(t.reachMultMin, Math.min(t.reachMultMax, mult));
}

/** Absolute kick reach in inches (before garment cap). */
export function rawKickReachInches(
  attackerHeightInches: number,
  flexibility: number
): number {
  return attackerHeightInches * kickReachHeightMult(flexibility);
}

export type KickReachAssessment = {
  kind: UnarmedKind;
  flexibility: number;
  attackerHeight: number;
  defenderHeight: number;
  /** Reach after flexibility, before garment. */
  flexReachInches: number;
  /** Effective max height the foot/knee can land. */
  maxReachInches: number;
  hem: RestrictiveHem;
  /** Attack value multiplier from closed hem (1 if free). */
  forceMult: number;
  /** Extra miss chance added for this unarmed kind (+ hem). */
  missChanceAdd: number;
  requestedAim: AttackTargetKey;
  /** Aim after kick clamp / knee lock. */
  effectiveAim: AttackTargetKey;
  clamped: boolean;
  zoneHeightInches: number;
  canReachRequested: boolean;
  notes: string[];
};

function zoneHeightInches(
  defenderHeight: number,
  aim: AttackTargetKey
): number {
  return defenderHeight * (AIM_ZONE_HEIGHT_FRAC[aim] ?? 0.7);
}

function highestReachableAim(
  maxReachInches: number,
  defenderHeight: number,
  preferred: AttackTargetKey
): AttackTargetKey {
  const preferredH = zoneHeightInches(defenderHeight, preferred);
  if (preferredH <= maxReachInches + 1e-6) return preferred;
  for (const aim of KICK_AIM_HEIGHT_ORDER) {
    if (zoneHeightInches(defenderHeight, aim) <= maxReachInches + 1e-6) {
      return aim;
    }
  }
  return 'legLeft';
}

/**
 * Assess unarmed body strikes for lab or resolve: reach, hem tax, aim clamp.
 * Hand / head / teeth strikes: no reach gate.
 * Knee: locked to groin (always treated as reachable).
 * Kick: clamp aim down to highest reachable zone when over-flexed / hemmed.
 */
export function assessUnarmedMelee(input: {
  kind: UnarmedKind;
  attacker: DetailedUnit;
  defender: DetailedUnit;
  itemsById: Record<string, Item>;
  aim: AttackTargetKey;
}): KickReachAssessment {
  const t = COMBAT_TUNING.unarmedMelee;
  const { kind, attacker, defender, itemsById } = input;
  const flexibility = attacker.combatStats.base.flexibility ?? 8;
  const attackerHeight = Math.max(1, attacker.height);
  const defenderHeight = Math.max(1, defender.height);
  const flexReach = rawKickReachInches(attackerHeight, flexibility);
  const hem = findRestrictiveHem(attacker, itemsById);
  const notes: string[] = [];
  const isKick = kind === 'kick';
  const isKnee = kind === 'knee';

  let maxReach = flexReach;
  let forceMult = 1;
  if (hem.restricts) {
    maxReach = Math.min(maxReach, attackerHeight * t.hemMaxReachHeightFrac);
    if (isKick) {
      forceMult = t.hemKickForceMult;
      notes.push(
        `Closed hem (${hem.reason}) caps kick below waist and ×${forceMult.toFixed(2)} force.`
      );
    } else if (isKnee) {
      forceMult = t.hemKneeForceMult;
      notes.push(
        `Closed hem (${hem.reason}) softens knee strike ×${forceMult.toFixed(2)} force.`
      );
    }
  }

  let missChanceAdd = 0;
  if (isKick) missChanceAdd += t.kickMissChanceAdd;
  else if (isKnee) missChanceAdd += t.kneeMissChanceAdd;
  // Hand / head / teeth stay at baseline competence miss.

  let requestedAim = input.aim;
  let effectiveAim = input.aim;
  let clamped = false;

  if (isKnee) {
    requestedAim = 'groin';
    effectiveAim = 'groin';
    if (input.aim !== 'groin') {
      notes.push('Knee strike locks aim to groin.');
    }
  } else if (isKick) {
    const zoneH = zoneHeightInches(defenderHeight, requestedAim);
    const can = zoneH <= maxReach + 1e-6;
    if (!can) {
      effectiveAim = highestReachableAim(
        maxReach,
        defenderHeight,
        requestedAim
      );
      clamped = effectiveAim !== requestedAim;
      notes.push(
        `Kick reach ${maxReach.toFixed(1)}" cannot make ${requestedAim} on ${defender.name} (${zoneH.toFixed(1)}") — clamped to ${effectiveAim}.`
      );
    }
  }

  const zoneH = zoneHeightInches(defenderHeight, requestedAim);
  return {
    kind,
    flexibility,
    attackerHeight,
    defenderHeight,
    flexReachInches: roundToThousandths(flexReach),
    maxReachInches: roundToThousandths(maxReach),
    hem,
    forceMult,
    missChanceAdd,
    requestedAim,
    effectiveAim,
    clamped,
    zoneHeightInches: roundToThousandths(zoneH),
    canReachRequested: !isKick || zoneH <= maxReach + 1e-6 || isKnee,
    notes,
  };
}

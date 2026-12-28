/**
 * Predatory Subdue AI — lust floor + directed desireHeat × phys/presentation.
 * Lab / combat intent only; encounter beats and combat-act heat writers later.
 */
import type { AttackTargetKey } from '../../data/combat/attackTargets';
import type { Unit as DetailedUnit } from '../../types/characters';
import type { BondSnapshot } from '../lewd/intimacyBond';
import { bondFromEdge } from '../lewd/intimacyBond';
import {
  effectiveAllure,
  presentationHeatMult,
} from '../lewd/clothingPresentation';
import { physicalAttractionScore } from '../lewd/physicalAttraction';
import type { RelationshipGraph } from '../social/relationshipState';
import { getEdge } from '../social/relationshipState';
import { COMBAT_TUNING } from './combatTuning';
import { summarizeBleed } from './deriveHealthPool';
import { roundToThousandths } from './penalties';
import type { FighterState } from './resolveBasicAttack';
import { findHeldWeaponSlot } from './weaponDisarm';
import {
  pickAiForcedPosture,
  type ForcedPostureIntent,
} from './forcePosture';
import {
  aimToSubdueLocus,
  suggestAimForLocus,
  type SubdueHold,
  type SubdueLocus,
} from './subdueHold';

export type PredatoryIntentKind =
  | 'attack'
  | 'subdue'
  | 'struggle'
  | 'forcePosture';

export interface PredatoryScoreBreakdown {
  score: number;
  lust01: number;
  heat01: number;
  desire01: number;
  phys01: number;
  presentation01: number;
  drive01: number;
  appeal01: number;
  healthOk: boolean;
  lustFloorMet: boolean;
  preferSubdue: boolean;
  berserk: boolean;
  hpFraction: number;
  bleedRate: number;
  staminaFrac: number;
  reasons: string[];
}

export type PredatoryIntent =
  | {
      kind: 'attack';
      score: number;
      breakdown: PredatoryScoreBreakdown;
      reasons: string[];
    }
  | {
      kind: 'subdue';
      aim: AttackTargetKey;
      locus: SubdueLocus;
      score: number;
      breakdown: PredatoryScoreBreakdown;
      reasons: string[];
    }
  | {
      kind: 'struggle';
      score: number;
      breakdown: PredatoryScoreBreakdown;
      reasons: string[];
    }
  | {
      kind: 'forcePosture';
      intent: ForcedPostureIntent;
      score: number;
      breakdown: PredatoryScoreBreakdown;
      reasons: string[];
    };

export interface PredatoryEvaluateOpts {
  /** Lab / affliction stub — bypasses strict health gate; lifts lust to floor. */
  berserk?: boolean;
  /** Directed bond predator → prey. Prefer over graph when provided. */
  bond?: BondSnapshot | null;
  /** Cast relationship graph; used when bond omitted. */
  graph?: RelationshipGraph | null;
  /** Override standing lust 0–100 (tests / lab). */
  lustOverride?: number;
  /** Override desireHeat 0–100 (tests / lab). */
  heatOverride?: number;
  /** Predator already Caught — Struggle path. */
  predatorHold?: SubdueHold | null;
  /**
   * Predator currently holds prey (Subdue landed). Prefer Force Posture when
   * predatory score still wants control / berserk.
   */
  holdingPrey?: SubdueHold | null;
  rng?: () => number;
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function fighterHpFraction(f: FighterState): number {
  const b = f.unit.combatStats.base;
  const cap = Math.max(0.001, b.health);
  if (Number.isFinite(b.healthCurrent)) {
    return clamp01(b.healthCurrent / cap);
  }
  return 1;
}

function fighterStaminaFrac(f: FighterState): number {
  const b = f.unit.combatStats.base;
  const cap = Math.max(0.001, b.staminaCap ?? 100);
  return clamp01((b.staminaCurrent ?? cap) / cap);
}

export function resolvePredatoryBond(
  predator: DetailedUnit,
  prey: DetailedUnit,
  opts: Pick<PredatoryEvaluateOpts, 'bond' | 'graph'> = {}
): BondSnapshot {
  if (opts.bond) return opts.bond;
  if (opts.graph) {
    return bondFromEdge(getEdge(opts.graph, predator.id, prey.id));
  }
  return bondFromEdge(null);
}

/**
 * Score how strongly `predator` wants to Subdue `prey` right now.
 * Does not choose the act — see `evaluatePredatoryIntent`.
 */
export function scorePredatoryInterest(
  predator: FighterState,
  prey: FighterState,
  opts: PredatoryEvaluateOpts = {}
): PredatoryScoreBreakdown {
  const t = COMBAT_TUNING.predatory;
  const berserk = !!opts.berserk;
  const reasons: string[] = [];

  const hpFraction = fighterHpFraction(predator);
  const bleedRate = summarizeBleed(predator.unit.combatStats.itemizedHealth)
    .totalBleedRate;
  const staminaFrac = fighterStaminaFrac(predator);

  const healthOk =
    berserk ||
    (hpFraction >= t.hpFloor &&
      bleedRate <= t.bleedMax &&
      staminaFrac >= t.stamFloor);

  if (!healthOk) {
    reasons.push(
      `health gate (HP ${(hpFraction * 100).toFixed(0)}% bleed ${bleedRate.toFixed(2)} stam ${(staminaFrac * 100).toFixed(0)}%)`
    );
  } else if (berserk) {
    reasons.push('berserk — health gate bypassed');
  }

  const bond = resolvePredatoryBond(predator.unit, prey.unit, opts);
  const lustRaw =
    opts.lustOverride != null
      ? opts.lustOverride
      : predator.unit.lewdStats.dynamic.lust;
  let lust01 = clamp01(lustRaw / 100);
  // Berserk: treat as at least lustFloor so directed heat can still rank targets.
  if (berserk && lust01 < t.lustFloor) {
    lust01 = t.lustFloor;
    reasons.push(`berserk lust floor → ${(lust01 * 100).toFixed(0)}`);
  }

  const heatRaw =
    opts.heatOverride != null ? opts.heatOverride : bond.desireHeat;
  const heat01 = clamp01(heatRaw / 100);
  const desire01 = clamp01(bond.desire / 100);

  const physScore = physicalAttractionScore(predator.unit, prey.unit);
  const phys01 = clamp01(physScore / 10);
  const allure = effectiveAllure(prey.unit, prey.itemsById);
  // Allure 0–10, then presentation heat mult (5 → ×1) for revealing kits.
  const pres01 = clamp01((allure / 10) * presentationHeatMult(allure));

  const drive01 = clamp01(
    t.lustWeight * lust01 +
      t.heatWeight * heat01 +
      t.desireWeight * desire01
  );
  const appeal01 = clamp01(
    t.physWeight * phys01 + t.presentationWeight * pres01
  );
  // Additive: lust/heat choose the target; phys/presentation scale how hard.
  let raw =
    t.lustWeight * lust01 +
    t.heatWeight * heat01 +
    t.desireWeight * desire01 +
    t.physWeight * phys01 +
    t.presentationWeight * pres01;
  if (berserk) raw *= t.berserkMult;
  const score = roundToThousandths(clamp01(raw));

  const lustFloorMet = lust01 >= t.lustFloor;
  if (!lustFloorMet) {
    reasons.push(`lust below floor (${(lust01 * 100).toFixed(0)} < ${(t.lustFloor * 100).toFixed(0)})`);
  }

  const preferSubdue =
    !predator.unit.combatStats.incapacitated &&
    healthOk &&
    lustFloorMet &&
    score >= t.preferThreshold;

  if (preferSubdue) {
    reasons.push(
      `prefer Subdue score ${score.toFixed(2)} (lust ${(lust01 * 100).toFixed(0)} heat ${(heat01 * 100).toFixed(0)} phys ${physScore.toFixed(1)} allure ${allure.toFixed(1)})`
    );
  } else if (score < t.preferThreshold && lustFloorMet && healthOk) {
    reasons.push(
      `score ${score.toFixed(2)} < prefer ${t.preferThreshold} — Attack`
    );
  }

  return {
    score,
    lust01: roundToThousandths(lust01),
    heat01: roundToThousandths(heat01),
    desire01: roundToThousandths(desire01),
    phys01: roundToThousandths(phys01),
    presentation01: roundToThousandths(pres01),
    drive01: roundToThousandths(drive01),
    appeal01: roundToThousandths(appeal01),
    healthOk,
    lustFloorMet,
    preferSubdue,
    berserk,
    hpFraction: roundToThousandths(hpFraction),
    bleedRate: roundToThousandths(bleedRate),
    staminaFrac: roundToThousandths(staminaFrac),
    reasons,
  };
}

function pickSubdueAim(
  _predator: FighterState,
  prey: FighterState,
  breakdown: PredatoryScoreBreakdown,
  rng: () => number
): { aim: AttackTargetKey; locus: SubdueLocus } {
  const t = COMBAT_TUNING.predatory;
  const held = findHeldWeaponSlot(prey);
  const dominant = prey.unit.combatStats.dominantHand ?? 'right';

  // Hot desire + weapon in hand → often seize the weapon wrist (pry synergy).
  if (
    held &&
    breakdown.heat01 + breakdown.phys01 > 0.9 &&
    rng() < t.wristWeaponBias
  ) {
    const aim = suggestAimForLocus('wristWeapon', dominant);
    const mapped = aimToSubdueLocus(aim, prey);
    return { aim, locus: mapped.locus };
  }

  // Default control grab — clothing (collar / sash).
  const aim = suggestAimForLocus('clothing', dominant);
  const mapped = aimToSubdueLocus(aim, prey);
  return { aim, locus: mapped.locus };
}

/**
 * Choose Attack / Subdue / Struggle for a predator facing one prey.
 */
export function evaluatePredatoryIntent(
  predator: FighterState,
  prey: FighterState,
  opts: PredatoryEvaluateOpts = {}
): PredatoryIntent {
  const breakdown = scorePredatoryInterest(predator, prey, opts);
  const reasons = [...breakdown.reasons];

  if (predator.unit.combatStats.incapacitated) {
    return {
      kind: 'attack',
      score: breakdown.score,
      breakdown,
      reasons: ['incapacitated — no predatory act'],
    };
  }

  // Already Caught: Struggle (especially if weapon hand seized).
  if (opts.predatorHold) {
    reasons.push(
      `Caught (${opts.predatorHold.label}) — Struggle`
    );
    return {
      kind: 'struggle',
      score: breakdown.score,
      breakdown,
      reasons,
    };
  }

  // Holding prey: escalate to Force Posture when still predatory / berserk.
  if (opts.holdingPrey && (breakdown.preferSubdue || breakdown.berserk)) {
    const intent = pickAiForcedPosture(
      opts.holdingPrey.locus,
      opts.rng ?? Math.random
    );
    reasons.push(
      `holding ${opts.holdingPrey.label} — Force Posture ${intent}`
    );
    return {
      kind: 'forcePosture',
      intent,
      score: breakdown.score,
      breakdown,
      reasons,
    };
  }

  if (breakdown.preferSubdue) {
    const { aim, locus } = pickSubdueAim(
      predator,
      prey,
      breakdown,
      opts.rng ?? Math.random
    );
    reasons.push(`aim ${aim} → ${locus}`);
    return {
      kind: 'subdue',
      aim,
      locus,
      score: breakdown.score,
      breakdown,
      reasons,
    };
  }

  return {
    kind: 'attack',
    score: breakdown.score,
    breakdown,
    reasons,
  };
}

export function formatPredatoryIntentLog(
  predatorName: string,
  preyName: string,
  intent: PredatoryIntent
): string {
  const b = intent.breakdown;
  const bits = [
    `score ${intent.score.toFixed(2)}`,
    `lust ${(b.lust01 * 100).toFixed(0)}`,
    `heat ${(b.heat01 * 100).toFixed(0)}`,
    `phys ${(b.phys01 * 10).toFixed(1)}`,
    `allure ${(b.presentation01 * 10).toFixed(1)}`,
  ];
  if (b.berserk) bits.push('berserk');
  if (!b.healthOk) bits.push('unhealthy');

  if (intent.kind === 'subdue') {
    return `[predatory] ${predatorName} Subdue ${preyName} · ${intent.locus} · ${bits.join(' · ')}`;
  }
  if (intent.kind === 'struggle') {
    return `[predatory] ${predatorName} Struggle · ${bits.join(' · ')}`;
  }
  if (intent.kind === 'forcePosture') {
    return `[predatory] ${predatorName} Force Posture ${preyName} · ${intent.intent} · ${bits.join(' · ')}`;
  }
  return `[predatory] ${predatorName} Attack ${preyName} · ${bits.join(' · ')}`;
}

/**
 * Exclusive interest damp + asymmetric guilt.
 *
 * Intimate Desire accrual with partner P:
 * - cools desireHeat toward all other people (universal)
 * - spikes ST guilt toward recognized high-affection commitments
 * Skinship-only beats skip both.
 *
 * Female feelers only — two mitigators (any woman may hold the knobs):
 * - sapphicSideNorm01: softens guilt when partner or owed other is female
 * - elimiteSexDoctrine01: softens guilt for non–M↔F vaginal-penetration acts
 */

import type { Unit as DetailedUnit } from '../../types/characters';
import { LEWD_TUNING as T } from '../lewd/lewdTuning';
import { isSkinshipIntimacyTier } from '../lewd/intimacyBond';
import type { LewdChannel } from '../lewd/lewdChannels';
import { getLewdAction, getLewdBit } from '../lewd/lewdCatalogAccess';
import {
  ensureEdge,
  getEdge,
  setShortTerm,
  type RelationshipGraph,
} from './relationshipState';

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

export function recognizesSameSexCommitment(feeler: DetailedUnit): boolean {
  const s = feeler.lewdStats.static;
  if (feeler.sex === 'F') return !!(s.whitefeather || s.attractedToGirls || s.whitewing);
  return false;
}

/** Can this feeler treat edge → other as a romantic commitment to betray? */
export function commitmentRecognized(
  feeler: DetailedUnit,
  other: DetailedUnit
): boolean {
  if (feeler.sex === other.sex) {
    return recognizesSameSexCommitment(feeler);
  }
  // Cross-sex: always recognized when affection/desire floors met.
  return true;
}

/**
 * Significant affection required. Desire floor or very high affection.
 * Platonic mid-affection / low-Desire comrades are not guilt targets.
 */
export function isRomanticCommitment(
  feeler: DetailedUnit,
  other: DetailedUnit,
  graph: RelationshipGraph
): boolean {
  if (!commitmentRecognized(feeler, other)) return false;
  const edge = getEdge(graph, feeler.id, other.id);
  if (!edge) return false;
  const E = T.bond.exclusiveInterest;
  const aff = edge.longTerm.affection;
  const des = edge.longTerm.desire;
  if (aff < E.affectionMin) return false;
  return des >= E.desireFloor || aff >= E.affectionHigh;
}

/**
 * How serious the owed bond is (0–1), for guilt magnitude after the gate.
 * Remaps Aff above affectionMin + Desire/100; floor keeps mild commitments audible.
 */
export function owedCommitmentStrength01(
  feeler: DetailedUnit,
  other: DetailedUnit,
  graph: RelationshipGraph
): number {
  const edge = getEdge(graph, feeler.id, other.id);
  if (!edge) return T.bond.exclusiveInterest.owedStrengthFloor;
  const E = T.bond.exclusiveInterest;
  const aff = edge.longTerm.affection;
  const des = edge.longTerm.desire;
  const affSpan = Math.max(0, (aff - E.affectionMin) / Math.max(1, 100 - E.affectionMin));
  const desSpan = clamp01(des / 100);
  const raw =
    affSpan * E.owedAffectionShare + desSpan * E.owedDesireShare;
  return clamp01(E.owedStrengthFloor + (1 - E.owedStrengthFloor) * clamp01(raw));
}

export function beatIsSkinshipOnly(channels: LewdChannel[], sex: 'M' | 'F'): boolean {
  if (channels.length < 1) return true;
  for (const ch of channels) {
    const action = getLewdAction(ch.actionId);
    if (!action) continue;
    const targetBit = getLewdBit(sex, ch.targetPart);
    const targetInt = targetBit?.intimacy ?? 0;
    if (!isSkinshipIntimacyTier(action.intimacy, targetInt)) return false;
  }
  return true;
}

export function intimacyScale01FromChannels(
  channels: LewdChannel[],
  sex: 'M' | 'F'
): number {
  let maxReq = 0;
  for (const ch of channels) {
    const action = getLewdAction(ch.actionId);
    if (!action) continue;
    const targetBit = getLewdBit(sex, ch.targetPart);
    maxReq = Math.max(maxReq, action.intimacy, targetBit?.intimacy ?? 0);
  }
  // ~4 skinship ceiling → 0; ~10 genital → 1
  return clamp01((maxReq - 4) / 6);
}

/** Act looks like M↔F vaginal penetration (doctrine does not relieve guilt). */
export function isMaleFemaleVaginalPenetration(
  feeler: DetailedUnit,
  partner: DetailedUnit,
  channels: LewdChannel[]
): boolean {
  const pair =
    (feeler.sex === 'F' && partner.sex === 'M') ||
    (feeler.sex === 'M' && partner.sex === 'F');
  if (!pair) return false;
  const female = feeler.sex === 'F' ? feeler : partner;
  const receiving = channels.some((ch) =>
    /^(vagina)/i.test(ch.targetPart) &&
    (/^penis/i.test(ch.actorPart) || ch.actionId === 'thrust' || ch.actionId === 'grind')
  );
  // If feeler is male pitching into vagina, or female receiving.
  void female;
  return receiving;
}

/**
 * Sapphic side-norm mitigation (0–1). Doctrine is applied separately.
 * High = “women with women (incl. on the side) is normal.”
 */
function sapphicSideNormMitigation01(feeler: DetailedUnit): number {
  const w = T.bond.exclusiveInterest.sapphicNormWeight;
  return clamp01(w * (feeler.lewdStats.static.sapphicSideNorm01 ?? 0));
}

/** Guilt triangle involves a woman as partner or as owed commitment. */
function isSapphicRelevantTriangle(
  partner: DetailedUnit,
  other: DetailedUnit
): boolean {
  return partner.sex === 'F' || other.sex === 'F';
}

function doctrineGuiltRelief01(
  feeler: DetailedUnit,
  partner: DetailedUnit,
  channels: LewdChannel[]
): number {
  const doctrine = feeler.lewdStats.static.elimiteSexDoctrine01 ?? 0;
  if (!(doctrine > 0)) return 0;
  if (isMaleFemaleVaginalPenetration(feeler, partner, channels)) return 0;
  return clamp01(doctrine * T.bond.exclusiveInterest.doctrineGuiltRelief);
}

function pairStrength01(
  graph: RelationshipGraph,
  feeler: DetailedUnit,
  partner: DetailedUnit
): number {
  const E = T.bond.exclusiveInterest;
  const edge = getEdge(graph, feeler.id, partner.id);
  if (!edge) return 0.35;
  return clamp01(
    (edge.longTerm.desire / 100) * E.pairDesireShare +
      (edge.shortTerm.desireHeat / 100) * E.pairHeatShare +
      (edge.longTerm.affection / 100) * E.pairAffectionShare
  );
}

export interface ExclusiveInterestResult {
  graph: RelationshipGraph;
  cooledEdgeCount: number;
  guiltEdgeCount: number;
  totalCool: number;
  totalGuilt: number;
}

export interface ExclusiveInterestInput {
  graph: RelationshipGraph;
  feeler: DetailedUnit;
  partner: DetailedUnit;
  /** Units keyed by id (for sex / belief). */
  unitsById: Record<string, DetailedUnit>;
  /** Heat just accrued feeler→partner (0 if none). */
  accruedHeat: number;
  channels?: LewdChannel[];
  /**
   * Sex of the body being touched (for skinship / intimacy scale from channels).
   * Lewd beats: recipient. Defaults to partner.sex.
   */
  channelTargetSex?: 'M' | 'F';
  /** When true, skip (skinship-only). Auto-detected from channels if omitted. */
  skinshipOnly?: boolean;
  /** Override intimacy scale 0–1 (social beats). */
  intimacyScale01?: number;
}

/**
 * After intimate Desire accrual toward partner: cool other heats; guilt commitments.
 */
export function applyExclusiveInterestOnAccrual(
  input: ExclusiveInterestInput
): ExclusiveInterestResult {
  const {
    feeler,
    partner,
    unitsById,
    accruedHeat,
  } = input;
  let graph = input.graph;
  const channels = input.channels ?? [];
  const targetSex = input.channelTargetSex ?? partner.sex;
  const skinshipOnly =
    input.skinshipOnly ??
    (channels.length > 0 ? beatIsSkinshipOnly(channels, targetSex) : false);

  if (skinshipOnly || !(accruedHeat > 0.05)) {
    return {
      graph,
      cooledEdgeCount: 0,
      guiltEdgeCount: 0,
      totalCool: 0,
      totalGuilt: 0,
    };
  }

  const E = T.bond.exclusiveInterest;
  const strength = pairStrength01(graph, feeler, partner);
  const intimacy01 =
    input.intimacyScale01 ??
    (channels.length > 0
      ? intimacyScale01FromChannels(channels, targetSex)
      : 0.55);

  const coolBudget = accruedHeat * E.coolShare * Math.max(0.25, strength);
  let cooledEdgeCount = 0;
  let totalCool = 0;
  let guiltEdgeCount = 0;
  let totalGuilt = 0;

  const feelerIsFemale = feeler.sex === 'F';
  const sapphicNormMit = feelerIsFemale ? sapphicSideNormMitigation01(feeler) : 0;
  const doctrineRelief = feelerIsFemale
    ? doctrineGuiltRelief01(feeler, partner, channels)
    : 0;

  for (const [id, other] of Object.entries(unitsById)) {
    if (id === feeler.id || id === partner.id) continue;

    graph = ensureEdge(graph, feeler, other);
    const edge = getEdge(graph, feeler.id, other.id)!;

    // Universal heat cool.
    if (edge.shortTerm.desireHeat > 0 && coolBudget > 0) {
      const cool = Math.min(edge.shortTerm.desireHeat, coolBudget);
      if (cool > 0.05) {
        graph = setShortTerm(
          graph,
          feeler,
          other,
          'desireHeat',
          edge.shortTerm.desireHeat - cool
        );
        cooledEdgeCount += 1;
        totalCool += cool;
      }
    }

    // Guilt only toward significant-affection recognized commitments.
    if (!isRomanticCommitment(feeler, other, graph)) continue;

    const owed = owedCommitmentStrength01(feeler, other, graph);
    let guilt =
      E.baseGuilt * intimacy01 * Math.max(0.35, strength) * owed;

    // Female feeler: sapphic side-norm softens guilt when partner or owed other is F.
    // (With a woman → less guilt toward anyone owed; with a man → less guilt toward women.)
    // Cross-sex-only triangles (F with M, guilt toward another M) ignore sapphic norm.
    if (feelerIsFemale && sapphicNormMit > 0 && isSapphicRelevantTriangle(partner, other)) {
      guilt *= 1 - sapphicNormMit;
    }
    // Female feeler: Elimine-sect doctrine softens non–M↔F-PIV acts.
    if (feelerIsFemale && doctrineRelief > 0) {
      guilt *= 1 - doctrineRelief;
    }

    if (guilt < 1) continue;
    const fresh = getEdge(graph, feeler.id, other.id)!;
    graph = setShortTerm(
      graph,
      feeler,
      other,
      'guilt',
      fresh.shortTerm.guilt + guilt
    );
    guiltEdgeCount += 1;
    totalGuilt += guilt;
  }

  return { graph, cooledEdgeCount, guiltEdgeCount, totalCool, totalGuilt };
}

/**
 * @deprecated Prefer applyExclusiveInterestOnAccrual. Kept as thin wrapper
 * for old call sites; affection-alone gate removed.
 */
export function applyRomanticGuiltTowardOthers(
  graph: RelationshipGraph,
  feeler: DetailedUnit,
  engagedWith: DetailedUnit,
  others: DetailedUnit[],
  guiltSpike = 35
): RelationshipGraph {
  const unitsById: Record<string, DetailedUnit> = {
    [feeler.id]: feeler,
    [engagedWith.id]: engagedWith,
  };
  for (const o of others) unitsById[o.id] = o;
  // Fake a non-skinship intimate accrual so guilt path runs.
  const r = applyExclusiveInterestOnAccrual({
    graph,
    feeler,
    partner: engagedWith,
    unitsById,
    accruedHeat: Math.max(8, guiltSpike * 0.4),
    skinshipOnly: false,
    intimacyScale01: clamp01(guiltSpike / 35),
    channels: [
      {
        actorPart: 'lips',
        actionId: 'kiss',
        targetPart: 'lips',
        intensity: 5,
      },
    ],
  });
  return r.graph;
}

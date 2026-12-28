/**
 * SoftCap-aware desireHeat accrual from intimacy-allowed lewd beats.
 * Skinship drips slowly; charged (breast+) medium; genital fastest — then
 * Pass Time crystallization fills LT Desire up to sexualDesireSoftCap.
 */

import type { Unit as DetailedUnit } from '../../types/characters';
import {
  canAccrueSexualDesire,
  getEdge,
  nudgeShortTerm,
  orientationResistance01,
  sexualDesireSoftCap,
  type RelationshipGraph,
} from '../social/relationshipState';
import { getLewdBit } from './lewdCatalogAccess';
import {
  effectiveOrientationResistance,
  isSkinshipIntimacyTier,
} from './intimacyBond';
import { LEWD_TUNING as T } from './lewdTuning';
import type { ResolvedChannel } from './lewdChannels';
import { physicalAttractionHeatMult } from './physicalAttraction';
import {
  effectiveAllure,
  presentationHeatMult,
} from './clothingPresentation';
import type { Item } from '../../types/items';
import { applyExclusiveInterestOnAccrual } from '../social/exclusiveInterest';

export type DesireHeatDripTier = 'skinship' | 'charged' | 'genital';

export function classifyDesireHeatTier(
  actionIntimacy: number,
  targetPart: string,
  targetIntimacy: number
): DesireHeatDripTier {
  if (
    /^(mons|labia|clitoris|urethra|vagina|perinium|anus|rectum)/i.test(
      targetPart
    )
  ) {
    return 'genital';
  }
  if (isSkinshipIntimacyTier(actionIntimacy, targetIntimacy)) return 'skinship';
  return 'charged';
}

function tierRank(tier: DesireHeatDripTier): number {
  if (tier === 'genital') return 2;
  if (tier === 'charged') return 1;
  return 0;
}

function rateForTier(tier: DesireHeatDripTier): number {
  const D = T.bond.desireHeatDrip;
  if (tier === 'genital') return D.genitalPerSec;
  if (tier === 'charged') return D.chargedPerSec;
  return D.skinshipPerSec;
}

/**
 * @deprecated Prefer physicalAttractionHeatMult(observer, target).
 * Kept for clothing-allure experiments; ignores observer prefs.
 */
export function allureHeatMult(targetAllure: number): number {
  const span = T.bond.desireHeatDrip.allureHeatHalfSpan;
  const a = Number.isFinite(targetAllure) ? targetAllure : 5;
  const m = 1 + ((a - 5) / 5) * span;
  return Math.max(1 - span, Math.min(1 + span, m));
}

export interface DesireHeatDripResult {
  graph: RelationshipGraph;
  /** Recipient → proactive desireHeat added this beat (pre-clamp observed delta). */
  recipientDelta: number;
  /** Proactive → recipient mirror delta. */
  proactiveDelta: number;
  tier: DesireHeatDripTier | null;
}

/**
 * Drip desireHeat on intimacy-allowed channels. Deepest tier among willing
 * channels wins. Objecting / blocked beats write nothing.
 */
export function applyDesireHeatDripFromLewdBeat(opts: {
  graph: RelationshipGraph;
  recipient: DetailedUnit;
  proactive: DetailedUnit;
  resolved: ResolvedChannel[];
  holdSeconds: number;
  /** Wardrobe for clothing presentation (effective allure). */
  itemsById?: Record<string, Item>;
  /** Optional second bank when giver/receiver kits differ. */
  proactiveItemsById?: Record<string, Item>;
  /** Cast map for exclusive interest cool/guilt toward third parties. */
  unitsById?: Record<string, DetailedUnit>;
}): DesireHeatDripResult {
  const { recipient, proactive, resolved, holdSeconds } = opts;
  const recipientItems = opts.itemsById;
  const proactiveItems = opts.proactiveItemsById ?? opts.itemsById;
  let graph = opts.graph;
  const D = T.bond.desireHeatDrip;

  const willing = resolved.filter(
    (r) =>
      r.intimacyAllowed &&
      !r.clothingBlocked &&
      r.channel.source !== 'reaction'
  );
  if (willing.length < 1 || holdSeconds <= 0) {
    return { graph, recipientDelta: 0, proactiveDelta: 0, tier: null };
  }

  let best: ResolvedChannel | null = null;
  let bestTier: DesireHeatDripTier = 'skinship';
  let bestTargetIntimacy = 0;
  for (const r of willing) {
    const bit = getLewdBit(recipient.sex, r.channel.targetPart);
    const targetIntimacy = bit?.intimacy ?? 3;
    const tier = classifyDesireHeatTier(
      r.action.intimacy,
      r.channel.targetPart,
      targetIntimacy
    );
    if (
      !best ||
      tierRank(tier) > tierRank(bestTier) ||
      (tierRank(tier) === tierRank(bestTier) &&
        r.channel.intensity > best.channel.intensity)
    ) {
      best = r;
      bestTier = tier;
      bestTargetIntimacy = targetIntimacy;
    }
  }
  if (!best) {
    return { graph, recipientDelta: 0, proactiveDelta: 0, tier: null };
  }

  const edge = getEdge(graph, recipient.id, proactive.id);
  const softCap = sexualDesireSoftCap(recipient, proactive, edge);
  if (
    !canAccrueSexualDesire(recipient, proactive, edge) ||
    softCap < D.minSoftCap
  ) {
    return { graph, recipientDelta: 0, proactiveDelta: 0, tier: bestTier };
  }

  const orient = orientationResistance01(recipient, proactive, edge);
  const orientEff = effectiveOrientationResistance(
    orient,
    best.action.intimacy,
    bestTargetIntimacy
  );
  const intensityScale =
    0.55 +
    0.45 *
      Math.min(1.4, Math.max(0.2, best.channel.intensity / D.intensityRef));
  const orientScale = Math.max(0, 1 - orientEff * D.orientDamp);
  // Recipient accrues heat toward the proactive — physical attraction × presentation.
  const towardProactiveBeauty =
    physicalAttractionHeatMult(recipient, proactive) *
    presentationHeatMult(effectiveAllure(proactive, proactiveItems));
  const raw =
    rateForTier(bestTier) *
    holdSeconds *
    intensityScale *
    orientScale *
    towardProactiveBeauty;

  if (raw < 0.01) {
    return { graph, recipientDelta: 0, proactiveDelta: 0, tier: bestTier };
  }

  const heatBefore =
    getEdge(graph, recipient.id, proactive.id)?.shortTerm.desireHeat ?? 0;
  graph = nudgeShortTerm(graph, recipient, proactive, 'desireHeat', raw);
  const heatAfter =
    getEdge(graph, recipient.id, proactive.id)?.shortTerm.desireHeat ?? 0;
  const recipientDelta = heatAfter - heatBefore;

  let proactiveDelta = 0;
  const mirrorEdge = getEdge(graph, proactive.id, recipient.id);
  if (
    canAccrueSexualDesire(proactive, recipient, mirrorEdge) &&
    sexualDesireSoftCap(proactive, recipient, mirrorEdge) >= D.minSoftCap
  ) {
    // Mirror: proactive accrues toward recipient — physical attraction × presentation.
    const towardRecipientBeauty =
      physicalAttractionHeatMult(proactive, recipient) *
      presentationHeatMult(effectiveAllure(recipient, recipientItems));
    const mirrorRaw =
      rateForTier(bestTier) *
      holdSeconds *
      intensityScale *
      orientScale *
      D.reciprocalMult *
      towardRecipientBeauty;
    const before =
      getEdge(graph, proactive.id, recipient.id)?.shortTerm.desireHeat ?? 0;
    graph = nudgeShortTerm(
      graph,
      proactive,
      recipient,
      'desireHeat',
      mirrorRaw
    );
    const after =
      getEdge(graph, proactive.id, recipient.id)?.shortTerm.desireHeat ?? 0;
    proactiveDelta = after - before;
  }

  const unitsById = opts.unitsById;
  if (unitsById && bestTier !== 'skinship') {
    const channels = willing.map((r) => r.channel);
    const intimacy01 =
      bestTier === 'genital' ? 1 : bestTier === 'charged' ? 0.65 : 0;
    if (recipientDelta > 0.05) {
      const ex = applyExclusiveInterestOnAccrual({
        graph,
        feeler: recipient,
        partner: proactive,
        unitsById,
        accruedHeat: recipientDelta,
        channels,
        channelTargetSex: recipient.sex,
        skinshipOnly: false,
        intimacyScale01: intimacy01,
      });
      graph = ex.graph;
    }
    if (proactiveDelta > 0.05) {
      const ex = applyExclusiveInterestOnAccrual({
        graph,
        feeler: proactive,
        partner: recipient,
        unitsById,
        accruedHeat: proactiveDelta,
        channels,
        channelTargetSex: recipient.sex,
        skinshipOnly: false,
        intimacyScale01: intimacy01,
      });
      graph = ex.graph;
    }
  }

  return { graph, recipientDelta, proactiveDelta, tier: bestTier };
}

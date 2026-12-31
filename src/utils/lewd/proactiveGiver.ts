import type { Unit as DetailedUnit } from '../../types/characters';
import {
  parseTemperament,
  type TemperamentPrimary,
} from '../../data/social/temperaments';
import {
  getEdge,
  orientationResistance01,
  type RelationshipGraph,
} from '../social/relationshipState';
import { requiredArousalForAct } from './arousalGate';
import { warmthRegardPaint } from './dispositionLewd';
import { alcoholLewdShape } from './alcoholLewdArousal';
import { alcoholInhibitionBudgetCredit } from './bacLewdInhibition';
import { erogenousRank } from './erogenous';
import {
  bondFromEdge,
  effectiveOrientationResistance,
  intimacyBudgetFromBond,
  loverCoaxAffinity01,
} from './intimacyBond';
import {
  attentionLimbForActorPart,
  type LewdChannel,
} from './lewdChannels';
import { getLewdAction, getLewdBit } from './lewdCatalogAccess';
import { LEWD_TUNING as T } from './lewdTuning';
import { physicalAttractionPushMult } from './physicalAttraction';
import {
  effectiveAllure,
  presentationPushMult,
} from './clothingPresentation';
import type { Item } from '../../types/items';

export type PartnerHoldKind = 'ok' | 'soft' | 'hard';

export interface ProactiveGiverStim {
  psychQuality: number;
  physioQuality: number;
  erogenous: number;
  /** 0–1: desire/lust/arousal willingness to push intimacy (after partner damp). */
  pushWillingness: number;
  /** Soft / hard gate vs deepest channel intimacy (self + partner). */
  pushReadiness: 'ok' | 'softUnready' | 'hardUnready';
  pushRequiredArousal: number;
  /** How the recipient's budget vs this act brakes the giver. */
  partnerHold: PartnerHoldKind;
  /** Recipient budget − need (positive = she'd allow). */
  partnerSlack: number;
  partnerBudget: number;
  partnerNeed: number;
}

export interface ProactivePushOpts {
  climaxCount?: number;
  /** Recipient wardrobe for clothing presentation (effective allure). */
  itemsById?: Record<string, Item>;
}

type BodilyActorKind = 'mouth' | 'breast' | 'genital' | null;

/**
 * Actor parts that deliver real proactive physio (not just giving psych).
 * Mouth → kiss parity; breast/nipple → breast-as-contact; genital → grind/frot.
 */
export function proactiveBodilyActorKind(actorPart: string): BodilyActorKind {
  if (
    /^(lips|tongue|teeth|mouth)/i.test(actorPart) ||
    actorPart === 'lips' ||
    actorPart === 'tongue' ||
    actorPart === 'teeth'
  ) {
    return 'mouth';
  }
  if (
    /^(breast|areola|nipple)/i.test(actorPart) ||
    actorPart === 'breast' ||
    actorPart === 'areola' ||
    actorPart === 'nipple'
  ) {
    return 'breast';
  }
  const limb = attentionLimbForActorPart(actorPart);
  if (
    limb === 'genitals' ||
    /^(penis|vagina|clitoris|mons|testicles|anus|rectum)/i.test(actorPart)
  ) {
    return 'genital';
  }
  return null;
}

function bodilyPhysioMult(kind: Exclude<BodilyActorKind, null>): number {
  const P = T.proactive;
  switch (kind) {
    case 'mouth':
      return P.mouthPhysioMult;
    case 'breast':
      return P.breastPhysioMult;
    case 'genital':
      return P.genitalPhysioMult;
  }
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function clamp01(n: number): number {
  return clamp(n, 0, 1);
}

/** 0–1 liquid courage from proactive BAC × personal onset/gain. */
export function liquidCourage01(proactive: DetailedUnit): number {
  const LC = T.proactive.partnerHold.liquidCourage;
  const s = proactive.lewdStats.static;
  const bac = Math.max(0, proactive.socialStats.dynamic.BAC ?? 0);
  const onset =
    s.alcoholInhibitionOnsetBac != null &&
    Number.isFinite(s.alcoholInhibitionOnsetBac)
      ? s.alcoholInhibitionOnsetBac
      : 0.05;
  const gain = clamp(
    s.alcoholInhibitionGain != null && Number.isFinite(s.alcoholInhibitionGain)
      ? s.alcoholInhibitionGain
      : 5,
    0,
    10
  );
  const excess = Math.max(0, bac - onset);
  if (excess <= 1e-6 || gain <= 0) return 0;
  return clamp01(1 - Math.exp(-LC.curveK * excess * (gain / 5)));
}

/**
 * Effective partnerRegard after temperament paint and liquid courage (0–10).
 * Drunk givers lose regard → push further past a closed partner.
 */
export function effectivePartnerRegard(proactive: DetailedUnit): number {
  const raw =
    proactive.lewdStats.static.partnerRegard != null &&
    Number.isFinite(proactive.lewdStats.static.partnerRegard)
      ? proactive.lewdStats.static.partnerRegard
      : 5;
  const table = T.proactive.partnerHold.temperamentRegard;
  const t = parseTemperament(proactive.socialStats.static.temperament);
  const p = table[t.primary as TemperamentPrimary] ?? 0;
  const s = table[t.secondary as TemperamentPrimary] ?? 0;
  const w = t.primaryWeight ?? 0.65;
  const paint = p * w + s * (1 - w);
  const courage = liquidCourage01(proactive);
  const erosion =
    courage * T.proactive.partnerHold.liquidCourage.maxRegardErosion;
  const warmth = warmthRegardPaint(proactive);
  return clamp(raw + paint + warmth - erosion, 0, 10);
}

/** @deprecated Prefer physicalAttractionPushMult(observer, target). */
export function allurePushMult(targetAllure: number): number {
  const a = Number.isFinite(targetAllure) ? targetAllure : 5;
  const span = T.bond.allurePushHalfSpan;
  return clamp(1 + ((a - 5) / 5) * span, 1 - span, 1 + span);
}

export function partnerHoldThresholds(regard: number): {
  softMargin: number;
  hardGap: number;
  selfishBlend: number;
} {
  const H = T.proactive.partnerHold;
  const d = regard - 5;
  const softMargin = clamp(
    H.softMarginAtRegard5 + d * H.softMarginPerRegard,
    H.softMarginMin,
    H.softMarginMax
  );
  const hardGap = clamp(
    H.hardGapAtRegard5 - d * H.hardGapPerRegard,
    H.hardGapMin,
    H.hardGapMax
  );
  const t = regard / 10;
  const selfishBlend =
    H.selfishBlendAtRegard0 * (1 - t) + H.selfishBlendAtRegard10 * t;
  return { softMargin, hardGap, selfishBlend };
}

/** Bare-skin intimacyRequired for one channel (matches lewdChannels formula). */
export function intimacyRequiredForChannel(
  proactive: DetailedUnit,
  recipient: DetailedUnit,
  channel: LewdChannel
): number | null {
  const action = getLewdAction(channel.actionId);
  if (!action) return null;
  const targetBit = getLewdBit(recipient.sex, channel.targetPart);
  const actorBit = getLewdBit(proactive.sex, channel.actorPart);
  if (!targetBit) return null;
  const genitalOrAnal =
    /^(mons|labia|clitoris|urethra|vagina|perinium|anus|rectum)/i.test(
      channel.targetPart
    );
  return (
    action.intimacy * 4.8 +
    ((actorBit?.intimacy ?? 3) + targetBit.intimacy) * 0.9 +
    3.8 * Math.log1p(channel.intensity) +
    (genitalOrAnal ? T.bond.genitalBudgetSurcharge : 0)
  );
}

export interface RecipientActSlack {
  budget: number;
  need: number;
  /** budget − need (positive = recipient would allow). */
  slack: number;
  intimacyRequired: number;
  orientationResistance: number;
  alcoholCredit: number;
}

/**
 * Mirror recipient intimacy gate vs deepest channel in the beat.
 * Same budget truth as intimacyAllowedForAct (incl. BAC credit).
 */
export function recipientActSlack(
  proactive: DetailedUnit,
  recipient: DetailedUnit,
  channels: LewdChannel[],
  relationships?: RelationshipGraph,
  climaxCount = 0
): RecipientActSlack {
  const edge = relationships
    ? getEdge(relationships, recipient.id, proactive.id)
    : null;
  const bond = bondFromEdge(edge);
  const orient = orientationResistance01(recipient, proactive, edge);
  const alcoholCredit = alcoholInhibitionBudgetCredit(recipient);

  let maxReq = 0;
  let orientForBudget = orient;
  for (const ch of channels) {
    if (ch.source === 'reaction') continue;
    const req = intimacyRequiredForChannel(proactive, recipient, ch);
    if (req == null) continue;
    const action = getLewdAction(ch.actionId);
    const targetBit = getLewdBit(recipient.sex, ch.targetPart);
    if (!action || !targetBit) continue;
    if (req >= maxReq) {
      maxReq = req;
      orientForBudget = effectiveOrientationResistance(
        orient,
        action.intimacy,
        targetBit.intimacy
      );
    }
  }

  const budget = intimacyBudgetFromBond(
    bond,
    orientForBudget,
    climaxCount,
    alcoholCredit
  );
  const need = maxReq * T.bond.requirementScale;
  return {
    budget,
    need,
    slack: budget - need,
    intimacyRequired: maxReq,
    orientationResistance: orientForBudget,
    alcoholCredit,
  };
}

export function partnerHoldFromSlack(
  slack: number,
  softMargin: number,
  hardGap: number
): PartnerHoldKind {
  if (slack <= -hardGap) return 'hard';
  if (slack < softMargin) return 'soft';
  return 'ok';
}

/** 0 = fully closed, 1 = clearly open (smooth across soft→hard band). */
export function partnerReceptivity01(
  slack: number,
  softMargin: number,
  hardGap: number
): number {
  const lo = -hardGap;
  const hi = softMargin;
  if (hi <= lo + 1e-6) return slack >= hi ? 1 : 0;
  return clamp01((slack - lo) / (hi - lo));
}

/**
 * How ready the proactive partner is to *push* intimacy this beat.
 * Low self interest → soft/hard unready; recipient disinclination also holds
 * respectful givers (partnerRegard) even when the giver is eager.
 */
export function evaluateProactivePush(
  proactive: DetailedUnit,
  recipient: DetailedUnit,
  channels: LewdChannel[],
  proactiveArousal: number,
  relationships?: RelationshipGraph,
  opts?: ProactivePushOpts
): ProactiveGiverStim {
  const edge = relationships
    ? getEdge(relationships, proactive.id, recipient.id)
    : null;
  const bond = bondFromEdge(edge);
  const lust = Math.max(0.15, (proactive.lewdStats.dynamic.lust || 30) / 60);
  const beautyMult =
    physicalAttractionPushMult(proactive, recipient) *
    presentationPushMult(effectiveAllure(recipient, opts?.itemsById));
  const desireCtx = Math.max(
    0.08,
    ((bond.desire / 100) * 0.55 +
      (bond.desireHeat / 100) * 0.25 +
      (bond.affection / 100) * 0.12 +
      lust * 0.35) *
      beautyMult
  );

  let psych = 0;
  let physio = 0;
  let ero = 0;
  let pushRequiredArousal = 0;
  const P = T.proactive;
  const bondEase01 = loverCoaxAffinity01(bond);

  for (const ch of channels) {
    const action = getLewdAction(ch.actionId);
    if (!action) continue;

    const targetBit = getLewdBit(recipient.sex, ch.targetPart);
    if (targetBit) {
      pushRequiredArousal = Math.max(
        pushRequiredArousal,
        requiredArousalForAct(
          action.intimacy,
          targetBit.intimacy,
          targetBit.sensitivity,
          {
            bondEase01,
            alcoholWarmth01: alcoholLewdShape(proactive).warmth01,
          }
        )
      );
    }

    const actorBit = getLewdBit(proactive.sex, ch.actorPart);
    const partRow = proactive.lewdStats.itemizedLewd[ch.actorPart];
    const pref = Math.max(0, Math.min(1, (partRow?.preference ?? 5) / 10));
    const prefInt = partRow?.prefIntensity ?? 4;
    const intensityMatch = Math.max(
      0,
      1 - Math.abs(ch.intensity - prefInt) / 6
    );
    const catalogSens = actorBit?.sensitivity ?? 4;
    const sensMult = partRow?.sensitivity ?? 1;
    const rank = erogenousRank(catalogSens * sensMult);

    const givingPsych =
      (0.35 + 0.65 * (action.intimacy / 9)) *
      desireCtx *
      (0.45 + 0.55 * pref) *
      (0.55 + 0.45 * intensityMatch);
    psych = Math.max(psych, givingPsych);

    const bodily = proactiveBodilyActorKind(ch.actorPart);
    if (bodily) {
      const p =
        rank *
        (0.35 + 0.65 * (ch.intensity / 10)) *
        (0.5 + 0.5 * pref) *
        desireCtx *
        bodilyPhysioMult(bodily);
      if (p > physio) {
        physio = p;
        ero = rank;
      }
    } else {
      // Hands / feet / other: mostly psych; small erogenous residual.
      ero = Math.max(ero, rank * P.nonBodilyErogenousMult);
    }
  }

  const selfWillingness = Math.max(
    0,
    Math.min(
      1,
      desireCtx * P.willingnessDesireWeight +
        (proactiveArousal / 100) * P.willingnessArousalWeight +
        lust * P.willingnessLustWeight
    )
  );

  const climaxCount = opts?.climaxCount ?? 0;
  const slackInfo = recipientActSlack(
    proactive,
    recipient,
    channels,
    relationships,
    climaxCount
  );
  const regard = effectivePartnerRegard(proactive);
  const { softMargin, hardGap, selfishBlend } = partnerHoldThresholds(regard);
  const partnerHold = partnerHoldFromSlack(
    slackInfo.slack,
    softMargin,
    hardGap
  );
  const receptivity = partnerReceptivity01(
    slackInfo.slack,
    softMargin,
    hardGap
  );
  const pushWillingness = clamp01(
    selfWillingness * (selfishBlend + (1 - selfishBlend) * receptivity)
  );

  // SoftCap-fraction need (same as recipient gate) + willingness ease + ♂ mult.
  const willEase = Math.max(
    P.pushWillingnessEaseMin,
    Math.min(
      P.pushWillingnessEaseMax,
      1.08 - pushWillingness * P.pushWillingnessEase
    )
  );
  pushRequiredArousal = Math.min(
    P.pushArousalCap,
    Math.max(0, pushRequiredArousal * willEase)
  );
  if (proactive.sex === 'M') {
    pushRequiredArousal *= T.encounter.male.pushRequiredArousalMult;
  }

  let pushReadiness: ProactiveGiverStim['pushReadiness'] = 'ok';
  if (proactiveArousal + P.pushSoftSlack < pushRequiredArousal) {
    pushReadiness = 'hardUnready';
  } else if (proactiveArousal < pushRequiredArousal) {
    pushReadiness = 'softUnready';
  }

  // Partner disinclination: escalate readiness (never clear a worse self gate).
  if (partnerHold === 'hard' && pushReadiness !== 'hardUnready') {
    pushReadiness = 'hardUnready';
  } else if (partnerHold === 'soft' && pushReadiness === 'ok') {
    pushReadiness = 'softUnready';
  }

  const gateMult =
    pushReadiness === 'hardUnready'
      ? P.hardUnreadyQualityMult
      : pushReadiness === 'softUnready'
        ? P.softUnreadyQualityMult
        : 1;

  const maleQuality =
    proactive.sex === 'M' ? T.encounter.male.proactiveQualityMult : 1;

  return {
    psychQuality: Math.min(1.15, psych * gateMult * maleQuality),
    physioQuality: Math.min(1, physio * gateMult * maleQuality),
    erogenous: ero,
    pushWillingness,
    pushReadiness,
    pushRequiredArousal,
    partnerHold,
    partnerSlack: slackInfo.slack,
    partnerBudget: slackInfo.budget,
    partnerNeed: slackInfo.need,
  };
}

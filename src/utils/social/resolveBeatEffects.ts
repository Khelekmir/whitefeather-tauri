/**
 * Formulaic social beat resolver: template.feel ÁEcharacters ↁEemotions + ST
 * (+ energy / optional hazard stress exceptions). Does not replace planSocialTask yet.
 */

import {
  BEAT_FORMULA_TUNING as T,
  FELT_AXES,
  FELT_TO_EMOTION,
  FELT_TO_ST,
  type FeltAxisId,
} from '../../data/social/beatFeelMatrices';
import type { UnitEmotionId } from '../../data/social/emotionCatalog';
import type { ShortTermRelationshipId } from '../../data/social/relationships';
import {
  getSocialTaskTemplate,
  relieveSelfMinutes,
  type BeatRole,
  type SocialTaskTemplate,
} from '../../data/social/socialLabScaffold';
import type { Unit as DetailedUnit } from '../../types/characters';
import {
  genderCrossSuccessFelt,
  genderFailureJudgeMult,
  inLaneExpect,
  outclassedSelfFelt,
} from './beatGenderJudgment';
import {
  bodyPhysicalFatigueMult,
  hazardSensitivityMult,
  mentalFatigueMult,
  temperamentFailureMult,
  temperamentLaborEmotionMult,
} from './beatTemperamentTax';
import { applyExpressionBiasToDeltas } from '../../data/social/emotionExpressionBias';
import { levelsFromUnit } from './resolveMood';
import { physicalAttractionHeatMult } from '../lewd/physicalAttraction';
import {
  effectiveAllure,
  presentationHeatMult,
} from '../lewd/clothingPresentation';
import type { Item } from '../../types/items';
import { applyExclusiveInterestOnAccrual } from './exclusiveInterest';
import {
  canAccrueSexualDesire,
  getEdge,
  type RelationshipGraph,
} from './relationshipState';
import {
  emptyEffectPlan,
  snapTaskMinutes,
  type TaskEffectPlan,
} from './taskAssignmentClock';
import {
  beatCloseness01,
  braveryFearMult,
  CLASS_AVERSION,
  classAversion01,
  scaleAffiliativeStDelta,
} from './classAversion';

export type FeltVector = Record<FeltAxisId, number>;

export interface BeatEmotionEmission {
  unitId: string;
  raw: Partial<Record<UnitEmotionId, number>>;
  biased: Partial<Record<UnitEmotionId, number>>;
}

export interface BeatFeltDebug {
  unitId: string;
  role: BeatRole;
  quality: number;
  inLaneExpect: number;
  felt: FeltVector;
}

export interface ResolveBeatEffectsInput {
  taskId: string;
  primary: DetailedUnit;
  partner?: DetailedUnit | null;
  relationships?: RelationshipGraph;
  /** Per-unit outcome quality 0 E (competence). Default tuning.defaultQuality. */
  qualityByUnitId?: Record<string, number>;
  /** Waive outclassed self-hit when partners react with pride. */
  prideInPartner?: boolean;
  /** Wardrobes for clothing presentation on emitDesire (optional). */
  primaryItemsById?: Record<string, Item>;
  partnerItemsById?: Record<string, Item>;
  /** Cast map for exclusive interest third-party cool/guilt. */
  unitsById?: Record<string, DetailedUnit>;
}

export interface ResolveBeatEffectsResult {
  ok: boolean;
  reason?: string;
  label: string;
  totalMinutes: number;
  participantIds: string[];
  /** ST + pressure exceptions (no LT from formula). */
  plan: TaskEffectPlan;
  emotions: BeatEmotionEmission[];
  debugFelt: BeatFeltDebug[];
}

function zeroFelt(): FeltVector {
  const f = {} as FeltVector;
  for (const id of FELT_AXES) f[id] = 0;
  return f;
}

function durationScale(minutes: number): number {
  const ref = T.durationRefMinutes;
  return Math.sqrt(Math.max(0.25, minutes / ref));
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function snap(n: number): number {
  return Math.abs(n) < T.snapEpsilon ? 0 : n;
}

function clampEmotion(n: number): number {
  const c = T.emotionDeltaClamp;
  return Math.max(-c, Math.min(c, n));
}

function clampSt(n: number): number {
  const c = T.stDeltaClamp;
  return Math.max(-c, Math.min(c, n));
}

function resolveRole(
  template: SocialTaskTemplate,
  which: 'primary' | 'partner',
  hasPartner: boolean
): BeatRole {
  if (which === 'primary') {
    if (!hasPartner && template.roleMap.primary !== 'solo') {
      return template.minParticipants <= 1 ? 'solo' : template.roleMap.primary;
    }
    return template.roleMap.primary;
  }
  return template.roleMap.partner ?? 'peer';
}

function pushPressure(
  plan: TaskEffectPlan,
  unitId: string,
  id: 'energy' | 'stress',
  delta: number,
  continuous: boolean
): void {
  const d = snap(delta);
  if (!d) return;
  const bundle = continuous ? plan.continuous : plan.completion;
  bundle.pressure.push({ unitId, id, delta: d });
}

function pushST(
  plan: TaskEffectPlan,
  fromId: string,
  toId: string,
  id: ShortTermRelationshipId,
  delta: number,
  continuous: boolean
): void {
  // Mood receptivity scales at apply time (applyTaskPlan)  Ekeep plan raw.
  const scaled = snap(clampSt(delta * T.stGain));
  if (!scaled) return;
  const bundle = continuous ? plan.continuous : plan.completion;
  bundle.shortTerm.push({ fromId, toId, id, delta: scaled });
}

/** Affiliative ST (warmth / gratitude / admiration) shrinks under class aversion. */
function pushFeltST(
  plan: TaskEffectPlan,
  from: DetailedUnit,
  to: DetailedUnit,
  id: ShortTermRelationshipId,
  delta: number,
  continuous: boolean
): void {
  pushST(
    plan,
    from.id,
    to.id,
    id,
    scaleAffiliativeStDelta(from, to, id, delta),
    continuous
  );
}

function emitEmotionsFromFelt(felt: FeltVector): Partial<Record<UnitEmotionId, number>> {
  const raw: Partial<Record<UnitEmotionId, number>> = {};
  for (const axis of FELT_AXES) {
    const v = felt[axis];
    if (!v) continue;
    const row = FELT_TO_EMOTION[axis];
    for (const [eid, w] of Object.entries(row) as [UnitEmotionId, number][]) {
      if (!w) continue;
      raw[eid] = (raw[eid] ?? 0) + v * w * T.emotionGain;
    }
  }
  for (const eid of Object.keys(raw) as UnitEmotionId[]) {
    raw[eid] = snap(clampEmotion(raw[eid]!));
    if (!raw[eid]) delete raw[eid];
  }
  return raw;
}

function buildFeltForUnit(input: {
  unit: DetailedUnit;
  other: DetailedUnit | null;
  role: BeatRole;
  template: SocialTaskTemplate;
  quality: number;
  otherQuality: number;
  solo: boolean;
  prideInPartner?: boolean;
}): FeltVector {
  const { unit, other, role, template, quality, otherQuality, solo } = input;
  const feel = template.feel;
  const felt = zeroFelt();
  const dur = 1; // felt is intensity; duration scales emissions later via durationScale on plan totals

  felt.physicalEffort = feel.physicalEffort * bodyPhysicalFatigueMult(unit) * dur;
  felt.mentalEffort = feel.mentalEffort * mentalFatigueMult(unit) * dur;
  felt.hazard = feel.hazard * hazardSensitivityMult(unit);
  felt.discomfort = feel.discomfort;
  felt.comfort = feel.comfort;
  felt.duty = feel.duty;
  felt.play = feel.play;

  const q = Math.max(0, Math.min(1, quality));
  const mastery = feel.mastery;
  felt.masterySuccess = mastery * q;
  felt.masteryFail =
    mastery * (1 - q) * temperamentFailureMult(unit) * genderFailureJudgeMult(unit, feel.genderCode);

  const together =
    feel.togetherness * (solo ? 0 : 1) * (role === 'solo' ? 0 : 1);
  felt.togetherness = together;

  const care = feel.care;
  if (role === 'giver' || role === 'lead') {
    felt.careGiven = care;
    felt.careReceived = 0;
  } else if (role === 'receiver' || role === 'assist') {
    felt.careGiven = 0;
    felt.careReceived = care;
  } else {
    // peer / solo: light mutual care only if care>0 and paired
    felt.careGiven = solo ? 0 : care * 0.35;
    felt.careReceived = solo ? 0 : care * 0.35;
  }

  felt.exposure = feel.exposure * (1 + 0.25 * felt.masteryFail);
  felt.intimacy = feel.intimacy;
  felt.vulnerability = feel.vulnerability;

  const effortBlend = 0.55 * feel.physicalEffort + 0.45 * feel.mentalEffort;
  felt.laborEmotion =
    effortBlend *
    feel.duty *
    (1 - 0.5 * feel.play) *
    temperamentLaborEmotionMult(unit, solo);

  felt.crossSuccess = genderCrossSuccessFelt(unit, feel.genderCode, q);

  if (other) {
    felt.outclassed = outclassedSelfFelt({
      self: unit,
      other,
      genderCode: feel.genderCode,
      selfQuality: q,
      otherQuality,
      prideInPartner: input.prideInPartner,
    });
  }

  return felt;
}

/**
 * Resolve a catalog beat into ST-first plan deltas + emotion emissions.
 * Mutations/flags are not attached here (still owned by planSocialTask).
 */
export function resolveBeatEffects(
  input: ResolveBeatEffectsInput
): ResolveBeatEffectsResult {
  const template = getSocialTaskTemplate(input.taskId);
  if (!template) {
    return {
      ok: false,
      reason: `Unknown social task: ${input.taskId}`,
      label: input.taskId,
      totalMinutes: snapTaskMinutes(30),
      participantIds: [input.primary.id],
      plan: emptyEffectPlan(),
      emotions: [],
      debugFelt: [],
    };
  }

  const primary = input.primary;
  const partner = input.partner ?? null;
  if (template.requiresPartner && !partner) {
    return {
      ok: false,
      reason: `Needs a partner for  E{template.label} E`,
      label: template.label,
      totalMinutes: snapTaskMinutes(template.timeCostMinutes ?? 30),
      participantIds: [primary.id],
      plan: emptyEffectPlan(),
      emotions: [],
      debugFelt: [],
    };
  }

  const solo = !partner;
  const authoredMinutes =
    template.id === 'relieve_self'
      ? relieveSelfMinutes(primary.sex)
      : (template.timeCostMinutes ?? 30);
  const totalMinutes = snapTaskMinutes(authoredMinutes);
  const dScale = durationScale(totalMinutes);
  const qDefault = T.defaultQuality;
  const qPrimary =
    input.qualityByUnitId?.[primary.id] ?? qDefault;
  const qPartner = partner
    ? input.qualityByUnitId?.[partner.id] ?? qDefault
    : qDefault;

  const roleP = resolveRole(template, 'primary', !!partner);
  const roleO = partner ? resolveRole(template, 'partner', true) : null;

  const feltP = buildFeltForUnit({
    unit: primary,
    other: partner,
    role: roleP,
    template,
    quality: qPrimary,
    otherQuality: qPartner,
    solo,
    prideInPartner: input.prideInPartner,
  });
  const feltO =
    partner && roleO
      ? buildFeltForUnit({
          unit: partner,
          other: primary,
          role: roleO,
          template,
          quality: qPartner,
          otherQuality: qPrimary,
          solo: false,
          prideInPartner: input.prideInPartner,
        })
      : null;

  const plan = emptyEffectPlan();
  const emotions: BeatEmotionEmission[] = [];
  const debugFelt: BeatFeltDebug[] = [
    {
      unitId: primary.id,
      role: roleP,
      quality: qPrimary,
      inLaneExpect: inLaneExpect(primary, template.feel.genderCode),
      felt: feltP,
    },
  ];

  const emitUnit = (unit: DetailedUnit, felt: FeltVector) => {
    const raw = emitEmotionsFromFelt(felt);
    // Scale lightly by duration so longer beats leave more weather.
    const scaledRaw: Partial<Record<UnitEmotionId, number>> = {};
    for (const [k, v] of Object.entries(raw) as [UnitEmotionId, number][]) {
      scaledRaw[k] = snap(v * (0.65 + 0.35 * dScale));
    }
    const biased = applyExpressionBiasToDeltas(
      scaledRaw,
      levelsFromUnit(unit)
    );
    emotions.push({ unitId: unit.id, raw: scaledRaw, biased });
  };

  emitUnit(primary, feltP);
  if (partner && feltO) {
    debugFelt.push({
      unitId: partner.id,
      role: roleO!,
      quality: qPartner,
      inLaneExpect: inLaneExpect(partner, template.feel.genderCode),
      felt: feltO,
    });
    emitUnit(partner, feltO);
  }

  // Energy exception from physical effort.
  pushPressure(
    plan,
    primary.id,
    'energy',
    -T.energyPerPhysical * feltP.physicalEffort * dScale,
    true
  );
  if (partner && feltO) {
    pushPressure(
      plan,
      partner.id,
      'energy',
      -T.energyPerPhysical * feltO.physicalEffort * dScale,
      true
    );
  }

  // Optional acute hazard stress exception.
  const maybeHazardStress = (unitId: string, felt: FeltVector) => {
    if (felt.hazard < T.hazardStressThreshold) return;
    pushPressure(
      plan,
      unitId,
      'stress',
      (felt.hazard - T.hazardStressThreshold) * T.hazardStressPerFelt * dScale,
      true
    );
  };
  maybeHazardStress(primary.id, feltP);
  if (partner && feltO) maybeHazardStress(partner.id, feltO);

  // Pack-out / nasty heavy chore → thin stress exception when discomfort dominates comfort.
  const maybePackStress = (unitId: string, felt: FeltVector) => {
    const netDiscomfort = Math.max(0, felt.discomfort - template.feel.comfort);
    if (netDiscomfort < 0.25) return;
    if (
      template.feel.duty < T.dutyPackStressMinDuty ||
      template.feel.physicalEffort < T.dutyPackStressMinPhysical
    ) {
      return;
    }
    const stress =
      netDiscomfort * T.discomfortStressPerFelt +
      template.feel.duty * T.dutyPackStressPerFelt;
    if (stress < T.snapEpsilon) return;
    pushPressure(plan, unitId, 'stress', stress * dScale, true);
  };
  maybePackStress(primary.id, feltP);
  if (partner && feltO) maybePackStress(partner.id, feltO);

  /**
   * ST routing (paired only):
   * - Mutual continuous warmth from togetherness / comfort / play / shared hazard
   * - Giver→receiver warmth from careGiven; receiver→giver gratitude+admiration
   * - Observer→performer admiration from performer's masterySuccess + crossSuccess
   * - Observer→performer irritation from performer's masteryFail
   * - Mutual desireHeat from intimacy when softCap room (canAccrueSexualDesire)
   * - Class aversion shrinks positive warmth / gratitude / admiration and
   *   adds closeness-scaled threat plus a fear-emotion chip
   */
  if (partner && feltO) {
    const emitWarmthMutual = (felt: FeltVector, from: DetailedUnit, to: DetailedUnit) => {
      const w =
        ((FELT_TO_ST.togetherness.warmth ?? 0) * felt.togetherness +
          (FELT_TO_ST.comfort.warmth ?? 0) * felt.comfort +
          (FELT_TO_ST.play.warmth ?? 0) * felt.play +
          (FELT_TO_ST.hazard.warmth ?? 0) * felt.hazard * 0.5 +
          (FELT_TO_ST.vulnerability.warmth ?? 0) * felt.vulnerability * 0.5) *
        dScale;
      pushFeltST(plan, from, to, 'warmth', w, true);
    };
    emitWarmthMutual(feltP, primary, partner);
    emitWarmthMutual(feltO, partner, primary);

    const emitCare = (felt: FeltVector, from: DetailedUnit, to: DetailedUnit) => {
      if (felt.careGiven > 0) {
        const w = (FELT_TO_ST.careGiven.warmth ?? 0) * felt.careGiven * dScale;
        pushFeltST(plan, from, to, 'warmth', w, true);
      }
      if (felt.careReceived > 0) {
        const g =
          (FELT_TO_ST.careReceived.gratitude ?? 0) * felt.careReceived * dScale;
        const a =
          (FELT_TO_ST.careReceived.admiration ?? 0) * felt.careReceived * dScale;
        const w =
          (FELT_TO_ST.careReceived.warmth ?? 0) * felt.careReceived * dScale;
        pushFeltST(plan, from, to, 'gratitude', g, false);
        pushFeltST(plan, from, to, 'admiration', a, false);
        pushFeltST(plan, from, to, 'warmth', w, false);
      }
    };
    emitCare(feltP, primary, partner);
    emitCare(feltO, partner, primary);

    const emitObserverOf = (
      performer: DetailedUnit,
      observer: DetailedUnit,
      performerFelt: FeltVector
    ) => {
      const adm =
        ((FELT_TO_ST.masterySuccess.admiration ?? 0) *
          performerFelt.masterySuccess +
          (FELT_TO_ST.crossSuccess.admiration ?? 0) *
            performerFelt.crossSuccess +
          (FELT_TO_ST.hazard.admiration ?? 0) * performerFelt.hazard * 0.35) *
        dScale;
      const irr =
        (FELT_TO_ST.masteryFail.irritation ?? 0) *
        performerFelt.masteryFail *
        dScale;
      pushFeltST(plan, observer, performer, 'admiration', adm, false);
      pushST(plan, observer.id, performer.id, 'irritation', irr, false);
      const warm =
        (FELT_TO_ST.masterySuccess.warmth ?? 0) *
        performerFelt.masterySuccess *
        dScale;
      pushFeltST(plan, observer, performer, 'warmth', warm, false);
    };
    emitObserverOf(primary, partner, feltP);
    emitObserverOf(partner, primary, feltO);

    const itemsFor = (unit: DetailedUnit): Record<string, Item> | undefined => {
      if (unit.id === primary.id) return input.primaryItemsById;
      if (partner && unit.id === partner.id) return input.partnerItemsById;
      return undefined;
    };
    const emitDesire = (from: DetailedUnit, to: DetailedUnit, felt: FeltVector) => {
      // SoftCap room (native or erodable F→F) — not the hard native-flag gate.
      const edge = input.relationships
        ? getEdge(input.relationships, from.id, to.id)
        : null;
      if (!canAccrueSexualDesire(from, to, edge)) return;
      const beauty =
        physicalAttractionHeatMult(from, to) *
        presentationHeatMult(effectiveAllure(to, itemsFor(to)));
      const d =
        (FELT_TO_ST.intimacy.desireHeat ?? 0) *
        felt.intimacy *
        dScale *
        beauty;
      const w = (FELT_TO_ST.intimacy.warmth ?? 0) * felt.intimacy * dScale;
      pushST(plan, from.id, to.id, 'desireHeat', d, true);
      pushFeltST(plan, from, to, 'warmth', w, true);

      // Intimate (non-trivial intimacy felt): cool other heats + guilt commitments.
      const unitsById = input.unitsById;
      if (
        unitsById &&
        input.relationships &&
        felt.intimacy >= 0.35 &&
        d > 0.5
      ) {
        const before = input.relationships;
        const ex = applyExclusiveInterestOnAccrual({
          graph: before,
          feeler: from,
          partner: to,
          unitsById,
          accruedHeat: d,
          skinshipOnly: false,
          intimacyScale01: clamp01(felt.intimacy),
        });
        for (const [oid, other] of Object.entries(unitsById)) {
          if (oid === from.id || oid === to.id) continue;
          const e0 = getEdge(before, from.id, oid);
          const e1 = getEdge(ex.graph, from.id, oid);
          if (!e1) continue;
          const heatDelta =
            e1.shortTerm.desireHeat - (e0?.shortTerm.desireHeat ?? 0);
          const guiltDelta = e1.shortTerm.guilt - (e0?.shortTerm.guilt ?? 0);
          if (heatDelta) pushST(plan, from.id, oid, 'desireHeat', heatDelta, true);
          if (guiltDelta) pushST(plan, from.id, oid, 'guilt', guiltDelta, false);
          void other;
        }
      }
    };
    emitDesire(primary, partner, feltP);
    emitDesire(partner, primary, feltO);

    const emitClassAversion = (
      from: DetailedUnit,
      to: DetailedUnit,
      felt: FeltVector
    ) => {
      const a = classAversion01(from, to);
      if (a <= 0) return;
      const close = beatCloseness01(felt);
      if (close < CLASS_AVERSION.closenessSkip) return;
      const threat =
        CLASS_AVERSION.threatPerCloseness * close * a * dScale;
      pushST(plan, from.id, to.id, 'threat', threat, true);

      const fearAdd = snap(
        clampEmotion(
          close *
            a *
            CLASS_AVERSION.fearEmotionPerCloseness *
            braveryFearMult(from) *
            dScale
        )
      );
      if (!fearAdd) return;
      const row = emotions.find((e) => e.unitId === from.id);
      if (!row) return;
      const next = snap(clampEmotion((row.raw.fear ?? 0) + fearAdd));
      if (next) row.raw.fear = next;
      else delete row.raw.fear;
      row.biased = applyExpressionBiasToDeltas(row.raw, levelsFromUnit(from));
    };
    emitClassAversion(primary, partner, feltP);
    emitClassAversion(partner, primary, feltO);
  }

  return {
    ok: true,
    label: template.label,
    totalMinutes,
    participantIds: partner ? [primary.id, partner.id] : [primary.id],
    plan,
    emotions,
    debugFelt,
  };
}

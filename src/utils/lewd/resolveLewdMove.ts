import type { Unit as DetailedUnit } from '../../types/characters';
import {
  getEdge,
  type RelationshipGraph,
} from '../social/relationshipState';
import {
  createEncounterArousalState,
  updateEncounterArousal,
  type EncounterArousalState,
} from './encounterArousal';
import {
  bodilyStateFromHormones,
  feltWetness,
  encounterCycleReceptivityMult,
  isCycleSensitiveTarget,
} from './cycleBodilyState';
import { afterglowGateCredit } from './arousalGate';
import {
  advanceReproduction,
  applySemenDischargesToReproduction,
  inferSpermEntrySite,
} from './conception';
import { dischargeOnClimax, type FluidDischargeEvent } from './fluidDischarge';
import {
  appendEncounterFluidDeposits,
  depositsFromDischarges,
} from './fluidSample';
import {
  applyDischargesToRecipientSoil,
  applyMaleOwnCrotchFluid,
} from './fluidSoil';
import { bondFromEdge } from './intimacyBond';
import { applyDesireHeatDripFromLewdBeat } from './desireHeatDrip';
import {
  computePrecumVolume01,
  maleGenitalClothContext,
  maleUnderwearSemenScore,
  precumFlavorNote,
} from './maleErection';
import { LEWD_TUNING as T } from './lewdTuning';
import {
  analyzeChannels,
  mergeResolvedChannels,
  type ChannelMergeResult,
  type LewdChannel,
  type ResolvedChannel,
} from './lewdChannels';
import { applySalivaDepositsFromChannels } from './actLubricantDeposit';
import {
  applyAnalTearInjury,
  applyVaginalTearInjury,
} from './analTearInjury';
import {
  evaluateOrificeComfort,
  mergeOrificeComfortBeat,
  type OrificeComfortBand,
} from './orificeComfort';
import {
  addOrificeEncounters,
  practiceSecondsToEncounters,
} from './orificePractice';
import { applyAnalCoaxTrustBeat } from './coaxTrust';
import {
  ensureAnalBaselineSlick,
  readOrificePlayFromEncounter,
  writeOrificePlayToEncounter,
} from './orificePlayState';
import { blendOrificeSlick } from './orificeSlick';
import {
  addTechniqueSessions,
  techniqueKeyForGiverChannel,
  techniqueSecondsToSessions,
  type LewdExperienceKey,
} from './sexualTechnique';
import { bandOutcome, outcomeLabel, type LewdOutcomeBand } from './outcomes';
import { hormonesForUnit } from './ovulationCycle';
import {
  lubricationFlavorFromRate,
  lubricationFlavorLabel,
  type LubricationSoilFlavor,
} from './sceneArousalSoil';
import {
  painPhysRateFromAction,
  painPsychShareFromContext,
} from './painPsych';
import { evaluateProactivePush } from './proactiveGiver';
import { accrueVaginalSecretion } from './vaginalSecretion';
import {
  buildStimResponse,
  teaseEmbarrassmentDelta,
  type StimExpressionFrame,
  type StimResponsePacket,
} from './stimResponse';
import {
  buildGiverResponse,
  type GiverResponsePacket,
} from './giverEngagement';
import { nudgeEmotions } from '../social/emotionState';

export type { LewdChannel } from './lewdChannels';
export type { StimExpressionFrame, StimResponsePacket } from './stimResponse';
export type { GiverResponsePacket } from './giverEngagement';

export interface LewdChannelsInput {
  proactive: DetailedUnit;
  recipient: DetailedUnit;
  channels: LewdChannel[];
  holdSeconds: number;
  /** Recipient encounter meters. */
  encounter: EncounterArousalState;
  /** Proactive (giver) encounter meters. */
  proactiveEncounter?: EncounterArousalState;
  relationships?: RelationshipGraph;
  /** Recipient item bank for clothing barriers / displace / presentation. */
  itemsById?: Record<string, import('../../types/items').Item>;
  /** Proactive (giver) wardrobe for clothing presentation (effective allure). */
  proactiveItemsById?: Record<string, import('../../types/items').Item>;
  /** Cast map for exclusive interest third-party cool/guilt. */
  unitsById?: Record<string, DetailedUnit>;
  /**
   * Stim presentation: private (raw) vs discreetAudience (hide heat).
   * Default private when omitted.
   */
  expressionFrame?: StimExpressionFrame;
}

/** @deprecated single-channel shape — prefer LewdChannelsInput */
export interface LewdMoveInput {
  proactive: DetailedUnit;
  recipient: DetailedUnit;
  actorPart: string;
  actionId: string;
  targetPart: string;
  intensity: number;
  holdSeconds: number;
  encounter: EncounterArousalState;
  proactiveEncounter?: EncounterArousalState;
  relationships?: RelationshipGraph;
}

export interface LewdMoveResult {
  summary: string;
  merge: ChannelMergeResult;
  resolved: ResolvedChannel[];
  pleasure: number;
  psychQuality: number;
  physioQuality: number;
  erogenous: number;
  softCap: number;
  encounter: EncounterArousalState;
  proactiveEncounter: EncounterArousalState;
  climaxed: boolean;
  proactiveClimaxed: boolean;
  ruined: boolean;
  proactiveRuined: boolean;
  discharges: FluidDischargeEvent[];
  /** Any arousal-fluid soil this beat (kiss/fondle and/or genital bonus). */
  ambientLubrication: boolean;
  /** Rate-gated cloth tell: slick / beading / dampening / dripping. */
  lubricationFlavor: LubricationSoilFlavor;
  /** Short log line for Lab, e.g. "beading · cloth". */
  lubricationNote: string | null;
  /** ♂ precum / erection cloth tell this beat. */
  precumNote: string | null;
  bodilyBlurb: string | null;
  fertileCrest01: number;
  /** Recipient after cloth/skin soil writers (caller should adopt). */
  recipientAfterSoil: DetailedUnit;
  /** Partner after mounted/cowgirl overflow soil (when posture is mounted). */
  proactiveAfterSoil?: DetailedUnit;
  /** Amount01 diverted onto partner crotch cloth this beat (mounted posture). */
  partnerDrip01?: number;
  conceptionNote: string | null;
  band: LewdOutcomeBand;
  bandLabel: string;
  intimacyRequired: number;
  intimacyAllowed: boolean;
  attentionCost: number;
  attentionTax: number;
  synergy: boolean;
  arousalRequired: number;
  /** Meter arousal + afterglow gate credit (readiness only). */
  arousalEffectiveForGate: number;
  afterglowGateCredit: number;
  arousalHardBlocked: boolean;
  arousalSoftUnready: boolean;
  pushWillingness: number;
  pushReadiness: 'ok' | 'softUnready' | 'hardUnready';
  pushRequiredArousal: number;
  /** Recipient disinclination hold on the giver. */
  partnerHold: 'ok' | 'soft' | 'hard';
  partnerSlack: number;
  partnerBudget: number;
  partnerNeed: number;
  /** Primary / worst channel prefs for lab display. */
  preference: number;
  preferredIntensity: number;
  maxIntensity: number;
  targetName: string;
  /** ♀ orifice comfort band this beat (tease/probe/insert). */
  orificeComfortBand: OrificeComfortBand | null;
  orificeComfortNote: string | null;
  /** Anal rubbed-raw 0–1 after this beat. */
  analRaw01: number;
  /** Anal tear applied to itemizedHealth.anus this beat. */
  analTear: boolean;
  analTearNote: string | null;
  /** Vaginal rubbed-raw 0–1 after this beat. */
  vaginalRaw01: number;
  /** Vaginal tear applied to itemizedHealth.groin this beat. */
  vaginalTear: boolean;
  vaginalTearNote: string | null;
  /** Saliva/oil act deposit note this beat (when applicable). */
  lubricantDepositNote: string | null;
  /** Updated relationship graph when desireHeat dripped this beat. */
  relationships?: RelationshipGraph;
  /** Recipient→proactive desireHeat gained (softCap-clamped). */
  desireHeatDelta: number;
  desireHeatNote: string | null;
  /** Anal coax-trust ledger note this beat (credit / freeze / setback). */
  coaxTrustNote: string | null;
  /** Recipient Action / Motion / Voice for this beat (Phase A). */
  stimResponse: StimResponsePacket | null;
  /**
   * Proactive giver engagement: always quantified; flavor only for
   * hesitant / reluctant (not hard labOnly).
   */
  giverResponse: GiverResponsePacket | null;
  /**
   * F→F teasing embarrassment chip applied to recipient emotion weather
   * (0 when sapphicOpen / too light / no stim packet).
   */
  embarrassmentDelta: number;
  embarrassmentNote: string | null;
}

/**
 * Resolve one or more simultaneous channels over a hold duration.
 * Updates recipient meters from received stim and proactive meters from giving.
 */
export function resolveLewdChannels(input: LewdChannelsInput): LewdMoveResult {
  const {
    proactive,
    channels,
    holdSeconds,
    encounter,
    relationships,
  } = input;
  const proactiveEncounter =
    input.proactiveEncounter ?? createEncounterArousalState();

  // ♀ scene start: ensure anal baseline slick before comfort reads.
  let recipient =
    input.recipient.sex === 'F'
      ? ensureAnalBaselineSlick(input.recipient)
      : input.recipient;

  // Tongue/lips → saliva on orifice targets (before comfort/raw).
  const salivaDeposit = applySalivaDepositsFromChannels(
    recipient,
    channels,
    holdSeconds
  );
  recipient = salivaDeposit.unit;
  const lubricantDepositNote = salivaDeposit.note;

  const giver = evaluateProactivePush(
    proactive,
    recipient,
    channels,
    proactiveEncounter.arousal,
    relationships,
    { climaxCount: encounter.climaxCount, itemsById: input.itemsById }
  );

  const resolved = analyzeChannels(
    proactive,
    recipient,
    channels,
    encounter.arousal,
    relationships,
    {
      climaxCount: encounter.climaxCount,
      receptivity: encounter.receptivity,
      edge: encounter.edge,
    },
    input.itemsById
  );
  const merge = mergeResolvedChannels(proactive, recipient, resolved);

  // Cold proactive push taxes what the recipient actually receives.
  const coldPush = giver.pushReadiness !== 'ok';
  let recvPsych = merge.psychQuality;
  let recvPhysio = merge.physioQuality;
  if (coldPush) {
    recvPsych *= T.proactive.coldPushRecipientPsychMult;
    recvPhysio *= T.proactive.coldPushRecipientPhysioMult;
  }

  // Readiness / multi-channel fatigue seed **psych** only (reluctant / overload).
  const flatFeeScale = Math.max(0.05, holdSeconds / T.defaultHoldSeconds);
  const fatigueFlat =
    channels.length > 1
      ? T.channels.multiChannelFatiguePerExtra *
        12 *
        (channels.length - 1) *
        flatFeeScale
      : 0;
  const psychSeed =
    merge.readinessDiscomfortFlat * flatFeeScale + fatigueFlat;
  const seededPhys = encounter.discomfortPhys ?? 0;
  const seededPsych = Math.min(
    100,
    (encounter.discomfortPsych ?? encounter.discomfort ?? 0) + psychSeed
  );
  const seeded = {
    ...encounter,
    discomfortPhys: seededPhys,
    discomfortPsych: seededPsych,
    discomfort: Math.max(seededPhys, seededPsych),
  };

  // Hard-unready rebuffs the beat. Intimacy objection keeps channel physio
  // (body-commit) and any willing-channel psych soft-OR from merge.
  const allowPsychGains = !merge.arousalHardBlocked;
  const allowPhysioGains =
    !merge.arousalHardBlocked && recvPhysio > 0.01;

  const recvHormones = hormonesForUnit(recipient);
  const recvBodily = recvHormones
    ? bodilyStateFromHormones(
        recvHormones,
        recipient.lewdStats.static.ovulationCycleLength || 28
      )
    : null;
  const cycleRecv = recvBodily
    ? encounterCycleReceptivityMult(recvBodily.fertileCrest01)
    : 1;
  const seededWithCycle = {
    ...seeded,
    receptivity: Math.max(seeded.receptivity, cycleRecv),
  };

  const bondEdge = relationships
    ? getEdge(relationships, recipient.id, proactive.id)
    : null;
  const bond = bondFromEdge(bondEdge);

  // ♀ orifice dilation × lube comfort (tease / probe / insert).
  const holdDt = Math.max(0.5, holdSeconds);
  const orificePlayPrev = readOrificePlayFromEncounter(encounter);
  const feltForOrifice =
    recipient.sex === 'F' && recvBodily
      ? feltWetness(recvBodily.wetness01, {
          lust: recipient.lewdStats.dynamic.lust ?? 0,
          orificeWet01: blendOrificeSlick(
            recipient.lewdStats.dynamic.orificeSlick?.vagina
          ).wet01,
          lubricationRate01: recvBodily.lubricationRate01,
        }).feltWetness
      : undefined;
  const orificeResults = [];
  let orificePlayAcc = orificePlayPrev;
  if (recipient.sex === 'F') {
    for (const ch of channels) {
      const r = evaluateOrificeComfort({
        channel: ch,
        recipient,
        giver: proactive,
        orificePlay: orificePlayAcc,
        holdSeconds: holdDt,
        feltWetness01: feltForOrifice,
        firstEntryHint:
          (orificePlayAcc.anal?.lastSizeRank ?? 0) < 1 &&
          /^(anus|rectum)/i.test(ch.targetPart),
      });
      if (!r) continue;
      orificeResults.push(r);
      orificePlayAcc = { ...orificePlayAcc, [r.family]: r.nextState };
    }
  }
  const orificeBeat = mergeOrificeComfortBeat(
    orificeResults,
    orificePlayAcc,
    holdDt
  );

  // Lived orifice practice seconds (crystallize after arousal update / climax).
  const practiceCarry = { ...(encounter.orificePracticeSeconds ?? {}) };
  const practicedFamilies = new Set<'anal' | 'vagina'>();
  for (const r of orificeResults) {
    if (!r.countsAsPractice) continue;
    if (r.family !== 'anal' && r.family !== 'vagina') continue;
    practicedFamilies.add(r.family);
    practiceCarry[r.family] = (practiceCarry[r.family] ?? 0) + holdDt;
  }

  if (orificeBeat.qualityMult < 0.999) {
    recvPsych *= orificeBeat.qualityMult;
    recvPhysio *= orificeBeat.qualityMult;
  }
  // Dry refuse: crush gains like a hard rebuff on the orifice beat.
  if (orificeBeat.refuse) {
    recvPsych *= 0.15;
    recvPhysio *= 0.05;
  }

  const painPsychShare = painPsychShareFromContext({
    bond,
    arousal: encounter.arousal,
    recipient,
    softUnready: merge.arousalSoftUnready || orificeBeat.band === 'forcing',
    hardUnready:
      merge.arousalHardBlocked ||
      merge.violation ||
      orificeBeat.refuse,
  });
  let painPhysPerSec =
    allowPhysioGains && merge.pain > 0
      ? painPhysRateFromAction({
          pain: merge.pain,
          intensity: merge.painIntensity || 5,
          recipient,
        })
      : 0;
  if (orificeBeat.physPerSec > 0) {
    painPhysPerSec = Math.max(painPhysPerSec, orificeBeat.physPerSec);
  }
  const orificePsychShare =
    orificeBeat.physPerSec > 0
      ? Math.max(painPsychShare, orificeBeat.psychShare)
      : painPsychShare;

  const next = updateEncounterArousal(seededWithCycle, {
    psychQuality: allowPsychGains ? recvPsych : 0,
    physioQuality: allowPhysioGains ? recvPhysio : 0,
    erogenous: merge.erogenous,
    deltaT: holdDt,
    sex: recipient.sex,
    overstep: allowPhysioGains && (merge.overstep || orificeBeat.band === 'forcing'),
    overstepSeverity:
      orificeBeat.band === 'forcing'
        ? Math.max(merge.overstepSeverity, 0.65)
        : merge.overstepSeverity,
    violation:
      merge.violation || merge.arousalHardBlocked || orificeBeat.refuse,
    painPhysPerSec,
    painPsychShare: orificePsychShare,
    overstepPsychBoost:
      merge.arousalSoftUnready ||
      merge.violation ||
      orificeBeat.band === 'forcing' ||
      orificeBeat.refuse
        ? 1.25
        : 1,
    estrogen: recvHormones?.estrogen,
    testosterone: recvHormones?.testosterone,
    hypersensStimIntensity: allowPhysioGains
      ? merge.hypersensStimIntensity
      : 0,
    // Lover-coax: recipient→proactive bond keeps arousal under psych strain.
    bond,
    lust: recipient.lewdStats.dynamic.lust,
  });

  // Crystallize orifice practice → at most 1 session / family / scene.
  const practiceGranted = { ...(encounter.orificePracticeGranted ?? {}) };
  for (const fam of ['anal', 'vagina'] as const) {
    if (practiceGranted[fam]) {
      practiceCarry[fam] = 0;
      continue;
    }
    const { grant, remainderSeconds } = practiceSecondsToEncounters(
      0,
      practiceCarry[fam] ?? 0
    );
    const dripGrant = Math.min(
      grant,
      T.orificePlay.orificePractice.maxSessionsPerScene
    );
    if (dripGrant > 0) {
      recipient = addOrificeEncounters(recipient, fam, dripGrant, proactive.id);
      practiceGranted[fam] = true;
      practiceCarry[fam] = 0;
    } else {
      practiceCarry[fam] = remainderSeconds;
    }
  }
  if (T.orificePlay.orificePractice.climaxGrantsEncounter && next.climaxed) {
    for (const fam of practicedFamilies) {
      if (practiceGranted[fam]) continue;
      recipient = addOrificeEncounters(recipient, fam, 1, proactive.id);
      practiceGranted[fam] = true;
      practiceCarry[fam] = 0;
    }
  }

  // Anal coax trust: positive-episode ledger (max 1 credit / encounter).
  const coaxGranted = { ...(encounter.coaxTrustGranted ?? {}) };
  const coaxBeat = applyAnalCoaxTrustBeat(recipient, resolved, {
    alreadyGrantedThisEncounter: !!coaxGranted.anal,
  });
  recipient = coaxBeat.unit;
  if (coaxBeat.credited) coaxGranted.anal = true;
  const coaxTrustNote = coaxBeat.note;

  // Giver technique sessions (e.g. oralPitchFemale) — drip + climax, max 1/scene/key.
  const techCarry = { ...(encounter.techniquePracticeSeconds ?? {}) };
  const techGranted = { ...(encounter.techniquePracticeGranted ?? {}) };
  const techKeysThisBeat = new Set<LewdExperienceKey>();
  for (const r of resolved) {
    if (!r.intimacyAllowed || r.clothingBlocked) continue;
    const key = techniqueKeyForGiverChannel(r.channel, recipient.sex);
    if (!key) continue;
    techKeysThisBeat.add(key);
    techCarry[key] = (techCarry[key] ?? 0) + holdDt;
  }
  let giverUnit = proactive;
  for (const key of techKeysThisBeat) {
    if (techGranted[key]) {
      techCarry[key] = 0;
      continue;
    }
    const { grant, remainderSeconds } = techniqueSecondsToSessions(
      0,
      techCarry[key] ?? 0
    );
    const dripGrant = Math.min(
      grant,
      T.orificePlay.sexualTechnique.maxSessionsPerScene
    );
    if (dripGrant > 0) {
      giverUnit = addTechniqueSessions(giverUnit, key, dripGrant, recipient.id);
      techGranted[key] = true;
      techCarry[key] = 0;
    } else {
      techCarry[key] = remainderSeconds;
    }
  }
  if (T.orificePlay.sexualTechnique.climaxGrantsSession && next.climaxed) {
    for (const key of techKeysThisBeat) {
      if (techGranted[key]) continue;
      giverUnit = addTechniqueSessions(giverUnit, key, 1, recipient.id);
      techGranted[key] = true;
      techCarry[key] = 0;
    }
  }

  const genitalPlay = channels.some((ch) =>
    isCycleSensitiveTarget(ch.targetPart)
  );
  // Wetness follows body contact / arousal, not the intimacy objection.
  const beatQuality01 = Math.max(
    0,
    Math.min(
      1,
      allowPsychGains
        ? (recvPsych + recvPhysio) / 2
        : recvPhysio * 0.85
    )
  );

  // Fluid truth: arousal-gated secretion → orifice retain + cloth weep.
  let workingRecipient = recipient;
  let workingProactive = giverUnit;
  let secretionCloth01 = 0;
  let secretionRatePerSec = 0;
  if (allowPhysioGains && recipient.sex === 'F' && recvBodily) {
    const secretion = accrueVaginalSecretion({
      unit: recipient,
      encounterArousal: next.arousal,
      holdSeconds,
      genitalPlay,
      bodily: recvBodily,
      beatQuality01,
    });
    workingRecipient = secretion.unit;
    secretionCloth01 = secretion.cloth01;
    secretionRatePerSec = secretion.ratePerSec;
  }

  const orificeWet01 = blendOrificeSlick(
    workingRecipient.lewdStats.dynamic.orificeSlick?.vagina
  ).wet01;
  const recvFeltWet =
    recipient.sex === 'F' && recvBodily
      ? feltWetness(recvBodily.wetness01, {
          lust: workingRecipient.lewdStats.dynamic.lust ?? 0,
          orificeWet01,
          lubricationRate01: recvBodily.lubricationRate01,
        })
      : null;

  const proactiveHormones = hormonesForUnit(proactive);
  const nextProactive = updateEncounterArousal(proactiveEncounter, {
    psychQuality: giver.psychQuality,
    physioQuality: giver.physioQuality,
    erogenous: giver.erogenous,
    deltaT: Math.max(0.5, holdSeconds),
    sex: proactive.sex,
    overstep: false,
    violation: giver.pushReadiness === 'hardUnready' && merge.intimacyRequired > 40,
    estrogen: proactiveHormones?.estrogen,
    testosterone: proactiveHormones?.testosterone,
    proactiveGiving: true,
    lust: proactive.lewdStats.dynamic.lust,
  });

  const maleClothCtx = maleGenitalClothContext(channels);
  const beatQMale = Math.max(
    0,
    Math.min(1, (recvPsych + recvPhysio) / 2)
  );

  // ♂ precum beads into own underwear (coin-capped) once erection is up.
  let precumNote: string | null = null;
  const precumHold = Math.max(0.5, holdSeconds);
  const posture = encounter.posture ?? 'standing';

  if (recipient.sex === 'M' && allowPhysioGains) {
    const precum = computePrecumVolume01({
      erection01: next.erection01 ?? 0,
      encounterArousal: next.arousal,
      genitalContact: maleClothCtx.genitalContact,
      holdSeconds: precumHold,
      beatQuality01: beatQMale,
      underwearSemenScore: maleUnderwearSemenScore(workingRecipient),
    });
    if (precum.volume01 > 0) {
      workingRecipient = applyMaleOwnCrotchFluid(
        workingRecipient,
        'semen',
        precum.volume01,
        { posture }
      );
      precumNote = precumFlavorNote({
        volume01: precum.volume01,
        erection01: next.erection01 ?? 0,
        capped: precum.capped,
      });
    }
  }

  if (proactive.sex === 'M') {
    // Giver precum: genitalContact only if his penis is in the locus set.
    const giverGenital = channels.some((ch) =>
      /^(penis|testicles|urethra)/i.test(ch.actorPart)
    );
    const precum = computePrecumVolume01({
      erection01: nextProactive.erection01 ?? 0,
      encounterArousal: nextProactive.arousal,
      genitalContact: giverGenital,
      holdSeconds: precumHold,
      beatQuality01: Math.max(
        0,
        Math.min(1, (giver.psychQuality + giver.physioQuality) / 2)
      ),
      underwearSemenScore: maleUnderwearSemenScore(workingProactive),
    });
    if (precum.volume01 > 0) {
      workingProactive = applyMaleOwnCrotchFluid(
        workingProactive,
        'semen',
        precum.volume01,
        { posture: proactiveEncounter.posture ?? 'standing' }
      );
      const note = precumFlavorNote({
        volume01: precum.volume01,
        erection01: nextProactive.erection01 ?? 0,
        capped: precum.capped,
      });
      if (note) {
        precumNote = precumNote ? `${precumNote}; giver ${note}` : `giver ${note}`;
      }
    }
  }

  const lubricationFlavor: LubricationSoilFlavor =
    secretionCloth01 >= 0.002 || secretionRatePerSec >= 0.0006
      ? lubricationFlavorFromRate(
          Math.max(secretionRatePerSec, secretionCloth01 / Math.max(0.5, holdSeconds))
        )
      : 'none';
  const word = lubricationFlavorLabel(lubricationFlavor);
  const feltForNote = recvFeltWet?.feltWetness ?? 0;
  const lubricationNote =
    lubricationFlavor === 'none'
      ? precumNote
      : genitalPlay && feltForNote >= T.cycle.ambientWetnessThreshold
        ? `${word} · genital flush`
        : `${word} · cloth`;
  const ambientLubrication =
    (lubricationFlavor !== 'none' && secretionCloth01 >= 0.002) ||
    !!precumNote;

  const discharges: FluidDischargeEvent[] = [];
  if (secretionCloth01 >= 0.002 && recipient.sex === 'F') {
    discharges.push({
      fromId: recipient.id,
      fromSex: recipient.sex,
      kind: 'lubricationSurge',
      // Soil path applies volume×0.55 — pre-scale so cloth gets secretionCloth01.
      volume: secretionCloth01 / 0.55,
      climaxIndex: next.climaxCount,
      note: lubricationNote ?? recvBodily?.blurb ?? 'arousal slick',
    });
  }
  if (next.climaxed) {
    const tipMods = recipient.lewdStats.static.climaxTipMods;
    let characterVolumeMult = 1;
    let tipModLabel: string | undefined;
    if (tipMods?.tipTargetIncludes?.length) {
      const hit = tipMods.tipTargetIncludes.some((sub) =>
        channels.some((ch) => ch.targetPart.toLowerCase().includes(sub.toLowerCase()))
      );
      if (hit) {
        characterVolumeMult = tipMods.volumeMult ?? 1;
        tipModLabel = tipMods.label;
      }
    }
    discharges.push(
      dischargeOnClimax({
        unitId: recipient.id,
        sex: recipient.sex,
        climaxCountAfter: next.climaxCount,
        role: 'recipient',
        female:
          recipient.sex === 'F'
            ? {
                edgeAtClimax: next.edgeAtClimax,
                arousalAtClimax: next.arousalAtClimax,
                climaxCountAfter: next.climaxCount,
                lubricationRate01: recvBodily?.lubricationRate01 ?? 0.7,
                orificeWet01,
                characterVolumeMult,
              }
            : undefined,
      })
    );
    if (tipModLabel) {
      const last = discharges[discharges.length - 1]!;
      last.note = `${last.note} · ${tipModLabel}`;
    }
  }
  const depositSite = inferSpermEntrySite(channels.map((c) => c.targetPart));
  if (nextProactive.climaxed) {
    discharges.push(
      dischargeOnClimax({
        unitId: proactive.id,
        sex: proactive.sex,
        climaxCountAfter: nextProactive.climaxCount,
        role: 'proactive',
        site: proactive.sex === 'M' ? depositSite : undefined,
        female:
          proactive.sex === 'F' && proactiveHormones
            ? {
                edgeAtClimax: nextProactive.edgeAtClimax,
                arousalAtClimax: nextProactive.arousalAtClimax,
                climaxCountAfter: nextProactive.climaxCount,
                lubricationRate01: bodilyStateFromHormones(
                  proactiveHormones,
                  proactive.lewdStats.static.ovulationCycleLength || 28
                ).lubricationRate01,
                orificeWet01: blendOrificeSlick(
                  proactive.lewdStats.dynamic.orificeSlick?.vagina
                ).wet01,
              }
            : undefined,
      })
    );
  }

  // ♂ climax into own worn clothes when genital locus is under/underneath.
  const CC = T.encounter.maleErection.clothedClimax;
  if (next.climaxed && recipient.sex === 'M') {
    const semenEvt = discharges.find(
      (d) =>
        d.fromId === recipient.id &&
        d.kind === 'semen' &&
        d.climaxIndex === next.climaxCount
    );
    const vol = semenEvt?.volume ?? 0.7;
    const share = maleClothCtx.dumpIntoClothes
      ? CC.dumpVolumeShare
      : CC.exposedLeakShare;
    workingRecipient = applyMaleOwnCrotchFluid(
      workingRecipient,
      'semen',
      vol * share,
      { posture }
    );
    if (maleClothCtx.dumpIntoClothes && semenEvt) {
      semenEvt.note = `${semenEvt.note} · into own clothes`;
    }
  }
  if (nextProactive.climaxed && proactive.sex === 'M') {
    const giverDump = channels.some(
      (ch) =>
        /^(penis|testicles|urethra)/i.test(ch.actorPart) &&
        (ch.clothingAccess === 'under' || ch.clothingAccess === 'underneath')
    );
    const semenEvt = discharges.find(
      (d) =>
        d.fromId === proactive.id &&
        d.kind === 'semen' &&
        d.climaxIndex === nextProactive.climaxCount
    );
    const vol = semenEvt?.volume ?? 0.7;
    const share = giverDump ? CC.dumpVolumeShare : CC.exposedLeakShare;
    workingProactive = applyMaleOwnCrotchFluid(
      workingProactive,
      'semen',
      vol * share,
      { posture: proactiveEncounter.posture ?? 'standing' }
    );
    if (giverDump && semenEvt) {
      semenEvt.note = `${semenEvt.note} · into own clothes`;
    }
  }

  // Recipient band only — giver push/hold is reported on giverResponse.
  const band = bandOutcome(merge.primaryStim, {
    intimacyBlocked: merge.violation,
    clothingBlocked: merge.clothingBlocked,
    arousalHardBlocked: merge.arousalHardBlocked,
    arousalSoftUnready: merge.arousalSoftUnready,
    climaxed: next.climaxed || nextProactive.climaxed,
    ruined: next.ruined || nextProactive.ruined,
  });

  const primary = [...resolved].sort((a, b) => b.physioScore - a.physioScore)[0];

  const pushNote =
    giver.pushReadiness === 'ok' && giver.partnerHold === 'ok'
      ? ''
      : ` · push ${giver.pushReadiness}${
          giver.partnerHold !== 'ok' ? ` · partner ${giver.partnerHold}` : ''
        }`;

  const soilResult = applyDischargesToRecipientSoil(
    workingRecipient,
    discharges,
    true,
    {
      encounterArousal: next.arousal,
      posture: encounter.posture ?? 'standing',
      partner: workingProactive,
    }
  );
  let recipientAfterSoil = soilResult.unit;
  // Prefer soilResult.partner when mounted overflow touched him; else keep precum/climax soil.
  const proactiveAfterSoil = soilResult.partner ?? workingProactive;
  const partnerDrip01 = soilResult.partnerDrip01;
  recipientAfterSoil = applySemenDischargesToReproduction(
    recipientAfterSoil,
    discharges,
    channels.map((c) => c.targetPart)
  );
  // Immediate conception check if deep deposit already meets a live ovum.
  const reproBeat = advanceReproduction(recipientAfterSoil, 0.01);
  recipientAfterSoil = reproBeat.unit;

  // Ephemeral fluid samples (identity + stamped properties). Cloth soil stays anonymous.
  const newFluidDeposits = depositsFromDischarges({
    discharges,
    unitsById: {
      [recipient.id]: recipientAfterSoil,
      [proactive.id]: proactiveAfterSoil,
    },
    targetParts: channels.map((c) => c.targetPart),
  });
  const fluidDeposits = appendEncounterFluidDeposits(
    encounter.fluidDeposits,
    newFluidDeposits
  );

  let analTearNote: string | null = null;
  if (orificeBeat.analTear && orificeBeat.analTearHealthLoss > 0) {
    const torn = applyAnalTearInjury(
      recipientAfterSoil,
      orificeBeat.analTearHealthLoss
    );
    recipientAfterSoil = torn.unit;
    analTearNote = torn.note || null;
  }
  let vaginalTearNote: string | null = null;
  if (orificeBeat.vaginalTear && orificeBeat.vaginalTearHealthLoss > 0) {
    const torn = applyVaginalTearInjury(
      recipientAfterSoil,
      orificeBeat.vaginalTearHealthLoss
    );
    recipientAfterSoil = torn.unit;
    vaginalTearNote = torn.note || null;
  }

  let nextRelationships = relationships;
  let desireHeatDelta = 0;
  let desireHeatNote: string | null = null;
  if (relationships) {
    const drip = applyDesireHeatDripFromLewdBeat({
      graph: relationships,
      recipient,
      proactive,
      resolved,
      holdSeconds,
      itemsById: input.itemsById,
      proactiveItemsById: input.proactiveItemsById,
      unitsById: input.unitsById,
    });
    nextRelationships = drip.graph;
    desireHeatDelta = drip.recipientDelta;
    if (drip.recipientDelta > 0.05 || drip.proactiveDelta > 0.05) {
      const bits = [
        drip.tier ? `tier ${drip.tier}` : null,
        drip.recipientDelta > 0.05
          ? `heat +${drip.recipientDelta.toFixed(1)}`
          : null,
        drip.proactiveDelta > 0.05
          ? `mirror +${drip.proactiveDelta.toFixed(1)}`
          : null,
      ].filter(Boolean);
      desireHeatNote = bits.length > 0 ? bits.join(' · ') : null;
    }
  }

  const stimResponse =
    primary != null
      ? buildStimResponse({
          recipient: recipientAfterSoil,
          proactive: proactiveAfterSoil ?? proactive,
          encounter: {
            ...next,
            discomfortPhys: next.discomfortPhys,
            discomfortPsych: next.discomfortPsych,
          },
          primary,
          merge: {
            arousalSoftUnready: merge.arousalSoftUnready,
            arousalHardBlocked: merge.arousalHardBlocked,
            intimacyAllowed: merge.intimacyAllowed,
            overstep: merge.overstep,
            overstepSeverity: merge.overstepSeverity,
            psychQuality: recvPsych,
            arousalRequired: merge.arousalRequired,
            arousalEffectiveForGate:
              next.arousal +
              afterglowGateCredit(next.climaxCount, next.receptivity),
            intimacyRequired: merge.intimacyRequired,
          },
          relationships: nextRelationships ?? relationships,
          pickSalt:
            next.climaxCount * 17 +
            Math.floor(next.arousal) +
            Math.floor(holdSeconds * 10),
          expressionFrame: input.expressionFrame,
        })
      : null;

  const giverResponse = buildGiverResponse({
    proactive: proactiveAfterSoil ?? proactive,
    recipient: recipientAfterSoil,
    pushReadiness: giver.pushReadiness,
    pushRequiredArousal: giver.pushRequiredArousal,
    pushWillingness: giver.pushWillingness,
    partnerHold: giver.partnerHold,
    partnerSlack: giver.partnerSlack,
    partnerBudget: giver.partnerBudget,
    partnerNeed: giver.partnerNeed,
    proactiveArousal: nextProactive.arousal,
    pickSalt:
      nextProactive.climaxCount * 13 +
      Math.floor(next.arousal) +
      Math.floor(holdSeconds * 7),
  });

  // F→F teasing → thin embarrassment weather chip (encounter → overworld later).
  let embarrassmentDelta = 0;
  let embarrassmentNote: string | null = null;
  let recipientWithEmb = recipientAfterSoil;
  if (stimResponse) {
    embarrassmentDelta = teaseEmbarrassmentDelta(
      stimResponse.orientationFrame,
      stimResponse.drivers.actDepth01,
      merge.intimacyAllowed
    );
    if (embarrassmentDelta > 0) {
      recipientWithEmb = nudgeEmotions(recipientAfterSoil, {
        embarrassment: embarrassmentDelta,
      });
      const frameTag =
        stimResponse.orientationFrame === 'teaseClose'
          ? 'tease:close'
          : stimResponse.orientationFrame === 'teaseDistant'
            ? 'tease:distant'
            : stimResponse.orientationFrame;
      embarrassmentNote = `embarrassment +${embarrassmentDelta.toFixed(1)} (${frameTag})`;
    }
  }

  return {
    summary: `${merge.summary}${pushNote}`,
    merge,
    resolved,
    pleasure: merge.pleasure,
    psychQuality: recvPsych,
    physioQuality: recvPhysio,
    erogenous: merge.erogenous,
    softCap: next.softCap,
    encounter: {
      ...writeOrificePlayToEncounter(
        {
          arousal: next.arousal,
          edge: next.edge,
          discomfort: next.discomfort,
          discomfortPhys: next.discomfortPhys,
          discomfortPsych: next.discomfortPsych,
          climaxCount: next.climaxCount,
          receptivity: next.receptivity,
          refractorySecondsRemaining: next.refractorySecondsRemaining,
          orgasmSecondsRemaining: next.orgasmSecondsRemaining ?? 0,
          erection01: next.erection01 ?? 0,
          posture: next.posture ?? encounter.posture ?? 'standing',
          fluidDeposits,
        },
        orificeBeat.nextPlay
      ),
      orificePracticeSeconds: practiceCarry,
      orificePracticeGranted: practiceGranted,
      techniquePracticeSeconds: techCarry,
      techniquePracticeGranted: techGranted,
      coaxTrustGranted: coaxGranted,
    },
    proactiveEncounter: {
      arousal: nextProactive.arousal,
      edge: nextProactive.edge,
      discomfort: nextProactive.discomfort,
      discomfortPhys: nextProactive.discomfortPhys,
      discomfortPsych: nextProactive.discomfortPsych,
      climaxCount: nextProactive.climaxCount,
      receptivity: nextProactive.receptivity,
      refractorySecondsRemaining: nextProactive.refractorySecondsRemaining,
      orgasmSecondsRemaining: nextProactive.orgasmSecondsRemaining ?? 0,
      erection01: nextProactive.erection01 ?? 0,
      posture: nextProactive.posture ?? proactiveEncounter.posture ?? 'standing',
      fluidDeposits: proactiveEncounter.fluidDeposits ?? [],
    },
    climaxed: next.climaxed,
    proactiveClimaxed: nextProactive.climaxed,
    ruined: next.ruined,
    proactiveRuined: nextProactive.ruined,
    discharges,
    ambientLubrication,
    lubricationFlavor,
    lubricationNote,
    precumNote,
    bodilyBlurb: recvBodily?.blurb ?? null,
    fertileCrest01: recvBodily?.fertileCrest01 ?? 0,
    recipientAfterSoil: recipientWithEmb,
    proactiveAfterSoil,
    partnerDrip01,
    conceptionNote: reproBeat.conceived ? reproBeat.conceptionNote : null,
    band,
    bandLabel: outcomeLabel(band),
    intimacyRequired: merge.intimacyRequired,
    intimacyAllowed: merge.intimacyAllowed,
    attentionCost: merge.attentionCost,
    attentionTax: merge.attentionTax,
    synergy: merge.synergy,
    arousalRequired: merge.arousalRequired,
    afterglowGateCredit: afterglowGateCredit(
      encounter.climaxCount,
      encounter.receptivity
    ),
    arousalEffectiveForGate:
      encounter.arousal +
      afterglowGateCredit(encounter.climaxCount, encounter.receptivity),
    arousalHardBlocked: merge.arousalHardBlocked,
    arousalSoftUnready: merge.arousalSoftUnready,
    pushWillingness: giver.pushWillingness,
    pushReadiness: giver.pushReadiness,
    pushRequiredArousal: giver.pushRequiredArousal,
    partnerHold: giver.partnerHold,
    partnerSlack: giver.partnerSlack,
    partnerBudget: giver.partnerBudget,
    partnerNeed: giver.partnerNeed,
    preference: primary?.preference ?? 5,
    preferredIntensity: primary?.preferredIntensity ?? 5,
    maxIntensity: primary?.maxIntensity ?? 10,
    targetName: primary?.targetName ?? '',
    stimResponse,
    giverResponse,
    orificeComfortBand: orificeBeat.band,
    orificeComfortNote:
      orificeBeat.notes.length > 0 ? orificeBeat.notes.join(' · ') : null,
    analRaw01: orificeBeat.analRaw01,
    relationships: nextRelationships,
    desireHeatDelta,
    desireHeatNote,
    embarrassmentDelta,
    embarrassmentNote,
    coaxTrustNote,
    analTear: orificeBeat.analTear,
    analTearNote,
    vaginalRaw01: orificeBeat.vaginalRaw01,
    vaginalTear: orificeBeat.vaginalTear,
    vaginalTearNote,
    lubricantDepositNote,
  };
}

/** Single-channel convenience wrapper. */
export function resolveLewdMove(input: LewdMoveInput): LewdMoveResult {
  return resolveLewdChannels({
    proactive: input.proactive,
    recipient: input.recipient,
    holdSeconds: input.holdSeconds,
    encounter: input.encounter,
    proactiveEncounter: input.proactiveEncounter,
    relationships: input.relationships,
    channels: [
      {
        actorPart: input.actorPart,
        actionId: input.actionId,
        targetPart: input.targetPart,
        intensity: input.intensity,
      },
    ],
  });
}

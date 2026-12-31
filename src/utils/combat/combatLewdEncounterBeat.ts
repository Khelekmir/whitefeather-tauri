/**
 * Combat-lewd Touch/Penetrate → encounter arousal meters + wetness.
 * ♀ secretion/cloth soil + ♂ precum on genital-relevant beats;
 * spontaneous tip runs the same climax fluid dump as Finish / Bring-over / Self-finish.
 */
import type { CombatLewdPendingIntent } from '../../data/combat/combatLewdActions';
import type { BondSnapshot } from '../lewd/intimacyBond';
import {
  updateEncounterArousal,
  type EncounterArousalState,
  type EncounterPosture,
} from '../lewd/encounterArousal';
import type { FluidDischargeEvent } from '../lewd/fluidDischarge';
import {
  applyDischargesToRecipientSoil,
  applyMaleOwnCrotchFluid,
} from '../lewd/fluidSoil';
import {
  computePrecumVolume01,
  maleUnderwearSemenScore,
  precumFlavorNote,
} from '../lewd/maleErection';
import { hormonesForUnit } from '../lewd/ovulationCycle';
import {
  applyFrictionSpendToUnit,
  cleavageFilmQualityMult,
  frictionLoad01,
  thighGapFilmQualityMult,
  transferIntercruralLubeToThighGap,
} from '../lewd/frictionSlickSpend';
import { LEWD_TUNING } from '../lewd/lewdTuning';
import { accrueVaginalSecretion } from '../lewd/vaginalSecretion';
import type { Unit as DetailedUnit } from '../../types/characters';
import {
  dryPenetrateTax,
  evaluatePenetratorDryFriction,
  penetrateTargetOrifice,
  type PenetratorDryFrictionResult,
} from './combatLewdLube';
import {
  applyCombatLewdClimaxFluidDump,
  maleCrotchLikelyCovered,
} from './combatLewdClimaxFluids';
import { roundToThousandths } from './penalties';
import type { OrificeId } from '../lewd/orificeSlick';
import type { Item } from '../../types/items';
import { COMBAT_TUNING } from './combatTuning';
import {
  intercruralThighSqueeze01,
  type CombatLewdBodyPresentation,
} from './combatLewdBodyPresentation';
import { accrueAttentiveFocusSeconds } from '../lewd/orgasmIntensity';

export interface CombatLewdStimProfile {
  psychQuality: number;
  physioQuality: number;
  erogenous: number;
  /** Base overstep tendency before intensity. */
  overstepAtIntensity: number;
  painPhysPerSec: number;
}

const TOUCH_PROFILES: Record<string, CombatLewdStimProfile> = {
  caressBreast: {
    psychQuality: 0.42,
    physioQuality: 0.48,
    erogenous: 0.58,
    overstepAtIntensity: 8,
    painPhysPerSec: 0,
  },
  squeezeButtock: {
    psychQuality: 0.32,
    physioQuality: 0.4,
    erogenous: 0.36,
    overstepAtIntensity: 7,
    painPhysPerSec: 0.4,
  },
  rubMons: {
    psychQuality: 0.45,
    physioQuality: 0.55,
    erogenous: 0.72,
    overstepAtIntensity: 7,
    painPhysPerSec: 0.2,
  },
  gripThroatSoft: {
    psychQuality: 0.52,
    physioQuality: 0.28,
    erogenous: 0.22,
    overstepAtIntensity: 6,
    painPhysPerSec: 0.8,
  },
  pinWrist: {
    psychQuality: 0.38,
    physioQuality: 0.18,
    erogenous: 0.12,
    overstepAtIntensity: 8,
    painPhysPerSec: 0.3,
  },
  kissLips: {
    psychQuality: 0.58,
    physioQuality: 0.36,
    erogenous: 0.42,
    overstepAtIntensity: 9,
    painPhysPerSec: 0,
  },
  kissNeck: {
    psychQuality: 0.52,
    physioQuality: 0.32,
    erogenous: 0.38,
    overstepAtIntensity: 8,
    painPhysPerSec: 0,
  },
  lickNipple: {
    psychQuality: 0.48,
    physioQuality: 0.55,
    erogenous: 0.68,
    overstepAtIntensity: 7,
    painPhysPerSec: 0,
  },
  biteShoulderSoft: {
    psychQuality: 0.4,
    physioQuality: 0.38,
    erogenous: 0.28,
    overstepAtIntensity: 6,
    painPhysPerSec: 1.2,
  },
  pressGroin: {
    psychQuality: 0.4,
    physioQuality: 0.5,
    erogenous: 0.62,
    overstepAtIntensity: 7,
    painPhysPerSec: 0.5,
  },
  strokeInnerThigh: {
    psychQuality: 0.38,
    physioQuality: 0.36,
    erogenous: 0.42,
    overstepAtIntensity: 8,
    painPhysPerSec: 0,
  },
  mammaryIntercourse: {
    psychQuality: 0.42,
    physioQuality: 0.48,
    erogenous: 0.52,
    overstepAtIntensity: 8,
    painPhysPerSec: 0,
  },
  intercrural: {
    psychQuality: 0.4,
    physioQuality: 0.52,
    erogenous: 0.55,
    overstepAtIntensity: 7,
    painPhysPerSec: 0.2,
  },
  forcedHandjob: {
    psychQuality: 0.35,
    physioQuality: 0.68,
    erogenous: 0.78,
    overstepAtIntensity: 6,
    painPhysPerSec: 0.3,
  },
};

const PENETRATE_PROFILES: Record<string, CombatLewdStimProfile> = {
  oralGive: {
    psychQuality: 0.5,
    physioQuality: 0.78,
    erogenous: 0.88,
    overstepAtIntensity: 7,
    painPhysPerSec: 0.2,
  },
  oralTake: {
    psychQuality: 0.55,
    physioQuality: 0.7,
    erogenous: 0.75,
    overstepAtIntensity: 6,
    painPhysPerSec: 0.4,
  },
  vaginal: {
    psychQuality: 0.52,
    physioQuality: 0.85,
    erogenous: 0.9,
    overstepAtIntensity: 6,
    painPhysPerSec: 0.6,
  },
  anal: {
    psychQuality: 0.42,
    physioQuality: 0.82,
    erogenous: 0.78,
    overstepAtIntensity: 5,
    painPhysPerSec: 1.8,
  },
  sheathe: {
    psychQuality: 0.55,
    physioQuality: 0.85,
    erogenous: 0.9,
    overstepAtIntensity: 6,
    painPhysPerSec: 0.5,
  },
  digitalVaginal: {
    psychQuality: 0.48,
    physioQuality: 0.72,
    erogenous: 0.78,
    overstepAtIntensity: 6,
    painPhysPerSec: 0.5,
  },
  digitalAnal: {
    psychQuality: 0.4,
    physioQuality: 0.7,
    erogenous: 0.72,
    overstepAtIntensity: 5,
    painPhysPerSec: 1.4,
  },
};

const FALLBACK_TOUCH: CombatLewdStimProfile = {
  psychQuality: 0.35,
  physioQuality: 0.4,
  erogenous: 0.4,
  overstepAtIntensity: 8,
  painPhysPerSec: 0.2,
};

const FALLBACK_PEN: CombatLewdStimProfile = {
  psychQuality: 0.45,
  physioQuality: 0.7,
  erogenous: 0.75,
  overstepAtIntensity: 6,
  painPhysPerSec: 0.6,
};

export function stimProfileForCombatLewdIntent(
  intent: Extract<CombatLewdPendingIntent, { family: 'touch' | 'penetrate' }>
): CombatLewdStimProfile {
  if (intent.family === 'touch') {
    return TOUCH_PROFILES[intent.actionId] ?? FALLBACK_TOUCH;
  }
  return PENETRATE_PROFILES[intent.mode] ?? FALLBACK_PEN;
}

function scaleByIntensity(
  base: CombatLewdStimProfile,
  intensity: number
): {
  psychQuality: number;
  physioQuality: number;
  erogenous: number;
  overstep: boolean;
  overstepSeverity: number;
  painPhysPerSec: number;
} {
  const i01 = Math.max(0.05, Math.min(1, intensity / 10));
  const psychQuality = Math.min(1, base.psychQuality * (0.5 + 0.55 * i01));
  const physioQuality = Math.min(1, base.physioQuality * (0.45 + 0.6 * i01));
  const erogenous = Math.min(1, base.erogenous * (0.55 + 0.5 * i01));
  const overstep = intensity >= base.overstepAtIntensity;
  const overstepSeverity = overstep
    ? Math.min(1, (intensity - base.overstepAtIntensity + 1) / 5)
    : 0;
  const painPhysPerSec =
    base.painPhysPerSec * (0.35 + 0.65 * i01) * (overstep ? 1.35 : 1);
  return {
    psychQuality,
    physioQuality,
    erogenous,
    overstep,
    overstepSeverity,
    painPhysPerSec,
  };
}

function mergeEncounterResult(
  prev: EncounterArousalState,
  next: ReturnType<typeof updateEncounterArousal>
): EncounterArousalState {
  return {
    ...prev,
    arousal: next.arousal,
    edge: next.edge,
    discomfort: next.discomfort,
    discomfortPhys: next.discomfortPhys,
    discomfortPsych: next.discomfortPsych,
    climaxCount: next.climaxCount,
    receptivity: next.receptivity,
    refractorySecondsRemaining: next.refractorySecondsRemaining,
    orgasmSecondsRemaining: next.orgasmSecondsRemaining,
    erection01: next.erection01,
    posture: next.posture ?? prev.posture,
  };
}

/** Which side has genital contact for secretion / precum gates. */
export function combatLewdGenitalFlags(
  intent: Extract<CombatLewdPendingIntent, { family: 'touch' | 'penetrate' }>
): { victimGenital: boolean; aggressorGenital: boolean } {
  if (intent.family === 'touch') {
    switch (intent.actionId) {
      case 'rubMons':
      case 'pressGroin':
        return { victimGenital: true, aggressorGenital: false };
      case 'forcedHandjob':
      case 'intercrural':
      case 'mammaryIntercourse':
        return { victimGenital: false, aggressorGenital: true };
      default:
        return { victimGenital: false, aggressorGenital: false };
    }
  }
  switch (intent.mode) {
    case 'oralGive':
    case 'digitalVaginal':
    case 'digitalAnal':
      return { victimGenital: true, aggressorGenital: false };
    case 'oralTake':
    case 'vaginal':
    case 'anal':
    case 'sheathe':
      return { victimGenital: true, aggressorGenital: true };
    default:
      return { victimGenital: true, aggressorGenital: false };
  }
}

function applyFemaleSecretionCloth(input: {
  unit: DetailedUnit;
  encounterArousal: number;
  holdSeconds: number;
  genitalPlay: boolean;
  beatQuality01: number;
  posture: EncounterPosture;
  climaxCount: number;
}): { unit: DetailedUnit; cloth01: number; note: string | null } {
  if (input.unit.sex !== 'F') {
    return { unit: input.unit, cloth01: 0, note: null };
  }
  const secretion = accrueVaginalSecretion({
    unit: input.unit,
    encounterArousal: input.encounterArousal,
    holdSeconds: input.holdSeconds,
    genitalPlay: input.genitalPlay,
    beatQuality01: input.beatQuality01,
  });
  let unit = secretion.unit;
  let note: string | null = null;
  if (secretion.cloth01 >= 0.002) {
    const discharges: FluidDischargeEvent[] = [
      {
        fromId: unit.id,
        fromSex: unit.sex,
        kind: 'lubricationSurge',
        volume: secretion.cloth01 / 0.55,
        climaxIndex: input.climaxCount,
        note: input.genitalPlay ? 'arousal slick · genital' : 'arousal slick · cloth',
      },
    ];
    unit = applyDischargesToRecipientSoil(unit, discharges, true, {
      encounterArousal: input.encounterArousal,
      posture: input.posture,
    }).unit;
    note = input.genitalPlay
      ? `secretion cloth ${(secretion.cloth01 * 100).toFixed(1)}`
      : `light secretion ${(secretion.cloth01 * 100).toFixed(1)}`;
  } else if (secretion.orifice01 >= 0.001) {
    note = `orifice slick +${(secretion.orifice01 * 100).toFixed(1)}`;
  }
  return { unit, cloth01: secretion.cloth01, note };
}

function applyMalePrecum(input: {
  unit: DetailedUnit;
  erection01: number;
  encounterArousal: number;
  genitalContact: boolean;
  holdSeconds: number;
  beatQuality01: number;
  posture: EncounterPosture;
}): { unit: DetailedUnit; note: string | null } {
  if (input.unit.sex !== 'M') {
    return { unit: input.unit, note: null };
  }
  const precum = computePrecumVolume01({
    erection01: input.erection01,
    encounterArousal: input.encounterArousal,
    genitalContact: input.genitalContact,
    holdSeconds: Math.max(0.5, input.holdSeconds),
    beatQuality01: input.beatQuality01,
    underwearSemenScore: maleUnderwearSemenScore(input.unit),
  });
  if (precum.volume01 <= 0) return { unit: input.unit, note: null };
  const unit = applyMaleOwnCrotchFluid(input.unit, 'semen', precum.volume01, {
    posture: input.posture,
  });
  return {
    unit,
    note: precumFlavorNote({
      volume01: precum.volume01,
      erection01: input.erection01,
      capped: precum.capped,
    }),
  };
}

export function applyCombatLewdEncounterBeat(input: {
  intent: Extract<CombatLewdPendingIntent, { family: 'touch' | 'penetrate' }>;
  segmentSeconds: number;
  victimUnit: DetailedUnit;
  aggressorUnit: DetailedUnit;
  victimArousal: EncounterArousalState;
  aggressorArousal: EncounterArousalState;
  /** Victim→aggressor bond (lover-coax / violation soft). */
  bond?: BondSnapshot;
  /** Trusted Accommodate — treat as wanted; no violation chip. */
  trustedAccommodate?: boolean;
  posture?: EncounterPosture;
  /** ♂ dry-friction tolerance: cruelDry profile 0–1. */
  cruelDry?: number;
  aggressorBerserk?: boolean;
  rng?: () => number;
  /** Live underwear item for intercrural panty wick (fighter inventory). */
  victimUnderwearItem?: Item | null;
  /** Body presentation — IC clamp squeeze uses thighOpen01. */
  bodyPresentation?: CombatLewdBodyPresentation | null;
  /**
   * ♂ aggressor Free penis / crotch aside — exposed leak vs underwear dump
   * on spontaneous tip.
   */
  aggressorGenitalExposed?: boolean;
}): {
  victimArousal: EncounterArousalState;
  aggressorArousal: EncounterArousalState;
  victimUnit: DetailedUnit;
  aggressorUnit: DetailedUnit;
  victimClimaxed: boolean;
  aggressorClimaxed: boolean;
  log: string[];
  /** Penis-insert dry friction on the aggressor (null when N/A). */
  penetratorFriction: PenetratorDryFrictionResult | null;
} {
  const dt = Math.max(0.1, input.segmentSeconds);
  const posture =
    input.posture ??
    input.victimArousal.posture ??
    input.aggressorArousal.posture ??
    'standing';
  const profile = stimProfileForCombatLewdIntent(input.intent);
  const scaled = scaleByIntensity(profile, input.intent.intensity);
  const trusted = !!input.trustedAccommodate;
  const violation = !trusted;
  const dryTax =
    input.intent.family === 'penetrate'
      ? dryPenetrateTax({
          victim: input.victimUnit,
          mode: input.intent.mode,
        })
      : null;
  const penetratorFriction =
    input.intent.family === 'penetrate' && input.aggressorUnit.sex === 'M'
      ? evaluatePenetratorDryFriction({
          victim: input.victimUnit,
          mode: input.intent.mode,
          cruelDry: input.cruelDry,
          berserk: input.aggressorBerserk,
          rng: input.rng,
        })
      : null;
  // Forced context dampens psych when not trusted; physio stays.
  let victimPsych = trusted
    ? scaled.psychQuality
    : scaled.psychQuality * 0.55;
  let victimPhys = scaled.physioQuality * (trusted ? 1 : 0.92);
  let painPhysPerSec = trusted
    ? scaled.painPhysPerSec * 0.35
    : scaled.painPhysPerSec;
  if (dryTax?.dry) {
    victimPsych *= dryTax.arousalMult;
    victimPhys *= dryTax.arousalMult;
    // Flat discomfort tax amortized over the segment as per-second pain.
    painPhysPerSec += dryTax.discomfortPhys / Math.max(1, dt);
  }
  // Dry cleavage softens mammary intercourse quality for both sides.
  if (
    input.intent.family === 'touch' &&
    input.intent.actionId === 'mammaryIntercourse'
  ) {
    const cleaveMult = cleavageFilmQualityMult(input.victimUnit);
    victimPsych *= cleaveMult;
    victimPhys *= Math.max(cleaveMult, 0.7);
  }
  let icSqueezeMult = 1;
  let icSqueeze01 = 0;
  if (
    input.intent.family === 'touch' &&
    input.intent.actionId === 'intercrural'
  ) {
    const thighMult = thighGapFilmQualityMult(input.victimUnit);
    victimPsych *= thighMult;
    victimPhys *= Math.max(thighMult, 0.72);
    // Clamped thighs: more squeeze → more ♀ labial pressure + ♂ friction.
    icSqueeze01 = intercruralThighSqueeze01(input.bodyPresentation);
    icSqueezeMult =
      1 +
      icSqueeze01 *
        COMBAT_TUNING.combatLewd.bodyPresentation.intercruralClampSqueezeBoost;
    victimPsych = Math.min(1, victimPsych * icSqueezeMult);
    victimPhys = Math.min(1, victimPhys * icSqueezeMult);
  }
  const beatQuality01 = Math.max(
    0,
    Math.min(1, (victimPsych + victimPhys) / 2)
  );
  const genital = combatLewdGenitalFlags(input.intent);

  const vHormones = hormonesForUnit(input.victimUnit);
  const aHormones = hormonesForUnit(input.aggressorUnit);
  const vLust = input.victimUnit.lewdStats?.dynamic?.lust ?? 0;
  const aLust = input.aggressorUnit.lewdStats?.dynamic?.lust ?? 0;

  const victimNext = updateEncounterArousal(input.victimArousal, {
    psychQuality: victimPsych,
    physioQuality: victimPhys,
    erogenous:
      Math.min(
        1,
        scaled.erogenous *
          (dryTax?.dry ? dryTax.arousalMult : 1) *
          (icSqueezeMult > 1 ? icSqueezeMult : 1)
      ),
    deltaT: dt,
    sex: input.victimUnit.sex === 'F' ? 'F' : 'M',
    overstep: (scaled.overstep && !trusted) || !!dryTax?.dry,
    overstepSeverity: trusted
      ? 0
      : Math.max(scaled.overstepSeverity, dryTax?.dry ? 0.55 : 0),
    violation,
    painPhysPerSec,
    painPsychShare: trusted ? 0.15 : dryTax?.dry ? 0.85 : 0.75,
    overstepPsychBoost: trusted ? 0.5 : 1.15,
    estrogen: vHormones?.estrogen,
    testosterone: vHormones?.testosterone,
    bond: input.bond,
    lust: vLust,
    dispositionUnit: input.victimUnit,
  });

  // Aggressor as giver — slightly lower erogenous, proactive male boost path.
  let aggrPsych = Math.min(1, scaled.psychQuality * 0.85);
  let aggrPhys = Math.min(1, scaled.physioQuality * 0.9);
  let aggrErogenous = Math.min(1, scaled.erogenous * 0.72);
  let aggrPainPhysPerSec = 0;
  if (icSqueezeMult > 1) {
    aggrPsych = Math.min(1, aggrPsych * icSqueezeMult);
    aggrPhys = Math.min(1, aggrPhys * icSqueezeMult);
    aggrErogenous = Math.min(1, aggrErogenous * icSqueezeMult);
  }
  if (penetratorFriction?.uncomfortable) {
    aggrPsych *= penetratorFriction.arousalMult;
    aggrPhys *= penetratorFriction.arousalMult;
    aggrErogenous *= penetratorFriction.arousalMult;
    aggrPainPhysPerSec +=
      penetratorFriction.discomfortPhys / Math.max(1, dt);
  }
  const aggrNext = updateEncounterArousal(input.aggressorArousal, {
    psychQuality: aggrPsych,
    physioQuality: aggrPhys,
    erogenous: aggrErogenous,
    deltaT: dt,
    sex: input.aggressorUnit.sex === 'F' ? 'F' : 'M',
    overstep: !!penetratorFriction?.uncomfortable,
    overstepSeverity: penetratorFriction?.uncomfortable ? 0.4 : 0,
    violation: false,
    proactiveGiving: true,
    painPhysPerSec: aggrPainPhysPerSec,
    painPsychShare: penetratorFriction?.uncomfortable ? 0.35 : 0.15,
    estrogen: aHormones?.estrogen,
    testosterone: aHormones?.testosterone,
    lust: aLust,
    dispositionUnit: input.aggressorUnit,
  });

  let victimUnit = input.victimUnit;
  let aggressorUnit = input.aggressorUnit;
  const wetNotes: string[] = [];

  const vSec = applyFemaleSecretionCloth({
    unit: victimUnit,
    encounterArousal: victimNext.arousal,
    holdSeconds: dt,
    genitalPlay: genital.victimGenital,
    beatQuality01,
    posture,
    climaxCount: victimNext.climaxCount,
  });
  victimUnit = vSec.unit;
  if (vSec.note) wetNotes.push(`victim ${vSec.note}`);

  const aSec = applyFemaleSecretionCloth({
    unit: aggressorUnit,
    encounterArousal: aggrNext.arousal,
    holdSeconds: dt,
    genitalPlay: genital.aggressorGenital,
    beatQuality01: beatQuality01 * 0.9,
    posture,
    climaxCount: aggrNext.climaxCount,
  });
  aggressorUnit = aSec.unit;
  if (aSec.note) wetNotes.push(`aggr ${aSec.note}`);

  const vPre = applyMalePrecum({
    unit: victimUnit,
    erection01: victimNext.erection01 ?? 0,
    encounterArousal: victimNext.arousal,
    genitalContact: genital.victimGenital,
    holdSeconds: dt,
    beatQuality01,
    posture,
  });
  victimUnit = vPre.unit;
  if (vPre.note) wetNotes.push(`victim ${vPre.note}`);

  const aPre = applyMalePrecum({
    unit: aggressorUnit,
    erection01: aggrNext.erection01 ?? 0,
    encounterArousal: aggrNext.arousal,
    genitalContact: genital.aggressorGenital,
    holdSeconds: dt,
    beatQuality01: beatQuality01 * 0.9,
    posture,
  });
  aggressorUnit = aPre.unit;
  if (aPre.note) wetNotes.push(`aggr ${aPre.note}`);

  // Accrue genital/anal focus for hybrid wet/squirt gates.
  const focusPart = combatFocusTargetPart(input.intent);
  const victimFocusParts = genital.victimGenital ? [focusPart] : [];
  const aggrFocusParts = genital.aggressorGenital ? [focusPart] : [];
  let victimFocusSeconds = accrueAttentiveFocusSeconds(
    input.victimArousal.attentiveFocusSeconds,
    dt,
    victimFocusParts
  );
  let aggressorFocusSeconds = accrueAttentiveFocusSeconds(
    input.aggressorArousal.attentiveFocusSeconds,
    dt,
    aggrFocusParts
  );
  let victimSquirtPeakSpent = !!input.victimArousal.squirtPeakSpent;
  let aggressorSquirtPeakSpent = !!input.aggressorArousal.squirtPeakSpent;

  // Spontaneous tip → same fluid dump as Finish / Bring-over / Self-finish.
  let victimFluidDeposits = input.victimArousal.fluidDeposits;
  let aggressorFluidDeposits = input.aggressorArousal.fluidDeposits;
  if (victimNext.climaxed) {
    const dump = applyCombatLewdClimaxFluidDump({
      climber: victimUnit,
      partner: aggressorUnit,
      tip: {
        climaxCount: victimNext.climaxCount,
        edgeAtClimax: victimNext.edgeAtClimax,
        arousalAtClimax: victimNext.arousalAtClimax,
        arousal: victimNext.arousal,
        tipPush: victimNext.tipPush,
        attentiveFocusSeconds: victimFocusSeconds,
        squirtPeakSpent: victimSquirtPeakSpent,
        discomfortPsych: victimNext.discomfortPsych,
        beatQuality01,
        focusTargetPart: focusPart,
      },
      role: 'recipient',
      posture,
      intent: input.intent,
      climberPenisExposed:
        victimUnit.sex === 'M' ? !maleCrotchLikelyCovered(victimUnit) : false,
      fluidDeposits: victimFluidDeposits,
    });
    victimUnit = dump.climber;
    aggressorUnit = dump.partner;
    victimFluidDeposits = dump.fluidDeposits;
    victimSquirtPeakSpent = dump.squirtPeakSpent;
    wetNotes.push(...dump.log);
  }
  if (aggrNext.climaxed) {
    const dump = applyCombatLewdClimaxFluidDump({
      climber: aggressorUnit,
      partner: victimUnit,
      tip: {
        climaxCount: aggrNext.climaxCount,
        edgeAtClimax: aggrNext.edgeAtClimax,
        arousalAtClimax: aggrNext.arousalAtClimax,
        arousal: aggrNext.arousal,
        tipPush: aggrNext.tipPush,
        attentiveFocusSeconds: aggressorFocusSeconds,
        squirtPeakSpent: aggressorSquirtPeakSpent,
        discomfortPsych: aggrNext.discomfortPsych,
        beatQuality01: beatQuality01 * 0.9,
        focusTargetPart: focusPart,
      },
      role: 'proactive',
      posture,
      intent: input.intent,
      climberPenisExposed:
        aggressorUnit.sex === 'M'
          ? !!input.aggressorGenitalExposed ||
            !maleCrotchLikelyCovered(aggressorUnit)
          : false,
      fluidDeposits: aggressorFluidDeposits,
    });
    aggressorUnit = dump.climber;
    victimUnit = dump.partner;
    aggressorFluidDeposits = dump.fluidDeposits;
    aggressorSquirtPeakSpent = dump.squirtPeakSpent;
    wetNotes.push(...dump.log);
  }

  // Kind-weighted friction spend after secretion (vagina can partially refill).
  const frictionLoads = new Map<OrificeId, number>();
  if (input.intent.family === 'penetrate') {
    const orifice = penetrateTargetOrifice(input.intent.mode);
    if (orifice) {
      const digital =
        input.intent.mode === 'digitalVaginal' ||
        input.intent.mode === 'digitalAnal';
      frictionLoads.set(
        orifice,
        frictionLoad01({
          intensity: input.intent.intensity,
          tier: digital ? 'probe' : 'insert',
          mult: LEWD_TUNING.frictionSpend.combatPenetrateMult,
        })
      );
    }
  } else if (
    input.intent.family === 'touch' &&
    input.intent.actionId === 'mammaryIntercourse'
  ) {
    frictionLoads.set(
      'cleavage',
      frictionLoad01({
        intensity: input.intent.intensity,
        tier: 'mammary',
        mult: LEWD_TUNING.frictionSpend.combatMammaryMult,
      })
    );
  } else if (
    input.intent.family === 'touch' &&
    input.intent.actionId === 'intercrural'
  ) {
    const icLoad = frictionLoad01({
      intensity: input.intent.intensity,
      tier: 'intercrural',
      mult:
        LEWD_TUNING.frictionSpend.combatIntercruralMult *
        Math.max(1, icSqueezeMult),
    });
    const wick = transferIntercruralLubeToThighGap({
      thighOwner: victimUnit,
      seconds: dt,
      frictionLoad01: icLoad,
      underwearItem: input.victimUnderwearItem,
    });
    victimUnit = wick.unit;
    if (wick.note) wetNotes.push(wick.note);
    frictionLoads.set('thighGap', icLoad);
  }
  const friction = applyFrictionSpendToUnit(victimUnit, frictionLoads, dt);
  victimUnit = friction.unit;

  const tag =
    input.intent.family === 'touch'
      ? input.intent.actionId
      : input.intent.mode;
  const log = [
    `${input.intent.family === 'touch' ? 'Touch' : 'Penetrate'} ${tag} · I${input.intent.intensity} · ${dt.toFixed(1)}s → ` +
      `victim A${victimNext.arousal.toFixed(0)}/E${victimNext.edge.toFixed(0)}` +
      (victimNext.discomfort > 0.5
        ? `/D${victimNext.discomfort.toFixed(0)}`
        : '') +
      ` · aggr A${aggrNext.arousal.toFixed(0)}` +
      (victimNext.climaxed ? ' · victim climax' : '') +
      (aggrNext.climaxed ? ' · aggressor climax' : ''),
  ];
  if (icSqueeze01 >= 0.35) {
    log.push(
      `[thighs] IC clamp squeeze ×${icSqueezeMult.toFixed(2)} (thighs ${(
        (1 - icSqueeze01) *
        100
      ).toFixed(0)}% open)`
    );
  }
  if (wetNotes.length) {
    log.push(`[wet] ${wetNotes.join(' · ')}`);
  }
  if (friction.note) {
    log.push(`[lube] ${friction.note}`);
  }
  if (dryTax?.dry) {
    log.push(
      `[lube] dry ${dryTax.orifice} (comfort ${(dryTax.comfort01 * 100).toFixed(0)}%) — discomfort tax`
    );
  }
  if (penetratorFriction?.uncomfortable && penetratorFriction.orifice) {
    log.push(
      `[lube] dry friction on ${penetratorFriction.orifice} (comfort ${(penetratorFriction.comfort01 * 100).toFixed(0)}%) — penetrator discomfort; prefers prep`
    );
  } else if (
    penetratorFriction?.dry &&
    penetratorFriction.orifice &&
    !penetratorFriction.uncomfortable
  ) {
    log.push(
      `[lube] dry ${penetratorFriction.orifice} — penetrator tolerates (cruel/berserk)`
    );
  }

  return {
    victimArousal: {
      ...mergeEncounterResult(input.victimArousal, victimNext),
      fluidDeposits: victimFluidDeposits,
      attentiveFocusSeconds: victimFocusSeconds,
      squirtPeakSpent: victimSquirtPeakSpent,
    },
    aggressorArousal: {
      ...mergeEncounterResult(input.aggressorArousal, aggrNext),
      fluidDeposits: aggressorFluidDeposits,
      attentiveFocusSeconds: aggressorFocusSeconds,
      squirtPeakSpent: aggressorSquirtPeakSpent,
    },
    victimUnit,
    aggressorUnit,
    victimClimaxed: victimNext.climaxed,
    aggressorClimaxed: aggrNext.climaxed,
    log,
    penetratorFriction,
  };
}

/** Map combat intent → hybrid attentive focus locus. */
function combatFocusTargetPart(
  intent: Extract<CombatLewdPendingIntent, { family: 'touch' | 'penetrate' }>
): string {
  if (intent.family === 'penetrate') {
    switch (intent.mode) {
      case 'anal':
      case 'digitalAnal':
        return 'anus';
      case 'oralTake':
        return 'lips';
      case 'vaginal':
      case 'digitalVaginal':
      case 'sheathe':
      default:
        return 'vagina';
    }
  }
  switch (intent.actionId) {
    case 'forcedHandjob':
      return 'penisShaft';
    case 'mammaryIntercourse':
      return 'breasts';
    case 'intercrural':
      return 'thighInner';
    default:
      return 'clitoris';
  }
}

/** Approx full-act victim arousal delta for smoke comparisons (single call). */
export function previewCombatLewdVictimArousalDelta(input: {
  intent: Extract<CombatLewdPendingIntent, { family: 'touch' | 'penetrate' }>;
  durationSeconds: number;
  victimUnit: DetailedUnit;
  aggressorUnit: DetailedUnit;
  victimArousal: EncounterArousalState;
  aggressorArousal: EncounterArousalState;
  bond?: BondSnapshot;
  trustedAccommodate?: boolean;
}): number {
  const r = applyCombatLewdEncounterBeat({
    intent: input.intent,
    segmentSeconds: input.durationSeconds,
    victimUnit: input.victimUnit,
    aggressorUnit: input.aggressorUnit,
    victimArousal: input.victimArousal,
    aggressorArousal: input.aggressorArousal,
    bond: input.bond,
    trustedAccommodate: input.trustedAccommodate,
  });
  void r.victimUnit;
  return roundToThousandths(
    r.victimArousal.arousal - input.victimArousal.arousal
  );
}

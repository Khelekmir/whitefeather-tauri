/**
 * Shared combat-lewd climax → fluid / cloth soil / orifice deposit.
 * Used by spontaneous encounter-beat tips and intentional Finish / Bring-over /
 * Self-finish so sex continuity matches Lewd Lab discharge paths.
 */
import type { CombatLewdPendingIntent } from '../../data/combat/combatLewdActions';
import type {
  Sex,
  SpermEntrySite,
  Unit as DetailedUnit,
} from '../../types/characters';
import { depositLubricantOnOrifice } from '../lewd/actLubricantDeposit';
import { applySemenDischargesToReproduction } from '../lewd/conception';
import { bodilyStateFromHormones } from '../lewd/cycleBodilyState';
import type { EncounterPosture } from '../lewd/encounterArousal';
import {
  dischargesIncludeSquirt,
  dischargesOnClimax,
  femaleClimaxVolumeInputFromUnit,
  primaryFemaleSurgeBand,
  type FluidDischargeEvent,
} from '../lewd/fluidDischarge';
import {
  appendEncounterFluidDeposits,
  depositsFromDischarges,
} from '../lewd/fluidSample';
import {
  applyDirectGarmentRegionSoil,
  applyDischargesToRecipientSoil,
  applyMaleOwnCrotchFluid,
} from '../lewd/fluidSoil';
import { LEWD_TUNING } from '../lewd/lewdTuning';
import {
  buildHybridGateInput,
  resolveHybridClimaxStreams,
  type OrgasmIntensityResult,
} from '../lewd/orgasmIntensity';
import { blendOrificeSlick } from '../lewd/orificeSlick';
import { hormonesForUnit } from '../lewd/ovulationCycle';
import { swallowSemen } from '../lewd/semenConsumed';
import type { EncounterFluidDeposit } from '../../types/fluids';

export type CombatLewdClimaxRole = 'recipient' | 'proactive';

/** True when crotch cloth still likely catches a ♂ climax dump. */
export function maleCrotchLikelyCovered(unit: DetailedUnit): boolean {
  return !!(unit.equipment?.underwear || unit.equipment?.leg);
}

/** Tip snapshot from updateEncounterArousal when climaxed. */
export interface CombatLewdClimaxTipSnapshot {
  climaxCount: number;
  edgeAtClimax: number;
  arousalAtClimax: number;
  /** Post-settle arousal (for soil context). */
  arousal: number;
  /** Instantaneous edge push at tip (hybrid A floor). */
  tipPush?: number;
  /** Accumulated genital/anal focus seconds this encounter. */
  attentiveFocusSeconds?: number;
  /** Squirt already spent this encounter (Set C). */
  squirtPeakSpent?: boolean;
  discomfortPsych?: number;
  intensityMatch01?: number;
  beatQuality01?: number;
  preferenceDebt01?: number;
  /** Target / locus hint for attentiveBeat (e.g. vagina, anus, clitoris). */
  focusTargetPart?: string;
}

/**
 * Infer deep / oral deposit site for ♂ proactive climax from the stim beat.
 * Touch / digital / oralGive → no partner orifice deposit.
 */
export function inferCombatLewdClimaxDeposit(intent: {
  family: 'touch' | 'penetrate';
  mode?: string;
  actionId?: string;
}): {
  spermSite?: SpermEntrySite;
  orifice?: 'vagina' | 'anus' | 'mouth';
  externalSoil?: 'breasts' | 'body' | 'face';
} {
  if (intent.family === 'penetrate') {
    switch (intent.mode) {
      case 'vaginal':
        return { spermSite: 'vaginaDeep', orifice: 'vagina' };
      case 'anal':
        return { spermSite: 'anus', orifice: 'anus' };
      case 'oralTake':
        return { orifice: 'mouth' };
      case 'sheathe':
        // ♀ aggressor sheathing ♂ — male climber is usually the victim (recipient).
        return {};
      default:
        return {};
    }
  }
  switch (intent.actionId) {
    case 'mammaryIntercourse':
      return { externalSoil: 'breasts' };
    case 'intercrural':
      return { externalSoil: 'body' };
    case 'forcedHandjob':
      return { externalSoil: 'body' };
    default:
      return {};
  }
}

function femaleClimaxContext(unit: DetailedUnit, tip: CombatLewdClimaxTipSnapshot) {
  const hormones = hormonesForUnit(unit);
  const cycleLen = unit.lewdStats.static.ovulationCycleLength || 28;
  const bodily = hormones
    ? bodilyStateFromHormones(hormones, cycleLen)
    : null;
  const vaginaWet = blendOrificeSlick(
    unit.lewdStats.dynamic.orificeSlick?.vagina
  ).wet01;
  return femaleClimaxVolumeInputFromUnit(
    unit,
    {
      edgeAtClimax: tip.edgeAtClimax,
      arousalAtClimax: tip.arousalAtClimax,
      climaxCountAfter: tip.climaxCount,
    },
    {
      lubricationRate01: bodily?.lubricationRate01 ?? 0.7,
      orificeWet01: vaginaWet,
    }
  );
}

function maleOwnClothShare(penisExposed: boolean): number {
  const CC = LEWD_TUNING.encounter.maleErection.clothedClimax;
  return penisExposed ? CC.exposedLeakShare : CC.dumpVolumeShare;
}

/**
 * Apply one unit's climax fluids. Mutates climber and (when depositing) partner.
 * Does not change arousal meters — caller already settled tip via updateEncounterArousal
 * or forceEncounterClimax.
 */
export function applyCombatLewdClimaxFluidDump(input: {
  climber: DetailedUnit;
  partner: DetailedUnit;
  tip: CombatLewdClimaxTipSnapshot;
  role: CombatLewdClimaxRole;
  posture: EncounterPosture;
  /** Stim beat for ♂ proactive deposit inference. */
  intent?: Extract<CombatLewdPendingIntent, { family: 'touch' | 'penetrate' }>;
  /**
   * ♂ climber: penis free / crotch aside → exposed leak share;
   * still under cloth → underwear dump share.
   */
  climberPenisExposed?: boolean;
  /** Existing ephemeral deposits on the climber's encounter arousal. */
  fluidDeposits?: EncounterFluidDeposit[];
}): {
  climber: DetailedUnit;
  partner: DetailedUnit;
  discharges: FluidDischargeEvent[];
  fluidDeposits: EncounterFluidDeposit[];
  log: string[];
  /** Updated after ♀ squirt emit (caller should write back to encounter). */
  squirtPeakSpent: boolean;
  orgasmIntensity?: OrgasmIntensityResult;
} {
  const log: string[] = [];
  const sex: Sex = input.climber.sex === 'F' ? 'F' : 'M';
  const posture = input.posture;
  const deposit =
    input.role === 'proactive' && input.intent
      ? inferCombatLewdClimaxDeposit(input.intent)
      : {};

  let orgasmIntensity: OrgasmIntensityResult | undefined;
  let squirtPeakSpent = !!input.tip.squirtPeakSpent;
  let discharges: FluidDischargeEvent[];

  if (sex === 'F') {
    const focusPart =
      input.tip.focusTargetPart ??
      deposit.orifice ??
      (deposit.spermSite?.includes('anus') ? 'anus' : 'vagina');
    const tipPush =
      input.tip.tipPush ??
      Math.max(
        LEWD_TUNING.encounter.orgasmIntensity.hybrid.tipPushWetMin,
        LEWD_TUNING.encounter.climaxTip.tipReqFloor
      );
    const focusSeconds =
      input.tip.attentiveFocusSeconds ??
      LEWD_TUNING.encounter.orgasmIntensity.hybrid.focusSecondsWetMin;
    const gate = buildHybridGateInput({
      tipPush,
      edgeAtClimax: input.tip.edgeAtClimax,
      arousalAtClimax: input.tip.arousalAtClimax,
      climaxCountAfter: input.tip.climaxCount,
      attentiveFocusSeconds: focusSeconds,
      squirtPeakSpent,
      discomfortPsych: input.tip.discomfortPsych ?? 12,
      channels: [
        {
          targetPart: focusPart,
          intensityMatch: input.tip.intensityMatch01 ?? 0.7,
          preferenceDebt01: input.tip.preferenceDebt01 ?? 0.15,
          psychQuality: input.tip.beatQuality01 ?? 0.65,
          physioQuality: input.tip.beatQuality01 ?? 0.65,
        },
      ],
      beatQuality01: input.tip.beatQuality01 ?? 0.65,
    });
    const gateResult = resolveHybridClimaxStreams(gate);
    orgasmIntensity = gateResult.intensity;
    discharges = dischargesOnClimax({
      unitId: input.climber.id,
      sex,
      climaxCountAfter: input.tip.climaxCount,
      role: input.role,
      site: deposit.spermSite,
      gateResult,
      female: femaleClimaxContext(input.climber, input.tip),
    });
    if (dischargesIncludeSquirt(discharges)) squirtPeakSpent = true;
  } else {
    discharges = dischargesOnClimax({
      unitId: input.climber.id,
      sex,
      climaxCountAfter: input.tip.climaxCount,
      role: input.role,
      site: deposit.spermSite,
    });
  }

  let climber = input.climber;
  let partner = input.partner;
  const discharge = discharges[0]!;

  if (sex === 'F') {
    // Own orifice + crotch soil (Bring-over / Self-finish path).
    climber = applyDischargesToRecipientSoil(climber, discharges, true, {
      encounterArousal: input.tip.arousal,
      posture,
      partner,
    }).unit;
    const surge = primaryFemaleSurgeBand(discharges);
    const notes = discharges.map((d) => d.note).join(' · ');
    const intensityBit = orgasmIntensity
      ? ` · intensity ${orgasmIntensity.label}`
      : '';
    log.push(
      `[climax-fluid] ${input.role} ♀ ${surge ?? 'dry/wet'}${intensityBit} · ${notes}`
    );
  } else {
    // ♂ own-cloth dump / leak always (continuity with Lewd Lab clothed climax).
    const penisExposed = !!input.climberPenisExposed;
    const share = maleOwnClothShare(penisExposed);
    climber = applyMaleOwnCrotchFluid(
      climber,
      'semen',
      discharge.volume * share,
      { posture }
    );
    if (!penisExposed) {
      discharge.note = `${discharge.note} · into own clothes`;
    } else {
      discharge.note = `${discharge.note} · exposed leak`;
    }

    // Proactive ♂: partner deposit from penetrate / external touch loci.
    if (input.role === 'proactive') {
      if (deposit.orifice === 'vagina' && partner.sex === 'F') {
        partner = depositLubricantOnOrifice(
          partner,
          'vagina',
          'semen',
          discharge.volume * 0.75
        ).unit;
        const soil = applyDischargesToRecipientSoil(
          partner,
          [discharge],
          true,
          {
            encounterArousal: input.tip.arousal,
            posture,
            partner: climber,
          }
        );
        partner = soil.unit;
        partner = applySemenDischargesToReproduction(partner, [discharge], [
          'vaginaDeep',
        ]);
        log.push(
          `[climax-fluid] proactive ♂ semen @ vaginaDeep · ${discharge.note}`
        );
      } else if (deposit.orifice === 'anus') {
        partner = depositLubricantOnOrifice(
          partner,
          'anus',
          'semen',
          discharge.volume * 0.75
        ).unit;
        if (partner.sex === 'F') {
          const soil = applyDischargesToRecipientSoil(
            partner,
            [discharge],
            true,
            {
              encounterArousal: input.tip.arousal,
              posture,
              partner: climber,
            }
          );
          partner = soil.unit;
          partner = applySemenDischargesToReproduction(partner, [discharge], [
            'anus',
          ]);
        }
        log.push(`[climax-fluid] proactive ♂ semen @ anus · ${discharge.note}`);
      } else if (deposit.orifice === 'mouth') {
        partner = depositLubricantOnOrifice(
          partner,
          'mouth',
          'semen',
          discharge.volume * 0.7
        ).unit;
        partner = applyDirectGarmentRegionSoil(
          partner,
          'semen',
          discharge.volume * 0.35,
          'hem',
          'shirt'
        );
        // Phase F: oral deposit → consumed counters (by-fromId for later absorb).
        partner = swallowSemen(partner, discharge.volume, climber.id).unit;
        log.push(`[climax-fluid] proactive ♂ semen @ mouth · ${discharge.note}`);
      } else if (deposit.externalSoil === 'breasts') {
        partner = applyDirectGarmentRegionSoil(
          partner,
          'semen',
          discharge.volume * 0.65,
          'hem',
          'shirt'
        );
        log.push(
          `[climax-fluid] proactive ♂ semen on breasts/chest · ${discharge.note}`
        );
      } else if (deposit.externalSoil === 'body') {
        partner = applyDirectGarmentRegionSoil(
          partner,
          'semen',
          discharge.volume * 0.55,
          'seat',
          'leg'
        );
        if (partner.sex === 'F') {
          const soil = applyDischargesToRecipientSoil(
            partner,
            [discharge],
            true,
            {
              encounterArousal: input.tip.arousal,
              posture,
              partner: climber,
            }
          );
          partner = soil.unit;
        }
        log.push(
          `[climax-fluid] proactive ♂ external body soil · ${discharge.note}`
        );
      } else {
        log.push(`[climax-fluid] proactive ♂ ${discharge.note}`);
      }
    } else {
      // Recipient ♂ — Bring-over parity (own crotch already applied above).
      log.push(`[climax-fluid] recipient ♂ ${discharge.note}`);
    }
  }

  const newDeposits = depositsFromDischarges({
    discharges,
    unitsById: {
      [climber.id]: climber,
      [partner.id]: partner,
    },
    targetParts: deposit.orifice
      ? [deposit.orifice]
      : deposit.externalSoil
        ? [deposit.externalSoil]
        : undefined,
  });
  const fluidDeposits = appendEncounterFluidDeposits(
    input.fluidDeposits,
    newDeposits
  );

  return {
    climber,
    partner,
    discharges,
    fluidDeposits,
    log,
    squirtPeakSpent,
    orgasmIntensity,
  };
}

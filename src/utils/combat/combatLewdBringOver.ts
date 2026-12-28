/**
 * Combat-lewd bring-over — force the victim climax when near tip.
 * Resist success denies the climax entirely (no spill redirect).
 */
import type { Sex, Unit as DetailedUnit } from '../../types/characters';
import type { CombatLewdPendingIntent } from '../../data/combat/combatLewdActions';
import {
  forceEncounterClimax,
  type EncounterArousalState,
  type EncounterPosture,
} from '../lewd/encounterArousal';
import { dischargeOnClimax } from '../lewd/fluidDischarge';
import {
  applyDischargesToRecipientSoil,
  applyMaleOwnCrotchFluid,
} from '../lewd/fluidSoil';
import { hormonesForUnit } from '../lewd/ovulationCycle';
import { bodilyStateFromHormones } from '../lewd/cycleBodilyState';
import { blendOrificeSlick } from '../lewd/orificeSlick';
import { COMBAT_TUNING } from './combatTuning';

/** Near-tip gate for offering bring-over (any aggressor sex). */
export function aggressorCanOfferBringOver(input: {
  victimSex: Sex;
  victimArousal: EncounterArousalState;
}): boolean {
  const t = COMBAT_TUNING.combatLewd;
  const a = input.victimArousal;
  if (input.victimSex === 'M' && (a.refractorySecondsRemaining ?? 0) > 0.001) {
    return false;
  }
  if (a.edge < t.bringOverEdgeFloor) return false;
  if (a.arousal < t.bringOverArousalFloor) return false;
  if (
    input.victimSex === 'M' &&
    (a.erection01 ?? 0) < t.bringOverErectionFloor
  ) {
    return false;
  }
  return true;
}

export function buildBringOverIntent(): Extract<
  CombatLewdPendingIntent,
  { family: 'bringOver' }
> {
  return {
    family: 'bringOver',
    label: 'Bring over',
    costSeconds: COMBAT_TUNING.combatLewd.bringOverActCostSeconds,
  };
}

export interface ResolveCombatLewdBringOverResult {
  aggressorArousal: EncounterArousalState;
  victimArousal: EncounterArousalState;
  aggressorUnit: DetailedUnit;
  victimUnit: DetailedUnit;
  climaxed: boolean;
  log: string[];
}

/**
 * Resolve bring-over: force victim climax + fluid/soil.
 * Call only after resist failed or was skipped.
 */
export function resolveCombatLewdBringOver(input: {
  victimUnit: DetailedUnit;
  aggressorUnit: DetailedUnit;
  victimArousal: EncounterArousalState;
  aggressorArousal: EncounterArousalState;
  posture?: EncounterPosture;
}): ResolveCombatLewdBringOverResult {
  const log: string[] = [];
  const victimSex: Sex = input.victimUnit.sex === 'F' ? 'F' : 'M';
  const posture =
    input.posture ??
    input.victimArousal.posture ??
    input.aggressorArousal.posture ??
    'standing';

  const forced = forceEncounterClimax(input.victimArousal, victimSex);
  if (!forced.climaxed) {
    return {
      aggressorArousal: input.aggressorArousal,
      victimArousal: input.victimArousal,
      aggressorUnit: input.aggressorUnit,
      victimUnit: input.victimUnit,
      climaxed: false,
      log: [
        victimSex === 'M'
          ? 'Bring-over failed — victim refractory.'
          : 'Bring-over failed — victim could not tip.',
      ],
    };
  }

  const {
    climaxed: _c,
    edgeAtClimax,
    arousalAtClimax,
    ...victimArousal
  } = forced;

  let victimUnit = input.victimUnit;
  const hormones = hormonesForUnit(victimUnit);
  const cycleLen = victimUnit.lewdStats.static.ovulationCycleLength || 28;
  const bodily = hormones
    ? bodilyStateFromHormones(hormones, cycleLen)
    : null;
  const vaginaWet =
    victimSex === 'F'
      ? blendOrificeSlick(victimUnit.lewdStats.dynamic.orificeSlick?.vagina)
          .wet01
      : 0;

  const discharge = dischargeOnClimax({
    unitId: victimUnit.id,
    sex: victimSex,
    climaxCountAfter: victimArousal.climaxCount,
    role: 'recipient',
    female:
      victimSex === 'F'
        ? {
            edgeAtClimax,
            arousalAtClimax,
            climaxCountAfter: victimArousal.climaxCount,
            lubricationRate01: bodily?.lubricationRate01 ?? 0.7,
            orificeWet01: vaginaWet,
            characterVolumeMult:
              victimUnit.lewdStats.static.climaxTipMods?.volumeMult,
          }
        : undefined,
  });

  if (victimSex === 'F') {
    victimUnit = applyDischargesToRecipientSoil(
      victimUnit,
      [discharge],
      true,
      {
        encounterArousal: victimArousal.arousal,
        posture,
        partner: input.aggressorUnit,
      }
    ).unit;
  } else {
    const CC = 0.65;
    victimUnit = applyMaleOwnCrotchFluid(
      victimUnit,
      'semen',
      discharge.volume * CC,
      { posture }
    );
  }

  // Light aggressor psych beat — forcing someone over.
  const aggressorArousal: EncounterArousalState = {
    ...input.aggressorArousal,
    arousal: Math.min(100, input.aggressorArousal.arousal + 3),
    edge: Math.min(100, (input.aggressorArousal.edge ?? 0) + 1.5),
  };

  log.push(
    `Bring over · victim climax` +
      (victimSex === 'F'
        ? ` · ${discharge.surgeBand ?? 'surge'} fluid`
        : ` · semen leak`)
  );
  log.push(discharge.note);

  return {
    aggressorArousal,
    victimArousal: {
      ...victimArousal,
      discomfort: Math.max(
        victimArousal.discomfortPhys ?? 0,
        victimArousal.discomfortPsych ?? 0
      ),
    },
    aggressorUnit: input.aggressorUnit,
    victimUnit,
    climaxed: true,
    log,
  };
}

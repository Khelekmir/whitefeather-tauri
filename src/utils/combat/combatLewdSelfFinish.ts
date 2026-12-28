/**
 * Combat-lewd ♀ aggressor self-finish — ride out her own climax.
 * No deposit-site menu; wetness pulse on the aggressor. Not resistable.
 */
import type { Sex, Unit as DetailedUnit } from '../../types/characters';
import type { CombatLewdPendingIntent } from '../../data/combat/combatLewdActions';
import {
  forceEncounterClimax,
  type EncounterArousalState,
  type EncounterPosture,
} from '../lewd/encounterArousal';
import { dischargeOnClimax } from '../lewd/fluidDischarge';
import { applyDischargesToRecipientSoil } from '../lewd/fluidSoil';
import { hormonesForUnit } from '../lewd/ovulationCycle';
import { bodilyStateFromHormones } from '../lewd/cycleBodilyState';
import { blendOrificeSlick } from '../lewd/orificeSlick';
import { COMBAT_TUNING } from './combatTuning';

/** Near-tip gate for ♀ aggressor self-finish. */
export function aggressorCanOfferSelfFinish(input: {
  aggressorSex: Sex;
  arousal: EncounterArousalState;
}): boolean {
  if (input.aggressorSex !== 'F') return false;
  const t = COMBAT_TUNING.combatLewd;
  const a = input.arousal;
  if (a.edge < t.selfFinishEdgeFloor) return false;
  if (a.arousal < t.selfFinishArousalFloor) return false;
  return true;
}

export function buildSelfFinishIntent(): Extract<
  CombatLewdPendingIntent,
  { family: 'selfFinish' }
> {
  return {
    family: 'selfFinish',
    label: 'Finish herself',
    costSeconds: COMBAT_TUNING.combatLewd.selfFinishActCostSeconds,
  };
}

export interface ResolveCombatLewdSelfFinishResult {
  aggressorArousal: EncounterArousalState;
  victimArousal: EncounterArousalState;
  aggressorUnit: DetailedUnit;
  victimUnit: DetailedUnit;
  climaxed: boolean;
  log: string[];
}

/** Resolve ♀ aggressor climax + wetness pulse on her own cloth/orifice. */
export function resolveCombatLewdSelfFinish(input: {
  victimUnit: DetailedUnit;
  aggressorUnit: DetailedUnit;
  victimArousal: EncounterArousalState;
  aggressorArousal: EncounterArousalState;
  posture?: EncounterPosture;
}): ResolveCombatLewdSelfFinishResult {
  const log: string[] = [];
  const aggressorSex: Sex =
    input.aggressorUnit.sex === 'F' ? 'F' : 'M';
  if (aggressorSex !== 'F') {
    return {
      aggressorArousal: input.aggressorArousal,
      victimArousal: input.victimArousal,
      aggressorUnit: input.aggressorUnit,
      victimUnit: input.victimUnit,
      climaxed: false,
      log: ['Self-finish is for female aggressors only.'],
    };
  }

  const posture =
    input.posture ??
    input.aggressorArousal.posture ??
    input.victimArousal.posture ??
    'standing';

  const forced = forceEncounterClimax(input.aggressorArousal, 'F');
  if (!forced.climaxed) {
    return {
      aggressorArousal: input.aggressorArousal,
      victimArousal: input.victimArousal,
      aggressorUnit: input.aggressorUnit,
      victimUnit: input.victimUnit,
      climaxed: false,
      log: ['Self-finish failed — aggressor could not tip.'],
    };
  }

  const {
    climaxed: _c,
    edgeAtClimax,
    arousalAtClimax,
    ...aggressorArousal
  } = forced;

  let aggressorUnit = input.aggressorUnit;
  const hormones = hormonesForUnit(aggressorUnit);
  const cycleLen = aggressorUnit.lewdStats.static.ovulationCycleLength || 28;
  const bodily = hormones
    ? bodilyStateFromHormones(hormones, cycleLen)
    : null;
  const vaginaWet = blendOrificeSlick(
    aggressorUnit.lewdStats.dynamic.orificeSlick?.vagina
  ).wet01;

  const discharge = dischargeOnClimax({
    unitId: aggressorUnit.id,
    sex: 'F',
    climaxCountAfter: aggressorArousal.climaxCount,
    role: 'proactive',
    female: {
      edgeAtClimax,
      arousalAtClimax,
      climaxCountAfter: aggressorArousal.climaxCount,
      lubricationRate01: bodily?.lubricationRate01 ?? 0.7,
      orificeWet01: vaginaWet,
      characterVolumeMult:
        aggressorUnit.lewdStats.static.climaxTipMods?.volumeMult,
    },
  });

  // Aggressor soils her own crotch / orifice (recipient soil path on self).
  aggressorUnit = applyDischargesToRecipientSoil(
    aggressorUnit,
    [discharge],
    true,
    {
      encounterArousal: aggressorArousal.arousal,
      posture,
      partner: input.victimUnit,
    }
  ).unit;

  // Light victim psych beat — watching / feeling her tip.
  const victimArousal: EncounterArousalState = {
    ...input.victimArousal,
    arousal: Math.min(100, input.victimArousal.arousal + 2),
    discomfortPsych: Math.min(
      100,
      (input.victimArousal.discomfortPsych ?? 0) + 1
    ),
  };

  log.push(
    `Self-finish · aggressor climax · ${discharge.surgeBand ?? 'surge'} fluid`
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
    aggressorUnit,
    victimUnit: input.victimUnit,
    climaxed: true,
    log,
  };
}

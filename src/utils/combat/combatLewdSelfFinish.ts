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
import { LEWD_TUNING } from '../lewd/lewdTuning';
import { COMBAT_TUNING } from './combatTuning';
import { applyCombatLewdClimaxFluidDump } from './combatLewdClimaxFluids';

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
    ...aggressorArousalBase
  } = forced;

  const dump = applyCombatLewdClimaxFluidDump({
    climber: input.aggressorUnit,
    partner: input.victimUnit,
    tip: {
      climaxCount: aggressorArousalBase.climaxCount,
      edgeAtClimax,
      arousalAtClimax,
      arousal: aggressorArousalBase.arousal,
      tipPush: LEWD_TUNING.encounter.orgasmIntensity.hybrid.tipPushWetMin + 0.4,
      attentiveFocusSeconds: aggressorArousalBase.attentiveFocusSeconds,
      squirtPeakSpent: aggressorArousalBase.squirtPeakSpent,
      discomfortPsych: aggressorArousalBase.discomfortPsych,
      beatQuality01: 0.7,
      focusTargetPart: 'clitoris',
    },
    role: 'proactive',
    posture,
    fluidDeposits: aggressorArousalBase.fluidDeposits,
  });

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
    `Self-finish · aggressor climax · ${dump.discharges[0]?.surgeBand ?? 'surge'} fluid`
  );
  log.push(...dump.log);
  for (const d of dump.discharges) log.push(d.note);

  return {
    aggressorArousal: {
      ...aggressorArousalBase,
      fluidDeposits: dump.fluidDeposits,
      squirtPeakSpent: dump.squirtPeakSpent,
    },
    victimArousal: {
      ...victimArousal,
      discomfort: Math.max(
        victimArousal.discomfortPhys ?? 0,
        victimArousal.discomfortPsych ?? 0
      ),
    },
    aggressorUnit: dump.climber,
    victimUnit: dump.partner,
    climaxed: true,
    log,
  };
}

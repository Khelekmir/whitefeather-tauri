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
import { LEWD_TUNING } from '../lewd/lewdTuning';
import { COMBAT_TUNING } from './combatTuning';
import {
  applyCombatLewdClimaxFluidDump,
  maleCrotchLikelyCovered,
} from './combatLewdClimaxFluids';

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
    ...victimArousalBase
  } = forced;

  const dump = applyCombatLewdClimaxFluidDump({
    climber: input.victimUnit,
    partner: input.aggressorUnit,
    tip: {
      climaxCount: victimArousalBase.climaxCount,
      edgeAtClimax,
      arousalAtClimax,
      arousal: victimArousalBase.arousal,
      tipPush: LEWD_TUNING.encounter.orgasmIntensity.hybrid.tipPushWetMin + 0.4,
      attentiveFocusSeconds: victimArousalBase.attentiveFocusSeconds,
      squirtPeakSpent: victimArousalBase.squirtPeakSpent,
      discomfortPsych: victimArousalBase.discomfortPsych,
      beatQuality01: 0.7,
      focusTargetPart: 'clitoris',
    },
    role: 'recipient',
    posture,
    climberPenisExposed:
      victimSex === 'M' ? !maleCrotchLikelyCovered(input.victimUnit) : false,
    fluidDeposits: victimArousalBase.fluidDeposits,
  });

  // Light aggressor psych beat — forcing someone over.
  const aggressorArousal: EncounterArousalState = {
    ...input.aggressorArousal,
    arousal: Math.min(100, input.aggressorArousal.arousal + 3),
    edge: Math.min(100, (input.aggressorArousal.edge ?? 0) + 1.5),
  };

  log.push(
    `Bring over · victim climax` +
      (victimSex === 'F'
        ? ` · ${dump.discharges[0]?.surgeBand ?? 'surge'} fluid`
        : ` · semen leak`)
  );
  log.push(...dump.log);
  for (const d of dump.discharges) log.push(d.note);

  return {
    aggressorArousal,
    victimArousal: {
      ...victimArousalBase,
      fluidDeposits: dump.fluidDeposits,
      squirtPeakSpent: dump.squirtPeakSpent,
      discomfort: Math.max(
        victimArousalBase.discomfortPhys ?? 0,
        victimArousalBase.discomfortPsych ?? 0
      ),
    },
    aggressorUnit: dump.partner,
    victimUnit: dump.climber,
    climaxed: true,
    log,
  };
}

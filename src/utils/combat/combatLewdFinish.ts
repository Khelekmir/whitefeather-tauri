/**
 * Combat-lewd intentional finish (♂ aggressor climax at a chosen site).
 * Resist on orifice-destined finishes spills externally (no deep insemination).
 */
import {
  finishSiteInfo,
  type CombatLewdFinishSiteId,
  type CombatLewdPendingIntent,
} from '../../data/combat/combatLewdActions';
import type { Sex, SpermEntrySite, Unit as DetailedUnit } from '../../types/characters';
import { depositLubricantOnOrifice } from '../lewd/actLubricantDeposit';
import { applySemenDischargesToReproduction } from '../lewd/conception';
import {
  forceEncounterClimax,
  type EncounterArousalState,
  type EncounterPosture,
} from '../lewd/encounterArousal';
import { dischargeOnClimax } from '../lewd/fluidDischarge';
import {
  applyDirectGarmentRegionSoil,
  applyDischargesToRecipientSoil,
} from '../lewd/fluidSoil';
import { swallowSemen } from '../lewd/semenConsumed';
import { finishSiteToAppetiteId } from '../lewd/sexualAppetites';
import { canCommitPenetrateMode } from './combatLewdClothingLayers';
import { necessaryStripTargets } from './combatLewdLube';
import { COMBAT_TUNING } from './combatTuning';
import type { FighterState } from './resolveBasicAttack';

export { finishSiteToAppetiteId };

/** Near-climax gate for offering finish acts (♂ only). */
export function aggressorCanOfferFinish(input: {
  aggressorSex: Sex;
  arousal: EncounterArousalState;
}): boolean {
  if (input.aggressorSex !== 'M') return false;
  const t = COMBAT_TUNING.combatLewd;
  const a = input.arousal;
  if ((a.refractorySecondsRemaining ?? 0) > 0.001) return false;
  if (a.edge < t.finishEdgeFloor) return false;
  if (a.arousal < t.finishArousalFloor) return false;
  if ((a.erection01 ?? 0) < t.finishErectionFloor) return false;
  return true;
}

/** Access / anatomy gates for a finish site. */
export function finishSiteAllowed(input: {
  site: CombatLewdFinishSiteId;
  aggressorSex: Sex;
  victim: FighterState;
}): boolean {
  if (input.aggressorSex !== 'M') return false;
  const victimSex = input.victim.unit.sex === 'F' ? 'F' : 'M';
  switch (input.site) {
    case 'vaginal':
      return (
        victimSex === 'F' && canCommitPenetrateMode(input.victim, 'vaginal')
      );
    case 'anal':
      return canCommitPenetrateMode(input.victim, 'anal');
    case 'oral':
      return true;
    case 'breasts': {
      if (victimSex !== 'F') return true; // male chest — allow as body-adjacent
      const blocked = necessaryStripTargets(input.victim).some(
        (r) => r.reason === 'breasts'
      );
      return !blocked;
    }
    case 'face':
    case 'body':
      return true;
  }
}

/**
 * Orifice-destined finish after successful resist → external spill site.
 * External finishes (breasts/face/body) are not resistable as a special finish resist.
 */
export function spillSiteAfterResist(
  site: CombatLewdFinishSiteId
): CombatLewdFinishSiteId | null {
  switch (site) {
    case 'vaginal':
      return 'body'; // labia / outer — see deposit mapping
    case 'anal':
      return 'body'; // on the anus externally
    case 'oral':
      return 'face';
    default:
      return null;
  }
}

/** True when resist vs finish is meaningful (orifice-destined only). */
export function finishSiteResistable(site: CombatLewdFinishSiteId): boolean {
  return finishSiteInfo(site).orificeDestined;
}

function deepSpermSite(site: CombatLewdFinishSiteId): SpermEntrySite | undefined {
  switch (site) {
    case 'vaginal':
      return 'vaginaDeep';
    case 'anal':
      return 'anus';
    default:
      return undefined;
  }
}

/** Spill / external mapping for reproduction + soil. */
function spillSpermSite(
  intended: CombatLewdFinishSiteId
): SpermEntrySite | undefined {
  switch (intended) {
    case 'vaginal':
      return 'labia';
    case 'anal':
      return 'perineum';
    default:
      return undefined;
  }
}

export function buildFinishIntent(
  site: CombatLewdFinishSiteId
): Extract<CombatLewdPendingIntent, { family: 'finish' }> {
  const info = finishSiteInfo(site);
  return {
    family: 'finish',
    site,
    label: info.label,
    costSeconds: COMBAT_TUNING.combatLewd.finishActCostSeconds,
  };
}

export interface ResolveCombatLewdFinishResult {
  aggressorArousal: EncounterArousalState;
  victimArousal: EncounterArousalState;
  aggressorUnit: DetailedUnit;
  victimUnit: DetailedUnit;
  climaxed: boolean;
  /** Effective deposit locus after resist spill. */
  effectiveSite: CombatLewdFinishSiteId;
  spilled: boolean;
  log: string[];
}

/**
 * Resolve a finish act: force ♂ climax + deposit.
 * `spilled` = orifice resist succeeded → external redirect (still climaxes).
 */
export function resolveCombatLewdFinish(input: {
  site: CombatLewdFinishSiteId;
  victimUnit: DetailedUnit;
  aggressorUnit: DetailedUnit;
  victimArousal: EncounterArousalState;
  aggressorArousal: EncounterArousalState;
  posture?: EncounterPosture;
  /** Successful orifice resist → spill redirect. */
  spilled?: boolean;
}): ResolveCombatLewdFinishResult {
  const log: string[] = [];
  const intended = input.site;
  const spilled = !!input.spilled && finishSiteResistable(intended);
  const effectiveSite: CombatLewdFinishSiteId = spilled
    ? spillSiteAfterResist(intended) ?? intended
    : intended;

  const forced = forceEncounterClimax(input.aggressorArousal, 'M');
  if (!forced.climaxed) {
    return {
      aggressorArousal: input.aggressorArousal,
      victimArousal: input.victimArousal,
      aggressorUnit: input.aggressorUnit,
      victimUnit: input.victimUnit,
      climaxed: false,
      effectiveSite,
      spilled,
      log: ['Finish failed — aggressor refractory.'],
    };
  }

  const {
    climaxed: _c,
    edgeAtClimax,
    arousalAtClimax,
    ...aggressorArousal
  } = forced;

  let spermSite: SpermEntrySite | undefined;
  if (spilled) {
    spermSite = spillSpermSite(intended);
  } else {
    spermSite = deepSpermSite(intended);
  }

  const discharge = dischargeOnClimax({
    unitId: input.aggressorUnit.id,
    sex: 'M',
    climaxCountAfter: aggressorArousal.climaxCount,
    role: 'proactive',
    site: spermSite,
  });

  let victimUnit = input.victimUnit;
  const posture = input.posture ?? 'standing';

  // Orifice slick for deep deposits; mouth for oral.
  if (!spilled && intended === 'vaginal' && victimUnit.sex === 'F') {
    victimUnit = depositLubricantOnOrifice(
      victimUnit,
      'vagina',
      'semen',
      discharge.volume * 0.75
    ).unit;
  }
  if (!spilled && intended === 'anal') {
    victimUnit = depositLubricantOnOrifice(
      victimUnit,
      'anus',
      'semen',
      discharge.volume * 0.75
    ).unit;
  }
  if (!spilled && intended === 'oral') {
    victimUnit = depositLubricantOnOrifice(
      victimUnit,
      'mouth',
      'semen',
      discharge.volume * 0.7
    ).unit;
    // Phase F: deep oral finish → consumed counters (identity retained by fromId).
    victimUnit = swallowSemen(
      victimUnit,
      discharge.volume,
      input.aggressorUnit.id
    ).unit;
  }

  // Cloth seepage (vaginal + anal deep both soak crotch when dilated/seeping).
  if (
    victimUnit.sex === 'F' &&
    (intended === 'vaginal' ||
      intended === 'anal' ||
      (spilled && (intended === 'vaginal' || intended === 'anal')))
  ) {
    const soil = applyDischargesToRecipientSoil(
      victimUnit,
      [discharge],
      true,
      {
        encounterArousal: input.victimArousal.arousal,
        posture,
        partner: input.aggressorUnit,
      }
    );
    victimUnit = soil.unit;
  }

  // External visual soil for face / breasts / body / oral-spill-to-face.
  if (
    effectiveSite === 'face' ||
    effectiveSite === 'breasts' ||
    effectiveSite === 'body' ||
    (spilled && intended === 'oral')
  ) {
    const region =
      effectiveSite === 'face'
        ? 'hem'
        : effectiveSite === 'breasts'
          ? 'hem'
          : 'seat';
    const slot =
      effectiveSite === 'breasts' || effectiveSite === 'face' ? 'shirt' : 'leg';
    victimUnit = applyDirectGarmentRegionSoil(
      victimUnit,
      'semen',
      discharge.volume * 0.65,
      region,
      slot
    );
  }

  // Reproduction cohorts only for genital spill/deep (not oral/face/breasts).
  if (victimUnit.sex === 'F' && spermSite) {
    victimUnit = applySemenDischargesToReproduction(victimUnit, [discharge], [
      spermSite,
    ]);
  }

  // Light victim psych beat — no forced victim climax.
  const victimArousal: EncounterArousalState = {
    ...input.victimArousal,
    arousal: Math.min(
      100,
      input.victimArousal.arousal + (spilled ? 2 : 4)
    ),
    discomfortPsych: Math.min(
      100,
      (input.victimArousal.discomfortPsych ?? 0) + (spilled ? 3 : 1)
    ),
  };

  if (spilled) {
    log.push(
      `Finish ${intended} resisted — climax spills (${effectiveSite === 'face' ? 'on face' : intended === 'vaginal' ? 'on labia' : 'on anus'}); no deep insemination.`
    );
  } else {
    log.push(
      `Finish ${intended} · aggressor climax` +
        (spermSite ? ` · semen @ ${spermSite}` : ` · semen @ ${effectiveSite}`)
    );
  }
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
    effectiveSite,
    spilled,
    log,
  };
}

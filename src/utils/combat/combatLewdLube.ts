/**
 * Combat-lewd orifice readiness, prep deposits (spit / lick / smear / oil),
 * and soft dry-penetrate taxes. Strip necessity for orifice / breast exposure.
 */
import type {
  CombatLewdPenetrateModeId,
  CombatLewdPendingIntent,
} from '../../data/combat/combatLewdActions';
import type { Unit as DetailedUnit } from '../../types/characters';
import type { ItemSlot } from '../../types/items';
import {
  applyOrificeOil,
  depositLubricantOnOrifice,
} from '../lewd/actLubricantDeposit';
import {
  blendOrificeSlick,
  type OrificeId,
} from '../lewd/orificeSlick';
import {
  areBreastsExposedThroughLayers,
  areOrificesExposedThroughLayers,
  canCommitPenetrateMode,
  garmentClearsAccess,
  layeredNecessaryStripTargets,
  penetrateNeedsAggressorPenis,
} from './combatLewdClothingLayers';
import { COMBAT_TUNING } from './combatTuning';
import { roundToThousandths } from './penalties';
import type { FighterState } from './resolveBasicAttack';

export type CombatLewdPrepKind = 'spit' | 'lick' | 'smearAnus' | 'anointOil';

export type CombatLewdPrepOrifice = 'vagina' | 'anus';

export function penetrateTargetOrifice(
  mode: CombatLewdPenetrateModeId
): CombatLewdPrepOrifice | null {
  switch (mode) {
    case 'vaginal':
    case 'digitalVaginal':
    case 'sheathe':
      return 'vagina';
    case 'anal':
    case 'digitalAnal':
      return 'anus';
    default:
      return null;
  }
}

export function orificeComfort01(
  unit: DetailedUnit,
  orifice: OrificeId
): { wet01: number; quality01: number; comfort01: number } {
  const blend = blendOrificeSlick(unit.lewdStats.dynamic.orificeSlick?.[orifice]);
  const comfort01 = roundToThousandths(
    Math.max(0, Math.min(1, blend.wet01 * blend.quality01))
  );
  return {
    wet01: roundToThousandths(blend.wet01),
    quality01: roundToThousandths(blend.quality01),
    comfort01,
  };
}

/** Soft readiness floor for combat-lewd penetrate (mirrors orifice dry thresholds). */
export function isOrificeLubeReady(
  unit: DetailedUnit,
  orifice: CombatLewdPrepOrifice
): boolean {
  const t = COMBAT_TUNING.combatLewd;
  const floor =
    orifice === 'anus'
      ? t.lubeReadyComfortFloorAnus
      : t.lubeReadyComfortFloorVagina;
  return orificeComfort01(unit, orifice).comfort01 + 1e-6 >= floor;
}

export function dryPenetrateTax(input: {
  victim: DetailedUnit;
  mode: CombatLewdPenetrateModeId;
}): {
  dry: boolean;
  orifice: CombatLewdPrepOrifice | null;
  comfort01: number;
  discomfortPhys: number;
  discomfortPsych: number;
  arousalMult: number;
} {
  const orifice = penetrateTargetOrifice(input.mode);
  if (!orifice) {
    return {
      dry: false,
      orifice: null,
      comfort01: 1,
      discomfortPhys: 0,
      discomfortPsych: 0,
      arousalMult: 1,
    };
  }
  const { comfort01 } = orificeComfort01(input.victim, orifice);
  const ready = isOrificeLubeReady(input.victim, orifice);
  if (ready) {
    return {
      dry: false,
      orifice,
      comfort01,
      discomfortPhys: 0,
      discomfortPsych: 0,
      arousalMult: 1,
    };
  }
  const t = COMBAT_TUNING.combatLewd;
  return {
    dry: true,
    orifice,
    comfort01,
    discomfortPhys: t.dryPenetrateDiscomfortPhys,
    discomfortPsych: t.dryPenetrateDiscomfortPsych,
    arousalMult: t.dryPenetrateArousalMult,
  };
}

export type PenetratorDryFrictionResult = {
  /** Same readiness gate as dryPenetrateTax (orifice not lube-ready). */
  dry: boolean;
  orifice: CombatLewdPrepOrifice | null;
  comfort01: number;
  /**
   * Penis-insert only. True when the penetrator finds dry friction unpleasant
   * enough to prefer lubricating (cruelDry + berserk raise tolerate chance).
   */
  uncomfortable: boolean;
  discomfortPhys: number;
  discomfortPsych: number;
  arousalMult: number;
  /** Deterministic tolerate01 used for the roll (debug / Lab). */
  tolerate01: number;
};

/**
 * ♂ penetrator dry-friction on the same orifice readiness gate as the ♀ tax.
 * Digital / oral modes do not apply shaft friction discomfort.
 * Tolerance: base low; +cruelDry profile; +berserk.
 */
export function evaluatePenetratorDryFriction(input: {
  victim: DetailedUnit;
  mode: CombatLewdPenetrateModeId;
  /** 0–1 cruelDry from aggressor act profile. */
  cruelDry?: number;
  berserk?: boolean;
  rng?: () => number;
}): PenetratorDryFrictionResult {
  const tax = dryPenetrateTax({ victim: input.victim, mode: input.mode });
  const empty = (): PenetratorDryFrictionResult => ({
    dry: tax.dry,
    orifice: tax.orifice,
    comfort01: tax.comfort01,
    uncomfortable: false,
    discomfortPhys: 0,
    discomfortPsych: 0,
    arousalMult: 1,
    tolerate01: 1,
  });
  if (!tax.dry || !tax.orifice) return empty();
  if (!penetrateNeedsAggressorPenis(input.mode)) return empty();

  const t = COMBAT_TUNING.combatLewd;
  // Default matches DEFAULT_AGGRESSOR_ACT_PROFILE.cruelDry.
  const cruel = Math.max(0, Math.min(1, input.cruelDry ?? 0.12));
  let tolerate01 =
    t.penetratorDryTolerateBase +
    cruel * t.penetratorDryToleratePerCruelDry +
    (input.berserk ? t.penetratorDryTolerateBerserk : 0);
  tolerate01 = Math.max(0, Math.min(0.95, tolerate01));
  const rng = input.rng ?? Math.random;
  const uncomfortable = rng() >= tolerate01;
  if (!uncomfortable) {
    return {
      dry: true,
      orifice: tax.orifice,
      comfort01: tax.comfort01,
      uncomfortable: false,
      discomfortPhys: 0,
      discomfortPsych: 0,
      arousalMult: 1,
      tolerate01,
    };
  }
  return {
    dry: true,
    orifice: tax.orifice,
    comfort01: tax.comfort01,
    uncomfortable: true,
    discomfortPhys: t.penetratorDryDiscomfortPhys,
    discomfortPsych: t.penetratorDryDiscomfortPsych,
    arousalMult: t.penetratorDryArousalMult,
    tolerate01,
  };
}

export function findAnointingOilItemId(
  aggressor: FighterState
): string | null {
  for (const [id, item] of Object.entries(aggressor.itemsById)) {
    if (
      item &&
      item.templateId === 'anointing-oil' &&
      (item.equippedSlot == null || item.equippedSlot === undefined)
    ) {
      return id;
    }
  }
  return null;
}

function consumeOneOil(
  aggressor: FighterState,
  itemId: string
): FighterState {
  const itemsById = { ...aggressor.itemsById };
  delete itemsById[itemId];
  return { ...aggressor, itemsById };
}

/** Apply a telegraphed prep act onto the victim (and optionally consume oil). */
export function applyCombatLewdPrep(input: {
  intent: Extract<CombatLewdPendingIntent, { family: 'prep' }>;
  victim: FighterState;
  aggressor: FighterState;
}): {
  victim: FighterState;
  aggressor: FighterState;
  log: string[];
  extraProse: string;
} {
  const t = COMBAT_TUNING.combatLewd;
  const log: string[] = [];
  let victimUnit = structuredClone(input.victim.unit) as DetailedUnit;
  let aggressor = input.aggressor;
  const orifice = input.intent.orifice;
  const kind = input.intent.prepKind;

  // External orifice lube cannot land through cloth — strip / aside first.
  if (!areCombatLewdOrificesExposed(input.victim)) {
    log.push(
      `Prep blocked — ${orifice} still covered (strip or shift clothing first).`
    );
    return {
      victim: input.victim,
      aggressor,
      log,
      extraProse: 'Cloth still bars the orifice; nothing reaches the skin.',
    };
  }

  if (kind === 'spit') {
    const r = depositLubricantOnOrifice(
      victimUnit,
      orifice,
      'saliva',
      t.prepSpitAmount01
    );
    victimUnit = r.unit;
    log.push(
      `Spit on ${orifice} — slick ${(r.wet01 * 100).toFixed(0)}% q${(r.quality01 * 100).toFixed(0)}`
    );
    return {
      victim: { unit: victimUnit, itemsById: input.victim.itemsById },
      aggressor,
      log,
      extraProse: `A spat film wets the ${orifice}.`,
    };
  }

  if (kind === 'lick') {
    const r = depositLubricantOnOrifice(
      victimUnit,
      orifice,
      'saliva',
      t.prepLickAmount01
    );
    victimUnit = r.unit;
    log.push(
      `Lick ${orifice} — saliva slick ${(r.wet01 * 100).toFixed(0)}% q${(r.quality01 * 100).toFixed(0)}`
    );
    return {
      victim: { unit: victimUnit, itemsById: input.victim.itemsById },
      aggressor,
      log,
      extraProse: `Mouth works the ${orifice}, leaving saliva.`,
    };
  }

  if (kind === 'smearAnus') {
    const source = orificeComfort01(victimUnit, 'vagina');
    if (source.wet01 < t.prepSmearMinSourceWet) {
      log.push('Smear fails — not enough vaginal wetness to transfer.');
      return {
        victim: input.victim,
        aggressor,
        log,
        extraProse: 'Fingers find the mound still too dry to smear.',
      };
    }
    const take = Math.min(
      source.wet01 * t.prepSmearTransferShare,
      t.prepSmearMaxTransfer01
    );
    // Remove a share from vagina by depositing negative is awkward — deposit
    // onto anus only (source remains; transfer is a copy of useful film).
    const r = depositLubricantOnOrifice(
      victimUnit,
      'anus',
      'vaginalSecretion',
      take
    );
    victimUnit = r.unit;
    log.push(
      `Smear vaginal wet → anus (${(take * 100).toFixed(0)}%) — anus slick ${(r.wet01 * 100).toFixed(0)}%`
    );
    return {
      victim: { unit: victimUnit, itemsById: input.victim.itemsById },
      aggressor,
      log,
      extraProse:
        'Slick from the sex is gathered and rubbed into the rear.',
    };
  }

  // anointOil
  const oilId = findAnointingOilItemId(aggressor);
  if (!oilId) {
    log.push('No anointing oil in pack.');
    return {
      victim: input.victim,
      aggressor,
      log,
      extraProse: 'The bottle is missing.',
    };
  }
  const oiled = applyOrificeOil(
    victimUnit,
    orifice,
    'oilRefined',
    t.prepOilAmount01
  );
  victimUnit = oiled.unit;
  aggressor = consumeOneOil(aggressor, oilId);
  log.push(`Anointing oil on ${orifice} — ${oiled.note}`);
  return {
    victim: { unit: victimUnit, itemsById: input.victim.itemsById },
    aggressor,
    log,
    extraProse: `Anointing oil glosses the ${orifice}.`,
  };
}

/**
 * True when underwear, pants, dress/robe, and groin-covering slips no longer
 * block the orifice zone. Dresses/robes must be hiked; open-access skirts still
 * need that hike for crotch access even though panties may be shifted under them.
 */
export function areCombatLewdOrificesExposed(victim: FighterState): boolean {
  return areOrificesExposedThroughLayers(victim);
}

/** True when shirt/chest/undershirt no longer block breast access (shirt first). */
export function areCombatLewdBreastsExposed(victim: FighterState): boolean {
  return areBreastsExposedThroughLayers(victim);
}

/** Slots that still block orifice or breast access (AI strip targets, outer-first). */
export function necessaryStripTargets(
  victim: FighterState
): { slot: ItemSlot; itemId: string; reason: 'orifice' | 'breasts' }[] {
  return layeredNecessaryStripTargets(victim);
}

/** Re-export for callers that need the clear helper / penetrate cloth gate. */
export {
  garmentClearsAccess as garmentClearsOrifice,
  canCommitPenetrateMode,
};

export function listCombatLewdPrepOptions(input: {
  victim: FighterState;
  aggressor: FighterState;
  /** Prefer prep aimed at this orifice (AI). */
  focusOrifice?: CombatLewdPrepOrifice | null;
}): Extract<CombatLewdPendingIntent, { family: 'prep' }>[] {
  const t = COMBAT_TUNING.combatLewd;
  // Spit / lick / smear / anoint need skin access to vagina or anus.
  if (!areCombatLewdOrificesExposed(input.victim)) {
    return [];
  }
  const victimHasVagina = input.victim.unit.sex === 'F';
  let orifices: CombatLewdPrepOrifice[] = input.focusOrifice
    ? [input.focusOrifice]
    : victimHasVagina
      ? ['vagina', 'anus']
      : ['anus'];
  if (!victimHasVagina) {
    orifices = orifices.filter((o) => o !== 'vagina');
  }
  const out: Extract<CombatLewdPendingIntent, { family: 'prep' }>[] = [];
  for (const orifice of orifices) {
    out.push({
      family: 'prep',
      prepKind: 'spit',
      orifice,
      label: `Spit on ${orifice}`,
      costSeconds: t.prepSpitCostSeconds,
    });
    out.push({
      family: 'prep',
      prepKind: 'lick',
      orifice,
      label: `Lick ${orifice}`,
      costSeconds: t.prepLickCostSeconds,
    });
    if (findAnointingOilItemId(input.aggressor)) {
      out.push({
        family: 'prep',
        prepKind: 'anointOil',
        orifice,
        label: `Anoint ${orifice}`,
        costSeconds: t.prepOilCostSeconds,
      });
    }
  }
  // Smear only targets anus, needs vaginal wetness.
  const vagWet = orificeComfort01(input.victim.unit, 'vagina').wet01;
  if (vagWet >= t.prepSmearMinSourceWet) {
    out.push({
      family: 'prep',
      prepKind: 'smearAnus',
      orifice: 'anus',
      label: 'Smear wetness to anus',
      costSeconds: t.prepSmearCostSeconds,
    });
  }
  return out;
}

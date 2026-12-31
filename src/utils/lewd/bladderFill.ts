/**
 * Urine bladder (LewdDynamic.bladderFill01) plus the hydration that feeds it.
 * Women squirt from this same tank. bladderFillForUnit stays ♀-only so squirt
 * volume ignores a man's bladder. Pass Time uses advanceBodyWater.
 */

import type { Unit as DetailedUnit } from '../../types/characters';
import { LEWD_TUNING as T } from './lewdTuning';

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function traitMult(v: number | undefined): number {
  if (v == null || !(v > 0)) return 1;
  return v;
}

export function bladderFillForUnit(unit: DetailedUnit): number {
  if (unit.sex !== 'F') return 0;
  const raw = unit.lewdStats.dynamic.bladderFill01;
  if (raw == null || Number.isNaN(raw)) return T.cycle.bladder.startFill01;
  return clamp01(raw);
}

export function setBladderFill01(
  unit: DetailedUnit,
  bladderFill01: number
): DetailedUnit {
  return {
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      dynamic: {
        ...unit.lewdStats.dynamic,
        bladderFill01: clamp01(bladderFill01),
      },
    },
  };
}

/** Pass-Time / idle refill. No-op for ♂. */
export function advanceBladderFill(
  unit: DetailedUnit,
  hours: number
): DetailedUnit {
  if (unit.sex !== 'F' || !(hours > 0)) return unit;
  const B = T.cycle.bladder;
  const mult = traitMult(
    unit.lewdStats.static.eroticFluidTraits?.bladderFillMult
  );
  const cur = bladderFillForUnit(unit);
  const next = clamp01(cur + hours * B.fillPerHour * mult);
  if (Math.abs(next - cur) < 1e-9) return unit;
  return setBladderFill01(unit, next);
}

/**
 * Drain reservoir after a squirt emit. volume relative to squirt.max → fill spend.
 */
export function drainBladderFromSquirt(
  unit: DetailedUnit,
  squirtVolume: number
): DetailedUnit {
  if (unit.sex !== 'F' || !(squirtVolume > 1e-6)) return unit;
  const max = T.cycle.femaleClimaxStreams.squirt.max;
  const spend = squirtVolume / Math.max(0.05, max);
  const cur = bladderFillForUnit(unit);
  return setBladderFill01(unit, cur - spend);
}

/**
 * Camp-day water. Kidney rate at hydration 0.72 matches fillPerHour.
 * Alcohol (SocialDynamic.BAC, percent) speeds that kidney and spends the extra
 * urine as body water. Continence gates read the same BAC. advanceBladderFill
 * stays the sober female refill and does not consult either.
 */
export const BODY_WATER = {
  defaultHydration01: 0.72,
  /** Men when bladderFill01 is omitted. */
  maleStartFill01: 0.45,
  lossPerHour: 0.04,
  gutAbsorbPerHour: 0.5,
  /** Immediate sip so a drink beat is felt before the next hour. */
  sipNow01: 0.12,
  drinkClean: 0.36,
  drinkUnsafe: 0.28,
  unsafeSickness: 0.5,
  sicknessDecayPerHour: 0.06,
  sicknessEase: 0.4,
  thirstBelow: 0.42,
  thirstEnergyPerHour: -2.2,
  sicknessEnergyPerHour: -2.4,
  sicknessStressPerHour: 1.1,
  /** Urge starts here. 1 at about 0.95. */
  urgeFrom: 0.55,
  urgeFull: 0.95,
  overflowAt: 0.98,
  relieveResidual: 0.08,
  fearGateBase: 78,
  fearGatePerComposure: 2.2,
  fearLatchDrop: 15,
  minFillToVoid: 0.22,
} as const;

/**
 * How drunk urine differs from sober urine.
 * Anchor is the Drunk stage (0.08% BAC). A pint of ale matches one clean draw.
 */
export const ALCOHOL_BLADDER = {
  anchorBac: 0.08,
  /** Kidney bonus at the anchor. 0.08% → ×1.7. */
  diuresisAtAnchor: 0.7,
  /** Bonus stops climbing here, short of a second doubling. */
  diuresisBonusCap: 1.15,
  /** Hydration lost per 1.0 of bladder fill above the sober kidney. */
  hydrationPerExtraFill: 0.35,
  /** Composure points the continence gates lose at the anchor. */
  composureDropAtAnchor: 2,
  composureDropCap: 4,
  /** 355 ml ale ≡ one clean draw. Spirits barely wet the gut. */
  gutWaterPerMl: BODY_WATER.drinkClean / 355,
} as const;

function read01(raw: number | undefined, fallback: number): number {
  if (raw == null || Number.isNaN(raw)) return fallback;
  return clamp01(raw);
}

export function hydrationForUnit(unit: DetailedUnit): number {
  return read01(
    unit.lewdStats?.dynamic?.hydration01,
    BODY_WATER.defaultHydration01
  );
}

export function gutWaterForUnit(unit: DetailedUnit): number {
  return read01(unit.lewdStats?.dynamic?.gutWater01, 0);
}

export function gutSicknessForUnit(unit: DetailedUnit): number {
  return read01(unit.lewdStats?.dynamic?.gutSickness01, 0);
}

/** Urine fullness for any sex. Squirt still uses bladderFillForUnit. */
export function bladderFillAny(unit: DetailedUnit): number {
  const raw = unit.lewdStats?.dynamic?.bladderFill01;
  if (raw == null || Number.isNaN(raw)) {
    return unit.sex === 'F'
      ? T.cycle.bladder.startFill01
      : BODY_WATER.maleStartFill01;
  }
  return clamp01(raw);
}

/** 0 when watered, 1 when hydration is empty. */
export function thirst01(unit: DetailedUnit): number {
  const h = hydrationForUnit(unit);
  const below = BODY_WATER.thirstBelow;
  if (h >= below) return 0;
  return clamp01((below - h) / below);
}

/** 0 under a comfortable fill, 1 when they need to go now. */
export function bladderUrge01(unit: DetailedUnit): number {
  const fill = bladderFillAny(unit);
  const { urgeFrom, urgeFull } = BODY_WATER;
  if (fill <= urgeFrom) return 0;
  return clamp01((fill - urgeFrom) / (urgeFull - urgeFrom));
}

function writeWater(
  unit: DetailedUnit,
  patch: Partial<DetailedUnit['lewdStats']['dynamic']>
): DetailedUnit {
  return {
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      dynamic: { ...unit.lewdStats.dynamic, ...patch },
    },
  };
}

function nudgeVital(unit: DetailedUnit, energyDelta: number, stressDelta: number): DetailedUnit {
  if (!unit.socialStats || (energyDelta === 0 && stressDelta === 0)) return unit;
  const dyn = unit.socialStats.dynamic;
  const energy = Math.max(0, Math.min(100, (dyn.energy ?? 70) + energyDelta));
  const stress = Math.max(0, Math.min(100, (dyn.stress ?? 30) + stressDelta));
  return {
    ...unit,
    socialStats: {
      ...unit.socialStats,
      dynamic: { ...dyn, energy, stress },
    },
  };
}

/** %BAC on the unit. Missing or sober is 0. */
export function bacForUnit(unit: DetailedUnit): number {
  const raw = unit.socialStats?.dynamic?.BAC;
  if (raw == null || !Number.isFinite(raw) || raw <= 0) return 0;
  return raw;
}

/** 0 when sober. 1 at the drunk anchor, then keeps climbing until the caps. */
function alcoholAnchor01(unit: DetailedUnit): number {
  const bac = bacForUnit(unit);
  if (!(bac > 0)) return 0;
  return bac / ALCOHOL_BLADDER.anchorBac;
}

/** Sober kidney is ×1. Drunk is about ×1.7. Wasted tops out near ×2.15. */
export function alcoholDiuresisMult(unit: DetailedUnit): number {
  const anchor = alcoholAnchor01(unit);
  if (!(anchor > 0)) return 1;
  const bonus = Math.min(
    ALCOHOL_BLADDER.diuresisBonusCap,
    anchor * ALCOHOL_BLADDER.diuresisAtAnchor
  );
  return 1 + bonus;
}

/**
 * Composure points subtracted from startle pressure and the fear gate.
 * The sheet composure still drives how the accident feels.
 */
export function alcoholComposureDrop(unit: DetailedUnit): number {
  const anchor = alcoholAnchor01(unit);
  if (!(anchor > 0)) return 0;
  return Math.min(
    ALCOHOL_BLADDER.composureDropCap,
    anchor * ALCOHOL_BLADDER.composureDropAtAnchor
  );
}

function soberKidneyFillPerHour(unit: DetailedUnit): number {
  const mult = traitMult(
    unit.lewdStats?.static?.eroticFluidTraits?.bladderFillMult
  );
  const scale = Math.max(
    0.25,
    Math.min(1.15, hydrationForUnit(unit) / BODY_WATER.defaultHydration01)
  );
  return T.cycle.bladder.fillPerHour * mult * scale;
}

/**
 * Kidney fill per hour at the unit's hydration and BAC.
 * At default hydration and sober, this is fillPerHour × bladderFillMult.
 */
export function kidneyFillPerHour(unit: DetailedUnit): number {
  return soberKidneyFillPerHour(unit) * alcoholDiuresisMult(unit);
}

/**
 * Swallow a volume of fluid into the gut, and let one sip reach the body now.
 * Alcohol drinks use this for the water in the cup. Ethanol stays on BAC.
 */
export function ingestFluid(
  unit: DetailedUnit,
  gutAdd: number,
  sicknessAdd = 0
): DetailedUnit {
  const B = BODY_WATER;
  let gut = gutWaterForUnit(unit) + Math.max(0, gutAdd);
  let hydration = hydrationForUnit(unit);
  const sip = Math.min(gut, B.sipNow01);
  gut -= sip;
  hydration = clamp01(hydration + sip);
  const sickness = clamp01(gutSicknessForUnit(unit) + sicknessAdd);
  return writeWater(unit, {
    gutWater01: gut,
    hydration01: hydration,
    gutSickness01: sickness,
  });
}

/** Milliliters of a drink → gut water. A 355 ml ale matches one clean draw. */
export function swallowDrinkVolume(
  unit: DetailedUnit,
  volumeMl: number
): DetailedUnit {
  if (!(volumeMl > 0)) return unit;
  return ingestFluid(unit, volumeMl * ALCOHOL_BLADDER.gutWaterPerMl);
}

export interface AdvanceBodyWaterResult {
  unit: DetailedUnit;
  /** Fill shaved off the top — caller soils it as urine. */
  overflow01: number;
}

/**
 * Pass Time water: gut → hydration → loss, sickness fade, thirst/sick taxes,
 * then kidney into the bladder. Does not soil; overflow01 is for the caller.
 */
export function advanceBodyWater(
  unit: DetailedUnit,
  hours: number
): AdvanceBodyWaterResult {
  if (!(hours > 0)) return { unit, overflow01: 0 };
  const B = BODY_WATER;
  let gut = gutWaterForUnit(unit);
  let hydration = hydrationForUnit(unit);
  let sickness = gutSicknessForUnit(unit);
  const absorb = Math.min(gut, hours * B.gutAbsorbPerHour);
  gut -= absorb;
  hydration = clamp01(hydration + absorb - hours * B.lossPerHour);
  sickness = clamp01(sickness - hours * B.sicknessDecayPerHour);

  let next = writeWater(unit, {
    hydration01: hydration,
    gutWater01: gut,
    gutSickness01: sickness,
  });
  const thirst = thirst01(next);
  next = nudgeVital(
    next,
    hours * (thirst * B.thirstEnergyPerHour + sickness * B.sicknessEnergyPerHour),
    hours * sickness * B.sicknessStressPerHour
  );

  const soberPerHour = soberKidneyFillPerHour(next);
  const drunkPerHour = soberPerHour * alcoholDiuresisMult(next);
  const add = hours * drunkPerHour;
  const extraFill = hours * (drunkPerHour - soberPerHour);
  if (extraFill > 1e-8) {
    next = writeWater(next, {
      hydration01: clamp01(
        hydrationForUnit(next) -
          extraFill * ALCOHOL_BLADDER.hydrationPerExtraFill
      ),
    });
  }
  let fill = bladderFillAny(next) + add;
  let overflow01 = 0;
  if (fill > B.overflowAt) {
    overflow01 = fill - B.overflowAt;
    fill = B.overflowAt;
  }
  next = setBladderFill01(next, fill);
  return { unit: next, overflow01 };
}

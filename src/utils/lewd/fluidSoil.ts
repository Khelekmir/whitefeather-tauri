import type { Unit as DetailedUnit, SpermEntrySite } from '../../types/characters';
import type {
  ClothSoilRegion,
  CrotchBandRegion,
  FluidSoilBag,
  FluidSoilByRegion,
  FluidSoilChannel,
  FluidSoilKind,
  Item,
  ItemSlot,
  MaterialId,
  UnderwearStyle,
} from '../../types/items';
import { getItemTemplate } from '../../data/catalog/itemTemplates';
import { getDetailedItem } from '../../data/starters/combatCastInventory';
import { feltWetnessForUnit } from './cycleBodilyState';
import type { FluidDischargeEvent, FluidKind } from './fluidDischarge';
import type { EncounterPosture } from './encounterArousal';
import { LEWD_TUNING as T } from './lewdTuning';
import {
  describeUnderwearWetness,
  isFeminineArousalElevated,
  sizeFromWetScore,
  type UnderwearWetnessReport,
  type WetPatchSize,
} from './undergarmentWetnessFlavor';
import {
  bareSeatRangeFromScore,
  bareSeatRangeLabel,
  bareSkinFormFromScore,
  bareSkinFormLabel,
  bareSkinRangeLabel,
  bareThighRangeFromRegions,
  growthRateFromDelta,
  growthRateLabel,
  legRegionWetLabel,
  narrateBareSeatRun,
  narrateBareThighRun,
  narrateClothStain,
  seatTrailWetsAnalVerge,
  skinRegionWetLabel,
  type FluidContentsWord,
  type SkinFilmFeel,
  type WetGrowthRate,
} from './fluidWetnessLabels';
import {
  addOrificeSlickLayer,
  advanceOrificeSlickLayers,
  describeOrificeSlick,
  lubricantKindFromSoilKind,
  type OrificeSlickById,
  type OrificeSlickReport,
} from './orificeSlick';
import { advanceBodyWater, drainBladderFromSquirt } from './bladderFill';
import { accrueLustSecretionTrickle } from './vaginalSecretion';
import {
  accrueLeukorrhea,
  accrueMenstrualBloodCurved,
  postureIsRecumbent,
} from './overworldDischarge';
import {
  addClothSpermTrace,
  addSkinSpermTrace,
  advanceSpermTraces,
  clearItemSpermTraces,
  clearUnitSkinSpermTraces,
  isSpermTraceClothRegion,
  trySplashConceptionFromTraces,
} from './clothSpermTrace';
import { viscosityForSoilKind } from './fluidViscosity';

const SOIL_KINDS: FluidSoilKind[] = [
  'blood',
  'sweat',
  'semen',
  'urine',
  'vaginalDischarge',
  'arousalFluid',
];

/** Soft crotch layers for seepage (inner → outer). Extensible for future deposits. */
/** Core crotch soak slots. Shirt dresses (garmentLength) join when reclined — see crotchSeepageLayers. */
export const CROTCH_SEEPAGE_SLOTS: ItemSlot[] = ['underwear', 'leg'];

/** Underwear crotch fill-order bands (Phase B). */
export const CROTCH_BAND_ORDER: CrotchBandRegion[] = [
  'crotchCoin',
  'crotchPalm',
  'crotchPanel',
];

export function isCrotchBandRegion(
  region: ClothSoilRegion
): region is CrotchBandRegion {
  return (
    region === 'crotchCoin' ||
    region === 'crotchPalm' ||
    region === 'crotchPanel'
  );
}

/** Expand legacy `crotch` to fill-order bands on underwear; pass-through otherwise. */
export function expandCrotchRegionChain(
  regions: ClothSoilRegion[],
  item: Item
): ClothSoilRegion[] {
  if (item.slot !== 'underwear') return regions;
  const out: ClothSoilRegion[] = [];
  for (const r of regions) {
    if (r === 'crotch') out.push(...CROTCH_BAND_ORDER);
    else out.push(r);
  }
  return out;
}

/**
 * Trousers/hose hug the crotch; dresses/skirts with garmentLength do not.
 * Slip-skirt underwear styles also skip crotch hug (seat-first when reclined).
 */
export function garmentHugsCrotch(item: Item): boolean {
  const tpl = getItemTemplate(item.templateId);
  if (!tpl) return item.slot === 'underwear' || item.slot === 'leg';
  if (tpl.garmentLength) return false;
  const style = tpl.underwearStyle;
  if (style === 'longSlipSkirt' || style === 'shortSlipSkirt') return false;
  if (item.slot === 'leg' || item.slot === 'underwear') return true;
  return false;
}

function isRearPosture(posture: EncounterPosture): boolean {
  return (
    posture === 'seated' || posture === 'lying' || posture === 'sideLying'
  );
}

export const EMPTY_SOIL_CHANNEL: FluidSoilChannel = { wet: 0, dry: 0 };

export function emptySoilBag(): FluidSoilBag {
  return {
    blood: { ...EMPTY_SOIL_CHANNEL },
    sweat: { ...EMPTY_SOIL_CHANNEL },
    semen: { ...EMPTY_SOIL_CHANNEL },
    urine: { ...EMPTY_SOIL_CHANNEL },
    vaginalDischarge: { ...EMPTY_SOIL_CHANNEL },
    arousalFluid: { ...EMPTY_SOIL_CHANNEL },
  };
}

export function normalizeSoilBag(
  partial?: Partial<FluidSoilBag> | null
): FluidSoilBag {
  const base = emptySoilBag();
  if (!partial) return base;
  for (const kind of SOIL_KINDS) {
    const row = partial[kind];
    if (!row) continue;
    base[kind] = {
      wet: clamp100(row.wet ?? 0),
      dry: clamp100(row.dry ?? 0),
    };
  }
  return base;
}

function clamp100(n: number): number {
  return Math.max(0, Math.min(100, n));
}

function addWet(channel: FluidSoilChannel, amount: number): FluidSoilChannel {
  return {
    wet: clamp100(channel.wet + Math.max(0, amount)),
    dry: channel.dry,
  };
}

/** Total stain intensity (wet + dry), capped. */
export function soilIntensity(channel: FluidSoilChannel): number {
  return clamp100(channel.wet + channel.dry * 0.85);
}

export function bagIntensity(bag: Partial<FluidSoilBag> | undefined, kind: FluidSoilKind): number {
  const row = bag?.[kind];
  if (!row) return 0;
  return soilIntensity({ wet: row.wet ?? 0, dry: row.dry ?? 0 });
}

export function totalSoilScore(bag: Partial<FluidSoilBag> | undefined): number {
  if (!bag) return 0;
  return SOIL_KINDS.reduce((sum, k) => sum + bagIntensity(bag, k), 0);
}

/** Map discharge kinds → soil channels. */
export function soilKindFromDischarge(kind: FluidKind): FluidSoilKind | null {
  switch (kind) {
    case 'semen':
    case 'preEjaculate':
      return 'semen';
    case 'femaleEjaculate':
      // Skene — tackier / discharge-like bag.
      return 'vaginalDischarge';
    case 'femaleSquirt':
      // Clear thin gush — runs like arousal weep.
      return 'arousalFluid';
    case 'lubricationSurge':
      return 'arousalFluid';
    default:
      return null;
  }
}

/**
 * Soil a male's own crotch cloth (precum beads / clothed climax dump).
 * Partner deposits still use applyDischargesToRecipientSoil.
 */
export function applyMaleOwnCrotchFluid(
  unit: DetailedUnit,
  kind: FluidSoilKind,
  volume01: number,
  opts?: { posture?: EncounterPosture }
): DetailedUnit {
  if (unit.sex !== 'M' || !(volume01 > 1e-6)) return unit;
  return applyCrotchFluidSeepage(unit, kind, volume01, {
    posture: opts?.posture ?? 'standing',
  }).unit;
}

/**
 * Apply wet soil to a bag. Architecture accepts any garment slot later.
 */
export function applyWetSoil(
  bag: Partial<FluidSoilBag> | undefined,
  kind: FluidSoilKind,
  amount: number
): FluidSoilBag {
  const next = normalizeSoilBag(bag);
  next[kind] = addWet(next[kind], amount * 100);
  return next;
}

/** Evaporate wet → dry; slow fade of dry only when nearly dry-wet. */
export function drySoilBag(
  bag: Partial<FluidSoilBag> | undefined,
  hours: number
): FluidSoilBag {
  const next = normalizeSoilBag(bag);
  if (!(hours > 0)) return next;
  const evaporateRate = 0.35; // baseline wet→dry per hour (arousalFluid = 1×)
  const dryFadeRate = 0.02; // residue fades slowly
  for (const kind of SOIL_KINDS) {
    const { wet, dry } = next[kind];
    const rate = evaporateRate * viscosityForSoilKind(kind).clothDryMult;
    const moved = wet * (1 - Math.exp(-rate * hours));
    let newWet = clamp100(wet - moved);
    let newDry = clamp100(dry + moved * 0.9);
    if (newWet < 4) {
      newDry = clamp100(newDry * Math.exp(-dryFadeRate * hours));
    }
    next[kind] = { wet: newWet, dry: newDry };
  }
  return next;
}

export function clearSoilBag(): FluidSoilBag {
  return emptySoilBag();
}

/**
 * Prefer underwear for lewd writers.
 * Combat bleed soil uses fighter `itemsById` via `bleedClothSoil.ts` (any covering layer).
 */
export function getEquippedItem(
  unit: DetailedUnit,
  slot: ItemSlot = 'underwear'
): Item | undefined {
  const id = unit.equipment?.[slot];
  if (!id) return undefined;
  return getDetailedItem(id);
}

/** Wet load on a garment region (defaults to crotch / legacy soiled). */
export function wetLoadPoints(
  item: Item,
  region: ClothSoilRegion = 'crotch'
): number {
  const bag = normalizeSoilBag(soilBagForRegion(item, region));
  return SOIL_KINDS.reduce((sum, k) => sum + (bag[k].wet ?? 0), 0);
}

/** Total wet+dry intensity for size banding on a region. */
export function regionSoilScore(
  item: Item,
  region: ClothSoilRegion = 'crotch'
): number {
  const bag = normalizeSoilBag(soilBagForRegion(item, region));
  return SOIL_KINDS.reduce((sum, k) => sum + soilIntensity(bag[k]), 0);
}

/**
 * Sum crotchCoin + crotchPalm + crotchPanel into one bag (legacy crotch mirror).
 * Falls back to soiled / crotch region when bands are empty.
 */
export function sumCrotchBandBags(
  item: Item
): FluidSoilBag | undefined {
  const by = item.lewdStats.soiledByRegion;
  if (!by) return undefined;
  let any = false;
  const sum = emptySoilBag();
  for (const band of CROTCH_BAND_ORDER) {
    const bag = by[band];
    if (!bag) continue;
    any = true;
    const n = normalizeSoilBag(bag);
    for (const kind of SOIL_KINDS) {
      sum[kind] = {
        wet: clamp100(sum[kind].wet + n[kind].wet),
        dry: clamp100(sum[kind].dry + n[kind].dry),
      };
    }
  }
  return any ? sum : undefined;
}

/** Mirror band sum into legacy `crotch` region + `soiled`. */
export function mirrorLegacyCrotchFromBands(item: Item): void {
  const sum = sumCrotchBandBags(item);
  if (!sum) return;
  const prevRegions: FluidSoilByRegion = {
    ...(item.lewdStats.soiledByRegion ?? {}),
    crotch: sum,
  };
  item.lewdStats = {
    ...item.lewdStats,
    soiled: sum,
    soiledByRegion: prevRegions,
  };
}

export function soilBagForRegion(
  item: Item,
  region: ClothSoilRegion
): Partial<FluidSoilBag> | undefined {
  if (region === 'crotch') {
    const summed = sumCrotchBandBags(item);
    if (summed) return summed;
    const by = item.lewdStats.soiledByRegion?.crotch;
    if (by) return by;
    return item.lewdStats.soiled;
  }
  const by = item.lewdStats.soiledByRegion?.[region];
  if (by) return by;
  return undefined;
}

/**
 * Material + underwear-style soak resilience.
 * Higher capacityMult = holds more before full; higher throughMult = bleeds outward faster.
 */
export function clothSoakProfile(item: Item): {
  capacityMult: number;
  throughMult: number;
} {
  const S = T.cycle.clothSeepage;
  const matId = (item.material ?? 'cloth') as MaterialId;
  const mat = S.material[matId] ?? S.material.cloth;
  let capacityMult = mat.capacityMult;
  let throughMult = mat.throughMult;
  const style = getItemTemplate(item.templateId)?.underwearStyle as
    | UnderwearStyle
    | undefined;
  if (style && S.underwearStyle[style as keyof typeof S.underwearStyle]) {
    const st = S.underwearStyle[style as keyof typeof S.underwearStyle];
    capacityMult *= st.capacityMult;
    throughMult *= st.throughMult;
  }
  return {
    capacityMult: Math.max(0.4, capacityMult),
    throughMult: Math.max(0.1, Math.min(2.2, throughMult)),
  };
}

/** Wet-point soak capacity for a garment region (material-scaled). */
export function soakCapacityPoints(
  item: Item,
  region: ClothSoilRegion = 'crotch'
): number {
  const S = T.cycle.clothSeepage;
  const profile = clothSoakProfile(item);
  // Phase B underwear crotch bands — absolute wet-point capacities × material.
  if (item.slot === 'underwear' && isCrotchBandRegion(region)) {
    const B = S.crotchBands;
    const raw =
      region === 'crotchCoin'
        ? B.coinCapacity
        : region === 'crotchPalm'
          ? B.palmCapacity
          : B.panelCapacity;
    return Math.max(4, Math.round(raw * profile.capacityMult));
  }
  // Legacy crotch on underwear = sum of band capacities.
  if (item.slot === 'underwear' && region === 'crotch') {
    const B = S.crotchBands;
    return Math.max(
      8,
      Math.round(
        (B.coinCapacity + B.palmCapacity + B.panelCapacity) *
          profile.capacityMult
      )
    );
  }
  const base =
    item.slot === 'underwear' ? S.underwearCapacity : S.legCapacity;
  // Legwear splits capacity across zones so crotch can't hoard the whole pool.
  // Underwear rearGusset is a dedicated share of the panty pool (anal adjacency).
  let regionShare = 1;
  if (item.slot === 'underwear') {
    if (region === 'rearGusset') regionShare = S.rearGussetCapacityShare;
    else if (region === 'seat') regionShare = 0.4;
  } else if (item.slot === 'leg') {
    if (region === 'crotch') regionShare = 0.45;
    else if (region === 'innerThigh') regionShare = 0.4;
    else if (region === 'seat') regionShare = 0.55;
    else if (region === 'hem') regionShare = 0.25;
    else if (region === 'rearGusset') regionShare = 0.3;
  } else if (item.slot === 'shirt' && region === 'seat') {
    regionShare = 0.5;
  }
  return Math.max(
    8,
    Math.round(base * regionShare * profile.capacityMult)
  );
}

/** True when region wet load has reached soak capacity (Phase B saturation gate). */
export function isRegionSaturated(
  item: Item,
  region: ClothSoilRegion
): boolean {
  const capacity = soakCapacityPoints(item, region);
  const load = wetLoadPoints(item, region);
  return load + 1e-6 >= capacity;
}

/**
 * Underwear → leg pants, plus shirt-slot dresses when reclined (seat soil).
 * Standing short/long dresses are omitted so panty overflow can run on bare thighs.
 */
export function crotchSeepageLayers(
  unit: DetailedUnit,
  posture: EncounterPosture = 'standing'
): Item[] {
  const layers: Item[] = [];
  for (const slot of CROTCH_SEEPAGE_SLOTS) {
    const item = getEquippedItem(unit, slot);
    if (item) layers.push(item);
  }
  if (isRearPosture(posture)) {
    const shirt = getEquippedItem(unit, 'shirt');
    if (shirt) {
      const tpl = getItemTemplate(shirt.templateId);
      if (tpl?.garmentLength) layers.push(shirt);
    }
  }
  return layers;
}

/**
 * Write wet soil into a garment region.
 * - Band regions → mirror sum into legacy crotch / soiled.
 * - Legacy `crotch` on underwear → fill-order into bands (then mirror).
 * Direct outer deposits (ejaculate on seat/thigh) use this with region ≠ crotch.
 */
export function applyWetSoilToItemRegion(
  item: Item,
  kind: FluidSoilKind,
  amount01: number,
  region: ClothSoilRegion = 'crotch'
): void {
  // Legacy crotch write on underwear → distribute across fill-order bands.
  if (region === 'crotch' && item.slot === 'underwear') {
    let flow = amount01;
    for (const band of CROTCH_BAND_ORDER) {
      if (flow < 1e-6) break;
      const capacity = soakCapacityPoints(item, band);
      const load = wetLoadPoints(item, band);
      const room01 = Math.max(0, (capacity - load) / 100);
      const stuck = Math.min(flow, room01);
      if (stuck > 1e-6) {
        applyWetSoilToItemRegion(item, kind, stuck, band);
      }
      flow = Math.max(0, flow - stuck);
    }
    // Remainder past all bands still bumps legacy soiled for visibility.
    if (flow > 1e-6) {
      const prev = normalizeSoilBag(
        sumCrotchBandBags(item) ?? item.lewdStats.soiled
      );
      const nextBag = applyWetSoil(prev, kind, flow);
      item.lewdStats = {
        ...item.lewdStats,
        soiled: nextBag,
        soiledByRegion: {
          ...(item.lewdStats.soiledByRegion ?? {}),
          crotch: nextBag,
        },
      };
    }
    return;
  }

  const prevRegions: FluidSoilByRegion = {
    ...(item.lewdStats.soiledByRegion ?? {}),
  };
  const prevBag = normalizeSoilBag(
    prevRegions[region] ??
      (region === 'crotch' ? item.lewdStats.soiled : undefined)
  );
  const nextBag = applyWetSoil(prevBag, kind, amount01);
  prevRegions[region] = nextBag;
  const nextLewd = {
    ...item.lewdStats,
    soiledByRegion: prevRegions,
  };
  if (region === 'crotch') {
    nextLewd.soiled = nextBag;
  }
  item.lewdStats = nextLewd;
  if (isCrotchBandRegion(region)) {
    mirrorLegacyCrotchFromBands(item);
  }
}

export interface SeepageLayerResult {
  slot: ItemSlot;
  name: string;
  amount01: number;
  region: ClothSoilRegion;
}

export interface CrotchSeepageOpts {
  /** Routes cloth overflow + skin drip direction. */
  posture?: EncounterPosture;
  /**
   * Optional direct outer deposit region (male/female ejaculate on seat/thigh).
   * When set and no underwear path, writes this region on leg/skin.
   */
  preferOuterRegion?: ClothSoilRegion;
  /**
   * Partner unit for mounted/cowgirl overflow (pants / crotch cloth).
   * When omitted, partner share is still computed and returned as partnerDrip01.
   */
  partner?: DetailedUnit;
  /**
   * Skip Phase B saturation contact transfer (prevents partner recursion).
   */
  skipContactTransfer?: boolean;
  /**
   * Phase C: depositor id for semen cloth/skin sperm traces.
   * Non-cast ids normalize to generic_untracked.
   */
  fromId?: string;
}

/** Outer leg region for overflow given posture. */
export function outerOverflowRegion(
  posture: EncounterPosture = 'standing'
): ClothSoilRegion {
  if (
    posture === 'seated' ||
    posture === 'lying' ||
    posture === 'sideLying'
  ) {
    return 'seat';
  }
  return 'crotch';
}

export type SkinDripRegion = 'crotch' | 'thighInner' | 'calf' | 'seat';

const SKIN_DRIP_ORDER: SkinDripRegion[] = [
  'crotch',
  'thighInner',
  'calf',
  'seat',
];

/** Cloth soil region → co-located skin film region. */
function clothRegionToSkin(region: ClothSoilRegion): SkinDripRegion | null {
  if (region === 'crotch' || isCrotchBandRegion(region)) return 'crotch';
  // Rear panty panel sits over perineum / anal verge — wick toward seat film.
  if (region === 'rearGusset') return 'seat';
  if (region === 'seat') return 'seat';
  if (region === 'innerThigh') return 'thighInner';
  if (region === 'hem') return 'calf';
  return null;
}

/** Posture → bare-skin runoff chain (uncovered only). */
function skinRunChain(posture: EncounterPosture): SkinDripRegion[] {
  if (posture === 'seated' || posture === 'lying') return ['crotch', 'seat'];
  if (posture === 'sideLying') return ['crotch', 'seat', 'thighInner'];
  if (posture === 'kneeling') return ['crotch', 'thighInner']; // on knees, not chair seat
  if (posture === 'handsKnees') return ['crotch', 'thighInner']; // knees on a surface
  return ['crotch', 'thighInner', 'calf']; // standing | mounted
}

function clothSnapKey(slot: ItemSlot, region: ClothSoilRegion): string {
  return `cloth:${slot}:${region}`;
}

function skinSnapKey(region: SkinDripRegion): string {
  return `skin:${region}`;
}

function recordSoilGrowth(
  unit: DetailedUnit,
  key: string,
  prevScore: number,
  nextScore: number,
  deposit01?: number
): DetailedUnit {
  const rate = growthRateFromDelta(prevScore, nextScore, { deposit01 });
  const snap = { ...(unit.lewdStats.dynamic.soilScoreSnap ?? {}) };
  const rates = { ...(unit.lewdStats.dynamic.soilGrowthRate ?? {}) };
  snap[key] = nextScore;
  rates[key] = rate;
  return {
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      dynamic: {
        ...unit.lewdStats.dynamic,
        soilScoreSnap: snap,
        soilGrowthRate: rates,
      },
    },
  };
}

function growthRateForKey(
  unit: DetailedUnit,
  key: string
): WetGrowthRate {
  return unit.lewdStats.dynamic.soilGrowthRate?.[key] ?? 'clearlyEstablished';
}

function fluidContentsWord(unit: DetailedUnit): FluidContentsWord {
  const w = describeUnderwearWetness(unit);
  if (w.contents === 'mixed') return 'mixed slick';
  if (w.contents === 'semenDominant') return 'semen';
  if (w.contents === 'urine') return 'urine';
  if (w.contents === 'arousalOnly') return 'arousal fluid';
  // Skin-only path: peek skin bags
  const skin = normalizeSoilBag(unit.lewdStats.dynamic.crotchSoil);
  const semen = soilIntensity(skin.semen);
  const arousal =
    soilIntensity(skin.arousalFluid) + soilIntensity(skin.vaginalDischarge) * 0.55;
  if (semen >= 3.5 && arousal >= 4.5) return 'mixed slick';
  if (semen >= 3.5) return 'semen';
  if (arousal >= 4.5) return 'arousal fluid';
  return 'wetness';
}

/**
 * Split a deposit into lateral stick vs through-seep.
 * Saturated regions absorb nothing — excess passes downstream (rate-capped).
 * Phase B crotch bands: no early concurrent seep — only saturated bleed-through
 * (unsaturated palm can read damp without marking outer / partner).
 * Other regions keep coin-stage early seep while expanding laterally.
 */
function splitLateralAndThrough(
  item: Item,
  flow: number,
  region: ClothSoilRegion,
  kind: FluidSoilKind = 'arousalFluid'
): { stuck: number; through: number; saturated: boolean } {
  const S = T.cycle.clothSeepage;
  const profile = clothSoakProfile(item);
  const visc = viscosityForSoilKind(kind);
  const throughKind = visc.clothThroughMult;
  const capacity = soakCapacityPoints(item, region);
  const load = wetLoadPoints(item, region);
  const room01 = Math.max(0, (capacity - load) / 100);
  const score = regionSoilScore(item, region);
  const bandRegion = isCrotchBandRegion(region);
  const satThroughCap = S.maxThroughWhenSaturated01 * throughKind;

  // Full: stop absorbing; pass flow onward (higher cap so surges aren't erased).
  if (room01 <= 1e-6) {
    return {
      stuck: 0,
      through: Math.min(flow, satThroughCap),
      saturated: true,
    };
  }

  // Bands fill laterally only until saturated — no early outer bleed.
  // Inter-band overflow is uncapped so coin→palm→panel fill in one deposit;
  // crotchPanel→outer uses the saturated through cap (kind-viscosity scaled).
  if (bandRegion) {
    const stuck = Math.min(flow, room01);
    const unabsorbed = Math.max(0, flow - stuck);
    if (!(unabsorbed > 1e-6)) {
      return { stuck, through: 0, saturated: false };
    }
    const through =
      region === 'crotchPanel'
        ? Math.min(unabsorbed, satThroughCap)
        : unabsorbed;
    return {
      stuck,
      through,
      saturated: true,
    };
  }

  let throughShare = 0;
  if (score >= S.earlySeepFromScore) {
    const span = Math.max(1, capacity - S.earlySeepFromScore);
    const t = Math.max(0, Math.min(1, (score - S.earlySeepFromScore) / span));
    throughShare =
      (S.earlySeepShareMin + (S.throughFraction - S.earlySeepShareMin) * t) *
      profile.throughMult *
      throughKind;
  }

  let through = Math.min(
    flow * throughShare,
    S.maxThroughPerApply01 * throughKind
  );
  const lateralBudget = Math.max(0, flow - through);
  const stuck = Math.min(lateralBudget, room01);
  const unabsorbed = Math.max(0, lateralBudget - stuck);
  // No room left for the rest of this deposit — pass fully downstream (rate-capped).
  if (unabsorbed > 1e-6) {
    through += Math.min(
      unabsorbed,
      Math.max(0, satThroughCap - through)
    );
  }

  return { stuck, through, saturated: false };
}

/**
 * Cloth region chain on a garment for this posture.
 * - Pants (hug crotch): lying/seated crotch → rearGusset → seat; standing crotch → innerThigh.
 * - Dress/skirt (garmentLength, no crotch hug): reclined seat only; standing unused here.
 * - Panties (hug): reclined crotch → rearGusset → seat (supine seat-up); standing crotch.
 * - Slip-skirt underwear: reclined seat(-first); standing crotch light panel.
 */
function regionChainForLayer(
  item: Item,
  posture: EncounterPosture
): ClothSoilRegion[] {
  const hugs = garmentHugsCrotch(item);
  let chain: ClothSoilRegion[];
  if (isRearPosture(posture)) {
    if (hugs) {
      // Supine / seated: fluid can track up the seat of the panties (rearGusset).
      chain =
        posture === 'sideLying'
          ? ['crotch', 'rearGusset', 'seat', 'innerThigh']
          : ['crotch', 'rearGusset', 'seat'];
    } else {
      chain = posture === 'sideLying' ? ['seat', 'innerThigh'] : ['seat'];
    }
  } else if (item.slot === 'underwear') {
    // standing | kneeling | handsKnees | mounted — expand to bands below.
    chain = ['crotch'];
  } else if (!hugs) {
    chain = ['hem'];
  } else {
    chain = ['crotch', 'innerThigh'];
  }
  return expandCrotchRegionChain(chain, item);
}

/**
 * Anal-origin cloth chain: rearGusset first, then forward into crotch (mixing zone).
 * Reclined also hits seat panel / outer seat (tunic/dress).
 */
function analRegionChainForLayer(
  item: Item,
  posture: EncounterPosture
): ClothSoilRegion[] {
  const hugs = garmentHugsCrotch(item);
  let chain: ClothSoilRegion[];
  if (item.slot === 'underwear') {
    if (isRearPosture(posture)) {
      chain =
        posture === 'sideLying'
          ? ['rearGusset', 'seat', 'crotch', 'innerThigh']
          : ['rearGusset', 'seat', 'crotch'];
    } else {
      chain = ['rearGusset', 'crotch'];
    }
  } else if (isRearPosture(posture)) {
    if (!hugs) chain = ['seat'];
    else
      chain =
        posture === 'sideLying'
          ? ['seat', 'crotch', 'innerThigh']
          : ['seat', 'crotch'];
  } else if (!hugs) {
    chain = ['hem'];
  } else {
    chain = ['crotch', 'innerThigh'];
  }
  return expandCrotchRegionChain(chain, item);
}

function getSkinRegionBag(
  unit: DetailedUnit,
  region: SkinDripRegion
): FluidSoilBag {
  const map = unit.lewdStats.dynamic.skinFluidByRegion;
  if (map?.[region]) return normalizeSoilBag(map[region]);
  if (region === 'crotch' && unit.lewdStats.dynamic.crotchSoil) {
    return normalizeSoilBag(unit.lewdStats.dynamic.crotchSoil);
  }
  return emptySoilBag();
}

function getSkinRegionFeel(
  unit: DetailedUnit,
  region: SkinDripRegion
): SkinFilmFeel {
  return unit.lewdStats.dynamic.skinFilmFeelByRegion?.[region] ?? 'running';
}

function setSkinRegionBag(
  unit: DetailedUnit,
  region: SkinDripRegion,
  bag: FluidSoilBag,
  feel?: SkinFilmFeel
): DetailedUnit {
  const prev = { ...(unit.lewdStats.dynamic.skinFluidByRegion ?? {}) };
  prev[region] = bag;
  const feelMap = { ...(unit.lewdStats.dynamic.skinFilmFeelByRegion ?? {}) };
  if (feel) {
    // Tacky wins over running when both contact the same region (cloth wick / undress).
    if (feel === 'tacky' || feelMap[region] !== 'tacky') {
      feelMap[region] = feel;
    }
  }
  const dynamic = {
    ...unit.lewdStats.dynamic,
    skinFluidByRegion: prev,
    skinFilmFeelByRegion: feelMap,
  };
  // Keep legacy crotchSoil mirrored.
  if (region === 'crotch') {
    dynamic.crotchSoil = bag;
  }
  return {
    ...unit,
    lewdStats: { ...unit.lewdStats, dynamic },
  };
}

/**
 * Contact-wick: dampen skin only where cloth just absorbed fluid.
 * Result is tacky/smeared — does not run further under the garment.
 */
export function applyClothContactWick(
  unit: DetailedUnit,
  kind: FluidSoilKind,
  clothRegion: ClothSoilRegion,
  stuck01: number
): DetailedUnit {
  const share = T.cycle.clothSeepage.skinDrip.clothWickToSkinShare;
  const amount01 = stuck01 * share;
  if (!(amount01 > 1e-6)) return unit;
  const skinRegion = clothRegionToSkin(clothRegion);
  if (!skinRegion) return unit;
  const Sk = T.cycle.clothSeepage.skinDrip;
  const bag = getSkinRegionBag(unit, skinRegion);
  const prevScore = skinFilmWetPoints(bag);
  const room01 = Math.max(0, (Sk.filmCapacity - prevScore) / 100);
  const stick = Math.min(amount01, room01);
  if (!(stick > 1e-6)) return unit;
  let next = setSkinRegionBag(
    unit,
    skinRegion,
    applyWetSoil(bag, kind, stick),
    'tacky'
  );
  return recordSoilGrowth(
    next,
    skinSnapKey(skinRegion),
    prevScore,
    skinFilmWetPoints(getSkinRegionBag(next, skinRegion)),
    stick
  );
}

function skinFilmWetPoints(bag: FluidSoilBag): number {
  return SOIL_KINDS.reduce((sum, k) => sum + (bag[k].wet ?? 0), 0);
}

function getAnalVergeBag(unit: DetailedUnit): FluidSoilBag {
  return normalizeSoilBag(unit.lewdStats.dynamic.analVergeWet);
}

function setAnalVergeBag(unit: DetailedUnit, bag: FluidSoilBag): DetailedUnit {
  return {
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      dynamic: {
        ...unit.lewdStats.dynamic,
        analVergeWet: bag,
      },
    },
  };
}

function setOrificeSlick(
  unit: DetailedUnit,
  slick: OrificeSlickById
): DetailedUnit {
  return {
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      dynamic: {
        ...unit.lewdStats.dynamic,
        orificeSlick: slick,
      },
    },
  };
}

/** Deposit verge-dwell soil into anus orificeSlick layers. */
function writeAnusSlickFromVergeDwell(
  unit: DetailedUnit,
  kind: FluidSoilKind,
  stuck01: number
): DetailedUnit {
  const lubeKind = lubricantKindFromSoilKind(kind);
  if (!lubeKind || !(stuck01 > 1e-6)) return unit;
  const prev = unit.lewdStats.dynamic.orificeSlick ?? {};
  const anus = addOrificeSlickLayer(prev.anus, lubeKind, stuck01);
  return setOrificeSlick(unit, { ...prev, anus });
}

/** Idle evaporate for all orifice slick layers. */
export function advanceOrificeSlick(
  unit: DetailedUnit,
  hours: number
): DetailedUnit {
  if (!(hours > 0)) return unit;
  const prev = unit.lewdStats.dynamic.orificeSlick;
  if (!prev) return unit;
  const next: OrificeSlickById = {};
  let any = false;
  for (const orifice of [
    'vagina',
    'anus',
    'mouth',
    'cleavage',
    'thighGap',
  ] as const) {
    const layers = advanceOrificeSlickLayers(prev[orifice], hours);
    if (layers.length) {
      next[orifice] = layers;
      any = true;
    }
  }
  return setOrificeSlick(unit, any ? next : {});
}

/** Wet points currently held at the anal verge pool. */
export function analVergeWetPoints(unit: DetailedUnit): number {
  return skinFilmWetPoints(getAnalVergeBag(unit));
}

export interface AnalVergeDwellResult {
  unit: DetailedUnit;
  /** amount01 that stuck in the verge pool. */
  stuck01: number;
  /** amount01 shed onto seat film from a full verge. */
  overspillToSeat01: number;
  /** amount01 that left the body when seat film was also full (toward the bed). */
  drippedOff01: number;
}

/**
 * Capture a lasting anal-verge pool from seat-trail fluid.
 * Survives runoff past the verge. When the pool is full, rejected dwell
 * bleeds onto seat film; if seat is also full, the rest drips toward the bed.
 */
export function applyAnalVergeDwell(
  unit: DetailedUnit,
  kind: FluidSoilKind,
  seatArrival01: number
): AnalVergeDwellResult {
  const Sk = T.cycle.clothSeepage.skinDrip;
  const amount01 = seatArrival01 * Sk.vergeDwellShare;
  const empty: AnalVergeDwellResult = {
    unit,
    stuck01: 0,
    overspillToSeat01: 0,
    drippedOff01: 0,
  };
  if (!(amount01 > 1e-6)) return empty;

  const bag = getAnalVergeBag(unit);
  const load = skinFilmWetPoints(bag);
  const room01 = Math.max(0, (Sk.vergeCapacity - load) / 100);
  const stick = Math.min(amount01, room01);
  let overspill01 = Math.max(0, amount01 - stick) * Sk.vergeOverspillToSeatShare;

  let next = unit;
  if (stick > 1e-6) {
    const prevScore = load;
    next = setAnalVergeBag(next, applyWetSoil(bag, kind, stick));
    next = recordSoilGrowth(
      next,
      'analVerge',
      prevScore,
      analVergeWetPoints(next),
      stick
    );
    // Passive writer: verge dwell feeds anus orificeSlick.
    next = writeAnusSlickFromVergeDwell(next, kind, stick);
  }

  let overspillToSeat01 = 0;
  let drippedOff01 = 0;
  // Saturated verge sheds onto seat film (running rear trail).
  if (overspill01 > 1e-6) {
    const seatBag = getSkinRegionBag(next, 'seat');
    const seatPrev = skinFilmWetPoints(seatBag);
    const seatRoom01 = Math.max(0, (Sk.filmCapacity - seatPrev) / 100);
    const seatStick = Math.min(overspill01, seatRoom01);
    if (seatStick > 1e-6) {
      next = setSkinRegionBag(
        next,
        'seat',
        applyWetSoil(seatBag, kind, seatStick),
        'running'
      );
      next = recordSoilGrowth(
        next,
        skinSnapKey('seat'),
        seatPrev,
        skinFilmWetPoints(getSkinRegionBag(next, 'seat')),
        seatStick
      );
      overspillToSeat01 = seatStick;
    }
    drippedOff01 = Math.max(0, overspill01 - seatStick);
  }

  return { unit: next, stuck01: stick, overspillToSeat01, drippedOff01 };
}

/** Idle evaporate for the anal-verge pool (Phase D: per-kind vergeEvapMult). */
export function advanceAnalVergeWet(
  unit: DetailedUnit,
  hours: number
): DetailedUnit {
  if (!(hours > 0) || unit.sex !== 'F') return unit;
  const bag = getAnalVergeBag(unit);
  if (skinFilmWetPoints(bag) < 0.15) return unit;
  const Sk = T.cycle.clothSeepage.skinDrip;
  const nextBag = emptySoilBag();
  for (const kind of SOIL_KINDS) {
    const rate =
      Sk.vergeEvaporatePerHour * viscosityForSoilKind(kind).vergeEvapMult;
    const lost = bag[kind].wet * (1 - Math.exp(-rate * hours));
    nextBag[kind] = {
      wet: clamp100(bag[kind].wet - lost),
      dry: bag[kind].dry,
    };
  }
  const prevScore = skinFilmWetPoints(bag);
  const next = setAnalVergeBag(unit, nextBag);
  return recordSoilGrowth(
    next,
    'analVerge',
    prevScore,
    analVergeWetPoints(next),
    0
  );
}

/**
 * Bare-skin free-running film (uncovered skin only).
 * Does not soak into flesh; thin film; will not drench a whole leg.
 * Feel is marked running so idle advance can migrate downhill.
 * Seat-chain deposits also fill anal-verge dwell.
 */
export function applySkinSurfaceDrip(
  unit: DetailedUnit,
  kind: FluidSoilKind,
  amount01: number,
  posture: EncounterPosture = 'standing'
): { unit: DetailedUnit; filmStuck01: number; drippedOff01: number } {
  const Sk = T.cycle.clothSeepage.skinDrip;
  const visc = viscosityForSoilKind(kind);
  let flow = Math.max(0, amount01);
  let filmStuck01 = 0;
  let drippedOff01 = 0;
  if (!(flow > 1e-6)) {
    return { unit, filmStuck01: 0, drippedOff01: 0 };
  }

  const chain = skinRunChain(posture);
  const stickShare = Math.min(0.92, Sk.filmStickShare * visc.stickMult);
  // Stickier kinds shed less per station (inverse of migrate).
  const runoffCap =
    Sk.maxRunoffPerApply01 *
    Math.max(0.35, Math.min(1.6, 1 / Math.max(0.4, visc.stickMult)));

  let next = unit;
  for (const region of chain) {
    if (flow < 1e-6) break;
    const bag = getSkinRegionBag(next, region);
    const prevScore = skinFilmWetPoints(bag);
    const load = prevScore;
    const room01 = Math.max(0, (Sk.filmCapacity - load) / 100);
    const intended = flow * stickShare;
    const stick = Math.min(intended, room01);
    if (stick > 1e-6) {
      const soiled = applyWetSoil(bag, kind, stick);
      next = setSkinRegionBag(next, region, soiled, 'running');
      const nextScore = skinFilmWetPoints(getSkinRegionBag(next, region));
      next = recordSoilGrowth(
        next,
        skinSnapKey(region),
        prevScore,
        nextScore,
        stick
      );
      filmStuck01 += stick;
    }
    // Seat station: dwell from arrival (intended), not only what fit on seat film.
    if (region === 'seat' && intended > 1e-6) {
      const dwell = applyAnalVergeDwell(next, kind, intended);
      next = dwell.unit;
      filmStuck01 += dwell.overspillToSeat01;
      drippedOff01 += dwell.drippedOff01;
    }
    const runoff = Math.min(Math.max(0, flow - stick), runoffCap);
    flow = runoff;
  }

  // Leftover after calf (or end of chain) drips off the body.
  if (flow > 1e-6) {
    drippedOff01 = flow * Sk.dripOffShare;
  }
  return { unit: next, filmStuck01, drippedOff01 };
}

/**
 * Idle skin film: running migrates downhill when uncovered; tacky evaporates in place.
 * While legwear is worn, nothing runs — cloth already held the path.
 */
export function advanceSkinSurfaceDrip(
  unit: DetailedUnit,
  hours: number,
  posture: EncounterPosture = 'standing'
): DetailedUnit {
  if (!(hours > 0) || unit.sex !== 'F') return unit;
  const Sk = T.cycle.clothSeepage.skinDrip;
  const hasLeg = !!getEquippedItem(unit, 'leg');
  let next = advanceAnalVergeWet(unit, hours);
  next = advanceOrificeSlick(next, hours);

  // Tacky (and any film under pants): evaporate in place — no downhill run.
  // Phase D: per-kind tacky evaporate (semen stays tacky longer).
  for (const region of SKIN_DRIP_ORDER) {
    const feel = getSkinRegionFeel(next, region);
    if (!hasLeg && feel === 'running') continue;
    const bag = getSkinRegionBag(next, region);
    if (skinFilmWetPoints(bag) < 0.2) continue;
    const nextBag = emptySoilBag();
    for (const kind of SOIL_KINDS) {
      const tackyEvap =
        1 -
        Math.exp(
          -Sk.tackyEvaporatePerHour *
            viscosityForSoilKind(kind).tackyEvapMult *
            hours
        );
      const lost = bag[kind].wet * tackyEvap;
      nextBag[kind] = {
        wet: clamp100(bag[kind].wet - lost),
        dry: bag[kind].dry,
      };
    }
    next = setSkinRegionBag(next, region, nextBag, feel);
  }

  if (hasLeg) return next;

  // Uncovered: migrate running film down the posture chain (kind-viscosity scaled).
  const chain = skinRunChain(posture);

  for (let i = 0; i < chain.length; i++) {
    const region = chain[i]!;
    if (getSkinRegionFeel(next, region) !== 'running') continue;
    const bag = getSkinRegionBag(next, region);
    const prevScore = skinFilmWetPoints(bag);
    let movedTotal = 0;
    const movedByKind: Partial<Record<FluidSoilKind, number>> = {};
    const nextBag = emptySoilBag();
    for (const kind of SOIL_KINDS) {
      const wet = bag[kind].wet;
      const migrate =
        1 -
        Math.exp(
          -Sk.migratePerHour * viscosityForSoilKind(kind).migrateMult * hours
        );
      const move = wet * migrate;
      nextBag[kind] = {
        wet: clamp100(wet - move),
        dry: bag[kind].dry,
      };
      movedByKind[kind] = move;
      movedTotal += move;
    }
    next = setSkinRegionBag(next, region, nextBag, 'running');
    next = recordSoilGrowth(
      next,
      skinSnapKey(region),
      prevScore,
      skinFilmWetPoints(getSkinRegionBag(next, region)),
      0
    );
    if (movedTotal < 0.2) continue;
    if (i + 1 < chain.length) {
      const dest = chain[i + 1]!;
      const destPrev = skinFilmWetPoints(getSkinRegionBag(next, dest));
      let destBag = getSkinRegionBag(next, dest);
      for (const kind of SOIL_KINDS) {
        const wetPts = movedByKind[kind] ?? 0;
        if (wetPts > 0.01) {
          destBag = applyWetSoil(destBag, kind, wetPts / 100);
        }
      }
      // Downstream of a run stays running unless already tacky.
      next = setSkinRegionBag(next, dest, destBag, 'running');
      next = recordSoilGrowth(
        next,
        skinSnapKey(dest),
        destPrev,
        skinFilmWetPoints(getSkinRegionBag(next, dest)),
        movedTotal / 100
      );
    }
  }
  return next;
}

/**
 * When a wet garment is peeled, leave tacky/smeared damp on skin where cloth was wet.
 * Freshly bared thighs after soaked pants — smear, not a free-running trail.
 */
export function transferGarmentDampToSkin(
  unit: DetailedUnit,
  item: Item
): DetailedUnit {
  const share = T.cycle.clothSeepage.skinDrip.undressTransferShare;
  if (!(share > 0)) return unit;
  const regions: ClothSoilRegion[] = [
    'crotch',
    'crotchCoin',
    'crotchPalm',
    'crotchPanel',
    'rearGusset',
    'seat',
    'innerThigh',
    'hem',
  ];
  let next = unit;
  for (const region of regions) {
    // Prefer band bags; skip legacy crotch when bands present (avoid double wick).
    if (
      region === 'crotch' &&
      CROTCH_BAND_ORDER.some((b) => item.lewdStats.soiledByRegion?.[b])
    ) {
      continue;
    }
    const bag = normalizeSoilBag(soilBagForRegion(item, region));
    const skinRegion = clothRegionToSkin(region);
    if (!skinRegion) continue;
    for (const kind of SOIL_KINDS) {
      const wet01 = (bag[kind].wet ?? 0) / 100;
      const amount01 = wet01 * share;
      if (amount01 < 0.002) continue;
      const Sk = T.cycle.clothSeepage.skinDrip;
      const skinBag = getSkinRegionBag(next, skinRegion);
      const load = skinFilmWetPoints(skinBag);
      const room01 = Math.max(0, (Sk.filmCapacity - load) / 100);
      const stick = Math.min(amount01, room01);
      if (stick > 1e-6) {
        next = setSkinRegionBag(
          next,
          skinRegion,
          applyWetSoil(skinBag, kind, stick),
          'tacky'
        );
      }
    }
  }
  return next;
}

export interface CrotchSeepageResult {
  unit: DetailedUnit;
  layers: SeepageLayerResult[];
  skinAmount01: number;
  /** True when fluid stuck on a layer outside underwear. */
  outerSeep: boolean;
  /** Bare-skin film deposited this apply. */
  skinFilm01: number;
  /** Amount reserved / applied to partner (mounted). */
  partnerDrip01: number;
  partner?: DetailedUnit;
}

/**
 * Shared crotch seepage engine (kind-open).
 * Cloth absorbs by posture; skin under wet cloth is contact-wicked (tacky).
 * Free-running bare-skin trail only when that path is uncovered (no legwear).
 * Mounted reserves a share for partner crotch cloth.
 */
export function applyCrotchFluidSeepage(
  unit: DetailedUnit,
  kind: FluidSoilKind,
  amount01: number,
  opts?: CrotchSeepageOpts
): CrotchSeepageResult {
  const S = T.cycle.clothSeepage;
  const posture = opts?.posture ?? 'standing';
  const semenFromId = kind === 'semen' ? opts?.fromId : undefined;
  let flow = Math.max(0, amount01);
  const layersHit: SeepageLayerResult[] = [];
  let nextUnit = unit;
  let partner = opts?.partner;
  let outerSeep = false;
  let partnerDrip01 = 0;
  let skinFilm01 = 0;

  if (!(flow > 1e-6)) {
    return {
      unit,
      layers: [],
      skinAmount01: 0,
      outerSeep: false,
      skinFilm01: 0,
      partnerDrip01: 0,
      partner,
    };
  }

  const layers = crotchSeepageLayers(unit, posture);
  /** Pants or reclined dress — outer cloth holds runoff (no free skin past it). */
  const hasOuterCloth = layers.some((l) => l.slot !== 'underwear');

  if (layers.length === 0) {
    // Nude / no crotch cloth — mounted partner contact is saturation-gated later;
    // bare trail still runs on skin.
    const skin = applySkinSurfaceDrip(nextUnit, kind, flow, posture);
    let nudeUnit = skin.unit;
    if (semenFromId && skin.filmStuck01 > 1e-6) {
      nudeUnit = addSkinSpermTrace(nudeUnit, 'crotch', semenFromId, skin.filmStuck01);
    }
    return {
      unit: nudeUnit,
      layers: [],
      skinAmount01: skin.filmStuck01,
      outerSeep: false,
      skinFilm01: skin.filmStuck01,
      partnerDrip01,
      partner,
    };
  }

  for (let i = 0; i < layers.length; i++) {
    if (flow < 1e-6) break;
    const item = layers[i]!;
    const isOuter = item.slot !== 'underwear';

    // Mounted overflow→partner is Phase B saturation contact (after underwear fill),
    // not an early share of unsaturated damp.

    const regions = regionChainForLayer(item, posture);
    for (const region of regions) {
      if (flow < 1e-6) break;
      const { stuck, through } = splitLateralAndThrough(
        item,
        flow,
        region,
        kind
      );
      if (stuck > 1e-6) {
        const prevScore = regionSoilScore(item, region);
        applyWetSoilToItemRegion(item, kind, stuck, region);
        if (semenFromId && isSpermTraceClothRegion(region)) {
          addClothSpermTrace(item, region, semenFromId, stuck);
        }
        nextUnit = recordSoilGrowth(
          nextUnit,
          clothSnapKey(item.slot, region),
          prevScore,
          regionSoilScore(item, region),
          stuck
        );
        layersHit.push({
          slot: item.slot,
          name: item.name,
          amount01: stuck,
          region,
        });
        if (isOuter) outerSeep = true;
        // Contact wick under wet cloth; seat stick feeds anal-verge dwell.
        nextUnit = applyClothContactWick(nextUnit, kind, region, stuck);
        skinFilm01 += stuck * S.skinDrip.clothWickToSkinShare;
        if (region === 'seat') {
          nextUnit = applyAnalVergeDwell(nextUnit, kind, stuck).unit;
        }
      }
      flow = through;
    }

    if (isOuter) {
      // Outer pants/dress holds leftover — no free skin runoff past it.
      if (hasOuterCloth) flow = 0;
    } else if (!hasOuterCloth && flow > 1e-6) {
      // Underwear done; no outer cloth → bare trail.
      break;
    }
  }

  // Bare-skin free runoff only when uncovered (panties / nude path).
  let skinAmount01 = skinFilm01;
  if (!hasOuterCloth && flow > 1e-6) {
    const skin = applySkinSurfaceDrip(nextUnit, kind, flow, posture);
    nextUnit = skin.unit;
    skinFilm01 += skin.filmStuck01;
    skinAmount01 = skinFilm01 + skin.drippedOff01;
    if (semenFromId && skin.filmStuck01 > 1e-6) {
      nextUnit = addSkinSpermTrace(
        nextUnit,
        'crotch',
        semenFromId,
        skin.filmStuck01
      );
    }
  }

  // Phase B: saturation-gated contact marks onto self outer + partner garments.
  if (
    !opts?.skipContactTransfer &&
    layers.some((l) => l.slot === 'underwear')
  ) {
    const contact = transferSaturatedClothContact(nextUnit, kind, {
      posture,
      partner,
    });
    nextUnit = contact.unit;
    if (contact.partner) partner = contact.partner;
    if (contact.transferredSelf01 > 1e-6) outerSeep = true;
    partnerDrip01 += contact.transferredPartner01;
    for (const hit of contact.layers) layersHit.push(hit);
  }

  return {
    unit: nextUnit,
    layers: layersHit,
    skinAmount01,
    outerSeep,
    skinFilm01,
    partnerDrip01,
    partner,
  };
}

export interface SaturatedContactOpts {
  posture?: EncounterPosture;
  partner?: DetailedUnit;
  /** Override press amount01; default from saturated band wet. */
  press01?: number;
}

export interface SaturatedContactResult {
  unit: DetailedUnit;
  partner?: DetailedUnit;
  transferredSelf01: number;
  transferredPartner01: number;
  layers: SeepageLayerResult[];
  note: string | null;
}

/**
 * Phase B contact transfer v1: wet-marks from **saturated** crotch bands only
 * onto self outer layer + partner garments. Unsaturated palm can read damp
 * without leaving a mark. Furniture deferred.
 */
export function transferSaturatedClothContact(
  unit: DetailedUnit,
  kind: FluidSoilKind,
  opts?: SaturatedContactOpts
): SaturatedContactResult {
  const B = T.cycle.clothSeepage.crotchBands;
  const posture = opts?.posture ?? 'standing';
  const empty: SaturatedContactResult = {
    unit,
    partner: opts?.partner,
    transferredSelf01: 0,
    transferredPartner01: 0,
    layers: [],
    note: null,
  };
  const underwear = getEquippedItem(unit, 'underwear');
  if (!underwear) return empty;

  // Coin-only saturation still reads as a contained blot — contact marks need
  // palm or panel saturated (unsaturated palm damp leaves no outer/partner mark).
  const palmOrPanelSat =
    isRegionSaturated(underwear, 'crotchPalm') ||
    isRegionSaturated(underwear, 'crotchPanel');
  if (!palmOrPanelSat) return empty;

  let saturatedScore = 0;
  for (const band of CROTCH_BAND_ORDER) {
    if (!isRegionSaturated(underwear, band)) continue;
    const bag = normalizeSoilBag(soilBagForRegion(underwear, band));
    saturatedScore += soilIntensity(bag[kind]);
  }
  if (saturatedScore < B.contactMinSaturatedScore) return empty;

  const press01 =
    opts?.press01 ??
    Math.min(
      B.contactMaxPerApply01,
      (saturatedScore / 100) * B.contactTransferShare
    );
  if (!(press01 > 1e-6)) return empty;

  let nextUnit = unit;
  let partner = opts?.partner;
  const layers: SeepageLayerResult[] = [];
  let transferredSelf01 = 0;
  let transferredPartner01 = 0;

  // Self outer: leg crotch (standing) or seat when reclined dress/pants.
  const outerSlot: ItemSlot =
    isRearPosture(posture) &&
    (() => {
      const shirt = getEquippedItem(unit, 'shirt');
      return !!(shirt && getItemTemplate(shirt.templateId)?.garmentLength);
    })()
      ? 'shirt'
      : 'leg';
  const outerRegion: ClothSoilRegion = isRearPosture(posture)
    ? 'seat'
    : 'crotch';
  const outer = getEquippedItem(unit, outerSlot);
  if (outer) {
    const selfAmt = press01 * (partner ? 0.55 : 1);
    if (selfAmt > 1e-6) {
      const prev = regionSoilScore(outer, outerRegion);
      applyWetSoilToItemRegion(outer, kind, selfAmt, outerRegion);
      nextUnit = recordSoilGrowth(
        nextUnit,
        clothSnapKey(outer.slot, outerRegion),
        prev,
        regionSoilScore(outer, outerRegion),
        selfAmt
      );
      layers.push({
        slot: outer.slot,
        name: outer.name,
        amount01: selfAmt,
        region: outerRegion,
      });
      transferredSelf01 = selfAmt;
    }
  }

  // Partner garments (mounted / explicit partner).
  if (partner) {
    const partnerAmt = press01 * (outer ? 0.45 : 1);
    if (partnerAmt > 0.002) {
      const pResult = applyCrotchFluidSeepage(partner, kind, partnerAmt, {
        posture: 'seated',
        skipContactTransfer: true,
      });
      partner = pResult.unit;
      transferredPartner01 = partnerAmt;
      for (const hit of pResult.layers) layers.push(hit);
    }
  }

  if (!(transferredSelf01 > 0) && !(transferredPartner01 > 0)) return empty;

  const note = [
    transferredSelf01 > 0
      ? `self outer ${transferredSelf01.toFixed(2)}`
      : null,
    transferredPartner01 > 0
      ? `partner ${transferredPartner01.toFixed(2)}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return {
    unit: nextUnit,
    partner,
    transferredSelf01,
    transferredPartner01,
    layers,
    note: note || null,
  };
}

export interface AnalAdjacencyOpts {
  posture?: EncounterPosture;
  partner?: DetailedUnit;
  /** Phase C depositor for semen cloth/skin traces. */
  fromId?: string;
}

export interface AnalAdjacencyResult {
  unit: DetailedUnit;
  layers: SeepageLayerResult[];
  vergeStuck01: number;
  seatSkin01: number;
  skinFilm01: number;
  outerSeep: boolean;
  partnerDrip01: number;
  partner?: DetailedUnit;
}

/**
 * Anal-origin fluid adjacency:
 * anus emission → verge dwell → seat skin → rearGusset → crotch overflow
 * → optional bare perineum; reclined also soils outer seat (pants / tunic / dress).
 */
export function applyAnalFluidAdjacency(
  unit: DetailedUnit,
  kind: FluidSoilKind,
  amount01: number,
  opts?: AnalAdjacencyOpts
): AnalAdjacencyResult {
  const S = T.cycle.clothSeepage;
  const A = S.analAdjacency;
  const posture = opts?.posture ?? 'standing';
  const semenFromId = kind === 'semen' ? opts?.fromId : undefined;
  const empty: AnalAdjacencyResult = {
    unit,
    layers: [],
    vergeStuck01: 0,
    seatSkin01: 0,
    skinFilm01: 0,
    outerSeep: false,
    partnerDrip01: 0,
    partner: opts?.partner,
  };
  if (!(amount01 > 1e-6)) return empty;

  let flow = amount01;
  let nextUnit = unit;
  let partner = opts?.partner;
  const layersHit: SeepageLayerResult[] = [];
  let vergeStuck01 = 0;
  let seatSkin01 = 0;
  let skinFilm01 = 0;
  let outerSeep = false;
  let partnerDrip01 = 0;

  // 1) Verge dwell (canonical anal station).
  const vergeArrival = flow * A.vergeShare;
  if (vergeArrival > 1e-6) {
    const dwell = applyAnalVergeDwell(nextUnit, kind, vergeArrival);
    nextUnit = dwell.unit;
    vergeStuck01 = dwell.stuck01;
    seatSkin01 += dwell.overspillToSeat01;
    skinFilm01 += dwell.overspillToSeat01;
    flow = Math.max(0, flow - vergeArrival);
  }

  // 2) Seat skin film (rear trail / perineum-adjacent).
  const seatAmt = flow * A.seatSkinShare;
  if (seatAmt > 1e-6) {
    const Sk = S.skinDrip;
    const bag = getSkinRegionBag(nextUnit, 'seat');
    const prev = skinFilmWetPoints(bag);
    const room01 = Math.max(0, (Sk.filmCapacity - prev) / 100);
    const stick = Math.min(seatAmt, room01);
    if (stick > 1e-6) {
      nextUnit = setSkinRegionBag(
        nextUnit,
        'seat',
        applyWetSoil(bag, kind, stick),
        'running'
      );
      nextUnit = recordSoilGrowth(
        nextUnit,
        skinSnapKey('seat'),
        prev,
        skinFilmWetPoints(getSkinRegionBag(nextUnit, 'seat')),
        stick
      );
      seatSkin01 += stick;
      skinFilm01 += stick;
      if (semenFromId) {
        nextUnit = addSkinSpermTrace(nextUnit, 'seat', semenFromId, stick);
      }
    }
    flow = Math.max(0, flow - seatAmt) + Math.max(0, seatAmt - stick);
  }

  // 3) Cloth: underwear rearGusset → crotch; outer seat when reclined.
  const layers = crotchSeepageLayers(nextUnit, posture);
  const hasOuterCloth = layers.some((l) => l.slot !== 'underwear');

  if (layers.length === 0) {
    if (posture === 'mounted' && flow > 1e-6) {
      partnerDrip01 = flow * S.partnerDripShareMounted;
      flow = Math.max(0, flow - partnerDrip01);
      if (partner && partnerDrip01 > 0.002) {
        const pResult = applyCrotchFluidSeepage(partner, kind, partnerDrip01, {
          posture: 'seated',
          fromId: semenFromId,
        });
        partner = pResult.unit;
      }
    }
    const skin = applySkinSurfaceDrip(nextUnit, kind, flow, posture);
    let nudeUnit = skin.unit;
    if (semenFromId && skin.filmStuck01 > 1e-6) {
      nudeUnit = addSkinSpermTrace(
        nudeUnit,
        'crotch',
        semenFromId,
        skin.filmStuck01
      );
    }
    return {
      unit: nudeUnit,
      layers: layersHit,
      vergeStuck01,
      seatSkin01,
      skinFilm01: skinFilm01 + skin.filmStuck01,
      outerSeep: false,
      partnerDrip01,
      partner,
    };
  }

  for (let i = 0; i < layers.length; i++) {
    if (flow < 1e-6) break;
    const item = layers[i]!;
    const isOuter = item.slot !== 'underwear';

    if (
      isOuter &&
      posture === 'mounted' &&
      partnerDrip01 <= 0 &&
      flow > 1e-6
    ) {
      partnerDrip01 = flow * S.partnerDripShareMounted;
      flow = Math.max(0, flow - partnerDrip01);
      if (partner && partnerDrip01 > 0.002) {
        const pResult = applyCrotchFluidSeepage(partner, kind, partnerDrip01, {
          posture: 'seated',
          fromId: semenFromId,
        });
        partner = pResult.unit;
      }
    }

    const regions = analRegionChainForLayer(item, posture);
    for (const region of regions) {
      if (flow < 1e-6) break;
      const { stuck, through } = splitLateralAndThrough(
        item,
        flow,
        region,
        kind
      );
      if (stuck > 1e-6) {
        const prevScore = regionSoilScore(item, region);
        applyWetSoilToItemRegion(item, kind, stuck, region);
        if (semenFromId && isSpermTraceClothRegion(region)) {
          addClothSpermTrace(item, region, semenFromId, stuck);
        }
        nextUnit = recordSoilGrowth(
          nextUnit,
          clothSnapKey(item.slot, region),
          prevScore,
          regionSoilScore(item, region),
          stuck
        );
        layersHit.push({
          slot: item.slot,
          name: item.name,
          amount01: stuck,
          region,
        });
        if (isOuter) outerSeep = true;
        nextUnit = applyClothContactWick(nextUnit, kind, region, stuck);
        skinFilm01 += stuck * S.skinDrip.clothWickToSkinShare;
      }
      flow = through;
    }

    if (isOuter) {
      if (hasOuterCloth) flow = 0;
    } else if (!hasOuterCloth && flow > 1e-6) {
      if (posture === 'mounted' && partnerDrip01 <= 0) {
        partnerDrip01 = flow * S.partnerDripShareMounted;
        flow = Math.max(0, flow - partnerDrip01);
        if (partner && partnerDrip01 > 0.002) {
          const pResult = applyCrotchFluidSeepage(partner, kind, partnerDrip01, {
            posture: 'seated',
          });
          partner = pResult.unit;
        }
      }
      break;
    }
  }

  if (!hasOuterCloth && flow > 1e-6) {
    const peri = flow * A.perineumSkinShareWhenBare;
    const rest = Math.max(0, flow - peri);
    if (peri > 1e-6) {
      const bag = getSkinRegionBag(nextUnit, 'crotch');
      const prev = skinFilmWetPoints(bag);
      const Sk = S.skinDrip;
      const room01 = Math.max(0, (Sk.filmCapacity - prev) / 100);
      const stick = Math.min(peri, room01);
      if (stick > 1e-6) {
        nextUnit = setSkinRegionBag(
          nextUnit,
          'crotch',
          applyWetSoil(bag, kind, stick),
          'running'
        );
        skinFilm01 += stick;
        if (semenFromId) {
          nextUnit = addSkinSpermTrace(nextUnit, 'crotch', semenFromId, stick);
        }
      }
      flow = rest + Math.max(0, peri - stick);
    }
    if (flow > 1e-6) {
      const skin = applySkinSurfaceDrip(nextUnit, kind, flow, posture);
      nextUnit = skin.unit;
      skinFilm01 += skin.filmStuck01;
      if (semenFromId && skin.filmStuck01 > 1e-6) {
        nextUnit = addSkinSpermTrace(
          nextUnit,
          'crotch',
          semenFromId,
          skin.filmStuck01
        );
      }
    }
  }

  return {
    unit: nextUnit,
    layers: layersHit,
    vergeStuck01,
    seatSkin01,
    skinFilm01,
    outerSeep,
    partnerDrip01,
    partner,
  };
}

/**
 * Direct deposit onto an outer garment region (e.g. ejaculate on seat / thigh).
 * Does not require underwear overflow — for outer-area male/female emissions.
 */
export function applyDirectGarmentRegionSoil(
  unit: DetailedUnit,
  kind: FluidSoilKind,
  amount01: number,
  region: ClothSoilRegion,
  slot: ItemSlot = 'leg'
): DetailedUnit {
  if (!(amount01 > 1e-6)) return unit;
  const item = getEquippedItem(unit, slot);
  if (item) {
    applyWetSoilToItemRegion(item, kind, amount01, region);
    return unit;
  }
  const crotchSoil = applyWetSoil(
    unit.lewdStats.dynamic.crotchSoil,
    kind,
    amount01
  );
  return {
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      dynamic: { ...unit.lewdStats.dynamic, crotchSoil },
    },
  };
}

/** Direct slot write without seepage (menstrual blood stays underwear-local for now). */
export function applySoilToEquippedCloth(
  unit: DetailedUnit,
  kind: FluidSoilKind,
  amount01: number,
  slot: ItemSlot = 'underwear'
): { unit: DetailedUnit; item: Item | null } {
  const item = getEquippedItem(unit, slot);
  if (item) {
    const soiled = applyWetSoil(item.lewdStats.soiled, kind, amount01);
    item.lewdStats = { ...item.lewdStats, soiled };
    const crotchSoil = applyWetSoil(
      unit.lewdStats.dynamic.crotchSoil,
      kind,
      amount01 * 0.25
    );
    return {
      unit: {
        ...unit,
        lewdStats: {
          ...unit.lewdStats,
          dynamic: { ...unit.lewdStats.dynamic, crotchSoil },
        },
      },
      item,
    };
  }
  const crotchSoil = applyWetSoil(
    unit.lewdStats.dynamic.crotchSoil,
    kind,
    amount01
  );
  return {
    unit: {
      ...unit,
      lewdStats: {
        ...unit.lewdStats,
        dynamic: { ...unit.lewdStats.dynamic, crotchSoil },
      },
    },
    item: null,
  };
}

export interface DischargeSoilResult {
  unit: DetailedUnit;
  partner?: DetailedUnit;
  partnerDrip01: number;
}

export function applyDischargesToRecipientSoil(
  recipient: DetailedUnit,
  discharges: FluidDischargeEvent[],
  recipientIsTarget: boolean,
  opts?: {
    encounterArousal?: number;
    posture?: EncounterPosture;
    partner?: DetailedUnit;
  }
): DischargeSoilResult {
  if (!recipientIsTarget || recipient.sex !== 'F') {
    return { unit: recipient, partner: opts?.partner, partnerDrip01: 0 };
  }
  let unit = recipient;
  let partner = opts?.partner;
  let partnerDrip01 = 0;
  const elevated = isFeminineArousalElevated(unit, opts?.encounterArousal);
  const seepOpts: CrotchSeepageOpts = {
    posture: opts?.posture ?? 'standing',
    partner,
  };
  for (const d of discharges) {
    const kind = soilKindFromDischarge(d.kind);
    if (!kind) continue;
    if (d.kind === 'semen' || d.kind === 'preEjaculate') {
      if (d.fromId === recipient.id) continue;
      // Phase F: swallowed oral volume skips crotch soil (counter owns it).
      if (d.swallowed) continue;
      const r = applyCrotchFluidSeepage(unit, kind, d.volume * 0.85, {
        ...seepOpts,
        partner,
        fromId: d.fromId,
      });
      unit = r.unit;
      if (r.partner) partner = r.partner;
      partnerDrip01 += r.partnerDrip01;
      if (elevated) {
        const a = applyCrotchFluidSeepage(unit, 'arousalFluid', d.volume * 0.28, {
          ...seepOpts,
          partner,
        });
        unit = a.unit;
        if (a.partner) partner = a.partner;
        partnerDrip01 += a.partnerDrip01;
      }
    } else if (d.fromId === recipient.id) {
      if (!(d.volume > 1e-6)) continue;
      if (d.kind === 'femaleEjaculate' || d.kind === 'femaleSquirt') {
        // Stream split: ejaculate → tacky retain+cloth; squirt → mostly cloth runoff.
        const defaults =
          d.kind === 'femaleEjaculate'
            ? T.cycle.femaleClimaxStreams.ejaculate
            : T.cycle.femaleClimaxStreams.squirt;
        const orificeShare = d.orificeShare ?? defaults.orificeShare;
        const clothShare = d.clothShare ?? defaults.clothShare;
        const orificeAmt = d.volume * orificeShare;
        if (orificeAmt > 1e-6) {
          const prev = unit.lewdStats.dynamic.orificeSlick ?? {};
          // Squirt adds little lasting comfort film; still vaginalSecretion kind.
          const vagina = addOrificeSlickLayer(
            prev.vagina,
            'vaginalSecretion',
            orificeAmt
          );
          unit = setOrificeSlick(unit, { ...prev, vagina });
        }
        const clothAmt = d.volume * clothShare;
        if (clothAmt > 1e-6) {
          const r = applyCrotchFluidSeepage(unit, kind, clothAmt, {
            ...seepOpts,
            partner,
          });
          unit = r.unit;
          if (r.partner) partner = r.partner;
          partnerDrip01 += r.partnerDrip01;
        }
        if (d.kind === 'femaleSquirt') {
          unit = drainBladderFromSquirt(unit, d.volume);
        }
      } else {
        const r = applyCrotchFluidSeepage(unit, kind, d.volume * 0.55, {
          ...seepOpts,
          partner,
        });
        unit = r.unit;
        if (r.partner) partner = r.partner;
        partnerDrip01 += r.partnerDrip01;
      }
    }
  }
  return { unit, partner, partnerDrip01 };
}

/**
 * Menstrual blood accrual while mucus is bloody / phase menstrual.
 * Day-curve × menstrualFlowMult; period cloth absorbs first, excess bleedthrough
 * to underwear. Implementation: overworldDischarge.accrueMenstrualBloodCurved.
 */
export function accrueMenstrualBlood(
  unit: DetailedUnit,
  hours: number
): DetailedUnit {
  return accrueMenstrualBloodCurved(unit, hours).unit;
}

/**
 * Idle / Pass Time drip from felt wetness (may exceed readiness into oversat).
 * Intensity scales to wetnessCap so oversat drips faster than “just ready.”
 * Guardrail: avg peak+lust near readiness needs ≥~8h to fill underwear capacity.
 */
export function accrueArousalWetSpotDrip(
  unit: DetailedUnit,
  hours: number,
  opts?: {
    encounterArousal?: number;
    desireMood01?: number;
    posture?: EncounterPosture;
    partner?: DetailedUnit;
  }
): DetailedUnit {
  if (unit.sex !== 'F' || !(hours > 0)) return unit;
  // Lust trickle produces fluid (truth) into orifice + cloth share.
  const trickle = accrueLustSecretionTrickle(unit, hours);
  unit = trickle.unit;
  let cloth01 = trickle.cloth01;

  const D = T.cycle.arousalDrip;
  const cap = T.cycle.wetnessCap;
  const wet = feltWetnessForUnit(unit, {
    encounterArousal: opts?.encounterArousal,
    desireMood01: opts?.desireMood01,
  });
  if (wet && wet.feltWetness >= D.soilFromWetnessThreshold) {
    const intensity =
      (wet.feltWetness - D.soilFromWetnessThreshold) /
      Math.max(0.01, cap - D.soilFromWetnessThreshold);
    cloth01 += D.amountPerHourAtCap * intensity * hours;
  }
  if (cloth01 < 0.002) return unit;
  return applyCrotchFluidSeepage(unit, 'arousalFluid', cloth01, {
    posture: opts?.posture ?? 'standing',
    partner: opts?.partner,
  }).unit;
}

/**
 * Same as accrueArousalWetSpotDrip but also returns partner soil (mounted).
 */
export function accrueArousalWetSpotDripWithPartner(
  unit: DetailedUnit,
  hours: number,
  opts?: {
    encounterArousal?: number;
    desireMood01?: number;
    posture?: EncounterPosture;
    partner?: DetailedUnit;
  }
): { unit: DetailedUnit; partner?: DetailedUnit; partnerDrip01: number } {
  if (unit.sex !== 'F' || !(hours > 0)) {
    return { unit, partner: opts?.partner, partnerDrip01: 0 };
  }
  const trickle = accrueLustSecretionTrickle(unit, hours);
  unit = trickle.unit;
  let amount01 = trickle.cloth01;

  const D = T.cycle.arousalDrip;
  const cap = T.cycle.wetnessCap;
  const wet = feltWetnessForUnit(unit, {
    encounterArousal: opts?.encounterArousal,
    desireMood01: opts?.desireMood01,
  });
  if (wet && wet.feltWetness >= D.soilFromWetnessThreshold) {
    const intensity =
      (wet.feltWetness - D.soilFromWetnessThreshold) /
      Math.max(0.01, cap - D.soilFromWetnessThreshold);
    amount01 += D.amountPerHourAtCap * intensity * hours;
  }
  if (amount01 < 0.002) {
    return { unit, partner: opts?.partner, partnerDrip01: 0 };
  }
  const r = applyCrotchFluidSeepage(unit, 'arousalFluid', amount01, {
    posture: opts?.posture ?? 'standing',
    partner: opts?.partner,
  });
  return {
    unit: r.unit,
    partner: r.partner,
    partnerDrip01: r.partnerDrip01,
  };
}

const VAGINAL_SITES: SpermEntrySite[] = [
  'vaginaDeep',
  'vaginaShallow',
  'labia',
];

/** True when a durable anal plug is stopping leaks. */
export function hasAnalPlugStopper(unit: DetailedUnit): boolean {
  return !!unit.lewdStats.dynamic.analPlug;
}

/**
 * Retained semen in tract slowly leaks onto cloth while dressed.
 * Vaginal → crotch seepage. Anal → anal adjacency (rearGusset path).
 * Durable analPlug zeros anal leak until removal surge / post-plug trickle.
 */
export function accrueRetainedSemenLeak(
  unit: DetailedUnit,
  hours: number,
  opts?: { posture?: EncounterPosture; partner?: DetailedUnit }
): DetailedUnit {
  if (unit.sex !== 'F' || !(hours > 0)) return unit;
  const cohorts = unit.lewdStats.dynamic.spermCohorts;
  if (!cohorts?.length) return unit;
  const S = T.cycle.clothSeepage;
  const seepOpts: CrotchSeepageOpts = {
    posture: opts?.posture ?? 'standing',
    partner: opts?.partner,
  };

  let vaginalVol = 0;
  let analVol = 0;
  /** Dominant fromId by volume for trace writers. */
  const vaginalByFrom = new Map<string, number>();
  const analByFrom = new Map<string, number>();
  for (const c of cohorts) {
    if (VAGINAL_SITES.includes(c.entrySite)) {
      vaginalVol += c.volume;
      vaginalByFrom.set(c.fromId, (vaginalByFrom.get(c.fromId) ?? 0) + c.volume);
    } else if (c.entrySite === 'anus') {
      analVol += c.volume;
      analByFrom.set(c.fromId, (analByFrom.get(c.fromId) ?? 0) + c.volume);
    }
    // perineum splash is already external — skip tract leak
  }

  const dominantFrom = (map: Map<string, number>): string | undefined => {
    let bestId: string | undefined;
    let best = 0;
    for (const [id, vol] of map) {
      if (vol > best) {
        best = vol;
        bestId = id;
      }
    }
    return bestId;
  };

  let next = unit;
  const vaginalLeak = vaginalVol * S.vaginalSemenLeakPerHour * hours;
  if (vaginalLeak >= 0.002) {
    next = applyCrotchFluidSeepage(next, 'semen', vaginalLeak, {
      ...seepOpts,
      fromId: dominantFrom(vaginalByFrom),
    }).unit;
  }
  if (!hasAnalPlugStopper(next) && analVol > 0) {
    const analLeak = analVol * S.analSemenLeakPerHour * hours;
    if (analLeak >= 0.002) {
      next = applyAnalFluidAdjacency(next, 'semen', analLeak, {
        posture: seepOpts.posture,
        partner: seepOpts.partner,
        fromId: dominantFrom(analByFrom),
      }).unit;
    }
  }
  return next;
}

function analCohortVolume(unit: DetailedUnit): number {
  const cohorts = unit.lewdStats.dynamic.spermCohorts;
  if (!cohorts?.length) return 0;
  let vol = 0;
  for (const c of cohorts) {
    if (c.entrySite === 'anus') vol += c.volume;
  }
  return vol;
}

function dominantAnalFromId(unit: DetailedUnit): string | undefined {
  const cohorts = unit.lewdStats.dynamic.spermCohorts;
  if (!cohorts?.length) return undefined;
  let bestId: string | undefined;
  let best = 0;
  for (const c of cohorts) {
    if (c.entrySite !== 'anus') continue;
    if (c.volume > best) {
      best = c.volume;
      bestId = c.fromId;
    }
  }
  return bestId;
}

/** Reduce anus cohort volumes proportionally after a surge / emission. */
function reduceAnalCohortVolume(
  unit: DetailedUnit,
  removedVolume: number
): DetailedUnit {
  if (!(removedVolume > 1e-6)) return unit;
  const cohorts = unit.lewdStats.dynamic.spermCohorts;
  if (!cohorts?.length) return unit;
  let analVol = 0;
  for (const c of cohorts) {
    if (c.entrySite === 'anus') analVol += c.volume;
  }
  if (!(analVol > 1e-6)) return unit;
  const keep = Math.max(0, 1 - removedVolume / analVol);
  const next = cohorts
    .map((c) => {
      if (c.entrySite !== 'anus') return c;
      const volume = c.volume * keep;
      if (volume < 0.04) return null;
      return { ...c, volume };
    })
    .filter((c): c is NonNullable<typeof c> => c != null);
  return {
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      dynamic: { ...unit.lewdStats.dynamic, spermCohorts: next },
    },
  };
}

export interface RemoveAnalPlugOpts {
  posture?: EncounterPosture;
  partner?: DetailedUnit;
  /**
   * handsKnees chest-down open (back arched down, knees apart).
   * Gravity retains — surge is negligible.
   */
  hkChestDownOpen?: boolean;
  /** Dilation at removal (defaults from encounter play or plug seed). */
  dilation01?: number;
  stretchFatigue01?: number;
  /** Deterministic late-emission due hours (tests); else randomized in band. */
  lateEmissionDueHours?: number;
  rng?: () => number;
}

export interface RemoveAnalPlugResult {
  unit: DetailedUnit;
  surged01: number;
  residual01: number;
  surgeSuppressed: boolean;
  note: string;
  layers: SeepageLayerResult[];
}

/**
 * Remove durable anal plug: surge residual unless HK chest-down open.
 * Small load → full surge; large → partial + analPostPlugLeak (trickle + late emission).
 */
export function removeAnalPlug(
  unit: DetailedUnit,
  opts?: RemoveAnalPlugOpts
): RemoveAnalPlugResult {
  const P = T.cycle.clothSeepage.analPlug;
  const posture = opts?.posture ?? 'standing';
  const plug = unit.lewdStats.dynamic.analPlug;
  const empty: RemoveAnalPlugResult = {
    unit,
    surged01: 0,
    residual01: 0,
    surgeSuppressed: false,
    note: 'no plug',
    layers: [],
  };
  if (!plug) return empty;

  const analVol = analCohortVolume(unit);
  const rng = opts?.rng ?? Math.random;
  const surgeSuppressed =
    posture === 'handsKnees' && !!opts?.hkChestDownOpen;
  const small = analVol <= P.smallLoadVolumeMax;
  let surgeShare: number = small ? P.surgeShareSmall : P.surgeShareLarge;
  if (surgeSuppressed) surgeShare = P.hkChestDownSurgeShare;

  const surged01 = analVol * surgeShare;
  let next = unit;
  let layers: SeepageLayerResult[] = [];
  if (surged01 >= 0.002) {
    const adj = applyAnalFluidAdjacency(next, 'semen', surged01, {
      posture,
      partner: opts?.partner,
      fromId: dominantAnalFromId(next),
    });
    next = adj.unit;
    layers = adj.layers;
    next = reduceAnalCohortVolume(next, surged01);
  }

  const residual01 = Math.max(0, analVol - surged01);
  const dilation01 = Math.max(
    0,
    Math.min(1, opts?.dilation01 ?? 0.55)
  );
  const stretchFatigue01 = Math.max(
    0,
    Math.min(1, opts?.stretchFatigue01 ?? 0)
  );

  let lateDue =
    opts?.lateEmissionDueHours ??
    P.lateEmissionMinHours +
      rng() * (P.lateEmissionMaxHours - P.lateEmissionMinHours);
  lateDue = Math.max(
    P.lateEmissionMinHours * 0.5,
    lateDue - stretchFatigue01 * P.lateEmissionFatigueBiasHours
  );

  const clearPlug = {
    ...next.lewdStats.dynamic,
    analPlug: null,
    analPostPlugLeak:
      residual01 >= 0.05 && !surgeSuppressed
        ? {
            residualVolume01: residual01,
            dilation01AtRemoval: dilation01,
            hoursSinceRemoval: 0,
            lateEmissionDueHours: lateDue,
            lateEmissionDone: false,
            stretchFatigue01,
          }
        : residual01 >= 0.05 && surgeSuppressed
          ? {
              // Retained by gravity — still schedule trickle/emission when they rise.
              residualVolume01: residual01,
              dilation01AtRemoval: dilation01,
              hoursSinceRemoval: 0,
              lateEmissionDueHours: lateDue,
              lateEmissionDone: false,
              stretchFatigue01,
            }
          : null,
  };

  next = {
    ...next,
    lewdStats: {
      ...next.lewdStats,
      dynamic: clearPlug,
    },
  };

  const note = surgeSuppressed
    ? `plug removed · chest-down open retains (${surged01.toFixed(2)} seep)`
    : small
      ? `plug removed · full surge ${surged01.toFixed(2)}`
      : `plug removed · partial surge ${surged01.toFixed(2)} · residual ${residual01.toFixed(2)}`;

  return {
    unit: next,
    surged01,
    residual01,
    surgeSuppressed,
    note,
    layers,
  };
}

export interface AdvanceAnalPostPlugLeakResult {
  unit: DetailedUnit;
  trickled01: number;
  lateEmitted01: number;
  note: string | null;
}

/**
 * Pass-Time: recovery trickle while dilation fades, then one late wet anal emission.
 */
export function advanceAnalPostPlugLeak(
  unit: DetailedUnit,
  hours: number,
  opts?: { posture?: EncounterPosture; partner?: DetailedUnit }
): AdvanceAnalPostPlugLeakResult {
  const empty: AdvanceAnalPostPlugLeakResult = {
    unit,
    trickled01: 0,
    lateEmitted01: 0,
    note: null,
  };
  if (unit.sex !== 'F' || !(hours > 0)) return empty;
  const state = unit.lewdStats.dynamic.analPostPlugLeak;
  if (!state || state.residualVolume01 < 0.04) {
    if (state) {
      return {
        unit: {
          ...unit,
          lewdStats: {
            ...unit.lewdStats,
            dynamic: { ...unit.lewdStats.dynamic, analPostPlugLeak: null },
          },
        },
        trickled01: 0,
        lateEmitted01: 0,
        note: null,
      };
    }
    return empty;
  }
  // Plugged again — pause post-leak until next removal.
  if (hasAnalPlugStopper(unit)) return empty;

  const P = T.cycle.clothSeepage.analPlug;
  const posture = opts?.posture ?? 'standing';
  let residual = state.residualVolume01;
  let dil = Math.max(
    0,
    state.dilation01AtRemoval - P.postRemovalDilationFadePerHour * hours
  );
  const hoursSince = state.hoursSinceRemoval + hours;
  let next = unit;
  let trickled01 = 0;
  let lateEmitted01 = 0;
  let note: string | null = null;

  // Recovery trickle while still somewhat open.
  const dilGate = Math.max(dil, state.dilation01AtRemoval * 0.35);
  if (dilGate > 0.08 && residual > 0.04) {
    const trickle = Math.min(
      residual,
      residual * P.recoveryTricklePerHourAtOpen * dilGate * hours
    );
    if (trickle >= 0.002) {
      const adj = applyAnalFluidAdjacency(next, 'semen', trickle, {
        posture,
        partner: opts?.partner,
        fromId: dominantAnalFromId(next),
      });
      next = adj.unit;
      next = reduceAnalCohortVolume(next, trickle);
      residual = Math.max(0, residual - trickle);
      trickled01 = trickle;
    }
  }

  let lateDone = !!state.lateEmissionDone;
  if (
    !lateDone &&
    hoursSince + 1e-6 >= state.lateEmissionDueHours &&
    residual >= 0.05
  ) {
    const emit = residual * P.lateEmissionVolumeShare;
    if (emit >= 0.002) {
      const adj = applyAnalFluidAdjacency(next, 'semen', emit, {
        posture,
        partner: opts?.partner,
        fromId: dominantAnalFromId(next),
      });
      next = adj.unit;
      next = reduceAnalCohortVolume(next, emit);
      residual = Math.max(0, residual - emit);
      lateEmitted01 = emit;
      lateDone = true;
      note = `wet anal emission ${emit.toFixed(2)}`;
    }
  }

  const clear =
    residual < 0.04 && (lateDone || hoursSince > P.lateEmissionMaxHours + 0.5);

  next = {
    ...next,
    lewdStats: {
      ...next.lewdStats,
      dynamic: {
        ...next.lewdStats.dynamic,
        analPostPlugLeak: clear
          ? null
          : {
              residualVolume01: residual,
              dilation01AtRemoval: dil,
              hoursSinceRemoval: hoursSince,
              lateEmissionDueHours: state.lateEmissionDueHours,
              lateEmissionDone: lateDone,
              stretchFatigue01: state.stretchFatigue01,
            },
      },
    },
  };

  return { unit: next, trickled01, lateEmitted01, note };
}

function dryItemRegions(item: Item, hours: number): void {
  const soiled = item.lewdStats.soiled
    ? drySoilBag(item.lewdStats.soiled, hours)
    : undefined;
  const prev = item.lewdStats.soiledByRegion;
  let soiledByRegion: FluidSoilByRegion | undefined;
  if (prev) {
    soiledByRegion = {};
    for (const key of Object.keys(prev) as ClothSoilRegion[]) {
      soiledByRegion[key] = drySoilBag(prev[key], hours);
    }
  }
  item.lewdStats = {
    ...item.lewdStats,
    ...(soiled ? { soiled } : {}),
    ...(soiledByRegion ? { soiledByRegion } : {}),
  };
  // Prefer band sum mirror when Phase B bands exist.
  if (
    soiledByRegion &&
    CROTCH_BAND_ORDER.some((b) => soiledByRegion![b])
  ) {
    mirrorLegacyCrotchFromBands(item);
  } else if (soiledByRegion?.crotch) {
    item.lewdStats.soiled = normalizeSoilBag(soiledByRegion.crotch);
  }
}

export function dryUnitAndUnderwearSoil(
  unit: DetailedUnit,
  hours: number
): DetailedUnit {
  if (!(hours > 0)) return unit;
  for (const slot of CROTCH_SEEPAGE_SLOTS) {
    const item = getEquippedItem(unit, slot);
    if (item && (item.lewdStats.soiled || item.lewdStats.soiledByRegion)) {
      dryItemRegions(item, hours);
    }
  }
  // Skin film does not soak in — light surface evaporate only (no wet→dry cloth soak).
  // Phase D: kind tackyEvapMult scales this residual path too.
  const map = unit.lewdStats.dynamic.skinFluidByRegion;
  let skinFluidByRegion = map ? { ...map } : undefined;
  let crotchSoil = drySoilBag(unit.lewdStats.dynamic.crotchSoil, hours);
  if (skinFluidByRegion) {
    for (const region of SKIN_DRIP_ORDER) {
      const bag = normalizeSoilBag(skinFluidByRegion[region]);
      const nextBag = emptySoilBag();
      for (const kind of SOIL_KINDS) {
        const evaporate =
          1 -
          Math.exp(
            -0.45 * viscosityForSoilKind(kind).tackyEvapMult * hours
          );
        const lost = bag[kind].wet * evaporate;
        nextBag[kind] = {
          wet: clamp100(bag[kind].wet - lost),
          dry: bag[kind].dry, // faint residue only if already set
        };
      }
      skinFluidByRegion[region] = nextBag;
    }
    crotchSoil = normalizeSoilBag(skinFluidByRegion.crotch);
  }
  // Period cloth dries in place (change-out / laundry beats later).
  let periodCloth = unit.lewdStats.dynamic.periodCloth;
  if (periodCloth?.soiled) {
    const soiled = drySoilBag(periodCloth.soiled, hours);
    const absorbed01 = Math.max(
      bagIntensity(soiled, 'blood') +
        bagIntensity(soiled, 'vaginalDischarge') * 0.5,
      0
    );
    periodCloth = { ...periodCloth, soiled, absorbed01 };
  }
  return {
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      dynamic: {
        ...unit.lewdStats.dynamic,
        crotchSoil,
        ...(skinFluidByRegion ? { skinFluidByRegion } : {}),
        ...(periodCloth ? { periodCloth } : {}),
      },
    },
  };
}

/** Clear underwear soil only. */
export function launderUnderwear(unit: DetailedUnit): DetailedUnit {
  const item = getEquippedItem(unit, 'underwear');
  if (item) {
    item.lewdStats = {
      ...item.lewdStats,
      soiled: clearSoilBag(),
      soiledByRegion: undefined,
    };
    clearItemSpermTraces(item);
  }
  return unit;
}

/**
 * Lab instant-clean for all crotch seepage layers + skin.
 * Production: washing is a social task per soiled garment.
 */
export function launderCrotchLayers(unit: DetailedUnit): DetailedUnit {
  for (const slot of CROTCH_SEEPAGE_SLOTS) {
    const item = getEquippedItem(unit, slot);
    if (item) {
      item.lewdStats = {
        ...item.lewdStats,
        soiled: clearSoilBag(),
        soiledByRegion: undefined,
      };
      clearItemSpermTraces(item);
    }
  }
  return clearUnitSkinSpermTraces({
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      dynamic: {
        ...unit.lewdStats.dynamic,
        crotchSoil: clearSoilBag(),
        skinFluidByRegion: undefined,
        skinFilmFeelByRegion: undefined,
        soilScoreSnap: undefined,
        soilGrowthRate: undefined,
        analVergeWet: undefined,
        orificeSlick: undefined,
      },
    },
  });
}

export function batheClearSkinSoil(unit: DetailedUnit): DetailedUnit {
  return clearUnitSkinSpermTraces({
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      dynamic: {
        ...unit.lewdStats.dynamic,
        crotchSoil: clearSoilBag(),
        skinFluidByRegion: undefined,
        skinFilmFeelByRegion: undefined,
        soilScoreSnap: undefined,
        soilGrowthRate: undefined,
        analVergeWet: undefined,
        orificeSlick: undefined,
      },
    },
  });
}

export interface RegionWetCue {
  region: ClothSoilRegion;
  /** Legacy WetPatchSize band for thresholds. Prefer label. */
  size: WetPatchSize;
  /** Accumulation phrase: pinprick/coin… or hint of discoloration… */
  label: string;
  /** Growth-rate flavor for narrative. */
  rate: WetGrowthRate;
  rateLabel: string;
  /** Optional narrative combining accumulation + rate. */
  narrative: string;
  score: number;
}

export interface SkinFilmCue {
  region: SkinDripRegion;
  size: WetPatchSize;
  feel: SkinFilmFeel;
  /** Accumulation / form phrase for short cues. */
  label: string;
  rate: WetGrowthRate;
  rateLabel: string;
  /** Reach range label when running (thigh or seat). */
  rangeLabel?: string;
  narrative: string;
  score: number;
}

export interface SoilCues {
  soiledPanty: boolean;
  soiledPeriodCloth: boolean;
  visibleResidue: boolean;
  wantsBath: boolean;
  /** Fluid reached leg / outer crotch layer. */
  outerSeep: boolean;
  /** Legwear region patch sizes (crotch / seat / innerThigh / rearGusset). */
  legRegions: RegionWetCue[];
  /** Underwear rearGusset / seat cues (anal adjacency + supine seat-up). */
  underwearRegions: RegionWetCue[];
  /** Bare-skin surface film trail (does not soak in). */
  skinRegions: SkinFilmCue[];
  /** Combined narrative flavor lines (cloth stains + skin runs). */
  narratives: string[];
  /**
   * Lasting anal-verge pool has meaningful wetness (prefer over transient seat range).
   * Passive feeder into orificeSlick.anus; comfort reads the orifice blend.
   */
  analVergeWet: boolean;
  /** Soft 0–1 from verge pool score vs vergeCapacity. */
  analVergeWet01: number;
  /** Short cue / narrative for the verge pool. */
  analVergeLabel: string | null;
  /** Anus orificeSlick blend (fed by verge dwell for now). */
  anusSlick: OrificeSlickReport | null;
  /** Vagina orificeSlick blend (arousal-gated secretion + climax). */
  vaginaSlick: OrificeSlickReport | null;
  summary: string;
  /** Quantified crotch dampness + flavor (arousal / semen). */
  wetness: UnderwearWetnessReport;
}

function regionWhereLabel(region: ClothSoilRegion): string {
  if (region === 'seat') return 'seat';
  if (region === 'innerThigh') return 'inner thigh';
  if (region === 'rearGusset') return 'rear gusset';
  if (region === 'hem') return 'hem';
  if (region === 'crotchCoin') return 'coin blot';
  if (region === 'crotchPalm') return 'palm blot';
  if (region === 'crotchPanel') return 'panel';
  return 'crotch';
}

function legRegionCues(
  unit: DetailedUnit,
  leg: Item | undefined
): RegionWetCue[] {
  if (!leg) return [];
  const regions: ClothSoilRegion[] = ['crotch', 'seat', 'innerThigh', 'rearGusset'];
  const out: RegionWetCue[] = [];
  for (const region of regions) {
    const score = regionSoilScore(leg, region);
    const size = sizeFromWetScore(score);
    if (size === 'none') continue;
    const rate = growthRateForKey(unit, clothSnapKey('leg', region));
    const where = regionWhereLabel(region);
    const label = legRegionWetLabel(region, score);
    const narrative =
      region === 'crotch'
        ? ''
        : narrateClothStain({
            where,
            score,
            rate,
            garmentName: leg.name,
          });
    out.push({
      region,
      size,
      label,
      rate,
      rateLabel: growthRateLabel(rate),
      narrative,
      score,
    });
  }
  return out;
}

/** Underwear band / rearGusset / seat cues (Phase B bands + anal adjacency). */
function underwearRegionCues(
  unit: DetailedUnit,
  underwear: Item | undefined
): RegionWetCue[] {
  if (!underwear) return [];
  const regions: ClothSoilRegion[] = [
    'crotchCoin',
    'crotchPalm',
    'crotchPanel',
    'rearGusset',
    'seat',
  ];
  const out: RegionWetCue[] = [];
  for (const region of regions) {
    const score = regionSoilScore(underwear, region);
    const size = sizeFromWetScore(score);
    if (size === 'none') continue;
    const rate = growthRateForKey(unit, clothSnapKey('underwear', region));
    const where = regionWhereLabel(region);
    const label = legRegionWetLabel(region, score);
    const sat =
      isCrotchBandRegion(region) && isRegionSaturated(underwear, region)
        ? ' · saturated'
        : '';
    out.push({
      region,
      size,
      label: `${label}${sat}`,
      rate,
      rateLabel: growthRateLabel(rate),
      narrative: narrateClothStain({
        where,
        score,
        rate,
        garmentName: underwear.name,
      }),
      score,
    });
  }
  return out;
}

function skinFilmCues(
  unit: DetailedUnit,
  posture: EncounterPosture
): SkinFilmCue[] {
  const out: SkinFilmCue[] = [];
  const contents = fluidContentsWord(unit);
  const thighScore = skinFilmWetPoints(getSkinRegionBag(unit, 'thighInner'));
  const calfScore = skinFilmWetPoints(getSkinRegionBag(unit, 'calf'));
  const seatScore = skinFilmWetPoints(getSkinRegionBag(unit, 'seat'));
  const thighRange = bareThighRangeFromRegions(
    { thighInner: thighScore, calf: calfScore },
    posture
  );
  const seatRange = bareSeatRangeFromScore(seatScore);

  let wroteThighNarrative = false;

  for (const region of SKIN_DRIP_ORDER) {
    const bag = getSkinRegionBag(unit, region);
    const score = skinFilmWetPoints(bag);
    const size = sizeFromWetScore(score);
    if (size === 'none') continue;
    const feel = getSkinRegionFeel(unit, region);
    const rate = growthRateForKey(unit, skinSnapKey(region));
    const label = skinRegionWetLabel(feel, score);
    let rangeLabel: string | undefined;
    let narrative = '';

    if (feel === 'tacky') {
      narrative = `${label} on ${skinRegionWhere(region)}`;
    } else if (region === 'seat') {
      rangeLabel =
        seatRange === 'none' ? undefined : bareSeatRangeLabel(seatRange);
      narrative = narrateBareSeatRun({
        form: bareSkinFormFromScore(seatScore),
        range: seatRange,
        rate,
        contents,
      });
    } else if (region === 'thighInner' || region === 'calf') {
      if (!wroteThighNarrative && thighRange !== 'none') {
        rangeLabel = bareSkinRangeLabel(thighRange);
        narrative = narrateBareThighRun({
          form: bareSkinFormFromScore(Math.max(thighScore, calfScore)),
          range: thighRange,
          rate,
          contents,
        });
        wroteThighNarrative = true;
      }
    } else {
      narrative = `${label} at the crotch`;
    }

    out.push({
      region,
      size,
      feel,
      label,
      rate,
      rateLabel: growthRateLabel(rate),
      rangeLabel,
      narrative,
      score,
    });
  }
  return out;
}

function skinRegionWhere(region: SkinDripRegion): string {
  if (region === 'thighInner') return 'inner thigh';
  if (region === 'calf') return 'calf';
  if (region === 'seat') return 'seat';
  return 'crotch';
}

export function deriveSoilCues(
  unit: DetailedUnit,
  opts?: { posture?: EncounterPosture }
): SoilCues {
  const underwear = getEquippedItem(unit, 'underwear');
  const leg = getEquippedItem(unit, 'leg');
  const cloth = normalizeSoilBag(
    underwear ? soilBagForRegion(underwear, 'crotch') : undefined
  );
  const legSoil = normalizeSoilBag(
    leg ? soilBagForRegion(leg, 'crotch') : undefined
  );
  const skin = normalizeSoilBag(unit.lewdStats.dynamic.crotchSoil);
  const wetness = describeUnderwearWetness(unit);
  const posture = opts?.posture ?? 'standing';
  const legRegions = legRegionCues(unit, leg);
  const underwearRegions = underwearRegionCues(unit, underwear);
  const skinRegions = skinFilmCues(unit, posture);

  const pantySemen = soilIntensity(cloth.semen);
  const pantyBlood = soilIntensity(cloth.blood);
  const pantyDischarge =
    soilIntensity(cloth.vaginalDischarge) + soilIntensity(cloth.arousalFluid);
  const skinTotal =
    totalSoilScore(skin) +
    skinRegions.reduce((sum, r) => sum + r.score, 0);
  const clothWet =
    cloth.semen.wet +
    cloth.blood.wet +
    cloth.vaginalDischarge.wet +
    cloth.arousalFluid.wet;
  const clothDry =
    cloth.semen.dry +
    cloth.blood.dry +
    cloth.vaginalDischarge.dry +
    cloth.arousalFluid.dry;

  const legWet =
    legSoil.semen.wet +
    legSoil.arousalFluid.wet +
    legSoil.vaginalDischarge.wet +
    legSoil.urine.wet;
  const legScore =
    soilIntensity(legSoil.semen) +
    soilIntensity(legSoil.arousalFluid) +
    soilIntensity(legSoil.vaginalDischarge) +
    soilIntensity(legSoil.urine);
  const outerSeep =
    legRegions.length > 0 || legScore >= 4 || legWet >= 3;

  const pantyUrine = soilIntensity(cloth.urine);
  const soiledPanty = pantySemen + pantyBlood + pantyDischarge + pantyUrine >= 12;
  const soiledPeriodCloth = pantyBlood >= 18;
  const visibleResidue = clothDry >= 15 && clothWet < clothDry;
  const wantsBath =
    skinTotal >= 10 ||
    clothWet >= 20 ||
    pantyBlood >= 25 ||
    pantySemen >= 22 ||
    pantyUrine >= 18 ||
    outerSeep ||
    skinRegions.length > 0;

  const bits: string[] = [];
  if (soiledPeriodCloth) bits.push('period cloth soiled');
  else if (pantyBlood >= 8) {
    bits.push(cloth.blood.dry >= cloth.blood.wet ? 'dried blood on cloth' : 'blood on underwear');
  }
  if (wetness.size !== 'none') {
    bits.push(wetness.label);
  }
  for (const r of underwearRegions) {
    const where = regionWhereLabel(r.region);
    const rateBit =
      r.rate !== 'clearlyEstablished'
        ? ` (${r.rateLabel})`
        : ' (established)';
    bits.push(`${underwear?.name ?? 'panty'} ${where} ${r.label}${rateBit}`);
  }
  for (const r of legRegions) {
    const where = regionWhereLabel(r.region);
    const rateBit =
      r.region !== 'crotch' && r.rate !== 'clearlyEstablished'
        ? ` (${r.rateLabel})`
        : r.region !== 'crotch' && r.rate === 'clearlyEstablished'
          ? ' (established)'
          : '';
    bits.push(`${leg?.name ?? 'leg'} ${where} ${r.label}${rateBit}`);
  }
  if (outerSeep && legRegions.length === 0) {
    bits.push(leg ? `seeped through ${leg.name}` : 'outer seep');
  }
  for (const r of skinRegions) {
    if (r.feel === 'tacky') {
      bits.push(`skin ${skinRegionWhere(r.region)} smear ${r.label}`);
    } else if (r.rangeLabel) {
      bits.push(`skin ${r.label} ${r.rangeLabel}`);
    } else if (r.narrative) {
      // thigh/calf companion rows without their own range — skip duplicate
      if (r.region === 'calf' && !r.rangeLabel) continue;
      bits.push(`skin ${skinRegionWhere(r.region)} flow ${r.label}`);
    } else if (r.region === 'crotch') {
      bits.push(`skin crotch flow ${r.label}`);
    }
  }
  if (posture !== 'standing') {
    bits.push(posture);
  }
  if (wantsBath) bits.push('wants a bath');

  const narratives = [
    ...underwearRegions.map((r) => r.narrative).filter(Boolean),
    ...legRegions.map((r) => r.narrative).filter(Boolean),
    ...skinRegions.map((r) => r.narrative).filter(Boolean),
  ];

  const vergeScore = analVergeWetPoints(unit);
  const vergeCap = T.cycle.clothSeepage.skinDrip.vergeCapacity;
  const analVergeWet01 = Math.max(
    0,
    Math.min(1, vergeScore / Math.max(1, vergeCap))
  );
  const analVergeWet = vergeScore >= 3.5;
  const vergeRate = growthRateForKey(unit, 'analVerge');
  let analVergeLabel: string | null = null;
  if (analVergeWet) {
    const form = bareSkinFormFromScore(vergeScore);
    const formLabel = form === 'none' ? 'slick' : bareSkinFormLabel(form);
    if (vergeRate === 'clearlyEstablished') {
      analVergeLabel = `a clearly established ${formLabel} at the anal verge`;
    } else {
      const pace =
        vergeRate === 'slowlyCreeping'
          ? 'slowly'
          : vergeRate === 'swiftlyBlossoming'
            ? 'swiftly'
            : 'steadily';
      analVergeLabel = `a ${formLabel} of wetness ${pace} wetting the anal verge`;
    }
    bits.push(`verge ${formLabel}`);
    narratives.push(analVergeLabel);
  } else {
    // Transient seat-range only if pool empty but trail just kissed the verge.
    const seatScore = skinFilmWetPoints(getSkinRegionBag(unit, 'seat'));
    const seatRange = bareSeatRangeFromScore(seatScore);
    if (seatTrailWetsAnalVerge(seatRange)) {
      analVergeLabel = 'seat trail at the anal verge (no dwell yet)';
    }
  }

  const anusSlickReport = describeOrificeSlick(
    'anus',
    unit.lewdStats.dynamic.orificeSlick?.anus
  );
  const anusSlick =
    anusSlickReport.wet01 >= 0.02 ? anusSlickReport : null;
  if (anusSlick) {
    bits.push(`anus slick ${anusSlick.label.replace(/^anus\s+/, '')}`);
    if (anusSlick.flavor) narratives.push(anusSlick.flavor);
  }

  const vaginaSlickReport = describeOrificeSlick(
    'vagina',
    unit.lewdStats.dynamic.orificeSlick?.vagina
  );
  const vaginaSlick =
    vaginaSlickReport.wet01 >= 0.02 ? vaginaSlickReport : null;
  if (vaginaSlick) {
    bits.push(`vagina slick ${vaginaSlick.label.replace(/^vagina\s+/, '')}`);
    if (vaginaSlick.flavor) narratives.push(vaginaSlick.flavor);
  }

  return {
    soiledPanty,
    soiledPeriodCloth,
    visibleResidue,
    wantsBath,
    outerSeep,
    legRegions,
    underwearRegions,
    skinRegions,
    narratives,
    analVergeWet,
    analVergeWet01,
    analVergeLabel,
    anusSlick,
    vaginaSlick,
    summary: bits.length ? bits.join(' · ') : 'clean',
    wetness,
  };
}

export interface AdvanceFluidSoilOpts {
  /** Ephemeral encounter arousal 0–100 (Lewd Lab idle). */
  encounterArousal?: number;
  /** Reserved mild desire / mood 0–1 (arousal-wetness hook). */
  desireMood01?: number;
  /** Standing vs seated/lying / handsKnees / sideLying / mounted cloth routing. */
  posture?: EncounterPosture;
  /** Partner for mounted/cowgirl overflow (Lab). */
  partner?: DetailedUnit;
  /**
   * Overnight / sleep Pass-Time block — leukorrhea cloth gets sleep pool mult.
   * Distinct from encounter posture; SocialLab "Sleep 8 h" sets this.
   */
  sleeping?: boolean;
}

export interface AdvanceFluidSoilResult {
  unit: DetailedUnit;
  partner?: DetailedUnit;
  partnerDrip01: number;
}

/** Pass Time: dry soil + leukorrhea + menses + arousal drip + semen leak + skin runoff. */
export function advanceFluidSoil(
  unit: DetailedUnit,
  hours: number,
  opts?: AdvanceFluidSoilOpts
): DetailedUnit {
  return advanceFluidSoilDetailed(unit, hours, opts).unit;
}

/** Same as advanceFluidSoil, also returns partner soil when mounted. */
export function advanceFluidSoilDetailed(
  unit: DetailedUnit,
  hours: number,
  opts?: AdvanceFluidSoilOpts
): AdvanceFluidSoilResult {
  if (!(hours > 0)) {
    return { unit, partner: opts?.partner, partnerDrip01: 0 };
  }
  const posture = opts?.posture ?? 'standing';
  let next = dryUnitAndUnderwearSoil(unit, hours);
  next = accrueLeukorrhea(next, hours, {
    sleeping: opts?.sleeping,
    recumbent: postureIsRecumbent(posture),
  }).unit;
  next = accrueMenstrualBlood(next, hours);
  const water = advanceBodyWater(next, hours);
  next = water.unit;
  if (water.overflow01 > 0.02) {
    next = applySoilToEquippedCloth(next, 'urine', water.overflow01).unit;
  }
  const drip = accrueArousalWetSpotDripWithPartner(next, hours, {
    encounterArousal: opts?.encounterArousal,
    desireMood01: opts?.desireMood01,
    posture,
    partner: opts?.partner,
  });
  next = drip.unit;
  let partner = drip.partner;
  const partnerDrip01 = drip.partnerDrip01;
  next = accrueRetainedSemenLeak(next, hours, { posture, partner });
  next = advanceAnalPostPlugLeak(next, hours, { posture, partner }).unit;
  next = advanceSkinSurfaceDrip(next, hours, posture);
  next = advanceSpermTraces(next, hours);
  next = trySplashConceptionFromTraces(next, hours).unit;
  return { unit: next, partner, partnerDrip01 };
}

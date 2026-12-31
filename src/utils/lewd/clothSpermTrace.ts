/**
 * Phase C: cloth / skin sperm identity traces + splash conception promotion.
 * Anonymous soil stays intensity-only; traces keep fromId + volume.
 */

import type { Unit as DetailedUnit, SpermEntrySite } from '../../types/characters';
import type {
  ClothSoilRegion,
  ClothSpermTrace,
  Item,
  ItemSlot,
} from '../../types/items';
import { getDetailedItem } from '../../data/starters/combatCastInventory';
import {
  createSpermCohort,
  GENERIC_UNTRACKED_FROM_ID,
  normalizeSpermFromId,
} from './conception';
import { LEWD_TUNING as T } from './lewdTuning';

export { GENERIC_UNTRACKED_FROM_ID, normalizeSpermFromId };

/** Regions that keep sperm identity for splash (panty adjacency + crotch bands). */
export const SPERM_TRACE_CLOTH_REGIONS: ClothSoilRegion[] = [
  'rearGusset',
  'crotchCoin',
  'crotchPalm',
  'crotchPanel',
  'crotch',
];

const CROTCH_BANDS: ClothSoilRegion[] = [
  'crotchCoin',
  'crotchPalm',
  'crotchPanel',
];

export function isSpermTraceClothRegion(region: ClothSoilRegion): boolean {
  return (
    region === 'rearGusset' ||
    region === 'crotch' ||
    region === 'crotchCoin' ||
    region === 'crotchPalm' ||
    region === 'crotchPanel'
  );
}

function getEquipped(unit: DetailedUnit, slot: ItemSlot): Item | undefined {
  const id = unit.equipment?.[slot];
  if (!id) return undefined;
  return getDetailedItem(id);
}

function mergeTrace(
  list: ClothSpermTrace[] | undefined,
  fromId: string,
  volume01: number,
  motilityHoursLeft: number
): ClothSpermTrace[] {
  const id = normalizeSpermFromId(fromId);
  const next = [...(list ?? [])];
  const i = next.findIndex((t) => t.fromId === id);
  if (i >= 0) {
    const cur = next[i]!;
    next[i] = {
      fromId: id,
      volume01: cur.volume01 + volume01,
      motilityHoursLeft: Math.max(cur.motilityHoursLeft, motilityHoursLeft),
    };
  } else {
    next.push({ fromId: id, volume01, motilityHoursLeft });
  }
  return next.filter((t) => t.volume01 >= 0.01);
}

/** Write / merge a cloth sperm trace on a garment region. */
export function addClothSpermTrace(
  item: Item,
  region: ClothSoilRegion,
  fromId: string,
  volume01: number
): void {
  if (!(volume01 > 1e-6) || !isSpermTraceClothRegion(region)) return;
  const hours = T.cycle.clothSeepage.splashConception.motilityHoursOnCloth;
  const prev = item.lewdStats.spermTracesByRegion ?? {};
  const list = mergeTrace(prev[region], fromId, volume01, hours);
  item.lewdStats = {
    ...item.lewdStats,
    spermTracesByRegion: { ...prev, [region]: list },
  };
}

export type SkinSpermRegion = 'crotch' | 'seat';

/** Write / merge a bare-skin sperm trace (perineum splash path). */
export function addSkinSpermTrace(
  unit: DetailedUnit,
  region: SkinSpermRegion,
  fromId: string,
  volume01: number
): DetailedUnit {
  if (!(volume01 > 1e-6)) return unit;
  const hours = T.cycle.clothSeepage.splashConception.motilityHoursOnCloth;
  const prev = unit.lewdStats.dynamic.skinSpermTraces ?? {};
  const list = mergeTrace(prev[region], fromId, volume01, hours);
  return {
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      dynamic: {
        ...unit.lewdStats.dynamic,
        skinSpermTraces: { ...prev, [region]: list },
      },
    },
  };
}

/** Clear cloth sperm traces (laundry). */
export function clearItemSpermTraces(item: Item): void {
  if (!item.lewdStats.spermTracesByRegion) return;
  item.lewdStats = {
    ...item.lewdStats,
    spermTracesByRegion: undefined,
  };
}

export function clearUnitSkinSpermTraces(unit: DetailedUnit): DetailedUnit {
  if (!unit.lewdStats.dynamic.skinSpermTraces) return unit;
  return {
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      dynamic: {
        ...unit.lewdStats.dynamic,
        skinSpermTraces: undefined,
      },
    },
  };
}

function fadeTraceList(
  list: ClothSpermTrace[] | undefined,
  hours: number
): ClothSpermTrace[] | undefined {
  if (!list?.length || !(hours > 0)) return list;
  const fade = T.cycle.clothSeepage.splashConception.traceFadePerHour;
  const next: ClothSpermTrace[] = [];
  for (const t of list) {
    const volume01 = t.volume01 * Math.exp(-fade * hours);
    const motilityHoursLeft = t.motilityHoursLeft - hours;
    if (volume01 < 0.02 || motilityHoursLeft <= 0) continue;
    next.push({ ...t, volume01, motilityHoursLeft });
  }
  return next.length ? next : undefined;
}

/** Idle fade cloth + skin sperm traces. */
export function advanceSpermTraces(
  unit: DetailedUnit,
  hours: number
): DetailedUnit {
  if (!(hours > 0)) return unit;
  for (const slot of ['underwear', 'leg', 'shirt'] as const) {
    const item = getEquipped(unit, slot);
    if (!item?.lewdStats.spermTracesByRegion) continue;
    const prev = item.lewdStats.spermTracesByRegion;
    const next: NonNullable<typeof prev> = {};
    let any = false;
    for (const key of Object.keys(prev) as ClothSoilRegion[]) {
      const faded = fadeTraceList(prev[key], hours);
      if (faded?.length) {
        next[key] = faded;
        any = true;
      }
    }
    item.lewdStats = {
      ...item.lewdStats,
      spermTracesByRegion: any ? next : undefined,
    };
  }

  const skin = unit.lewdStats.dynamic.skinSpermTraces;
  if (!skin) return unit;
  const nextSkin: NonNullable<typeof skin> = {};
  let anySkin = false;
  for (const region of ['crotch', 'seat'] as const) {
    const faded = fadeTraceList(skin[region], hours);
    if (faded?.length) {
      nextSkin[region] = faded;
      anySkin = true;
    }
  }
  return {
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      dynamic: {
        ...unit.lewdStats.dynamic,
        skinSpermTraces: anySkin ? nextSkin : undefined,
      },
    },
  };
}

function volumeChanceMult(volume01: number): number {
  const S = T.cycle.clothSeepage.splashConception;
  if (volume01 < S.minVolume01) return 0;
  return Math.min(2.2, volume01 / Math.max(0.05, S.volumeRef));
}

export interface SplashConceptionResult {
  unit: DetailedUnit;
  promoted: Array<{ fromId: string; site: SpermEntrySite; volume: number }>;
  note: string | null;
}

/**
 * Rare low-odds promotion: panty / bare-perineum sperm traces → labia or
 * vaginaShallow cohorts (splash-conception fantasy). Deterministic when rng given.
 */
export function trySplashConceptionFromTraces(
  unit: DetailedUnit,
  hours: number,
  opts?: { rng?: () => number }
): SplashConceptionResult {
  const empty: SplashConceptionResult = {
    unit,
    promoted: [],
    note: null,
  };
  if (unit.sex !== 'F' || !(hours > 0)) return empty;
  if (unit.lewdStats.dynamic.pregnancy?.status === 'ongoing') return empty;

  const S = T.cycle.clothSeepage.splashConception;
  const rng = opts?.rng ?? Math.random;
  const promoted: SplashConceptionResult['promoted'] = [];
  let cohorts = [...(unit.lewdStats.dynamic.spermCohorts ?? [])];
  let nextUnit = unit;

  const rollPromote = (
    fromId: string,
    volume01: number,
    labiaRate: number,
    shallowRate: number,
    consume: (used: number) => void
  ) => {
    const mult = volumeChanceMult(volume01);
    if (!(mult > 0)) return;
    const labiaP = 1 - Math.exp(-labiaRate * mult * hours);
    const shallowP = 1 - Math.exp(-shallowRate * mult * hours);
    let site: SpermEntrySite | null = null;
    if (rng() < shallowP) site = 'vaginaShallow';
    else if (rng() < labiaP) site = 'labia';
    if (!site) return;
    const vol = volume01 * S.promoteVolumeShare;
    if (vol < 0.04) return;
    const id = normalizeSpermFromId(fromId);
    cohorts.push(createSpermCohort(id, site, vol));
    // createSpermCohort applies entry mult — pin volume for splash fidelity.
    const last = cohorts[cohorts.length - 1]!;
    last.volume = Math.max(0.05, vol);
    last.fromId = id;
    promoted.push({ fromId: id, site, volume: vol });
    consume(vol);
  };

  // Panty traces (rearGusset + crotch bands).
  const underwear = getEquipped(nextUnit, 'underwear');
  if (underwear?.lewdStats.spermTracesByRegion) {
    const prev = { ...underwear.lewdStats.spermTracesByRegion };
    const regions: ClothSoilRegion[] = [
      'rearGusset',
      ...CROTCH_BANDS,
      'crotch',
    ];
    for (const region of regions) {
      const list = prev[region];
      if (!list?.length) continue;
      const nextList: ClothSpermTrace[] = [];
      for (const t of list) {
        let vol = t.volume01;
        rollPromote(
          t.fromId,
          vol,
          S.pantyToLabiaPerHour,
          S.pantyToVaginaShallowPerHour,
          (used) => {
            vol = Math.max(0, vol - used);
          }
        );
        if (vol >= 0.02 && t.motilityHoursLeft > 0) {
          nextList.push({ ...t, volume01: vol });
        }
      }
      if (nextList.length) prev[region] = nextList;
      else delete prev[region];
    }
    underwear.lewdStats = {
      ...underwear.lewdStats,
      spermTracesByRegion: Object.keys(prev).length ? prev : undefined,
    };
  }

  // Bare perineum (crotch skin) traces.
  const skin = nextUnit.lewdStats.dynamic.skinSpermTraces;
  if (skin?.crotch?.length) {
    const nextSkin = { ...skin };
    const nextList: ClothSpermTrace[] = [];
    for (const t of skin.crotch) {
      let vol = t.volume01;
      rollPromote(
        t.fromId,
        vol,
        S.perineumToLabiaPerHour,
        S.perineumToVaginaShallowPerHour,
        (used) => {
          vol = Math.max(0, vol - used);
        }
      );
      if (vol >= 0.02 && t.motilityHoursLeft > 0) {
        nextList.push({ ...t, volume01: vol });
      }
    }
    nextSkin.crotch = nextList.length ? nextList : undefined;
    nextUnit = {
      ...nextUnit,
      lewdStats: {
        ...nextUnit.lewdStats,
        dynamic: {
          ...nextUnit.lewdStats.dynamic,
          skinSpermTraces: nextSkin.crotch || nextSkin.seat ? nextSkin : undefined,
        },
      },
    };
  }

  if (!promoted.length) return { unit: nextUnit, promoted, note: null };

  nextUnit = {
    ...nextUnit,
    lewdStats: {
      ...nextUnit.lewdStats,
      dynamic: {
        ...nextUnit.lewdStats.dynamic,
        spermCohorts: cohorts,
      },
    },
  };
  const note = promoted
    .map((p) => `splash ${p.site} ← ${p.fromId} (${p.volume.toFixed(2)})`)
    .join(' · ');
  return { unit: nextUnit, promoted, note };
}

/** Sum cloth sperm trace volume on underwear (Lab / debug). */
export function underwearSpermTraceVolume01(unit: DetailedUnit): number {
  const und = getEquipped(unit, 'underwear');
  const map = und?.lewdStats.spermTracesByRegion;
  if (!map) return 0;
  let sum = 0;
  for (const key of Object.keys(map) as ClothSoilRegion[]) {
    for (const t of map[key] ?? []) sum += t.volume01;
  }
  return sum;
}

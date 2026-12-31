/**
 * Phase C: cloth sperm traces + splash conception + generic_untracked.
 * Run: npx tsx scripts/smokeClothSpermSplash.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import {
  createSpermCohort,
  GENERIC_UNTRACKED_FROM_ID,
  normalizeSpermFromId,
} from '../src/utils/lewd/conception.ts';
import {
  addClothSpermTrace,
  trySplashConceptionFromTraces,
  underwearSpermTraceVolume01,
} from '../src/utils/lewd/clothSpermTrace.ts';
import {
  applyAnalFluidAdjacency,
  applyCrotchFluidSeepage,
  applyDischargesToRecipientSoil,
  getEquippedItem,
  launderCrotchLayers,
} from '../src/utils/lewd/fluidSoil.ts';
import type { FluidDischargeEvent } from '../src/utils/lewd/fluidDischarge.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function unitOf(id: string): DetailedUnit {
  const base = getDetailedCharacter(id);
  if (!base) throw new Error(`missing ${id}`);
  const kit = getCombatCastInventory(id);
  if (!kit) throw new Error(`missing kit ${id}`);
  const unit = structuredClone(base) as DetailedUnit;
  unit.equipment = { ...kit.equipment };
  return launderCrotchLayers(unit);
}

console.log('=== Phase C: cloth sperm traces + splash ===');

// 1) normalizeSpermFromId
{
  assert(normalizeSpermFromId('unit_wil') === 'unit_wil', 'cast id kept');
  assert(
    normalizeSpermFromId('bandit_npc_99') === GENERIC_UNTRACKED_FROM_ID,
    'unknown → generic'
  );
  assert(
    normalizeSpermFromId('') === GENERIC_UNTRACKED_FROM_ID,
    'empty → generic'
  );
  const c = createSpermCohort('orc_raider', 'anus', 0.5);
  assert(c.fromId === GENERIC_UNTRACKED_FROM_ID, 'cohort normalizes');
  console.log('normalizeSpermFromId OK');
}

// 2) Semen seepage writes cloth traces on crotch bands (cast fromId).
{
  let u = unitOf('unit_amberyl');
  const r = applyCrotchFluidSeepage(u, 'semen', 0.45, {
    posture: 'standing',
    fromId: 'unit_wil',
  });
  u = r.unit;
  const und = getEquippedItem(u, 'underwear')!;
  const traces = und.lewdStats.spermTracesByRegion;
  assert(!!traces, 'traces map present');
  const bandTrace =
    traces!.crotchCoin?.[0] ??
    traces!.crotchPalm?.[0] ??
    traces!.crotchPanel?.[0];
  assert(!!bandTrace, 'band has sperm trace');
  assert(bandTrace!.fromId === 'unit_wil', 'cast fromId on cloth');
  assert(bandTrace!.volume01 > 0.1, `trace volume (${bandTrace!.volume01})`);
  // Soil stays anonymous intensity (no fromId on soil bag).
  assert(
    !('fromId' in (und.lewdStats.soiled?.semen ?? {})),
    'soil bag anonymous'
  );
  console.log(
    `cloth trace: from=${bandTrace!.fromId} vol=${bandTrace!.volume01.toFixed(2)} total=${underwearSpermTraceVolume01(u).toFixed(2)}`
  );
}

// 3) Anal adjacency → rearGusset trace; non-cast → generic.
{
  let u = unitOf('unit_amberyl');
  const r = applyAnalFluidAdjacency(u, 'semen', 0.5, {
    posture: 'standing',
    fromId: 'random_brigand',
  });
  u = r.unit;
  const und = getEquippedItem(u, 'underwear')!;
  const rear = und.lewdStats.spermTracesByRegion?.rearGusset?.[0];
  assert(!!rear, 'rearGusset trace');
  assert(rear!.fromId === GENERIC_UNTRACKED_FROM_ID, 'non-cast → generic');
  console.log(
    `anal rearGusset trace: from=${rear!.fromId} vol=${rear!.volume01.toFixed(2)}`
  );
}

// 4) Discharge soil writer forwards fromId.
{
  let u = unitOf('unit_amberyl');
  const d: FluidDischargeEvent = {
    fromId: 'unit_sain',
    fromSex: 'M',
    kind: 'semen',
    volume: 0.6,
    climaxIndex: 1,
    note: 'test',
    site: 'vaginaShallow',
  };
  u = applyDischargesToRecipientSoil(u, [d], true, {
    posture: 'standing',
  }).unit;
  assert(underwearSpermTraceVolume01(u) > 0.1, 'discharge left cloth traces');
  const und = getEquippedItem(u, 'underwear')!;
  const any = Object.values(und.lewdStats.spermTracesByRegion ?? {}).flat();
  assert(
    any.some((t) => t.fromId === 'unit_sain'),
    'sain id on traces'
  );
  console.log('discharge→trace OK');
}

// 5) Splash conception: forced rng promotes labia/vaginaShallow from panty traces.
{
  let u = unitOf('unit_amberyl');
  const und = getEquippedItem(u, 'underwear')!;
  addClothSpermTrace(und, 'rearGusset', 'unit_wil', 0.8);
  addClothSpermTrace(und, 'crotchPalm', 'unit_wil', 0.5);
  // Always promote: rng returns 0 → both shallow and labia gates fire; shallow first.
  const splash = trySplashConceptionFromTraces(u, 2, { rng: () => 0 });
  u = splash.unit;
  assert(splash.promoted.length >= 1, 'promoted at least one cohort');
  assert(
    splash.promoted.some(
      (p) => p.site === 'labia' || p.site === 'vaginaShallow'
    ),
    'site is labia or vaginaShallow'
  );
  assert(
    splash.promoted.every((p) => p.fromId === 'unit_wil'),
    'promoted keeps cast fromId'
  );
  const cohorts = u.lewdStats.dynamic.spermCohorts ?? [];
  assert(
    cohorts.some(
      (c) =>
        c.fromId === 'unit_wil' &&
        (c.entrySite === 'labia' || c.entrySite === 'vaginaShallow')
    ),
    'cohort on unit'
  );
  console.log(`splash: ${splash.note}`);
}

// 6) Splash from bare perineum skin traces.
{
  let u = unitOf('unit_amberyl');
  // Nude path: no underwear
  u.equipment = { ...u.equipment, underwear: null, leg: null };
  u = applyCrotchFluidSeepage(u, 'semen', 0.4, {
    posture: 'standing',
    fromId: 'unit_wil',
  }).unit;
  assert(
    (u.lewdStats.dynamic.skinSpermTraces?.crotch?.length ?? 0) > 0,
    'skin sperm trace on perineum'
  );
  const splash = trySplashConceptionFromTraces(u, 3, { rng: () => 0 });
  assert(splash.promoted.length >= 1, 'perineum splash promoted');
  console.log(`perineum splash: ${splash.note}`);
}

// 7) Laundry clears traces.
{
  let u = unitOf('unit_amberyl');
  u = applyCrotchFluidSeepage(u, 'semen', 0.3, {
    posture: 'standing',
    fromId: 'unit_wil',
  }).unit;
  assert(underwearSpermTraceVolume01(u) > 0, 'pre-laundry traces');
  u = launderCrotchLayers(u);
  assert(underwearSpermTraceVolume01(u) < 1e-6, 'laundry cleared traces');
  console.log('laundry clears traces OK');
}

console.log('\nPhase C smoke OK');

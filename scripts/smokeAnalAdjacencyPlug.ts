/**
 * Phase A: rearGusset anal adjacency + durable plug stopper / surge / late emission.
 * Run: npx tsx scripts/smokeAnalAdjacencyPlug.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import { createSpermCohort } from '../src/utils/lewd/conception.ts';
import {
  accrueRetainedSemenLeak,
  advanceAnalPostPlugLeak,
  advanceFluidSoil,
  analVergeWetPoints,
  applyAnalFluidAdjacency,
  deriveSoilCues,
  getEquippedItem,
  hasAnalPlugStopper,
  launderCrotchLayers,
  regionSoilScore,
  removeAnalPlug,
  soilBagForRegion,
  soilIntensity,
} from '../src/utils/lewd/fluidSoil.ts';
import { insertDurableAnalPlug } from '../src/utils/lewd/orificePlayState.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function amberyl(): DetailedUnit {
  const base = getDetailedCharacter('unit_amberyl');
  if (!base) throw new Error('missing unit_amberyl');
  const kit = getCombatCastInventory('unit_amberyl');
  if (!kit) throw new Error('missing amberyl kit');
  const unit = structuredClone(base) as DetailedUnit;
  unit.equipment = { ...kit.equipment };
  // Live inventory items are mutated by soil writers.
  return unit;
}

function withAnalLoad(unit: DetailedUnit, volume: number): DetailedUnit {
  const cohort = createSpermCohort('unit_wil', 'anus', volume);
  // Pin volume for surge-tier tests (createSpermCohort applies entry mult).
  cohort.volume = volume;
  return {
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      dynamic: {
        ...unit.lewdStats.dynamic,
        spermCohorts: [cohort],
        analPlug: null,
        analPostPlugLeak: null,
        analVergeWet: undefined,
        crotchSoil: undefined,
        skinFluidByRegion: undefined,
      },
    },
  };
}

function rearGussetSemen(unit: DetailedUnit): number {
  const und = getEquippedItem(unit, 'underwear');
  if (!und) return 0;
  const bag = soilBagForRegion(und, 'rearGusset');
  if (!bag?.semen) return 0;
  return soilIntensity(bag.semen);
}

function crotchSemen(unit: DetailedUnit): number {
  const und = getEquippedItem(unit, 'underwear');
  if (!und) return 0;
  const bag = soilBagForRegion(und, 'crotch') ?? und.lewdStats.soiled;
  if (!bag?.semen) return 0;
  return soilIntensity(bag.semen);
}

console.log('=== Phase A: anal adjacency + plug ===');

function fresh(volume: number): DetailedUnit {
  return withAnalLoad(launderCrotchLayers(amberyl()), volume);
}

// 1) Standing anal deposit prefers rearGusset over empty crotch-first path.
{
  let u = fresh(0.05);
  const r = applyAnalFluidAdjacency(u, 'semen', 0.55, { posture: 'standing' });
  u = r.unit;
  const rear = rearGussetSemen(u);
  const verge = analVergeWetPoints(u);
  assert(rear >= 4, `standing rearGusset soils (got ${rear})`);
  assert(verge >= 1.5, `standing verge dwell (got ${verge})`);
  assert(r.layers.some((l) => l.region === 'rearGusset'), 'hit rearGusset layer');
  console.log(
    `standing adjacency: rearGusset=${rear.toFixed(1)} verge=${verge.toFixed(1)} layers=${r.layers.map((l) => l.region).join(',')}`
  );
}

// 2) Supine seat-up: rearGusset + seat path.
{
  let u = fresh(0.05);
  const r = applyAnalFluidAdjacency(u, 'semen', 0.7, { posture: 'lying' });
  u = r.unit;
  const rear = rearGussetSemen(u);
  const und = getEquippedItem(u, 'underwear')!;
  const seatScore = regionSoilScore(und, 'seat');
  const cues = deriveSoilCues(u, { posture: 'lying' });
  assert(rear >= 3, `lying rearGusset (got ${rear})`);
  assert(
    cues.underwearRegions.some((x) => x.region === 'rearGusset'),
    'cues expose rearGusset'
  );
  console.log(
    `lying adjacency: rearGusset=${rear.toFixed(1)} pantySeat=${seatScore.toFixed(1)} cue=${cues.underwearRegions.map((x) => x.region).join(',')}`
  );
}

// 3) Plug stopper: no anal leak while inserted.
{
  let u = fresh(1.2);
  const plugged = insertDurableAnalPlug(u, { sizeClass: 'toyM' });
  u = plugged.unit;
  assert(hasAnalPlugStopper(u), 'durable plug set');
  const before = rearGussetSemen(u) + crotchSemen(u);
  u = accrueRetainedSemenLeak(u, 2, { posture: 'standing' });
  const after = rearGussetSemen(u) + crotchSemen(u);
  assert(
    Math.abs(after - before) < 0.5,
    `plugged leak should be ~0 (Δ=${(after - before).toFixed(2)})`
  );
  console.log(`plug stopper: Δsoil=${(after - before).toFixed(2)} (expect ~0)`);
}

// 4) Removal surge (standing): large load → partial + residual schedule.
{
  let u = fresh(1.4);
  u = insertDurableAnalPlug(u, { sizeClass: 'toyL' }).unit;
  const rem = removeAnalPlug(u, {
    posture: 'standing',
    dilation01: 0.85,
    stretchFatigue01: 0.4,
    lateEmissionDueHours: 0.5,
    rng: () => 0.5,
  });
  u = rem.unit;
  assert(!hasAnalPlugStopper(u), 'plug cleared');
  assert(rem.surged01 > 0.3, `partial surge (got ${rem.surged01})`);
  assert(rem.residual01 > 0.3, `residual remains (got ${rem.residual01})`);
  assert(!!u.lewdStats.dynamic.analPostPlugLeak, 'post-plug leak scheduled');
  assert(rearGussetSemen(u) >= 2, 'surge soiled rearGusset');
  console.log(
    `removal surge: ${rem.note} · rear=${rearGussetSemen(u).toFixed(1)} residual=${rem.residual01.toFixed(2)}`
  );
}

// 5) HK chest-down open: negligible surge.
{
  let u = fresh(1.2);
  u = insertDurableAnalPlug(u, { sizeClass: 'toyM' }).unit;
  const rem = removeAnalPlug(u, {
    posture: 'handsKnees',
    hkChestDownOpen: true,
    dilation01: 0.7,
    lateEmissionDueHours: 0.6,
    rng: () => 0.5,
  });
  assert(rem.surgeSuppressed, 'HK open suppresses surge');
  assert(rem.surged01 < 0.15, `negligible surge (got ${rem.surged01})`);
  console.log(`HK chest-down: ${rem.note}`);
}

// 6) Pass-Time: trickle then late wet emission.
{
  let u = fresh(1.5);
  u = insertDurableAnalPlug(u, { sizeClass: 'toyL' }).unit;
  u = removeAnalPlug(u, {
    posture: 'standing',
    dilation01: 0.9,
    stretchFatigue01: 0.5,
    lateEmissionDueHours: 0.4,
    rng: () => 0.5,
  }).unit;
  const soilBefore = rearGussetSemen(u) + crotchSemen(u);
  const trickle = advanceAnalPostPlugLeak(u, 0.25, { posture: 'standing' });
  u = trickle.unit;
  assert(trickle.trickled01 > 0.01, `recovery trickle (got ${trickle.trickled01})`);
  assert(!trickle.lateEmitted01, 'late emission not yet');
  const late = advanceAnalPostPlugLeak(u, 0.3, { posture: 'standing' });
  u = late.unit;
  assert(late.lateEmitted01 > 0.1, `late emission (got ${late.lateEmitted01})`);
  assert(late.note != null && /wet anal emission/i.test(late.note), 'emission note');
  const soilAfter = rearGussetSemen(u) + crotchSemen(u);
  assert(soilAfter > soilBefore, 'Pass-Time added soil from trickle/emission');
  console.log(
    `post-plug: trickle=${trickle.trickled01.toFixed(2)} late=${late.lateEmitted01.toFixed(2)} note=${late.note}`
  );
}

// 7) advanceFluidSoil integrates post-plug path.
{
  let u = fresh(1.3);
  u = insertDurableAnalPlug(u, { sizeClass: 'toyM' }).unit;
  u = removeAnalPlug(u, {
    posture: 'seated',
    dilation01: 0.8,
    lateEmissionDueHours: 0.35,
    rng: () => 0.2,
  }).unit;
  u = advanceFluidSoil(u, 0.5, { posture: 'seated' });
  const post = u.lewdStats.dynamic.analPostPlugLeak;
  assert(
    !post || post.hoursSinceRemoval >= 0.49 || post.lateEmissionDone,
    'Pass-Time advanced post-plug clock'
  );
  console.log(
    `advanceFluidSoil: postPlug=${post ? `h=${post.hoursSinceRemoval.toFixed(2)} lateDone=${!!post.lateEmissionDone}` : 'cleared'}`
  );
}

console.log('\nPhase A smoke OK');

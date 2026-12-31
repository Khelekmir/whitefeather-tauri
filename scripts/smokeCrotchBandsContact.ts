/**
 * Phase B: crotchCoin→Palm→Panel fill-order + saturation-gated bleed/contact.
 * Run: npx tsx scripts/smokeCrotchBandsContact.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import {
  applyAnalFluidAdjacency,
  applyCrotchFluidSeepage,
  CROTCH_BAND_ORDER,
  deriveSoilCues,
  getEquippedItem,
  isRegionSaturated,
  launderCrotchLayers,
  regionSoilScore,
  soilBagForRegion,
  soilIntensity,
  soakCapacityPoints,
  transferSaturatedClothContact,
  wetLoadPoints,
} from '../src/utils/lewd/fluidSoil.ts';
import { sizeFromWetScore } from '../src/utils/lewd/undergarmentWetnessFlavor.ts';
import { LEWD_TUNING as T } from '../src/utils/lewd/lewdTuning.ts';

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

function bandLoads(unit: DetailedUnit): Record<string, number> {
  const und = getEquippedItem(unit, 'underwear');
  if (!und) return {};
  const out: Record<string, number> = {};
  for (const b of CROTCH_BAND_ORDER) {
    out[b] = wetLoadPoints(und, b);
  }
  out.legacy = wetLoadPoints(und, 'crotch');
  return out;
}

function legCrotchSemen(unit: DetailedUnit): number {
  const leg = getEquippedItem(unit, 'leg');
  if (!leg) return 0;
  const bag = soilBagForRegion(leg, 'crotch');
  if (!bag?.semen) return 0;
  return soilIntensity(bag.semen);
}

console.log('=== Phase B: crotch bands + saturation contact ===');
console.log('band caps', T.cycle.clothSeepage.crotchBands);

// 1) Small deposit fills coin only — no palm, no outer bleed.
{
  let u = unitOf('unit_amberyl');
  const und = getEquippedItem(u, 'underwear')!;
  const coinCap = soakCapacityPoints(und, 'crotchCoin');
  // amount01 * 100 = wet points; keep under coin capacity.
  const amt = (coinCap * 0.55) / 100;
  u = applyCrotchFluidSeepage(u, 'arousalFluid', amt, {
    posture: 'standing',
  }).unit;
  const loads = bandLoads(u);
  assert(loads.crotchCoin! > 4, `coin filled (${loads.crotchCoin})`);
  assert(loads.crotchPalm! < 1, `palm empty (${loads.crotchPalm})`);
  assert(loads.crotchPanel! < 1, `panel empty (${loads.crotchPanel})`);
  assert(
    Math.abs(loads.legacy! - loads.crotchCoin!) < 1.5,
    'legacy crotch mirrors coin'
  );
  assert(legCrotchSemen(u) < 1, 'no outer bleed from unsaturated coin');
  assert(!isRegionSaturated(und, 'crotchCoin'), 'coin not yet saturated');
  console.log(
    `coin-only: loads=${JSON.stringify(loads)} size=${sizeFromWetScore(loads.legacy!)}`
  );
}

// 2) Fill past coin into palm — still no outer until panel saturated.
{
  let u = unitOf('unit_amberyl');
  const und = getEquippedItem(u, 'underwear')!;
  const coinCap = soakCapacityPoints(und, 'crotchCoin');
  const palmCap = soakCapacityPoints(und, 'crotchPalm');
  // Fill coin + most of palm (amount01 scale).
  const amt = (coinCap + palmCap * 0.7) / 100;
  u = applyCrotchFluidSeepage(u, 'arousalFluid', amt, {
    posture: 'standing',
  }).unit;
  const loads = bandLoads(u);
  assert(isRegionSaturated(getEquippedItem(u, 'underwear')!, 'crotchCoin'), 'coin saturated');
  assert(loads.crotchPalm! > 8, `palm has load (${loads.crotchPalm})`);
  assert(loads.crotchPanel! < 2, `panel still empty (${loads.crotchPanel})`);
  const leg = getEquippedItem(u, 'leg');
  const legScore = leg ? regionSoilScore(leg, 'crotch') : 0;
  assert(legScore < 3, `unsaturated palm does not mark outer (leg=${legScore})`);
  console.log(
    `coin+palm: loads=${JSON.stringify(loads)} legCrotch=${legScore.toFixed(1)}`
  );
}

// 3) Saturate all bands → outer bleed-through allowed.
{
  let u = unitOf('unit_amberyl');
  const und0 = getEquippedItem(u, 'underwear')!;
  const totalCap =
    soakCapacityPoints(und0, 'crotchCoin') +
    soakCapacityPoints(und0, 'crotchPalm') +
    soakCapacityPoints(und0, 'crotchPanel');
  // Overflow past panel.
  const amt = (totalCap + 20) / 100;
  const r = applyCrotchFluidSeepage(u, 'semen', amt, { posture: 'standing' });
  u = r.unit;
  const und = getEquippedItem(u, 'underwear')!;
  assert(isRegionSaturated(und, 'crotchPanel'), 'panel saturated');
  assert(r.outerSeep || legCrotchSemen(u) >= 2, 'outer bleed after panel sat');
  const cues = deriveSoilCues(u, { posture: 'standing' });
  assert(
    cues.underwearRegions.some((x) => x.region === 'crotchCoin'),
    'cues expose coin band'
  );
  assert(
    cues.underwearRegions.some((x) => /saturated/i.test(x.label)),
    'cues mark saturated bands'
  );
  console.log(
    `full panel: loads=${JSON.stringify(bandLoads(u))} legSemen=${legCrotchSemen(u).toFixed(1)} outerSeep=${r.outerSeep}`
  );
}

// 4) Contact transfer: unsaturated → no mark; saturated → self outer + partner.
{
  const recipient = unitOf('unit_amberyl');
  let partner = unitOf('unit_wil');
  partner = launderCrotchLayers(partner);

  // Unsaturated coin only — contact should no-op.
  let u = applyCrotchFluidSeepage(recipient, 'arousalFluid', 0.12, {
    posture: 'standing',
    partner,
  }).unit;
  const c0 = transferSaturatedClothContact(u, 'arousalFluid', {
    posture: 'standing',
    partner,
  });
  assert(
    c0.transferredSelf01 < 1e-6 && c0.transferredPartner01 < 1e-6,
    'unsaturated contact leaves no mark'
  );

  // Saturate bands then contact.
  const und = getEquippedItem(u, 'underwear')!;
  const totalCap =
    soakCapacityPoints(und, 'crotchCoin') +
    soakCapacityPoints(und, 'crotchPalm') +
    soakCapacityPoints(und, 'crotchPanel');
  const r = applyCrotchFluidSeepage(u, 'semen', (totalCap + 15) / 100, {
    posture: 'mounted',
    partner,
  });
  u = r.unit;
  partner = r.partner ?? partner;
  assert(
    r.partnerDrip01 > 0.002 || legCrotchSemen(partner) >= 1 || legCrotchSemen(u) >= 1,
    'saturated contact marks self outer and/or partner'
  );
  console.log(
    `contact: selfOuter=${legCrotchSemen(u).toFixed(1)} partnerDrip=${r.partnerDrip01.toFixed(3)} partnerLeg=${legCrotchSemen(partner).toFixed(1)} note ok`
  );
}

// 5) Phase A rearGusset path still lands.
{
  let u = unitOf('unit_amberyl');
  const r = applyAnalFluidAdjacency(u, 'semen', 0.4, { posture: 'standing' });
  u = r.unit;
  const und = getEquippedItem(u, 'underwear')!;
  const rear = regionSoilScore(und, 'rearGusset');
  assert(rear >= 3, `anal still soils rearGusset (${rear})`);
  console.log(`anal rearGusset still live: ${rear.toFixed(1)}`);
}

console.log('\nPhase B smoke OK');

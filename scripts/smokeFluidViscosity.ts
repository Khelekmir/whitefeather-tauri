/**
 * Phase D: per-kind skin + cloth viscosity.
 * Run: npx tsx scripts/smokeFluidViscosity.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import type { FluidSoilKind } from '../src/types/items.ts';
import {
  advanceSkinSurfaceDrip,
  applySkinSurfaceDrip,
  drySoilBag,
  emptySoilBag,
  getEquippedItem,
  launderCrotchLayers,
  applyCrotchFluidSeepage,
} from '../src/utils/lewd/fluidSoil.ts';
import {
  viscosityForKind,
  viscosityForSoilKind,
} from '../src/utils/lewd/fluidViscosity.ts';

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

console.log('=== Phase D: fluid viscosity ===');

// 1) Ordering: arousal runs more; semen stickier; oil/mucin stubs higher.
{
  const a = viscosityForSoilKind('arousalFluid');
  const s = viscosityForSoilKind('semen');
  const o = viscosityForKind('oil');
  const m = viscosityForKind('mucin');
  assert(s.stickMult > a.stickMult, 'semen stickier than arousal');
  assert(s.migrateMult < a.migrateMult, 'semen migrates slower');
  assert(s.tackyEvapMult < a.tackyEvapMult, 'semen stays tacky longer');
  assert(s.clothThroughMult < a.clothThroughMult, 'semen holds cloth more');
  assert(o.stickMult > s.stickMult, 'oil stickier than semen');
  assert(o.migrateMult < s.migrateMult, 'oil migrates slower than semen');
  assert(m.stickMult > o.stickMult, 'mucin stickiest');
  assert(m.migrateMult < o.migrateMult, 'mucin migrates least');
  console.log(
    `order OK stick a=${a.stickMult} s=${s.stickMult} o=${o.stickMult} m=${m.stickMult}`
  );
}

// 2) Bare deposit: semen holds more at crotch; arousal runs farther / sheds more.
{
  const nude = (kind: FluidSoilKind) => {
    let u = unitOf('unit_amberyl');
    u.equipment = { ...u.equipment, underwear: null, leg: null };
    const r = applySkinSurfaceDrip(u, kind, 0.55, 'standing');
    const crotch =
      r.unit.lewdStats.dynamic.skinFluidByRegion?.crotch?.[kind]?.wet ?? 0;
    const thigh =
      r.unit.lewdStats.dynamic.skinFluidByRegion?.thighInner?.[kind]?.wet ?? 0;
    const calf =
      r.unit.lewdStats.dynamic.skinFluidByRegion?.calf?.[kind]?.wet ?? 0;
    return { ...r, crotch, thigh, calf };
  };
  const arousal = nude('arousalFluid');
  const semen = nude('semen');
  assert(
    semen.crotch + 1e-6 >= arousal.crotch,
    `semen crotch ≥ arousal (${semen.crotch.toFixed(2)} vs ${arousal.crotch.toFixed(2)})`
  );
  assert(
    arousal.thigh + arousal.calf + 1e-6 >= semen.thigh + semen.calf,
    `arousal runs farther (${(arousal.thigh + arousal.calf).toFixed(2)} vs ${(semen.thigh + semen.calf).toFixed(2)})`
  );
  assert(
    arousal.drippedOff01 + 1e-6 >= semen.drippedOff01,
    `arousal sheds ≥ semen (${arousal.drippedOff01.toFixed(3)} vs ${semen.drippedOff01.toFixed(3)})`
  );
  console.log(
    `bare: semen crotch=${semen.crotch.toFixed(2)} arousal distal=${(arousal.thigh + arousal.calf).toFixed(2)} drip a=${arousal.drippedOff01.toFixed(3)} s=${semen.drippedOff01.toFixed(3)}`
  );
}

// 3) Idle migrate: thin fluid leaves the crotch trail; sticky holds at source.
{
  const seed = (kind: FluidSoilKind) => {
    let u = unitOf('unit_amberyl');
    u.equipment = { ...u.equipment, underwear: null, leg: null };
    // Pin a crotch film load of one kind only.
    const bag = emptySoilBag();
    bag[kind] = { wet: 10, dry: 0 };
    u = {
      ...u,
      lewdStats: {
        ...u.lewdStats,
        dynamic: {
          ...u.lewdStats.dynamic,
          skinFluidByRegion: { crotch: bag },
          skinFilmFeelByRegion: { crotch: 'running' },
        },
      },
    };
    u = advanceSkinSurfaceDrip(u, 0.75, 'standing');
    const crotch =
      u.lewdStats.dynamic.skinFluidByRegion?.crotch?.[kind]?.wet ?? 0;
    const thigh =
      u.lewdStats.dynamic.skinFluidByRegion?.thighInner?.[kind]?.wet ?? 0;
    const calf =
      u.lewdStats.dynamic.skinFluidByRegion?.calf?.[kind]?.wet ?? 0;
    const remaining = crotch + thigh + calf;
    const lost = 10 - remaining; // cascaded off calf end
    return { crotch, thigh, calf, remaining, lost };
  };
  const a = seed('arousalFluid');
  const s = seed('semen');
  assert(s.crotch > a.crotch, `semen crotch hold ${s.crotch} > arousal ${a.crotch}`);
  assert(a.lost > s.lost, `arousal runoff lost ${a.lost} > semen ${s.lost}`);
  assert(a.calf + 1e-6 >= s.calf, `arousal reaches calf ≥ semen`);
  console.log(
    `migrate: semen crotch=${s.crotch.toFixed(2)} arousal lost=${a.lost.toFixed(2)} semen lost=${s.lost.toFixed(2)}`
  );
}

// 4) Cloth dry: arousal wet→dry faster than semen.
{
  const bagA = emptySoilBag();
  bagA.arousalFluid = { wet: 40, dry: 0 };
  const bagS = emptySoilBag();
  bagS.semen = { wet: 40, dry: 0 };
  const dryA = drySoilBag(bagA, 2);
  const dryS = drySoilBag(bagS, 2);
  assert(
    dryA.arousalFluid.wet < dryS.semen.wet,
    `arousal dries faster (${dryA.arousalFluid.wet} vs semen ${dryS.semen.wet})`
  );
  console.log(
    `cloth dry 2h: arousal wet=${dryA.arousalFluid.wet.toFixed(1)} semen wet=${dryS.semen.wet.toFixed(1)}`
  );
}

// 5) Cloth through: thin arousal bleeds more of *itself* onto outer than semen.
{
  const run = (kind: FluidSoilKind) => {
    // Fresh blood-prime each run — shared item store mutates in place.
    let u = unitOf('unit_amberyl');
    u = applyCrotchFluidSeepage(u, 'blood', 1.2, { posture: 'standing' }).unit;
    const r = applyCrotchFluidSeepage(u, kind, 0.5, { posture: 'standing' });
    const leg = getEquippedItem(r.unit, 'leg');
    const thighWet =
      leg?.lewdStats.soiledByRegion?.innerThigh?.[kind]?.wet ?? 0;
    const layerAmt = r.layers
      .filter((l) => l.slot === 'leg')
      .reduce((s, l) => s + l.amount01, 0);
    return { outerSeep: r.outerSeep, thighWet, layerAmt };
  };
  const a = run('arousalFluid');
  const s = run('semen');
  assert(a.outerSeep && s.outerSeep, 'both outer seep');
  assert(
    a.layerAmt > s.layerAmt + 0.02,
    `arousal outer amt ${a.layerAmt.toFixed(3)} > semen ${s.layerAmt.toFixed(3)}`
  );
  assert(
    a.thighWet + 1e-6 >= s.thighWet,
    `arousal thigh wet ≥ semen (${a.thighWet.toFixed(2)} vs ${s.thighWet.toFixed(2)})`
  );
  console.log(
    `outer bleed: arousal amt=${a.layerAmt.toFixed(3)} wet=${a.thighWet.toFixed(1)} · semen amt=${s.layerAmt.toFixed(3)} wet=${s.thighWet.toFixed(1)}`
  );
}

console.log('\nPhase D smoke OK');

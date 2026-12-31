/**
 * Phase E: applySocialDampnessPulse (emotion arousal + lust bias → cloth).
 * Run: npx tsx scripts/smokeSocialDampnessPulse.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import { setEmotion } from '../src/utils/social/emotionState.ts';
import {
  getEquippedItem,
  launderCrotchLayers,
  regionSoilScore,
  wetLoadPoints,
} from '../src/utils/lewd/fluidSoil.ts';
import {
  applySocialDampnessForPassTime,
  applySocialDampnessPulse,
  socialDampEffectiveArousal,
  socialDampHoldSecondsForHours,
} from '../src/utils/lewd/socialDampnessPulse.ts';
import { LEWD_TUNING as T } from '../src/utils/lewd/lewdTuning.ts';
import { blendOrificeSlick } from '../src/utils/lewd/orificeSlick.ts';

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

function clothArousal(unit: DetailedUnit): number {
  const und = getEquippedItem(unit, 'underwear');
  if (!und) return 0;
  return (
    wetLoadPoints(und, 'crotchCoin') +
    wetLoadPoints(und, 'crotchPalm') +
    wetLoadPoints(und, 'crotchPanel') +
    regionSoilScore(und, 'crotch')
  );
}

console.log('=== Phase E: social dampness pulse ===');

// 1) Lust-alone effective arousal stays below secrete gate.
{
  const below = T.cycle.vaginalSecretion.secreteArousalBelow;
  const eff = socialDampEffectiveArousal(0, 1);
  assert(eff < below, `lust-alone ${eff} < secreteBelow ${below}`);
  console.log(`lust-alone effective=${eff.toFixed(1)} (gate closed)`);
}

// 2) Warm emotion arousal + short hold → orifice + cloth.
{
  let u = unitOf('unit_amberyl');
  u = setEmotion(u, 'arousal', 55);
  u = {
    ...u,
    lewdStats: {
      ...u.lewdStats,
      dynamic: { ...u.lewdStats.dynamic, lust: 40 },
    },
  };
  const beforeCloth = clothArousal(u);
  const beforeOrifice = blendOrificeSlick(
    u.lewdStats.dynamic.orificeSlick?.vagina
  ).wet01;
  const r = applySocialDampnessPulse(u, {
    holdSeconds: 20,
    genitalFocus: false,
  });
  assert(r.gate01 > 0.2, `gate open (${r.gate01})`);
  assert(r.produced01 > 0.01, `produced ${r.produced01}`);
  assert(r.cloth01 > 0, 'cloth weep');
  assert(clothArousal(r.unit) > beforeCloth, 'underwear soiled');
  assert(
    blendOrificeSlick(r.unit.lewdStats.dynamic.orificeSlick?.vagina).wet01 >
      beforeOrifice,
    'orifice film up'
  );
  // No encounter state written.
  assert(
    !(r.unit as { encounter?: unknown }).encounter,
    'no encounter blob'
  );
  console.log(
    `warm pulse: gate=${(r.gate01 * 100).toFixed(0)}% produced=${r.produced01.toFixed(3)} cloth=${r.cloth01.toFixed(3)} · ${r.note}`
  );
}

// 3) Cold emotion → no pulse.
{
  let u = unitOf('unit_amberyl');
  u = setEmotion(u, 'arousal', 0);
  u = {
    ...u,
    lewdStats: {
      ...u.lewdStats,
      dynamic: { ...u.lewdStats.dynamic, lust: 50 },
    },
  };
  const r = applySocialDampnessPulse(u, { holdSeconds: 30 });
  assert(r.produced01 < 0.002, `cold pulse quiet (${r.produced01})`);
  console.log('cold emotion → no damp OK');
}

// 4) Pass Time scale: 1h warm arousal leaves coin-scale, not instant soak.
{
  let u = unitOf('unit_amberyl');
  u = setEmotion(u, 'arousal', 48);
  u = {
    ...u,
    lewdStats: {
      ...u.lewdStats,
      dynamic: { ...u.lewdStats.dynamic, lust: 35 },
    },
  };
  const hold = socialDampHoldSecondsForHours(1);
  assert(
    hold === T.cycle.socialDampness.passTimeSecondsPerHour,
    '1h hold mapping'
  );
  const r = applySocialDampnessForPassTime(u, 1);
  const score = clothArousal(r.unit);
  assert(r.produced01 > 0.005, 'pass-time produced');
  assert(score > 0.5, `some cloth (${score})`);
  assert(score < 55, `not soaked in 1h (${score})`);
  console.log(
    `pass 1h: hold=${hold}s score≈${score.toFixed(1)} produced=${r.produced01.toFixed(3)}`
  );
}

// 5) Male no-op.
{
  const u = unitOf('unit_wil');
  const r = applySocialDampnessPulse(u, { holdSeconds: 20, emotionArousal01: 0.8 });
  assert(r.produced01 === 0 && r.unit === u, 'male no-op');
  console.log('male no-op OK');
}

console.log('\nPhase E smoke OK');

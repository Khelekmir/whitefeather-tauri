/**
 * Cast cycleFluidTraits — leukorrhea / menses / sleep pool / ambient bias.
 * Run: npx tsx scripts/smokeCycleFluidTraits.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import { bodilyStateFromHormones } from '../src/utils/lewd/cycleBodilyState.ts';
import {
  accrueLeukorrhea,
  leukorrheaRatePerHour,
  menstrualBleedRatePerHour,
} from '../src/utils/lewd/overworldDischarge.ts';
import { hormonesForUnit } from '../src/utils/lewd/ovulationCycle.ts';
import { LEWD_TUNING as T } from '../src/utils/lewd/lewdTuning.ts';

function bodilyFor(unit: DetailedUnit) {
  const h = hormonesForUnit(unit);
  if (!h) return null;
  return bodilyStateFromHormones(
    h,
    unit.lewdStats.static.ovulationCycleLength || 28,
    {
      ambientSlickBias:
        unit.lewdStats.static.cycleFluidTraits?.ambientSlickBias,
    }
  );
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const FEMALE_IDS = [
  'unit_amberyl',
  'unit_lyn',
  'unit_serra',
  'unit_florina',
  'unit_sapphira',
  'unit_natalie',
  'unit_lucy',
  'unit_blackfang_shaman_f',
  'unit_merc_deny',
] as const;

console.log('=== cycleFluidTraits cast smoke ===\n');

const rows: {
  id: string;
  name: string;
  leuk: number;
  mens: number;
  sleep: number;
  bias: number;
  leukRate: number;
  sleepCloth: number;
  wakeCloth: number;
  wetness01: number;
}[] = [];

for (const id of FEMALE_IDS) {
  const unit = structuredClone(getDetailedCharacter(id)) as DetailedUnit;
  assert(unit, `missing ${id}`);
  assert(unit.sex === 'F', `${id} not F`);

  const traits = unit.lewdStats.static.cycleFluidTraits;
  assert(traits, `${id} missing cycleFluidTraits`);
  assert(
    typeof unit.lewdStats.static.ovulationCycleLength === 'number',
    `${id} missing ovulationCycleLength`
  );
  assert(unit.lewdStats.static.hormoneSwing, `${id} missing hormoneSwing`);

  const leuk = traits.leukorrheaMult ?? 1;
  const mens = traits.menstrualFlowMult ?? 1;
  const sleep = traits.sleepPoolMult ?? 1;
  const bias = traits.ambientSlickBias ?? 0;

  // Authored band sanity (type comments ~0.65–1.4 / 0.55–1.5).
  assert(leuk >= 0.65 && leuk <= 1.4, `${id} leukorrheaMult ${leuk} out of band`);
  assert(
    mens >= 0.55 && mens <= 1.5,
    `${id} menstrualFlowMult ${mens} out of band`
  );
  assert(sleep >= 0.7 && sleep <= 1.4, `${id} sleepPoolMult ${sleep} out of band`);
  assert(
    bias >= -0.08 && bias <= 0.1,
    `${id} ambientSlickBias ${bias} out of band`
  );

  const leukRate = leukorrheaRatePerHour(unit);
  const body = bodilyFor(unit);
  assert(body, `${id} no bodily state`);

  // Bias must move wetness01 relative to zero-bias clone.
  const zeroBias = structuredClone(unit);
  zeroBias.lewdStats.static.cycleFluidTraits = {
    ...traits,
    ambientSlickBias: 0,
  };
  const body0 = bodilyFor(zeroBias)!;
  const expectedWet = Math.max(0, Math.min(1, body0.wetness01 + bias));
  assert(
    Math.abs(body.wetness01 - expectedWet) < 1e-9,
    `${id} ambient bias not applied: got ${body.wetness01} expected ${expectedWet}`
  );

  // Sleep pool multiplies cloth share only.
  const wake = accrueLeukorrhea(structuredClone(unit), 8, { sleeping: false });
  const sleepAcc = accrueLeukorrhea(structuredClone(unit), 8, {
    sleeping: true,
  });
  const expectedPool = T.cycle.overworldDischarge.sleepPoolMult * sleep;
  assert(
    Math.abs(sleepAcc.poolMult - expectedPool) < 1e-9,
    `${id} sleep poolMult ${sleepAcc.poolMult} ≠ ${expectedPool}`
  );
  if (wake.cloth01 > 0.001) {
    assert(
      sleepAcc.cloth01 > wake.cloth01 * 1.05,
      `${id} sleep cloth should exceed wake`
    );
  }

  // Menstrual rate: only nonzero on bleed days — still call for coverage.
  const mensRate = menstrualBleedRatePerHour(unit);

  rows.push({
    id,
    name: unit.name,
    leuk,
    mens,
    sleep,
    bias,
    leukRate,
    sleepCloth: sleepAcc.cloth01,
    wakeCloth: wake.cloth01,
    wetness01: body.wetness01,
  });

  console.log(
    `${unit.name.padEnd(22)} leuk×${leuk.toFixed(2)} mens×${mens.toFixed(2)} sleep×${sleep.toFixed(2)} bias ${bias >= 0 ? '+' : ''}${bias.toFixed(2)}  | rate/h ${leukRate.toFixed(4)} wet ${body.wetness01.toFixed(3)} mensRate ${mensRate.toFixed(4)}`
  );
}

// Relative spread: Deny (wet) > Lucy (dry) leukorrhea at same mucus would need
 // forced day — instead compare authored mults + Deny vs Lucy rates if both non-zero.
const deny = rows.find((r) => r.id === 'unit_merc_deny')!;
const lucy = rows.find((r) => r.id === 'unit_lucy')!;
const natalie = rows.find((r) => r.id === 'unit_natalie')!;
const lyn = rows.find((r) => r.id === 'unit_lyn')!;
assert(deny.leuk > lucy.leuk, 'Deny leukorrheaMult should exceed Lucy');
assert(natalie.mens > lyn.mens, 'Natalie menstrualFlowMult should exceed Lyn');
assert(deny.bias > lucy.bias, 'Deny ambient bias should exceed Lucy');

// Florina sleep pool highest among cast.
const florina = rows.find((r) => r.id === 'unit_florina')!;
assert(
  rows.every((r) => r.sleep <= florina.sleep + 1e-9),
  'Florina should have top (or tied) sleepPoolMult'
);

console.log('\nOK — all ♀ cast cycleFluidTraits authored and applied.');

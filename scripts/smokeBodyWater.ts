/**
 * Hydration, bladder, leaks, fear-void, thirst, bad water.
 * Run: npx tsx scripts/smokeBodyWater.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import { setEmotion } from '../src/utils/social/emotionState.ts';
import { planSocialTask } from '../src/utils/social/planSocialTask.ts';
import {
  advanceBodyWater,
  bladderFillAny,
  bladderUrge01,
  gutSicknessForUnit,
  gutWaterForUnit,
  hydrationForUnit,
  setBladderFill01,
  swallowDrinkVolume,
  thirst01,
} from '../src/utils/lewd/bladderFill.ts';
import { SAMPLE_DRINKS } from '../src/data/social/sampleDrinks.ts';
import { sipFromHeld, startHeldDrink } from '../src/utils/social/bloodAlcohol.ts';
import {
  applyFearIncontinence,
  drinkUnsafe,
  relieveBladder,
  startleLeak,
} from '../src/utils/lewd/bodyWaterEvents.ts';
import { computeFemaleSquirtVolume } from '../src/utils/lewd/fluidDischarge.ts';
import { femaleClimaxVolumeInputFromUnit } from '../src/utils/lewd/fluidDischarge.ts';
import { describeUnderwearWetness } from '../src/utils/lewd/undergarmentWetnessFlavor.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function clone(id: string): DetailedUnit {
  const u = getDetailedCharacter(id);
  if (!u) throw new Error(id);
  return structuredClone(u) as DetailedUnit;
}

function withBac(unit: DetailedUnit, bac: number): DetailedUnit {
  return {
    ...unit,
    socialStats: {
      ...unit.socialStats,
      dynamic: { ...unit.socialStats.dynamic, BAC: bac },
    },
  };
}

console.log('=== body water ===\n');

const dry = setBladderFill01(clone('unit_florina'), 0.3);
const later = advanceBodyWater(dry, 8);
assert(
  hydrationForUnit(later.unit) < hydrationForUnit(dry),
  'hydration falls over hours'
);
assert(
  bladderFillAny(later.unit) > bladderFillAny(dry),
  `bladder refills from water ${bladderFillAny(dry).toFixed(2)} → ${bladderFillAny(later.unit).toFixed(2)}`
);
assert(thirst01(later.unit) > thirst01(dry), 'thirst rises as she dries');

const parched = clone('unit_kent');
parched.lewdStats.dynamic.hydration01 = 0.2;
assert(thirst01(parched) > 0.4, 'low hydration is thirst');

const florina = setBladderFill01(clone('unit_florina'), 0.86);
const lyn = setBladderFill01(clone('unit_lyn'), 0.55);
const floLeak = startleLeak(florina);
const lynLeak = startleLeak(lyn);
assert(floLeak.leaked, 'Florina with a full bladder leaks when startled');
assert(!lynLeak.leaked, 'Lyn at a modest fill keeps hold');
assert(
  bladderFillAny(floLeak.unit) < bladderFillAny(florina),
  'a leak spends bladder'
);
const wet = describeUnderwearWetness(floLeak.unit);
assert(wet.contents === 'urine' && wet.size !== 'none', `urine patch ${wet.label}`);

const held = setBladderFill01(clone('unit_florina'), 0.9);
const relieved = relieveBladder(held);
assert(bladderFillAny(relieved.unit) < 0.15, 'latrine empties the bladder');
assert(bladderUrge01(relieved.unit) === 0, 'urge ends after relief');

const full = setBladderFill01(clone('unit_florina'), 1);
const empty = setBladderFill01(clone('unit_florina'), 0);
const tip = { edgeAtClimax: 90, arousalAtClimax: 85, climaxCountAfter: 1 };
const squirtFull = computeFemaleSquirtVolume(
  femaleClimaxVolumeInputFromUnit(full, tip)
);
const squirtEmpty = computeFemaleSquirtVolume(
  femaleClimaxVolumeInputFromUnit(empty, tip)
);
assert(squirtFull > squirtEmpty && squirtEmpty === 0, 'squirt spends this same bladder');

let scared = setBladderFill01(clone('unit_florina'), 0.8);
scared = setEmotion(scared, 'fear', 96);
const voided = applyFearIncontinence(scared);
assert(voided.voided, 'high fear voids Florina');
const again = applyFearIncontinence(voided.unit);
assert(!again.voided, 'the same fear peak does not void twice');
let steady = setBladderFill01(clone('unit_lyn'), 0.8);
steady = setEmotion(steady, 'fear', 80);
assert(!applyFearIncontinence(steady).voided, 'Lyn below her gate holds');

const sick = drinkUnsafe(clone('unit_wil'));
assert(gutSicknessForUnit(sick) > 0.4, 'unsafe water sickens');
assert(gutWaterForUnit(sick) > 0, 'the rest of the drink waits in the gut');

const plan = planSocialTask({
  taskId: 'draw_water',
  primary: clone('unit_florina'),
});
assert(plan.ok, plan.reason ?? 'draw water plans');
assert(
  plan.plan.completion.mutations.some((m) => m.type === 'drinkClean'),
  'thirst beat drinks clean water'
);
const startlePlan = planSocialTask({
  taskId: 'sudden_startle',
  primary: florina,
  partner: clone('unit_lyn'),
});
assert(
  startlePlan.ok &&
    startlePlan.plan.completion.mutations.some((m) => m.type === 'startleLeak'),
  'startle beat is wired'
);
const relievePlan = planSocialTask({
  taskId: 'relieve_self',
  primary: held,
});
assert(relievePlan.ok, 'relieve beat is ungated');
assert(
  relievePlan.plan.completion.mutations.some((m) => m.type === 'emptyBladder'),
  'relieve beat empties the bladder'
);

const soberTwo = advanceBodyWater(setBladderFill01(clone('unit_florina'), 0.3), 2);
const drunkTwo = advanceBodyWater(
  withBac(setBladderFill01(clone('unit_florina'), 0.3), 0.08),
  2
);
assert(
  bladderFillAny(drunkTwo.unit) > bladderFillAny(soberTwo.unit) + 0.12,
  'drunk kidneys fill the bladder faster'
);
assert(
  hydrationForUnit(drunkTwo.unit) < hydrationForUnit(soberTwo.unit) - 0.04,
  'the extra urine costs body water'
);

const lynSteady = setBladderFill01(clone('unit_lyn'), 0.7);
assert(!startleLeak(lynSteady).leaked, 'sober Lyn at a middling fill holds');
assert(
  startleLeak(withBac(lynSteady, 0.08)).leaked,
  'drunk Lyn at that fill leaks when startled'
);

const lynScared = setEmotion(setBladderFill01(clone('unit_lyn'), 0.8), 'fear', 90);
assert(!applyFearIncontinence(lynScared).voided, 'sober Lyn at fear 90 holds');
assert(
  applyFearIncontinence(withBac(lynScared, 0.08)).voided,
  'drunk Lyn at fear 90 loses hold'
);
const lynMild = setEmotion(setBladderFill01(clone('unit_lyn'), 0.8), 'fear', 80);
assert(
  !applyFearIncontinence(withBac(lynMild, 0.08)).voided,
  'a mild scare still holds while drunk'
);

const ale = SAMPLE_DRINKS.find((d) => d.id === 'ale');
const spirits = SAMPLE_DRINKS.find((d) => d.id === 'spirits');
if (!ale || !spirits) throw new Error('sample drinks');
const pint = swallowDrinkVolume(clone('unit_sain'), ale.volumeMl);
const shot = swallowDrinkVolume(clone('unit_sain'), spirits.volumeMl);
assert(
  gutWaterForUnit(pint) > gutWaterForUnit(shot) + 0.1,
  'ale leaves more water in the gut than a shot'
);
assert(
  hydrationForUnit(pint) > hydrationForUnit(shot),
  'ale wets the body more than spirits'
);
const gulp = sipFromHeld(clone('unit_sain'), startHeldDrink(ale), 'gulp');
assert(
  hydrationForUnit(gulp.unit) > hydrationForUnit(clone('unit_sain')),
  'a gulp of ale is water as well as ethanol'
);

console.log(
  `8h water: hydration ${hydrationForUnit(later.unit).toFixed(2)} · bladder ${bladderFillAny(later.unit).toFixed(2)} · thirst ${thirst01(later.unit).toFixed(2)}`
);
console.log(
  `startle Florina leaked (${wet.label}) · Lyn held · fear void spent to ${bladderFillAny(voided.unit).toFixed(2)}`
);
console.log(
  `drunk 2h bladder ${bladderFillAny(drunkTwo.unit).toFixed(2)} vs sober ${bladderFillAny(soberTwo.unit).toFixed(2)} · hydration ${hydrationForUnit(drunkTwo.unit).toFixed(2)} vs ${hydrationForUnit(soberTwo.unit).toFixed(2)}`
);
console.log(`squirt full ${squirtFull.toFixed(3)} · empty ${squirtEmpty.toFixed(3)}`);
console.log('\nOK — body water');

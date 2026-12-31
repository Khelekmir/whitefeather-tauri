/**
 * Sex-keyed post-climax arousal settling.
 * ♂: sharp drop + modest afterglow. ♀: mild dip + high afterglow floor.
 *
 * Usage: npx tsx scripts/smokeClimaxArousalBySex.ts
 */

import {
  climaxArousalAfterSettling,
  climaxArousalSettlingForSex,
  createEncounterArousalState,
  updateEncounterArousal,
} from '../src/utils/lewd/encounterArousal.ts';
import { LEWD_TUNING as T } from '../src/utils/lewd/lewdTuning.ts';

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

const tipA = 47;
const prior0 = 0;
const prior2 = 2;

const male0 = climaxArousalAfterSettling(tipA, prior0, 'M');
const female0 = climaxArousalAfterSettling(tipA, prior0, 'F');
const male2 = climaxArousalAfterSettling(tipA, prior2, 'M');
const female2 = climaxArousalAfterSettling(tipA, prior2, 'F');
const omitted = climaxArousalAfterSettling(tipA, prior0, undefined);

const SM = climaxArousalSettlingForSex('M');
const SF = climaxArousalSettlingForSex('F');

console.log('settling @ tipA=', tipA);
console.log(
  `  M prior0 → ${male0} (drop ${SM.drop}, floor ${SM.afterglowFloor})`
);
console.log(
  `  F prior0 → ${female0} (drop ${SF.drop}, floor ${SF.afterglowFloor})`
);
console.log(`  M prior2 → ${male2}`);
console.log(`  F prior2 → ${female2}`);
console.log(`  omitted sex → ${omitted} (expects male)`);

assert(male0 < tipA - 20, `♂ first climax should cliff hard (got ${male0})`);
assert(
  female0 >= SF.afterglowFloor - 0.01,
  `♀ first climax should sit on/above high afterglow (got ${female0})`
);
assert(
  female0 > male0 + 12,
  `♀ residual should clearly exceed ♂ (F ${female0} vs M ${male0})`
);
assert(
  female0 <= tipA + 0.01,
  `♀ mild dip must not rise above tip (got ${female0})`
);
assert(omitted === male0, 'omitted sex must use male settling');
assert(
  female2 >= female0 - 0.01,
  `♀ later climaxes should keep or raise afterglow floor (p0 ${female0} p2 ${female2})`
);
assert(
  T.encounter.climaxArousalBySex.F.afterglowFloor >
    T.encounter.climaxArousalBySex.M.afterglowFloor,
  'tuning: ♀ afterglowFloor > ♂'
);
assert(
  T.encounter.climaxArousalBySex.F.drop <
    T.encounter.climaxArousalBySex.M.drop,
  'tuning: ♀ drop < ♂'
);

/** Drive a tip through the integrator and compare post-A by sex. */
function tipOnce(sex: 'M' | 'F') {
  let s = createEncounterArousalState();
  // E must clear tipPush-scaled minEdge (full physio×erogenous push ~6.2 → cap 56).
  s = {
    ...s,
    arousal: 55,
    edge: 58,
    receptivity: 1,
  };
  const r = updateEncounterArousal(s, {
    psychQuality: 1,
    physioQuality: 1,
    erogenous: 1,
    deltaT: 1,
    sex,
  });
  return r;
}

const tipM = tipOnce('M');
const tipF = tipOnce('F');

console.log('integrator tip:');
console.log(
  `  M climaxed=${tipM.climaxed} tipA=${tipM.arousalAtClimax} afterA=${tipM.arousal} refractory=${tipM.refractorySecondsRemaining}`
);
console.log(
  `  F climaxed=${tipF.climaxed} tipA=${tipF.arousalAtClimax} afterA=${tipF.arousal} refractory=${tipF.refractorySecondsRemaining}`
);

assert(tipM.climaxed && tipF.climaxed, 'both sexes should tip from A55 E58 full push');
assert(
  tipF.arousal > tipM.arousal + 10,
  `integrator ♀ afterA should beat ♂ (F ${tipF.arousal} vs M ${tipM.arousal})`
);
assert(tipM.refractorySecondsRemaining > 0, '♂ gets refractory');
assert(tipF.refractorySecondsRemaining === 0, '♀ no refractory');
assert(
  tipF.arousal >= T.encounter.climaxArousalBySex.F.afterglowFloor - 0.05,
  `♀ integrator afterA on/above afterglow floor (got ${tipF.arousal})`
);

console.log('smokeClimaxArousalBySex: ok');

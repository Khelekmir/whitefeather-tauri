/**
 * Aggressor relative stances — eligibility, defaults, gates, struggle distract.
 * Usage: npx tsx scripts/smokeCombatLewdAggressorStances.ts
 */
import {
  defaultAggressorStance,
  listAggressorStancesForPair,
  listShiftStanceOptions,
  penetrateModesAllowedByStance,
  pickNpcFemaleStanceShift,
  stanceAllows,
} from '../src/data/combat/combatLewdAggressorStances.ts';
import { struggleEscapeDelta01 } from '../src/utils/combat/combatLewdVictimResolve.ts';

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}

// handsKneesRear M×F
const hkMF = listAggressorStancesForPair({
  victimIntent: 'handsKneesRear',
  aggressorSex: 'M',
  victimSex: 'F',
}).map((s) => s.id);
assert(hkMF.includes('hkMounting') && hkMF.includes('hkKneelBehindOral'), 'HK M×F stances');
assert(hkMF.includes('hkFaceMountOral'), 'HK M×F face-mount oral');
assert(
  defaultAggressorStance({
    victimIntent: 'handsKneesRear',
    aggressorSex: 'M',
    victimSex: 'F',
  }) === 'hkMounting',
  'HK M×F default mounting'
);
assert(stanceAllows('hkMounting', 'penetrate'), 'mounting penetrate');
assert(!stanceAllows('hkMounting', 'oralGive'), 'mounting blocks oralGive');
assert(!stanceAllows('hkMounting', 'prepOral'), 'mounting blocks prepOral');
assert(stanceAllows('hkKneelBehindOral', 'oralGive'), 'kneel oral give');
assert(!stanceAllows('hkKneelBehindOral', 'penetrate'), 'kneel blocks penetrate');
assert(stanceAllows('hkFaceMountOral', 'oralTake'), 'HK face-mount oralTake');
assert(!stanceAllows('hkFaceMountOral', 'penetrate'), 'HK face-mount blocks penetrate');
assert(
  listAggressorStancesForPair({
    victimIntent: 'handsKneesRear',
    aggressorSex: 'M',
    victimSex: 'F',
  }).find((s) => s.id === 'hkFaceMountOral')?.allow.touchReach === 'faceMountReach',
  'HK face-mount breast reach'
);

// F aggressor HK — rear oral + face-mount (M→M deferred; F×M still oral seed)
const hkFF = listAggressorStancesForPair({
  victimIntent: 'handsKneesRear',
  aggressorSex: 'F',
  victimSex: 'F',
}).map((s) => s.id);
assert(hkFF.includes('hkKneelBehindOral'), 'HK F×F kneel oral');
assert(hkFF.includes('hkFaceMountOral'), 'HK F×F face-mount');
assert(
  defaultAggressorStance({
    victimIntent: 'handsKneesRear',
    aggressorSex: 'F',
    victimSex: 'M',
  }) === 'hkKneelBehindOral',
  'HK F×M oral only'
);

// pinSupine sex matrix
assert(
  defaultAggressorStance({
    victimIntent: 'pinSupine',
    aggressorSex: 'M',
    victimSex: 'F',
  }) === 'supineMissionary',
  'supine M×F missionary'
);
assert(
  defaultAggressorStance({
    victimIntent: 'pinSupine',
    aggressorSex: 'F',
    victimSex: 'M',
  }) === 'supineMountFacing',
  'supine F×M mount facing'
);
assert(
  defaultAggressorStance({
    victimIntent: 'pinSupine',
    aggressorSex: 'F',
    victimSex: 'F',
  }) === 'supineBodyPress',
  'supine F×F body press seed'
);

const ffSupine = listAggressorStancesForPair({
  victimIntent: 'pinSupine',
  aggressorSex: 'F',
  victimSex: 'F',
}).map((s) => s.id);
assert(ffSupine.includes('supineBodyPress'), 'body press listed');
assert(ffSupine.includes('supineFaceMountOral'), 'face mount listed');
assert(ffSupine.includes('supineKneelTribadism'), 'tribadism listed');
assert(ffSupine.includes('supineCunniLower'), 'cunni listed');
assert(ffSupine.includes('supineSixtyNine'), 'ff sixty-nine listed');

const mfSupine = listAggressorStancesForPair({
  victimIntent: 'pinSupine',
  aggressorSex: 'M',
  victimSex: 'F',
}).map((s) => s.id);
assert(mfSupine.includes('supineSixtyNine'), 'mf sixty-nine listed');
assert(mfSupine.includes('supineMissionary'), 'mf missionary listed');
assert(mfSupine.includes('supineCunniLower'), 'mf cunni listed');

const fmSupine = listAggressorStancesForPair({
  victimIntent: 'pinSupine',
  aggressorSex: 'F',
  victimSex: 'M',
}).map((s) => s.id);
assert(fmSupine.includes('supineSixtyNine'), 'fm sixty-nine listed');
assert(fmSupine.includes('supineMountFacing'), 'fm mount facing listed');

assert(stanceAllows('supineBodyPress', 'kissFace'), 'body press kiss');
assert(!stanceAllows('supineBodyPress', 'oralGive'), 'body press no oralGive');
assert(!stanceAllows('supineBodyPress', 'oralTake'), 'body press no oralTake');

assert(stanceAllows('supineSixtyNine', 'oralGive'), '69 oralGive');
assert(stanceAllows('supineSixtyNine', 'oralTake'), '69 oralTake');
assert(!stanceAllows('supineSixtyNine', 'penetrate'), '69 no penetrate');
assert(!stanceAllows('supineSixtyNine', 'kissFace'), '69 no kissFace');
assert(
  listAggressorStancesForPair({
    victimIntent: 'pinSupine',
    aggressorSex: 'M',
    victimSex: 'F',
  }).find((s) => s.id === 'supineSixtyNine')?.allow.touchReach ===
    'sixtyNineMutual',
  '69 sixtyNineMutual reach'
);

assert(penetrateModesAllowedByStance('hkMounting', 'vaginal'), 'mount vaginal ok');
assert(!penetrateModesAllowedByStance('hkMounting', 'oralGive'), 'mount oralGive blocked');
assert(penetrateModesAllowedByStance('supineCunniLower', 'oralGive'), 'cunni oralGive');
assert(!penetrateModesAllowedByStance('supineCunniLower', 'vaginal'), 'cunni vaginal blocked');
assert(penetrateModesAllowedByStance('supineSixtyNine', 'oralGive'), '69 mode oralGive');
assert(penetrateModesAllowedByStance('supineSixtyNine', 'oralTake'), '69 mode oralTake');
assert(!penetrateModesAllowedByStance('supineSixtyNine', 'vaginal'), '69 mode vaginal blocked');

// Shift stance options
const shifts = listShiftStanceOptions({
  victimIntent: 'handsKneesRear',
  aggressorSex: 'M',
  victimSex: 'F',
  current: 'hkMounting',
});
assert(
  shifts.some((s) => s.stance === 'hkKneelBehindOral'),
  'shift to kneel'
);
assert(
  shifts.some((s) => s.stance === 'hkFaceMountOral'),
  'shift to face-mount'
);
assert(shifts.length === 2, 'HK M×F has two shift targets');
assert(shifts[0]!.costSeconds >= 1.2, 'shift stance cost');

// M×M empty
assert(
  listAggressorStancesForPair({
    victimIntent: 'pinSupine',
    aggressorSex: 'M',
    victimSex: 'M',
  }).length === 0,
  'M×M empty'
);

// pinProne — flat press ≠ HK mounting
assert(
  defaultAggressorStance({
    victimIntent: 'pinProne',
    aggressorSex: 'M',
    victimSex: 'F',
  }) === 'pronePress',
  'prone M×F defaults to pronePress'
);
assert(
  defaultAggressorStance({
    victimIntent: 'pinProne',
    aggressorSex: 'F',
    victimSex: 'F',
  }) === 'proneBodyPress',
  'prone F defaults to body press'
);
const proneMF = listAggressorStancesForPair({
  victimIntent: 'pinProne',
  aggressorSex: 'M',
  victimSex: 'F',
}).map((s) => s.id);
assert(proneMF.includes('pronePress'), 'pronePress listed');
assert(proneMF.includes('proneKneelRearOral'), 'proneKneelRearOral listed');
assert(proneMF.includes('proneBodyPress'), 'proneBodyPress listed');
assert(!proneMF.includes('hkMounting'), 'prone ≠ HK mounting');
assert(stanceAllows('pronePress', 'penetrate'), 'pronePress penetrate');
assert(!stanceAllows('pronePress', 'oralGive'), 'pronePress no oralGive');
assert(!stanceAllows('pronePress', 'kissFace'), 'pronePress no kiss');
assert(
  listAggressorStancesForPair({
    victimIntent: 'pinProne',
    aggressorSex: 'M',
    victimSex: 'F',
  }).find((s) => s.id === 'pronePress')?.allow.touchReach === 'proneDorsal',
  'pronePress proneDorsal reach'
);

// Struggle distract: shiftStance uses same pendingStrip flag path
const base = struggleEscapeDelta01({
  hitCount: 1,
  totalBeats: 3,
  pendingStrip: false,
});
const boosted = struggleEscapeDelta01({
  hitCount: 1,
  totalBeats: 3,
  pendingStrip: true,
});
assert(boosted > base, `distract boost ${base} → ${boosted}`);

// NPC ♀ motive
const berserkPick = pickNpcFemaleStanceShift({
  victimIntent: 'pinSupine',
  victimSex: 'F',
  current: 'supineBodyPress',
  berserk: true,
  rng: () => 0.1,
});
assert(
  berserkPick === 'supineFaceMountOral' ||
    berserkPick === 'supineSixtyNine' ||
    berserkPick === 'supineKneelTribadism',
  `berserk prefer own pleasure got ${berserkPick}`
);
const seducePick = pickNpcFemaleStanceShift({
  victimIntent: 'pinSupine',
  victimSex: 'F',
  current: 'supineBodyPress',
  berserk: false,
  rng: () => 0.1,
});
assert(
  seducePick === 'supineCunniLower' || seducePick === 'supineSixtyNine',
  `seduction prefer victim-pleasure oral got ${seducePick}`
);

console.log(
  JSON.stringify(
    {
      ok: true,
      hkMF,
      ffSupine,
      berserkPick,
      seducePick,
      struggleBoost: { base, boosted },
    },
    null,
    2
  )
);

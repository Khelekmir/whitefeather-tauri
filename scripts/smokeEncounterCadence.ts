/**
 * Smoke: ≤10s encounter cadence + schedule (land-at-P, defender first-delay, push-back).
 * Run: npx tsx scripts/smokeEncounterCadence.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import {
  applyPushBack,
  buildEncounterSchedule,
  previewSwingTimes,
  qteStartTime,
} from '../src/utils/combat/combatEncounterSchedule.ts';
import {
  baseDurationMsFromAttackPeriod,
  scaleRhythmWindow,
} from '../src/utils/combat/attackRhythm.ts';
import {
  countLandsInWindow,
  defenderFirstDelaySeconds,
  encounterSwingInterval,
  encounterSwingPeriodMult,
  landTimesInWindow,
  landTimesWithFirstDelay,
} from '../src/utils/combat/encounterCadence.ts';
import { fighterAttackPeriod } from '../src/utils/combat/fighterEncounterPeriod.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function round3(n: number) {
  return Math.round(n * 1000) / 1000;
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}

// --- floor(T/P) land-at-P table ---
const cases: { P: number; T: number; expect: number[]; n: number }[] = [
  { P: 2.5, T: 10, expect: [2.5, 5, 7.5, 10], n: 4 },
  { P: 2.6, T: 10, expect: [2.6, 5.2, 7.8], n: 3 },
  { P: 9, T: 10, expect: [9], n: 1 },
  { P: 5, T: 3, expect: [3], n: 1 }, // floor=0 → one land at min(P,T)
];

for (const c of cases) {
  const n = countLandsInWindow(c.T, c.P);
  const times = landTimesInWindow(c.T, c.P);
  console.log(`P=${c.P} T=${c.T} → n=${n} lands`, times);
  assert(n === c.n, `count for P=${c.P}: expected ${c.n} got ${n}`);
  assert(
    times.length === c.expect.length &&
      times.every((t, i) => Math.abs(t - c.expect[i]) < 1e-6),
    `times for P=${c.P}: expected ${c.expect} got ${times}`
  );
}

// --- defender first delay: max(1, 0.3P) ---
assert(defenderFirstDelaySeconds(2) === 1, 'P=2 → delay 1 (min)');
assert(
  Math.abs(defenderFirstDelaySeconds(4) - 1.2) < 1e-9,
  'P=4 → delay 1.2'
);
assert(
  landTimesWithFirstDelay(10, 4, 1.2).join(',') === '5.2,9.2',
  'P=4 delay 1.2 → 5.2/9.2'
);
assert(
  landTimesWithFirstDelay(10, 2, 1).join(',') === '3,5,7,9',
  'P=2 delay 1 → 3/5/7/9'
);

// --- schedule: Patt=2.5 Pdef=2.0 → defender from start at P+1 ---
const sched = buildEncounterSchedule({
  remainingSeconds: 10,
  attackerPeriod: 2.5,
  defenderPeriod: 2.0,
});
const preview = previewSwingTimes(sched);
console.log('Schedule att', preview.attacker);
console.log('Schedule def', preview.defender);
assert(
  preview.attacker.join(',') === '2.5,5,7.5,10',
  'attacker lands 2.5/5/7.5/10'
);
assert(preview.defender[0] === 3, 'first counter at 3 (2+1)');
assert(
  preview.defender.join(',') === '3,5,7,9',
  `defender lands expected 3/5/7/9 got ${preview.defender}`
);

const schedSlow = buildEncounterSchedule({
  remainingSeconds: 10,
  attackerPeriod: 2.5,
  defenderPeriod: 4.0,
});
const previewSlow = previewSwingTimes(schedSlow);
assert(
  previewSlow.defender.join(',') === '5.2,9.2',
  `slow defender 5.2/9.2 got ${previewSlow.defender}`
);

// --- push-back: hit at 3.0 delays only next attacker land 5.0 → 6.0 ---
const pushed = applyPushBack(sched, 'attacker', 3.0, 1);
const after = previewSwingTimes(pushed);
console.log('After push-back att', after.attacker);
assert(after.attacker[0] === 2.5, 'first land unchanged');
assert(after.attacker[1] === 6, `second land 6.0 got ${after.attacker[1]}`);
assert(
  after.attacker.join(',') === '2.5,6,7.5,10',
  `later lands stay put; got ${after.attacker}`
);

// QTE start offset
const start = qteStartTime(2.5, 1100);
assert(Math.abs(start - 1.4) < 1e-6, `qte start 1.4 got ${start}`);
console.log('QTE start for land 2.5 / 1100ms →', start);

// Live fighters (Amberyl vs Sain) periods
const amberyl = fighter('unit_amberyl');
const sain = fighter('unit_sain');
const pAtt = fighterAttackPeriod(amberyl, 'attacker');
const pDef = fighterAttackPeriod(sain, 'defender');
console.log(
  `Amberyl attacker P=${pAtt.period} (base ${pAtt.basePeriod} ×stat ${pAtt.statMult} ×cond ${pAtt.conditionMult} ×wt ${pAtt.weightMult}) ${pAtt.weaponType}`
);
console.log(
  `Sain defender P=${pDef.period} (base ${pDef.basePeriod} ×stat ${pDef.statMult} ×cond ${pDef.conditionMult} ×wt ${pDef.weightMult}) ${pDef.weaponType}`
);
assert(pAtt.period > 0 && pDef.period > 0, 'periods positive');
assert(
  pAtt.weaponType === 'dagger' || pAtt.basePeriod <= 1.75,
  'Amberyl dagger-ish period should be short (~30% faster table)'
);
assert(
  Math.abs(COMBAT_TUNING.encounter.basePeriodByWeaponType.lance - 2.8) < 1e-9,
  'lance base ~2.8 after ×0.7 speedup'
);

const live = buildEncounterSchedule({
  remainingSeconds: 10,
  attackerPeriod: pAtt.period,
  defenderPeriod: pDef.period,
});
console.log(
  'Live 10s preview',
  previewSwingTimes(live),
  `att×${previewSwingTimes(live).attacker.length} def×${previewSwingTimes(live).defender.length}`
);

// Period → QTE duration (proportional scalers + relative clamp)
const q = COMBAT_TUNING.encounter.qteFromPeriod;
const baseDagger = baseDurationMsFromAttackPeriod(2.0);
const baseLance = baseDurationMsFromAttackPeriod(4.0);
assert(
  Math.abs(baseDagger - Math.round(2.0 * 1000 * q.periodFraction)) < 1,
  `dagger base duration from P`
);
assert(baseLance > baseDagger, 'slower weapon → longer collapse base');
const winDagger = scaleRhythmWindow({
  windowFactor: 1,
  competence: 1,
  speedFactor: 0.5,
  luckFactor: 0.5,
  attackPeriodSeconds: 2.0,
});
const winLance = scaleRhythmWindow({
  windowFactor: 1,
  competence: 1,
  speedFactor: 0.5,
  luckFactor: 0.5,
  attackPeriodSeconds: 4.0,
});
console.log(
  `QTE duration dagger P=2 → ${winDagger.durationMs}ms · lance P=4 → ${winLance.durationMs}ms`
);
assert(winLance.durationMs > winDagger.durationMs, 'lance QTE longer than dagger');
const winLowSkill = scaleRhythmWindow({
  windowFactor: 1,
  competence: 0.2,
  speedFactor: 0.5,
  luckFactor: 0.5,
  attackPeriodSeconds: 2.8,
});
const winHighSkill = scaleRhythmWindow({
  windowFactor: 1,
  competence: 1.2,
  speedFactor: 0.5,
  luckFactor: 0.5,
  attackPeriodSeconds: 2.8,
});
const baseSword = baseDurationMsFromAttackPeriod(2.8);
assert(
  winLowSkill.durationMs >= baseSword * q.relativeMultMin - 1,
  'low skill still within relative floor'
);
assert(
  winHighSkill.durationMs <= baseSword * q.relativeMultMax + 1,
  'high skill still within relative ceiling'
);
assert(
  winHighSkill.durationMs >= winLowSkill.durationMs,
  'higher competence → longer (or equal) collapse vs untrained haste'
);
console.log(
  `Same P=2.8 competence 0.2 → ${winLowSkill.durationMs}ms · 1.2 → ${winHighSkill.durationMs}ms (clamp [${(baseSword * q.relativeMultMin).toFixed(0)}, ${(baseSword * q.relativeMultMax).toFixed(0)}])`
);

// --- period jitter (up to ±20% on each swing gap when rng is passed) ---
assert(
  Math.abs(COMBAT_TUNING.encounter.periodJitter - 0.2) < 1e-9,
  'periodJitter default ±20%'
);
assert(encounterSwingPeriodMult() === 1, 'no rng → mult 1');
assert(
  Math.abs(encounterSwingInterval(2.5) - 2.5) < 1e-9,
  'no rng → interval = P'
);

// Deterministic rng: always 1 → mult = 1 + 1*0.2 = 1.2 → interval = 1.2P (slower)
const alwaysOne = () => 1;
assert(
  Math.abs(encounterSwingPeriodMult(alwaysOne) - 1.2) < 1e-9,
  'rng=1 → +20% period'
);
assert(
  Math.abs(encounterSwingInterval(2.5, alwaysOne) - 3) < 1e-6,
  'P=2.5 @ +20% → interval 3.0'
);

// rng=0 → mult = 1 - 0.2 = 0.8 → interval = 0.8P (faster)
const alwaysZero = () => 0;
assert(
  Math.abs(encounterSwingPeriodMult(alwaysZero) - 0.8) < 1e-9,
  'rng=0 → −20% period'
);
assert(
  Math.abs(encounterSwingInterval(2.5, alwaysZero) - 2) < 1e-6,
  'P=2.5 @ −20% → interval 2.0'
);

const gapSlow = round3(2.5 * 1.2);
const jitteredAtt = landTimesInWindow(10, 2.5, alwaysOne);
console.log('Jittered att (+20% period, P=2.5)', jitteredAtt);
assert(
  jitteredAtt.every((t, i) => Math.abs(t - round3((i + 1) * gapSlow)) < 1e-6),
  `+20% lands every 1.2P; got ${jitteredAtt}`
);
assert(
  jitteredAtt.join(',') !== '2.5,5,7.5,10',
  'jittered lands differ from metronomic'
);

const jitterSched = buildEncounterSchedule({
  remainingSeconds: 10,
  attackerPeriod: 2.5,
  defenderPeriod: 2.0,
  rng: alwaysOne,
});
const jitterPreview = previewSwingTimes(jitterSched);
console.log('Jittered schedule att', jitterPreview.attacker);
console.log('Jittered schedule def', jitterPreview.defender);
assert(
  jitterPreview.attacker.join(',') !== '2.5,5,7.5,10',
  'live schedule with rng is not metronomic'
);
// Defender first = delay(1) + 1.2P; then + 1.2P …
const defGap = 2 * 1.2;
const defFirst = 1 + defGap;
assert(
  Math.abs(jitterPreview.defender[0] - round3(defFirst)) < 1e-6,
  `def first ~${defFirst}; got ${jitterPreview.defender[0]}`
);

console.log('smokeEncounterCadence OK');

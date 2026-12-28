/**
 * Smoke: wound-shock HP budget from itemized parts (⊥ blood).
 * Run: npx tsx scripts/smokeWoundHp.ts
 */
import {
  createDefaultItemizedHealth,
  type BodyPartId,
  type ItemizedHealth,
} from '../src/types/characters.ts';
import { BODYPART_VITALITY } from '../src/data/combat/bodypartVitality.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';
import {
  deriveHealthFromItemized,
  partShockContribution,
} from '../src/utils/combat/deriveHealthPool.ts';
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getBloodStatus } from '../src/utils/combat/bloodVolume.ts';
import { syncCombatIncapacitation } from '../src/utils/combat/syncCombatIncapacitation.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const CAP = 100;
const WH = COMBAT_TUNING.woundHp;

function frac(itemized: ItemizedHealth): number {
  return deriveHealthFromItemized(itemized, CAP).hpFraction;
}

function ruin(parts: BodyPartId[], health = 0): ItemizedHealth {
  const h = createDefaultItemizedHealth();
  for (const p of parts) h[p].health = health;
  return h;
}

function setHealth(
  base: ItemizedHealth,
  patch: Partial<Record<BodyPartId, number>>
): ItemizedHealth {
  const h = structuredClone(base);
  for (const [p, v] of Object.entries(patch) as [BodyPartId, number][]) {
    h[p].health = v;
  }
  return h;
}

console.log('— woundHp tuning —');
console.log(
  `  damageExp=${WH.damageExp} budget=${WH.incapacityBudget} neck/head shock=${BODYPART_VITALITY.neck.shockWeight}/${BODYPART_VITALITY.head.shockWeight}`
);
assert(WH.incapacityBudget === 100, 'budget 100');
assert(BODYPART_VITALITY.neck.shockWeight >= WH.incapacityBudget, 'neck fills budget');
assert(BODYPART_VITALITY.head.shockWeight >= WH.incapacityBudget, 'head fills budget');

const healthy = createDefaultItemizedHealth();
assert(Math.abs(frac(healthy) - 1) < 1e-9, 'healthy = 1');

const scratch = setHealth(healthy, { upperArmRight: 0.9 });
const scratchFrac = frac(scratch);
console.log(`  light arm scratch (0.9) → ${(scratchFrac * 100).toFixed(2)}% HP`);
assert(scratchFrac >= 0.97, `scratch should chip slightly; got ${scratchFrac}`);

const foot = ruin(['footLeft']);
const footFrac = frac(foot);
console.log(`  ruined foot → ${(footFrac * 100).toFixed(2)}% HP`);
assert(1 - footFrac <= 0.05 + 1e-9, `foot ≤5% lost; lost ${1 - footFrac}`);

const armParts: BodyPartId[] = [
  'shoulderRight',
  'upperArmRight',
  'lowerArmRight',
  'handRight',
];
const arm = ruin(armParts);
const armLost = 1 - frac(arm);
console.log(`  ruined right arm chain → lost ${(armLost * 100).toFixed(1)}%`);
assert(armLost >= 0.2 && armLost <= 0.35, `arm lost 20–35%; got ${armLost}`);

const groin = ruin(['groin']);
const groinLost = 1 - frac(groin);
console.log(`  ruined groin → lost ${(groinLost * 100).toFixed(1)}%`);
assert(groinLost >= 0.6 && groinLost <= 0.8, `groin lost 60–80%; got ${groinLost}`);

const head = ruin(['head']);
const headFrac = frac(head);
console.log(`  ruined head → ${(headFrac * 100).toFixed(1)}% HP`);
assert(headFrac <= WH.incapHealthEpsilon, 'ruined head → HP empty');

const neck = ruin(['neck']);
const neckFrac = frac(neck);
console.log(`  ruined neck → ${(neckFrac * 100).toFixed(1)}% HP`);
assert(neckFrac <= WH.incapHealthEpsilon, 'ruined neck → HP empty');

const comboParts: BodyPartId[] = [
  ...armParts,
  'thighInnerLeft',
  'thighOuterLeft',
  'kneeLeft',
  'lowerLegLeft',
  'footLeft',
  'chestLeft',
];
const combo = ruin(comboParts);
const comboFrac = frac(combo);
console.log(
  `  ruined arm + leg + chest → ${(comboFrac * 100).toFixed(1)}% HP (shock ${deriveHealthFromItemized(combo, CAP).shockLoad.toFixed(1)})`
);
assert(comboFrac <= WH.incapHealthEpsilon, 'multi-limb + chest → HP empty');

// Blood factor ignored
const withFakeBlood = deriveHealthFromItemized(healthy, CAP, 2.5, 0.5);
assert(
  Math.abs(withFakeBlood.hpFraction - 1) < 1e-9,
  'blood vitality arg must not affect wound HP'
);

// Convex: half-damage head contributes less than half of full ruin
const halfHead = partShockContribution('head', 0.5);
const fullHead = partShockContribution('head', 0);
console.log(
  `  head shock at 50% health ${halfHead.toFixed(1)} vs ruin ${fullHead.toFixed(1)} (ratio ${(halfHead / fullHead).toFixed(2)})`
);
assert(halfHead < fullHead * 0.5, 'convex curve: mid damage < half of ruin');

// Sync incap
const amberyl = getDetailedCharacter('unit_amberyl');
assert(amberyl, 'amberyl exists');
const unit = structuredClone(amberyl);
unit.combatStats.itemizedHealth = ruin(['neck']);
unit.combatStats.incapacitated = false;
unit.combatStats.base.bloodLoss = 0;
const sync = syncCombatIncapacitation(unit);
console.log(
  `  sync neck ruin → HP ${sync.healthCurrent}/${sync.healthCap} incap=${sync.incapacitated} cause=${sync.cause}`
);
assert(sync.incapacitated && sync.cause === 'woundHp', 'neck ruin incapacitates');
assert(
  sync.healthCurrent <= sync.healthCap * WH.incapHealthEpsilon,
  'HP empty on sync'
);

// Blood collapse incap (HP still full from wounds)
const unitBlood = structuredClone(amberyl);
unitBlood.combatStats.itemizedHealth = createDefaultItemizedHealth();
unitBlood.combatStats.incapacitated = false;
unitBlood.combatStats.organs = { heart: 1, lungLeft: 1, lungRight: 1 };
const vol = getBloodStatus(unitBlood).volumeLiters;
unitBlood.combatStats.base.bloodLoss =
  vol * COMBAT_TUNING.bloodStamina.collapseLostFraction;
const syncBlood = syncCombatIncapacitation(unitBlood);
console.log(
  `  sync blood collapse → HP ${syncBlood.healthCurrent} incap=${syncBlood.incapacitated} cause=${syncBlood.cause}`
);
assert(
  syncBlood.incapacitated && syncBlood.cause === 'bloodCollapse',
  'blood collapse incapacitates with full wound HP'
);
assert(syncBlood.hpFraction >= 0.99, 'wound HP still full under blood collapse');

console.log('\nOK smokeWoundHp');

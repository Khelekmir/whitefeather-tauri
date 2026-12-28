/**
 * Smoke: predatory Subdue scoring — lust/heat/phys ranking, health gate, berserk.
 * Run: npx tsx scripts/smokePredatoryAi.ts
 */
import {
  getDetailedCharacter,
  listDetailedCharacters,
} from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import { buildCastRelationshipGraph } from '../src/data/social/castRelationshipSeeds.ts';
import {
  evaluatePredatoryIntent,
  scorePredatoryInterest,
} from '../src/utils/combat/predatoryAi.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';
import { bondFromEdge } from '../src/utils/lewd/intimacyBond.ts';
import { getEdge } from '../src/utils/social/relationshipState.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}

const graph = buildCastRelationshipGraph(listDetailedCharacters());

console.log('— Kent ranks Lyn above Serra (seeded heat + phys) —');
const kent = fighter('unit_kent');
kent.unit.lewdStats.dynamic.lust = 70; // above lustFloor
const lyn = fighter('unit_lyn');
const serra = fighter('unit_serra');
const vsLyn = scorePredatoryInterest(kent, lyn, { graph });
const vsSerra = scorePredatoryInterest(kent, serra, { graph });
console.log(
  `  Lyn  score=${vsLyn.score} heat=${vsLyn.heat01} phys=${vsLyn.phys01} prefer=${vsLyn.preferSubdue}`
);
console.log(
  `  Serra score=${vsSerra.score} heat=${vsSerra.heat01} phys=${vsSerra.phys01} prefer=${vsSerra.preferSubdue}`
);
assert(vsLyn.heat01 >= vsSerra.heat01, 'Kent heat toward Lyn ≥ Serra');
assert(vsLyn.score > vsSerra.score, 'Kent prefers Lyn over Serra');

const edgeKentLyn = bondFromEdge(getEdge(graph, 'unit_kent', 'unit_lyn'));
assert(edgeKentLyn.desireHeat === 12, `seed heat Kent→Lyn is 12, got ${edgeKentLyn.desireHeat}`);

console.log('— intent Subdue when prefer —');
const intentLyn = evaluatePredatoryIntent(kent, lyn, {
  graph,
  rng: () => 0.9, // clothing path
});
assert(intentLyn.kind === 'subdue', `expected subdue, got ${intentLyn.kind}`);
assert(intentLyn.kind === 'subdue' && intentLyn.locus === 'clothing', 'clothing grab');

console.log('— low lust → Attack —');
const cold = fighter('unit_kent');
cold.unit.lewdStats.dynamic.lust = 10;
const coldScore = scorePredatoryInterest(cold, lyn, { graph });
assert(!coldScore.lustFloorMet, 'lust floor fails');
assert(!coldScore.preferSubdue, 'no prefer');
assert(
  evaluatePredatoryIntent(cold, lyn, { graph }).kind === 'attack',
  'cold → attack'
);

console.log('— health gate blocks; berserk bypasses —');
const hurt = fighter('unit_sain');
hurt.unit.lewdStats.dynamic.lust = 70;
hurt.unit.combatStats.base.healthCurrent =
  hurt.unit.combatStats.base.health * 0.4;
hurt.unit.combatStats.itemizedHealth.chestLeft.bleed = 0.6;
const amberyl = fighter('unit_amberyl');
const hurtScore = scorePredatoryInterest(hurt, amberyl, { graph });
assert(!hurtScore.healthOk, 'wounded not healthy');
assert(!hurtScore.preferSubdue, 'no subdue while hurt');
const berserkScore = scorePredatoryInterest(hurt, amberyl, {
  graph,
  berserk: true,
});
assert(berserkScore.healthOk, 'berserk healthOk');
assert(berserkScore.preferSubdue, 'berserk can prefer');

console.log('— berserk lifts low lust to floor —');
const berserkKent = fighter('unit_kent'); // authored lust ~28
const bk = scorePredatoryInterest(berserkKent, lyn, {
  graph,
  berserk: true,
});
assert(
  bk.lust01 >= COMBAT_TUNING.predatory.lustFloor,
  'berserk lust ≥ floor'
);

console.log('— Caught → Struggle —');
const caught = evaluatePredatoryIntent(kent, lyn, {
  graph,
  predatorHold: {
    locus: 'wristWeapon',
    holderUnitId: 'unit_lyn',
    holderName: 'Lyn',
    grip: 0.5,
    label: 'weapon wrist (right)',
  },
});
assert(caught.kind === 'struggle', 'caught → struggle');

console.log('— high heat override bumps Serra path —');
const hotSerra = scorePredatoryInterest(kent, serra, {
  graph,
  heatOverride: 80,
  lustOverride: 70,
});
assert(hotSerra.score > vsSerra.score, 'heat override raises score');

console.log('smokePredatoryAi OK');

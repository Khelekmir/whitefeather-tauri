/**
 * Class aversion (Florina → men).
 * Run: npx tsx scripts/smokeClassAversion.ts
 */
import { DETAILED_PLACEHOLDER_CHARACTERS } from '../src/data/detailedPlaceholderCharacters.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import {
  affiliativeStMult,
  braveryFearMult,
  classAversion01,
  classAversionFearMult,
  familiarityCrystallizeBoost,
} from '../src/utils/social/classAversion.ts';
import { resolveBeatEffects } from '../src/utils/social/resolveBeatEffects.ts';
import { evaluateSocialBondGate } from '../src/utils/social/socialBondGate.ts';
import {
  driftShortTermRelationships,
  ensureBidirectional,
  getEdge,
  nudgeShortTerm,
  type RelationshipGraph,
} from '../src/utils/social/relationshipState.ts';
import {
  lewdEmotionDeltaMult,
  scaleLewdEmotionDeltas,
} from '../src/utils/lewd/dispositionLewd.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function clone(id: string): DetailedUnit {
  const u = getDetailedCharacter(id);
  if (!u) throw new Error(`missing ${id}`);
  return structuredClone(u) as DetailedUnit;
}

function stripAversion(unit: DetailedUnit): DetailedUnit {
  const next = structuredClone(unit) as DetailedUnit;
  delete next.socialStats.static.socialAversions;
  return next;
}

function stSum(
  result: ReturnType<typeof resolveBeatEffects>,
  fromId: string,
  toId: string,
  id: string
): number {
  let s = 0;
  for (const bundle of [result.plan.continuous, result.plan.completion]) {
    for (const d of bundle.shortTerm) {
      if (d.fromId === fromId && d.toId === toId && d.id === id) s += d.delta;
    }
  }
  return s;
}

function rawFear(
  result: ReturnType<typeof resolveBeatEffects>,
  unitId: string
): number {
  return result.emotions.find((e) => e.unitId === unitId)?.raw.fear ?? 0;
}

const florina = clone('unit_florina');
const kent = clone('unit_kent');
const lyn = clone('unit_lyn');
const plain = stripAversion(florina);

console.log('=== class aversion ===\n');

const flagged = DETAILED_PLACEHOLDER_CHARACTERS.filter(
  (u) => (u.socialStats.static.socialAversions?.men ?? 0) > 0
);
assert(
  flagged.length === 1 && flagged[0]!.id === 'unit_florina',
  `only Florina carries the flag, got ${flagged.map((u) => u.id).join(',')}`
);
assert(
  flagged[0]!.socialStats.static.socialAversions!.men === 0.6,
  'Florina men aversion is 0.6'
);
assert(florina.lewdStats.static.attractedToBoys === false, 'orientation stays sapphic');
assert(classAversion01(florina, kent) === 0.6, 'Florina→Kent aversion');
assert(classAversion01(florina, lyn) === 0, 'Florina→Lyn is not the class');
assert(classAversion01(kent, florina) === 0, 'Kent has no flag');
assert(classAversion01(plain, kent) === 0, 'stripped flag is none');

const keep = affiliativeStMult(0.6);
const boost = familiarityCrystallizeBoost(0.6);
assert(Math.abs(keep - 0.73) < 1e-9, `affiliative keep ${keep}`);
assert(boost > 1, `familiarity boost ${boost}`);
assert(
  Math.abs(boost * keep - (1 - 0.12 * 0.6)) < 1e-9,
  `net familiarity keep ${boost * keep}`
);

const graph = ensureBidirectional({}, florina, kent);
const wood = resolveBeatEffects({
  taskId: 'gather_firewood',
  primary: florina,
  partner: kent,
  relationships: graph,
});
const woodPlain = resolveBeatEffects({
  taskId: 'gather_firewood',
  primary: plain,
  partner: kent,
  relationships: graph,
});
const dance = resolveBeatEffects({
  taskId: 'dance_together',
  primary: florina,
  partner: kent,
  relationships: graph,
});
const dancePlain = resolveBeatEffects({
  taskId: 'dance_together',
  primary: plain,
  partner: kent,
  relationships: graph,
});
const withLyn = resolveBeatEffects({
  taskId: 'dance_together',
  primary: florina,
  partner: lyn,
  relationships: ensureBidirectional({}, florina, lyn),
});
const withLynPlain = resolveBeatEffects({
  taskId: 'dance_together',
  primary: plain,
  partner: lyn,
  relationships: ensureBidirectional({}, plain, lyn),
});

assert(wood.ok && dance.ok && withLyn.ok, 'beats resolve');

const woodWarm = stSum(wood, florina.id, kent.id, 'warmth');
const woodWarmPlain = stSum(woodPlain, plain.id, kent.id, 'warmth');
assert(woodWarm > 0, `wood warmth still lands (${woodWarm})`);
assert(
  woodWarm < woodWarmPlain && woodWarm > woodWarmPlain * 0.6,
  `wood warmth diminished ${woodWarm} vs ${woodWarmPlain}`
);

const danceWarm = stSum(dance, florina.id, kent.id, 'warmth');
const danceWarmPlain = stSum(dancePlain, plain.id, kent.id, 'warmth');
assert(
  danceWarm < danceWarmPlain && danceWarm > danceWarmPlain * 0.6,
  `dance warmth diminished ${danceWarm} vs ${danceWarmPlain}`
);

const lynWarm = stSum(withLyn, florina.id, lyn.id, 'warmth');
const lynWarmPlain = stSum(withLynPlain, plain.id, lyn.id, 'warmth');
assert(
  Math.abs(lynWarm - lynWarmPlain) < 0.05,
  `woman partner unscaled ${lynWarm} vs ${lynWarmPlain}`
);

const woodThreat = stSum(wood, florina.id, kent.id, 'threat');
const danceThreat = stSum(dance, florina.id, kent.id, 'threat');
const lynThreat = stSum(withLyn, florina.id, lyn.id, 'threat');
const plainThreat = stSum(dancePlain, plain.id, kent.id, 'threat');
assert(danceThreat > woodThreat && woodThreat > 0, `threat dance ${danceThreat} > wood ${woodThreat}`);
assert(lynThreat === 0 && plainThreat === 0, 'no threat toward a woman or without the flag');

const woodFear = rawFear(wood, florina.id);
const danceFear = rawFear(dance, florina.id);
const woodFearPlain = rawFear(woodPlain, plain.id);
const danceFearPlain = rawFear(dancePlain, plain.id);
assert(danceFear > woodFear, `fear emotion dance ${danceFear} > wood ${woodFear}`);
assert(danceFear > danceFearPlain, `dance fear above unflagged ${danceFear} > ${danceFearPlain}`);
assert(woodFear > woodFearPlain, `wood fear above unflagged ${woodFear} > ${woodFearPlain}`);

const woodIrr = stSum(wood, florina.id, kent.id, 'irritation');
const woodIrrPlain = stSum(woodPlain, plain.id, kent.id, 'irritation');
assert(Math.abs(woodIrr - woodIrrPlain) < 0.05, 'irritation is not taxed');

const open = structuredClone(florina) as DetailedUnit;
open.lewdStats.static.attractedToBoys = true;
const openPlain = stripAversion(open);
const desireBeat = resolveBeatEffects({
  taskId: 'dance_together',
  primary: open,
  partner: kent,
  relationships: ensureBidirectional({}, open, kent),
});
const desirePlain = resolveBeatEffects({
  taskId: 'dance_together',
  primary: openPlain,
  partner: kent,
  relationships: ensureBidirectional({}, openPlain, kent),
});
const heat = stSum(desireBeat, open.id, kent.id, 'desireHeat');
const heatPlain = stSum(desirePlain, openPlain.id, kent.id, 'desireHeat');
assert(heat > 0 && Math.abs(heat - heatPlain) < 0.05, `desireHeat untaxed ${heat} vs ${heatPlain}`);

const nativeHeat = stSum(dance, florina.id, kent.id, 'desireHeat');
assert(nativeHeat === 0, 'native Florina still does not accrue desire toward men');

const tend = evaluateSocialBondGate({
  taskId: 'tend_wounds',
  taskLabel: 'Tend wounds',
  primary: florina,
  partner: kent,
  relationships: graph,
});
const comfort = evaluateSocialBondGate({
  taskId: 'comfort_in_grief',
  taskLabel: 'Comfort',
  primary: florina,
  partner: kent,
  relationships: graph,
});
assert(tend.ok && comfort.ok, `bond gate still open tend=${tend.ok} comfort=${comfort.ok}`);

function warmthCrystal(unit: DetailedUnit, ltId: 'familiarity' | 'affection'): number {
  let g: RelationshipGraph = ensureBidirectional({}, unit, kent);
  g = nudgeShortTerm(g, unit, kent, 'warmth', 80);
  const drifted = driftShortTermRelationships(g, 3, {
    [unit.id]: unit,
    [kent.id]: kent,
  });
  return (
    drifted.crystalDeltas.find(
      (d) =>
        d.fromSt === 'warmth' &&
        d.id === ltId &&
        d.key === `${unit.id}->${kent.id}`
    )?.delta ?? 0
  );
}

const fam = warmthCrystal(florina, 'familiarity');
const famPlain = warmthCrystal(plain, 'familiarity');
const aff = warmthCrystal(florina, 'affection');
const affPlain = warmthCrystal(plain, 'affection');
assert(fam > famPlain, `familiarity boost ${fam} > ${famPlain}`);
assert(Math.abs(aff - affPlain) < 0.02, `affection stays with the reduced warmth path ${aff} vs ${affPlain}`);

let threatGraph = ensureBidirectional({}, florina, kent);
const threatBefore = getEdge(threatGraph, florina.id, kent.id)!.longTerm.fear;
threatGraph = nudgeShortTerm(threatGraph, florina, kent, 'threat', danceThreat);
const threatDrift = driftShortTermRelationships(threatGraph, 3, {
  [florina.id]: florina,
  [kent.id]: kent,
});
const threatAfter = getEdge(threatDrift.graph, florina.id, kent.id)!.longTerm.fear;
assert(threatAfter > threatBefore, `threat crystallizes to this man ${threatBefore}→${threatAfter}`);

const fearBase = lewdEmotionDeltaMult(florina, 'fear');
const shockBase = lewdEmotionDeltaMult(florina, 'shock');
const male = scaleLewdEmotionDeltas(florina, { fear: 20, shock: 10, embarrassment: 8 }, kent);
const female = scaleLewdEmotionDeltas(florina, { fear: 20, shock: 10 }, lyn);
const relief = scaleLewdEmotionDeltas(florina, { fear: -5 }, kent);
const classFear = classAversionFearMult(florina, kent);
assert(Math.abs(classFear - (1 + 0.35 * 0.6)) < 1e-9, `lewd class mult ${classFear}`);
assert(classAversionFearMult(florina, lyn) === 1, 'woman aggressor adds no class fear');
assert(
  Math.abs((male.fear ?? 0) - 20 * fearBase * classFear) < 0.02,
  `male fear ${male.fear} stacks bravery ${fearBase} × class ${classFear}`
);
assert(
  Math.abs((male.shock ?? 0) - 10 * shockBase * classFear) < 0.02,
  `male shock ${male.shock}`
);
assert(
  Math.abs((female.fear ?? 0) - 20 * fearBase) < 0.02,
  `female fear stays bravery-only ${female.fear}`
);
assert(
  Math.abs((male.embarrassment ?? 0) - 8 * lewdEmotionDeltaMult(florina, 'embarrassment')) < 0.02,
  'embarrassment ignores the class flag'
);
assert(relief.fear === -5, 'fear relief is not scaled');
assert(
  Math.abs(braveryFearMult(florina) - fearBase) < 1e-9,
  'social bravery fear mult matches lewd'
);

console.log(
  `aversion Florina→Kent ${classAversion01(florina, kent)} · affiliative ×${keep.toFixed(3)} · familiarity boost ×${boost.toFixed(3)}`
);
console.log(
  `wood warmth ${woodWarm.toFixed(2)} / plain ${woodWarmPlain.toFixed(2)} · threat ${woodThreat.toFixed(2)} · fear ${woodFear.toFixed(2)}`
);
console.log(
  `dance warmth ${danceWarm.toFixed(2)} / plain ${danceWarmPlain.toFixed(2)} · threat ${danceThreat.toFixed(2)} · fear ${danceFear.toFixed(2)}`
);
console.log(
  `Lyn partner warmth ${lynWarm.toFixed(2)} (plain ${lynWarmPlain.toFixed(2)}) · desireHeat open-to-men ${heat.toFixed(2)}`
);
console.log(
  `crystallize familiarity ${fam.toFixed(3)} > ${famPlain.toFixed(3)} · affection ${aff.toFixed(3)} ≈ ${affPlain.toFixed(3)}`
);
console.log(
  `lewd fear ×${fearBase.toFixed(3)} bravery × ${classFear.toFixed(3)} class → ${(fearBase * classFear).toFixed(3)} vs male`
);
console.log('\nOK — class aversion');

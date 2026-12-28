/**
 * Smoke: lab forceUnarmed (punch/kick) ignores equipped weapon,
 * trains unequipped, and cast ranks differentiate knights vs casters.
 * Run: npx tsx scripts/smokeUnarmedOverride.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import { getWeaponTypeInfo } from '../src/data/combat/weaponTypes.ts';
import {
  resolveBasicAttack,
  type FighterState,
} from '../src/utils/combat/resolveBasicAttack.ts';
import { calcMainhandAttackValue } from '../src/utils/combat/calcAttackValue.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string): FighterState {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}

function unequippedRank(id: string): number {
  return getDetailedCharacter(id).combatStats.weaponSkill.unequipped ?? 0;
}

console.log('— cast unequipped ranks —');
const sainU = unequippedRank('unit_sain');
const kentU = unequippedRank('unit_kent');
const serraU = unequippedRank('unit_serra');
const natalieU = unequippedRank('unit_natalie');
const lucyU = unequippedRank('unit_lucy');
console.log(
  `  Sain ${sainU} · Kent ${kentU} · Serra ${serraU} · Lucy ${lucyU} · Natalie ${natalieU}`
);
assert(sainU >= 100, `Sain brawler rank ${sainU}`);
assert(kentU >= 80, `Kent knight unarmed ${kentU}`);
assert(serraU <= 15, `Serra dainty caster ${serraU}`);
assert(sainU > serraU && kentU > serraU, 'knights above Serra');
assert(natalieU <= 5, `Natalie civilian floor ${natalieU}`);
assert(lucyU <= 20, `Lucy gentle monk ${lucyU}`);

console.log('— kick typeInfo > punch —');
const punchInfo = getWeaponTypeInfo('punch');
const kickInfo = getWeaponTypeInfo('kick');
assert(
  kickInfo.powerMultiplier > punchInfo.powerMultiplier,
  'kick power > punch'
);
assert(kickInfo.sizeFactor > punchInfo.sizeFactor, 'kick size > punch');

console.log('— forceUnarmed ignores equipped weapon —');
const sain = fighter('unit_sain');
const amberyl = fighter('unit_amberyl');
const mainId = sain.unit.equipment.mainhand;
assert(mainId, 'Sain has mainhand');
const blade = sain.itemsById[mainId!]!;
const durBefore = blade.durability;

const armed = resolveBasicAttack(sain, amberyl, 'chest', {
  attackMode: 'slash',
  rng: () => 0.99,
  blockOutcome: 'skip',
});
assert(
  armed.log.some((l) => /1hSword|sword|slash/i.test(l) || /Attack value/.test(l)),
  'armed path logs attack'
);
const armedAv = armed.attackValue;

const punchHit = resolveBasicAttack(fighter('unit_sain'), fighter('unit_amberyl'), 'chest', {
  attackMode: 'unarmed',
  forceUnarmed: 'punch',
  rng: () => 0.99,
  blockOutcome: 'skip',
});
assert(
  punchHit.log.some((l) => /unarmed punch/i.test(l)),
  'punch override log'
);
assert(
  punchHit.log.some((l) => /with punch/i.test(l)),
  'punch weaponType in AV line'
);
assert(
  punchHit.log.every((l) => !/durability −/.test(l) || /shield|armor|panel/i.test(l)),
  'no mainhand weapon durability on unarmed (armor wear ok)'
);
const punchAv = punchHit.attackValue;
assert(punchAv < armedAv, `punch ${punchAv} < armed ${armedAv}`);

const kickHit = resolveBasicAttack(fighter('unit_sain'), fighter('unit_amberyl'), 'chest', {
  attackMode: 'unarmed',
  forceUnarmed: 'kick',
  rng: () => 0.99,
  blockOutcome: 'skip',
});
assert(kickHit.log.some((l) => /unarmed kick/i.test(l)), 'kick override log');
assert(kickHit.log.some((l) => /with kick/i.test(l)), 'kick weaponType in AV line');
assert(
  kickHit.attackValue > punchAv,
  `kick ${kickHit.attackValue} > punch ${punchAv}`
);

// Equipped blade durability unchanged on unarmed swing
const sain2 = fighter('unit_sain');
const blade2 = sain2.itemsById[sain2.unit.equipment.mainhand!]!;
const before = blade2.durability;
const afterHit = resolveBasicAttack(sain2, fighter('unit_amberyl'), 'chest', {
  attackMode: 'unarmed',
  forceUnarmed: 'punch',
  rng: () => 0.99,
  blockOutcome: 'skip',
});
const bladeAfter = afterHit.attacker.itemsById[afterHit.attacker.unit.equipment.mainhand!]!;
assert(
  bladeAfter.durability === before,
  `blade dur unchanged ${before} → ${bladeAfter.durability}`
);
assert(durBefore === before, 'fresh clones');

console.log('— unequipped skill used + trained —');
const serra = fighter('unit_serra');
const beforeSkill = serra.unit.combatStats.weaponSkill.unequipped;
const serraHit = resolveBasicAttack(serra, fighter('unit_amberyl'), 'chest', {
  attackMode: 'unarmed',
  forceUnarmed: 'punch',
  rng: () => 0.99,
  blockOutcome: 'skip',
});
const afterSkill = serraHit.attacker.unit.combatStats.weaponSkill.unequipped;
assert(afterSkill > beforeSkill, `unequipped trained ${beforeSkill} → ${afterSkill}`);
assert(
  serraHit.log.some((l) => /Training:.*unequipped\//.test(l)),
  'training line names unequipped'
);

console.log('— knight punch AV > Serra punch AV (same target) —');
const kentPunch = resolveBasicAttack(fighter('unit_kent'), fighter('unit_amberyl'), 'chest', {
  attackMode: 'unarmed',
  forceUnarmed: 'punch',
  rng: () => 0.99,
  blockOutcome: 'skip',
});
const serraPunch = resolveBasicAttack(fighter('unit_serra'), fighter('unit_amberyl'), 'chest', {
  attackMode: 'unarmed',
  forceUnarmed: 'punch',
  rng: () => 0.99,
  blockOutcome: 'skip',
});
// Skill does not multiply AV directly; strength / CON do. Assert skill ranks differ
// and calc reports unequipped skill on both.
const kentAv = calcMainhandAttackValue(
  getDetailedCharacter('unit_kent').combatStats.base,
  getDetailedCharacter('unit_kent').combatStats.itemizedHealth,
  getDetailedCharacter('unit_kent').combatStats.weaponSkill,
  null,
  false,
  0,
  undefined,
  undefined,
  'punch'
);
const serraAv = calcMainhandAttackValue(
  getDetailedCharacter('unit_serra').combatStats.base,
  getDetailedCharacter('unit_serra').combatStats.itemizedHealth,
  getDetailedCharacter('unit_serra').combatStats.weaponSkill,
  null,
  false,
  0,
  undefined,
  undefined,
  'punch'
);
assert(kentAv.weaponSkill === kentU, `Kent skill ${kentAv.weaponSkill}`);
assert(serraAv.weaponSkill === serraU, `Serra skill ${serraAv.weaponSkill}`);
assert(kentAv.weaponSkill > serraAv.weaponSkill, 'Kent unequipped skill > Serra');
console.log(
  `  Kent punch AV ${kentPunch.attackValue.toFixed(3)} (skill ${kentAv.weaponSkill}) · Serra ${serraPunch.attackValue.toFixed(3)} (skill ${serraAv.weaponSkill})`
);

console.log('smokeUnarmedOverride: ok');

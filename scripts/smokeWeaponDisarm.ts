/**
 * Smoke: stun-drop retention, ground pickup, transfer, pry rolls.
 * Run: npx tsx scripts/smokeWeaponDisarm.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import { resolveBasicAttack } from '../src/utils/combat/resolveBasicAttack.ts';
import {
  applyWeaponDropToGround,
  classifyStunDropLocus,
  findHeldWeaponSlot,
  pickupGroundWeapon,
  pryEvadeBypassed,
  pryEvadeChance,
  rollNpcPryEvade,
  rollNpcPryStruggle,
  rollStunWeaponDrop,
  transferWeaponHand,
  weaponArmSideForFighter,
} from '../src/utils/combat/weaponDisarm.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}

console.log('— stun loci —');
assert(classifyStunDropLocus('face', 'right') === 'face', 'face');
assert(classifyStunDropLocus('groin', 'right') === 'groin', 'groin');
assert(classifyStunDropLocus('stomachUpper', 'right') === 'gut', 'gut');
assert(classifyStunDropLocus('handRight', 'right') === 'weaponHand', 'hand');
assert(classifyStunDropLocus('handLeft', 'right') === 'none', 'wrong hand');
assert(classifyStunDropLocus('chestLeft', 'right') === 'none', 'chest');

console.log('— Lyn holds sword —');
const lyn = fighter('unit_lyn');
const held = findHeldWeaponSlot(lyn);
assert(held?.item.name, 'Lyn has weapon');
assert(weaponArmSideForFighter(lyn) === 'right', 'Lyn right-dominant arm');

console.log('— forced hand hit drop —');
// Crush weapon hand then roll with high damage
lyn.unit.combatStats.itemizedHealth.handRight.health = 0.15;
lyn.unit.combatStats.itemizedHealth.lowerArmRight.health = 0.2;
let drops = 0;
for (let i = 0; i < 40; i++) {
  const f = fighter('unit_lyn');
  f.unit.combatStats.itemizedHealth.handRight.health = 0.15;
  f.unit.combatStats.itemizedHealth.lowerArmRight.health = 0.2;
  const r = rollStunWeaponDrop(f, 'handRight', 25, () => 0.01);
  if (r.dropped) drops++;
}
assert(drops >= 35, `injured hand drops often (${drops}/40)`);

console.log('— healthy chest rarely drops —');
const chest = rollStunWeaponDrop(fighter('unit_lyn'), 'chestLeft', 20, () => 0);
assert(!chest.dropped && chest.locus === 'none', 'chest not a stun locus');

console.log('— resolve stun-drop to ground —');
const amb = fighter('unit_amberyl');
// Punch Lyn in the face hard with forced RNG that always drops when chance > 0
const lyn2 = fighter('unit_lyn');
lyn2.unit.combatStats.itemizedHealth.handRight.health = 0.1;
const hit = resolveBasicAttack(amb, lyn2, 'armRight', {
  attackMode: 'unarmed',
  forceUnarmed: 'punch',
  rng: () => 0.99, // no block; stun roll separate — use custom by damaging hand
  blockOutcome: 'skip',
  disarmBankSide: 'right',
  skipStunDisarm: true, // apply manually for determinism
});
// Manual deterministic drop
const dropRoll = rollStunWeaponDrop(
  hit.defender,
  'handRight',
  40,
  () => 0
);
assert(dropRoll.dropped, 'deterministic drop');
const applied = applyWeaponDropToGround(
  hit.defender,
  dropRoll.slot!,
  'right'
);
assert(applied.drop, 'ground token');
assert(!applied.fighter.unit.equipment.mainhand, 'mainhand empty');
assert(applied.fighter.itemsById[applied.drop!.itemId], 'still in bank');

console.log('— pickup —');
const pick = pickupGroundWeapon({
  picker: fighter('unit_amberyl'),
  pickerSide: 'left',
  donor: applied.fighter,
  drop: applied.drop!,
});
assert(pick.ok, pick.log.join(' '));
// Amberyl already has a dagger in mainhand → sword lands in offhand.
assert(
  pick.picker.unit.equipment.offhand === applied.drop!.itemId ||
    pick.picker.unit.equipment.mainhand === applied.drop!.itemId,
  'equipped in a free hand'
);
assert(pick.secondsCost > 0, 'time cost');

console.log('— transfer (swap hands when both hold weapons) —');
const withSword = pick.picker;
const beforeMain = withSword.unit.equipment.mainhand;
const beforeOff = withSword.unit.equipment.offhand;
assert(beforeMain && beforeOff, 'dagger + sword for swap');
const xfer = transferWeaponHand(withSword);
assert(xfer.ok, xfer.log.join(' '));
assert(
  xfer.fighter.unit.equipment.mainhand === beforeOff &&
    xfer.fighter.unit.equipment.offhand === beforeMain,
  'hands swapped'
);

console.log('— pry evade bypass —');
assert(pryEvadeBypassed(true), 'weapon-hand catch bypasses');
assert(!pryEvadeBypassed(false), 'no bypass free');
const hard = pryEvadeChance({
  defender: fighter('unit_lyn'),
  caught: true,
  weaponHandCaught: false,
});
const free = pryEvadeChance({
  defender: fighter('unit_lyn'),
  caught: false,
  weaponHandCaught: false,
});
assert(hard < free, `caught evade ${hard} < free ${free}`);

const bypass = rollNpcPryEvade({
  defender: fighter('unit_lyn'),
  caught: true,
  weaponHandCaught: true,
});
assert(bypass.bypassed && !bypass.evaded, 'bypass path');

const struggle = rollNpcPryStruggle(fighter('unit_lyn'), () => 0.99);
assert(!struggle.kept, 'high roll fails keep');

console.log('smokeWeaponDisarm: ok');

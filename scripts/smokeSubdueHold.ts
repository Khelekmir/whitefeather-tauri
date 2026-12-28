/**
 * Smoke: Subdue locus map, action gates, struggle escape, parry kinds.
 * Run: npx tsx scripts/smokeSubdueHold.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import {
  aimToSubdueLocus,
  applySubdueParryHandWound,
  applySubdueStaminaTax,
  buildSubdueHold,
  buildWeaponWristHold,
  classifySubdueParryWeapon,
  escapeStruggleSuccess01,
  evaluateSubdueActions,
  gateCaughtAttack,
  resolveStruggleAttempt,
  rollNpcStruggleEscape,
  rollStunGripBreak,
  weaponHandCaughtFromHold,
} from '../src/utils/combat/subdueHold.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';
import { stunShockFromDamagePercent } from '../src/utils/combat/weaponDisarm.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}

console.log('— locus map —');
const lyn = fighter('unit_lyn');
const amb = fighter('unit_amberyl');
assert(aimToSubdueLocus('armRight', lyn).locus === 'wristWeapon', 'Lyn right = weapon wrist');
assert(aimToSubdueLocus('armLeft', lyn).locus === 'wristOther', 'Lyn left = free wrist');
assert(aimToSubdueLocus('chest', lyn).locus === 'clothing', 'chest → clothing');
assert(aimToSubdueLocus('legLeft', lyn).locus === 'leg', 'leg');
assert(aimToSubdueLocus('legLeft', lyn).victimLegSide === 'left', 'leg side');

console.log('— gates —');
const wristHold = buildSubdueHold(amb, lyn, 'armRight');
assert(wristHold.locus === 'wristWeapon', 'hold locus');
assert(weaponHandCaughtFromHold(wristHold), 'weapon hand caught');
const gateW = evaluateSubdueActions(lyn, wristHold);
assert(!gateW.canWeaponStrike, 'weapon blocked');
assert(gateW.canKick, 'kick ok on wrist');
assert(gateCaughtAttack({ hold: wristHold }).ok === false, 'weapon attack gated');
assert(gateCaughtAttack({ hold: wristHold, forceUnarmed: 'punch' }).ok, 'punch ok');

const legHold = buildSubdueHold(amb, lyn, 'legRight');
const gateL = evaluateSubdueActions(lyn, legHold);
assert(!gateL.canKick && !gateL.canKnee, 'leg blocks kick/knee');
assert(gateCaughtAttack({ hold: legHold, forceUnarmed: 'kick' }).ok === false, 'kick gated');

console.log('— stamina tax + struggle —');
const taxed = applySubdueStaminaTax(lyn, wristHold);
assert(
  taxed.fighter.unit.combatStats.base.staminaCurrent <
    lyn.unit.combatStats.base.staminaCurrent,
  'stamina dropped'
);
const fail = resolveStruggleAttempt({
  victim: taxed.fighter,
  hold: wristHold,
  success01: 0,
});
assert(!fail.escaped && fail.hold && fail.hold.grip > wristHold.grip, 'fail tightens');
const win = resolveStruggleAttempt({
  victim: taxed.fighter,
  hold: fail.hold!,
  success01: 1,
});
assert(win.escaped && win.hold === null, 'escape clears');
assert(escapeStruggleSuccess01(2, 4) === 0.5, 'ratio');
assert(
  escapeStruggleSuccess01(2, 4) >= COMBAT_TUNING.subdue.struggleEscapeRatio,
  'escape threshold'
);

console.log('— NPC escape roll —');
const roll = rollNpcStruggleEscape(lyn, wristHold, () => 0);
assert(roll.escaped, 'forced low roll escapes');

console.log('— parry kinds —');
assert(classifySubdueParryWeapon('1hSword') === 'blade', 'sword blade');
assert(classifySubdueParryWeapon('dagger') === 'blade', 'dagger blade');
assert(classifySubdueParryWeapon('recurveBow') === 'grabWeapon', 'bow grab');
assert(classifySubdueParryWeapon('lance') === 'grabWeapon', 'lance grab');
assert(classifySubdueParryWeapon('1hMace') === 'deny', 'mace deny');

const hand = applySubdueParryHandWound(amb, lyn);
assert(
  hand.attacker.unit.combatStats.itemizedHealth.handRight.health < 1,
  'hand wounded'
);

const weaponWrist = buildWeaponWristHold(amb, lyn);
assert(weaponWrist.locus === 'wristWeapon', 'forced weapon wrist');

console.log('— stun grip break (face/groin) —');
assert(
  Math.abs(stunShockFromDamagePercent(0.25) - stunShockFromDamagePercent(25)) <
    1e-9,
  'shock normalizes 0–1 and 0–100'
);
const holdOnLyn = buildSubdueHold(amb, lyn, 'chest');
const chestMiss = rollStunGripBreak(amb, holdOnLyn, 'chestLeft', 0.3, () => 0);
assert(!chestMiss.released && chestMiss.locus === 'none', 'chest not grip locus');
const faceKeep = rollStunGripBreak(amb, holdOnLyn, 'face', 0.25, () => 0.99);
assert(faceKeep.locus === 'face', 'face locus');
assert(!faceKeep.released, 'high roll keeps grip');
const faceBreak = rollStunGripBreak(amb, holdOnLyn, 'face', 0.35, () => 0);
assert(faceBreak.released, 'heavy face shock releases');
assert(/loses grip/i.test(faceBreak.log.join(' ')), 'release log');
const groinBreak = rollStunGripBreak(amb, holdOnLyn, 'groin', 0.4, () => 0);
assert(groinBreak.released && groinBreak.locus === 'groin', 'groin releases');

console.log('smokeSubdueHold OK');

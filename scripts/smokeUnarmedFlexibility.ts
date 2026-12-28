/**
 * Smoke: flexibility kick reach, robe/dress hem tax, knee→groin.
 * Run: npx tsx scripts/smokeUnarmedFlexibility.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import {
  AIM_ZONE_HEIGHT_FRAC,
  assessUnarmedMelee,
  findRestrictiveHem,
  kickReachHeightMult,
} from '../src/utils/combat/unarmedMelee.ts';
import { resolveBasicAttack } from '../src/utils/combat/resolveBasicAttack.ts';
import { getWeaponTypeInfo } from '../src/data/combat/weaponTypes.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}

console.log('— flexibility authored —');
const lyn = getDetailedCharacter('unit_lyn');
const amb = getDetailedCharacter('unit_amberyl');
const flo = getDetailedCharacter('unit_florina');
const serra = getDetailedCharacter('unit_serra');
const sain = getDetailedCharacter('unit_sain');
console.log(
  `  Lyn FLX ${lyn.combatStats.base.flexibility} · Amberyl ${amb.combatStats.base.flexibility} · Florina ${flo.combatStats.base.flexibility} · Serra ${serra.combatStats.base.flexibility} · Sain ${sain.combatStats.base.flexibility}`
);
assert(lyn.combatStats.base.flexibility === 17, 'Lyn flex 17');
assert(amb.combatStats.base.flexibility === 15, 'Amberyl flex 15');
assert(flo.combatStats.base.flexibility === 11, 'Florina flex 11');
assert(
  (serra.combatStats.base.flexibility ?? 0) >= 12,
  'Serra female default ≥12'
);
assert((sain.combatStats.base.flexibility ?? 0) <= 10, 'Sain male-ish flex');

console.log('— reach mult calibration —');
const lynMult = kickReachHeightMult(17);
const ambMult = kickReachHeightMult(15);
const floMult = kickReachHeightMult(11);
console.log(
  `  Lyn ×${lynMult.toFixed(3)} · Amberyl ×${ambMult.toFixed(3)} · Florina ×${floMult.toFixed(3)}`
);
assert(ambMult >= 0.99 && ambMult <= 1.01, 'Amberyl ~ head (1.0)');
assert(lynMult > ambMult && lynMult <= 1.12, 'Lyn a little above head');
assert(
  floMult >= AIM_ZONE_HEIGHT_FRAC.armLeft - 0.02 &&
    floMult < AIM_ZONE_HEIGHT_FRAC.head,
  'Florina ~ shoulder, below head'
);

console.log('— equal-height reach vs zones —');
const lynF = fighter('unit_lyn');
const ambF = fighter('unit_amberyl');
const floF = fighter('unit_florina');
// Kick self-height proxy: defender same height as attacker
const lynHead = assessUnarmedMelee({
  kind: 'kick',
  attacker: lynF.unit,
  defender: { ...lynF.unit, height: lyn.height },
  itemsById: lynF.itemsById,
  aim: 'head',
});
assert(lynHead.canReachRequested, 'Lyn reaches own-head-height foe head');
assert(!lynHead.clamped, 'Lyn head not clamped');

const ambHead = assessUnarmedMelee({
  kind: 'kick',
  attacker: ambF.unit,
  defender: { ...ambF.unit, height: amb.height },
  itemsById: ambF.itemsById,
  aim: 'head',
});
assert(ambHead.canReachRequested, 'Amberyl reaches own head');

const floHead = assessUnarmedMelee({
  kind: 'kick',
  attacker: floF.unit,
  defender: { ...floF.unit, height: flo.height },
  itemsById: floF.itemsById,
  aim: 'head',
});
assert(!floHead.canReachRequested, 'Florina cannot head-kick equal height');
assert(floHead.clamped, 'Florina head clamps');
assert(
  floHead.effectiveAim === 'armLeft' ||
    floHead.effectiveAim === 'armRight' ||
    floHead.effectiveAim === 'chest',
  `Florina clamps to shoulder-ish, got ${floHead.effectiveAim}`
);

const floShoulder = assessUnarmedMelee({
  kind: 'kick',
  attacker: floF.unit,
  defender: { ...floF.unit, height: flo.height },
  itemsById: floF.itemsById,
  aim: 'armLeft',
});
assert(floShoulder.canReachRequested, 'Florina reaches shoulder');

console.log('— hem: Serra dress restricts; Lyn slit does not —');
const serraHem = findRestrictiveHem(
  fighter('unit_serra').unit,
  fighter('unit_serra').itemsById
);
assert(serraHem.restricts, 'Serra dress restricts');
const lynHem = findRestrictiveHem(lynF.unit, lynF.itemsById);
assert(!lynHem.restricts, 'Lyn slit hem does not restrict');

const serraKick = assessUnarmedMelee({
  kind: 'kick',
  attacker: fighter('unit_serra').unit,
  defender: fighter('unit_sain').unit,
  itemsById: fighter('unit_serra').itemsById,
  aim: 'chest',
});
assert(serraKick.hem.restricts, 'Serra kick hem');
assert(serraKick.forceMult === 0.65, `Serra kick force ${serraKick.forceMult}`);
assert(
  serraKick.maxReachInches <=
    serra.height * 0.48 + 0.01,
  'Serra kick capped below waist'
);
assert(serraKick.clamped || !serraKick.canReachRequested, 'Serra chest kick blocked/clamped');

console.log('— knee: groin lock, stronger than punch, better accuracy than kick —');
const punchInfo = getWeaponTypeInfo('punch');
const kneeInfo = getWeaponTypeInfo('knee');
const kickInfo = getWeaponTypeInfo('kick');
assert(
  kneeInfo.powerMultiplier > punchInfo.powerMultiplier,
  'knee > punch power'
);
assert(
  kneeInfo.powerMultiplier < kickInfo.powerMultiplier,
  'knee < kick power'
);

const ambKnee = assessUnarmedMelee({
  kind: 'knee',
  attacker: ambF.unit,
  defender: fighter('unit_sain').unit,
  itemsById: ambF.itemsById,
  aim: 'chest',
});
assert(ambKnee.effectiveAim === 'groin', 'knee locks groin');
assert(ambKnee.missChanceAdd < assessUnarmedMelee({
  kind: 'kick',
  attacker: ambF.unit,
  defender: fighter('unit_sain').unit,
  itemsById: ambF.itemsById,
  aim: 'groin',
}).missChanceAdd, 'knee more accurate than kick');

const serraKnee = assessUnarmedMelee({
  kind: 'knee',
  attacker: fighter('unit_serra').unit,
  defender: fighter('unit_sain').unit,
  itemsById: fighter('unit_serra').itemsById,
  aim: 'groin',
});
assert(serraKnee.forceMult === 0.75, 'Serra knee hem tax 0.75');

console.log('— resolve clamps + trains unequipped —');
const floKick = resolveBasicAttack(
  floF,
  fighter('unit_sain'),
  'head',
  {
    attackMode: 'unarmed',
    forceUnarmed: 'kick',
    rng: () => 0.99,
    blockOutcome: 'skip',
  }
);
assert(
  floKick.log.some((l) => /clamped to/i.test(l)),
  'resolve logs clamp'
);
assert(
  floKick.log.some((l) => /armLeft|armRight|chest aim/i.test(l)),
  'resolve uses clamped aim'
);

const kneeHit = resolveBasicAttack(ambF, fighter('unit_sain'), 'chest', {
  attackMode: 'unarmed',
  forceUnarmed: 'knee',
  rng: () => 0.99,
  blockOutcome: 'skip',
});
assert(kneeHit.log.some((l) => /unarmed knee/i.test(l)), 'knee log');
assert(kneeHit.log.some((l) => /groin aim/i.test(l)), 'knee hits groin aim');
assert(
  kneeHit.log.some((l) => /Training:.*unequipped\//.test(l)),
  'knee trains unequipped'
);

console.log('smokeUnarmedFlexibility: ok');

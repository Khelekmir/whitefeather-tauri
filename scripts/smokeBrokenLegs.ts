/**
 * Smoke: broken-leg movement caps + mounted exemption + status prose
 * + cannot-stand attack leverage / period.
 * Run: npx tsx scripts/smokeBrokenLegs.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import {
  assessBrokenLegs,
  getCannotStandCombatMods,
  getEffectiveMovement,
} from '../src/utils/combat/effectiveMovement.ts';
import { setTraumaFlag } from '../src/utils/combat/traumaFlags.ts';
import {
  beginEncounterNarrativeSession,
  composeEncounterNarrative,
  recordEncounterStatusDiff,
  recordEncounterSwing,
} from '../src/utils/combat/encounterNarrative.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import { takeCombatStatusSnapshot } from '../src/utils/combat/combatStatusSnapshot.ts';
import { calcMainhandAttackValue } from '../src/utils/combat/calcAttackValue.ts';
import { fighterAttackPeriod } from '../src/utils/combat/fighterEncounterPeriod.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const amberyl = structuredClone(getDetailedCharacter('unit_amberyl'));
const baseMov = amberyl.combatStats.base.movement;
assert(baseMov >= 3, `expected Amberyl MOV >= 3, got ${baseMov}`);

assert(getEffectiveMovement(amberyl) === baseMov, 'healthy = base MOV');
assert(assessBrokenLegs(amberyl).brokenCount === 0, 'no broken legs');

setTraumaFlag(amberyl.combatStats.itemizedHealth, 'kneeLeft', 'broken');
const one = assessBrokenLegs(amberyl);
assert(one.brokenCount === 1, 'one leg broken');
assert(one.leftBroken && !one.rightBroken, 'left only');
assert(one.movementCap === 2, 'one-leg cap 2');
assert(getEffectiveMovement(amberyl) === 2, 'MOV capped at 2');
assert(!one.cannotStand, 'one leg can still stand');

setTraumaFlag(amberyl.combatStats.itemizedHealth, 'footRight', 'broken');
const two = assessBrokenLegs(amberyl);
assert(two.brokenCount === 2, 'two legs broken');
assert(two.movementCap === 1, 'two-leg cap 1');
assert(getEffectiveMovement(amberyl) === 1, 'MOV capped at 1');
assert(two.cannotStand, 'cannot stand unmounted');

amberyl.combatStats.mounted = true;
const mtd = assessBrokenLegs(amberyl);
assert(mtd.mounted, 'mounted');
assert(mtd.movementCap == null, 'mounted ignores cap');
assert(!mtd.cannotStand, 'mounted can stay up');
assert(getEffectiveMovement(amberyl) === baseMov, 'mounted keeps base MOV');

amberyl.combatStats.mounted = false;

// Cannot-stand offense: attack leverage + slower cadence.
const standingMods = getCannotStandCombatMods(
  structuredClone(getDetailedCharacter('unit_amberyl'))
);
assert(standingMods.attackMult === 1 && standingMods.periodMult === 1, 'standing mods');
const downMods = getCannotStandCombatMods(amberyl);
assert(downMods.cannotStand, 'downed mods');
assert(
  downMods.attackMult === COMBAT_TUNING.brokenLegMovement.cannotStandAttackMult,
  'attack mult 0.55'
);
assert(
  downMods.periodMult === COMBAT_TUNING.brokenLegMovement.cannotStandPeriodMult,
  'period mult 1.45'
);

const inv = structuredClone(getCombatCastInventory('unit_amberyl').items);
const mainId = amberyl.equipment.mainhand;
const main = mainId ? inv[mainId] ?? null : null;
const avStand = calcMainhandAttackValue(
  amberyl.combatStats.base,
  amberyl.combatStats.itemizedHealth,
  amberyl.combatStats.weaponSkill,
  main,
  false,
  0,
  { cannotStandAttackMult: 1 }
);
const avDown = calcMainhandAttackValue(
  amberyl.combatStats.base,
  amberyl.combatStats.itemizedHealth,
  amberyl.combatStats.weaponSkill,
  main,
  false,
  0,
  { cannotStandAttackMult: downMods.attackMult }
);
const avRatio = avDown.attackValue / Math.max(1e-9, avStand.attackValue);
assert(
  Math.abs(avRatio - downMods.attackMult) < 0.02,
  `AV ratio ~${downMods.attackMult}, got ${avRatio.toFixed(3)}`
);

const fighterStand = {
  unit: structuredClone(getDetailedCharacter('unit_amberyl')),
  itemsById: structuredClone(getCombatCastInventory('unit_amberyl').items),
};
const fighterDown = {
  unit: structuredClone(amberyl),
  itemsById: inv,
};
const pStand = fighterAttackPeriod(fighterStand, 'attacker');
const pDown = fighterAttackPeriod(fighterDown, 'attacker');
assert(pDown.cannotStandMult === downMods.periodMult, 'period breakdown mult');
assert(
  pDown.period > pStand.period * 1.2,
  `downed period ${pDown.period} should exceed standing ${pStand.period}`
);
console.log(
  `cannot-stand AV ×${avRatio.toFixed(2)} · period ${pStand.period.toFixed(2)}s → ${pDown.period.toFixed(2)}s`
);

// Status narrative: break hand + heavy bleed, blood class, cannotStand.
const player = {
  unit: structuredClone(getDetailedCharacter('unit_amberyl')),
  itemsById: structuredClone(getCombatCastInventory('unit_amberyl').items),
};
const npc = {
  unit: structuredClone(getDetailedCharacter('unit_sain')),
  itemsById: structuredClone(getCombatCastInventory('unit_sain').items),
};
const session = beginEncounterNarrativeSession({
  player,
  npc,
  playerAttackMode: 'slash',
  npcAttackMode: 'thrust',
  remainingSeconds: 10,
});

recordEncounterSwing(session, {
  attackerSide: 'npc',
  swingIndex: 0,
  aim: 'armLeft',
  attackMode: 'blunt',
  weaponName: session.npcWeaponName,
  outcome: 'hit',
  bodypart: 'handLeft',
  damagePercent: 0.2,
  damageBand: 'heavy',
});

setTraumaFlag(player.unit.combatStats.itemizedHealth, 'handLeft', 'broken');
player.unit.combatStats.itemizedHealth.handLeft.bleed = 0.7;
player.unit.combatStats.itemizedHealth.handLeft.health = 0.4;
recordEncounterStatusDiff(session, 'player', player.unit, 0);

setTraumaFlag(player.unit.combatStats.itemizedHealth, 'kneeLeft', 'broken');
setTraumaFlag(player.unit.combatStats.itemizedHealth, 'kneeRight', 'broken');
recordEncounterStatusDiff(session, 'player', player.unit, 1);

// Force blood loss class into the narrated band (moderate→severe→critical).
const vol = takeCombatStatusSnapshot(player.unit);
assert(vol.cannotStand, 'snapshot cannotStand');
// ~32% of ~5 L → severe; if volume is smaller, still narrates a blood-class line.
player.unit.combatStats.base.bloodLoss = 1.6;
recordEncounterStatusDiff(session, 'player', player.unit, 2);

const prose = composeEncounterNarrative(session);
console.log(prose);
assert(/hand is now broken and bleeding heavily/i.test(prose), 'broken+bleed prose');
assert(/falls to the ground/i.test(prose), 'cannotStand prose');
assert(
  /blood loss becomes severe|blood loss turns critical|blood loss becomes moderate/i.test(
    prose
  ),
  'blood class prose'
);

console.log('smokeBrokenLegs OK');

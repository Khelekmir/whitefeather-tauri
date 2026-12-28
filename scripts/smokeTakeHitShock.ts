/**
 * Smoke: take-hit stamina part shock uses shockWeight (neck >> foot).
 * Run: npx tsx scripts/smokeTakeHitShock.ts
 */
import {
  createDefaultItemizedHealth,
  createDefaultVitalOrgans,
  type Unit as DetailedUnit,
} from '../src/types/characters.ts';
import { BODYPART_VITALITY } from '../src/data/combat/bodypartVitality.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';
import {
  calcDefenderHitStamina,
  takeHitPartShockMult,
} from '../src/utils/combat/calcStaminaLoss.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function stubUnit(con: number): DetailedUnit {
  return {
    id: 'smoke_hit',
    name: 'Smoke',
    sex: 'M',
    age: 20,
    weight: 160,
    height: 70,
    class: 'Stub',
    combatStats: {
      base: {
        strength: 12,
        skill: 12,
        speed: 12,
        luck: 10,
        defense: 10,
        constitution: con,
        wisdom: 10,
        reflex: 12,
        health: 30,
        healthCurrent: 30,
        staminaCap: 20,
        staminaCurrent: 20,
        bloodLoss: 0,
        movement: 5,
      },
      itemizedHealth: createDefaultItemizedHealth(),
      organs: createDefaultVitalOrgans(),
      incapacitated: false,
    },
  } as DetailedUnit;
}

const attacker = stubUnit(14);
const defender = stubUnit(12);

const neckMult = takeHitPartShockMult('neck');
const headMult = takeHitPartShockMult('head');
const footMult = takeHitPartShockMult('footLeft');
const armMult = takeHitPartShockMult('upperArmRight');

console.log('— takeHitPartShockMult —');
console.log(
  `  neck ${neckMult} · head ${headMult} · arm ${armMult} · foot ${footMult}`
);
console.log(
  `  shockWeights neck/head/arm/foot ${BODYPART_VITALITY.neck.shockWeight}/${BODYPART_VITALITY.head.shockWeight}/${BODYPART_VITALITY.upperArmRight.shockWeight}/${BODYPART_VITALITY.footLeft.shockWeight}`
);

assert(neckMult > footMult * 1.5, 'neck shock mult ≫ foot');
assert(Math.abs(neckMult - headMult) < 1e-9, 'neck and head same shockWeight');
assert(
  neckMult <= COMBAT_TUNING.stamina.takeHitShockMax + 1e-9,
  'neck within max'
);
assert(
  footMult >= COMBAT_TUNING.stamina.takeHitShockMin - 1e-9,
  'foot within min'
);

const common = {
  attacker,
  defender,
  attackValue: 28,
  damagePercent: 0.2,
  surface: 'bare' as const,
};

const neckCost = calcDefenderHitStamina({ ...common, bodypart: 'neck' });
const footCost = calcDefenderHitStamina({ ...common, bodypart: 'footLeft' });
const armCost = calcDefenderHitStamina({ ...common, bodypart: 'upperArmRight' });

console.log('— equal force/damage take-hit stamina —');
console.log(
  `  neck ${neckCost} · arm ${armCost} · foot ${footCost} (atk 28, dmg 20%, bare)`
);

assert(neckCost > footCost, 'neck hit costs more stamina than foot');
assert(neckCost > armCost, 'neck costs more than arm');
assert(armCost > footCost, 'arm costs more than foot');
assert(
  neckCost / footCost >= neckMult / footMult - 0.05,
  'cost ratio tracks partShock ratio'
);

console.log('\nOK smokeTakeHitShock');

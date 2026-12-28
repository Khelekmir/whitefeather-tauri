/**
 * Smoke: combat log outcome tags for glance / dodge / parry / miss / block / wound.
 * Run: npx tsx scripts/smokeCombatLogTags.ts
 */
import { COMBAT_LOG_TAG, withCombatLogTag } from '../src/utils/combat/combatLogTags.ts';
import { applyNpcDefenseOutcome } from '../src/utils/combat/resolveNpcDefense.ts';
import {
  createDefaultItemizedHealth,
  createDefaultVitalOrgans,
  type Unit as DetailedUnit,
} from '../src/types/characters.ts';
import type { FighterState } from '../src/utils/combat/resolveBasicAttack.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function stub(name: string): FighterState {
  return {
    unit: {
      id: name,
      name,
      sex: 'M',
      age: 20,
      weight: 160,
      height: 70,
      class: 'Stub',
      equipment: { mainhand: 'w1' },
      combatStats: {
        base: {
          strength: 12,
          skill: 12,
          speed: 12,
          luck: 10,
          defense: 10,
          constitution: 12,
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
        weaponSkill: {},
        stanceSkill: {},
        currentStance: { strike: 'strikeMid', cover: 'coverMid' },
      },
    } as unknown as DetailedUnit,
    itemsById: {
      w1: {
        id: 'w1',
        templateId: 'steel-dagger',
        name: 'Stub Blade',
        itemType: 'weapon',
        durability: 10,
        maxDurability: 10,
      } as never,
    },
  };
}

const tags = Object.values(COMBAT_LOG_TAG);
console.log('— tag vocabulary —');
console.log(`  ${tags.join(' ')}`);
assert(tags.includes('[wound]'), 'wound tag');
assert(tags.includes('[glance]'), 'glance tag');
assert(tags.includes('[dodge]'), 'dodge tag');
assert(tags.includes('[parry]'), 'parry tag');
assert(tags.includes('[miss]'), 'miss tag');
assert(tags.includes('[block]'), 'block tag');

assert(
  withCombatLogTag(COMBAT_LOG_TAG.miss, 'foo') === '[miss] foo',
  'prefix helper'
);
assert(
  withCombatLogTag(COMBAT_LOG_TAG.miss, '[miss] foo') === '[miss] foo',
  'no double prefix'
);

const atk = stub('Atk');
const def = stub('Def');
const chances = {
  dodge: 0.4,
  parry: 0.3,
  block: 0.2,
  blockValue: 10,
  hasShield: false,
};
const dodge = applyNpcDefenseOutcome(atk, def, 'dodge', chances as never);
const parry = applyNpcDefenseOutcome(atk, def, 'parry', chances as never);
console.log('  dodge:', dodge.log[0]);
console.log('  parry:', parry.log[0]);
assert(dodge.log[0]!.startsWith(COMBAT_LOG_TAG.dodge), 'dodge tagged');
assert(dodge.log[0]!.includes('no wound'), 'dodge notes no wound');
assert(parry.log[0]!.startsWith(COMBAT_LOG_TAG.parry), 'parry tagged');
assert(parry.log[0]!.includes('no wound'), 'parry notes no wound');

console.log('\nOK smokeCombatLogTags');

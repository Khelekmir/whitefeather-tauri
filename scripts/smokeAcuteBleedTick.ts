/**
 * Smoke: post-hit acute bleed micro-tick inches blood volume.
 * Run: npx tsx scripts/smokeAcuteBleedTick.ts
 */
import {
  createDefaultItemizedHealth,
  createDefaultVitalOrgans,
  type Unit as DetailedUnit,
} from '../src/types/characters.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';
import {
  applyAcuteBleedTick,
  type AcuteBleedFighter,
} from '../src/utils/combat/acuteBleedTick.ts';
import { getBloodStatus } from '../src/utils/combat/bloodVolume.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function stubFighter(): AcuteBleedFighter {
  const unit = {
    id: 'smoke_acute',
    name: 'AcuteSmoke',
    sex: 'M',
    age: 20,
    weight: 170,
    height: 70,
    class: 'Stub',
    equipment: {},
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
    },
  } as DetailedUnit;
  return { unit, itemsById: {} };
}

assert(
  COMBAT_TUNING.acuteBleedTickMinutes > 0,
  'acuteBleedTickMinutes enabled'
);

const clean = stubFighter();
const noBleed = applyAcuteBleedTick(clean);
assert(noBleed.minutes === 0, 'no bleed → skip tick');
assert(noBleed.bloodLossDelta === 0, 'no blood loss when skipped');

const bleeder = stubFighter();
bleeder.unit.combatStats.itemizedHealth.neck.health = 0.4;
bleeder.unit.combatStats.itemizedHealth.neck.bleed = 0.8;
const before = getBloodStatus(bleeder.unit);
const acute = applyAcuteBleedTick(bleeder);
const after = getBloodStatus(acute.fighter.unit);

console.log('— acute bleed tick —');
console.log(`  minutes ${acute.minutes}`);
console.log(`  ${acute.log[0] ?? '(no log)'}`);
console.log(
  `  lost ${before.lostLiters} → ${after.lostLiters} (Δ ${acute.bloodLossDelta})`
);

assert(acute.minutes === COMBAT_TUNING.acuteBleedTickMinutes, 'uses tuner');
assert(acute.bloodLossDelta > 0, 'neck bleed loses volume');
assert(after.lostLiters > before.lostLiters, 'bloodLoss increased');
assert(acute.log.length >= 1, 'compact log line');
assert(acute.log[0]!.includes('Acute bleed'), 'log tagged Acute bleed');

const disabled = applyAcuteBleedTick(bleeder, { minutes: 0 });
assert(disabled.minutes === 0 && disabled.bloodLossDelta === 0, 'minutes 0 disables');

console.log('\nOK smokeAcuteBleedTick');

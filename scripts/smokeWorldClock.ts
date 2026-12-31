/**
 * Overworld clock: 5-minute steps, 30-second combat turns, one seconds count.
 *
 * Usage: npx tsx scripts/smokeWorldClock.ts
 */

import { createDefaultWorldWeather } from '../src/utils/world/advanceWeather.ts';
import { normalizeGameState } from '../src/store/gameStore.ts';
import {
  CLOCK_GRAIN_SECONDS,
  COMBAT_TURN_SECONDS,
  WORLD_STEP_SECONDS,
  advanceWorldClock,
  commitCombatTurn,
  dayHourFromSeconds,
  overworldSteps,
  takeWorldSteps,
  worldSecondsFromWeather,
  type WorldInstance,
} from '../src/utils/world/worldClock.ts';

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}

const weather = createDefaultWorldWeather();
const start = worldSecondsFromWeather(weather.dayIndex, weather.hour);
assert(start === 14 * 3600, `default seconds ${start}`);
const view = dayHourFromSeconds(start);
assert(view.dayIndex === 0 && view.hour === 14, 'day/hour round-trip');

const steps = overworldSteps(3600);
assert(steps.length === 12, `hour splits into ${steps.length}`);
assert(steps.every((n) => n === WORLD_STEP_SECONDS), 'hour is twelve 5-minute steps');
assert(WORLD_STEP_SECONDS === 300, 'ordinary step is 5 minutes');
assert(
  overworldSteps(300).join(',') === '300',
  'five minutes is one 300-second step'
);

let clock = { weather, worldSeconds: start };
for (const step of steps) {
  clock = advanceWorldClock(clock.weather, clock.worldSeconds, step, {
    rng: () => 0,
  });
}
assert(clock.worldSeconds === start + 3600, `hour advances seconds, got ${clock.worldSeconds}`);
assert(
  Math.abs(clock.weather.hour - 15) < 0.001,
  `hour view ${clock.weather.hour}`
);

let battle = { weather, worldSeconds: start };
for (let i = 0; i < 4; i++) {
  battle = commitCombatTurn(battle.weather, battle.worldSeconds, { rng: () => 0 });
}
assert(
  battle.worldSeconds === start + 4 * COMBAT_TURN_SECONDS,
  `four turns add 120s, got ${battle.worldSeconds - start}`
);
assert(
  Math.abs(battle.weather.hour - (14 + 120 / 3600)) < 0.001,
  `turn hour ${battle.weather.hour}`
);

const still = advanceWorldClock(weather, start, CLOCK_GRAIN_SECONDS, {
  rng: () => 0.7,
});
assert(still.weather.sky === 'clear', `30s step rolled ${still.weather.sky}`);

const almostHour = worldSecondsFromWeather(0, 14) - 15;
const crossed = advanceWorldClock(
  createDefaultWorldWeather({ hour: almostHour / 3600 }),
  almostHour,
  CLOCK_GRAIN_SECONDS,
  { rng: () => 0.7 }
);
assert(crossed.weather.sky === 'cloud', `hour boundary stayed ${crossed.weather.sky}`);
assert(crossed.worldSeconds === almostHour + 30, 'boundary step adds 30s');

const stopped = takeWorldSteps(weather, start, 3600, (index) => {
  if (index === 1) {
    const scene: WorldInstance = {
      layer: 'social',
      stepSeconds: 60,
      openedAt: start,
    };
    return scene;
  }
  return 'continue';
}, { rng: () => 0 });
assert(stopped.taken === 2, `hook stops after two steps, took ${stopped.taken}`);
assert(stopped.opened?.layer === 'social', 'hook opens the social layer');
assert(
  stopped.worldSeconds === start + 2 * WORLD_STEP_SECONDS,
  'stopped clock has two steps'
);

const legacy = normalizeGameState({
  worldWeather: { dayIndex: 1, hour: 3, sky: 'clear', precip01: 0, wind01: 0, ambientF: 60, surfaceWet01: 0.08 },
});
assert(
  legacy.worldSeconds === worldSecondsFromWeather(1, 3),
  `legacy seconds ${legacy.worldSeconds}`
);
assert(legacy.worldWeather.dayIndex === 1, 'legacy day kept');
assert(Math.abs(legacy.worldWeather.hour - 3) < 0.001, 'legacy hour kept');

let threw = false;
try {
  advanceWorldClock(weather, start, 10);
} catch {
  threw = true;
}
assert(threw, 'a 10-second step is rejected');

console.log(
  `smokeWorldClock: ok — t0 ${start}s · +1h ${clock.worldSeconds}s · 4 turns +${battle.worldSeconds - start}s`
);

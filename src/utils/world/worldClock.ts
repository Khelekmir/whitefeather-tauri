/**
 * One overworld clock. Pass Time and a resolved battle turn add to
 * `worldSeconds` as they happen. A zoomed scene spends seconds inside
 * itself and, on close, adds the next 5-minute quantum. A 30-second
 * battle turn can leave the count between those marks.
 * Day and hour on the weather record are views of this number.
 */

import type { WorldWeather } from '../../types/world';
import {
  advanceWeather,
  computeAmbientF,
  type AdvanceWeatherOpts,
} from './advanceWeather';

/** Finest grain. Every legal step is a multiple of this. */
export const CLOCK_GRAIN_SECONDS = 30;

/** Ordinary overworld chunk. Relief trips of 10 and 20 minutes land on these marks. */
export const WORLD_STEP_SECONDS = 300;

/** One map turn: everyone acts inside this same block. */
export const COMBAT_TURN_SECONDS = 30;

export type TimeLayer = 'overworld' | 'combat' | 'social' | 'lewd';

/** Present while a battle, table, or lewd scene owns the clock. */
export interface WorldInstance {
  layer: Exclude<TimeLayer, 'overworld'>;
  stepSeconds: number;
  /** worldSeconds when the instance opened. */
  openedAt: number;
}

export function assertWorldStep(stepSeconds: number): void {
  if (
    !Number.isFinite(stepSeconds) ||
    stepSeconds <= 0 ||
    stepSeconds % CLOCK_GRAIN_SECONDS !== 0
  ) {
    throw new Error(
      `world step must be a positive multiple of ${CLOCK_GRAIN_SECONDS} seconds, got ${stepSeconds}`
    );
  }
}

export function worldSecondsFromWeather(dayIndex: number, hour: number): number {
  const day = Number.isFinite(dayIndex) ? Math.max(0, Math.floor(dayIndex)) : 0;
  const h = Number.isFinite(hour) ? hour : 14;
  return Math.round((day * 24 + h) * 3600);
}

export function dayHourFromSeconds(worldSeconds: number): {
  dayIndex: number;
  hour: number;
} {
  const safe = Number.isFinite(worldSeconds) ? Math.max(0, worldSeconds) : 0;
  const dayIndex = Math.floor(safe / 86400);
  const hour = Math.round(((safe % 86400) / 3600) * 1000) / 1000;
  return { dayIndex, hour };
}

/**
 * Split a legal span into 5-minute steps.
 * A span that is a multiple of 30 but not of 300 keeps one shorter first step.
 */
export function overworldSteps(totalSeconds: number): number[] {
  assertWorldStep(totalSeconds);
  const steps: number[] = [];
  let left = totalSeconds;
  const remainder = left % WORLD_STEP_SECONDS;
  if (remainder > 0) {
    steps.push(remainder);
    left -= remainder;
  }
  while (left > 0) {
    steps.push(WORLD_STEP_SECONDS);
    left -= WORLD_STEP_SECONDS;
  }
  return steps;
}

/**
 * Split any positive whole-second span for a catch-up.
 * Five-minute chunks come first, then 30-second chunks, then a 1–29s remainder.
 * Unlike `overworldSteps`, this accepts a span that is not a multiple of 30.
 */
export function passageSlices(totalSeconds: number): number[] {
  const total = Math.round(totalSeconds);
  if (!Number.isInteger(totalSeconds) || !Number.isFinite(totalSeconds) || total <= 0) {
    throw new Error(`passage must be positive whole seconds, got ${totalSeconds}`);
  }
  const slices: number[] = [];
  let left = total;
  while (left >= WORLD_STEP_SECONDS) {
    slices.push(WORLD_STEP_SECONDS);
    left -= WORLD_STEP_SECONDS;
  }
  while (left >= CLOCK_GRAIN_SECONDS) {
    slices.push(CLOCK_GRAIN_SECONDS);
    left -= CLOCK_GRAIN_SECONDS;
  }
  if (left > 0) slices.push(left);
  return slices;
}

function applySeconds(
  weather: WorldWeather,
  worldSeconds: number,
  stepSeconds: number,
  opts?: AdvanceWeatherOpts
): { worldSeconds: number; weather: WorldWeather } {
  const start = Number.isFinite(worldSeconds) ? Math.max(0, worldSeconds) : 0;
  const nextSeconds = start + stepSeconds;
  const hours = stepSeconds / 3600;
  const boundaries =
    Math.floor(nextSeconds / 3600) - Math.floor(start / 3600);
  let nextWeather = advanceWeather(weather, hours, {
    ...opts,
    hourBoundaries: hours < 1 ? boundaries : undefined,
  });
  const view = dayHourFromSeconds(nextSeconds);
  if (
    nextWeather.dayIndex !== view.dayIndex ||
    Math.abs(nextWeather.hour - view.hour) > 0.0005
  ) {
    nextWeather = {
      ...nextWeather,
      dayIndex: view.dayIndex,
      hour: view.hour,
      ambientF: computeAmbientF(view.hour, nextWeather.sky, nextWeather.wind01),
    };
  }
  return { worldSeconds: nextSeconds, weather: nextWeather };
}

export function advanceWorldClock(
  weather: WorldWeather,
  worldSeconds: number,
  stepSeconds: number,
  opts?: AdvanceWeatherOpts
): { worldSeconds: number; weather: WorldWeather } {
  assertWorldStep(stepSeconds);
  return applySeconds(weather, worldSeconds, stepSeconds, opts);
}

/**
 * Move the clock by any positive whole number of seconds.
 * A zoom spends time this way inside the scene. The overworld step
 * still requires a multiple of 30.
 */
export function advanceElapsed(
  weather: WorldWeather,
  worldSeconds: number,
  stepSeconds: number,
  opts?: AdvanceWeatherOpts
): { worldSeconds: number; weather: WorldWeather } {
  const step = Math.round(stepSeconds);
  if (!Number.isInteger(stepSeconds) || !Number.isFinite(stepSeconds) || step <= 0) {
    throw new Error(`elapsed seconds must be a positive whole number, got ${stepSeconds}`);
  }
  return applySeconds(weather, worldSeconds, step, opts);
}

/** One battle turn. Does not touch swing cadence. */
export function commitCombatTurn(
  weather: WorldWeather,
  worldSeconds: number,
  opts?: AdvanceWeatherOpts
): { worldSeconds: number; weather: WorldWeather } {
  return advanceWorldClock(weather, worldSeconds, COMBAT_TURN_SECONDS, opts);
}

export type WorldStepResult = 'continue' | WorldInstance;

/**
 * Social Hall calls this after each overworld step.
 * A later need or scene returns an instance here to stop the remaining skip.
 */
export function overworldStepHook(
  _index: number,
  _stepSeconds: number
): WorldStepResult {
  return 'continue';
}

/**
 * Advance an overworld span one step at a time.
 * `onStep` is called after each step with a 0-based index.
 * An instance result stops the skip; that step has already elapsed.
 */
export function takeWorldSteps(
  weather: WorldWeather,
  worldSeconds: number,
  totalSeconds: number,
  onStep?: (index: number, stepSeconds: number) => WorldStepResult,
  opts?: AdvanceWeatherOpts
): {
  worldSeconds: number;
  weather: WorldWeather;
  taken: number;
  opened: WorldInstance | null;
} {
  const steps = overworldSteps(totalSeconds);
  let currentWeather = weather;
  let currentSeconds = worldSeconds;
  let taken = 0;
  let opened: WorldInstance | null = null;
  for (let i = 0; i < steps.length; i++) {
    const next = advanceWorldClock(currentWeather, currentSeconds, steps[i], opts);
    currentWeather = next.weather;
    currentSeconds = next.worldSeconds;
    taken += 1;
    const hook = onStep?.(i, steps[i]) ?? 'continue';
    if (hook !== 'continue') {
      opened = hook;
      break;
    }
  }
  return {
    worldSeconds: currentSeconds,
    weather: currentWeather,
    taken,
    opened,
  };
}

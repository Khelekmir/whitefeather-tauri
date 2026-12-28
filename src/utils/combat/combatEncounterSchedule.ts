import { COMBAT_TUNING } from './combatTuning';
import {
  defenderFirstDelaySeconds,
  landTimesInWindow,
  landTimesWithFirstDelay,
} from './encounterCadence';
import { roundToThousandths } from './penalties';

export type EncounterSide = 'attacker' | 'defender';

export interface EncounterSwingEvent {
  id: string;
  side: EncounterSide;
  /** Logical seconds when the swing lands / resolves. */
  landTime: number;
  /** 0-based index among this side’s swings (stable across push-back). */
  index: number;
  /** Cumulative push-back seconds applied to this swing. */
  pushedBack: number;
}

export interface EncounterSchedule {
  remainingSeconds: number;
  attackerPeriod: number;
  defenderPeriod: number;
  events: EncounterSwingEvent[];
}

function sortEvents(events: EncounterSwingEvent[]): EncounterSwingEvent[] {
  return [...events].sort((a, b) => {
    if (a.landTime !== b.landTime) return a.landTime - b.landTime;
    // Attacker wins exact ties (opens the exchange).
    if (a.side !== b.side) return a.side === 'attacker' ? -1 : 1;
    return a.index - b.index;
  });
}

function makeId(side: EncounterSide, index: number): string {
  return `${side}-${index}`;
}

/**
 * Build the initial encounter timeline (no push-back yet).
 * Attacker lands at P, 2P, … from encounter start.
 * Defender also clocks from start: first at P_def + max(1s, 0.3·P_def),
 * then every P_def (not gated on the attacker’s first land).
 * Pass `rng` for live runs so each swing gap is P × (1 ± up to periodJitter).
 * Omit `rng` for metronomic preview / deterministic smokes.
 */
export function buildEncounterSchedule(opts: {
  remainingSeconds: number;
  attackerPeriod: number;
  defenderPeriod: number;
  rng?: () => number;
}): EncounterSchedule {
  const e = COMBAT_TUNING.encounter;
  const T = Math.max(
    e.remainingSecondsMin,
    Math.min(e.remainingSecondsMax, opts.remainingSeconds)
  );
  const Patt = Math.max(1e-6, opts.attackerPeriod);
  const Pdef = Math.max(1e-6, opts.defenderPeriod);
  const rng = opts.rng;

  const attackerLands = landTimesInWindow(T, Patt, rng);
  const events: EncounterSwingEvent[] = attackerLands.map((landTime, index) => ({
    id: makeId('attacker', index),
    side: 'attacker' as const,
    landTime,
    index,
    pushedBack: 0,
  }));

  const defDelay = defenderFirstDelaySeconds(Pdef);
  const defenderLands = landTimesWithFirstDelay(T, Pdef, defDelay, rng);
  for (let i = 0; i < defenderLands.length; i++) {
    events.push({
      id: makeId('defender', i),
      side: 'defender',
      landTime: defenderLands[i],
      index: i,
      pushedBack: 0,
    });
  }

  return {
    remainingSeconds: T,
    attackerPeriod: roundToThousandths(Patt),
    defenderPeriod: roundToThousandths(Pdef),
    events: sortEvents(events),
  };
}

/**
 * Delay the victim’s *next* pending land after a wounding connect at
 * `atLogicalTime` (later nominal lands stay put). Stacks if multiple hits
 * land before that next swing. Dropped if pushed past T. Never schedules
 * before “now”.
 */
export function applyPushBack(
  schedule: EncounterSchedule,
  side: EncounterSide,
  atLogicalTime: number,
  pushSeconds: number = COMBAT_TUNING.encounter.pushBackSeconds
): EncounterSchedule {
  const T = schedule.remainingSeconds;
  const push = Math.max(0, pushSeconds);
  if (push <= 0) return schedule;

  let targetId: string | null = null;
  let earliest = Infinity;
  for (const ev of schedule.events) {
    if (ev.side !== side) continue;
    if (ev.landTime <= atLogicalTime + 1e-9) continue;
    if (ev.landTime < earliest) {
      earliest = ev.landTime;
      targetId = ev.id;
    }
  }
  if (!targetId) return schedule;

  const next = schedule.events
    .map((ev) => {
      if (ev.id !== targetId) return ev;
      const delayed = roundToThousandths(
        Math.max(atLogicalTime, ev.landTime + push)
      );
      return {
        ...ev,
        landTime: delayed,
        pushedBack: roundToThousandths(ev.pushedBack + push),
      };
    })
    .filter((ev) => ev.landTime <= T + 1e-9);

  return {
    ...schedule,
    events: sortEvents(next),
  };
}

/** Events still pending after `afterTime` (exclusive). */
export function pendingEventsAfter(
  schedule: EncounterSchedule,
  afterTime: number
): EncounterSwingEvent[] {
  return schedule.events.filter((ev) => ev.landTime > afterTime + 1e-9);
}

export function nextEventAfter(
  schedule: EncounterSchedule,
  afterTime: number
): EncounterSwingEvent | null {
  return pendingEventsAfter(schedule, afterTime)[0] ?? null;
}

/**
 * When the collapsing-square QTE should open so it resolves on `landTime`.
 * Clamped to ≥ 0 (lab may still play immediately if the window is short).
 */
export function qteStartTime(landTime: number, durationMs: number): number {
  const durSec = Math.max(0, durationMs) / 1000;
  return roundToThousandths(Math.max(0, landTime - durSec));
}

export function previewSwingTimes(schedule: EncounterSchedule): {
  attacker: number[];
  defender: number[];
} {
  return {
    attacker: schedule.events
      .filter((e) => e.side === 'attacker')
      .map((e) => e.landTime),
    defender: schedule.events
      .filter((e) => e.side === 'defender')
      .map((e) => e.landTime),
  };
}

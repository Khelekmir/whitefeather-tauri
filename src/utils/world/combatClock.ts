/**
 * One battle on the world clock.
 * Each resolved turn adds 30 seconds once. Each combatant spends actions
 * inside that same 30 seconds. Unused action time does not shorten the turn.
 */

import type { WorldWeather } from '../../types/world';
import type { AdvanceWeatherOpts } from './advanceWeather';
import { COMBAT_TURN_SECONDS, commitCombatTurn } from './worldClock';

export type CombatEnd = 'ongoing' | 'routed' | 'time';

export interface CombatClock {
  combatantIds: string[];
  openedAt: number;
  limitSeconds: number | null;
  /** Action seconds left in the open turn. */
  budgets: Record<string, number>;
  ended: CombatEnd;
  turnsResolved: number;
}

function refill(ids: string[]): Record<string, number> {
  const budgets: Record<string, number> = {};
  for (const id of ids) budgets[id] = COMBAT_TURN_SECONDS;
  return budgets;
}

export function beginCombat(input: {
  combatantIds: string[];
  openedAt: number;
  limitSeconds?: number;
}): CombatClock {
  const combatantIds = [...new Set(input.combatantIds.filter((id) => id.length > 0))];
  if (combatantIds.length === 0) {
    throw new Error('a battle needs at least one combatant');
  }
  const limit =
    input.limitSeconds != null && input.limitSeconds > 0
      ? Math.round(input.limitSeconds)
      : null;
  return {
    combatantIds,
    openedAt: Math.max(0, Math.round(input.openedAt)),
    limitSeconds: limit,
    budgets: refill(combatantIds),
    ended: 'ongoing',
    turnsResolved: 0,
  };
}

export function spendCombatAction(
  session: CombatClock,
  unitId: string,
  seconds: number
): { session: CombatClock; ok: boolean; reason?: string } {
  if (session.ended !== 'ongoing') {
    return { session, ok: false, reason: 'the battle has ended' };
  }
  const step = Math.round(seconds);
  if (!Number.isInteger(seconds) || step <= 0) {
    return { session, ok: false, reason: 'actions spend whole seconds' };
  }
  const left = session.budgets[unitId];
  if (left == null) {
    return { session, ok: false, reason: `${unitId} is not in this battle` };
  }
  if (step > left) {
    return { session, ok: false, reason: `${unitId} has ${left}s left this turn` };
  }
  return {
    session: {
      ...session,
      budgets: { ...session.budgets, [unitId]: left - step },
    },
    ok: true,
  };
}

/** Ends the battle. Does not add a turn. */
export function markRouted(session: CombatClock): CombatClock {
  if (session.ended !== 'ongoing') return session;
  return { ...session, ended: 'routed' };
}

export function resolveCombatTurn(
  session: CombatClock,
  weather: WorldWeather,
  worldSeconds: number,
  opts?: AdvanceWeatherOpts
): {
  session: CombatClock;
  worldSeconds: number;
  weather: WorldWeather;
} {
  if (session.ended !== 'ongoing') {
    return { session, worldSeconds, weather };
  }
  const next = commitCombatTurn(weather, worldSeconds, opts);
  const elapsed = next.worldSeconds - session.openedAt;
  const ended: CombatEnd =
    session.limitSeconds != null && elapsed >= session.limitSeconds ? 'time' : 'ongoing';
  return {
    session: {
      ...session,
      budgets: refill(session.combatantIds),
      ended,
      turnsResolved: session.turnsResolved + 1,
    },
    worldSeconds: next.worldSeconds,
    weather: next.weather,
  };
}

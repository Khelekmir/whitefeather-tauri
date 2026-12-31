/**
 * A scene the player has entered. Seconds spend a minute budget.
 * The world clock does not move until the scene closes, and then only
 * by whole 5-minute steps, rounded up.
 */

import { WORLD_STEP_SECONDS } from './worldClock';
import {
  formatSpentSpan,
  type TimeNotice,
} from './timeNotice';

export type ZoomLayer = 'social' | 'lewd';
export type ZoomCloseReason = 'player' | 'budget';

export interface ZoomedSession {
  layer: ZoomLayer;
  budgetSeconds: number;
  spentSeconds: number;
  openedAt: number;
  notices: TimeNotice[];
}

export function openZoomed(input: {
  layer: ZoomLayer;
  budgetMinutes: number;
  atSeconds: number;
}): ZoomedSession {
  const minutes = Math.round(input.budgetMinutes);
  if (!(minutes > 0)) {
    throw new Error(`zoom budget must be whole minutes, got ${input.budgetMinutes}`);
  }
  return {
    layer: input.layer,
    budgetSeconds: minutes * 60,
    spentSeconds: 0,
    openedAt: Math.max(0, Math.round(input.atSeconds)),
    notices: [],
  };
}

/**
 * Seconds the world clock gains when this scene closes.
 * 6 min 37 s becomes 10 min. An exact 5 min stays 5. Nothing spent stays 0.
 */
export function zoomedSettlementSeconds(spentSeconds: number): number {
  const spent = Math.max(0, Math.round(spentSeconds));
  if (spent <= 0) return 0;
  return Math.ceil(spent / WORLD_STEP_SECONDS) * WORLD_STEP_SECONDS;
}

export function spendZoomed(
  session: ZoomedSession,
  seconds: number
): { session: ZoomedSession; exhausted: boolean } {
  const step = Math.round(seconds);
  if (!Number.isInteger(seconds) || step <= 0) {
    throw new Error(`zoom spend must be whole seconds, got ${seconds}`);
  }
  const room = session.budgetSeconds - session.spentSeconds;
  if (step > room) {
    throw new Error(`zoom spend ${step}s exceeds the ${room}s left`);
  }
  const spentSeconds = session.spentSeconds + step;
  return {
    session: { ...session, spentSeconds, notices: session.notices },
    exhausted: spentSeconds >= session.budgetSeconds,
  };
}

export function noteZoomed(session: ZoomedSession, notice: TimeNotice): ZoomedSession {
  return { ...session, notices: [...session.notices, notice] };
}

export function closeZoomed(
  session: ZoomedSession,
  reason: ZoomCloseReason
): { elapsedSeconds: number; settlementSeconds: number; notices: TimeNotice[] } {
  const elapsedSeconds = session.spentSeconds;
  const settlementSeconds = zoomedSettlementSeconds(elapsedSeconds);
  const why = reason === 'budget' ? 'The scene uses its budget.' : 'Amberyl steps back.';
  const span =
    settlementSeconds === 0
      ? `${why} No time has passed.`
      : `${why} She was occupied for ${formatSpentSpan(elapsedSeconds)}. The world advances ${formatSpentSpan(settlementSeconds)}.`;
  return {
    elapsedSeconds,
    settlementSeconds,
    notices: [...session.notices, { voice: 'narration', text: span }],
  };
}

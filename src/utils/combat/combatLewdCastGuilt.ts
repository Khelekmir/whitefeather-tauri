/**
 * Player-cast directed guilt during combat-lewd.
 * Guilt accrues on Hit (by strike strength) and when the victim resists advances —
 * not as an auto-max dump when berserk breaks.
 */
import type { CombatLewdHitKind } from '../../data/combat/combatLewdActions';
import type { Unit as DetailedUnit } from '../../types/characters';
import {
  getEdge,
  nudgeShortTerm,
  type RelationshipGraph,
} from '../social/relationshipState';
import { isPlayerCastUnit } from './combatLewdBerserk';
import { COMBAT_TUNING } from './combatTuning';

/** ST guilt added per landed cast×cast hit (clamped 0–100 via nudge). */
export function hitGuiltDelta(hitKind: CombatLewdHitKind): number {
  const g = COMBAT_TUNING.combatLewd.castHitGuilt;
  switch (hitKind) {
    case 'slap':
      return g.slap;
    case 'backhand':
      return g.backhand;
    case 'scratch':
      return g.scratch;
    case 'punch':
      return g.punch;
    case 'kick':
      return g.kick;
    default:
      return g.slap;
  }
}

/**
 * After a player-cast aggressor lands a Hit on a player-cast victim:
 * raise directed ST guilt (few strong hits can max; open-hand is slower).
 */
export function applyPlayerCastHitGuilt(input: {
  aggressor: DetailedUnit;
  victim: DetailedUnit;
  hitKind: CombatLewdHitKind;
  graph: RelationshipGraph;
}): { graph: RelationshipGraph; log: string[]; delta: number } {
  if (
    !isPlayerCastUnit(input.aggressor) ||
    !isPlayerCastUnit(input.victim)
  ) {
    return { graph: input.graph, log: [], delta: 0 };
  }
  const delta = hitGuiltDelta(input.hitKind);
  if (delta <= 0) return { graph: input.graph, log: [], delta: 0 };
  const before =
    getEdge(input.graph, input.aggressor.id, input.victim.id)?.shortTerm
      .guilt ?? 0;
  const graph = nudgeShortTerm(
    input.graph,
    input.aggressor,
    input.victim,
    'guilt',
    delta
  );
  const after =
    getEdge(graph, input.aggressor.id, input.victim.id)?.shortTerm.guilt ?? 0;
  return {
    graph,
    delta,
    log: [
      `[rel] ${input.aggressor.name}→${input.victim.name} ST guilt ${before.toFixed(0)}→${after.toFixed(0)} (+${delta} from ${input.hitKind}).`,
    ],
  };
}

/**
 * When the victim successfully contests a sexual advance (resist abort / cut),
 * the aggressor feels directed guilt — they know it was unwanted.
 */
export function applyAggressorGuiltOnVictimResist(input: {
  aggressor: DetailedUnit;
  victim: DetailedUnit;
  graph: RelationshipGraph;
  /** Pending family label for log. */
  familyLabel?: string;
}): { graph: RelationshipGraph; log: string[]; delta: number } {
  if (
    !isPlayerCastUnit(input.aggressor) ||
    !isPlayerCastUnit(input.victim)
  ) {
    return { graph: input.graph, log: [], delta: 0 };
  }
  const delta = COMBAT_TUNING.combatLewd.castResistGuiltDelta;
  if (delta <= 0) return { graph: input.graph, log: [], delta: 0 };
  const before =
    getEdge(input.graph, input.aggressor.id, input.victim.id)?.shortTerm
      .guilt ?? 0;
  const graph = nudgeShortTerm(
    input.graph,
    input.aggressor,
    input.victim,
    'guilt',
    delta
  );
  const after =
    getEdge(graph, input.aggressor.id, input.victim.id)?.shortTerm.guilt ?? 0;
  const what = input.familyLabel ? ` (${input.familyLabel})` : '';
  return {
    graph,
    delta,
    log: [
      `[rel] ${input.aggressor.name}→${input.victim.name} ST guilt ${before.toFixed(0)}→${after.toFixed(0)} (+${delta} — victim resisted${what}).`,
    ],
  };
}

/**
 * After a landed Hit: victim→aggressor ST threat (directed scare residual).
 * Crystallizes toward LT fear / trust↓ on Pass Time.
 */
export function applyVictimThreatOnHit(input: {
  aggressor: DetailedUnit;
  victim: DetailedUnit;
  hitKind: CombatLewdHitKind;
  /** Wound fraction 0–1 when known (punch/kick path). */
  damagePercent?: number;
  graph: RelationshipGraph;
}): { graph: RelationshipGraph; log: string[]; delta: number } {
  const w = COMBAT_TUNING.combatLewd.hitWeather;
  const fearPrimary =
    input.hitKind === 'slap' || input.hitKind === 'backhand';
  const dmg = input.damagePercent ?? 0;
  const delta = fearPrimary
    ? w.threatOnFearHit
    : dmg >= 0.08
      ? w.threatOnWound
      : dmg > 0 || !fearPrimary
        ? w.threatOnWoundLight
        : 0;
  if (delta <= 0) return { graph: input.graph, log: [], delta: 0 };
  const before =
    getEdge(input.graph, input.victim.id, input.aggressor.id)?.shortTerm
      .threat ?? 0;
  const graph = nudgeShortTerm(
    input.graph,
    input.victim,
    input.aggressor,
    'threat',
    delta
  );
  const after =
    getEdge(graph, input.victim.id, input.aggressor.id)?.shortTerm.threat ??
    0;
  return {
    graph,
    delta,
    log: [
      `[rel] ${input.victim.name}→${input.aggressor.name} ST threat ${before.toFixed(0)}→${after.toFixed(0)} (+${delta} from ${input.hitKind}).`,
    ],
  };
}

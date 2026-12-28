/**
 * Combat-lewd aggressor berserk — durability / wear + player-cast aftermath.
 *
 * Design:
 * - Berserk is a temporary rage overlay (Lab: boolean; later: durability meter).
 * - Player-cast → player-cast physical hits are **only** narratively allowed
 *   while berserk (e.g. Sain striking Amberyl). After berserk breaks, NPC AI
 *   must never pick Hit against another player-cast unit.
 * - On break, the aggressor "remembers" violence (log / stub other ST/LT).
 *   Directed guilt accrues **per Hit** and on victim resist — not auto-max here
 *   (`combatLewdCastGuilt.ts`).
 * - Aggressor orgasm (finish / self-finish / encounter-beat climax) also breaks
 *   berserk — Lab clears the overlay and runs `onPlayerCastBerserkBroken`.
 * - Plead / Desperate anger-path chips berserk durability (stubbed meter).
 * - Desperate arousal bump still works while berserk (live in victim resolve).
 */
import type { Unit as DetailedUnit } from '../../types/characters';
import { COMBAT_TUNING } from './combatTuning';
import type { CombatLewdSession } from './combatLewdSession';
import type { RelationshipGraph } from '../social/relationshipState';

/** How a mercy plea interacts with rage / berserk. */
export type MercyPleaKind = 'plead' | 'desperateProposition';

/** Player-cast / ally units (not enemy brigands / Fang, etc.). */
export function isPlayerCastUnit(
  unit: Pick<DetailedUnit, 'allegiance'>
): boolean {
  return unit.allegiance === 'player' || unit.allegiance === 'ally';
}

/**
 * Hard rule for NPC aggressor Hit selection:
 * player-cast must not strike player-cast unless currently berserk.
 */
export function playerCastMayStrikePlayerCast(input: {
  aggressor: Pick<DetailedUnit, 'allegiance'>;
  victim: Pick<DetailedUnit, 'allegiance'>;
  aggressorBerserk: boolean;
}): boolean {
  if (!isPlayerCastUnit(input.aggressor) || !isPlayerCastUnit(input.victim)) {
    return true; // enemy involvement: no cast×cast restriction
  }
  return !!input.aggressorBerserk;
}

/**
 * Stub: natural berserk wear for one beat / idle tick.
 * Returns whether berserk should clear (always false until meter is wired).
 */
export function tickBerserkNaturalWearStub(_input: {
  session: CombatLewdSession;
  aggressorBerserk: boolean;
  /** Seconds advanced this beat, if known. */
  seconds?: number;
}): { stillBerserk: boolean; log: string[] } {
  // TODO: decrement session.aggressorBerserkDurability01 (or similar).
  void COMBAT_TUNING;
  return { stillBerserk: _input.aggressorBerserk, log: [] };
}

/**
 * Stub: plead / desperate anger-path chips berserk instead of full anger relief.
 * Live: log only. Later: chip meter; `cleared: true` → call onPlayerCastBerserkBroken.
 */
export function chipBerserkFromMercyPleaStub(input: {
  kind: MercyPleaKind;
  aggressorBerserk: boolean;
  aggressorName: string;
}): { cleared: boolean; log: string[] } {
  if (!input.aggressorBerserk) {
    return { cleared: false, log: [] };
  }
  const label =
    input.kind === 'desperateProposition' ? 'desperate offer' : 'plea';
  // TODO: session.aggressorBerserkDurability01 -= pleadBerserkChip / desperateBerserkChip
  return {
    cleared: false,
    log: [
      `[stub] ${input.aggressorName} berserk chipped by ${label} (meter not wired — rage holds).`,
    ],
  };
}

/**
 * Stub: whether mercy causes hesitation (spoil hit + AI reroll).
 * Always returns null so callers keep continueHit today.
 */
export function rollMercyHesitationSuccessStub(_input: {
  kind: MercyPleaKind;
  aggressorBerserk: boolean;
  aggressorAnger01: number;
  aggressorArousal01: number;
  victimFear01: number;
  bondEase01?: number;
}): { success: boolean; reason: string } | null {
  void _input;
  return null;
}

/**
 * Aftermath when player-cast berserk breaks. Remembers violence; does **not**
 * auto-max guilt (guilt already accrued per Hit / resist). Other ST/LT stubbed.
 */
export function onPlayerCastBerserkBroken(input: {
  aggressor: DetailedUnit;
  victim: DetailedUnit;
  graph?: RelationshipGraph;
  /** True if they actually struck the victim while berserk this session. */
  rememberedViolence?: boolean;
}): {
  aggressor: DetailedUnit;
  graph?: RelationshipGraph;
  log: string[];
} {
  const log: string[] = [];
  if (
    !isPlayerCastUnit(input.aggressor) ||
    !isPlayerCastUnit(input.victim)
  ) {
    return { aggressor: input.aggressor, graph: input.graph, log };
  }

  const remember = input.rememberedViolence !== false;
  const aggressor = structuredClone(input.aggressor) as DetailedUnit;
  log.push(
    remember
      ? `${aggressor.name} comes down from berserk — remembers striking ${input.victim.name} (guilt already tracked per hit).`
      : `${aggressor.name} comes down from berserk toward ${input.victim.name}.`
  );

  // Stub: matrix revision will also shift trust / affection / hurt / respect /
  // warmth / etc. Guilt is live on Hit + resist — do not dump 100 here.
  log.push(
    `[stub] Further ST/LT shifts ${aggressor.name}→${input.victim.name} deferred (relationship matrix revision).`
  );

  return { aggressor, graph: input.graph, log };
}

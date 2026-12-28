/**
 * Encounter narrative — structured swing facts → third-person prose.
 * Status/combat resolution owns truth; this only summarizes recorded facts
 * (so later portraits can share the same fact stream).
 */
import type { AttackTargetKey } from '../../data/combat/attackTargets';
import {
  formatBodyPartLabel,
  type BodyPartId,
  type Unit as DetailedUnit,
} from '../../types/characters';
import type { AttackMode } from './damageTypes';
import { ATTACK_MODE_LABELS } from './damageTypes';
import type { BasicAttackResult, FighterState } from './resolveBasicAttack';
import { resolveAttackWeapon } from './limbAttack';
import { findHeldWeaponSlot } from './weaponDisarm';
import {
  diffCombatStatus,
  proseForStatusEvent,
  takeCombatStatusSnapshot,
  type CombatStatusEvent,
  type CombatStatusSnapshot,
} from './combatStatusSnapshot';

const AIM_ZONE_PROSE: Record<AttackTargetKey, string> = {
  head: 'head',
  chest: 'chest',
  stomach: 'stomach',
  armLeft: 'left arm',
  armRight: 'right arm',
  groin: 'groin',
  legLeft: 'left leg',
  legRight: 'right leg',
};

export type EncounterSwingOutcome =
  | 'hit'
  | 'glance'
  | 'miss'
  | 'dodged'
  | 'parried'
  | 'blocked'
  | 'blockFail';

export type EncounterDamageBand =
  | 'none'
  | 'light'
  | 'moderate'
  | 'heavy'
  | 'crippling';

export type EncounterActorSide = 'player' | 'npc';

export interface EncounterNarrativeSwing {
  /** Who swung. */
  attackerSide: EncounterActorSide;
  swingIndex: number;
  aim: AttackTargetKey;
  attackMode: AttackMode;
  weaponName: string;
  outcome: EncounterSwingOutcome;
  bodypart?: BodyPartId;
  damagePercent?: number;
  damageBand?: EncounterDamageBand;
  blocked?: boolean;
}

export interface EncounterNarrativeSession {
  playerName: string;
  npcName: string;
  playerWeaponName: string;
  npcWeaponName: string;
  playerAttackMode: AttackMode;
  npcAttackMode: AttackMode;
  playerPronoun: { subject: string; object: string; possessive: string };
  npcPronoun: { subject: string; object: string; possessive: string };
  swings: EncounterNarrativeSwing[];
  /** Newly applied / transitioned combat statuses during the encounter. */
  statusEvents: CombatStatusEvent[];
  /** Last snapshots used for status diffs (updated as events are recorded). */
  lastStatus: {
    player: CombatStatusSnapshot;
    npc: CombatStatusSnapshot;
  };
  remainingSeconds: number;
  aborted: boolean;
  abortReason?: string;
}

export function damageBandFromPercent(pct: number): EncounterDamageBand {
  if (!(pct > 0)) return 'none';
  if (pct < 0.06) return 'light';
  if (pct < 0.14) return 'moderate';
  if (pct < 0.28) return 'heavy';
  return 'crippling';
}

function pronounsForSex(sex: 'M' | 'F' | string): {
  subject: string;
  object: string;
  possessive: string;
} {
  if (sex === 'F') return { subject: 'she', object: 'her', possessive: 'her' };
  if (sex === 'M') return { subject: 'he', object: 'him', possessive: 'his' };
  return { subject: 'they', object: 'them', possessive: 'their' };
}

export function fighterWeaponDisplayName(f: FighterState): string {
  const held = findHeldWeaponSlot(f);
  if (held?.item?.name) return held.item.name;
  const resolved = resolveAttackWeapon(f.unit, f.itemsById);
  if (resolved.weapon?.name) return resolved.weapon.name;
  return 'bare hands';
}

export function beginEncounterNarrativeSession(input: {
  player: FighterState;
  npc: FighterState;
  playerAttackMode: AttackMode;
  npcAttackMode: AttackMode;
  remainingSeconds: number;
}): EncounterNarrativeSession {
  return {
    playerName: input.player.unit.name,
    npcName: input.npc.unit.name,
    playerWeaponName: fighterWeaponDisplayName(input.player),
    npcWeaponName: fighterWeaponDisplayName(input.npc),
    playerAttackMode: input.playerAttackMode,
    npcAttackMode: input.npcAttackMode,
    playerPronoun: pronounsForSex(input.player.unit.sex),
    npcPronoun: pronounsForSex(input.npc.unit.sex),
    swings: [],
    statusEvents: [],
    lastStatus: {
      player: takeCombatStatusSnapshot(input.player.unit),
      npc: takeCombatStatusSnapshot(input.npc.unit),
    },
    remainingSeconds: input.remainingSeconds,
    aborted: false,
  };
}

export function swingFromAttackResult(input: {
  attackerSide: EncounterActorSide;
  swingIndex: number;
  aim: AttackTargetKey;
  attackMode: AttackMode;
  weaponName: string;
  result: BasicAttackResult;
}): EncounterNarrativeSwing {
  const glanced =
    input.result.damagePercent > 0 &&
    input.result.damagePercent < 0.04 &&
    input.result.totalMitigation > 0.5;
  // Prefer explicit glance via tiny wound + armor; else band from % .
  let outcome: EncounterSwingOutcome = 'hit';
  if (input.result.blocked) outcome = 'blocked';
  else if (input.result.damagePercent <= 0) outcome = 'glance';
  else if (glanced || input.result.damagePercent < 0.035) outcome = 'glance';

  return {
    attackerSide: input.attackerSide,
    swingIndex: input.swingIndex,
    aim: input.aim,
    attackMode: input.attackMode,
    weaponName: input.weaponName,
    outcome,
    bodypart: input.result.bodypart,
    damagePercent: input.result.damagePercent,
    damageBand: damageBandFromPercent(input.result.damagePercent),
    blocked: input.result.blocked,
  };
}

export function recordEncounterSwing(
  session: EncounterNarrativeSession,
  swing: EncounterNarrativeSwing
): void {
  session.swings.push(swing);
}

/**
 * Diff unit against last snapshot for that side and append status events.
 * Call after resolve mutates a fighter during an encounter.
 */
export function recordEncounterStatusDiff(
  session: EncounterNarrativeSession,
  side: EncounterActorSide,
  unit: Pick<DetailedUnit, 'combatStats'>,
  afterSwingIndex?: number
): CombatStatusEvent[] {
  const before = session.lastStatus[side];
  const after = takeCombatStatusSnapshot(unit);
  const events = diffCombatStatus(before, after, side, afterSwingIndex);
  session.lastStatus[side] = after;
  if (events.length > 0) session.statusEvents.push(...events);
  return events;
}

function summarizeStatusEvents(session: EncounterNarrativeSession): string {
  if (session.statusEvents.length === 0) return '';
  const sentences: string[] = [];
  for (const ev of session.statusEvents) {
    const isPlayer = ev.side === 'player';
    const name = isPlayer ? session.playerName : session.npcName;
    const pronoun = isPlayer ? session.playerPronoun : session.npcPronoun;
    const line = proseForStatusEvent(ev, name, pronoun);
    if (line) sentences.push(`${capitalize(line)}.`);
  }
  return sentences.join(' ');
}

function capitalize(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function weaponPhrase(
  name: string,
  possessive: string,
  attackMode: AttackMode
): string {
  const mode = ATTACK_MODE_LABELS[attackMode].toLowerCase();
  if (name === 'bare hands' || name === 'kick' || name === 'knee') {
    return `${possessive} ${name} (${mode})`;
  }
  return `${possessive} ${name} (${mode})`;
}

function countLabel(n: number): string {
  if (n === 1) return `once`;
  if (n === 2) return `twice`;
  if (n === 3) return `three times`;
  if (n === 4) return `four times`;
  if (n === 5) return `five times`;
  return `${n} times`;
}

function listJoin(parts: string[]): string {
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0]!;
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
}

function summarizeSideSwings(
  session: EncounterNarrativeSession,
  side: EncounterActorSide
): string {
  const swings = session.swings.filter((s) => s.attackerSide === side);
  if (swings.length === 0) return '';

  const isPlayer = side === 'player';
  const name = isPlayer ? session.playerName : session.npcName;
  const foe = isPlayer ? session.npcName : session.playerName;
  const pronoun = isPlayer ? session.playerPronoun : session.npcPronoun;
  const foePronoun = isPlayer ? session.npcPronoun : session.playerPronoun;
  const weaponName = isPlayer
    ? session.playerWeaponName
    : session.npcWeaponName;
  const mode = isPlayer ? session.playerAttackMode : session.npcAttackMode;

  const verb =
    mode === 'slash'
      ? 'slashed'
      : mode === 'thrust'
        ? 'thrust'
        : mode === 'blunt'
          ? 'struck'
          : mode === 'unarmed'
            ? 'struck'
            : mode === 'projectile'
              ? 'loosed shots'
              : 'struck';

  const opener = `${name} ${verb} at ${foe} ${countLabel(swings.length)} with ${weaponPhrase(weaponName, pronoun.possessive, mode)}.`;

  const hits = swings.filter(
    (s) => s.outcome === 'hit' || s.outcome === 'glance'
  );
  const misses = swings.filter((s) => s.outcome === 'miss');
  const dodged = swings.filter((s) => s.outcome === 'dodged');
  const parried = swings.filter((s) => s.outcome === 'parried');
  const blocked = swings.filter(
    (s) => s.outcome === 'blocked' || s.outcome === 'blockFail'
  );

  const clauses: string[] = [];

  if (hits.length > 0) {
    const hitBits = hits.map((h) => {
      const part = h.bodypart
        ? formatBodyPartLabel(h.bodypart).toLowerCase()
        : AIM_ZONE_PROSE[h.aim];
      const band =
        h.outcome === 'glance'
          ? 'a glancing blow'
          : h.damageBand === 'light'
            ? 'light damage'
            : h.damageBand === 'moderate'
              ? 'solid damage'
              : h.damageBand === 'heavy'
                ? 'heavy damage'
                : h.damageBand === 'crippling'
                  ? 'crippling damage'
                  : 'a hit';
      return `${band} to the ${part}`;
    });
    if (hits.length === 1) {
      clauses.push(
        `${capitalize(pronoun.subject)} connected ${hitBits[0]}`
      );
    } else {
      clauses.push(
        `${capitalize(pronoun.subject)} landed ${hits.length} hits (${listJoin(hitBits)})`
      );
    }
  }

  if (misses.length > 0) {
    clauses.push(
      misses.length === 1
        ? `${pronoun.subject} mistimed one strike`
        : `${pronoun.subject} mistimed ${misses.length} strikes`
    );
  }
  if (dodged.length > 0) {
    clauses.push(
      dodged.length === 1
        ? `${foe} dodged one attack`
        : `${foe} dodged ${dodged.length} attacks`
    );
  }
  if (parried.length > 0) {
    clauses.push(
      parried.length === 1
        ? `${foe} parried one attack`
        : `${foe} parried ${parried.length} attacks`
    );
  }
  if (blocked.length > 0) {
    const fails = blocked.filter((s) => s.outcome === 'blockFail').length;
    const oks = blocked.length - fails;
    if (oks > 0) {
      clauses.push(
        oks === 1
          ? `${foePronoun.subject} caught one on the shield`
          : `${foePronoun.subject} caught ${oks} on the shield`
      );
    }
    if (fails > 0) {
      clauses.push(
        fails === 1
          ? `one blow got past the shield`
          : `${fails} blows got past the shield`
      );
    }
  }

  if (clauses.length === 0) {
    return opener;
  }

  // Soften: first clause continues as a new sentence; rest join with but.
  const first = capitalize(clauses[0]!);
  const rest = clauses.slice(1);
  if (rest.length === 0) {
    return `${opener} ${first}.`;
  }
  const last = rest[rest.length - 1]!;
  const mid = rest.slice(0, -1);
  if (mid.length === 0) {
    return `${opener} ${first}, but ${last}.`;
  }
  return `${opener} ${first}; ${mid.join('; ')}; but ${last}.`;
}

/**
 * Third-person past-tense encounter summary from structured swings + status events.
 */
export function composeEncounterNarrative(
  session: EncounterNarrativeSession
): string {
  const playerPara = summarizeSideSwings(session, 'player');
  const npcPara = summarizeSideSwings(session, 'npc');
  const statusPara = summarizeStatusEvents(session);

  const parts: string[] = [];
  if (playerPara) parts.push(playerPara);
  if (npcPara) parts.push(npcPara);
  if (statusPara) parts.push(statusPara);

  if (parts.length === 0) {
    parts.push(
      `${session.playerName} and ${session.npcName} closed for ${session.remainingSeconds}s, but no blows were resolved.`
    );
  }

  if (session.aborted) {
    parts.push(
      `The exchange was cut short${session.abortReason ? ` (${session.abortReason})` : ''}.`
    );
  }

  return parts.join(' ');
}

/** Convenience empty placeholder for the lab panel. */
export const ENCOUNTER_NARRATIVE_EMPTY =
  'Run an encounter to generate a narrative summary of what happened.';

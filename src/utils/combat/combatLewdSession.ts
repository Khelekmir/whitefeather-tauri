/**
 * Mid-combat predatory lewd session — shares the combat seconds clock.
 * Force Posture seeds the document; beats spend remainingCombatSeconds;
 * End turn / T=0 pauses; next engagement resumes without re-forcing posture.
 */
import {
  createEncounterArousalState,
  type EncounterArousalState,
  type EncounterPosture,
} from '../lewd/encounterArousal';
import type {
  CombatLewdBeatPhase,
  CombatLewdPendingIntent,
  CombatLewdPenetrateModeId,
} from '../../data/combat/combatLewdActions';
import type { AggressorRelativeStanceId } from '../../data/combat/combatLewdAggressorStances';
import {
  defaultAggressorStance,
  legacyMountFromStance,
} from '../../data/combat/combatLewdAggressorStances';
import { COMBAT_TUNING } from './combatTuning';
import type { Sex } from '../../types/characters';
import { roundToThousandths } from './penalties';
import type {
  ForcePostureAttempt,
  ForcePostureResolve,
  ForcePostureResolveKind,
  ForcedPostureIntent,
} from './forcePosture';
import {
  appendCombatLewdFact,
  telegraphProse,
  type CombatLewdNarrativeFact,
} from './combatLewdNarrative';
import { deriveWillToResist } from './combatLewdWill';
import type { HitGeneralArea } from './combatLewdHitDefend';
import type { FighterState } from './resolveBasicAttack';
import {
  createDefaultBodyPresentation,
  type CombatLewdBodyPresentation,
} from './combatLewdBodyPresentation';

export type CombatLewdSessionPhase =
  | 'active'
  | 'paused'
  | 'ending'
  | 'broken';

export type { CombatLewdPendingIntent, CombatLewdBeatPhase };

export interface CombatLewdSession {
  id: string;
  aggressorSide: 'left' | 'right';
  victimSide: 'left' | 'right';
  aggressorUnitId: string;
  victimUnitId: string;
  aggressorName: string;
  victimName: string;
  intent: ForcedPostureIntent;
  posture: EncounterPosture;
  resolveKind: ForcePostureResolveKind;
  phase: CombatLewdSessionPhase;
  /** In-turn aggressor menu / telegraph microphase. */
  beatPhase: CombatLewdBeatPhase;
  pendingIntent: CombatLewdPendingIntent | null;
  narrativeFacts: CombatLewdNarrativeFact[];
  /** Victim stunned seconds remaining (Hit face/head after failed defense). */
  victimStunnedSeconds: number;
  /**
   * Aggressor stunned seconds (e.g. mutual headbutt). While &gt; 0, aggressor
   * cannot telegraph / NPC idle is skipped.
   */
  aggressorStunnedSeconds: number;
  /**
   * Legacy mount gate for victim attacks (derived from aggressorStance when set).
   * Prefer aggressorStance for display / act gates.
   */
  aggressorMount: 'mounted' | 'laying';
  /**
   * Aggressor relative stance for handsKneesRear / pinSupine / pinProne sex pairs.
   * Null when the victim intent has no multi-stance matrix.
   */
  aggressorStance: AggressorRelativeStanceId | null;
  /**
   * Thin overlay on intent+stance: hip raise / arch / thigh open.
   * Prove-case: hipRaise01 on pinProne unlocks vulva oral styles.
   */
  bodyPresentation: CombatLewdBodyPresentation;
  /**
   * ♂ aggressor freed penis from trousers / crotch cloth (oral bite gate).
   * Also mirrored by garment crotchAside when Free penis runs.
   */
  aggressorGenitalExposed: boolean;
  /** Escape struggle meter 0–1 (starts ~0.5). */
  escapeProgress01: number;
  /** While &gt; 0, Struggle free is unavailable. */
  struggleLockoutSeconds: number;
  /**
   * Wrists / hands pinned or bound — blocks Ward off blow and Cover.
   * Lab toggle / pinWrist acts set this; default free.
   */
  handsRestrained: boolean;
  /**
   * After a successful Look back QTE on this telegraph — coarse area known
   * even when not facing the aggressor.
   */
  hitAreaRevealed: HitGeneralArea | null;
  /** Look back already attempted for the current hit telegraph. */
  lookBackAttempted: boolean;
  /**
   * Failed seen-blow shield QTE (directional / look-back) — extra fear when
   * the hit lands. Blind spinning misses do not set this.
   */
  lookBackFlinch: boolean;
  /**
   * Successful shield QTEs this session — escalates hand/arm chip under a
   * relentless beating.
   */
  hitShieldCount: number;
  /**
   * Player-cast aggressor landed a Hit on a player-cast victim while berserk.
   * After berserk breaks they "remember" — max guilt; AI never Hits again.
   */
  playerCastBerserkHitRemembered: boolean;
  /**
   * Multiplier applied to next strip resolve cost (Resist strip → 3).
   * Cleared after strip resolves or pending cleared.
   */
  stripTimeMult: number;
  /**
   * Seconds into the current Touch/Penetrate at which a mid-act victim
   * re-check fires. Cleared once the first segment resolves into a re-telegraph.
   */
  retelegraphAtSeconds?: number;
  /**
   * Full duration of the current long Touch/Penetrate (for proportional arousal
   * across first/second segments).
   */
  actOriginalDurationSeconds?: number;
  /**
   * True when pendingIntent is the second half of a long act awaiting victim
   * re-check (preserve across End turn / Resume).
   */
  actContinuation: boolean;
  /** Victim will still contesting mid-act (decays on beats). */
  willToResist: number;
  victimArousal: EncounterArousalState;
  aggressorArousal: EncounterArousalState;
  beatIndex: number;
  totalSecondsInAct: number;
  /** Seconds spent from the current turn's combat budget. */
  secondsSpentThisTurn: number;
  lastBeatLabel?: string;
  breakReason?: string;
  /**
   * Last successful penetrate mode this session — NPC preferMode continuity.
   */
  npcPreferPenetrateMode?: CombatLewdPenetrateModeId;
  /**
   * Recent approach style ids this session (oldest → newest, capped).
   * NPC novelty damp + continuity.
   */
  npcRecentApproachStyleIds?: string[];
  /** Last approach style that landed (continuity boost). */
  npcLastApproachStyleId?: string;
  /**
   * ♂ aggressor found dry penis-insert uncomfortable — AI reverts to prep
   * for this orifice until it is lube-ready (cleared on ready / session end).
   */
  aggressorPrefersLubricateOrifice?: 'vagina' | 'anus' | null;
  createdAt: number;
  updatedAt: number;
}

export interface AdvanceCombatLewdBeatResult {
  session: CombatLewdSession;
  /** Remaining combat seconds after this beat (clamped ≥ 0). */
  remainingSeconds: number;
  /** True when the beat emptied the turn budget → session auto-paused. */
  turnDepleted: boolean;
  /** Seconds actually charged (may be less than full beat if budget was short). */
  secondsCharged: number;
  log: string[];
}

function nowMs(): number {
  return Date.now();
}

function newSessionId(): string {
  return `cls_${nowMs().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
}

function withPosture(
  state: EncounterArousalState,
  posture: EncounterPosture
): EncounterArousalState {
  return { ...state, posture };
}

/** Seed a live combat-lewd session from a successful Force Posture resolve. */
export function createCombatLewdSession(input: {
  attempt: ForcePostureAttempt;
  resolve: ForcePostureResolve;
  /** Prefer live victim fighter for derived will; else attempt.willToResist. */
  victim?: FighterState;
  willToResist?: number;
  /** Defaults from aggressor sex / stance when omitted. */
  aggressorMount?: 'mounted' | 'laying';
  aggressorStance?: AggressorRelativeStanceId | null;
  /** Needed to seed sex-aware stance when aggressorStance omitted. */
  aggressorSex?: Sex;
  victimSex?: Sex;
  aggressorGenitalExposed?: boolean;
}): CombatLewdSession {
  const { attempt, resolve } = input;
  const t = nowMs();
  const posture = resolve.encounterPosture;
  const will =
    input.willToResist ??
    (input.victim
      ? deriveWillToResist({ victim: input.victim, intent: resolve.intent })
      : attempt.willToResist);
  const stance =
    input.aggressorStance !== undefined
      ? input.aggressorStance
      : input.aggressorSex && input.victimSex
        ? defaultAggressorStance({
            victimIntent: resolve.intent,
            aggressorSex: input.aggressorSex,
            victimSex: input.victimSex,
          })
        : null;
  const mount =
    input.aggressorMount ?? legacyMountFromStance(stance, 'laying');
  return {
    id: newSessionId(),
    aggressorSide: attempt.aggressorSide,
    victimSide: attempt.victimSide,
    aggressorUnitId: attempt.aggressorUnitId,
    victimUnitId: attempt.victimUnitId,
    aggressorName: attempt.aggressorName,
    victimName: attempt.victimName,
    intent: resolve.intent,
    posture,
    resolveKind: resolve.kind,
    phase: 'active',
    beatPhase: 'idle',
    pendingIntent: null,
    narrativeFacts: appendCombatLewdFact([], {
      kind: 'sessionStart',
      text: `${attempt.aggressorName} forces ${attempt.victimName} into ${resolve.encounterPosture} — the fight turns carnal.`,
      at: t,
    }),
    victimStunnedSeconds: 0,
    aggressorStunnedSeconds: 0,
    aggressorMount: mount,
    aggressorStance: stance,
    bodyPresentation: createDefaultBodyPresentation(),
    aggressorGenitalExposed: input.aggressorGenitalExposed ?? false,
    escapeProgress01: COMBAT_TUNING.combatLewd.escapeStart01,
    struggleLockoutSeconds: 0,
    handsRestrained: false,
    hitAreaRevealed: null,
    lookBackAttempted: false,
    lookBackFlinch: false,
    hitShieldCount: 0,
    playerCastBerserkHitRemembered: false,
    stripTimeMult: 1,
    actContinuation: false,
    willToResist: roundToThousandths(Math.max(0, will)),
    victimArousal: withPosture(createEncounterArousalState(), posture),
    aggressorArousal: withPosture(createEncounterArousalState(), posture),
    beatIndex: 0,
    totalSecondsInAct: 0,
    secondsSpentThisTurn: 0,
    createdAt: t,
    updatedAt: t,
  };
}

function shouldPreserveLongActPending(session: CombatLewdSession): boolean {
  const pending = session.pendingIntent;
  if (!pending) return false;
  if (
    pending.family !== 'touch' &&
    pending.family !== 'penetrate' &&
    pending.family !== 'approach'
  ) {
    return false;
  }
  return (
    session.actContinuation ||
    session.retelegraphAtSeconds != null ||
    session.actOriginalDurationSeconds != null
  );
}

export function pauseCombatLewdSession(
  session: CombatLewdSession,
  reason = 'turn ended'
): CombatLewdSession {
  if (session.phase === 'broken' || session.phase === 'ending') return session;
  const preserve = shouldPreserveLongActPending(session);
  return {
    ...session,
    phase: 'paused',
    beatPhase: preserve ? 'telegraph' : 'idle',
    pendingIntent: preserve ? session.pendingIntent : null,
    retelegraphAtSeconds: preserve ? session.retelegraphAtSeconds : undefined,
    actContinuation: preserve ? session.actContinuation : false,
    actOriginalDurationSeconds: preserve
      ? session.actOriginalDurationSeconds
      : undefined,
    lastBeatLabel: reason,
    narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
      kind: 'pause',
      text: preserve
        ? `The assault pauses mid-act (${reason}) — the hold remains.`
        : `The assault pauses (${reason}).`,
    }),
    updatedAt: nowMs(),
  };
}

/** Resume a paused session for the next combat turn / engagement window. */
export function resumeCombatLewdSession(
  session: CombatLewdSession
): CombatLewdSession {
  if (session.phase !== 'paused') return session;
  const preserve = shouldPreserveLongActPending(session);
  return {
    ...session,
    phase: 'active',
    beatPhase: preserve ? 'telegraph' : 'idle',
    pendingIntent: preserve ? session.pendingIntent : null,
    secondsSpentThisTurn: 0,
    lastBeatLabel: preserve ? 'resumed mid-act' : 'resumed',
    narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
      kind: 'resume',
      text: preserve
        ? `${session.aggressorName} resumes the act upon ${session.victimName} — mid-act check still open.`
        : `${session.aggressorName} resumes upon ${session.victimName}.`,
    }),
    updatedAt: nowMs(),
  };
}

export function breakCombatLewdSession(
  session: CombatLewdSession,
  reason: string
): CombatLewdSession {
  return {
    ...session,
    phase: 'broken',
    beatPhase: 'idle',
    pendingIntent: null,
    retelegraphAtSeconds: undefined,
    actOriginalDurationSeconds: undefined,
    actContinuation: false,
    breakReason: reason,
    lastBeatLabel: reason,
    narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
      kind: 'break',
      text: `The hold breaks — ${reason}.`,
    }),
    updatedAt: nowMs(),
  };
}

/** Aggressor confirms a leaf action → telegraph (no T spent yet). */
export function telegraphCombatLewdIntent(
  session: CombatLewdSession,
  intent: CombatLewdPendingIntent
): CombatLewdSession {
  if (session.phase !== 'active') return session;
  const text = telegraphProse(
    session.aggressorName,
    session.victimName,
    intent
  );
  const t = COMBAT_TUNING.combatLewd;
  let retelegraphAtSeconds: number | undefined;
  let actOriginalDurationSeconds: number | undefined;
  if (
    (intent.family === 'touch' ||
      intent.family === 'penetrate' ||
      intent.family === 'approach') &&
    intent.durationSeconds > t.shortActMaxSeconds
  ) {
    const frac = t.retelegraphFraction;
    retelegraphAtSeconds = roundToThousandths(
      intent.durationSeconds * frac
    );
    actOriginalDurationSeconds = intent.durationSeconds;
  }
  return {
    ...session,
    beatPhase: 'telegraph',
    pendingIntent: intent,
    retelegraphAtSeconds,
    actOriginalDurationSeconds,
    actContinuation: false,
    // Fresh hit telegraph clears look-back state.
    hitAreaRevealed: intent.family === 'hit' ? null : session.hitAreaRevealed,
    lookBackAttempted:
      intent.family === 'hit' ? false : session.lookBackAttempted,
    lookBackFlinch: intent.family === 'hit' ? false : session.lookBackFlinch,
    lastBeatLabel: `telegraph: ${intent.label}`,
    narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
      kind: 'telegraph',
      text,
    }),
    updatedAt: nowMs(),
  };
}

export function setCombatLewdBeatPhase(
  session: CombatLewdSession,
  beatPhase: CombatLewdBeatPhase
): CombatLewdSession {
  return { ...session, beatPhase, updatedAt: nowMs() };
}

export function clearCombatLewdPending(
  session: CombatLewdSession
): CombatLewdSession {
  return {
    ...session,
    beatPhase: 'idle',
    pendingIntent: null,
    retelegraphAtSeconds: undefined,
    actOriginalDurationSeconds: undefined,
    actContinuation: false,
    hitAreaRevealed: null,
    lookBackAttempted: false,
    lookBackFlinch: false,
    updatedAt: nowMs(),
  };
}

/** True when the pending act is a mid-act second-half re-check. */
export function isCombatLewdActContinuation(
  session: CombatLewdSession
): boolean {
  return (
    session.actContinuation &&
    !!session.pendingIntent &&
    (session.pendingIntent.family === 'touch' ||
      session.pendingIntent.family === 'penetrate')
  );
}

/** Decay stun + struggle lockout when combat seconds are spent. */
export function tickCombatLewdTimers(
  session: CombatLewdSession,
  secondsCharged: number
): CombatLewdSession {
  if (secondsCharged <= 0) return session;
  const stun = Math.max(
    0,
    roundToThousandths(session.victimStunnedSeconds - secondsCharged)
  );
  const aggrStun = Math.max(
    0,
    roundToThousandths(session.aggressorStunnedSeconds - secondsCharged)
  );
  const lock = Math.max(
    0,
    roundToThousandths(session.struggleLockoutSeconds - secondsCharged)
  );
  if (
    stun === session.victimStunnedSeconds &&
    aggrStun === session.aggressorStunnedSeconds &&
    lock === session.struggleLockoutSeconds
  ) {
    return session;
  }
  return {
    ...session,
    victimStunnedSeconds: stun,
    aggressorStunnedSeconds: aggrStun,
    struggleLockoutSeconds: lock,
    updatedAt: nowMs(),
  };
}

export function endCombatLewdSession(
  session: CombatLewdSession,
  reason = 'act ended'
): CombatLewdSession {
  return {
    ...session,
    phase: 'ending',
    breakReason: reason,
    lastBeatLabel: reason,
    updatedAt: nowMs(),
  };
}

/**
 * Lab / map-turn beat: spend combat seconds, nudge encounter meters.
 * Full catalog resolveLewdMove wiring comes later — this proves the clock stitch.
 */
export function advanceCombatLewdBeat(input: {
  session: CombatLewdSession;
  remainingSeconds: number;
  /** Override beat cost (defaults to COMBAT_TUNING.combatLewd.beatCostSeconds). */
  beatCostSeconds?: number;
}): AdvanceCombatLewdBeatResult {
  const t = COMBAT_TUNING.combatLewd;
  const session = input.session;
  if (session.phase !== 'active') {
    return {
      session,
      remainingSeconds: input.remainingSeconds,
      turnDepleted: false,
      secondsCharged: 0,
      log: [
        `[combat-lewd] Cannot advance — session is ${session.phase}.`,
      ],
    };
  }

  const budget = Math.max(0, input.remainingSeconds);
  if (budget <= 0) {
    const paused = pauseCombatLewdSession(session, 'no combat seconds left');
    return {
      session: paused,
      remainingSeconds: 0,
      turnDepleted: true,
      secondsCharged: 0,
      log: [
        `[combat-lewd] Turn budget empty — ${session.aggressorName}'s assault on ${session.victimName} pauses.`,
      ],
    };
  }

  const fullCost = Math.max(
    0.5,
    input.beatCostSeconds ?? t.beatCostSeconds
  );
  const secondsCharged = roundToThousandths(Math.min(budget, fullCost));
  const remainingSeconds = roundToThousandths(budget - secondsCharged);
  const beatIndex = session.beatIndex + 1;
  const fraction = secondsCharged / fullCost;

  const victimA = Math.min(
    100,
    roundToThousandths(
      session.victimArousal.arousal + t.victimArousalPerBeat * fraction
    )
  );
  const aggrA = Math.min(
    100,
    roundToThousandths(
      session.aggressorArousal.arousal + t.aggressorArousalPerBeat * fraction
    )
  );
  const willToResist = roundToThousandths(
    Math.max(0, session.willToResist - t.willDecayPerBeat * fraction)
  );

  const label = `beat ${beatIndex} (${secondsCharged.toFixed(1)}s)`;
  let next: CombatLewdSession = tickCombatLewdTimers(
    {
      ...session,
      beatIndex,
      willToResist,
      victimArousal: {
        ...session.victimArousal,
        arousal: victimA,
        posture: session.posture,
      },
      aggressorArousal: {
        ...session.aggressorArousal,
        arousal: aggrA,
        posture: session.posture,
      },
      totalSecondsInAct: roundToThousandths(
        session.totalSecondsInAct + secondsCharged
      ),
      secondsSpentThisTurn: roundToThousandths(
        session.secondsSpentThisTurn + secondsCharged
      ),
      lastBeatLabel: label,
      updatedAt: nowMs(),
    },
    secondsCharged
  );

  const turnDepleted = remainingSeconds <= 0.001;
  const log = [
    `[combat-lewd] ${session.aggressorName} continues on ${session.victimName} — ${label} · posture ${session.posture} · victim A${victimA.toFixed(0)} · will ${(willToResist * 100).toFixed(0)}% · T left ${remainingSeconds.toFixed(1)}s.`,
  ];

  if (turnDepleted) {
    next = pauseCombatLewdSession(next, 'turn budget spent');
    log.push(
      `[combat-lewd] Turn over — session paused (${next.totalSecondsInAct.toFixed(1)}s into the act). Resume next engagement.`
    );
  }

  return { session: next, remainingSeconds, turnDepleted, secondsCharged, log };
}

/** True when a live (active or paused) session involves this unit pair. */
export function sessionMatchesPair(
  session: CombatLewdSession | null | undefined,
  aggressorUnitId: string,
  victimUnitId: string
): boolean {
  if (!session) return false;
  if (session.phase === 'broken' || session.phase === 'ending') return false;
  return (
    session.aggressorUnitId === aggressorUnitId &&
    session.victimUnitId === victimUnitId
  );
}

/** Ensure older in-memory sessions without bodyPresentation still work. */
export function ensureCombatLewdBodyPresentation(
  session: CombatLewdSession
): CombatLewdSession {
  if (session.bodyPresentation) return session;
  return {
    ...session,
    bodyPresentation: createDefaultBodyPresentation(),
  };
}

export function setCombatLewdBodyPresentation(
  session: CombatLewdSession,
  bodyPresentation: CombatLewdBodyPresentation
): CombatLewdSession {
  return {
    ...session,
    bodyPresentation: createDefaultBodyPresentation(bodyPresentation),
    updatedAt: nowMs(),
  };
}

export function formatCombatLewdSessionSummary(
  session: CombatLewdSession
): string {
  const parts = [
    `${session.aggressorName} → ${session.victimName}`,
    session.phase,
    session.posture,
    `beats ${session.beatIndex}`,
    `${session.totalSecondsInAct.toFixed(1)}s total`,
    `will ${(session.willToResist * 100).toFixed(0)}%`,
    `escape ${(session.escapeProgress01 * 100).toFixed(0)}%`,
    `A ${session.victimArousal.arousal.toFixed(0)}/${session.aggressorArousal.arousal.toFixed(0)}`,
  ];
  if (isCombatLewdActContinuation(session)) {
    const rem =
      session.pendingIntent &&
      (session.pendingIntent.family === 'touch' ||
        session.pendingIntent.family === 'penetrate')
        ? session.pendingIntent.durationSeconds
        : undefined;
    parts.push(
      rem != null ? `mid-act ${rem.toFixed(1)}s left` : 'mid-act'
    );
  } else if (
    session.retelegraphAtSeconds != null &&
    session.retelegraphAtSeconds > 0
  ) {
    parts.push(
      `${session.retelegraphAtSeconds.toFixed(1)}s to mid-act check`
    );
  }
  return parts.join(' · ');
}

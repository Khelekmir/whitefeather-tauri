/**
 * Focused lab for battle-setting sexual encounters (CombatLewdSession).
 * Skips map / Subdue / Force Posture QTEs  Eone-click seed into Stage.
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  getDetailedCharacter,
  listDetailedCharacters,
} from './data/detailedPlaceholderCharacters';
import { getCombatCastInventory } from './data/starters/combatCastInventory';
import type { Item } from './types/items';
import type { Unit as DetailedUnit } from './types/characters';
import { syncCombatIncapacitation } from './utils/combat/syncCombatIncapacitation';
import { type FighterState } from './utils/combat/resolveBasicAttack';
import { AttackRhythmQte } from './components/AttackRhythmQte';
import { MagicDirectionalQte } from './components/MagicDirectionalQte';
import { MagicDirectionalQteSequence } from './components/MagicDirectionalQteSequence';
import {
  FORCED_POSTURE_INTENTS,
  forcedPostureInfo,
  rollInfluenceSuccess,
  writeCombatLewdHandoff,
  type ForcedPostureIntent,
  type ForcePostureAttempt,
  type ForcePostureResolve,
} from './utils/combat/forcePosture';
import {
  advanceCombatLewdBeat,
  breakCombatLewdSession,
  clearCombatLewdPending,
  createCombatLewdSession,
  formatCombatLewdSessionSummary,
  pauseCombatLewdSession,
  resumeCombatLewdSession,
  setCombatLewdBodyPresentation,
  telegraphCombatLewdIntent,
  type CombatLewdSession,
} from './utils/combat/combatLewdSession';
import {
  BACK_ARCH_DEEP_PENETRATE_MIN,
  BACK_ARCH_IC_MAX,
  BACK_ARCH_VULVA_ORAL_MIN,
  HIP_RAISE_VULVA_ORAL_MIN,
  THIGH_OPEN_MISSIONARY_MIN,
  bodyPresentationLabel,
  clampHkPresentationClosed,
  createDefaultBodyPresentation,
  withHkOpen01,
  withHipRaise01,
  withThighOpen01,
} from './utils/combat/combatLewdBodyPresentation';
import { stanceLocksHkChestDownOpen } from './data/combat/combatLewdAggressorStances';
import { resolveCombatLewdAccommodate } from './utils/combat/combatLewdResolve';
import type { CombatLewdPendingIntent } from './data/combat/combatLewdActions';
import {
  type VictimAttackId,
  type VictimAttackTargetId,
  type VictimDefendId,
} from './data/combat/combatLewdVictimActions';
import { CombatLewdStage } from './components/CombatLewdStage';
import { CombatLewdApproachStyleComposer } from './components/CombatLewdApproachStyleComposer';
import { clearLabCustomApproachStyles } from './data/combat/combatLewdApproachCustomStyles';
import {
  formatNpcAggressorPickExplain,
  pickNpcAggressorCombatLewdActDetailed,
} from './utils/combat/combatLewdAggressorAi';
import type { VictimCoverZone } from './utils/combat/combatLewdHitDefend';
import {
  applyHitDefendQteResult,
  applyStruggleQteResult,
  applyTwistAwayQteResult,
  buildCombatLewdAttackRhythmWindow,
  buildCombatLewdResistRhythmWindow,
  buildCombatLewdStruggleSequence,
  buildCombatLewdTwistAwaySequence,
  pickNpcVictimCombatLewdResponse,
  resolveVictimAccommodate,
  resolveVictimAttack,
  resolveVictimDefend,
  resolveVictimDoNothing,
  resolveVictimInfluence,
  resolveVictimNoContest,
  resolveVictimResist,
  rollNpcHitDefendQte,
  rollNpcStruggleHits,
  rollVictimResistSuccess,
  victimAttackSuccessChance,
  type HitDefendQteSpec,
} from './utils/combat/combatLewdVictimResolve';
import {
  deriveWillToResist,
  trustedBerserkFearMult,
} from './utils/combat/combatLewdWill';
import { bondFromEdge } from './utils/lewd/intimacyBond';
import { getEdge } from './utils/social/relationshipState';
import { buildCastRelationshipGraph } from './data/social/castRelationshipSeeds';
import {
  isPlayerCastUnit,
  onPlayerCastBerserkBroken,
} from './utils/combat/combatLewdBerserk';
import {
  applyAggressorGuiltOnVictimResist,
  applyPlayerCastHitGuilt,
  applyVictimThreatOnHit,
} from './utils/combat/combatLewdCastGuilt';
import {
  applyTouchPrepRespondImpactStub,
  type TouchPrepRespondId,
} from './utils/combat/combatLewdRespond';
import type { MagicQteSequenceSpec } from './utils/combat/magicDirectionalQte';
import type { RhythmGrade, RhythmWindow } from './utils/combat/attackRhythm';
import { COMBAT_TUNING } from './utils/combat/combatTuning';
import type { EncounterArousalState } from './utils/lewd/encounterArousal';
import { getBloodStatus } from './utils/combat/bloodVolume';
import { listEquipped } from './utils/items/equipGear';
import { formatEquipmentSlotLabel } from './types/items';
import type { ResolveCombatLewdIntentResult } from './utils/combat/combatLewdResolve';

const DEFAULT_AGGRESSOR = 'unit_sain';
const DEFAULT_VICTIM = 'unit_amberyl';
const DEFAULT_INTENT: ForcedPostureIntent = 'standingPinFront';

/** Lab cheat  Epush arousal past finish / bring-over / self-finish floors. */
function labNearTipArousal(
  prior: EncounterArousalState,
  sex: 'M' | 'F'
): EncounterArousalState {
  const t = COMBAT_TUNING.combatLewd;
  const edgeFloor = Math.max(
    t.finishEdgeFloor,
    t.bringOverEdgeFloor,
    t.selfFinishEdgeFloor
  );
  const arousalFloor = Math.max(
    t.finishArousalFloor,
    t.bringOverArousalFloor,
    t.selfFinishArousalFloor
  );
  return {
    ...prior,
    edge: Math.max(prior.edge, edgeFloor + 10),
    arousal: Math.max(prior.arousal, arousalFloor + 20),
    erection01:
      sex === 'M'
        ? Math.max(
            prior.erection01 ?? 0,
            Math.max(t.finishErectionFloor, t.bringOverErectionFloor)
          )
        : 0,
    refractorySecondsRemaining: 0,
  };
}
/** Compact HP / stamina / blood line for the lab info strip. */
function formatFighterHealthLine(fighter: FighterState): string {
  const base = fighter.unit.combatStats.base;
  const blood = getBloodStatus(fighter.unit);
  const hp = `${base.healthCurrent.toFixed(0)}/${base.health.toFixed(0)} HP`;
  const stam = `${(base.staminaCurrent ?? base.staminaCap).toFixed(0)}/${base.staminaCap.toFixed(0)} stam`;
  const bloodBit = `blood ${(blood.remainingFraction * 100).toFixed(0)}% (${blood.lossClass})`;
  const incap = fighter.unit.combatStats.incapacitated ? ' · INCAP' : '';
  return `${hp} · ${stam} · ${bloodBit}${incap}`;
}

/** Compact worn garment list (name + key open macros). */
function formatFighterClothingLine(fighter: FighterState): string {
  const worn = listEquipped({
    unit: fighter.unit,
    itemsById: fighter.itemsById,
  });
  if (worn.length === 0) return 'unclothed';
  return worn
    .map(({ slot, item }) => {
      const name = item.name ?? formatEquipmentSlotLabel(slot);
      const macros = item.garmentState?.macros;
      const open: string[] = [];
      if (macros?.crotchAside) open.push('crotch aside');
      if (macros?.cupsDown) open.push('cups down');
      if (macros?.pulledDown) open.push('pulled down');
      if (macros?.hemRaised) open.push('hem raised');
      if (macros?.unfastened) open.push('unfastened');
      return open.length ? `${name} (${open.join(', ')})` : name;
    })
    .join(' · ');
}

/** Lab-only clock — longer than map encounter so multi-act testing fits one seed. */
const LAB_T_DEFAULT = 30;
const LAB_T_MIN = 5;
const LAB_T_MAX = 60;

const pageStyle: CSSProperties = {
  minHeight: '100vh',
  padding: '24px 28px 48px',
  fontFamily: 'system-ui, sans-serif',
  background: 'linear-gradient(180deg, #1a0a14 0%, #0a0a12 40%, #0c1018 100%)',
  color: '#f0f0f5',
  boxSizing: 'border-box',
};

const card: CSSProperties = {
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid rgba(244,114,182,0.22)',
  borderRadius: 12,
  padding: '14px 16px',
};

const btn: CSSProperties = {
  padding: '8px 14px',
  borderRadius: 8,
  border: '1px solid rgba(196,181,253,0.45)',
  background: 'rgba(76, 29, 149, 0.55)',
  color: '#f5f3ff',
  cursor: 'pointer',
  fontSize: 13,
};

const selectStyle: CSSProperties = {
  fontSize: 13,
  padding: '4px 8px',
  borderRadius: 6,
  background: 'rgba(0,0,0,0.45)',
  color: 'inherit',
  border: '1px solid rgba(255,255,255,0.2)',
};

function cloneFighter(unitId: string): FighterState | null {
  const unit = getDetailedCharacter(unitId);
  if (!unit) return null;
  const kit = getCombatCastInventory(unitId);
  const cloned = structuredClone(unit) as DetailedUnit;
  if (cloned.combatStats.base.bloodLoss === undefined) {
    cloned.combatStats.base.bloodLoss = 0;
  }
  if (!cloned.combatStats.organs) {
    cloned.combatStats.organs = { heart: 1, lungLeft: 1, lungRight: 1 };
  }
  if (cloned.combatStats.incapacitated == null) {
    cloned.combatStats.incapacitated = false;
  }
  syncCombatIncapacitation(cloned);
  return {
    unit: cloned,
    itemsById: structuredClone(kit?.items ?? {}) as Record<string, Item>,
  };
}

function seedAttempt(
  aggressor: FighterState,
  victim: FighterState,
  intent: ForcedPostureIntent
): ForcePostureAttempt {
  return {
    aggressorSide: 'left',
    victimSide: 'right',
    aggressorUnitId: aggressor.unit.id,
    victimUnitId: victim.unit.id,
    aggressorName: aggressor.unit.name,
    victimName: victim.unit.name,
    intent,
    effectiveIntent: intent,
    willToResist: deriveWillToResist({ victim, intent }),
    holdLabel: 'lab seed hold',
  };
}

function seedAccommodateResolve(intent: ForcedPostureIntent): ForcePostureResolve {
  const info = forcedPostureInfo(intent);
  return {
    kind: 'accommodated',
    intent,
    encounterPosture: info.encounterPosture,
    clearHold: true,
    handoffLewd: true,
    log: [`[lab seed] Forced posture ↁE${info.label} (skip Subdue / Force QTEs).`],
  };
}

function controlModeLabel(
  aggressor: 'player' | 'npc',
  victim: 'player' | 'npc'
): string {
  if (aggressor === 'player' && victim === 'player') {
    return 'Both player  Emanual (lab only)';
  }
  if (aggressor === 'npc' && victim === 'player') return 'Victim play';
  if (aggressor === 'player' && victim === 'npc') return 'Aggressor play';
  return 'NPC observe';
}

export default function CombatLewdLab() {
  const navigate = useNavigate();
  const cast = useMemo(() => listDetailedCharacters(), []);
  const [relationshipGraph, setRelationshipGraph] = useState(() =>
    buildCastRelationshipGraph(listDetailedCharacters())
  );

  const [aggressorId, setAggressorId] = useState(DEFAULT_AGGRESSOR);
  const [victimId, setVictimId] = useState(DEFAULT_VICTIM);
  const [aggressor, setAggressor] = useState<FighterState | null>(() =>
    cloneFighter(DEFAULT_AGGRESSOR)
  );
  const [victim, setVictim] = useState<FighterState | null>(() =>
    cloneFighter(DEFAULT_VICTIM)
  );
  const [seedIntent, setSeedIntent] =
    useState<ForcedPostureIntent>(DEFAULT_INTENT);
  const [aggressorBerserk, setAggressorBerserk] = useState(false);
  const [lewdAggressorControl, setLewdAggressorControl] = useState<
    'player' | 'npc'
  >('player');
  const [lewdVictimControl, setLewdVictimControl] = useState<'player' | 'npc'>(
    'npc'
  );
  /** Victim response + NPC aggressor think timers. Off = wait for clicks. */
  const [actionCountdowns, setActionCountdowns] = useState(true);
  /** Remount Stage when Lab custom approach styles change. */
  const [approachCustomsRev, setApproachCustomsRev] = useState(0);

  const [combatLewdSession, setCombatLewdSession] =
    useState<CombatLewdSession | null>(null);
  const combatLewdSessionRef = useRef<CombatLewdSession | null>(null);
  combatLewdSessionRef.current = combatLewdSession;

  const [remainingCombatSeconds, setRemainingCombatSeconds] =
    useState(LAB_T_DEFAULT);
  const remainingCombatSecondsRef = useRef(remainingCombatSeconds);
  remainingCombatSecondsRef.current = remainingCombatSeconds;

  /** Lab engagement turn (1-based). Increments when a turn ends. */
  const [labTurn, setLabTurn] = useState(1);
  const labTurnRef = useRef(labTurn);
  labTurnRef.current = labTurn;
  /** Prevents double T=0 rollover before Resume. */
  const turnClockArmedRef = useRef(true);

  const [pendingCombatLewdStruggle, setPendingCombatLewdStruggle] = useState<{
    spec: MagicQteSequenceSpec;
    kind?: 'struggle' | 'twistAway';
  } | null>(null);
  const [pendingHitDefendQte, setPendingHitDefendQte] =
    useState<HitDefendQteSpec | null>(null);
  /** Player Resist collapsing-square QTE (prowess-scaled window). */
  const [pendingResistQte, setPendingResistQte] = useState<{
    window: RhythmWindow;
    resistStrength?: 'strong' | 'weak';
  } | null>(null);
  /** Player Attack collapsing-square QTE (combat / prowess-scaled). */
  const [pendingAttackQte, setPendingAttackQte] = useState<{
    window: RhythmWindow;
    attackId: VictimAttackId;
    target?: VictimAttackTargetId;
  } | null>(null);

  const [log, setLog] = useState<string[]>([
    'Combat Lewd Lab ready. Pick pair + posture, Seed session, then drive Stage (or flip Lewd control to NPC).',
  ]);

  const pushLog = useCallback((line: string | string[]) => {
    const lines = Array.isArray(line) ? line : [line];
    setLog((prev) => [...lines.reverse(), ...prev].slice(0, 120));
  }, []);

  /** Pause (if needed), reset T to 30s, increment turn counter. */
  const endLabTurn = useCallback(
    (why: 'End turn' | 'T=0') => {
      const session = combatLewdSessionRef.current;
      if (!session) return;
      if (session.phase !== 'active' && session.phase !== 'paused') return;
      if (!turnClockArmedRef.current) return;

      let next = session;
      if (session.phase === 'active') {
        next = pauseCombatLewdSession(
          session,
          why === 'T=0' ? 'turn budget spent' : 'lab end turn'
        );
        combatLewdSessionRef.current = next;
        setCombatLewdSession(next);
      }

      turnClockArmedRef.current = false;
      remainingCombatSecondsRef.current = LAB_T_DEFAULT;
      setRemainingCombatSeconds(LAB_T_DEFAULT);
      const ended = labTurnRef.current;
      const nextTurn = ended + 1;
      labTurnRef.current = nextTurn;
      setLabTurn(nextTurn);
      pushLog(
        `[combat-lewd] Turn ${ended} ended (${why})  ET reset to ${LAB_T_DEFAULT}s · now turn ${nextTurn}. Resume to continue.`
      );
    },
    [pushLog]
  );

  // Acts that empty the T clock already pause the session  Eroll the lab clock.
  useEffect(() => {
    if (!combatLewdSession || combatLewdSession.phase !== 'paused') return;
    if (remainingCombatSeconds > 0.001) return;
    if (!turnClockArmedRef.current) return;
    endLabTurn('T=0');
  }, [combatLewdSession, remainingCombatSeconds, endLabTurn]);

  const reloadPair = useCallback(
    (nextAggressorId: string, nextVictimId: string) => {
      setAggressor(cloneFighter(nextAggressorId));
      setVictim(cloneFighter(nextVictimId));
    },
    []
  );

  const onPickAggressor = (id: string) => {
    setAggressorId(id);
    if (combatLewdSession) {
      pushLog('[lab] Clear the session before swapping fighters.');
      return;
    }
    setAggressor(cloneFighter(id));
  };

  const onPickVictim = (id: string) => {
    setVictimId(id);
    if (combatLewdSession) {
      pushLog('[lab] Clear the session before swapping fighters.');
      return;
    }
    setVictim(cloneFighter(id));
  };

  const swapPair = () => {
    if (combatLewdSession) {
      pushLog('[lab] Clear the session before swapping.');
      return;
    }
    const a = aggressorId;
    const v = victimId;
    setAggressorId(v);
    setVictimId(a);
    reloadPair(v, a);
    pushLog(`[lab] Swapped  E${getDetailedCharacter(v)?.name ?? v} ↁE${getDetailedCharacter(a)?.name ?? a}.`);
  };

  const seedSession = () => {
    if (aggressorId === victimId) {
      pushLog('[lab] Aggressor and victim must be different units.');
      return;
    }
    if (
      combatLewdSession &&
      combatLewdSession.phase !== 'broken' &&
      combatLewdSession.phase !== 'ending'
    ) {
      pushLog('[lab] Break or clear the active session first.');
      return;
    }
    /**
     * Reuse live fighters when the pair is unchanged so strip / displace
     * garmentState survives Break ↁESeed (interrupted assault truth).
     * Reset lab / Swap / id change still loads fresh kits.
     */
    const reusePair =
      !!aggressor &&
      !!victim &&
      aggressor.unit.id === aggressorId &&
      victim.unit.id === victimId;
    const a = reusePair ? aggressor : cloneFighter(aggressorId);
    const v = reusePair ? victim : cloneFighter(victimId);
    if (!a || !v) {
      pushLog('[lab] Could not load fighters.');
      return;
    }
    if (!reusePair) {
      setAggressor(a);
      setVictim(v);
    }
    const attempt = seedAttempt(a, v, seedIntent);
    const resolve = seedAccommodateResolve(seedIntent);
    const session = createCombatLewdSession({
      attempt,
      resolve,
      victim: v,
      willToResist: attempt.willToResist,
      aggressorSex: a.unit.sex,
      victimSex: v.unit.sex,
    });
    combatLewdSessionRef.current = session;
    setCombatLewdSession(session);
    remainingCombatSecondsRef.current = remainingCombatSeconds;
    labTurnRef.current = 1;
    setLabTurn(1);
    turnClockArmedRef.current = true;
    const info = forcedPostureInfo(seedIntent);
    pushLog([
      ...resolve.log,
      `[combat-lewd] Session started  E${a.unit.name} ↁE${v.unit.name} · ${info.label} · posture ${resolve.encounterPosture} · turn 1 · T=${remainingCombatSeconds.toFixed(0)}s · will ${(attempt.willToResist * 100).toFixed(0)}%${
        reusePair ? ' · kept outfits from prior interrupt' : ''
      }.`,
    ]);
  };

  const combatLewdPair = () => {
    const session = combatLewdSessionRef.current;
    if (!session || !aggressor || !victim) return null;
    return { session, aggressor, victim };
  };

  const combatLewdBondAndBerserk = (session: CombatLewdSession) => {
    const bond = bondFromEdge(
      getEdge(relationshipGraph, session.victimUnitId, session.aggressorUnitId)
    );
    return { bond, aggressorBerserk };
  };

  const applyCombatLewdFighters = (
    _session: CombatLewdSession,
    nextAggressor: FighterState,
    nextVictim: FighterState
  ) => {
    setAggressor(nextAggressor);
    setVictim(nextVictim);
  };

  /**
   * Post-resolve: cast×cast Hit guilt, orgasm→berserk clear (+ remember stub).
   * Pass the telegraphed intent family/hitKind from before resolve cleared it.
   */
  const applyResolveWithOrgasmBerserkBreak = (
    result: ResolveCombatLewdIntentResult,
    priorPending?: { family?: string; hitKind?: string } | null
  ) => {
    let nextAggressor = result.aggressor;
    const socialLog: string[] = [];
    let graph = relationshipGraph;

    if (
      priorPending?.family === 'hit' &&
      priorPending.hitKind &&
      isPlayerCastUnit(result.aggressor.unit) &&
      isPlayerCastUnit(result.victim.unit)
    ) {
      const hitKind = priorPending.hitKind as
        | 'slap'
        | 'backhand'
        | 'scratch'
        | 'punch'
        | 'kick';
      const guilt = applyPlayerCastHitGuilt({
        aggressor: result.aggressor.unit,
        victim: result.victim.unit,
        hitKind,
        graph,
      });
      graph = guilt.graph;
      socialLog.push(...guilt.log);
      const threat = applyVictimThreatOnHit({
        aggressor: result.aggressor.unit,
        victim: result.victim.unit,
        hitKind,
        graph,
      });
      graph = threat.graph;
      socialLog.push(...threat.log);
    }

    if (result.aggressorClimaxed && aggressorBerserk && victim) {
      const aftermath = onPlayerCastBerserkBroken({
        aggressor: result.aggressor.unit,
        victim: victim.unit,
        graph,
        rememberedViolence:
          !!combatLewdSessionRef.current?.playerCastBerserkHitRemembered,
      });
      nextAggressor = { ...result.aggressor, unit: aftermath.aggressor };
      if (aftermath.graph) graph = aftermath.graph;
      setAggressorBerserk(false);
      socialLog.push(...aftermath.log, '[berserk] Cleared — aggressor orgasm.');
    }

    if (graph !== relationshipGraph) setRelationshipGraph(graph);
    pushLog([...result.log, ...socialLog]);
    applyCombatLewdFighters(result.session, nextAggressor, result.victim);
  };

  const onCombatLewdAdvanceBeat = () => {
    const session = combatLewdSessionRef.current;
    if (!session || session.phase !== 'active') return;
    const result = advanceCombatLewdBeat({
      session,
      remainingSeconds: remainingCombatSecondsRef.current,
    });
    combatLewdSessionRef.current = result.session;
    remainingCombatSecondsRef.current = result.remainingSeconds;
    setCombatLewdSession(result.session);
    setRemainingCombatSeconds(result.remainingSeconds);
    pushLog(result.log);
  };

  const onCombatLewdEndTurn = () => {
    const session = combatLewdSessionRef.current;
    if (!session || session.phase !== 'active') return;
    endLabTurn('End turn');
  };

  const onCombatLewdResume = () => {
    const session = combatLewdSessionRef.current;
    if (!session || session.phase !== 'paused') return;
    const next = resumeCombatLewdSession(session);
    combatLewdSessionRef.current = next;
    setCombatLewdSession(next);
    turnClockArmedRef.current = true;
    // Fresh turn clock if somehow still empty (safety).
    if (remainingCombatSecondsRef.current <= 0.001) {
      remainingCombatSecondsRef.current = LAB_T_DEFAULT;
      setRemainingCombatSeconds(LAB_T_DEFAULT);
    }
    pushLog(
      `[combat-lewd] Resumed  Eturn ${labTurn} · ${formatCombatLewdSessionSummary(next)} · T=${remainingCombatSecondsRef.current.toFixed(1)}s.`
    );
  };

  const onCombatLewdBreak = () => {
    const session = combatLewdSessionRef.current;
    if (!session) return;
    if (session.phase === 'broken' || session.phase === 'ending') {
      combatLewdSessionRef.current = null;
      setCombatLewdSession(null);
      return;
    }
    setPendingResistQte(null);
    setPendingAttackQte(null);
    setPendingHitDefendQte(null);
    setPendingCombatLewdStruggle(null);
    const broken = breakCombatLewdSession(session, 'lab break hold');
    combatLewdSessionRef.current = broken;
    setCombatLewdSession(broken);
    // Fighters keep garmentState / unequips  Etruth until Reset / Swap.
    pushLog(
      `[combat-lewd] Broken  E${broken.aggressorName}'s hold on ${broken.victimName} ends. Clothing adjustments remain on the fighters.`
    );
  };

  const onCombatLewdClear = () => {
    combatLewdSessionRef.current = null;
    setCombatLewdSession(null);
    setPendingCombatLewdStruggle(null);
    setPendingHitDefendQte(null);
    setPendingResistQte(null);
    setPendingAttackQte(null);
    pushLog('[combat-lewd] Session cleared.');
  };

  const onCombatLewdInspectLab = () => {
    const session = combatLewdSessionRef.current;
    if (!session) return;
    const info = forcedPostureInfo(session.intent);
    writeCombatLewdHandoff({
      proactiveId: session.aggressorUnitId,
      recipientId: session.victimUnitId,
      posture: session.posture,
      forcedPostureIntent: session.intent,
      forcedPostureLabel: info.label,
      aggressorName: session.aggressorName,
      victimName: session.victimName,
      resolveKind: session.resolveKind,
      at: Date.now(),
    });
    pushLog(
      `[combat-lewd] Inspect handoff ↁELewd Lab (${session.aggressorName} ↁE${session.victimName}).`
    );
    navigate('/lewd');
  };

  const onCombatLewdTelegraph = (intent: CombatLewdPendingIntent) => {
    const session = combatLewdSessionRef.current;
    if (!session || session.phase !== 'active') return;
    const next = telegraphCombatLewdIntent(session, intent);
    combatLewdSessionRef.current = next;
    setCombatLewdSession(next);
    pushLog(`[combat-lewd:telegraph] ${intent.label}`);
  };

  const onCombatLewdAccommodate = () => {
    const pair = combatLewdPair();
    if (!pair) return;
    const { session, aggressor: a, victim: v } = pair;
    if (session.beatPhase !== 'telegraph' || !session.pendingIntent) return;
    const priorPending = session.pendingIntent;
    const { bond, aggressorBerserk: berserk } = combatLewdBondAndBerserk(session);
    const result = resolveVictimAccommodate({
      session,
      aggressor: a,
      victim: v,
      remainingSeconds: remainingCombatSecondsRef.current,
      bond,
      aggressorBerserk: berserk,
    });
    combatLewdSessionRef.current = result.session;
    remainingCombatSecondsRef.current = result.remainingSeconds;
    setCombatLewdSession(result.session);
    setRemainingCombatSeconds(result.remainingSeconds);
    applyResolveWithOrgasmBerserkBreak(result, priorPending);
  };

  const onCombatLewdNoContest = (_reason: 'stunned') => {
    const pair = combatLewdPair();
    if (!pair) return;
    const { session, aggressor: a, victim: v } = pair;
    if (session.beatPhase !== 'telegraph' || !session.pendingIntent) return;
    if (session.victimStunnedSeconds <= 0) return;
    const priorPending = session.pendingIntent;
    const { bond, aggressorBerserk: berserk } = combatLewdBondAndBerserk(session);
    const result = resolveVictimNoContest({
      session,
      aggressor: a,
      victim: v,
      remainingSeconds: remainingCombatSecondsRef.current,
      reason: 'stunned',
      bond,
      aggressorBerserk: berserk,
    });
    combatLewdSessionRef.current = result.session;
    remainingCombatSecondsRef.current = result.remainingSeconds;
    setCombatLewdSession(result.session);
    setRemainingCombatSeconds(result.remainingSeconds);
    applyResolveWithOrgasmBerserkBreak(result, priorPending);
  };

  const finishCombatLewdHitAfterDefend = (
    defended: ReturnType<typeof resolveVictimDefend>,
    bond: ReturnType<typeof combatLewdBondAndBerserk>['bond'],
    berserk: boolean
  ) => {
    const pair = combatLewdPair();
    if (!pair) return;
    const { session } = pair;
    applyCombatLewdFighters(session, defended.aggressor, defended.victim);
    if (!defended.continueHit) {
      combatLewdSessionRef.current = defended.session;
      setCombatLewdSession(defended.session);
      return;
    }
    const fearMult = trustedBerserkFearMult({
      aggressorBerserk: berserk,
      bond,
    });
    const priorPending = defended.session.pendingIntent;
    const result = resolveCombatLewdAccommodate({
      session: defended.session,
      aggressor: defended.aggressor,
      victim: defended.victim,
      remainingSeconds: defended.remainingSeconds,
      fearMult,
      bond,
      hitMitigation: defended.hitMitigation,
      aggressorBerserk: berserk,
      cruelDry: berserk ? 0.22 : undefined,
    });
    let nextSession = result.session;
    if (
      berserk &&
      priorPending?.family === 'hit' &&
      isPlayerCastUnit(result.aggressor.unit) &&
      isPlayerCastUnit(result.victim.unit)
    ) {
      nextSession = {
        ...nextSession,
        playerCastBerserkHitRemembered: true,
      };
    }
    combatLewdSessionRef.current = nextSession;
    remainingCombatSecondsRef.current = result.remainingSeconds;
    setCombatLewdSession(nextSession);
    setRemainingCombatSeconds(result.remainingSeconds);
    applyResolveWithOrgasmBerserkBreak(
      { ...result, session: nextSession },
      priorPending
    );
  };

  const onCombatLewdDefend = (
    defendId: VictimDefendId,
    opts?: { coverZone?: VictimCoverZone }
  ) => {
    const pair = combatLewdPair();
    if (!pair) return;
    const { session, aggressor: a, victim: v } = pair;
    if (session.beatPhase !== 'telegraph' || session.pendingIntent?.family !== 'hit')
      return;
    if (
      pendingCombatLewdStruggle ||
      pendingHitDefendQte ||
      pendingResistQte ||
      pendingAttackQte
    )
      return;
    const { bond, aggressorBerserk: berserk } = combatLewdBondAndBerserk(session);
    const defended = resolveVictimDefend({
      session,
      victim: v,
      aggressor: a,
      defendId,
      coverZone: opts?.coverZone,
      bond,
      aggressorBerserk: berserk,
      remainingSeconds: remainingCombatSecondsRef.current,
    });
    pushLog(defended.log);
    applyCombatLewdFighters(session, defended.aggressor, defended.victim);
    if (defended.needsTwistQte) {
      combatLewdSessionRef.current = defended.session;
      setCombatLewdSession(defended.session);
      if (lewdVictimControl === 'npc') {
        const totalBeats = COMBAT_TUNING.combatLewd.twistAwayBeats;
        const rolled = rollNpcStruggleHits({
          will: defended.session.willToResist,
          victim: defended.victim,
          aggressor: defended.aggressor,
        });
        const hitCount = Math.min(rolled.hitCount, totalBeats);
        onCombatLewdTwistAwayComplete(hitCount, totalBeats);
        return;
      }
      const spec = buildCombatLewdTwistAwaySequence({
        victim: defended.victim,
        aggressor: defended.aggressor,
      });
      setPendingCombatLewdStruggle({ spec, kind: 'twistAway' });
      return;
    }
    if (defended.needsHitDefendQte) {
      combatLewdSessionRef.current = defended.session;
      setCombatLewdSession(defended.session);
      if (lewdVictimControl === 'npc') {
        const rolled = rollNpcHitDefendQte({
          victim: defended.victim,
          aggressor: defended.aggressor,
          qte: defended.needsHitDefendQte,
        });
        onCombatLewdHitDefendComplete(
          defended.needsHitDefendQte,
          rolled.success,
          rolled.grade
        );
        return;
      }
      setPendingHitDefendQte(defended.needsHitDefendQte);
      return;
    }
    finishCombatLewdHitAfterDefend(defended, bond, berserk);
  };

  const onCombatLewdTwistAwayComplete = (
    hitCount: number,
    totalBeats: number
  ) => {
    const pair = combatLewdPair();
    setPendingCombatLewdStruggle(null);
    if (!pair) return;
    const { session, aggressor: a, victim: v } = pair;
    const { bond, aggressorBerserk: berserk } = combatLewdBondAndBerserk(session);
    const defended = applyTwistAwayQteResult({
      session,
      victim: v,
      aggressor: a,
      hitCount,
      totalBeats,
      bond,
      aggressorBerserk: berserk,
      remainingSeconds: remainingCombatSecondsRef.current,
    });
    pushLog(defended.log);
    finishCombatLewdHitAfterDefend(defended, bond, berserk);
  };

  const onCombatLewdHitDefendComplete = (
    qte: HitDefendQteSpec,
    success: boolean,
    grade?: 'miss' | 'hit' | 'crit'
  ) => {
    const pair = combatLewdPair();
    setPendingHitDefendQte(null);
    if (!pair) return;
    const { session, aggressor: a, victim: v } = pair;
    const { bond, aggressorBerserk: berserk } = combatLewdBondAndBerserk(session);
    const defended = applyHitDefendQteResult({
      session,
      victim: v,
      aggressor: a,
      qte,
      success,
      grade: grade ?? (success ? 'hit' : 'miss'),
      bond,
      aggressorBerserk: berserk,
      remainingSeconds: remainingCombatSecondsRef.current,
    });
    pushLog(defended.log);
    applyCombatLewdFighters(session, defended.aggressor, defended.victim);
    finishCombatLewdHitAfterDefend(defended, bond, berserk);
  };

  const finishCombatLewdAttack = (
    attackId: VictimAttackId,
    meta: {
      source: 'qte' | 'npc-roll';
      success: boolean;
      grade?: Extract<RhythmGrade, 'hit' | 'crit'>;
      chance?: number;
      target?: VictimAttackTargetId;
    }
  ) => {
    const pair = combatLewdPair();
    setPendingAttackQte(null);
    if (!pair) return;
    const { session, aggressor: a, victim: v } = pair;
    if (session.beatPhase !== 'telegraph' || session.willToResist <= 0) return;
    const { bond, aggressorBerserk: berserk } = combatLewdBondAndBerserk(session);
    const result = resolveVictimAttack({
      session,
      victim: v,
      aggressor: a,
      attackId,
      target: meta.target,
      bond,
      aggressorBerserk: berserk,
      remainingSeconds: remainingCombatSecondsRef.current,
      outcome: {
        success: meta.success,
        grade: meta.success ? meta.grade : undefined,
      },
    });
    const header =
      meta.source === 'qte'
        ? `[combat-lewd:attack] QTE ↁE${
            meta.success ? (meta.grade === 'crit' ? 'CRIT' : 'HIT') : 'MISS'
          }`
        : `[combat-lewd:attack] p=${(meta.chance ?? 0).toFixed(2)} ↁE${
            meta.success ? 'ok' : 'fail'
          }`;
    pushLog([header, ...result.log]);
    combatLewdSessionRef.current = result.session;
    remainingCombatSecondsRef.current = result.remainingSeconds;
    setCombatLewdSession(result.session);
    setRemainingCombatSeconds(result.remainingSeconds);
    applyCombatLewdFighters(session, result.aggressor, result.victim);
  };

  const onCombatLewdAttack = (
    attackId: VictimAttackId,
    opts?: { target?: VictimAttackTargetId }
  ) => {
    const pair = combatLewdPair();
    if (!pair) return;
    const { session, aggressor: a, victim: v } = pair;
    if (session.beatPhase !== 'telegraph' || session.willToResist <= 0) return;
    if (
      pendingCombatLewdStruggle ||
      pendingHitDefendQte ||
      pendingResistQte ||
      pendingAttackQte
    )
      return;

    // NPC victim: prowess roll (no box QTE).
    if (lewdVictimControl === 'npc') {
      const { chance } = victimAttackSuccessChance(session, v, a, attackId);
      const success = Math.random() < chance;
      finishCombatLewdAttack(attackId, {
        source: 'npc-roll',
        success,
        chance,
        grade: success ? 'hit' : undefined,
        target: opts?.target,
      });
      return;
    }

    // Player victim: combat-scaled collapsing-square QTE.
    const window = buildCombatLewdAttackRhythmWindow(v, a, attackId, session);
    pushLog(
      `[combat-lewd:attack] Box QTE (${attackId}${
        opts?.target ? `ↁE{opts.target}` : ''
      })  Ewindow ${window.durationMs}ms · bands hit±${window.hitBand.toFixed(3)} / crit±${window.critBand.toFixed(3)} · prowess-scaled.`
    );
    setPendingAttackQte({ window, attackId, target: opts?.target });
  };

  const onFreeAggressorPenis = (next: {
    aggressor: FighterState;
    session: CombatLewdSession;
    log: string[];
  }) => {
    combatLewdSessionRef.current = next.session;
    setCombatLewdSession(next.session);
    setAggressor(next.aggressor);
    pushLog(next.log);
  };

  const onCombatLewdStruggle = () => {
    const pair = combatLewdPair();
    if (!pair || pendingCombatLewdStruggle) return;
    const { session, aggressor: a, victim: v } = pair;
    if (session.beatPhase !== 'telegraph' || session.willToResist <= 0) return;
    if (session.struggleLockoutSeconds > 0) return;
    const spec = buildCombatLewdStruggleSequence({ victim: v, aggressor: a });
    setPendingCombatLewdStruggle({ spec });
    pushLog(
      `[combat-lewd:struggle] ${v.unit.name} fights the hold  Earrow sequence (escape ${(session.escapeProgress01 * 100).toFixed(0)}%).`
    );
  };

  const onCombatLewdStruggleComplete = (hitCount: number, totalBeats: number) => {
    const pendingKind = pendingCombatLewdStruggle?.kind ?? 'struggle';
    if (pendingKind === 'twistAway') {
      onCombatLewdTwistAwayComplete(hitCount, totalBeats);
      return;
    }
    const pair = combatLewdPair();
    setPendingCombatLewdStruggle(null);
    if (!pair) return;
    const { session, aggressor: a, victim: v } = pair;
    const { bond, aggressorBerserk: berserk } = combatLewdBondAndBerserk(session);
    const result = applyStruggleQteResult({
      session,
      victim: v,
      aggressor: a,
      hitCount,
      totalBeats,
      remainingSeconds: remainingCombatSecondsRef.current,
      bond,
      aggressorBerserk: berserk,
    });
    combatLewdSessionRef.current = result.session;
    remainingCombatSecondsRef.current = result.remainingSeconds;
    setCombatLewdSession(result.session);
    setRemainingCombatSeconds(result.remainingSeconds);
    setVictim(result.victim);
    setAggressor(result.aggressor);
    pushLog(result.log);
  };

  const finishCombatLewdResist = (
    success: boolean,
    meta?: {
      grade?: Extract<RhythmGrade, 'hit' | 'crit'>;
      /** NPC roll chance — logged when present. */
      chance?: number;
      source: 'qte' | 'npc-roll';
      resistStrength?: 'strong' | 'weak';
    }
  ) => {
    const pair = combatLewdPair();
    setPendingResistQte(null);
    if (!pair) return;
    const { session, aggressor: a, victim: v } = pair;
    const pending = session.pendingIntent;
    if (
      session.beatPhase !== 'telegraph' ||
      !pending ||
      (pending.family !== 'touch' &&
        pending.family !== 'strip' &&
        pending.family !== 'penetrate' &&
        pending.family !== 'prep' &&
        pending.family !== 'finish' &&
        pending.family !== 'bringOver')
    )
      return;
    const priorPending = pending;
    const { bond, aggressorBerserk: berserk } = combatLewdBondAndBerserk(session);
    const resisted = resolveVictimResist({
      session,
      victim: v,
      bond,
      aggressorBerserk: berserk,
      remainingSeconds: remainingCombatSecondsRef.current,
      success,
      grade: success ? meta?.grade : undefined,
      fearSource: a.unit,
    });
    const header =
      meta?.source === 'qte'
        ? `[combat-lewd:resist] QTE → ${
            success ? (meta.grade === 'crit' ? 'CRIT' : 'HIT') : 'MISS'
          }`
        : `[combat-lewd:resist] p=${(meta?.chance ?? 0).toFixed(2)} → ${
            success ? 'ok' : 'fail'
          }`;
    const socialLog: string[] = [];
    // Successful contest of an unwanted advance → aggressor directed guilt.
    if (success) {
      const guilt = applyAggressorGuiltOnVictimResist({
        aggressor: a.unit,
        victim: resisted.victim.unit,
        graph: relationshipGraph,
        familyLabel: pending.family,
      });
      if (guilt.delta > 0) {
        setRelationshipGraph(guilt.graph);
        socialLog.push(...guilt.log);
      }
    }
    pushLog([header, ...resisted.log, ...socialLog]);
    applyCombatLewdFighters(session, a, resisted.victim);
    if (!resisted.continuePending) {
      combatLewdSessionRef.current = resisted.session;
      remainingCombatSecondsRef.current = resisted.remainingSeconds;
      setCombatLewdSession(resisted.session);
      setRemainingCombatSeconds(resisted.remainingSeconds);
      return;
    }
    const fearMult = trustedBerserkFearMult({
      aggressorBerserk: berserk,
      bond,
    });
    const result = resolveCombatLewdAccommodate({
      session: resisted.session,
      aggressor: a,
      victim: resisted.victim,
      remainingSeconds: resisted.remainingSeconds,
      fearMult,
      bond,
      aggressorBerserk: berserk,
      cruelDry: berserk ? 0.22 : undefined,
    });
    combatLewdSessionRef.current = result.session;
    remainingCombatSecondsRef.current = result.remainingSeconds;
    setCombatLewdSession(result.session);
    setRemainingCombatSeconds(result.remainingSeconds);
    applyResolveWithOrgasmBerserkBreak(result, priorPending);
  };

  const onCombatLewdResist = (resistStrength?: 'strong' | 'weak') => {
    const pair = combatLewdPair();
    if (!pair) return;
    const { session, aggressor: a, victim: v } = pair;
    const pending = session.pendingIntent;
    if (
      session.beatPhase !== 'telegraph' ||
      !pending ||
      (pending.family !== 'touch' &&
        pending.family !== 'strip' &&
        pending.family !== 'penetrate' &&
        pending.family !== 'prep' &&
        pending.family !== 'finish' &&
        pending.family !== 'bringOver')
    )
      return;
    if (
      pendingCombatLewdStruggle ||
      pendingHitDefendQte ||
      pendingResistQte ||
      pendingAttackQte
    )
      return;

    // NPC victim: prowess roll (no box QTE).
    if (lewdVictimControl === 'npc') {
      const roll = rollVictimResistSuccess(v, a, Math.random, resistStrength);
      finishCombatLewdResist(roll.success, {
        source: 'npc-roll',
        chance: roll.chance,
        grade: roll.success ? 'hit' : undefined,
        resistStrength,
      });
      return;
    }

    // Player victim: prowess-scaled collapsing-square QTE.
    const window = buildCombatLewdResistRhythmWindow(v, a);
    const strengthBit = resistStrength ? ` · ${resistStrength}` : '';
    pushLog(
      `[combat-lewd:resist] Box QTE — window ${window.durationMs}ms · bands hit±${window.hitBand.toFixed(3)} / crit±${window.critBand.toFixed(3)} · prowess-scaled${strengthBit}.`
    );
    setPendingResistQte({ window, resistStrength });
  };

  /** Touch/prep graded Respond-to: resist strengths → QTE; yields/invites → Assist path + stub impacts. */
  const onCombatLewdRespond = (responseId: TouchPrepRespondId) => {
    const pair = combatLewdPair();
    if (!pair) return;
    const { session, aggressor: a, victim: v } = pair;
    const pending = session.pendingIntent;
    if (
      session.beatPhase !== 'telegraph' ||
      !pending ||
      (pending.family !== 'touch' && pending.family !== 'prep')
    )
      return;
    const stub = applyTouchPrepRespondImpactStub({
      responseId,
      victimName: v.unit.name,
      aggressorName: a.unit.name,
    });
    pushLog(stub.log);
    if (responseId === 'strongResist') {
      onCombatLewdResist('strong');
      return;
    }
    if (responseId === 'weakResist') {
      onCombatLewdResist('weak');
      return;
    }
    // Yields / invitations — act proceeds (Assist path) with stubbed emotion/ST.
    onCombatLewdAccommodate();
  };

  const onCombatLewdDoNothing = (
    flavor?: 'exhausted' | 'afraid' | 'lostWill',
    meta?: { timedOut?: boolean }
  ) => {
    const pair = combatLewdPair();
    if (!pair) return;
    const { session, aggressor: a, victim: v } = pair;
    if (session.beatPhase !== 'telegraph' || !session.pendingIntent) return;
    const priorPending = session.pendingIntent;
    const { bond, aggressorBerserk: berserk } = combatLewdBondAndBerserk(session);
    const result = resolveVictimDoNothing({
      session,
      victim: v,
      aggressor: a,
      remainingSeconds: remainingCombatSecondsRef.current,
      flavor,
      timedOut: !!meta?.timedOut,
      bond,
      aggressorBerserk: berserk,
    });
    combatLewdSessionRef.current = result.session;
    remainingCombatSecondsRef.current = result.remainingSeconds;
    setCombatLewdSession(result.session);
    setRemainingCombatSeconds(result.remainingSeconds);
    if (meta?.timedOut) {
      pushLog(
        '[combat-lewd:timeout] Victim response window expired → Do nothing.'
      );
    } else {
      pushLog('[combat-lewd:do-nothing]');
    }
    applyResolveWithOrgasmBerserkBreak(result, priorPending);
  };

  const onCombatLewdNpcAggressorIdle = () => {
    const pair = combatLewdPair();
    if (!pair) return;
    const { session, aggressor: a, victim: v } = pair;
    if (
      session.phase !== 'active' ||
      session.beatPhase !== 'idle' ||
      session.pendingIntent ||
      lewdAggressorControl !== 'npc'
    ) {
      return;
    }
    if (remainingCombatSecondsRef.current <= 0.05) {
      endLabTurn('T=0');
      return;
    }
    const { aggressorBerserk: berserk } = combatLewdBondAndBerserk(session);
    // preferMode omitted ↁEpicker uses peak asDominant penetrate appetite.
    const pick = pickNpcAggressorCombatLewdActDetailed({
      session,
      aggressor: a,
      victim: v,
      aggressorBerserk: berserk,
      profile: berserk
        ? { hit: 0.55, prep: 0.75, cruelDry: 0.22, vaginal: 0.9 }
        : undefined,
    });
    pushLog(formatNpcAggressorPickExplain(pick));
    onCombatLewdTelegraph(pick.intent);
  };

  const onCombatLewdNpcVictimTimeout = () => {
    const pair = combatLewdPair();
    if (!pair) return;
    const { session, aggressor: a, victim: v } = pair;
    if (session.beatPhase !== 'telegraph' || !session.pendingIntent) return;
    if (lewdVictimControl !== 'npc') {
      onCombatLewdDoNothing(undefined, { timedOut: true });
      return;
    }
    const { bond, aggressorBerserk: berserk } = combatLewdBondAndBerserk(session);
    const pick = pickNpcVictimCombatLewdResponse({
      session,
      victim: v,
      aggressor: a,
      bond,
      aggressorBerserk: berserk,
    });
    pushLog(
      `[combat-lewd:npc] Victim AI → ${pick.kind}${
        pick.kind === 'defend'
          ? ` (${pick.defendId})`
          : pick.kind === 'attack'
            ? ` (${pick.attackId})`
            : pick.kind === 'influence'
              ? ` (${pick.chosen})`
              : pick.kind === 'struggle'
                ? ` (${pick.hitCount}/${pick.totalBeats})`
                : pick.kind === 'respond'
                  ? ` (${pick.responseId})`
                  : pick.kind === 'doNothing'
                    ? ` (${pick.flavor})`
                    : ''
      }`
    );
    if (pick.kind === 'defend')
      onCombatLewdDefend(pick.defendId, { coverZone: pick.coverZone });
    else if (pick.kind === 'attack')
      onCombatLewdAttack(pick.attackId, { target: pick.target });
    else if (pick.kind === 'struggle') {
      onCombatLewdStruggleComplete(pick.hitCount, pick.totalBeats);
    } else if (pick.kind === 'respond') onCombatLewdRespond(pick.responseId);
    else if (pick.kind === 'resist') onCombatLewdResist();
    else if (pick.kind === 'accommodate') onCombatLewdAccommodate();
    else if (pick.kind === 'influence') onCombatLewdInfluence(pick.chosen);
    else onCombatLewdDoNothing(pick.flavor, { timedOut: true });
  };

  const onCombatLewdInfluence = (chosen: ForcedPostureIntent) => {
    const pair = combatLewdPair();
    if (!pair) return;
    const { session } = pair;
    const roll = rollInfluenceSuccess(session.willToResist);
    const next = resolveVictimInfluence({
      session,
      chosen,
      success: roll.success,
    });
    combatLewdSessionRef.current = next;
    setCombatLewdSession(next);
    pushLog(
      `[combat-lewd:influence] p=${roll.chance.toFixed(2)} ↁE${roll.success ? 'steered' : 'failed'} (${chosen}).`
    );
  };

  const onCombatLewdCancelTelegraph = () => {
    const session = combatLewdSessionRef.current;
    if (!session) return;
    setPendingCombatLewdStruggle(null);
    setPendingHitDefendQte(null);
    setPendingResistQte(null);
    setPendingAttackQte(null);
    const abandoningMidAct =
      session.actContinuation ||
      session.retelegraphAtSeconds != null ||
      session.actOriginalDurationSeconds != null;
    const next = clearCombatLewdPending(session);
    combatLewdSessionRef.current = next;
    setCombatLewdSession(next);
    pushLog(
      abandoningMidAct
        ? '[combat-lewd] Mid-act abandoned  Eremaining duration discarded.'
        : '[combat-lewd] Telegraph cancelled.'
    );
  };

  const resetLab = () => {
    combatLewdSessionRef.current = null;
    setCombatLewdSession(null);
    setPendingCombatLewdStruggle(null);
    setPendingHitDefendQte(null);
    setPendingResistQte(null);
    setPendingAttackQte(null);
    setAggressorId(DEFAULT_AGGRESSOR);
    setVictimId(DEFAULT_VICTIM);
    reloadPair(DEFAULT_AGGRESSOR, DEFAULT_VICTIM);
    setSeedIntent(DEFAULT_INTENT);
    setAggressorBerserk(false);
    setLewdAggressorControl('player');
    setLewdVictimControl('npc');
    remainingCombatSecondsRef.current = LAB_T_DEFAULT;
    setRemainingCombatSeconds(LAB_T_DEFAULT);
    labTurnRef.current = 1;
    setLabTurn(1);
    turnClockArmedRef.current = true;
    clearLabCustomApproachStyles();
    setApproachCustomsRev((n) => n + 1);
    pushLog(
      `Reset  E${getDetailedCharacter(DEFAULT_AGGRESSOR)?.name ?? 'Sain'} ↁE${getDetailedCharacter(DEFAULT_VICTIM)?.name ?? 'Amberyl'} · turn 1 · T=${LAB_T_DEFAULT}s.`
    );
  };

  const sessionActive =
    !!combatLewdSession &&
    (combatLewdSession.phase === 'active' ||
      combatLewdSession.phase === 'paused');

  const bondPreview = useMemo(() => {
    if (!aggressor || !victim) return null;
    return bondFromEdge(
      getEdge(relationshipGraph, victim.unit.id, aggressor.unit.id)
    );
  }, [aggressor, victim, relationshipGraph]);

  return (
    <div style={pageStyle}>
      <div style={{ maxWidth: 1680, margin: '0 auto' }}>
        <header style={{ marginBottom: 18 }}>
          <div
            style={{
              display: 'flex',
              gap: 12,
              alignItems: 'baseline',
              flexWrap: 'wrap',
            }}
          >
            <Link to="/" style={{ color: '#f9a8d4', fontSize: 13 }}>
              ↁETitle
            </Link>
            <Link to="/battleground" style={{ color: '#c4b5fd', fontSize: 13 }}>
              Battleground
            </Link>
            <Link to="/lewd" style={{ color: '#c4b5fd', fontSize: 13 }}>
              Lewd Lab
            </Link>
            <h1 style={{ margin: 0, fontSize: '1.65rem', color: '#fbcfe8' }}>
              Combat Lewd Lab
            </h1>
          </div>
          <p
            style={{
              margin: '10px 0 0',
              fontSize: 13,
              opacity: 0.72,
              lineHeight: 1.5,
              maxWidth: 720,
            }}
          >
            Battle-setting sexual encounters without the map or Subdue QTEs. Pick a
            pair, choose a forced posture, seed a session, then drive{' '}
            <strong>CombatLewdStage</strong> (Hit / Strip / Prep / Touch / Penetrate)
            on the shared T clock. Lewd control toggles aggressor and victim between
            Player and NPC AI independently.
          </p>
        </header>

        <section
          style={{
            ...card,
            marginBottom: 14,
            display: 'grid',
            gap: 12,
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
            <span style={{ opacity: 0.7 }}>Aggressor</span>
            <select
              value={aggressorId}
              disabled={sessionActive}
              onChange={(e) => onPickAggressor(e.target.value)}
              style={selectStyle}
            >
              {cast.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.sex})
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
            <span style={{ opacity: 0.7 }}>Victim</span>
            <select
              value={victimId}
              disabled={sessionActive}
              onChange={(e) => onPickVictim(e.target.value)}
              style={selectStyle}
            >
              {cast.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.sex})
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
            <span style={{ opacity: 0.7 }}>Seed posture</span>
            <select
              value={seedIntent}
              disabled={sessionActive}
              onChange={(e) =>
                setSeedIntent(e.target.value as ForcedPostureIntent)
              }
              style={selectStyle}
            >
              {FORCED_POSTURE_INTENTS.map((info) => (
                <option key={info.id} value={info.id} title={info.blurb}>
                  {info.label}
                </option>
              ))}
            </select>
          </label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
            <span style={{ opacity: 0.7 }}>
              T clock ({remainingCombatSeconds}s) · Turn {labTurn}
            </span>
            <input
              type="range"
              min={LAB_T_MIN}
              max={LAB_T_MAX}
              step={1}
              value={remainingCombatSeconds}
              disabled={sessionActive && combatLewdSession?.phase === 'active'}
              onChange={(e) => {
                const n = Number(e.target.value);
                remainingCombatSecondsRef.current = n;
                setRemainingCombatSeconds(n);
              }}
            />
            <label
              style={{ display: 'flex', gap: 6, alignItems: 'center' }}
              title="Player-cast may only Hit player-cast while berserk. Clearing berserk applies max guilt toward the victim."
            >
              <input
                type="checkbox"
                checked={aggressorBerserk}
                onChange={(e) => {
                  const next = e.target.checked;
                  if (aggressorBerserk && !next && aggressor && victim) {
                    const aftermath = onPlayerCastBerserkBroken({
                      aggressor: aggressor.unit,
                      victim: victim.unit,
                      graph: relationshipGraph,
                      rememberedViolence:
                        !!combatLewdSessionRef.current
                          ?.playerCastBerserkHitRemembered,
                    });
                    setAggressor((prev) =>
                      prev
                        ? { ...prev, unit: aftermath.aggressor }
                        : prev
                    );
                    if (aftermath.graph) setRelationshipGraph(aftermath.graph);
                    pushLog(aftermath.log);
                  }
                  setAggressorBerserk(next);
                }}
              />
              Aggressor berserk
            </label>
            <label
              style={{ display: 'flex', gap: 6, alignItems: 'center' }}
              title="Blocks Ward off blow and Cover"
            >
              <input
                type="checkbox"
                checked={!!combatLewdSession?.handsRestrained}
                disabled={!combatLewdSession}
                onChange={(e) => {
                  const s = combatLewdSessionRef.current;
                  if (!s) return;
                  const next = {
                    ...s,
                    handsRestrained: e.target.checked,
                    updatedAt: Date.now(),
                  };
                  combatLewdSessionRef.current = next;
                  setCombatLewdSession(next);
                  pushLog(
                    e.target.checked
                      ? '[lab] Victim hands restrained  EWard / Cover locked.'
                      : '[lab] Victim hands free.'
                  );
                }}
              />
              Hands restrained
            </label>
            <label
              style={{ display: 'flex', gap: 6, alignItems: 'center' }}
              title="Victim response window and NPC aggressor think timer. Off = menus wait for a click."
            >
              <input
                type="checkbox"
                checked={actionCountdowns}
                onChange={(e) => {
                  setActionCountdowns(e.target.checked);
                  pushLog(
                    e.target.checked
                      ? '[lab] Action countdowns on.'
                      : '[lab] Action countdowns off  Eno auto Do nothing / NPC act.'
                  );
                }}
              />
              Action countdowns
            </label>
            {combatLewdSession?.intent === 'pinProne' ? (
              <label
                style={{ display: 'flex', gap: 6, alignItems: 'center' }}
                title={`Body presentation: hipRaise ≥ 0.40 unlocks rear IC; ≥ ${HIP_RAISE_VULVA_ORAL_MIN} unlocks prone vulva oral. Also lifts from fear×(1−will).`}
              >
                Hip raise
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={
                    combatLewdSession.bodyPresentation?.hipRaise01 ?? 0
                  }
                  disabled={
                    combatLewdSession.phase === 'broken' ||
                    combatLewdSession.phase === 'ending'
                  }
                  onChange={(e) => {
                    const s = combatLewdSessionRef.current;
                    if (!s) return;
                    const hipRaise01 = Number(e.target.value);
                    const next = setCombatLewdBodyPresentation(
                      s,
                      withHipRaise01(
                        s.bodyPresentation ?? createDefaultBodyPresentation(),
                        hipRaise01
                      )
                    );
                    combatLewdSessionRef.current = next;
                    setCombatLewdSession(next);
                    const label = bodyPresentationLabel(
                      next.intent,
                      next.bodyPresentation
                    );
                    pushLog(
                      `[lab] Body presentation · ${label ?? `hipRaise ${(hipRaise01 * 100).toFixed(0)}%`}.`
                    );
                  }}
                  style={{ width: 100 }}
                />
                <span style={{ opacity: 0.75, minWidth: 36 }}>
                  {(
                    (combatLewdSession.bodyPresentation?.hipRaise01 ?? 0) * 100
                  ).toFixed(0)}
                  %
                </span>
              </label>
            ) : null}
            {combatLewdSession?.intent === 'pinSupine' ? (
              <label
                style={{ display: 'flex', gap: 6, alignItems: 'center' }}
                title={`Body presentation: thighOpen ≥ ${THIGH_OPEN_MISSIONARY_MIN} unlocks missionary; cunni slightly lower. IC not gated — clamp boosts IC stim. Digital exempt. Clamped legs block full pants/panty strip.`}
              >
                Thigh open
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={
                    combatLewdSession.bodyPresentation?.thighOpen01 ?? 0
                  }
                  disabled={
                    combatLewdSession.phase === 'broken' ||
                    combatLewdSession.phase === 'ending'
                  }
                  onChange={(e) => {
                    const s = combatLewdSessionRef.current;
                    if (!s) return;
                    const thighOpen01 = Number(e.target.value);
                    const next = setCombatLewdBodyPresentation(
                      s,
                      withThighOpen01(
                        s.bodyPresentation ?? createDefaultBodyPresentation(),
                        thighOpen01
                      )
                    );
                    combatLewdSessionRef.current = next;
                    setCombatLewdSession(next);
                    const label = bodyPresentationLabel(
                      next.intent,
                      next.bodyPresentation
                    );
                    pushLog(
                      `[lab] Body presentation · ${label ?? `thighOpen ${(thighOpen01 * 100).toFixed(0)}%`}.`
                    );
                  }}
                  style={{ width: 100 }}
                />
                <span style={{ opacity: 0.75, minWidth: 36 }}>
                  {(
                    (combatLewdSession.bodyPresentation?.thighOpen01 ?? 0) *
                    100
                  ).toFixed(0)}
                  %
                </span>
              </label>
            ) : null}
            {combatLewdSession?.intent === 'handsKneesRear' ? (
              <label
                style={{ display: 'flex', gap: 6, alignItems: 'center' }}
                title={
                  stanceLocksHkChestDownOpen(combatLewdSession.aggressorStance)
                    ? `Semirecumbent force-oral locks out chest-down open (head must stay raised). Arch + thighs capped at ${BACK_ARCH_IC_MAX}.`
                    : `HK body presentation: hollow (0) = shoulders high; open = chest-down / arched down. IC + shallow while closed (arch ≤ ${BACK_ARCH_IC_MAX} and thighs ≤ ${BACK_ARCH_IC_MAX}); deep V/A + vulva oral when open (≥ ${BACK_ARCH_DEEP_PENETRATE_MIN} arch and thighs). Slider couples thighOpen both ways (HK only). Elbows while arms up; mule-kick while knees together.`
                }
              >
                Chest down
                <input
                  type="range"
                  min={0}
                  max={
                    stanceLocksHkChestDownOpen(
                      combatLewdSession.aggressorStance
                    )
                      ? BACK_ARCH_IC_MAX
                      : 1
                  }
                  step={0.05}
                  value={
                    combatLewdSession.bodyPresentation?.backArch01 ?? 0
                  }
                  disabled={
                    combatLewdSession.phase === 'broken' ||
                    combatLewdSession.phase === 'ending'
                  }
                  onChange={(e) => {
                    const s = combatLewdSessionRef.current;
                    if (!s) return;
                    const raw = Number(e.target.value);
                    const locked = stanceLocksHkChestDownOpen(
                      s.aggressorStance
                    );
                    const presentation = locked
                      ? clampHkPresentationClosed(
                          withHkOpen01(
                            s.bodyPresentation ??
                              createDefaultBodyPresentation(),
                            Math.min(raw, BACK_ARCH_IC_MAX)
                          )
                        )
                      : withHkOpen01(
                          s.bodyPresentation ?? createDefaultBodyPresentation(),
                          raw
                        );
                    const next = setCombatLewdBodyPresentation(
                      s,
                      presentation
                    );
                    combatLewdSessionRef.current = next;
                    setCombatLewdSession(next);
                    const label = bodyPresentationLabel(
                      next.intent,
                      next.bodyPresentation
                    );
                    pushLog(
                      `[lab] Body presentation · ${label ?? `chest-down ${(presentation.backArch01 * 100).toFixed(0)}%`}${locked ? ' (face-mount lock)' : ''}.`
                    );
                  }}
                  style={{ width: 100 }}
                />
                <span style={{ opacity: 0.75, minWidth: 72 }}>
                  {(
                    (combatLewdSession.bodyPresentation?.backArch01 ?? 0) *
                    100
                  ).toFixed(0)}
                  % / knees{' '}
                  {(
                    (combatLewdSession.bodyPresentation?.thighOpen01 ?? 0) *
                    100
                  ).toFixed(0)}
                  %
                </span>
              </label>
            ) : null}
          </div>
        </section>

        <section
          style={{
            ...card,
            marginBottom: 14,
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10,
            alignItems: 'center',
            fontSize: 12,
          }}
          title="Lab only  Ewho drives Force Posture / combat-lewd menus and AI. Map play uses victim play, both-NPC observe, and rare aggressor play."
        >
          <span style={{ opacity: 0.7 }}>Lewd control</span>
          <label style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
            Aggressor
            <select
              value={lewdAggressorControl}
              onChange={(e) =>
                setLewdAggressorControl(
                  e.target.value === 'npc' ? 'npc' : 'player'
                )
              }
              style={selectStyle}
            >
              <option value="player">Player</option>
              <option value="npc">NPC</option>
            </select>
          </label>
          <label style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
            Victim
            <select
              value={lewdVictimControl}
              onChange={(e) =>
                setLewdVictimControl(e.target.value === 'npc' ? 'npc' : 'player')
              }
              style={selectStyle}
            >
              <option value="player">Player</option>
              <option value="npc">NPC</option>
            </select>
          </label>
          <span style={{ opacity: 0.55, fontSize: 11 }}>
            {controlModeLabel(lewdAggressorControl, lewdVictimControl)}
          </span>
          {bondPreview ? (
            <span style={{ opacity: 0.55, fontSize: 11, marginLeft: 'auto' }}>
              Bond (V→A) trust {bondPreview.trust.toFixed(0)} · aff{' '}
              {bondPreview.affection.toFixed(0)} · desire{' '}
              {bondPreview.desire.toFixed(0)}
            </span>
          ) : null}
        </section>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            marginBottom: 14,
          }}
        >
          <button
            type="button"
            style={{
              ...btn,
              background: 'rgba(190, 24, 93, 0.55)',
              borderColor: 'rgba(244,114,182,0.55)',
            }}
            disabled={
              !aggressor ||
              !victim ||
              (!!combatLewdSession &&
                combatLewdSession.phase !== 'broken' &&
                combatLewdSession.phase !== 'ending')
            }
            onClick={seedSession}
          >
            Seed session
          </button>
          <button type="button" style={btn} onClick={swapPair} disabled={sessionActive}>
            Swap pair
          </button>
          <button type="button" style={btn} onClick={resetLab}>
            Reset lab
          </button>
          {combatLewdSession ? (
            <>
              <button
                type="button"
                style={btn}
                disabled={combatLewdSession.phase !== 'active'}
                onClick={onCombatLewdEndTurn}
                title="Pause, reset T to 30s, and advance the turn counter"
              >
                End turn
              </button>
              <button
                type="button"
                style={btn}
                disabled={combatLewdSession.phase !== 'paused'}
                onClick={onCombatLewdResume}
              >
                Resume
              </button>
              <button
                type="button"
                style={btn}
                disabled={
                  combatLewdSession.phase === 'broken' ||
                  combatLewdSession.phase === 'ending'
                }
                onClick={onCombatLewdBreak}
              >
                Break hold
              </button>
              <button
                type="button"
                style={{ ...btn, opacity: 0.85 }}
                onClick={onCombatLewdInspectLab}
              >
                Inspect in Lewd Lab
              </button>
              <button
                type="button"
                style={{ ...btn, opacity: 0.7 }}
                disabled={
                  combatLewdSession.phase !== 'active' ||
                  remainingCombatSeconds <= 0 ||
                  combatLewdSession.beatPhase === 'telegraph'
                }
                onClick={onCombatLewdAdvanceBeat}
                title="Debug stub beat"
              >
                Debug advance
              </button>
              <button
                type="button"
                style={{ ...btn, opacity: 0.75 }}
                disabled={combatLewdSession.phase !== 'active'}
                onClick={() => {
                  const sex = aggressor?.unit.sex === 'F' ? 'F' : 'M';
                  setCombatLewdSession((s) =>
                    s
                      ? {
                          ...s,
                          aggressorArousal: labNearTipArousal(
                            s.aggressorArousal,
                            sex
                          ),
                          updatedAt: Date.now(),
                        }
                      : s
                  );
                  pushLog(
                    `[lab] Aggressor near tip (A/E bumped${sex === 'M' ? ' · erect' : ''}).`
                  );
                }}
                title="Bump aggressor edge/arousal past finish floors"
              >
                Near-tip aggressor
              </button>
              <button
                type="button"
                style={{ ...btn, opacity: 0.75 }}
                disabled={combatLewdSession.phase !== 'active'}
                onClick={() => {
                  const sex = victim?.unit.sex === 'F' ? 'F' : 'M';
                  setCombatLewdSession((s) =>
                    s
                      ? {
                          ...s,
                          victimArousal: labNearTipArousal(
                            s.victimArousal,
                            sex
                          ),
                          updatedAt: Date.now(),
                        }
                      : s
                  );
                  pushLog(
                    `[lab] Victim near tip (A/E bumped${sex === 'M' ? ' · erect' : ''}).`
                  );
                }}
                title="Bump victim edge/arousal past bring-over floors"
              >
                Near-tip victim
              </button>
              {(combatLewdSession.phase === 'broken' ||
                combatLewdSession.phase === 'ending') && (
                <button type="button" style={btn} onClick={onCombatLewdClear}>
                  Clear session
                </button>
              )}
            </>
          ) : null}
        </div>

        {aggressor && victim ? (
          <section
            style={{
              ...card,
              marginBottom: 14,
              display: 'grid',
              gap: 10,
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              fontSize: 12,
            }}
          >
            <div>
              <div style={{ opacity: 0.7, fontWeight: 600, marginBottom: 4 }}>
                Aggressor · {aggressor.unit.name}
              </div>
              <div style={{ opacity: 0.9 }}>{formatFighterHealthLine(aggressor)}</div>
              <div style={{ opacity: 0.75, marginTop: 4, lineHeight: 1.45 }}>
                {formatFighterClothingLine(aggressor)}
              </div>
            </div>
            <div>
              <div style={{ opacity: 0.7, fontWeight: 600, marginBottom: 4 }}>
                Victim · {victim.unit.name}
              </div>
              <div style={{ opacity: 0.9 }}>{formatFighterHealthLine(victim)}</div>
              <div style={{ opacity: 0.75, marginTop: 4, lineHeight: 1.45 }}>
                {formatFighterClothingLine(victim)}
              </div>
            </div>
          </section>
        ) : null}

        <CombatLewdApproachStyleComposer
          onLog={pushLog}
          onCustomsChanged={() => setApproachCustomsRev((n) => n + 1)}
        />

        {combatLewdSession && aggressor && victim ? (
          <div style={{ marginBottom: 14 }}>
            <div
              style={{
                fontSize: 12,
                opacity: 0.75,
                marginBottom: 8,
              }}
            >
              {formatCombatLewdSessionSummary(combatLewdSession)} · Turn{' '}
              {labTurn} · T={remainingCombatSeconds.toFixed(1)}s
            </div>
            {(combatLewdSession.phase === 'active' ||
              combatLewdSession.phase === 'paused') && (
              <CombatLewdStage
                key={`stage-customs-${approachCustomsRev}`}
                session={combatLewdSession}
                aggressor={aggressor}
                victim={victim}
                remainingSeconds={remainingCombatSeconds}
                labTurn={labTurn}
                bond={combatLewdBondAndBerserk(combatLewdSession).bond}
                aggressorBerserk={aggressorBerserk}
                controlsLocked={
                  combatLewdSession.phase === 'paused' ||
                  !!pendingCombatLewdStruggle ||
                  !!pendingHitDefendQte ||
                  !!pendingResistQte ||
                  !!pendingAttackQte
                }
                onTelegraph={onCombatLewdTelegraph}
                onDefend={onCombatLewdDefend}
                onAttack={onCombatLewdAttack}
                onFreeAggressorPenis={onFreeAggressorPenis}

                onStruggle={onCombatLewdStruggle}
                onResist={onCombatLewdResist}
                onRespond={onCombatLewdRespond}
                onDoNothing={onCombatLewdDoNothing}
                onAccommodate={onCombatLewdAccommodate}
                onNoContest={onCombatLewdNoContest}
                onInfluence={onCombatLewdInfluence}
                onCancelTelegraph={onCombatLewdCancelTelegraph}
                victimIsNpc={lewdVictimControl === 'npc'}
                onNpcVictimTimeout={onCombatLewdNpcVictimTimeout}
                aggressorIsNpc={lewdAggressorControl === 'npc'}
                onNpcAggressorIdle={onCombatLewdNpcAggressorIdle}
                actionCountdowns={actionCountdowns}
              />
            )}
            {(combatLewdSession.phase === 'broken' ||
              combatLewdSession.phase === 'ending') && (
              <div style={{ ...card, opacity: 0.8, fontSize: 13 }}>
                Session {combatLewdSession.phase}
                {combatLewdSession.breakReason
                  ? `  E${combatLewdSession.breakReason}`
                  : ''}
                . Clear or Seed again.
              </div>
            )}
          </div>
        ) : (
          <div style={{ ...card, marginBottom: 14, opacity: 0.65, fontSize: 13 }}>
            No active session. Choose pair + posture, then Seed session.
            Prep spit/lick/oil needs orifice exposure (Strip first). Clothing
            shifts persist on the fighters after Break until Reset / Swap.
          </div>
        )}

        {pendingCombatLewdStruggle ? (
          <MagicDirectionalQteSequence
            spec={pendingCombatLewdStruggle.spec}
            accent="#f9a8d4"
            ariaLabel={
              pendingCombatLewdStruggle.kind === 'twistAway'
                ? 'Twist away from the blow'
                : 'Struggle free of assault'
            }
            onComplete={(result) => {
              onCombatLewdStruggleComplete(
                result.hitCount,
                result.beats.length
              );
            }}
            onCancel={() => {
              if (pendingCombatLewdStruggle.kind === 'twistAway') {
                pushLog(
                  '[combat-lewd:twist:cancel] Twist abandoned  Eblow continues.'
                );
                setPendingCombatLewdStruggle(null);
                const pair = combatLewdPair();
                if (pair) {
                  const { bond, aggressorBerserk: berserk } =
                    combatLewdBondAndBerserk(pair.session);
                  onCombatLewdTwistAwayComplete(0, COMBAT_TUNING.combatLewd.twistAwayBeats);
                  void bond;
                  void berserk;
                }
                return;
              }
              pushLog(
                '[combat-lewd:struggle:cancel] Struggle abandoned  Ehold remains.'
              );
              setPendingCombatLewdStruggle(null);
            }}
          />
        ) : null}

        {pendingHitDefendQte?.presentation === 'square' ? (
          <AttackRhythmQte
            rhythmWindow={pendingHitDefendQte.rhythmWindow}
            accent="#a5b4fc"
            ariaLabel="Cover the blow"
            hint="Space / click when squares overlap — cover as the blow lands"
            resultHoldMs={500}
            onResult={(grade) => {
              onCombatLewdHitDefendComplete(
                pendingHitDefendQte,
                grade !== 'miss',
                grade === 'miss' ? 'miss' : grade
              );
            }}
            onCancel={() => {
              pushLog('[combat-lewd:cover:cancel] Cover abandoned.');
              onCombatLewdHitDefendComplete(pendingHitDefendQte, false, 'miss');
            }}
          />
        ) : null}

        {pendingHitDefendQte?.presentation === 'directional' ? (
          <MagicDirectionalQte
            required={pendingHitDefendQte.required ?? 'up'}
            arrowMode="directional"
            accent="#c4b5fd"
            ariaLabel={
              pendingHitDefendQte.mitigationTier === 'ward'
                ? 'Ward off the blow'
                : 'Cover — match the direction'
            }
            hint={
              pendingHitDefendQte.mitigationTier === 'ward'
                ? 'Match the arrow — intercept early (harder; stronger soften)'
                : 'Match the arrow — cover the guessed line'
            }
            resultHoldMs={500}
            onResult={(result) => {
              onCombatLewdHitDefendComplete(
                pendingHitDefendQte,
                result.grade !== 'miss',
                result.grade
              );
            }}
            onCancel={() => {
              pushLog(
                pendingHitDefendQte.flinchOnMiss
                  ? '[combat-lewd:shield:cancel] Aborted — flinch.'
                  : '[combat-lewd:cover:cancel] Cover abandoned.'
              );
              onCombatLewdHitDefendComplete(pendingHitDefendQte, false, 'miss');
            }}
          />
        ) : null}

        {pendingResistQte ? (
          <AttackRhythmQte
            rhythmWindow={pendingResistQte.window}
            accent="#f9a8d4"
            ariaLabel="Resist the act"
            hint="Space / click when squares overlap — resist the act (CRIT resists harder)"
            resultHoldMs={550}
            onResult={(grade) => {
              const success = grade !== 'miss';
              finishCombatLewdResist(success, {
                source: 'qte',
                grade: success ? (grade as 'hit' | 'crit') : undefined,
                resistStrength: pendingResistQte.resistStrength,
              });
            }}
            onCancel={() => {
              pushLog(
                '[combat-lewd:resist:cancel] Resist abandoned — act continues.'
              );
              finishCombatLewdResist(false, {
                source: 'qte',
                resistStrength: pendingResistQte.resistStrength,
              });
            }}
          />
        ) : null}

        {pendingAttackQte ? (
          <AttackRhythmQte
            rhythmWindow={pendingAttackQte.window}
            accent="#fda4af"
            ariaLabel="Victim attack"
            hint="Space / click when squares overlap  Eland the strike (CRIT hits harder)"
            resultHoldMs={550}
            onResult={(grade) => {
              const success = grade !== 'miss';
              const attackId = pendingAttackQte.attackId;
              const target = pendingAttackQte.target;
              finishCombatLewdAttack(attackId, {
                source: 'qte',
                success,
                grade: success ? (grade as 'hit' | 'crit') : undefined,
                target,
              });
            }}
            onCancel={() => {
              setPendingAttackQte(null);
              pushLog(
                '[combat-lewd:attack:cancel] Attack abandoned  Estill answering the telegraph.'
              );
            }}
          />
        ) : null}

        <section style={{ ...card, marginTop: 8 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginBottom: 8,
              fontSize: 12,
              opacity: 0.7,
            }}
          >
            <span>Lab log</span>
            <button
              type="button"
              style={{ ...btn, padding: '2px 8px', fontSize: 11 }}
              onClick={() => setLog([])}
            >
              Clear log
            </button>
          </div>
          <div
            style={{
              maxHeight: 280,
              overflow: 'auto',
              fontFamily: 'ui-monospace, monospace',
              fontSize: 11,
              lineHeight: 1.45,
              opacity: 0.9,
            }}
          >
            {log.map((line, i) => (
              <div key={`${i}-${line.slice(0, 24)}`}>{line}</div>
            ))}
          </div>
        </section>

        <p style={{ marginTop: 16, fontSize: 11, opacity: 0.45 }}>
          Tuners: COMBAT_TUNING.combatLewd · encounter T default on map is{' '}
          {COMBAT_TUNING.encounter.remainingSecondsDefault}s; this lab allows{' '}
          {LAB_T_MIN}–{LAB_T_MAX}s for multi-act runs.
        </p>
      </div>
    </div>
  );
}

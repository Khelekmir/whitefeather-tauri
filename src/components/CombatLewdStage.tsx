/**
 * Mid-combat lewd stage: aggressor menus | posture placeholder | victim options
 * + narration. Right-click = Back / Cancel on the aggressor column.
 */
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import {
  COMBAT_LEWD_FINISH_SITES,
  COMBAT_LEWD_HIT_KINDS,
  COMBAT_LEWD_STRIP_SLOTS,
  STRIP_EXTENT_INFO,
  hitTargetsForFacing,
  penetrateModesForAggressorSex,
  presentationFacingForIntent,
  shiftTargetOptions,
  stripCostSeconds,
  touchActionsForTool,
  type CombatLewdFinishSiteId,
  type CombatLewdHitKind,
  type CombatLewdHitTargetId,
  type CombatLewdPendingIntent,
  type CombatLewdPenetrateModeId,
  type CombatLewdTouchTool,
  type StripExtent,
} from '../data/combat/combatLewdActions';
import {
  listCombatApproachStyles,
  type CombatApproachStyleStub,
} from '../data/combat/combatLewdApproaches';
import {
  THIGH_OPEN_CLAMP_STRIP_MAX,
  bodyPresentationLabel,
  intercruralTouchBlockReason,
  legsClampedForStrip,
  normalizeBodyPresentation,
  penetrateModeBlockedByPresentation,
  penetrateModePresentationBlockReason,
} from '../utils/combat/combatLewdBodyPresentation';
import { npcAggressorIdleThinkSeconds } from '../utils/combat/combatLewdAggressorAi';
import {
  aggressorCanOfferBringOver,
  buildBringOverIntent,
} from '../utils/combat/combatLewdBringOver';
import {
  aggressorCanOfferFinish,
  buildFinishIntent,
  finishSiteAllowed,
} from '../utils/combat/combatLewdFinish';
import {
  aggressorCanOfferSelfFinish,
  buildSelfFinishIntent,
} from '../utils/combat/combatLewdSelfFinish';
import {
  canCommitPenetrateMode,
  concurrentStripCostSeconds,
  concurrentUnderLayerForOuterMotion,
  isAggressorPenisFreed,
  isFighterGroinExposed,
  listAllowedStripExtents,
} from '../utils/combat/combatLewdClothingLayers';
import {
  BREAST_ACCESS_PARTS,
  formatCoverageParts,
  formatStackBlockingSummary,
  GENITAL_ACCESS_PARTS,
  listBodyPartCoverageStacks,
  listVictimGarmentCoverage,
} from '../utils/combat/combatLewdGarmentCoverage';
import {
  areCombatLewdOrificesExposed,
  listCombatLewdPrepOptions,
} from '../utils/combat/combatLewdLube';
import {
  listVictimAttackOptions,
  VICTIM_ATTACK_TARGET_LABELS,
  type VictimAttackId,
  type VictimAttackTargetId,
  type VictimDefendId,
} from '../data/combat/combatLewdVictimActions';
import {
  formatVictimHitTelegraph,
  listVictimHitDefendChoices,
  type VictimCoverZone,
} from '../utils/combat/combatLewdHitDefend';
import {
  aggressorPostureLabel,
  forcedPostureInfo,
  type ForcedPostureIntent,
} from '../utils/combat/forcePosture';
import {
  aggressorStanceDisplayLabel,
  listShiftStanceOptions,
  penetrateModesAllowedByStance,
  stanceAllows,
  type AggressorRelativeStanceId,
} from '../data/combat/combatLewdAggressorStances';
import { legacyMountFromStance } from '../data/combat/combatLewdAggressorStances';
import { intensityFlavorCaption } from '../data/lewd/intensityFlavorLexicon';
import { formatEquipmentSlotLabel, type ItemSlot } from '../types/items';
import type { BondSnapshot } from '../utils/lewd/intimacyBond';
import { COMBAT_TUNING } from '../utils/combat/combatTuning';
import { composeCombatLewdNarrative } from '../utils/combat/combatLewdNarrative';
import {
  isCombatLewdActContinuation,
  type CombatLewdSession,
} from '../utils/combat/combatLewdSession';
import {
  doNothingLabel,
  influenceChoicesForSession,
  listVictimOptionAvailability,
  pickDoNothingFlavor,
  victimTelegraphTimeoutSeconds,
} from '../utils/combat/combatLewdVictimResolve';
import { readVictimFear } from '../utils/combat/combatLewdWill';
import type { FighterState } from '../utils/combat/resolveBasicAttack';
import { playerCastMayStrikePlayerCast } from '../utils/combat/combatLewdBerserk';
import {
  listTouchPrepRespondOptions,
  type TouchPrepRespondId,
} from '../utils/combat/combatLewdRespond';
import { feltWetnessForUnit } from '../utils/lewd/cycleBodilyState';
import {
  erectionBand,
  erectionBandLabel,
} from '../utils/lewd/maleErection';
import { readEmotion } from '../utils/social/emotionState';

type MenuStack =
  | { tier: 'root' }
  | { tier: 'hitKind' }
  | { tier: 'hitTarget'; hitKind: CombatLewdHitKind }
  | { tier: 'stripItem' }
  | { tier: 'stripExtent'; itemId: string; slot: ItemSlot; itemLabel: string }
  | { tier: 'touchTool' }
  | {
      tier: 'touchAction';
      tool: CombatLewdTouchTool;
    }
  | { tier: 'approachStyle' }
  | { tier: 'penetrateMode' }
  | { tier: 'prep' }
  | { tier: 'shiftTarget' }
  | { tier: 'shiftStance' }
  | { tier: 'finishSite' };

type VictimMenu =
  | { tier: 'root' }
  | { tier: 'defend' }
  | { tier: 'attack' }
  | { tier: 'attackTarget'; attackId: VictimAttackId }
  | { tier: 'respond' }
  | { tier: 'influence' };

const btn: CSSProperties = {
  fontSize: 11,
  padding: '4px 8px',
  borderRadius: 6,
  border: '1px solid rgba(255,255,255,0.18)',
  background: 'rgba(0,0,0,0.35)',
  color: '#f5f5f5',
  cursor: 'pointer',
};

const btnDisabled: CSSProperties = {
  ...btn,
  opacity: 0.4,
  cursor: 'not-allowed',
};

function postureLabel(posture: string): string {
  switch (posture) {
    case 'handsKnees':
      return 'hands & knees';
    case 'sideLying':
      return 'side-lying';
    default:
      return posture;
  }
}

/** Compact arousal + wetness / erection for posture cards. */
function formatSexualPhysiologyLine(
  unit: FighterState['unit'],
  arousal: {
    arousal: number;
    edge: number;
    erection01?: number;
    climaxCount?: number;
    refractorySecondsRemaining?: number;
  }
): string {
  const a = `A ${arousal.arousal.toFixed(0)} · E ${arousal.edge.toFixed(0)}`;
  const climaxes =
    (arousal.climaxCount ?? 0) > 0
      ? ` · climaxes ${arousal.climaxCount}`
      : '';
  const ref =
    (arousal.refractorySecondsRemaining ?? 0) > 0.05
      ? ` · refractory ${arousal.refractorySecondsRemaining!.toFixed(1)}s`
      : '';
  if (unit.sex === 'M') {
    const e01 = arousal.erection01 ?? 0;
    const band = erectionBandLabel(erectionBand(e01));
    return `${a} · erection ${(e01 * 100).toFixed(0)}% (${band})${climaxes}${ref}`;
  }
  const wet = feltWetnessForUnit(unit, {
    encounterArousal: arousal.arousal,
  });
  if (!wet) return `${a}${climaxes}${ref}`;
  const ready = wet.oversaturated
    ? 'oversat'
    : `ready ${(wet.readiness01 * 100).toFixed(0)}%`;
  return `${a} · wet ${(wet.feltWetness * 100).toFixed(0)}% (${ready})${climaxes}${ref}`;
}

export interface CombatLewdStageProps {
  session: CombatLewdSession;
  aggressor: FighterState;
  victim: FighterState;
  remainingSeconds: number;
  /** Lab engagement turn (optional display). */
  labTurn?: number;
  bond: BondSnapshot;
  aggressorBerserk: boolean;
  /** Session is map-paused — menus locked except Resume (parent). */
  controlsLocked?: boolean;
  onTelegraph: (intent: CombatLewdPendingIntent) => void;
  onDefend: (
    defendId: VictimDefendId,
    opts?: { coverZone?: VictimCoverZone }
  ) => void;
  onAttack: (
    attackId: VictimAttackId,
    opts?: { target?: VictimAttackTargetId }
  ) => void;
  /** Persist Free penis garment + session flag on the aggressor. */
  onFreeAggressorPenis?: (next: {
    aggressor: FighterState;
    session: CombatLewdSession;
    log: string[];
  }) => void;

  onStruggle: () => void;
  onResist: () => void;
  /** Touch/prep graded Respond-to (strong/weak resist, yields, invitations). */
  onRespond?: (responseId: TouchPrepRespondId) => void;
  onDoNothing: (
    flavor?: 'exhausted' | 'afraid' | 'lostWill',
    meta?: { timedOut?: boolean }
  ) => void;
  /** Active yield (interest / fear / avoid punishment) — UI label Assist. */
  onAccommodate: () => void;
  /**
   * Stunned / unable to contest — pending act lands immediately (not Assist).
   */
  onNoContest?: (reason: 'stunned') => void;
  onInfluence: (chosen: ForcedPostureIntent) => void;
  onCancelTelegraph: () => void;
  onBuildingChange?: (building: boolean) => void;
  /**
   * When true, telegraph timeout asks the parent to run NPC victim AI
   * instead of Do nothing.
   */
  victimIsNpc?: boolean;
  onNpcVictimTimeout?: () => void;
  /**
   * When true and beat is idle, countdown then asks parent to auto-telegraph
   * via aggressor AI (Prep / Strip / Penetrate / …).
   */
  aggressorIsNpc?: boolean;
  onNpcAggressorIdle?: () => void;
  /**
   * Victim response window + NPC aggressor think timers.
   * Lab can turn these off so menus wait indefinitely for a click.
   * Default true.
   */
  actionCountdowns?: boolean;
}

export function CombatLewdStage({
  session,
  aggressor,
  victim,
  remainingSeconds,
  labTurn,
  bond,
  aggressorBerserk,
  controlsLocked,
  onTelegraph,
  onDefend,
  onAttack,
  onFreeAggressorPenis,
  onStruggle,
  onResist,
  onRespond,
  onDoNothing,
  onAccommodate,
  onNoContest,
  onInfluence,
  onCancelTelegraph,
  onBuildingChange,
  victimIsNpc,
  onNpcVictimTimeout,
  aggressorIsNpc,
  onNpcAggressorIdle,
  actionCountdowns = true,
}: CombatLewdStageProps) {
  const t = COMBAT_TUNING.combatLewd;
  const [stack, setStack] = useState<MenuStack>({ tier: 'root' });
  const [victimMenu, setVictimMenu] = useState<VictimMenu>({ tier: 'root' });
  const [intensity, setIntensity] = useState<number>(t.defaultIntensity);
  const [duration, setDuration] = useState<number>(t.defaultTouchDuration);
  const [touchActionId, setTouchActionId] = useState<string | null>(null);
  const [approachStyleId, setApproachStyleId] = useState<string | null>(null);
  const [penetrateMode, setPenetrateMode] =
    useState<CombatLewdPenetrateModeId | null>(null);

  const facing = presentationFacingForIntent(session.intent);
  const narrative = useMemo(
    () => composeCombatLewdNarrative(session.narrativeFacts),
    [session.narrativeFacts]
  );
  const victimSex = victim.unit.sex === 'F' ? 'F' : 'M';
  const aggressorSex = aggressor.unit.sex === 'F' ? 'F' : 'M';
  const telegraphed = session.beatPhase === 'telegraph' && !!session.pendingIntent;
  const midActCheck = isCombatLewdActContinuation(session) && telegraphed;
  const stunned = session.victimStunnedSeconds > 0;
  const aggressorIdle =
    !!aggressorIsNpc &&
    session.phase === 'active' &&
    session.beatPhase === 'idle' &&
    !session.pendingIntent;
  const aggressorStunned = session.aggressorStunnedSeconds > 0;
  const menusOff =
    !!controlsLocked ||
    session.phase !== 'active' ||
    telegraphed ||
    session.beatPhase === 'resolving' ||
    !!aggressorIsNpc ||
    aggressorStunned;

  const victimAttackMenu = useMemo(
    () =>
      listVictimAttackOptions({
        intent: session.intent,
        victimSex: victim.unit.sex,
        aggressorSex: aggressor.unit.sex,
        aggressorMount: legacyMountFromStance(
          session.aggressorStance,
          session.aggressorMount
        ),
        aggressorPenisExposed:
          !!session.aggressorGenitalExposed ||
          isFighterGroinExposed(aggressor),
        bodyPresentation: session.bodyPresentation,
        aggressorStance: session.aggressorStance,
      }),
    [
      session.intent,
      session.aggressorStance,
      session.aggressorMount,
      session.bodyPresentation,
      session.aggressorGenitalExposed,
      victim.unit.sex,
      aggressor,
    ]
  );

  const victimOptions = useMemo(
    () =>
      listVictimOptionAvailability({
        session,
        victim,
        aggressor,
        bond,
        aggressorBerserk,
      }),
    [session, victim, aggressor, bond, aggressorBerserk]
  );
  const avail = (id: string) =>
    victimOptions.find((o) => o.id === id)?.available ?? false;
  const opt = (id: string) => victimOptions.find((o) => o.id === id);
  const fear = readVictimFear(victim.unit);
  /** Player-cast may only Hit player-cast while berserk (matches NPC AI gate). */
  const hitAvailable = playerCastMayStrikePlayerCast({
    aggressor: aggressor.unit,
    victim: victim.unit,
    aggressorBerserk,
  });

  const touchPrepRespondOptions = useMemo(
    () =>
      listTouchPrepRespondOptions({
        willToResist: session.willToResist,
        fear,
        victimArousal: session.victimArousal.arousal,
        bond,
        aggressorAllegiance: aggressor.unit.allegiance,
      }),
    [
      session.willToResist,
      session.victimArousal.arousal,
      fear,
      bond,
      aggressor.unit.allegiance,
    ]
  );

  const [victimTimeoutLeft, setVictimTimeoutLeft] = useState<number | null>(
    null
  );
  const onDoNothingRef = useRef(onDoNothing);
  onDoNothingRef.current = onDoNothing;
  const onNoContestRef = useRef(onNoContest);
  onNoContestRef.current = onNoContest;
  const onNpcVictimTimeoutRef = useRef(onNpcVictimTimeout);
  onNpcVictimTimeoutRef.current = onNpcVictimTimeout;
  const onNpcAggressorIdleRef = useRef(onNpcAggressorIdle);
  onNpcAggressorIdleRef.current = onNpcAggressorIdle;
  const timeoutArmedRef = useRef(false);
  const noContestArmedRef = useRef(false);
  const aggressorThinkArmedRef = useRef(false);
  const [aggressorThinkLeft, setAggressorThinkLeft] = useState<number | null>(
    null
  );

  // Cast×cast Hit only while berserk — leave Hit submenu if rage clears.
  useEffect(() => {
    if (
      hitAvailable ||
      (stack.tier !== 'hitKind' && stack.tier !== 'hitTarget')
    ) {
      return;
    }
    setStack({ tier: 'root' });
  }, [hitAvailable, stack.tier]);

  // Stunned victim cannot answer — pending act is a no-contest (not Assist).
  useEffect(() => {
    const canAuto =
      telegraphed &&
      stunned &&
      session.phase === 'active' &&
      !controlsLocked &&
      !!session.pendingIntent &&
      !!onNoContestRef.current;
    if (!canAuto) {
      noContestArmedRef.current = false;
      return;
    }
    if (noContestArmedRef.current) return;
    noContestArmedRef.current = true;
    const id = window.setTimeout(() => {
      if (noContestArmedRef.current) {
        noContestArmedRef.current = false;
        onNoContestRef.current?.('stunned');
      }
    }, 0);
    return () => {
      window.clearTimeout(id);
      noContestArmedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- telegraph + stun keys
  }, [
    telegraphed,
    stunned,
    session.phase,
    session.beatIndex,
    session.pendingIntent?.label,
    session.actContinuation,
    controlsLocked,
  ]);

  useEffect(() => {
    const canTick =
      actionCountdowns &&
      telegraphed &&
      session.phase === 'active' &&
      !controlsLocked &&
      !stunned &&
      !!session.pendingIntent;
    if (!canTick) {
      setVictimTimeoutLeft(null);
      timeoutArmedRef.current = false;
      return;
    }
    const total = victimTelegraphTimeoutSeconds({ session, victim });
    let left = total;
    setVictimTimeoutLeft(left);
    timeoutArmedRef.current = true;
    const tickMs = 100;
    const id = window.setInterval(() => {
      left = Math.max(0, left - tickMs / 1000);
      setVictimTimeoutLeft(left);
      if (left <= 0.001 && timeoutArmedRef.current) {
        timeoutArmedRef.current = false;
        window.clearInterval(id);
        if (victimIsNpc && onNpcVictimTimeoutRef.current) {
          onNpcVictimTimeoutRef.current();
        } else {
          const flavor = pickDoNothingFlavor({ session, victim });
          onDoNothingRef.current(flavor, { timedOut: true });
        }
      }
    }, tickMs);
    return () => {
      window.clearInterval(id);
      timeoutArmedRef.current = false;
    };
    // Restart when a new telegraph / mid-act check opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional telegraph keys
  }, [
    actionCountdowns,
    telegraphed,
    session.phase,
    session.beatIndex,
    session.pendingIntent?.label,
    session.actContinuation,
    controlsLocked,
    stunned,
    victim.unit.id,
    victimIsNpc,
  ]);

  useEffect(() => {
    const canThink =
      actionCountdowns &&
      aggressorIdle &&
      !controlsLocked &&
      !aggressorStunned &&
      remainingSeconds > 0.05 &&
      !!onNpcAggressorIdleRef.current;
    if (!canThink) {
      setAggressorThinkLeft(null);
      aggressorThinkArmedRef.current = false;
      return;
    }
    const total = npcAggressorIdleThinkSeconds({
      aggressorBerserk,
    });
    let left = total;
    setAggressorThinkLeft(left);
    aggressorThinkArmedRef.current = true;
    const tickMs = 100;
    const id = window.setInterval(() => {
      left = Math.max(0, left - tickMs / 1000);
      setAggressorThinkLeft(left);
      if (left <= 0.001 && aggressorThinkArmedRef.current) {
        aggressorThinkArmedRef.current = false;
        window.clearInterval(id);
        onNpcAggressorIdleRef.current?.();
      }
    }, tickMs);
    return () => {
      window.clearInterval(id);
      aggressorThinkArmedRef.current = false;
    };
  }, [
    actionCountdowns,
    aggressorIdle,
    controlsLocked,
    aggressorStunned,
    remainingSeconds,
    aggressorBerserk,
    session.beatIndex,
    session.totalSecondsInAct,
    aggressor.unit.id,
  ]);

  const stripCandidates = useMemo(() => {
    const eq = victim.unit.equipment;
    const out: { itemId: string; slot: ItemSlot; label: string }[] = [];
    for (const slot of COMBAT_LEWD_STRIP_SLOTS) {
      const id = eq?.[slot];
      if (!id) continue;
      const item = victim.itemsById[id];
      if (!item) continue;
      out.push({
        itemId: id,
        slot,
        label: item.name ?? formatEquipmentSlotLabel(slot),
      });
    }
    return out;
  }, [victim]);

  const garmentCoverage = useMemo(
    () => listVictimGarmentCoverage(victim),
    [victim]
  );
  const accessStacks = useMemo(
    () =>
      listBodyPartCoverageStacks(victim, [
        ...GENITAL_ACCESS_PARTS,
        ...BREAST_ACCESS_PARTS,
      ]),
    [victim]
  );

  const goRoot = () => {
    setStack({ tier: 'root' });
    setTouchActionId(null);
    setApproachStyleId(null);
    setPenetrateMode(null);
    onBuildingChange?.(false);
  };

  const goBack = () => {
    if (telegraphed) {
      onCancelTelegraph();
      goRoot();
      return;
    }
    switch (stack.tier) {
      case 'root':
        break;
      case 'hitKind':
      case 'stripItem':
      case 'touchTool':
      case 'approachStyle':
      case 'penetrateMode':
      case 'prep':
      case 'shiftTarget':
      case 'shiftStance':
      case 'finishSite':
        goRoot();
        break;
      case 'hitTarget':
        setStack({ tier: 'hitKind' });
        break;
      case 'stripExtent':
        setStack({ tier: 'stripItem' });
        break;
      case 'touchAction':
        setTouchActionId(null);
        setStack({ tier: 'touchTool' });
        break;
      default:
        goRoot();
    }
  };

  const finishAvailable = aggressorCanOfferFinish({
    aggressorSex: aggressor.unit.sex === 'F' ? 'F' : 'M',
    arousal: session.aggressorArousal,
  });
  const bringOverAvailable = aggressorCanOfferBringOver({
    victimSex: victim.unit.sex === 'F' ? 'F' : 'M',
    victimArousal: session.victimArousal,
  });
  const selfFinishAvailable = aggressorCanOfferSelfFinish({
    aggressorSex: aggressor.unit.sex === 'F' ? 'F' : 'M',
    arousal: session.aggressorArousal,
  });

  const openFamily = (
    family:
      | 'hit'
      | 'strip'
      | 'touch'
      | 'approach'
      | 'penetrate'
      | 'prep'
      | 'shift'
      | 'shiftStance'
      | 'finish'
      | 'bringOver'
      | 'selfFinish'
      | 'freePenis'
  ) => {
    if (menusOff) return;
    if (family === 'hit' && !hitAvailable) return;
    if (family === 'shiftStance' && stanceShiftOptions.length === 0) return;
    if (family === 'approach' && !session.aggressorStance) return;
    onBuildingChange?.(true);
    if (family === 'hit') setStack({ tier: 'hitKind' });
    else if (family === 'strip') setStack({ tier: 'stripItem' });
    else if (family === 'touch') {
      setDuration(t.defaultTouchDuration);
      setIntensity(t.defaultIntensity);
      setStack({ tier: 'touchTool' });
    } else if (family === 'approach') {
      setDuration(t.defaultTouchDuration);
      setIntensity(t.defaultIntensity);
      setApproachStyleId(null);
      setStack({ tier: 'approachStyle' });
    } else if (family === 'prep') {
      setStack({ tier: 'prep' });
    } else if (family === 'shift') {
      setStack({ tier: 'shiftTarget' });
    } else if (family === 'shiftStance') {
      setStack({ tier: 'shiftStance' });
    } else if (family === 'finish') {
      setStack({ tier: 'finishSite' });
    } else if (family === 'bringOver') {
      onTelegraph(buildBringOverIntent());
      goRoot();
    } else if (family === 'selfFinish') {
      onTelegraph(buildSelfFinishIntent());
      goRoot();
    } else if (family === 'freePenis') {
      onTelegraph({
        family: 'freePenis',
        label: 'Free penis',
        costSeconds: t.freePenisCostSeconds,
      });
      goRoot();
    } else {
      setDuration(t.defaultPenetrateDuration);
      setIntensity(t.defaultIntensity);
      setPenetrateMode(null);
      setStack({ tier: 'penetrateMode' });
    }
  };

  const confirmFinish = (site: CombatLewdFinishSiteId) => {
    if (
      !finishSiteAllowed({
        site,
        aggressorSex: aggressor.unit.sex === 'F' ? 'F' : 'M',
        victim,
      })
    ) {
      return;
    }
    onTelegraph(buildFinishIntent(site));
    goRoot();
  };

  const prepOptions = useMemo(() => {
    const raw = listCombatLewdPrepOptions({ victim, aggressor });
    const allowOral = stanceAllows(session.aggressorStance, 'prepOral');
    if (allowOral) return raw;
    // Mounting / body-press etc.: block lick (mouth-on-orifice); spit/smear/oil may remain.
    return raw.filter((o) => o.prepKind !== 'lick');
  }, [victim, aggressor, session.aggressorStance]);

  const confirmShift = (toIntent: ForcedPostureIntent) => {
    const opt = shiftTargetOptions(session.intent).find(
      (o) => o.intent === toIntent
    );
    if (!opt) return;
    const intent: CombatLewdPendingIntent = {
      family: 'shift',
      fromIntent: session.intent,
      toIntent,
      toLabel: opt.label,
      degrees: opt.degrees,
      label: `Shift → ${opt.label}`,
      costSeconds: opt.costSeconds,
    };
    onTelegraph(intent);
    goRoot();
  };

  const stanceShiftOptions = useMemo(
    () =>
      listShiftStanceOptions({
        victimIntent: session.intent,
        aggressorSex: aggressor.unit.sex,
        victimSex: victim.unit.sex,
        current: session.aggressorStance,
      }),
    [
      session.intent,
      session.aggressorStance,
      aggressor.unit.sex,
      victim.unit.sex,
    ]
  );

  const confirmShiftStance = (toStance: AggressorRelativeStanceId) => {
    if (!session.aggressorStance) return;
    const opt = stanceShiftOptions.find((o) => o.stance === toStance);
    if (!opt) return;
    const intent: CombatLewdPendingIntent = {
      family: 'shiftStance',
      fromStance: session.aggressorStance,
      toStance,
      toLabel: opt.label,
      label: `Shift stance → ${opt.label}`,
      costSeconds: opt.costSeconds,
    };
    onTelegraph(intent);
    goRoot();
  };

  const confirmHit = (hitKind: CombatLewdHitKind, target: CombatLewdHitTargetId) => {
    if (!hitAvailable) return;
    const kind = COMBAT_LEWD_HIT_KINDS.find((k) => k.id === hitKind)!;
    const tgt = hitTargetsForFacing(facing).find((x) => x.id === target)!;
    const intent: CombatLewdPendingIntent = {
      family: 'hit',
      hitKind,
      target,
      targetLabel: tgt.label,
      label: `${kind.label} → ${tgt.label}`,
      costSeconds: kind.costSeconds,
      disorienting: tgt.disorienting,
      dealsWound: kind.dealsWound,
    };
    onTelegraph(intent);
    goRoot();
  };

  const confirmStrip = (
    itemId: string,
    slot: ItemSlot,
    itemLabel: string,
    extent: StripExtent,
    concurrent: boolean
  ) => {
    const extentInfo = STRIP_EXTENT_INFO[extent];
    const item = victim.itemsById[itemId];
    const also =
      concurrent && item
        ? concurrentUnderLayerForOuterMotion(victim, slot, item, extent, {
            bodyPresentation: session.bodyPresentation,
          })
        : null;
    const cost = also
      ? concurrentStripCostSeconds(slot, extent)
      : stripCostSeconds(slot, extent);
    const label = also
      ? `${extentInfo.label} ${itemLabel} + ${also.itemLabel}`
      : `${extentInfo.label} ${itemLabel}`;
    const intent: CombatLewdPendingIntent = {
      family: 'strip',
      itemId,
      slot,
      itemLabel,
      extent,
      extentLabel: extentInfo.label,
      label,
      costSeconds: cost,
      ...(also ? { also } : {}),
    };
    onTelegraph(intent);
    goRoot();
  };

  const confirmTouch = () => {
    if (!touchActionId || stack.tier !== 'touchAction') return;
    const action = touchActionsForTool(stack.tool, session.intent).find(
      (a) => a.id === touchActionId
    );
    if (!action) return;
    const dur = Math.min(
      remainingSeconds,
      Math.max(t.durationMinSeconds, duration)
    );
    const intent: CombatLewdPendingIntent = {
      family: 'touch',
      tool: stack.tool,
      actionId: action.id,
      label: action.label,
      intensity: Math.round(intensity),
      durationSeconds: dur,
      costSeconds: dur,
    };
    onTelegraph(intent);
    goRoot();
  };

  const confirmPenetrate = () => {
    if (!penetrateMode) return;
    const mode = penetrateModesForAggressorSex(aggressorSex).find(
      (m) => m.id === penetrateMode
    );
    if (!mode) return;
    const dur = Math.min(
      remainingSeconds,
      Math.max(t.durationMinSeconds, duration)
    );
    const intent: CombatLewdPendingIntent = {
      family: 'penetrate',
      mode: mode.id,
      label: mode.label,
      intensity: Math.round(intensity),
      durationSeconds: dur,
      costSeconds: dur,
    };
    onTelegraph(intent);
    goRoot();
  };

  const approachStyles = useMemo((): CombatApproachStyleStub[] => {
    if (!session.aggressorStance) return [];
    return listCombatApproachStyles({
      stanceId: session.aggressorStance,
      aggressorSex,
      victimSex,
      bodyPresentation: normalizeBodyPresentation(session.bodyPresentation),
    });
  }, [
    session.aggressorStance,
    session.bodyPresentation,
    aggressorSex,
    victimSex,
  ]);

  const confirmApproach = () => {
    if (!approachStyleId) return;
    const style = approachStyles.find((s) => s.id === approachStyleId);
    if (!style) return;
    const dur = Math.min(
      remainingSeconds,
      Math.max(t.durationMinSeconds, duration)
    );
    const intent: CombatLewdPendingIntent = {
      family: 'approach',
      styleId: style.id,
      label: style.label,
      intensity: Math.round(intensity),
      durationSeconds: dur,
      costSeconds: dur,
    };
    onTelegraph(intent);
    goRoot();
  };

  const onAggressorContextMenu = (e: ReactMouseEvent) => {
    e.preventDefault();
    goBack();
  };

  return (
    <div
      style={{
        marginTop: 10,
        borderRadius: 10,
        border: '1px solid rgba(244,114,182,0.4)',
        background: 'rgba(20,10,18,0.92)',
        padding: 10,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'minmax(150px, 0.85fr) minmax(180px, 1.1fr) minmax(200px, 1.35fr) minmax(150px, 0.85fr)',
          gap: 10,
          alignItems: 'stretch',
        }}
      >
        {/* Aggressor */}
        <div
          onContextMenu={onAggressorContextMenu}
          style={{
            borderRadius: 8,
            border: '1px solid rgba(248,113,113,0.35)',
            background: 'rgba(248,113,113,0.06)',
            padding: 8,
            fontSize: 11,
            minHeight: 200,
          }}
        >
          <div style={{ opacity: 0.7, marginBottom: 6 }}>
            Aggressor — {session.aggressorName}
            <span style={{ opacity: 0.55 }}> · RMB back</span>
          </div>
          {telegraphed ? (
            <div style={{ opacity: 0.8 }}>
              {midActCheck ? 'Mid-act — waiting on victim…' : 'Waiting on victim…'}
              <div style={{ marginTop: 6, fontWeight: 600 }}>
                {session.pendingIntent?.label}
              </div>
              {midActCheck &&
              session.pendingIntent &&
              (session.pendingIntent.family === 'touch' ||
                session.pendingIntent.family === 'penetrate' ||
                session.pendingIntent.family === 'approach') ? (
                <div style={{ marginTop: 4, opacity: 0.65, fontSize: 10 }}>
                  {session.pendingIntent.durationSeconds.toFixed(1)}s remains
                </div>
              ) : null}
              <button
                type="button"
                style={{ ...btn, marginTop: 8 }}
                onClick={() => {
                  onCancelTelegraph();
                  goRoot();
                }}
              >
                {midActCheck ? 'Abandon rest of act' : 'Cancel intent'}
              </button>
            </div>
          ) : menusOff ? (
            <div style={{ opacity: 0.55 }}>
              {session.phase === 'paused'
                ? 'Session paused — Resume to continue.'
                : aggressorStunned
                  ? `Aggressor stunned (${session.aggressorStunnedSeconds.toFixed(1)}s) — cannot act.`
                : aggressorIdle
                  ? actionCountdowns
                    ? 'NPC aggressor choosing next act…'
                    : 'NPC aggressor waiting — prompt when ready.'
                  : 'Menus locked.'}
              {aggressorIdle && aggressorThinkLeft != null ? (
                <div style={{ marginTop: 6, opacity: 0.75, fontSize: 10 }}>
                  Acts in {aggressorThinkLeft.toFixed(1)}s
                </div>
              ) : null}
              {aggressorIdle &&
              !actionCountdowns &&
              !!onNpcAggressorIdle ? (
                <button
                  type="button"
                  style={{ ...btn, marginTop: 8 }}
                  onClick={() => onNpcAggressorIdle()}
                  title="Same pick the think timer would fire"
                >
                  Prompt NPC act
                </button>
              ) : null}
              {session.phase === 'paused' &&
              session.retelegraphAtSeconds != null &&
              !session.actContinuation ? (
                <div style={{ marginTop: 6, opacity: 0.75, fontSize: 10 }}>
                  Partial first half —{' '}
                  {session.retelegraphAtSeconds.toFixed(1)}s to mid-act check
                </div>
              ) : null}
            </div>
          ) : (
            <>
              {stack.tier === 'root' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {(
                    [
                      ...(hitAvailable ? (['hit'] as const) : []),
                      'strip',
                      'touch',
                      ...(session.aggressorStance
                        ? (['approach'] as const)
                        : []),
                      'prep',
                      'penetrate',
                      'shift',
                      ...(stanceShiftOptions.length > 0
                        ? (['shiftStance'] as const)
                        : []),
                      ...(aggressor.unit.sex === 'M' &&
                      !isAggressorPenisFreed(
                        aggressor,
                        session.aggressorGenitalExposed
                      )
                        ? (['freePenis'] as const)
                        : []),
                      ...(finishAvailable ? (['finish'] as const) : []),
                      ...(selfFinishAvailable
                        ? (['selfFinish'] as const)
                        : []),
                      ...(bringOverAvailable
                        ? (['bringOver'] as const)
                        : []),
                    ] as const
                  ).map((f) => (
                    <button
                      key={f}
                      type="button"
                      style={btn}
                      onClick={() => openFamily(f)}
                      title={
                        f === 'shift'
                          ? 'Force victim into another pose (time scales with how far the shift is)'
                          : f === 'shiftStance'
                            ? 'Reposition yourself on the same victim pose (struggle gets strip-like escape boon)'
                          : f === 'approach'
                            ? 'Named multi-prong style for this stance (primary + hands/hips)'
                          : f === 'prep'
                            ? 'Spit, lick, smear, or anointing oil before penetrate'
                            : f === 'freePenis'
                              ? 'Partial self-undress — trousers / crotch cloth aside before penetrate'
                              : f === 'finish'
                              ? 'Near climax — choose finish site (appetite-weighted for NPC)'
                              : f === 'selfFinish'
                                ? 'Near tip — ride out your own climax (wetness pulse)'
                              : f === 'bringOver'
                                ? 'Victim near tip — force their climax (resist can deny)'
                                : undefined
                      }
                    >
                      {f === 'shift'
                        ? 'Shift position'
                        : f === 'shiftStance'
                          ? 'Shift stance'
                        : f === 'approach'
                          ? 'Approach…'
                        : f === 'prep'
                          ? 'Prep lube'
                          : f === 'freePenis'
                            ? 'Free penis'
                          : f === 'finish'
                            ? 'Finish…'
                            : f === 'selfFinish'
                              ? 'Finish herself'
                            : f === 'bringOver'
                              ? 'Bring over'
                              : f.charAt(0).toUpperCase() + f.slice(1)}
                    </button>
                  ))}
                  {aggressor.unit.sex === 'M' &&
                  (session.intent === 'kneelingOral' ||
                    session.intent === 'seatedOral') &&
                  onFreeAggressorPenis &&
                  isAggressorPenisFreed(
                    aggressor,
                    session.aggressorGenitalExposed
                  ) ? (
                    <button
                      type="button"
                      style={btn}
                      disabled
                      title="Penis already free for oral / bite"
                    >
                      Penis free
                    </button>
                  ) : null}
                </div>
              ) : null}

              {stack.tier === 'hitKind' && hitAvailable ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <button type="button" style={btn} onClick={goBack}>
                    ← Back
                  </button>
                  {COMBAT_LEWD_HIT_KINDS.map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      style={btn}
                      title={k.blurb}
                      onClick={() =>
                        setStack({ tier: 'hitTarget', hitKind: k.id })
                      }
                    >
                      {k.label}
                    </button>
                  ))}
                </div>
              ) : null}

              {stack.tier === 'hitTarget' && hitAvailable ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <button type="button" style={btn} onClick={goBack}>
                    ← Back
                  </button>
                  <div style={{ opacity: 0.65 }}>
                    {stack.hitKind} · facing {facing}
                  </div>
                  {hitTargetsForFacing(facing).map((tgt) => (
                    <button
                      key={tgt.id}
                      type="button"
                      style={btn}
                      onClick={() => confirmHit(stack.hitKind, tgt.id)}
                    >
                      {tgt.label}
                    </button>
                  ))}
                </div>
              ) : null}

              {stack.tier === 'stripItem' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <button type="button" style={btn} onClick={goBack}>
                    ← Back
                  </button>
                  {stripCandidates.length === 0 ? (
                    <div style={{ opacity: 0.55 }}>No stripable garments.</div>
                  ) : (
                    stripCandidates.map((c) => (
                      <button
                        key={c.itemId}
                        type="button"
                        style={btn}
                        onClick={() =>
                          setStack({
                            tier: 'stripExtent',
                            itemId: c.itemId,
                            slot: c.slot,
                            itemLabel: c.label,
                          })
                        }
                      >
                        {c.label}
                        <span style={{ opacity: 0.55 }}>
                          {' '}
                          ({formatEquipmentSlotLabel(c.slot)})
                        </span>
                      </button>
                    ))
                  )}
                </div>
              ) : null}

              {stack.tier === 'stripExtent' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <button type="button" style={btn} onClick={goBack}>
                    ← Back
                  </button>
                  <div style={{ opacity: 0.65 }}>{stack.itemLabel}</div>
                  {(() => {
                    const worn = victim.itemsById[stack.itemId];
                    const extents = worn
                      ? listAllowedStripExtents(victim, worn, stack.slot, {
                          bodyPresentation: session.bodyPresentation,
                        })
                      : [];
                    if (extents.length === 0) {
                      return (
                        <div style={{ opacity: 0.6, fontSize: 12 }}>
                          Blocked by outer layer — displace the garment above
                          first, or strip the outer layer (optionally with this
                          under layer concurrently).
                          {(stack.slot === 'leg' ||
                            stack.slot === 'underwear') &&
                          legsClampedForStrip(session.bodyPresentation)
                            ? ` Thighs shut — full strip of pants/panties blocked until open ≥ ${(THIGH_OPEN_CLAMP_STRIP_MAX * 100).toFixed(0)}% (aside / pull down still ok).`
                            : ''}
                        </div>
                      );
                    }
                    return extents.map((ex) => {
                      const also = worn
                        ? concurrentUnderLayerForOuterMotion(
                            victim,
                            stack.slot,
                            worn,
                            ex,
                            { bodyPresentation: session.bodyPresentation }
                          )
                        : null;
                      return (
                        <div
                          key={ex}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                          }}
                        >
                          <button
                            type="button"
                            style={btn}
                            title={STRIP_EXTENT_INFO[ex].blurb}
                            onClick={() =>
                              confirmStrip(
                                stack.itemId,
                                stack.slot,
                                stack.itemLabel,
                                ex,
                                false
                              )
                            }
                          >
                            {STRIP_EXTENT_INFO[ex].label} (
                            {stripCostSeconds(stack.slot, ex).toFixed(1)}s)
                          </button>
                          {also ? (
                            <button
                              type="button"
                              style={{
                                ...btn,
                                borderColor: 'rgba(244,114,182,0.55)',
                              }}
                              title={`Also ${also.extentLabel.toLowerCase()} ${also.itemLabel} — outer time ×1.5`}
                              onClick={() =>
                                confirmStrip(
                                  stack.itemId,
                                  stack.slot,
                                  stack.itemLabel,
                                  ex,
                                  true
                                )
                              }
                            >
                              {STRIP_EXTENT_INFO[ex].label} + {also.itemLabel} (
                              {concurrentStripCostSeconds(
                                stack.slot,
                                ex
                              ).toFixed(1)}
                              s)
                            </button>
                          ) : null}
                        </div>
                      );
                    });
                  })()}
                </div>
              ) : null}

              {stack.tier === 'touchTool' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <button type="button" style={btn} onClick={goBack}>
                    ← Back
                  </button>
                  {(['hands', 'mouth', 'foot', 'penis', 'vulva'] as CombatLewdTouchTool[]).map(
                    (tool) => (
                      <button
                        key={tool}
                        type="button"
                        style={btn}
                        onClick={() => {
                          setTouchActionId(null);
                          setStack({ tier: 'touchAction', tool });
                        }}
                      >
                        {tool}
                      </button>
                    )
                  )}
                </div>
              ) : null}

              {stack.tier === 'touchAction' ? (
                <div style={{ display: 'flex', gap: 8 }}>
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                      flex: 1,
                    }}
                  >
                    <button type="button" style={btn} onClick={goBack}>
                      ← Back
                    </button>
                    {touchActionsForTool(stack.tool, session.intent).map((a) => {
                      const icBlock =
                        a.id === 'intercrural'
                          ? intercruralTouchBlockReason(
                              session.intent,
                              session.bodyPresentation
                            )
                          : null;
                      const ok = !icBlock;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          style={{
                            ...(ok ? btn : btnDisabled),
                            borderColor:
                              touchActionId === a.id
                                ? 'rgba(244,114,182,0.8)'
                                : 'rgba(255,255,255,0.18)',
                            opacity: ok ? 1 : 0.45,
                          }}
                          title={
                            ok ? a.blurb : `${a.blurb} — ${icBlock}.`
                          }
                          disabled={!ok}
                          onClick={() => setTouchActionId(a.id)}
                        >
                          {a.label}
                          {ok ? '' : ' (pose)'}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      style={
                        touchActionId &&
                        !(
                          touchActionId === 'intercrural' &&
                          intercruralTouchBlockReason(
                            session.intent,
                            session.bodyPresentation
                          )
                        )
                          ? btn
                          : btnDisabled
                      }
                      disabled={
                        !touchActionId ||
                        (touchActionId === 'intercrural' &&
                          !!intercruralTouchBlockReason(
                            session.intent,
                            session.bodyPresentation
                          ))
                      }
                      onClick={confirmTouch}
                    >
                      Confirm touch
                    </button>
                  </div>
                  <IntensityDurationSliders
                    intensity={intensity}
                    duration={duration}
                    maxDuration={Math.min(t.durationMaxSeconds, remainingSeconds)}
                    onIntensity={setIntensity}
                    onDuration={setDuration}
                  />
                </div>
              ) : null}

              {stack.tier === 'approachStyle' ? (
                <div style={{ display: 'flex', gap: 8 }}>
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                      flex: 1,
                    }}
                  >
                    <button type="button" style={btn} onClick={goBack}>
                      ← Back
                    </button>
                    <div style={{ opacity: 0.65, fontSize: 10 }}>
                      Named style for this stance
                      {bodyPresentationLabel(
                        session.intent,
                        session.bodyPresentation
                      )
                        ? ` · ${bodyPresentationLabel(
                            session.intent,
                            session.bodyPresentation
                          )}`
                        : ''}
                    </div>
                    {approachStyles.length === 0 ? (
                      <div style={{ opacity: 0.55 }}>
                        No approach styles for this stance / presentation.
                      </div>
                    ) : (
                      approachStyles.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          style={{
                            ...btn,
                            borderColor:
                              approachStyleId === s.id
                                ? 'rgba(244,114,182,0.8)'
                                : 'rgba(255,255,255,0.18)',
                          }}
                          title={`${s.blurb}${
                            s.tags.length ? ` · ${s.tags.join(', ')}` : ''
                          }`}
                          onClick={() => setApproachStyleId(s.id)}
                        >
                          {s.label}
                          {s.npcUsable === false ? (
                            <span style={{ opacity: 0.55 }}> · lab</span>
                          ) : null}
                          {s.tags.includes('cruel') ? (
                            <span style={{ opacity: 0.55 }}> · cruel</span>
                          ) : null}
                        </button>
                      ))
                    )}
                    <button
                      type="button"
                      style={approachStyleId ? btn : btnDisabled}
                      disabled={!approachStyleId}
                      onClick={confirmApproach}
                    >
                      Confirm approach
                    </button>
                  </div>
                  <IntensityDurationSliders
                    intensity={intensity}
                    duration={duration}
                    maxDuration={Math.min(t.durationMaxSeconds, remainingSeconds)}
                    onIntensity={setIntensity}
                    onDuration={setDuration}
                  />
                </div>
              ) : null}

              {stack.tier === 'finishSite' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 11, opacity: 0.8 }}>Finish site</div>
                  {COMBAT_LEWD_FINISH_SITES.map((s) => {
                    const ok = finishSiteAllowed({
                      site: s.id,
                      aggressorSex: aggressor.unit.sex === 'F' ? 'F' : 'M',
                      victim,
                    });
                    return (
                      <button
                        key={s.id}
                        type="button"
                        style={ok ? btn : btnDisabled}
                        disabled={!ok}
                        onClick={() => confirmFinish(s.id)}
                        title={
                          ok
                            ? s.orificeDestined
                              ? 'Orifice finish — victim may resist → spill'
                              : 'External finish'
                            : 'Blocked (access / anatomy)'
                        }
                      >
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {stack.tier === 'penetrateMode' ? (
                <div style={{ display: 'flex', gap: 8 }}>
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                      flex: 1,
                    }}
                  >
                    <button type="button" style={btn} onClick={goBack}>
                      ← Back
                    </button>
                    {penetrateModesForAggressorSex(aggressorSex)
                      .filter((m) =>
                        penetrateModesAllowedByStance(
                          session.aggressorStance,
                          m.id
                        )
                      )
                      .map((m) => {
                      const clothOk = canCommitPenetrateMode(victim, m.id);
                      const presentationBlock =
                        penetrateModePresentationBlockReason(
                          session.aggressorStance,
                          m.id,
                          session.bodyPresentation
                        );
                      const ok = clothOk && !presentationBlock;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          style={{
                            ...(ok ? btn : btnDisabled),
                            borderColor:
                              penetrateMode === m.id
                                ? 'rgba(244,114,182,0.8)'
                                : 'rgba(255,255,255,0.18)',
                            opacity: ok ? 1 : 0.45,
                          }}
                          title={
                            ok
                              ? m.blurb
                              : presentationBlock
                                ? `${m.blurb} — ${presentationBlock}.`
                                : `${m.blurb} — blocked by clothing stack (strip / shift first).`
                          }
                          disabled={!ok}
                          onClick={() => setPenetrateMode(m.id)}
                        >
                          {m.label}
                          {ok
                            ? ''
                            : presentationBlock
                              ? ' (pose)'
                              : ' (covered)'}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      style={
                        penetrateMode &&
                        canCommitPenetrateMode(victim, penetrateMode) &&
                        !penetrateModeBlockedByPresentation(
                          session.aggressorStance,
                          penetrateMode,
                          session.bodyPresentation
                        )
                          ? btn
                          : btnDisabled
                      }
                      disabled={
                        !penetrateMode ||
                        !canCommitPenetrateMode(victim, penetrateMode) ||
                        penetrateModeBlockedByPresentation(
                          session.aggressorStance,
                          penetrateMode,
                          session.bodyPresentation
                        )
                      }
                      onClick={confirmPenetrate}
                    >
                      Confirm penetrate
                    </button>
                  </div>
                  <IntensityDurationSliders
                    intensity={intensity}
                    duration={duration}
                    maxDuration={Math.min(t.durationMaxSeconds, remainingSeconds)}
                    onIntensity={setIntensity}
                    onDuration={setDuration}
                  />
                </div>
              ) : null}

              {stack.tier === 'prep' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <button type="button" style={btn} onClick={goBack}>
                    ← Back
                  </button>
                  <div style={{ opacity: 0.65 }}>
                    Wet the orifice before penetrate (spit / lick / oil / smear)
                  </div>
                  {prepOptions.length === 0 ? (
                    <div style={{ opacity: 0.55 }}>
                      {areCombatLewdOrificesExposed(victim)
                        ? 'No prep options (need oil / vaginal wetness for smear).'
                        : 'Orifices covered — Strip or shift clothing first.'}
                    </div>
                  ) : (
                    prepOptions.map((opt) => (
                      <button
                        key={`${opt.prepKind}-${opt.orifice}`}
                        type="button"
                        style={btn}
                        onClick={() => {
                          onTelegraph(opt);
                          goRoot();
                        }}
                      >
                        {opt.label}
                        <span style={{ opacity: 0.55 }}>
                          {' '}
                          · {opt.costSeconds.toFixed(1)}s
                        </span>
                      </button>
                    ))
                  )}
                </div>
              ) : null}

              {stack.tier === 'shiftTarget' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <button type="button" style={btn} onClick={goBack}>
                    ← Back
                  </button>
                  <div style={{ opacity: 0.65 }}>
                    From current forced pose — farther shifts cost more time
                  </div>
                  {shiftTargetOptions(session.intent)
                    .slice()
                    .sort((a, b) => a.degrees - b.degrees)
                    .map((opt) => (
                      <button
                        key={opt.intent}
                        type="button"
                        style={btn}
                        title={`${opt.degrees}° removed`}
                        onClick={() => confirmShift(opt.intent)}
                      >
                        {opt.label}
                        <span style={{ opacity: 0.6 }}>
                          {' '}
                          · {opt.degrees}° · {opt.costSeconds.toFixed(1)}s
                        </span>
                      </button>
                    ))}
                </div>
              ) : null}

              {stack.tier === 'shiftStance' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <button type="button" style={btn} onClick={goBack}>
                    ← Back
                  </button>
                  <div style={{ opacity: 0.65 }}>
                    Reposition yourself — victim struggle gets escape distract
                  </div>
                  {stanceShiftOptions.map((opt) => (
                    <button
                      key={opt.stance}
                      type="button"
                      style={btn}
                      onClick={() => confirmShiftStance(opt.stance)}
                    >
                      {opt.label}
                      <span style={{ opacity: 0.6 }}>
                        {' '}
                        · {opt.costSeconds.toFixed(1)}s
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </div>

        {/* Posture cards — aggressor + victim */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            minHeight: 200,
          }}
        >
          <div
            style={{
              borderRadius: 8,
              border: '1px solid rgba(248,113,113,0.4)',
              background:
                'linear-gradient(160deg, rgba(80,30,40,0.55), rgba(20,10,18,0.9))',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              padding: 10,
              textAlign: 'center',
              flex: 1,
            }}
          >
            <div style={{ fontSize: 12, opacity: 0.7 }}>Aggressor posture</div>
            <div style={{ fontSize: 18, fontWeight: 650 }}>
              {session.aggressorName}
            </div>
            <div style={{ fontSize: 13 }}>
              {aggressorStanceDisplayLabel({
                stance: session.aggressorStance,
                fallbackLabel: aggressorPostureLabel(
                  session.intent,
                  session.aggressorMount
                ),
              })}
            </div>
            <div style={{ fontSize: 12, opacity: 0.8 }}>
              {aggressorSex}
              {aggressorBerserk ? ' · berserk' : ''}
              {aggressorStunned
                ? ` · stunned ${session.aggressorStunnedSeconds.toFixed(1)}s`
                : ''}
            </div>
            <div style={{ fontSize: 11, opacity: 0.75 }}>
              anger {readEmotion(aggressor.unit, 'anger').toFixed(0)}
            </div>
            <div
              style={{
                fontSize: 11,
                opacity: 0.7,
                maxWidth: 260,
                lineHeight: 1.35,
              }}
            >
              {formatSexualPhysiologyLine(
                aggressor.unit,
                session.aggressorArousal
              )}
            </div>
          </div>

          <div
            style={{
              borderRadius: 8,
              border: '1px solid rgba(244,114,182,0.35)',
              background:
                'linear-gradient(160deg, rgba(80,30,60,0.5), rgba(20,10,30,0.9))',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              padding: 10,
              textAlign: 'center',
              flex: 1,
            }}
          >
            <div style={{ fontSize: 12, opacity: 0.7 }}>Victim posture</div>
            <div style={{ fontSize: 18, fontWeight: 650 }}>
              {session.victimName}
            </div>
            <div style={{ fontSize: 13 }}>
              {forcedPostureInfo(session.intent).label}
            </div>
            <div style={{ fontSize: 12, opacity: 0.8 }}>
              {postureLabel(session.posture)} · facing {facing} · {victimSex}
            </div>
            {bodyPresentationLabel(
              session.intent,
              session.bodyPresentation
            ) ? (
              <div style={{ fontSize: 11, opacity: 0.7 }}>
                {bodyPresentationLabel(
                  session.intent,
                  session.bodyPresentation
                )}
              </div>
            ) : null}
            <div style={{ fontSize: 11, opacity: 0.65 }}>
              will {(session.willToResist * 100).toFixed(0)}% · fear{' '}
              {fear.toFixed(0)} · escape{' '}
              {(session.escapeProgress01 * 100).toFixed(0)}%
              {stunned
                ? ` · stunned ${session.victimStunnedSeconds.toFixed(1)}s`
                : ''}
              {session.struggleLockoutSeconds > 0
                ? ` · struggle lock ${session.struggleLockoutSeconds.toFixed(1)}s`
                : ''}
            </div>
            <div
              style={{
                fontSize: 11,
                opacity: 0.7,
                maxWidth: 260,
                lineHeight: 1.35,
              }}
            >
              {formatSexualPhysiologyLine(
                victim.unit,
                session.victimArousal
              )}
            </div>
          </div>
        </div>

        {/* Worn coverage — what shift / strip uncovers */}
        <div
          style={{
            borderRadius: 8,
            border: '1px solid rgba(167,139,250,0.4)',
            background: 'rgba(167,139,250,0.07)',
            padding: 8,
            fontSize: 10,
            minHeight: 200,
            overflow: 'auto',
            maxHeight: 420,
          }}
        >
          <div style={{ opacity: 0.75, marginBottom: 6, fontWeight: 600 }}>
            Worn coverage
          </div>
          <div style={{ opacity: 0.8, marginBottom: 8, color: '#ddd6fe' }}>
            <div style={{ opacity: 0.65, marginBottom: 2 }}>
              Skin access (stack)
            </div>
            {formatStackBlockingSummary(accessStacks)}
          </div>
          {garmentCoverage.length === 0 ? (
            <div style={{ opacity: 0.55 }}>No stripable garments equipped.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {garmentCoverage.map((row) => (
                <div
                  key={row.itemId}
                  style={{
                    borderTop: '1px solid rgba(255,255,255,0.08)',
                    paddingTop: 6,
                  }}
                >
                  <div style={{ fontWeight: 600, fontSize: 11 }}>
                    {row.name}{' '}
                    <span style={{ opacity: 0.55, fontWeight: 400 }}>
                      ({row.slotLabel})
                    </span>
                  </div>
                  {row.macros.length > 0 ? (
                    <div style={{ opacity: 0.75, color: '#c4b5fd', marginTop: 2 }}>
                      {row.macros.join(' · ')}
                    </div>
                  ) : (
                    <div style={{ opacity: 0.45, marginTop: 2 }}>seated</div>
                  )}
                  <div style={{ opacity: 0.7, marginTop: 3 }}>
                    <span style={{ opacity: 0.55 }}>on layer </span>
                    {formatCoverageParts(row.covered, 'covered')}
                  </div>
                  <div style={{ opacity: 0.7, marginTop: 2 }}>
                    <span style={{ opacity: 0.55 }}>cleared here </span>
                    <span
                      style={{
                        color:
                          row.cleared.length > 0 ? '#c4b5fd' : 'inherit',
                      }}
                    >
                      {formatCoverageParts(row.cleared, 'cleared')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Victim */}
        <div
          style={{
            borderRadius: 8,
            border: '1px solid rgba(125,211,252,0.35)',
            background: 'rgba(125,211,252,0.06)',
            padding: 8,
            fontSize: 11,
            minHeight: 200,
          }}
        >
          <div style={{ opacity: 0.7, marginBottom: 6 }}>
            Victim — {session.victimName}
          </div>
          {telegraphed ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ opacity: 0.75 }}>
                {midActCheck ? 'Mid-act check: ' : 'Impending: '}
                {session.pendingIntent?.family === 'hit'
                  ? formatVictimHitTelegraph({
                      intent: session.pendingIntent,
                      aggressorName: session.aggressorName,
                      aggressorSex: aggressor.unit.sex,
                      postureIntent: session.intent,
                      revealedArea: session.hitAreaRevealed,
                    })
                  : session.pendingIntent?.label}
              </div>
              {session.lookBackFlinch ? (
                <div style={{ opacity: 0.75, color: '#fca5a5', fontSize: 10 }}>
                  Flinched on the shield — the hit will sting more.
                </div>
              ) : null}
              {stunned ? (
                <div style={{ opacity: 0.8, color: '#fca5a5', fontSize: 10 }}>
                  Stunned — no contest; act proceeds…
                </div>
              ) : null}
              {victimTimeoutLeft != null && !stunned ? (
                <div
                  style={{
                    fontSize: 10,
                    opacity: 0.7,
                    color:
                      victimTimeoutLeft <= 1.2 ? '#fca5a5' : 'inherit',
                  }}
                  title="No pick → Do nothing"
                >
                  Response {victimTimeoutLeft.toFixed(1)}s
                  {victimTimeoutLeft <= 1.2
                    ? victimIsNpc
                      ? ' · NPC will answer'
                      : ' · defaults to Do nothing'
                    : ''}
                </div>
              ) : null}
              {!actionCountdowns &&
              victimIsNpc &&
              !stunned &&
              !!onNpcVictimTimeout ? (
                <button
                  type="button"
                  style={btn}
                  onClick={() => onNpcVictimTimeout()}
                  title="Same pick the response timer would fire"
                >
                  Prompt NPC response
                </button>
              ) : null}
              {victimMenu.tier === 'root' ? (
                <>
                  <VictimOptionButton
                    label="Defend"
                    available={avail('defend')}
                    reason={opt('defend')?.reason}
                    onClick={() => setVictimMenu({ tier: 'defend' })}
                  />
                  <VictimOptionButton
                    label="Attack"
                    available={avail('attack')}
                    reason={opt('attack')?.reason}
                    onClick={() => setVictimMenu({ tier: 'attack' })}
                  />
                  <VictimOptionButton
                    label={`Struggle free (${(session.escapeProgress01 * 100).toFixed(0)}%)`}
                    available={avail('struggle')}
                    reason={opt('struggle')?.reason}
                    onClick={() => {
                      setVictimMenu({ tier: 'root' });
                      onStruggle();
                    }}
                  />
                  <VictimOptionButton
                    label={
                      session.pendingIntent?.family === 'touch'
                        ? 'Respond to touch'
                        : session.pendingIntent?.family === 'approach'
                          ? 'Respond to approach'
                          : session.pendingIntent?.family === 'prep'
                            ? 'Respond to prep'
                            : session.pendingIntent?.family === 'finish'
                              ? 'Resist finish (spill)'
                              : session.pendingIntent?.family === 'bringOver'
                                ? 'Resist bring-over (deny)'
                                : session.pendingIntent?.family === 'penetrate'
                                  ? 'Resist penetrate'
                                  : session.pendingIntent?.family === 'strip'
                                    ? 'Resist strip'
                                    : 'Resist act'
                    }
                    available={
                      session.pendingIntent?.family === 'touch' ||
                      session.pendingIntent?.family === 'prep' ||
                      session.pendingIntent?.family === 'approach'
                        ? avail('respond')
                        : avail('resist')
                    }
                    reason={
                      session.pendingIntent?.family === 'touch' ||
                      session.pendingIntent?.family === 'prep' ||
                      session.pendingIntent?.family === 'approach'
                        ? opt('respond')?.reason
                        : opt('resist')?.reason
                    }
                    onClick={() => {
                      if (
                        session.pendingIntent?.family === 'touch' ||
                        session.pendingIntent?.family === 'prep' ||
                        session.pendingIntent?.family === 'approach'
                      ) {
                        setVictimMenu({ tier: 'respond' });
                        return;
                      }
                      setVictimMenu({ tier: 'root' });
                      onResist();
                    }}
                  />
                  <VictimOptionButton
                    label={doNothingLabel(opt('doNothing')?.doNothingFlavor)}
                    available={avail('doNothing')}
                    reason={opt('doNothing')?.reason}
                    onClick={() => {
                      setVictimMenu({ tier: 'root' });
                      onDoNothing(opt('doNothing')?.doNothingFlavor);
                    }}
                  />
                  <VictimOptionButton
                    label="Assist"
                    available={avail('accommodate')}
                    reason={opt('accommodate')?.reason}
                    title="Active yield — interest, fear, or avoiding worse."
                    onClick={() => {
                      setVictimMenu({ tier: 'root' });
                      onAccommodate();
                    }}
                  />
                  <VictimOptionButton
                    label="Influence"
                    available={avail('influence')}
                    reason={opt('influence')?.reason}
                    onClick={() => setVictimMenu({ tier: 'influence' })}
                  />
                </>
              ) : null}

              {victimMenu.tier === 'defend' ? (
                <>
                  <button
                    type="button"
                    style={btn}
                    onClick={() => setVictimMenu({ tier: 'root' })}
                  >
                    ← Back
                  </button>
                  {session.pendingIntent?.family === 'hit' ? (
                    listVictimHitDefendChoices({
                      session,
                      victim: victim.unit,
                      pending: session.pendingIntent,
                    }).map((d) => (
                      <button
                        key={`${d.id}-${d.coverZone ?? ''}-${d.label}`}
                        type="button"
                        style={d.available ? btn : btnDisabled}
                        disabled={!d.available}
                        title={
                          d.available
                            ? d.blurb
                            : d.reason ?? d.blurb
                        }
                        onClick={() => {
                          if (!d.available) return;
                          setVictimMenu({ tier: 'root' });
                          onDefend(d.id, { coverZone: d.coverZone });
                        }}
                      >
                        {d.label}
                        {!d.available && d.reason ? (
                          <span style={{ opacity: 0.55 }}>
                            {' '}
                            · {d.reason}
                          </span>
                        ) : null}
                      </button>
                    ))
                  ) : (
                    <div style={{ opacity: 0.55 }}>
                      Defend only answers a hit telegraph.
                    </div>
                  )}
                </>
              ) : null}

              {victimMenu.tier === 'respond' ? (
                <>
                  <button
                    type="button"
                    style={btn}
                    onClick={() => setVictimMenu({ tier: 'root' })}
                  >
                    ← Back
                  </button>
                  <div style={{ opacity: 0.7, fontSize: 10, marginBottom: 4 }}>
                    Respond to{' '}
                    {session.pendingIntent?.family === 'prep'
                      ? 'prep'
                      : session.pendingIntent?.family === 'approach'
                        ? 'approach'
                        : 'touch'}
                  </div>
                  {touchPrepRespondOptions.map((optRow) => (
                    <button
                      key={optRow.id}
                      type="button"
                      style={optRow.available ? btn : btnDisabled}
                      disabled={!optRow.available || !onRespond}
                      title={
                        optRow.available
                          ? optRow.label
                          : optRow.reason ?? optRow.label
                      }
                      onClick={() => {
                        if (!optRow.available || !onRespond) return;
                        setVictimMenu({ tier: 'root' });
                        onRespond(optRow.id);
                      }}
                    >
                      {optRow.label}
                      {!optRow.available && optRow.reason ? (
                        <span style={{ opacity: 0.55 }}>
                          {' '}
                          · {optRow.reason}
                        </span>
                      ) : null}
                    </button>
                  ))}
                </>
              ) : null}

              {victimMenu.tier === 'attack' ? (
                <>
                  <button
                    type="button"
                    style={btn}
                    onClick={() => setVictimMenu({ tier: 'root' })}
                  >
                    ← Back
                  </button>
                  {victimAttackMenu.length === 0 ? (
                    <div style={{ opacity: 0.55 }}>
                      No strikes from this posture.
                    </div>
                  ) : (
                    victimAttackMenu.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        style={btn}
                        title={a.blurb}
                        onClick={() => {
                          if (a.selectableTargets.length > 1) {
                            setVictimMenu({
                              tier: 'attackTarget',
                              attackId: a.id,
                            });
                            return;
                          }
                          setVictimMenu({ tier: 'root' });
                          onAttack(a.id, {
                            target:
                              a.selectableTargets.length === 1
                                ? a.selectableTargets[0]
                                : undefined,
                          });
                        }}
                      >
                        {a.label}
                      </button>
                    ))
                  )}
                </>
              ) : null}

              {victimMenu.tier === 'attackTarget' ? (
                <>
                  <button
                    type="button"
                    style={btn}
                    onClick={() => setVictimMenu({ tier: 'attack' })}
                  >
                    ← Back
                  </button>
                  <div style={{ opacity: 0.65, fontSize: 10 }}>
                    Aim the{' '}
                    {victimAttackMenu.find(
                      (a) => a.id === victimMenu.attackId
                    )?.label ?? 'strike'}
                  </div>
                  {(
                    victimAttackMenu.find((a) => a.id === victimMenu.attackId)
                      ?.selectableTargets ?? []
                  ).map((tid) => (
                    <button
                      key={tid}
                      type="button"
                      style={btn}
                      onClick={() => {
                        setVictimMenu({ tier: 'root' });
                        onAttack(victimMenu.attackId, { target: tid });
                      }}
                    >
                      {VICTIM_ATTACK_TARGET_LABELS[tid]}
                    </button>
                  ))}
                </>
              ) : null}

              {victimMenu.tier === 'influence' ? (
                <>
                  <button
                    type="button"
                    style={btn}
                    onClick={() => setVictimMenu({ tier: 'root' })}
                  >
                    ← Back
                  </button>
                  <div style={{ opacity: 0.65 }}>Steer toward a less hated pose</div>
                  {influenceChoicesForSession(session).map((id) => (
                    <button
                      key={id}
                      type="button"
                      style={btn}
                      onClick={() => {
                        setVictimMenu({ tier: 'root' });
                        onInfluence(id);
                      }}
                    >
                      {forcedPostureInfo(id).label}
                    </button>
                  ))}
                </>
              ) : null}
            </div>
          ) : (
            <div style={{ opacity: 0.55 }}>
              Awaiting aggressor telegraph…
              {stunned ? (
                <div>Stunned — cannot contest; pending acts land as no-contest.</div>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {/* Narration */}
      <div
        style={{
          borderRadius: 8,
          border: '1px solid rgba(255,255,255,0.12)',
          background: 'rgba(0,0,0,0.35)',
          padding: '8px 10px',
          maxHeight: 140,
          overflowY: 'auto',
          fontSize: 12,
          lineHeight: 1.45,
          whiteSpace: 'pre-wrap',
        }}
      >
        <div style={{ opacity: 0.55, marginBottom: 4, fontSize: 10 }}>
          Scene narration
          {labTurn != null ? ` · Turn ${labTurn}` : ''} · T{' '}
          {remainingSeconds.toFixed(1)}s · beats {session.beatIndex} ·{' '}
          {session.totalSecondsInAct.toFixed(1)}s in act
          {midActCheck &&
          session.pendingIntent &&
          (session.pendingIntent.family === 'touch' ||
            session.pendingIntent.family === 'penetrate' ||
            session.pendingIntent.family === 'approach')
            ? ` · mid-act ${session.pendingIntent.durationSeconds.toFixed(1)}s left`
            : session.retelegraphAtSeconds != null && !session.actContinuation
              ? ` · ${session.retelegraphAtSeconds.toFixed(1)}s to mid-act check`
              : ''}
        </div>
        {narrative || '—'}
      </div>
    </div>
  );
}

function VictimOptionButton(props: {
  label: string;
  available: boolean;
  reason?: string;
  title?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      style={props.available ? btn : btnDisabled}
      disabled={!props.available}
      title={
        props.available
          ? props.title
          : props.reason ?? props.title
      }
      onClick={props.onClick}
    >
      {props.label}
      {!props.available && props.reason ? (
        <span style={{ opacity: 0.55 }}> · {props.reason}</span>
      ) : null}
    </button>
  );
}

function IntensityDurationSliders(props: {
  intensity: number;
  duration: number;
  maxDuration: number;
  onIntensity: (n: number) => void;
  onDuration: (n: number) => void;
}) {
  const t = COMBAT_TUNING.combatLewd;
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        width: 52,
        alignItems: 'center',
        fontSize: 10,
      }}
    >
      <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
        <span style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>
          Intensity
        </span>
        <input
          type="range"
          min={1}
          max={10}
          step={1}
          value={props.intensity}
          onChange={(e) => props.onIntensity(Number(e.target.value))}
          style={{ writingMode: 'vertical-lr', height: 90, width: 22 }}
          title={intensityFlavorCaption(props.intensity)}
        />
        <span title={intensityFlavorCaption(props.intensity)}>
          {Math.round(props.intensity)}
        </span>
      </label>
      <div style={{ opacity: 0.75, textAlign: 'center', maxWidth: 64, lineHeight: 1.2 }}>
        {intensityFlavorCaption(props.intensity)}
      </div>
      <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
        <span>Dur</span>
        <input
          type="range"
          min={t.durationMinSeconds}
          max={Math.max(t.durationMinSeconds, props.maxDuration)}
          step={0.5}
          value={Math.min(props.duration, props.maxDuration)}
          onChange={(e) => props.onDuration(Number(e.target.value))}
          style={{ writingMode: 'vertical-lr', height: 70, width: 22 }}
        />
        <span>{props.duration.toFixed(1)}s</span>
      </label>
    </div>
  );
}

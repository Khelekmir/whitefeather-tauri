/**
 * Victim responses during combat-lewd telegraph: defend, attack, struggle,
 * resist touch/strip, do nothing, accommodate, influence.
 */
import type { BondSnapshot } from '../lewd/intimacyBond';
import {
  appetiteApplicable,
  appetiteScore,
  mapDesireToResistWeight,
  mapDesireToWeight,
  victimIntentToAppetiteId,
} from '../lewd/sexualAppetites';
import { finishSiteResistable } from './combatLewdFinish';
import { applyFearIncontinence } from '../lewd/bodyWaterEvents';
import { nudgeLewdEmotions } from '../lewd/dispositionLewd';
import { readEmotion } from '../social/emotionState';
import { derivePainLoad } from '../social/painLoad';
import type { Unit as DetailedUnit } from '../../types/characters';
import {
  presentationFacingForIntent,
  SHIFT_POSE_BAND,
} from '../../data/combat/combatLewdActions';
import {
  listVictimAttackOptions,
  resolveVictimAttackBodyParts,
  type VictimAttackId,
  type VictimAttackTargetId,
  type VictimDefendId,
  type VictimOptionAvailability,
  victimDefendOptions,
} from '../../data/combat/combatLewdVictimActions';
import {
  isFighterGroinExposed,
} from './combatLewdClothingLayers';
import type { ForcedPostureIntent } from './forcePosture';
import { forcedPostureInfo, influenceRedirects } from './forcePosture';
import { COMBAT_TUNING } from './combatTuning';
import { roundToThousandths } from './penalties';
import type { FighterState } from './resolveBasicAttack';
import {
  appendCombatLewdFact,
} from './combatLewdNarrative';
import {
  breakCombatLewdSession,
  pauseCombatLewdSession,
  type CombatLewdSession,
} from './combatLewdSession';
import {
  applyShieldHandChip,
  coverProtectsHit,
  directionForHitArea,
  generalAreaForHitTarget,
  listVictimHitDefendChoices,
  victimCanSeeIncomingBlow,
  victimFacingAggressor,
  type VictimCoverZone,
  type VictimHitDefendId,
} from './combatLewdHitDefend';
import {
  resolveLewdUnarmedStrike,
  unarmedKindForVictimAttack,
} from './combatLewdStrike';
import {
  isColdOrHostileBond,
  isTrustedBond,
  physicalProwess01,
  readVictimFear,
  struggleBeatGapMs,
  trustedBerserkFearMult,
} from './combatLewdWill';
import {
  resolveCombatLewdAccommodate,
  type CombatLewdHitMitigation,
} from './combatLewdResolve';
import {
  type MagicQteDirection,
  type MagicQteGrade,
  type MagicQteSequenceSpec,
} from './magicDirectionalQte';
import {
  scaleRhythmWindow,
  type RhythmGrade,
  type RhythmWindow,
} from './attackRhythm';
import { forcedIntentToEncounterPosture } from './forcePosture';
import { chipBerserkFromMercyPleaStub } from './combatLewdBerserk';
import {
  listTouchPrepRespondOptions,
  type TouchPrepRespondId,
} from './combatLewdRespond';

const STRUGGLE_DIRS: MagicQteDirection[] = ['left', 'right', 'up', 'down'];

export function listVictimOptionAvailability(input: {
  session: CombatLewdSession;
  victim: FighterState;
  bond: BondSnapshot;
  aggressorBerserk: boolean;
  /** When set, sex-gates attack options correctly. */
  aggressor?: FighterState;
}): VictimOptionAvailability[] {
  const t = COMBAT_TUNING.combatLewd;
  const { session, victim, bond, aggressorBerserk } = input;
  const pending = session.pendingIntent;
  const telegraphed = session.beatPhase === 'telegraph' && !!pending;
  const stunned = session.victimStunnedSeconds > 0;
  const will = session.willToResist;
  const fear = readVictimFear(victim.unit);
  const stam = Math.max(0, victim.unit.combatStats.base.staminaCurrent ?? 0);
  const stamCap = Math.max(1, victim.unit.combatStats.base.staminaCap ?? 100);
  const stam01 = stam / stamCap;
  const pain = derivePainLoad(victim.unit.combatStats.itemizedHealth);
  const trusted = isTrustedBond(bond);
  const cold = isColdOrHostileBond(bond);

  const out: VictimOptionAvailability[] = [];

  const canAct = telegraphed && !stunned && session.phase === 'active';

  // Defend — hits only, even at will 0
  const defendOk =
    canAct && pending?.family === 'hit';
  out.push({
    id: 'defend',
    available: !!defendOk,
    reason: !telegraphed
      ? 'No impending act'
      : pending?.family !== 'hit'
        ? 'Only vs hits'
        : stunned
          ? 'Stunned'
          : undefined,
  });

  // Attack — needs will + at least one posture-legal strike
  const attackOpts = listVictimAttackOptions({
    intent: session.intent,
    victimSex: victim.unit.sex,
    aggressorSex: input.aggressor?.unit.sex ?? 'M',
    aggressorMount: session.aggressorMount,
    aggressorPenisExposed:
      !!session.aggressorGenitalExposed ||
      (input.aggressor
        ? isFighterGroinExposed(input.aggressor)
        : false),
    bodyPresentation: session.bodyPresentation,
    aggressorStance: session.aggressorStance,
  });
  const attackAvailable = !!(canAct && will > 0 && attackOpts.length > 0);
  out.push({
    id: 'attack',
    available: attackAvailable,
    reason:
      will <= 0
        ? 'No will to resist'
        : attackOpts.length === 0
          ? 'No strikes from this posture'
          : undefined,
  });

  // Struggle
  const struggleOk =
    canAct &&
    will > 0 &&
    session.struggleLockoutSeconds <= 0;
  out.push({
    id: 'struggle',
    available: !!struggleOk,
    reason:
      session.struggleLockoutSeconds > 0
        ? 'Struggle locked out'
        : will <= 0
          ? 'No will to resist'
          : undefined,
  });

  // Respond-to — touch / prep graded menu (replaces binary Resist for those)
  const respondFamilyOk =
    pending?.family === 'touch' ||
    pending?.family === 'prep' ||
    pending?.family === 'approach';
  const respondOk = canAct && respondFamilyOk;
  out.push({
    id: 'respond',
    available: !!respondOk,
    reason: respondFamilyOk
      ? undefined
      : 'Only vs touch / prep / approach',
  });

  // Resist — strip / penetrate / orifice-destined finish / bring-over
  const finishResistOk =
    pending?.family === 'finish' &&
    finishSiteResistable(pending.site);
  const bringOverResistOk = pending?.family === 'bringOver';
  const resistFamilyOk =
    pending?.family === 'strip' ||
    pending?.family === 'penetrate' ||
    pending?.family === 'shiftStance' ||
    finishResistOk ||
    bringOverResistOk;
  const resistOk = canAct && will > 0 && resistFamilyOk;
  out.push({
    id: 'resist',
    available: !!resistOk,
    reason: resistFamilyOk
      ? will <= 0
        ? 'No will to resist'
        : undefined
      : pending?.family === 'touch' ||
          pending?.family === 'prep' ||
          pending?.family === 'approach'
        ? 'Use Respond to touch / prep / approach'
        : pending?.family === 'finish'
          ? 'Cannot resist external finish (breasts / face / body)'
          : pending?.family === 'selfFinish'
            ? 'Cannot resist her self-finish'
            : pending?.family === 'freePenis'
              ? 'Cannot resist him freeing himself'
              : 'Only vs strip / penetrate / stance shift / orifice finish / bring-over',
  });

  // Do nothing
  const exhausted = stam01 <= t.doNothingStaminaFloor;
  const lostWill = will <= t.doNothingWillFloor;
  const afraid = fear >= t.doNothingFearFloor;
  const doNothingOk = canAct && (exhausted || lostWill || afraid);
  let flavor: 'exhausted' | 'afraid' | 'lostWill' | undefined;
  if (doNothingOk) {
    // Prevailing: compare normalized drivers
    const eScore = exhausted ? 1 - stam01 : 0;
    const wScore = lostWill ? 1 - will : 0;
    const fScore = afraid ? fear / 100 : 0;
    if (fScore >= eScore && fScore >= wScore) flavor = 'afraid';
    else if (eScore >= wScore) flavor = 'exhausted';
    else flavor = 'lostWill';
  }
  out.push({
    id: 'doNothing',
    available: !!doNothingOk,
    doNothingFlavor: flavor,
    reason: !doNothingOk ? 'Not exhausted / afraid / broken enough' : undefined,
  });

  // Assist (id: accommodate) — active yield: trusted always; else high fear.
  // Shift / shiftStance: Assist always legal while telegraphed
  // (otherwise enemy victims with low fear can never complete a forced reposition).
  const shiftPending =
    pending?.family === 'shift' || pending?.family === 'shiftStance';
  const accommodateAvailable =
    canAct &&
    (shiftPending || trusted || fear >= t.accommodateFearFloor);
  out.push({
    id: 'accommodate',
    available: accommodateAvailable,
    reason: accommodateAvailable
      ? undefined
      : cold
        ? `Need fear ≥ ${t.accommodateFearFloor} to Assist`
        : `Need trust or fear ≥ ${t.accommodateFearFloor} to Assist`,
  });

  // Influence — berserk friend OR fearful / injured
  const injured = pain >= 6;
  const influenceOk =
    canAct &&
    ((aggressorBerserk && trusted) ||
      fear >= t.influenceFearFloor ||
      injured);
  out.push({
    id: 'influence',
    available: !!influenceOk,
    reason: influenceOk
      ? undefined
      : 'Need berserk friend, high fear, or injury',
  });

  return out;
}

export function doNothingLabel(
  flavor: 'exhausted' | 'afraid' | 'lostWill' | undefined
): string {
  if (flavor === 'exhausted') return 'Do nothing (too exhausted)';
  if (flavor === 'afraid') return 'Do nothing (too afraid)';
  if (flavor === 'lostWill') return 'Do nothing (lost the will to resist)';
  return 'Do nothing';
}

/**
 * Prevailing do-nothing flavor from stamina / fear / will (always returns one).
 * Used by the explicit option when gated, and by telegraph timeout always.
 */
export function pickDoNothingFlavor(input: {
  session: CombatLewdSession;
  victim: FighterState;
}): 'exhausted' | 'afraid' | 'lostWill' {
  const will = input.session.willToResist;
  const fear = readVictimFear(input.victim.unit);
  const stam = Math.max(
    0,
    input.victim.unit.combatStats.base.staminaCurrent ?? 0
  );
  const stamCap = Math.max(
    1,
    input.victim.unit.combatStats.base.staminaCap ?? 100
  );
  const stam01 = stam / stamCap;
  const eScore = 1 - stam01;
  const wScore = 1 - will;
  const fScore = fear / 100;
  if (fScore >= eScore && fScore >= wScore) return 'afraid';
  if (eScore >= wScore) return 'exhausted';
  return 'lostWill';
}

/** Wall-clock seconds the victim has to answer a telegraph. */
export function victimTelegraphTimeoutSeconds(input: {
  session: CombatLewdSession;
  victim: FighterState;
}): number {
  const t = COMBAT_TUNING.combatLewd;
  const will = Math.max(0, Math.min(1, input.session.willToResist));
  const fear01 = Math.max(0, Math.min(1, readVictimFear(input.victim.unit) / 100));
  const raw =
    t.victimTelegraphTimeoutBaseSeconds *
    (1 - t.victimTelegraphTimeoutWillSpan * 0.5 + t.victimTelegraphTimeoutWillSpan * will) *
    (1 - t.victimTelegraphTimeoutFearCut * fear01);
  return roundToThousandths(
    Math.max(
      t.victimTelegraphTimeoutMinSeconds,
      Math.min(t.victimTelegraphTimeoutMaxSeconds, raw)
    )
  );
}

export function buildCombatLewdStruggleSequence(input: {
  victim: FighterState;
  aggressor: FighterState;
  rng?: () => number;
  /** Override beat count (twist-away uses twistAwayBeats). */
  beatCount?: number;
  id?: string;
  label?: string;
}): MagicQteSequenceSpec {
  const t = COMBAT_TUNING.combatLewd;
  const rng = input.rng ?? Math.random;
  const gap = struggleBeatGapMs(input.victim, input.aggressor);
  const n = input.beatCount ?? t.struggleBeats;
  const beats = [];
  for (let i = 0; i < n; i++) {
    const dir = STRUGGLE_DIRS[Math.floor(rng() * STRUGGLE_DIRS.length)]!;
    beats.push({
      direction: dir,
      trueDirection: dir,
      arrowMode: 'directional' as const,
      startAtMs: i * gap,
    });
  }
  return {
    id: input.id ?? 'combat-lewd-struggle',
    label: input.label ?? 'Struggle free',
    beats,
  };
}

/** First-batch twist-away QTE (default 4 arrows). */
export function buildCombatLewdTwistAwaySequence(input: {
  victim: FighterState;
  aggressor: FighterState;
  rng?: () => number;
}): MagicQteSequenceSpec {
  const t = COMBAT_TUNING.combatLewd;
  return buildCombatLewdStruggleSequence({
    ...input,
    beatCount: t.twistAwayBeats,
    id: 'combat-lewd-twist-away',
    label: 'Twist away',
  });
}

function applyFear(
  unit: DetailedUnit,
  amount: number,
  mult: number,
  fearSource?: DetailedUnit | null
): DetailedUnit {
  if (amount <= 0) return unit;
  const feared = nudgeLewdEmotions(
    unit,
    { fear: amount * mult },
    fearSource ? { fearSource } : undefined
  ).unit;
  return applyFearIncontinence(feared).unit;
}

/** How the shield QTE is presented. */
export type HitDefendQtePresentation = 'square' | 'directional';

/** Pending hit-shield QTE (ward = hard directional; facing cover = easy square). */
export interface HitDefendQteSpec {
  defendId: VictimHitDefendId;
  coverZone?: VictimCoverZone;
  presentation: HitDefendQtePresentation;
  /**
   * Directional only — required arrow. Facing ward / look-back use the actual
   * strike area; blind cover uses the chosen cover zone's direction.
   */
  required?: MagicQteDirection;
  /** Collapsing-square window when presentation === 'square'. */
  rhythmWindow?: RhythmWindow;
  /** Ward miss / look-back miss → flinch fear. Cover miss → no flinch spike. */
  flinchOnMiss: boolean;
  /** Mitigation table: ward softens harder than cover. */
  mitigationTier: 'ward' | 'cover';
  /**
   * Blind cover guesses: even a timed QTE only softens if the zone protects
   * the telegraphed target.
   */
  requireZoneProtects?: boolean;
  pendingTarget: Parameters<typeof generalAreaForHitTarget>[0];
}

export interface VictimDefendResult {
  session: CombatLewdSession;
  victim: FighterState;
  aggressor: FighterState;
  remainingSeconds: number;
  /** If true, caller should still run accommodate/hit resolve. */
  continueHit: boolean;
  /** Twist away — start 4-arrow QTE; do not resolve hit yet. */
  needsTwistQte?: boolean;
  /** @deprecated Prefer needsHitDefendQte — look-back is now a shield QTE. */
  needsLookBackQte?: boolean;
  /** Ward / cover / look-back — directional or spinning shield QTE. */
  needsHitDefendQte?: HitDefendQteSpec;
  /** Brace / successful-shield mitigation for the landing hit. */
  hitMitigation?: CombatLewdHitMitigation;
  log: string[];
}

/** Facing Cover collapsing-square — timing only, easier than Resist. */
export function buildCombatLewdCoverRhythmWindow(
  victim: FighterState,
  aggressor: FighterState
): RhythmWindow {
  const t = COMBAT_TUNING.combatLewd;
  const gap = physicalProwess01(victim) - physicalProwess01(aggressor);
  const clamp = (v: number, lo: number, hi: number) =>
    Math.max(lo, Math.min(hi, v));
  const windowFactor = clamp(
    t.coverSquareQteWindowFactorBase + gap * t.coverSquareQteWindowFactorPerProwess,
    t.coverSquareQteWindowFactorMin,
    t.coverSquareQteWindowFactorMax
  );
  const competence = clamp(
    t.coverSquareQteCompetenceBase + gap * t.coverSquareQteCompetencePerProwess,
    t.coverSquareQteCompetenceMin,
    t.coverSquareQteCompetenceMax
  );
  const speedFactor = clamp(
    t.coverSquareQteSpeedFactorBase + gap * t.coverSquareQteSpeedFactorPerProwess,
    t.coverSquareQteSpeedFactorMin,
    t.coverSquareQteSpeedFactorMax
  );
  return scaleRhythmWindow({
    windowFactor,
    competence,
    rawCompetence: competence,
    speedFactor,
  });
}

/**
 * Build the shield QTE for a ward / cover / look-back choice.
 * Ward (facing only): hard directional, strong soften, flinch on miss.
 * Cover facing / seen: easy square, weaker soften, no flinch on miss.
 * Cover blind: directional on the guessed zone, cover soften if zone protects.
 */
export function buildHitDefendQteSpec(input: {
  session: CombatLewdSession;
  defendId: VictimHitDefendId;
  coverZone?: VictimCoverZone;
  pendingTarget: Parameters<typeof generalAreaForHitTarget>[0];
  victim: FighterState;
  aggressor: FighterState;
  rng?: () => number;
}): HitDefendQteSpec {
  void input.rng;
  const area = generalAreaForHitTarget(input.pendingTarget);
  const facing = victimFacingAggressor(input.session.intent);
  const canSee = victimCanSeeIncomingBlow({
    postureIntent: input.session.intent,
    hitAreaRevealed: input.session.hitAreaRevealed,
    defendId: input.defendId,
  });

  if (input.defendId === 'wardOffBlow') {
    return {
      defendId: 'wardOffBlow',
      presentation: 'directional',
      required: directionForHitArea(area),
      flinchOnMiss: true,
      mitigationTier: 'ward',
      pendingTarget: input.pendingTarget,
    };
  }

  if (input.defendId === 'lookBack') {
    return {
      defendId: 'lookBack',
      presentation: 'directional',
      required: directionForHitArea(area),
      flinchOnMiss: true,
      mitigationTier: 'cover',
      pendingTarget: input.pendingTarget,
    };
  }

  // Cover
  const zone = input.coverZone ?? area;
  // Seen cover (facing or already revealed): easy timing square.
  if (facing || canSee) {
    return {
      defendId: 'cover',
      coverZone: zone,
      presentation: 'square',
      rhythmWindow: buildCombatLewdCoverRhythmWindow(
        input.victim,
        input.aggressor
      ),
      flinchOnMiss: false,
      mitigationTier: 'cover',
      pendingTarget: input.pendingTarget,
    };
  }
  // Blind rear cover: directional on the *guessed* zone (difficulty + commitment).
  return {
    defendId: 'cover',
    coverZone: zone,
    presentation: 'directional',
    required: directionForHitArea(zone),
    flinchOnMiss: false,
    mitigationTier: 'cover',
    requireZoneProtects: true,
    pendingTarget: input.pendingTarget,
  };
}

function spoilHitSession(
  session: CombatLewdSession,
  text: string
): CombatLewdSession {
  return {
    ...session,
    beatPhase: 'idle',
    pendingIntent: null,
    hitAreaRevealed: null,
    lookBackAttempted: false,
    lookBackFlinch: false,
    narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
      kind: 'resolve',
      text,
    }),
    updatedAt: Date.now(),
  };
}

export function resolveVictimDefend(input: {
  session: CombatLewdSession;
  victim: FighterState;
  aggressor: FighterState;
  defendId: VictimDefendId;
  bond: BondSnapshot;
  aggressorBerserk: boolean;
  remainingSeconds: number;
  /** Required when defendId === 'cover'. */
  coverZone?: VictimCoverZone;
  rng?: () => number;
}): VictimDefendResult {
  const t = COMBAT_TUNING.combatLewd;
  const rng = input.rng ?? Math.random;
  const pending = input.session.pendingIntent;
  const fearMult = trustedBerserkFearMult({
    aggressorBerserk: input.aggressorBerserk,
    bond: input.bond,
  });
  let session = input.session;
  let victimUnit = structuredClone(input.victim.unit) as DetailedUnit;
  const log: string[] = [];
  const name = input.victim.unit.name;

  if (!pending || pending.family !== 'hit') {
    return {
      session,
      victim: { unit: victimUnit, itemsById: input.victim.itemsById },
      aggressor: input.aggressor,
      remainingSeconds: input.remainingSeconds,
      continueHit: false,
      log: ['[combat-lewd] Defend only answers a hit telegraph.'],
    };
  }

  if (input.defendId === 'twistAway') {
    if (session.willToResist <= 0.001) {
      log.push(`${name} has no will left to twist away.`);
      return {
        session,
        victim: { unit: victimUnit, itemsById: input.victim.itemsById },
        aggressor: input.aggressor,
        remainingSeconds: input.remainingSeconds,
        continueHit: true,
        log,
      };
    }
    log.push(`${name} twists to slip the blow — arrow scramble.`);
    return {
      session,
      victim: { unit: victimUnit, itemsById: input.victim.itemsById },
      aggressor: input.aggressor,
      remainingSeconds: input.remainingSeconds,
      continueHit: false,
      needsTwistQte: true,
      log,
    };
  }

  if (input.defendId === 'brace') {
    log.push(
      `${name} braces — will and fear from the hit will be softened.`
    );
    session = {
      ...session,
      narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
        kind: 'resolve',
        text: `${name} braces for the blow.`,
      }),
      updatedAt: Date.now(),
    };
    return {
      session,
      victim: { unit: victimUnit, itemsById: input.victim.itemsById },
      aggressor: input.aggressor,
      remainingSeconds: input.remainingSeconds,
      continueHit: true,
      hitMitigation: {
        fearMult: t.braceFearMult,
        willLossMult: t.braceWillLossMult,
      },
      log,
    };
  }

  if (input.defendId === 'cower') {
    log.push(`${name} cowers — no defense, only dread.`);
    session = {
      ...session,
      narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
        kind: 'resolve',
        text: `${name} cowers under the blow.`,
      }),
      updatedAt: Date.now(),
    };
    return {
      session,
      victim: { unit: victimUnit, itemsById: input.victim.itemsById },
      aggressor: input.aggressor,
      remainingSeconds: input.remainingSeconds,
      continueHit: true,
      log,
    };
  }

  if (
    input.defendId === 'plead' ||
    input.defendId === 'desperateProposition'
  ) {
    const desperate = input.defendId === 'desperateProposition';
    const mercyKind = desperate ? 'desperateProposition' : 'plead';
    let aggressor = input.aggressor;
    // Future: rollMercyHesitationSuccessStub → spoil hit + AI reroll on success.
    if (input.aggressorBerserk) {
      // Anger relief is blocked while berserk; mercy instead chips berserk
      // durability (stub — does not clear Lab toggle yet).
      const chip = chipBerserkFromMercyPleaStub({
        kind: mercyKind,
        aggressorBerserk: true,
        aggressorName: aggressor.unit.name,
      });
      log.push(
        desperate
          ? `${name} offers desperately — ${aggressor.unit.name} is berserk; rage holds for now, but the offer bites at it.`
          : `${name} pleads — ${aggressor.unit.name} is berserk; words chip at the rage (stub).`
      );
      log.push(...chip.log);
      void chip.cleared; // when true later: drop berserk + optional leftover anger relief
    } else {
      const relief = desperate ? t.desperateAngerRelief : t.pleadAngerRelief;
      const before = readEmotion(aggressor.unit, 'anger');
      if (before > 0.5 && relief < 0) {
        const unit = nudgeLewdEmotions(
          structuredClone(aggressor.unit) as DetailedUnit,
          { anger: relief }
        ).unit;
        const after = readEmotion(unit, 'anger');
        aggressor = { ...aggressor, unit };
        log.push(
          `${name} ${desperate ? 'bargains desperately' : 'pleads'} — ${aggressor.unit.name} anger ${before.toFixed(0)}→${after.toFixed(0)}.`
        );
      } else {
        log.push(
          `${name} ${desperate ? 'bargains desperately' : 'pleads'} — ${aggressor.unit.name} is already calm.`
        );
      }
    }
    if (desperate) {
      const a0 = session.aggressorArousal.arousal;
      const a1 = Math.min(100, roundToThousandths(a0 + t.desperateArousalBump));
      session = {
        ...session,
        aggressorArousal: {
          ...session.aggressorArousal,
          arousal: a1,
        },
        narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
          kind: 'resolve',
          text: `${name} propositions desperately.`,
        }),
        updatedAt: Date.now(),
      };
      log.push(
        `${aggressor.unit.name} arousal ${a0.toFixed(0)}→${a1.toFixed(0)} (desperate offer).`
      );
    } else {
      session = {
        ...session,
        narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
          kind: 'resolve',
          text: `${name} pleads for reprieve.`,
        }),
        updatedAt: Date.now(),
      };
    }
    return {
      session,
      victim: { unit: victimUnit, itemsById: input.victim.itemsById },
      aggressor,
      remainingSeconds: input.remainingSeconds,
      continueHit: true,
      log,
    };
  }

  // Ward / cover / look-back — always a shield QTE.
  // Ward only while facing; cover facing = square; cover blind = directional.
  if (
    input.defendId === 'lookBack' ||
    input.defendId === 'wardOffBlow' ||
    input.defendId === 'cover'
  ) {
    if (
      input.defendId === 'wardOffBlow' &&
      !victimFacingAggressor(session.intent)
    ) {
      log.push(`${name} cannot ward from behind — only cover.`);
      return {
        session,
        victim: { unit: victimUnit, itemsById: input.victim.itemsById },
        aggressor: input.aggressor,
        remainingSeconds: input.remainingSeconds,
        continueHit: false,
        log,
      };
    }
    if (
      input.defendId === 'wardOffBlow' &&
      readVictimFear(victimUnit) >= t.defendFearBlockWard
    ) {
      log.push(`${name} is too afraid to ward — the blow comes.`);
      return {
        session,
        victim: { unit: victimUnit, itemsById: input.victim.itemsById },
        aggressor: input.aggressor,
        remainingSeconds: input.remainingSeconds,
        continueHit: true,
        log,
      };
    }
    if (
      (input.defendId === 'cover' || input.defendId === 'lookBack') &&
      session.willToResist <= 0.001
    ) {
      log.push(`${name} has no will left to cover.`);
      return {
        session,
        victim: { unit: victimUnit, itemsById: input.victim.itemsById },
        aggressor: input.aggressor,
        remainingSeconds: input.remainingSeconds,
        continueHit: true,
        log,
      };
    }
    if (input.defendId === 'lookBack' && session.lookBackAttempted) {
      log.push(`${name} cannot look back again on this strike.`);
      return {
        session,
        victim: { unit: victimUnit, itemsById: input.victim.itemsById },
        aggressor: input.aggressor,
        remainingSeconds: input.remainingSeconds,
        continueHit: false,
        log,
      };
    }
    const zone =
      input.defendId === 'cover'
        ? input.coverZone ??
          listVictimHitDefendChoices({
            session: input.session,
            victim: input.victim.unit,
            pending,
          }).find((c) => c.id === 'cover' && c.available)?.coverZone
        : undefined;
    if (input.defendId === 'cover' && !zone) {
      log.push(`${name} has no cover zone to shield.`);
      return {
        session,
        victim: { unit: victimUnit, itemsById: input.victim.itemsById },
        aggressor: input.aggressor,
        remainingSeconds: input.remainingSeconds,
        continueHit: true,
        log,
      };
    }
    const qte = buildHitDefendQteSpec({
      session,
      defendId: input.defendId,
      coverZone: zone,
      pendingTarget: pending.target,
      victim: input.victim,
      aggressor: input.aggressor,
      rng,
    });
    const modeLabel =
      qte.presentation === 'square'
        ? 'timing square'
        : qte.mitigationTier === 'ward'
          ? 'directional intercept'
          : 'directional cover';
    if (input.defendId === 'lookBack') {
      log.push(`${name} glances back to cover — ${modeLabel}.`);
    } else if (input.defendId === 'wardOffBlow') {
      log.push(`${name} wards the blow — ${modeLabel}.`);
    } else {
      log.push(`${name} covers — ${modeLabel}.`);
    }
    void fearMult;
    return {
      session,
      victim: { unit: victimUnit, itemsById: input.victim.itemsById },
      aggressor: input.aggressor,
      remainingSeconds: input.remainingSeconds,
      continueHit: false,
      needsHitDefendQte: qte,
      log,
    };
  }

  log.push(`${name} has no defend response for ${input.defendId}.`);
  return {
    session,
    victim: { unit: victimUnit, itemsById: input.victim.itemsById },
    aggressor: input.aggressor,
    remainingSeconds: input.remainingSeconds,
    continueHit: true,
    log,
  };
}

function mitigationForShield(
  tier: 'ward' | 'cover',
  crit: boolean
): CombatLewdHitMitigation {
  const t = COMBAT_TUNING.combatLewd;
  if (tier === 'ward') {
    return {
      damageMult: crit ? t.wardCritDamageMult : t.wardSuccessDamageMult,
      fearMult: crit ? t.wardCritFearMult : t.wardSuccessFearMult,
      willLossMult: crit ? t.wardCritWillLossMult : t.wardSuccessWillLossMult,
    };
  }
  return {
    damageMult: crit ? t.coverCritDamageMult : t.coverSuccessDamageMult,
    fearMult: crit ? t.coverCritFearMult : t.coverSuccessFearMult,
    willLossMult: crit ? t.coverCritWillLossMult : t.coverSuccessWillLossMult,
  };
}

/**
 * Apply ward / cover / look-back shield QTE result, then continue into hit
 * resolve (caller). Ward softens harder; cover is weaker. Flinch only when
 * `flinchOnMiss` (ward / look-back). Blind wrong-zone cover eats the hit.
 */
export function applyHitDefendQteResult(input: {
  session: CombatLewdSession;
  victim: FighterState;
  aggressor: FighterState;
  qte: HitDefendQteSpec;
  /** true when grade is hit or crit. */
  success: boolean;
  grade?: MagicQteGrade;
  bond: BondSnapshot;
  aggressorBerserk: boolean;
  remainingSeconds: number;
}): VictimDefendResult {
  const t = COMBAT_TUNING.combatLewd;
  const pending = input.session.pendingIntent;
  const name = input.victim.unit.name;
  const log: string[] = [];
  if (!pending || pending.family !== 'hit') {
    return {
      session: input.session,
      victim: input.victim,
      aggressor: input.aggressor,
      remainingSeconds: input.remainingSeconds,
      continueHit: false,
      log: ['[combat-lewd] Shield QTE needs a hit telegraph.'],
    };
  }

  let session = input.session;
  let victimUnit = structuredClone(input.victim.unit) as DetailedUnit;
  const lookedBack = input.qte.defendId === 'lookBack';

  if (input.success) {
    const crit = input.grade === 'crit';
    if (
      input.qte.requireZoneProtects &&
      input.qte.coverZone &&
      !coverProtectsHit(input.qte.coverZone, pending.target)
    ) {
      log.push(
        `${name} covers the wrong place — the ${pending.hitKind} still lands clean.`
      );
      session = {
        ...session,
        lookBackAttempted: lookedBack ? true : session.lookBackAttempted,
        lookBackFlinch: false,
        narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
          kind: 'resolve',
          text: `${name} covers the wrong area.`,
        }),
        updatedAt: Date.now(),
      };
      return {
        session,
        victim: { unit: victimUnit, itemsById: input.victim.itemsById },
        aggressor: input.aggressor,
        remainingSeconds: input.remainingSeconds,
        continueHit: true,
        log,
      };
    }

    const chip = applyShieldHandChip(victimUnit, session.hitShieldCount);
    victimUnit = chip.unit;
    log.push(...chip.log);
    const verb =
      input.qte.defendId === 'wardOffBlow'
        ? 'wards'
        : input.qte.defendId === 'lookBack'
          ? 'glances back and covers'
          : 'covers';
    const tierNote =
      input.qte.mitigationTier === 'ward'
        ? crit
          ? 'momentum arrested'
          : 'blow checked early'
        : crit
          ? 'clean cover'
          : 'blow cushioned';
    log.push(
      `${name} ${verb} in time${crit ? ' (clean)' : ''} — ${tierNote}; hands sting.`
    );
    session = {
      ...session,
      hitShieldCount: chip.nextShieldCount,
      lookBackAttempted: lookedBack ? true : session.lookBackAttempted,
      lookBackFlinch: false,
      hitAreaRevealed: lookedBack
        ? generalAreaForHitTarget(pending.target)
        : session.hitAreaRevealed,
      narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
        kind: 'resolve',
        text:
          input.qte.mitigationTier === 'ward'
            ? `${name} wards the strike.`
            : `${name} covers the strike.`,
      }),
      updatedAt: Date.now(),
    };
    return {
      session,
      victim: { unit: victimUnit, itemsById: input.victim.itemsById },
      aggressor: input.aggressor,
      remainingSeconds: input.remainingSeconds,
      continueHit: true,
      hitMitigation: mitigationForShield(input.qte.mitigationTier, crit),
      log,
    };
  }

  // Miss
  if (input.qte.flinchOnMiss) {
    const fearMult = trustedBerserkFearMult({
      aggressorBerserk: input.aggressorBerserk,
      bond: input.bond,
    });
    victimUnit = applyFear(
      victimUnit,
      t.lookBackFlinchFear * 0.35,
      fearMult,
      input.aggressor.unit
    );
    log.push(
      `${name} flinches on the ${
        input.qte.mitigationTier === 'ward' ? 'ward' : 'glance'
      } — the blow lands harder on the nerves.`
    );
    session = {
      ...session,
      lookBackAttempted: lookedBack ? true : session.lookBackAttempted,
      lookBackFlinch: true,
      hitAreaRevealed: null,
      narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
        kind: 'resolve',
        text: `${name} flinches — shield fails.`,
      }),
      updatedAt: Date.now(),
    };
    return {
      session,
      victim: { unit: victimUnit, itemsById: input.victim.itemsById },
      aggressor: input.aggressor,
      remainingSeconds: input.remainingSeconds,
      continueHit: true,
      log,
    };
  }

  log.push(
    `${name} misses the cover — the blow lands (no flinch spike).`
  );
  session = {
    ...session,
    lookBackFlinch: false,
    narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
      kind: 'resolve',
      text: `${name}'s cover misses.`,
    }),
    updatedAt: Date.now(),
  };
  return {
    session,
    victim: { unit: victimUnit, itemsById: input.victim.itemsById },
    aggressor: input.aggressor,
    remainingSeconds: input.remainingSeconds,
    continueHit: true,
    log,
  };
}

/**
 * NPC prowess roll simulating the shield QTE (no overlay).
 * Square cover easier; directional harder; ward hardest.
 */
export function rollNpcHitDefendQte(input: {
  victim: FighterState;
  aggressor: FighterState;
  qte: HitDefendQteSpec;
  rng?: () => number;
}): { success: boolean; grade: MagicQteGrade } {
  const rng = input.rng ?? Math.random;
  const t = COMBAT_TUNING.combatLewd;
  const prowess =
    0.5 +
    (physicalProwess01(input.victim) - physicalProwess01(input.aggressor)) *
      0.08;
  let chance = t.shieldNpcSuccess01 + (prowess - 0.5);
  if (input.qte.presentation === 'square') {
    chance += t.shieldNpcSquareBonus;
  } else {
    chance -= t.shieldNpcDirectionalPenalty;
    if (input.qte.mitigationTier === 'ward') {
      chance -= t.shieldNpcWardPenalty;
    }
  }
  const adj = Math.max(0.12, Math.min(0.88, chance));
  const roll = rng();
  if (roll < adj * 0.22) return { success: true, grade: 'crit' };
  if (roll < adj) return { success: true, grade: 'hit' };
  return { success: false, grade: 'miss' };
}

/** @deprecated Look-back is merged into applyHitDefendQteResult. */
export function applyLookBackQteResult(input: {
  session: CombatLewdSession;
  victim: FighterState;
  success: boolean;
  bond: BondSnapshot;
  aggressorBerserk: boolean;
}): {
  session: CombatLewdSession;
  victim: FighterState;
  log: string[];
} {
  const pending = input.session.pendingIntent;
  if (!pending || pending.family !== 'hit') {
    return {
      session: input.session,
      victim: input.victim,
      log: ['[combat-lewd] Look back needs a hit telegraph.'],
    };
  }
  const qte = buildHitDefendQteSpec({
    session: input.session,
    defendId: 'lookBack',
    pendingTarget: pending.target,
    victim: input.victim,
    aggressor: input.victim,
  });
  const applied = applyHitDefendQteResult({
    session: input.session,
    victim: input.victim,
    aggressor: input.victim,
    qte,
    success: input.success,
    grade: input.success ? 'hit' : 'miss',
    bond: input.bond,
    aggressorBerserk: input.aggressorBerserk,
    remainingSeconds: 0,
  });
  return {
    session: applied.session,
    victim: applied.victim,
    log: applied.log,
  };
}

/**
 * Twist-away QTE: avoidance chance = hitCount / totalBeats, then one roll.
 * Success spoils the hit; failure continues into hit resolve (caller).
 */
export function applyTwistAwayQteResult(input: {
  session: CombatLewdSession;
  victim: FighterState;
  aggressor: FighterState;
  hitCount: number;
  totalBeats: number;
  bond: BondSnapshot;
  aggressorBerserk: boolean;
  remainingSeconds: number;
  rng?: () => number;
}): VictimDefendResult {
  const rng = input.rng ?? Math.random;
  const total = Math.max(1, input.totalBeats);
  const chance = Math.max(0, Math.min(1, input.hitCount / total));
  const success = rng() < chance;
  const name = input.victim.unit.name;
  const log: string[] = [
    `[twist away] timed ${input.hitCount}/${total} → ${(chance * 100).toFixed(0)}% avoid`,
  ];
  if (success) {
    log.push(`${name} twists clear of the blow.`);
    return {
      session: spoilHitSession(
        input.session,
        `${name} twists away from the strike.`
      ),
      victim: input.victim,
      aggressor: input.aggressor,
      remainingSeconds: input.remainingSeconds,
      continueHit: false,
      log,
    };
  }
  const fearMult = trustedBerserkFearMult({
    aggressorBerserk: input.aggressorBerserk,
    bond: input.bond,
  });
  const t = COMBAT_TUNING.combatLewd;
  const victimUnit = applyFear(
    structuredClone(input.victim.unit) as DetailedUnit,
    t.fearOnFailedDefend * 0.7,
    fearMult,
    input.aggressor.unit
  );
  log.push(`${name} fails to twist clear — the blow still comes.`);
  return {
    session: {
      ...input.session,
      willToResist: roundToThousandths(
        Math.max(0, input.session.willToResist - t.willLossOnFailedDefend * 0.7)
      ),
      narrativeFacts: appendCombatLewdFact(input.session.narrativeFacts, {
        kind: 'resolve',
        text: `${name} cannot twist free in time.`,
      }),
      updatedAt: Date.now(),
    },
    victim: { unit: victimUnit, itemsById: input.victim.itemsById },
    aggressor: input.aggressor,
    remainingSeconds: input.remainingSeconds,
    continueHit: true,
    log,
  };
}

/** Standing forced poses (band 3) — kick/knee miss can dump to the ground. */
export function isStandingForcedIntent(intent: ForcedPostureIntent): boolean {
  return SHIFT_POSE_BAND[intent] >= 3;
}

export function isKickOrKneeVictimAttack(attackId: VictimAttackId): boolean {
  return (
    attackId === 'knee' ||
    attackId === 'kick' ||
    attackId === 'muleKick'
  );
}

/**
 * Missed kick/knee while standing — free takedown destination.
 * Facing away → hands & knees or pin face-down; facing → seated oral or pin face-up.
 */
export function pickMissKickKneeTakedownIntent(
  from: ForcedPostureIntent,
  rng: () => number = Math.random
): ForcedPostureIntent {
  const rear = presentationFacingForIntent(from) === 'rear';
  if (rear) {
    return rng() < 0.5 ? 'handsKneesRear' : 'pinProne';
  }
  return rng() < 0.5 ? 'seatedOral' : 'pinSupine';
}

/** Slam stun (combat seconds) from aggressor−victim strength gap. */
export function missKickKneeSlamStunSeconds(
  aggressor: FighterState,
  victim: FighterState
): number {
  const t = COMBAT_TUNING.combatLewd;
  const aStr = aggressor.unit.combatStats.base.strength ?? 8;
  const vStr = victim.unit.combatStats.base.strength ?? 8;
  const gap = aStr - vStr;
  const span =
    t.missKickKneeSlamStunMaxSeconds - t.missKickKneeSlamStunMinSeconds;
  // Victim stronger → min stun; aggressor +strGapForMax → max stun.
  const u = Math.max(
    0,
    Math.min(1, gap / Math.max(0.01, t.missKickKneeSlamStunStrGapForMax))
  );
  return roundToThousandths(t.missKickKneeSlamStunMinSeconds + span * u);
}

export function victimAttackSuccessChance(
  session: CombatLewdSession,
  victim: FighterState,
  aggressor: FighterState,
  attackId: VictimAttackId
): {
  chance: number;
  info: ReturnType<typeof listVictimAttackOptions>[number] | undefined;
} {
  const info = listVictimAttackOptions({
    intent: session.intent,
    victimSex: victim.unit.sex,
    aggressorSex: aggressor.unit.sex,
    aggressorMount: session.aggressorMount,
    aggressorPenisExposed:
      !!session.aggressorGenitalExposed || isFighterGroinExposed(aggressor),
    bodyPresentation: session.bodyPresentation,
    aggressorStance: session.aggressorStance,
  }).find((a) => a.id === attackId);
  const base = info?.baseSuccess01 ?? 0.35;
  const prowess =
    0.5 +
    (physicalProwess01(victim) - physicalProwess01(aggressor)) * 0.1;
  const chance = Math.max(0.1, Math.min(0.8, base + (prowess - 0.5)));
  return { chance, info };
}

export function resolveVictimAttack(input: {
  session: CombatLewdSession;
  victim: FighterState;
  aggressor: FighterState;
  attackId: VictimAttackId;
  /** Player-chosen locus when the strike allows a target picker. */
  target?: VictimAttackTargetId;
  bond: BondSnapshot;
  aggressorBerserk: boolean;
  remainingSeconds: number;
  rng?: () => number;
  /**
   * Player box-QTE / forced outcome. When omitted, NPC path rolls prowess chance.
   * `crit` lands harder (more damage + will).
   */
  outcome?: {
    success: boolean;
    grade?: Extract<RhythmGrade, 'hit' | 'crit'>;
  };
}): {
  session: CombatLewdSession;
  victim: FighterState;
  aggressor: FighterState;
  remainingSeconds: number;
  /** Pending counter-hit telegraph if attack failed (no takedown). */
  counterPending: boolean;
  /** Free standing kick/knee miss takedown applied. */
  takedownApplied: boolean;
  log: string[];
} {
  const t = COMBAT_TUNING.combatLewd;
  const rng = input.rng ?? Math.random;
  const { chance, info } = victimAttackSuccessChance(
    input.session,
    input.victim,
    input.aggressor,
    input.attackId
  );
  const success = input.outcome?.success ?? rng() < chance;
  const crit = success && input.outcome?.grade === 'crit';
  const fearMult = trustedBerserkFearMult({
    aggressorBerserk: input.aggressorBerserk,
    bond: input.bond,
  });

  let victimUnit = structuredClone(input.victim.unit) as DetailedUnit;
  let aggressorUnit = structuredClone(input.aggressor.unit) as DetailedUnit;
  let session = input.session;
  const log: string[] = [];

  // Attack attempt spends a little time
  const cost = Math.min(input.remainingSeconds, 1.2);
  const remainingSeconds = roundToThousandths(input.remainingSeconds - cost);
  const chanceBit = input.outcome
    ? input.outcome.grade === 'crit'
      ? 'CRIT'
      : input.outcome.success
        ? 'HIT'
        : 'MISS'
    : `p=${chance.toFixed(2)}`;

  if (success) {
    const locus = info
      ? resolveVictimAttackBodyParts({
          info,
          chosenTarget: input.target,
          rng,
        })
      : { target: 'chest' as VictimAttackTargetId, parts: ['chestLeft' as const] };
    let victimItems = input.victim.itemsById;
    let aggressorItems = input.aggressor.itemsById;
    let landedPart = locus.parts[0] ?? 'chestLeft';
    let damagePercent = 0;
    if (input.attackId === 'slap') {
      // Fear/sting open-hand — tiny flat chip, no Battleground calc.
      const chip =
        (info?.woundDamage && info.woundDamage > 0
          ? info.woundDamage
          : Math.max(info?.faceDamage ?? 0.015, 0.01)) *
        (crit ? t.attackCritFaceDamageMult : 1);
      for (const partId of locus.parts) {
        const part = aggressorUnit.combatStats.itemizedHealth[partId];
        if (!part) continue;
        part.health = roundToThousandths(Math.max(0, part.health - chip));
        landedPart = partId;
        damagePercent = chip;
      }
    } else {
      const strike = resolveLewdUnarmedStrike({
        attacker: { unit: victimUnit, itemsById: input.victim.itemsById },
        defender: { unit: aggressorUnit, itemsById: input.aggressor.itemsById },
        unarmedKind: unarmedKindForVictimAttack(input.attackId),
        parts: locus.parts,
        crit,
        rng,
      });
      victimUnit = strike.attacker.unit;
      aggressorUnit = strike.defender.unit;
      victimItems = strike.attacker.itemsById;
      aggressorItems = strike.defender.itemsById;
      landedPart = strike.result.bodypart;
      damagePercent = strike.result.damagePercent;
      const woundLines = strike.result.log.filter((line) =>
        /wound|Bleed|bruise|Glancing|bare flesh|unarmed|Attack value/i.test(
          line
        )
      );
      log.push(...woundLines.slice(0, 6));
    }
    const willGain = crit ? t.willGainOnAttackCrit : t.willGainOnAttackLand;
    let victimStun = session.victimStunnedSeconds;
    let aggressorStun = session.aggressorStunnedSeconds;
    const stunNotes: string[] = [];
    if (input.attackId === 'headbutt') {
      const span = t.headbuttStunMaxSeconds - t.headbuttStunMinSeconds;
      if (rng() < t.headbuttVictimStunChance) {
        const s = roundToThousandths(
          t.headbuttStunMinSeconds + span * rng()
        );
        victimStun = Math.max(victimStun, s);
        stunNotes.push(`${input.victim.unit.name} reels (${s.toFixed(1)}s)`);
      }
      if (rng() < t.headbuttAggressorStunChance) {
        const s = roundToThousandths(
          t.headbuttStunMinSeconds + span * rng()
        );
        aggressorStun = Math.max(aggressorStun, s);
        stunNotes.push(`${input.aggressor.unit.name} reels (${s.toFixed(1)}s)`);
      }
    }
    const partLabel = landedPart;
    const angerDelta = crit
      ? t.aggressorAngerOnVictimAttackCrit
      : t.aggressorAngerOnVictimAttackLand;
    const angerBefore = readEmotion(aggressorUnit, 'anger');
    aggressorUnit = nudgeLewdEmotions(aggressorUnit, {
      anger: angerDelta,
    }).unit;
    const angerAfter = readEmotion(aggressorUnit, 'anger');
    session = {
      ...session,
      willToResist: roundToThousandths(
        Math.min(1, session.willToResist + willGain)
      ),
      victimStunnedSeconds: victimStun,
      aggressorStunnedSeconds: aggressorStun,
      beatPhase: 'idle',
      pendingIntent: null,
      totalSecondsInAct: roundToThousandths(session.totalSecondsInAct + cost),
      secondsSpentThisTurn: roundToThousandths(
        session.secondsSpentThisTurn + cost
      ),
      narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
        kind: 'resolve',
        text: crit
          ? `${input.victim.unit.name} lands a sharp ${info?.label ?? 'strike'} on ${input.aggressor.unit.name}'s ${partLabel}.`
          : `${input.victim.unit.name} lands a ${info?.label ?? 'strike'} on ${input.aggressor.unit.name}'s ${partLabel}.`,
      }),
      updatedAt: Date.now(),
    };
    log.push(
      `${input.victim.unit.name} lands ${info?.label ?? 'attack'} → ${partLabel} (Δ${(damagePercent * 100).toFixed(1)}%, ${chanceBit}).`
    );
    log.push(
      `${input.aggressor.unit.name} anger ${angerBefore.toFixed(0)}→${angerAfter.toFixed(0)} (+${angerDelta}).`
    );
    if (stunNotes.length) {
      log.push(`Headbutt stun — ${stunNotes.join('; ')}.`);
    }
    return {
      session,
      victim: { unit: victimUnit, itemsById: victimItems },
      aggressor: { unit: aggressorUnit, itemsById: aggressorItems },
      remainingSeconds,
      counterPending: false,
      takedownApplied: false,
      log,
    };
  }

  victimUnit = applyFear(
    victimUnit,
    t.fearOnFailedAttack,
    fearMult,
    input.aggressor.unit
  );
  const pendingFamily = input.session.pendingIntent?.family;

  // Whiffed interruption during a forced pose shift — aggressor finishes the move.
  if (pendingFamily === 'shift' && input.session.pendingIntent) {
    session = {
      ...session,
      willToResist: roundToThousandths(
        Math.max(0, session.willToResist - 0.04)
      ),
      totalSecondsInAct: roundToThousandths(session.totalSecondsInAct + cost),
      secondsSpentThisTurn: roundToThousandths(
        session.secondsSpentThisTurn + cost
      ),
      narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
        kind: 'resolve',
        text: `${input.victim.unit.name} swings and misses — ${input.aggressor.unit.name} finishes forcing the new pose.`,
      }),
      updatedAt: Date.now(),
    };
    log.push(
      `${input.victim.unit.name} whiffs the attack (${chanceBit}) — shift still lands.`
    );
    const finished = resolveCombatLewdAccommodate({
      session,
      aggressor: {
        unit: aggressorUnit,
        itemsById: input.aggressor.itemsById,
      },
      victim: { unit: victimUnit, itemsById: input.victim.itemsById },
      remainingSeconds,
      fearMult,
      bond: input.bond,
    });
    return {
      session: finished.session,
      victim: finished.victim,
      aggressor: finished.aggressor,
      remainingSeconds: finished.remainingSeconds,
      counterPending: false,
      takedownApplied: false,
      log: [...log, ...finished.log],
    };
  }

  // Missed kick/knee while standing → free uncontested takedown shift.
  if (
    isKickOrKneeVictimAttack(input.attackId) &&
    isStandingForcedIntent(input.session.intent)
  ) {
    const toIntent = pickMissKickKneeTakedownIntent(input.session.intent, rng);
    const toInfo = forcedPostureInfo(toIntent);
    const posture = forcedIntentToEncounterPosture(toIntent);
    const pinned = toIntent === 'pinSupine' || toIntent === 'pinProne';
    const stun = pinned
      ? missKickKneeSlamStunSeconds(input.aggressor, input.victim)
      : 0;
    session = {
      ...session,
      intent: toIntent,
      posture,
      victimArousal: { ...session.victimArousal, posture },
      aggressorArousal: { ...session.aggressorArousal, posture },
      willToResist: roundToThousandths(
        Math.max(0, session.willToResist - 0.05)
      ),
      victimStunnedSeconds: pinned
        ? Math.max(session.victimStunnedSeconds, stun)
        : session.victimStunnedSeconds,
      beatPhase: 'idle',
      pendingIntent: null,
      stripTimeMult: 1,
      totalSecondsInAct: roundToThousandths(session.totalSecondsInAct + cost),
      secondsSpentThisTurn: roundToThousandths(
        session.secondsSpentThisTurn + cost
      ),
      lastBeatLabel: `takedown → ${toInfo.label}`,
      narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
        kind: 'resolve',
        text: pinned
          ? `${input.victim.unit.name} whiffs the ${info?.label ?? 'kick'} — ${input.aggressor.unit.name} slams them into ${toInfo.label} (stunned ${stun.toFixed(1)}s).`
          : `${input.victim.unit.name} whiffs the ${info?.label ?? 'kick'} — ${input.aggressor.unit.name} dumps them into ${toInfo.label}.`,
      }),
      updatedAt: Date.now(),
    };
    log.push(
      `${input.victim.unit.name} whiffs ${info?.label ?? 'kick'} (${chanceBit}) — free takedown → ${toInfo.label}${
        pinned ? ` · slam stun ${stun.toFixed(1)}s` : ''
      }.`
    );
    return {
      session,
      victim: { unit: victimUnit, itemsById: input.victim.itemsById },
      aggressor: { unit: aggressorUnit, itemsById: input.aggressor.itemsById },
      remainingSeconds,
      counterPending: false,
      takedownApplied: true,
      log,
    };
  }

  // Counter: telegraph a slap/punch from aggressor
  const counterKind = t.counterHitKind;
  session = {
    ...session,
    willToResist: roundToThousandths(
      Math.max(0, session.willToResist - 0.04)
    ),
    beatPhase: 'telegraph',
    pendingIntent: {
      family: 'hit',
      hitKind: counterKind,
      target: 'face',
      targetLabel: 'Face',
      label: `Counter ${counterKind} → Face`,
      costSeconds: counterKind === 'punch' ? 1.8 : 1.2,
      disorienting: true,
      dealsWound: true,
    },
    totalSecondsInAct: roundToThousandths(session.totalSecondsInAct + cost),
    secondsSpentThisTurn: roundToThousandths(
      session.secondsSpentThisTurn + cost
    ),
    narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
      kind: 'telegraph',
      text: `${input.aggressor.unit.name} counters — a ${counterKind} aimed at ${input.victim.unit.name}'s face…`,
    }),
    updatedAt: Date.now(),
  };
  log.push(
    `${input.victim.unit.name} whiffs the attack (${chanceBit}) — counter incoming.`
  );
  return {
    session,
    victim: { unit: victimUnit, itemsById: input.victim.itemsById },
    aggressor: { unit: aggressorUnit, itemsById: input.aggressor.itemsById },
    remainingSeconds,
    counterPending: true,
    takedownApplied: false,
    log,
  };
}

/**
 * Escape meter delta from struggle arrows.
 * Each timed hit +escapeNudgePerBeat; each miss −same.
 * During a telegraphed strip, +escapeStripBonusSuccesses converts a miss into a
 * hit when any misses remain; at a clean sweep it adds an extra hit (e.g. 3/3 → 4/3).
 * 0/3→1/3 (−5%), 1/3→2/3 (+5%), 2/3→3/3 (+15%), 3/3→4/3 (+20%).
 */
export function struggleEscapeDelta01(input: {
  hitCount: number;
  totalBeats: number;
  /** Strip or aggressor shiftStance telegraph — distract bonus. */
  pendingStrip: boolean;
}): number {
  const t = COMBAT_TUNING.combatLewd;
  const hits = Math.max(0, input.hitCount);
  const total = Math.max(0, input.totalBeats);
  const misses = Math.max(0, total - hits);
  const bonus = input.pendingStrip ? t.escapeStripBonusSuccesses : 0;
  const nudge = t.escapeNudgePerBeat;
  // Convert up to `bonus` misses into hits; leftover bonus adds pure successes.
  const converted = Math.min(bonus, misses);
  const extra = bonus - converted;
  const effectiveHits = hits + converted + extra;
  const effectiveMisses = misses - converted;
  return (effectiveHits - effectiveMisses) * nudge;
}

export function applyStruggleQteResult(input: {
  session: CombatLewdSession;
  victim: FighterState;
  aggressor: FighterState;
  hitCount: number;
  totalBeats: number;
  remainingSeconds: number;
  bond: BondSnapshot;
  aggressorBerserk: boolean;
}): {
  session: CombatLewdSession;
  victim: FighterState;
  aggressor: FighterState;
  remainingSeconds: number;
  escaped: boolean;
  lockedOut: boolean;
  turnDepleted: boolean;
  /** Strip still completed after the struggle (did not cancel peel). */
  stripResolved: boolean;
  log: string[];
} {
  const t = COMBAT_TUNING.combatLewd;
  const pendingFamily = input.session.pendingIntent?.family;
  const pendingStrip =
    pendingFamily === 'strip' || pendingFamily === 'shiftStance';
  const delta = struggleEscapeDelta01({
    hitCount: input.hitCount,
    totalBeats: input.totalBeats,
    pendingStrip,
  });

  const cost = Math.min(
    input.remainingSeconds,
    t.struggleQteCostSeconds
  );
  let remainingSeconds = roundToThousandths(input.remainingSeconds - cost);
  let turnDepleted = remainingSeconds <= 0.001;

  const before = input.session.escapeProgress01;
  let progress = roundToThousandths(
    Math.max(0, Math.min(1, before + delta))
  );
  let session = {
    ...input.session,
    escapeProgress01: progress,
    totalSecondsInAct: roundToThousandths(
      input.session.totalSecondsInAct + cost
    ),
    secondsSpentThisTurn: roundToThousandths(
      input.session.secondsSpentThisTurn + cost
    ),
    updatedAt: Date.now(),
  };

  const deltaPct = (delta * 100).toFixed(0);
  const signedDelta = delta >= 0 ? `+${deltaPct}` : deltaPct;
  const bonusBit = pendingStrip
    ? ` · ${pendingFamily === 'shiftStance' ? 'stance' : 'strip'} distract (miss→hit ×${t.escapeStripBonusSuccesses})`
    : '';
  const log: string[] = [
    `[struggle] timed ${input.hitCount}/${input.totalBeats} → escape ${(before * 100).toFixed(0)}%→${(progress * 100).toFixed(0)}% (${signedDelta}pp, −${cost.toFixed(1)}s)${bonusBit}`,
  ];

  let victim: FighterState = {
    unit: structuredClone(input.victim.unit) as DetailedUnit,
    itemsById: input.victim.itemsById,
  };
  let aggressor = input.aggressor;
  let escaped = false;
  let lockedOut = false;
  let stripResolved = false;
  const fearMult = trustedBerserkFearMult({
    aggressorBerserk: input.aggressorBerserk,
    bond: input.bond,
  });

  if (progress >= 1) {
    escaped = true;
    session = breakCombatLewdSession(session, 'struggled free');
    session = {
      ...session,
      narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
        kind: 'break',
        text: `${input.victim.unit.name} struggles free.`,
      }),
    };
    log.push(`${input.victim.unit.name} breaks free!`);
  } else if (progress <= 0) {
    lockedOut = true;
    victim = {
      unit: applyFear(
        victim.unit,
        t.struggleFearOnZero,
        fearMult,
        input.aggressor.unit
      ),
      itemsById: victim.itemsById,
    };
    session = {
      ...session,
      escapeProgress01: 0,
      struggleLockoutSeconds: t.struggleLockoutSeconds,
      willToResist: roundToThousandths(
        Math.max(0, session.willToResist - t.struggleZeroWillHit)
      ),
      // Keep pending strip so it can still resolve below.
      beatPhase: session.pendingIntent ? 'telegraph' : 'idle',
      narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
        kind: 'resolve',
        text: `${input.victim.unit.name}'s struggle collapses — will shattered; struggle locked out.`,
      }),
    };
    log.push(
      `Escape meter empty — struggle locked ${t.struggleLockoutSeconds}s · will −${(t.struggleZeroWillHit * 100).toFixed(0)}%.`
    );
  } else {
    session = {
      ...session,
      beatPhase: session.pendingIntent ? 'telegraph' : 'idle',
    };
  }

  // Struggle never cancels a strip — peel still lands after the QTE
  // (unless the victim already broke free).
  if (
    !escaped &&
    pendingStrip &&
    session.pendingIntent?.family === 'strip' &&
    session.phase === 'active' &&
    session.beatPhase === 'telegraph'
  ) {
    const peel = resolveCombatLewdAccommodate({
      session,
      aggressor,
      victim,
      remainingSeconds,
      bond: input.bond,
      fearMult,
    });
    session = peel.session;
    aggressor = peel.aggressor;
    victim = peel.victim;
    remainingSeconds = peel.remainingSeconds;
    turnDepleted = turnDepleted || peel.turnDepleted;
    stripResolved = true;
    log.push(
      `[struggle] Strip continues despite the fight — peel resolves.`
    );
    log.push(...peel.log);
  }

  if (turnDepleted && session.phase === 'active') {
    session = pauseCombatLewdSession(session, 'turn budget spent');
    log.push('[combat-lewd] Struggle spent the turn — session paused.');
  }

  return {
    session,
    victim,
    aggressor,
    remainingSeconds,
    escaped,
    lockedOut,
    turnDepleted,
    stripResolved,
    log,
  };
}

export function resolveVictimResist(input: {
  session: CombatLewdSession;
  victim: FighterState;
  bond: BondSnapshot;
  aggressorBerserk: boolean;
  remainingSeconds: number;
  success: boolean;
  /**
   * Player box-QTE grade when success. `crit` applies stronger mitigation
   * (deeper intensity cut / slower strip / will regain on abort-or-spill).
   * NPC roll path omits this → hit-tier success.
   */
  grade?: Extract<RhythmGrade, 'hit' | 'crit'>;
  /** Who the failed resist is afraid of. Class aversion reads their sex. */
  fearSource?: DetailedUnit | null;
}): {
  session: CombatLewdSession;
  victim: FighterState;
  remainingSeconds: number;
  /** If strip resist succeeded, strip still pending with slowed time mult. */
  continuePending: boolean;
  log: string[];
} {
  const t = COMBAT_TUNING.combatLewd;
  const pending = input.session.pendingIntent;
  const fearMult = trustedBerserkFearMult({
    aggressorBerserk: input.aggressorBerserk,
    bond: input.bond,
  });
  const crit = input.success && input.grade === 'crit';
  let victimUnit = structuredClone(input.victim.unit) as DetailedUnit;
  let session = input.session;
  const log: string[] = [];
  const cost = Math.min(input.remainingSeconds, 0.8);
  const remainingSeconds = roundToThousandths(input.remainingSeconds - cost);

  const applyCritWillRegain = (s: CombatLewdSession): CombatLewdSession => {
    if (!crit || t.resistCritWillRegain <= 0) return s;
    return {
      ...s,
      willToResist: roundToThousandths(
        Math.min(1, s.willToResist + t.resistCritWillRegain)
      ),
    };
  };

  if (!pending) {
    return {
      session,
      victim: input.victim,
      remainingSeconds: input.remainingSeconds,
      continuePending: false,
      log: ['No pending act to resist.'],
    };
  }

  if (pending.family === 'strip') {
    if (input.success) {
      const stripMult = crit ? t.stripResistTimeMultCrit : t.stripResistTimeMult;
      session = applyCritWillRegain({
        ...session,
        stripTimeMult: stripMult,
        totalSecondsInAct: roundToThousandths(session.totalSecondsInAct + cost),
        secondsSpentThisTurn: roundToThousandths(
          session.secondsSpentThisTurn + cost
        ),
        narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
          kind: 'resolve',
          text: crit
            ? `${input.victim.unit.name} wrenches hard against the strip — peeling will drag.`
            : `${input.victim.unit.name} contests the strip — it will take far longer.`,
        }),
        updatedAt: Date.now(),
      });
      log.push(
        `Resist strip succeeds${crit ? ' (CRIT)' : ''} — strip time ×${stripMult}.`
      );
      return {
        session,
        victim: { unit: victimUnit, itemsById: input.victim.itemsById },
        remainingSeconds,
        continuePending: true,
        log,
      };
    }
    victimUnit = applyFear(
      victimUnit,
      t.resistTouchFearOnFail,
      fearMult,
      input.fearSource
    );
    session = {
      ...session,
      willToResist: roundToThousandths(
        Math.max(0, session.willToResist - t.resistTouchWillLossOnFail)
      ),
      updatedAt: Date.now(),
    };
    log.push('Resist strip fails — clothing still coming off.');
    return {
      session,
      victim: { unit: victimUnit, itemsById: input.victim.itemsById },
      remainingSeconds,
      continuePending: true,
      log,
    };
  }

  // Aggressor shiftStance — success aborts reposition; fail lets it land.
  if (pending.family === 'shiftStance') {
    if (input.success) {
      session = applyCritWillRegain({
        ...session,
        beatPhase: 'idle',
        pendingIntent: null,
        stripTimeMult: 1,
        totalSecondsInAct: roundToThousandths(session.totalSecondsInAct + cost),
        secondsSpentThisTurn: roundToThousandths(
          session.secondsSpentThisTurn + cost
        ),
        narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
          kind: 'resolve',
          text: crit
            ? `${input.victim.unit.name} wrenches free before the stance change lands.`
            : `${input.victim.unit.name} contests the stance change — it does not land.`,
        }),
        lastBeatLabel: `resist stance: ${pending.label}`,
        updatedAt: Date.now(),
      });
      log.push(
        `Resist stance succeeds${crit ? ' (CRIT)' : ''} — reposition aborted.`
      );
      return {
        session,
        victim: { unit: victimUnit, itemsById: input.victim.itemsById },
        remainingSeconds,
        continuePending: false,
        log,
      };
    }
    victimUnit = applyFear(
      victimUnit,
      t.resistTouchFearOnFail,
      fearMult,
      input.fearSource
    );
    session = {
      ...session,
      willToResist: roundToThousandths(
        Math.max(0, session.willToResist - t.resistTouchWillLossOnFail)
      ),
      updatedAt: Date.now(),
    };
    log.push('Resist stance fails — reposition continues.');
    return {
      session,
      victim: { unit: victimUnit, itemsById: input.victim.itemsById },
      remainingSeconds,
      continuePending: true,
      log,
    };
  }

  // Prep (lick / spit / oil / smear) — success aborts the prep; fail lets it land.
  if (pending.family === 'prep') {
    if (input.success) {
      session = applyCritWillRegain({
        ...session,
        beatPhase: 'idle',
        pendingIntent: null,
        stripTimeMult: 1,
        totalSecondsInAct: roundToThousandths(session.totalSecondsInAct + cost),
        secondsSpentThisTurn: roundToThousandths(
          session.secondsSpentThisTurn + cost
        ),
        narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
          kind: 'resolve',
          text: crit
            ? `${input.victim.unit.name} twists cleanly away — the prep does not land.`
            : `${input.victim.unit.name} twists away — the prep does not land.`,
        }),
        lastBeatLabel: `resist prep: ${pending.label}`,
        updatedAt: Date.now(),
      });
      log.push(
        `Resist prep succeeds${crit ? ' (CRIT)' : ''} — act aborted.`
      );
      return {
        session,
        victim: { unit: victimUnit, itemsById: input.victim.itemsById },
        remainingSeconds,
        continuePending: false,
        log,
      };
    }
    victimUnit = applyFear(
      victimUnit,
      t.resistTouchFearOnFail,
      fearMult,
      input.fearSource
    );
    session = {
      ...session,
      willToResist: roundToThousandths(
        Math.max(0, session.willToResist - t.resistTouchWillLossOnFail)
      ),
      updatedAt: Date.now(),
    };
    log.push('Resist prep fails — prep continues.');
    return {
      session,
      victim: { unit: victimUnit, itemsById: input.victim.itemsById },
      remainingSeconds,
      continuePending: true,
      log,
    };
  }

  // Bring-over — success denies the climax entirely (pending cleared).
  if (pending.family === 'bringOver') {
    if (input.success) {
      session = applyCritWillRegain({
        ...session,
        beatPhase: 'idle',
        pendingIntent: null,
        totalSecondsInAct: roundToThousandths(session.totalSecondsInAct + cost),
        secondsSpentThisTurn: roundToThousandths(
          session.secondsSpentThisTurn + cost
        ),
        narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
          kind: 'resolve',
          text: crit
            ? `${input.victim.unit.name} clamps down hard — the climax does not tip.`
            : `${input.victim.unit.name} twists away — the climax does not tip.`,
        }),
        lastBeatLabel: `resist bring-over: ${pending.label}`,
        updatedAt: Date.now(),
      });
      log.push(
        `Resist bring-over succeeds${crit ? ' (CRIT)' : ''} — climax denied.`
      );
      return {
        session,
        victim: { unit: victimUnit, itemsById: input.victim.itemsById },
        remainingSeconds,
        continuePending: false,
        log,
      };
    }
    victimUnit = applyFear(
      victimUnit,
      t.resistPenetrateFearOnFail,
      fearMult,
      input.fearSource
    );
    session = {
      ...session,
      willToResist: roundToThousandths(
        Math.max(0, session.willToResist - t.resistPenetrateWillLossOnFail)
      ),
      updatedAt: Date.now(),
    };
    log.push('Resist bring-over fails — climax continues.');
    return {
      session,
      victim: { unit: victimUnit, itemsById: input.victim.itemsById },
      remainingSeconds,
      continuePending: true,
      log,
    };
  }

  // Orifice-destined finish — success marks spill redirect; climax still resolves.
  if (pending.family === 'finish') {
    if (!finishSiteResistable(pending.site)) {
      log.push('Cannot resist external finish.');
      return {
        session,
        victim: input.victim,
        remainingSeconds: input.remainingSeconds,
        continuePending: true,
        log,
      };
    }
    if (input.success) {
      session = applyCritWillRegain({
        ...session,
        pendingIntent: {
          ...pending,
          spilled: true,
          label: `${pending.label} (spill)`,
        },
        narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
          kind: 'resolve',
          text: crit
            ? `${input.victim.unit.name} jerks clear at the last moment — he will not finish deep.`
            : `${input.victim.unit.name} twists at the last moment — he will not finish deep.`,
        }),
        totalSecondsInAct: roundToThousandths(session.totalSecondsInAct + cost),
        secondsSpentThisTurn: roundToThousandths(
          session.secondsSpentThisTurn + cost
        ),
        updatedAt: Date.now(),
      });
      log.push(
        `Resist finish succeeds${crit ? ' (CRIT)' : ''} — climax will spill externally (no deep insemination).`
      );
      return {
        session,
        victim: { unit: victimUnit, itemsById: input.victim.itemsById },
        remainingSeconds,
        continuePending: true,
        log,
      };
    }
    victimUnit = applyFear(
      victimUnit,
      t.resistPenetrateFearOnFail,
      fearMult,
      input.fearSource
    );
    session = {
      ...session,
      willToResist: roundToThousandths(
        Math.max(0, session.willToResist - t.resistPenetrateWillLossOnFail)
      ),
      updatedAt: Date.now(),
    };
    log.push('Resist finish fails — deep finish continues.');
    return {
      session,
      victim: { unit: victimUnit, itemsById: input.victim.itemsById },
      remainingSeconds,
      continuePending: true,
      log,
    };
  }

  // Touch / penetrate — cut intensity on success, then continue into resolve
  if (
    pending.family === 'touch' ||
    pending.family === 'penetrate' ||
    pending.family === 'approach'
  ) {
    if (input.success) {
      const cutFrac =
        pending.family === 'penetrate'
          ? crit
            ? t.resistPenetrateIntensityCutCrit
            : t.resistPenetrateIntensityCut
          : crit
            ? t.resistTouchIntensityCutCrit
            : t.resistTouchIntensityCut;
      const cut = Math.max(
        1,
        Math.round(pending.intensity * (1 - cutFrac))
      );
      session = applyCritWillRegain({
        ...session,
        pendingIntent: { ...pending, intensity: cut },
        narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
          kind: 'resolve',
          text:
            pending.family === 'penetrate'
              ? crit
                ? `${input.victim.unit.name} braces hard and twists — the penetration is forced much softer.`
                : `${input.victim.unit.name} braces and twists — the penetration is forced softer.`
              : crit
                ? `${input.victim.unit.name} wrenches away — the touch barely lands.`
                : `${input.victim.unit.name} twists away — the touch lands softer.`,
        }),
        updatedAt: Date.now(),
      });
      log.push(
        `Resist ${pending.family} succeeds${crit ? ' (CRIT)' : ''} — intensity → ${cut}.`
      );
      return {
        session,
        victim: { unit: victimUnit, itemsById: input.victim.itemsById },
        remainingSeconds,
        continuePending: true,
        log,
      };
    }

    const fearAmt =
      pending.family === 'penetrate'
        ? t.resistPenetrateFearOnFail
        : t.resistTouchFearOnFail;
    const willLoss =
      pending.family === 'penetrate'
        ? t.resistPenetrateWillLossOnFail
        : t.resistTouchWillLossOnFail;
    victimUnit = applyFear(victimUnit, fearAmt, fearMult, input.fearSource);
    session = {
      ...session,
      willToResist: roundToThousandths(
        Math.max(0, session.willToResist - willLoss)
      ),
      updatedAt: Date.now(),
    };
    log.push(`Resist ${pending.family} fails.`);
    return {
      session,
      victim: { unit: victimUnit, itemsById: input.victim.itemsById },
      remainingSeconds,
      continuePending: true,
      log,
    };
  }

  log.push(`Cannot resist ${pending.family}.`);
  return {
    session,
    victim: input.victim,
    remainingSeconds: input.remainingSeconds,
    continuePending: false,
    log,
  };
}

/**
 * Stunned / incapacitated — pending act lands with no victim contest.
 * Distinct from Assist (active yield) and Do nothing (conscious passivity).
 */
export function resolveVictimNoContest(input: {
  session: CombatLewdSession;
  victim: FighterState;
  aggressor: FighterState;
  remainingSeconds: number;
  reason?: 'stunned';
  bond?: BondSnapshot;
  aggressorBerserk?: boolean;
}): ReturnType<typeof resolveCombatLewdAccommodate> {
  const reason = input.reason ?? 'stunned';
  const prose =
    reason === 'stunned'
      ? `${input.victim.unit.name} is stunned — no contest.`
      : `${input.victim.unit.name} cannot contest.`;
  const session: CombatLewdSession = {
    ...input.session,
    narrativeFacts: appendCombatLewdFact(input.session.narrativeFacts, {
      kind: 'resolve',
      text: prose,
    }),
  };
  const fearMult =
    input.bond != null
      ? trustedBerserkFearMult({
          aggressorBerserk: !!input.aggressorBerserk,
          bond: input.bond,
        })
      : 1;
  const result = resolveCombatLewdAccommodate({
    session,
    aggressor: input.aggressor,
    victim: input.victim,
    remainingSeconds: input.remainingSeconds,
    trustedAccommodateArousal: false,
    fearMult,
    bond: input.bond,
    aggressorBerserk: input.aggressorBerserk,
  });
  return {
    ...result,
    log: [
      `[combat-lewd:no-contest] ${reason}`,
      ...result.log,
    ],
  };
}

export function resolveVictimDoNothing(input: {
  session: CombatLewdSession;
  victim: FighterState;
  aggressor: FighterState;
  remainingSeconds: number;
  flavor?: 'exhausted' | 'afraid' | 'lostWill';
  /** Telegraph countdown expired (same resolve, different prose). */
  timedOut?: boolean;
  bond?: BondSnapshot;
  aggressorBerserk?: boolean;
}): ReturnType<typeof resolveCombatLewdAccommodate> {
  const t = COMBAT_TUNING.combatLewd;
  let victimUnit = structuredClone(input.victim.unit) as DetailedUnit;
  const b = victimUnit.combatStats.base;
  b.staminaCurrent = roundToThousandths(
    Math.min(
      b.staminaCap ?? 100,
      (b.staminaCurrent ?? 0) + t.doNothingStaminaRegain
    )
  );
  const flavor =
    input.flavor ??
    pickDoNothingFlavor({ session: input.session, victim: input.victim });
  const flavorText =
    flavor === 'exhausted'
      ? 'too exhausted to fight'
      : flavor === 'afraid'
        ? 'too afraid to move'
        : 'has lost the will to resist';
  const prose = input.timedOut
    ? `${input.victim.unit.name} lets the moment pass — ${flavorText}.`
    : `${input.victim.unit.name} does nothing — ${flavorText}.`;
  let session: CombatLewdSession = {
    ...input.session,
    narrativeFacts: appendCombatLewdFact(input.session.narrativeFacts, {
      kind: 'resolve',
      text: prose,
    }),
  };
  const fearMult =
    input.bond != null
      ? trustedBerserkFearMult({
          aggressorBerserk: !!input.aggressorBerserk,
          bond: input.bond,
        })
      : 1;
  return resolveCombatLewdAccommodate({
    session,
    aggressor: input.aggressor,
    victim: { unit: victimUnit, itemsById: input.victim.itemsById },
    remainingSeconds: input.remainingSeconds,
    trustedAccommodateArousal: false,
    fearMult,
    bond: input.bond,
    aggressorBerserk: input.aggressorBerserk,
  });
}

export function resolveVictimAccommodate(input: {
  session: CombatLewdSession;
  victim: FighterState;
  aggressor: FighterState;
  remainingSeconds: number;
  bond: BondSnapshot;
  aggressorBerserk?: boolean;
}): ReturnType<typeof resolveCombatLewdAccommodate> {
  const trusted = isTrustedBond(input.bond);
  const fearMult = trustedBerserkFearMult({
    aggressorBerserk: !!input.aggressorBerserk,
    bond: input.bond,
  });
  return resolveCombatLewdAccommodate({
    session: input.session,
    aggressor: input.aggressor,
    victim: input.victim,
    remainingSeconds: input.remainingSeconds,
    trustedAccommodateArousal: trusted,
    fearMult,
    bond: input.bond,
    aggressorBerserk: input.aggressorBerserk,
    // Match Lab berserk act-profile cruelDry bump for dry-friction rolls.
    cruelDry: input.aggressorBerserk ? 0.22 : undefined,
  });
}

/** Lab resist success chance from prowess gap (NPC / non-QTE path). */
export function rollVictimResistSuccess(
  victim: FighterState,
  aggressor: FighterState,
  rng: () => number = Math.random,
  /** Touch/prep Respond strength — scales success chance. */
  resistStrength?: 'strong' | 'weak'
): { success: boolean; chance: number } {
  const gap = physicalProwess01(victim) - physicalProwess01(aggressor);
  let chance = Math.max(0.15, Math.min(0.75, 0.45 + gap * 0.1));
  const tr = COMBAT_TUNING.combatLewd.touchPrepRespond;
  if (resistStrength === 'strong') chance *= tr.strongResistSuccessMult;
  else if (resistStrength === 'weak') chance *= tr.weakResistSuccessMult;
  chance = Math.max(0.08, Math.min(0.88, chance));
  return { success: rng() < chance, chance };
}

/**
 * Player Resist collapsing-square window. Victim−aggressor prowess gap eases
 * (positive) or tightens (negative) duration / bands / spin — same signal as
 * `rollVictimResistSuccess`, expressed as a box QTE.
 */
export function buildCombatLewdResistRhythmWindow(
  victim: FighterState,
  aggressor: FighterState
): RhythmWindow {
  const t = COMBAT_TUNING.combatLewd;
  const gap = physicalProwess01(victim) - physicalProwess01(aggressor);
  const clamp = (v: number, lo: number, hi: number) =>
    Math.max(lo, Math.min(hi, v));
  const windowFactor = clamp(
    t.resistQteWindowFactorBase + gap * t.resistQteWindowFactorPerProwess,
    t.resistQteWindowFactorMin,
    t.resistQteWindowFactorMax
  );
  const competence = clamp(
    t.resistQteCompetenceBase + gap * t.resistQteCompetencePerProwess,
    t.resistQteCompetenceMin,
    t.resistQteCompetenceMax
  );
  const speedFactor = clamp(
    t.resistQteSpeedFactorBase + gap * t.resistQteSpeedFactorPerProwess,
    t.resistQteSpeedFactorMin,
    t.resistQteSpeedFactorMax
  );
  return scaleRhythmWindow({
    windowFactor,
    competence,
    rawCompetence: competence,
    speedFactor,
  });
}

/**
 * Player Attack collapsing-square window. Prowess gap + attack baseSuccess
 * ease/tighten the eclipse (combat logic → rhythm window).
 */
export function buildCombatLewdAttackRhythmWindow(
  victim: FighterState,
  aggressor: FighterState,
  attackId: VictimAttackId,
  session: CombatLewdSession
): RhythmWindow {
  const t = COMBAT_TUNING.combatLewd;
  const gap = physicalProwess01(victim) - physicalProwess01(aggressor);
  const info = listVictimAttackOptions({
    intent: session.intent,
    victimSex: victim.unit.sex,
    aggressorSex: aggressor.unit.sex,
    aggressorMount: session.aggressorMount,
    aggressorPenisExposed:
      !!session.aggressorGenitalExposed || isFighterGroinExposed(aggressor),
    bodyPresentation: session.bodyPresentation,
    aggressorStance: session.aggressorStance,
  }).find((a) => a.id === attackId);
  const base = info?.baseSuccess01 ?? 0.35;
  // Map inherent attack chance (~0.3–0.42) into a small window ease.
  const baseEase = (base - 0.35) * 0.55;
  const clamp = (v: number, lo: number, hi: number) =>
    Math.max(lo, Math.min(hi, v));
  const windowFactor = clamp(
    t.attackQteWindowFactorBase +
      gap * t.attackQteWindowFactorPerProwess +
      baseEase,
    t.attackQteWindowFactorMin,
    t.attackQteWindowFactorMax
  );
  const competence = clamp(
    t.attackQteCompetenceBase + gap * t.attackQteCompetencePerProwess + baseEase,
    t.attackQteCompetenceMin,
    t.attackQteCompetenceMax
  );
  const speedFactor = clamp(
    t.attackQteSpeedFactorBase + gap * t.attackQteSpeedFactorPerProwess,
    t.attackQteSpeedFactorMin,
    t.attackQteSpeedFactorMax
  );
  return scaleRhythmWindow({
    windowFactor,
    competence,
    rawCompetence: competence,
    speedFactor,
  });
}

export function resolveVictimInfluence(input: {
  session: CombatLewdSession;
  chosen: ForcedPostureIntent;
  success: boolean;
}): CombatLewdSession {
  const session = input.session;
  if (!input.success) {
    return {
      ...session,
      willToResist: roundToThousandths(
        Math.max(0, session.willToResist - 0.05)
      ),
      narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
        kind: 'resolve',
        text: `${session.victimName} fails to steer the assault.`,
      }),
      updatedAt: Date.now(),
    };
  }
  const posture = forcedIntentToEncounterPosture(input.chosen);
  return {
    ...session,
    intent: input.chosen,
    posture,
    victimArousal: { ...session.victimArousal, posture },
    aggressorArousal: { ...session.aggressorArousal, posture },
    beatPhase: session.pendingIntent ? 'telegraph' : 'idle',
    narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
      kind: 'resolve',
      text: `${session.victimName} steers toward a less hated posture.`,
    }),
    updatedAt: Date.now(),
  };
}

export function influenceChoicesForSession(
  session: CombatLewdSession
): ForcedPostureIntent[] {
  return influenceRedirects(session.intent);
}

/** NPC victim auto-response at telegraph timeout (weighted among gates). */
export type NpcVictimCombatLewdPick =
  | {
      kind: 'defend';
      defendId: VictimDefendId;
      coverZone?: VictimCoverZone;
    }
  | {
      kind: 'attack';
      attackId: VictimAttackId;
      target?: VictimAttackTargetId;
    }
  | { kind: 'struggle'; hitCount: number; totalBeats: number }
  | { kind: 'resist' }
  | {
      kind: 'respond';
      /** Touch/prep graded response — Lab maps resist vs yield/invite. */
      responseId: TouchPrepRespondId;
    }
  | { kind: 'doNothing'; flavor: 'exhausted' | 'afraid' | 'lostWill' }
  | { kind: 'accommodate' }
  | { kind: 'influence'; chosen: ForcedPostureIntent };

/**
 * Weighted pick among currently gated victim options.
 * High will → contest (struggle / defend / resist / attack).
 * High fear or trusted bond → yield (accommodate / influence).
 * Exhausted / broken → do nothing when that gate is open.
 */
export function pickNpcVictimCombatLewdResponse(input: {
  session: CombatLewdSession;
  victim: FighterState;
  aggressor: FighterState;
  bond: BondSnapshot;
  aggressorBerserk: boolean;
  rng?: () => number;
}): NpcVictimCombatLewdPick {
  const t = COMBAT_TUNING.combatLewd;
  const rng = input.rng ?? Math.random;
  const will = Math.max(0, Math.min(1, input.session.willToResist));
  const fear = readVictimFear(input.victim.unit);
  const fear01 = Math.max(0, Math.min(1, fear / 100));
  const trusted = isTrustedBond(input.bond);
  const avail = listVictimOptionAvailability({
    ...input,
    aggressor: input.aggressor,
  });
  const isOn = (id: string) => !!avail.find((o) => o.id === id)?.available;

  const willMult =
    t.npcVictimWillFloor +
    Math.pow(will, t.npcVictimWillPower) * t.npcVictimWillContestMult;
  const fearMult = t.npcVictimFearFloor + fear01 * t.npcVictimFearYieldMult;

  // Submissive appetite for the pending act: high → accommodate lean; low → resist lean.
  let appetiteAccommodateMult = 1;
  let appetiteResistMult = 1;
  const pending = input.session.pendingIntent;
  if (pending) {
    const aggressorSex = input.aggressor.unit.sex === 'F' ? 'F' : 'M';
    const victimSex = input.victim.unit.sex === 'F' ? 'F' : 'M';
    const appetiteId = victimIntentToAppetiteId(
      pending,
      aggressorSex,
      victimSex
    );
    if (
      appetiteId &&
      appetiteApplicable(
        input.victim.unit,
        'asSubmissive',
        appetiteId,
        aggressorSex
      )
    ) {
      const desire = appetiteScore(
        input.victim.unit,
        'asSubmissive',
        appetiteId
      );
      appetiteAccommodateMult = mapDesireToWeight(desire);
      appetiteResistMult = mapDesireToResistWeight(desire);
    }
  }

  type Kind =
    | 'struggle'
    | 'defend'
    | 'resist'
    | 'respond'
    | 'attack'
    | 'accommodate'
    | 'influence'
    | 'doNothing';
  const weighted: { kind: Kind; w: number }[] = [];

  const shiftPending = input.session.pendingIntent?.family === 'shift';

  if (isOn('struggle')) {
    weighted.push({ kind: 'struggle', w: t.npcVictimWeightStruggle * willMult });
  }
  if (isOn('defend')) {
    weighted.push({ kind: 'defend', w: t.npcVictimWeightDefend * willMult });
  }
  if (isOn('respond')) {
    weighted.push({
      kind: 'respond',
      w: t.npcVictimWeightResist * willMult * appetiteResistMult,
    });
  }
  if (isOn('resist')) {
    weighted.push({
      kind: 'resist',
      w: t.npcVictimWeightResist * willMult * appetiteResistMult,
    });
  }
  if (isOn('attack')) {
    // Landed punches cancel a shift telegraph — keep rare during pose changes.
    const attackW = shiftPending
      ? t.npcVictimWeightAttack * willMult * 0.2
      : t.npcVictimWeightAttack * willMult * 0.85;
    weighted.push({
      kind: 'attack',
      w: attackW,
    });
  }
  if (isOn('accommodate')) {
    let w =
      t.npcVictimWeightAccommodate *
      Math.max(fearMult, trusted ? 0.85 : 0) *
      appetiteAccommodateMult;
    if (trusted) {
      w *=
        t.npcVictimTrustedAccommodateMult *
        (1 + (1 - will) * t.npcVictimTrustedLowWillAccommodateBoost);
    }
    // Forced reposition: yield is the normal outcome unless struggling free.
    if (shiftPending) {
      w = Math.max(w, t.npcVictimWeightAccommodate * 1.8) * 2.2;
    }
    weighted.push({ kind: 'accommodate', w });
  }
  if (isOn('influence')) {
    weighted.push({
      kind: 'influence',
      w: t.npcVictimWeightInfluence * (trusted ? 1.15 : fearMult),
    });
  }
  if (isOn('doNothing')) {
    const flavorHint = avail.find((o) => o.id === 'doNothing')?.doNothingFlavor;
    const yieldish = flavorHint === 'afraid' ? fearMult : 1;
    weighted.push({
      kind: 'doNothing',
      w: t.npcVictimWeightDoNothing * yieldish,
    });
  }

  const positive = weighted.filter((row) => row.w > 0.001);
  const chosenKind: Kind =
    positive.length === 0
      ? isOn('accommodate')
        ? 'accommodate'
        : 'doNothing'
      : (() => {
          const total = positive.reduce((s, row) => s + row.w, 0);
          let roll = rng() * total;
          for (const row of positive) {
            roll -= row.w;
            if (roll <= 0) return row.kind;
          }
          return positive[positive.length - 1]!.kind;
        })();

  if (chosenKind === 'struggle') {
    return {
      kind: 'struggle',
      ...rollNpcStruggleHits({
        will,
        victim: input.victim,
        aggressor: input.aggressor,
        rng,
      }),
    };
  }
  if (chosenKind === 'defend') {
    const pending = input.session.pendingIntent;
    if (pending?.family === 'hit') {
      const choices = listVictimHitDefendChoices({
        session: input.session,
        victim: input.victim.unit,
        pending,
      }).filter((c) => c.available);
      // Prefer active defense; plead/desperate when scared; cower last.
      const ranked = choices.slice().sort((a, b) => {
        const rank = (id: string) =>
          id === 'wardOffBlow'
            ? 8
            : id === 'lookBack'
              ? 7
              : id === 'cover'
                ? 6
                : id === 'twistAway'
                  ? 5
                  : id === 'desperateProposition'
                    ? 4
                    : id === 'plead'
                      ? 3
                      : id === 'brace'
                        ? 2
                        : 1; // cower
        return rank(b.id) - rank(a.id);
      });
      const best = ranked[0] ?? choices[0];
      if (best) {
        return {
          kind: 'defend',
          defendId: best.id,
          coverZone: best.coverZone,
        };
      }
    }
    const opts = victimDefendOptions(input.session.intent);
    const best =
      opts.slice().sort((a, b) => b.baseSuccess01 - a.baseSuccess01)[0] ??
      opts[0];
    return { kind: 'defend', defendId: best!.id };
  }
  if (chosenKind === 'resist') return { kind: 'resist' };
  if (chosenKind === 'respond') {
    const opts = listTouchPrepRespondOptions({
      willToResist: will,
      fear,
      victimArousal: input.session.victimArousal.arousal,
      bond: input.bond,
      aggressorAllegiance: input.aggressor.unit.allegiance,
    }).filter((o) => o.available);
    // Prefer contest when will high; yield/invite when fear or appetite lean.
    const ranked = opts.slice().sort((a, b) => {
      const score = (id: TouchPrepRespondId) => {
        if (id === 'strongResist') return will >= 0.55 ? 9 : 0;
        if (id === 'weakResist') return 7;
        if (id === 'eagerAcceptance') return appetiteAccommodateMult > 1.05 ? 8 : 3;
        if (id === 'cautiousInvitation') return 5;
        if (id === 'fearfullyYield') return fear01 > 0.55 ? 8 : 2;
        if (id === 'shamefullyYield') return 4;
        if (id === 'reluctantlyYield') return 3;
        return 1;
      };
      return score(b.id) - score(a.id);
    });
    const pick = ranked[0] ?? opts[0];
    if (pick) return { kind: 'respond', responseId: pick.id };
    return { kind: 'resist' };
  }
  if (chosenKind === 'attack') {
    const opts = listVictimAttackOptions({
      intent: input.session.intent,
      victimSex: input.victim.unit.sex,
      aggressorSex: input.aggressor.unit.sex,
      aggressorMount: input.session.aggressorMount,
      aggressorPenisExposed:
        !!input.session.aggressorGenitalExposed ||
        isFighterGroinExposed(input.aggressor),
      bodyPresentation: input.session.bodyPresentation,
      aggressorStance: input.session.aggressorStance,
    });
    const best =
      opts.slice().sort((a, b) => b.baseSuccess01 - a.baseSuccess01)[0] ??
      opts[0];
    const target =
      best && best.selectableTargets.length > 0
        ? best.selectableTargets[
            Math.floor(rng() * best.selectableTargets.length)
          ]
        : undefined;
    return { kind: 'attack', attackId: best!.id, target };
  }
  if (chosenKind === 'accommodate') return { kind: 'accommodate' };
  if (chosenKind === 'influence') {
    const choices = influenceChoicesForSession(input.session);
    const chosen =
      choices[Math.floor(rng() * Math.max(1, choices.length))] ??
      choices[0] ??
      input.session.intent;
    return { kind: 'influence', chosen };
  }
  return {
    kind: 'doNothing',
    flavor:
      avail.find((o) => o.id === 'doNothing')?.doNothingFlavor ??
      pickDoNothingFlavor({
        session: input.session,
        victim: input.victim,
      }),
  };
}

/** Simulate struggle QTE hits for an NPC victim (no overlay). */
export function rollNpcStruggleHits(input: {
  will: number;
  victim: FighterState;
  aggressor: FighterState;
  rng?: () => number;
}): { hitCount: number; totalBeats: number } {
  const t = COMBAT_TUNING.combatLewd;
  const rng = input.rng ?? Math.random;
  const totalBeats = t.struggleBeats;
  const gap =
    physicalProwess01(input.victim) - physicalProwess01(input.aggressor);
  const expected =
    input.will * t.npcVictimStruggleHitWillScale * totalBeats + gap * 1.2;
  let hits = 0;
  for (let i = 0; i < totalBeats; i++) {
    const p = Math.max(
      0.08,
      Math.min(0.92, expected / totalBeats + (rng() - 0.5) * 0.15)
    );
    if (rng() < p) hits += 1;
  }
  return { hitCount: hits, totalBeats };
}

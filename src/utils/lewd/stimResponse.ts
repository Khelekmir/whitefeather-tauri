/**
 * Performative stim responses: Action / Motion / Voice for the recipient.
 * Drivers from arousal, partner interest, act interest → valence × intensity.
 *
 * Out-of-range protest is a gradient: shortfall × act intimacy, amplified by
 * mind distress — a barely-short chaste kiss stays mild; deep sex far past the
 * gate with high mind distress escalates.
 *
 * F→F without native attraction uses teaseClose / teaseDistant voice overlays
 * (playful reluctance vs surprise; confused→snappy vs rebuff).
 *
 * Expression frame (private vs discreetAudience) remaps presentation only —
 * same drivers / felt heat, different struggle-to-hide vs raw need voice.
 *
 * Intensity bands + edge voice lift are keyed to measured A/E (tip mid-40s A,
 * tip edge from ~22, ♀ afterglow ~40, ♂ ~22) — see LEWD_TUNING.stimResponse.
 */

import type { Unit as DetailedUnit } from '../../types/characters';
import {
  lexiconEntriesFor,
  type StimIntensityBand,
  type StimResponseLexiconEntry,
  type StimValenceBand,
} from '../../data/lewd/stimResponseLexicon';
import {
  teaseOverlayEntries,
  type StimOrientationFrame,
} from '../../data/lewd/stimResponseTeaseLexicon';
import {
  expressionOverlayEntries,
  type StimExpressionFrame,
} from '../../data/lewd/stimResponseExpressionLexicon';
import {
  bondFromEdge,
  socialMultFromBond,
} from './intimacyBond';
import type { EncounterArousalState } from './encounterArousal';
import type { ResolvedChannel } from './lewdChannels';
import { getLewdBit } from './lewdCatalogAccess';
import { LEWD_TUNING as T } from './lewdTuning';
import { hasNativeAttractionToward } from '../social/orientationDesire';
import {
  getEdge,
  type RelationshipGraph,
} from '../social/relationshipState';

export type { StimOrientationFrame, StimExpressionFrame };

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

export type StimProtestTier =
  | 'none'
  | 'mild'
  | 'mid'
  | 'major'
  | 'grievous';

export interface StimResponseDrivers {
  arousal01: number;
  partner01: number;
  act01: number;
  valence01: number;
  intensity01: number;
  /** 0–1 out-of-range protest severity (shortfall × act depth × mind). */
  protest01: number;
  /** How intimate the act is (action + target), 0–1. */
  actDepth01: number;
  /** Normalized arousal gate shortfall (0 if ready). */
  arousalShortfall01: number;
  /** 1 when intimacy/trust gate failed. */
  intimacyShortfall01: number;
}

export interface StimResponsePacket {
  subjectId: string;
  subjectName: string;
  partnerName: string;
  action: string;
  motion: string;
  voice: string;
  drivers: StimResponseDrivers;
  valenceBand: StimValenceBand;
  intensityBand: StimIntensityBand;
  protestTier: StimProtestTier;
  /** F→F resistant framing, or sapphicOpen / default. */
  orientationFrame: StimOrientationFrame;
  /** Social privacy presentation (private vs hide-from-audience). */
  expressionFrame: StimExpressionFrame;
  entryId: string;
}

/** Trust/affection floors for “close comrade” teasing (warm without flags). */
export const TEASE_CLOSE_TRUST = 55;
export const TEASE_CLOSE_AFFECTION = 50;

export function resolveOrientationFrame(
  recipient: DetailedUnit,
  proactive: DetailedUnit,
  relationships?: RelationshipGraph
): StimOrientationFrame {
  if (recipient.sex !== 'F' || proactive.sex !== 'F') return 'sapphicOpen';
  if (hasNativeAttractionToward(recipient, proactive)) return 'sapphicOpen';
  const edge = relationships
    ? getEdge(relationships, recipient.id, proactive.id)
    : null;
  const trust = edge?.longTerm.trust ?? 0;
  const aff = edge?.longTerm.affection ?? 0;
  if (trust >= TEASE_CLOSE_TRUST && aff >= TEASE_CLOSE_AFFECTION) {
    return 'teaseClose';
  }
  return 'teaseDistant';
}

/**
 * Embarrassment chip for F→F teasing beats (emotion weather).
 * Scaled by act depth; larger when the gate failed (violation flush).
 */
export function teaseEmbarrassmentDelta(
  frame: StimOrientationFrame,
  actDepth01: number,
  intimacyAllowed: boolean
): number {
  if (frame === 'sapphicOpen') return 0;
  if (actDepth01 < 0.28) return 0;
  const base = 2.5 + actDepth01 * 6;
  const violationBump = intimacyAllowed ? 1 : 1.55;
  const closeMult = frame === 'teaseClose' ? 1.15 : 0.95;
  return Math.round(base * violationBump * closeMult * 10) / 10;
}

export interface BuildStimResponseInput {
  recipient: DetailedUnit;
  proactive: DetailedUnit;
  /** Post-beat recipient encounter meters. */
  encounter: EncounterArousalState;
  primary: ResolvedChannel;
  merge: {
    arousalSoftUnready: boolean;
    arousalHardBlocked: boolean;
    intimacyAllowed: boolean;
    overstep: boolean;
    overstepSeverity: number;
    psychQuality: number;
    /** Gate demand for the beat (merge max). */
    arousalRequired: number;
    /** Meter + afterglow credit used by the readiness gate. */
    arousalEffectiveForGate: number;
    intimacyRequired: number;
  };
  relationships?: RelationshipGraph;
  /** Stable salt for lexicon rotation (Lab step, smoke seed). */
  pickSalt?: number;
  /**
   * Situational presentation. Default private (raw / secluded).
   * discreetAudience = struggle to hide heat around others.
   */
  expressionFrame?: StimExpressionFrame;
}

export function valenceBandFrom01(v: number): StimValenceBand {
  if (v < 0.28) return 'reject';
  if (v < 0.45) return 'endure';
  if (v < 0.72) return 'accept';
  return 'seek';
}

export function intensityBandFrom01(i: number): StimIntensityBand {
  const B = T.stimResponse.intensityBands;
  if (i < B.lowBelow) return 'low';
  if (i < B.midBelow) return 'mid';
  if (i < B.highBelow) return 'high';
  return 'peak';
}

/**
 * Tip-zone edge → voice arousal lift (0–maxAdd).
 * Replaces the dead E≥70 boost; urgency starts near minEdge.
 */
export function edgeVoiceLift01(edge: number): number {
  const L = T.stimResponse.edgeVoiceLift;
  const span = Math.max(1e-6, L.full - L.onset);
  const t = Math.max(0, Math.min(1, (edge - L.onset) / span));
  return L.maxAdd * t;
}

export function protestTierFrom01(p: number): StimProtestTier {
  if (p < 0.06) return 'none';
  if (p < 0.28) return 'mild';
  if (p < 0.52) return 'mid';
  if (p < 0.78) return 'major';
  return 'grievous';
}

/** Catalog intimacy → 0–1 depth (kiss ~0.35, deep genital ~0.85+). */
export function actDepth01FromChannel(
  primary: ResolvedChannel,
  recipientSex: 'M' | 'F'
): number {
  const actionInt = primary.action.intimacy ?? 3;
  const targetInt =
    getLewdBit(recipientSex, primary.channel.targetPart)?.intimacy ?? 3;
  return clamp01((actionInt * 0.55 + targetInt * 0.45) / 10);
}

/**
 * How far short of the arousal gate, relative to what the act asked for.
 * Barely inside soft-unready → small; hard-unready on a high-required act → large.
 */
export function arousalShortfall01(
  required: number,
  effective: number,
  hardBlocked: boolean
): number {
  if (!(required > 0.5)) return 0;
  const shortPts = Math.max(0, required - effective);
  if (shortPts <= 0) return 0;
  // Relative to the demand so a 3pt miss on a 12-req kiss stays mild;
  // a 40pt miss on a 65-req penetration saturates.
  const denom = Math.max(10, required * 0.9);
  let s = clamp01(shortPts / denom);
  if (hardBlocked) s = Math.max(s, 0.55);
  return s;
}

export function computeGateProtest(opts: {
  actDepth01: number;
  arousalShortfall01: number;
  intimacyShortfall01: number;
  overstepSeverity01: number;
  mindDistress01: number;
}): {
  protest01: number;
  protestTier: StimProtestTier;
} {
  const {
    actDepth01,
    arousalShortfall01: aShort,
    intimacyShortfall01: iShort,
    overstepSeverity01,
    mindDistress01,
  } = opts;

  // Raw gate pressure before act-depth dampening.
  const shortfallMix = clamp01(
    aShort * 0.62 + iShort * 0.55 + overstepSeverity01 * 0.38
  );
  if (shortfallMix < 0.01) {
    return { protest01: 0, protestTier: 'none' };
  }

  // Light / non-erogenous acts strongly dampen protest; deep acts keep most of it.
  const depthFactor = 0.18 + 0.82 * actDepth01;
  let protest01 = shortfallMix * depthFactor;

  // Mind distress amplifies protests; calm mind keeps barely-short acts soft.
  protest01 *= 0.48 + 0.95 * mindDistress01;
  // Residual mind sting when any gate is active.
  protest01 += mindDistress01 * 0.1 * shortfallMix;

  protest01 = clamp01(protest01);
  return { protest01, protestTier: protestTierFrom01(protest01) };
}

export function computeStimResponseDrivers(
  input: BuildStimResponseInput
): StimResponseDrivers {
  const { recipient, proactive, encounter, primary, merge, relationships } =
    input;

  let arousal01 = clamp01(encounter.arousal / 100);
  // Tip-zone edge urgency (onset ~18 → full ~42); E≥70 never fired in practice.
  arousal01 = clamp01(arousal01 + edgeVoiceLift01(encounter.edge));

  let partner01 = 0.35;
  if (relationships) {
    const edge = getEdge(relationships, recipient.id, proactive.id);
    if (edge) {
      const bond = bondFromEdge(edge);
      const social = clamp01(socialMultFromBond(bond));
      partner01 = clamp01(
        (edge.longTerm.desire / 100) * 0.45 +
          (edge.shortTerm.desireHeat / 100) * 0.25 +
          (edge.longTerm.affection / 100) * 0.2 +
          social * 0.1
      );
    }
  }

  const lustInterest = Math.max(
    0.2,
    (recipient.lewdStats.dynamic.lust || 40) / 50
  );
  const pref01 = clamp01(primary.preference / 10);
  const match01 = clamp01(primary.stimulation.intensityMatch);
  const act01 = clamp01(0.5 * pref01 + 0.35 * match01 + 0.15 * lustInterest);

  const psychD = clamp01((encounter.discomfortPsych ?? 0) / 100);
  const physD = clamp01((encounter.discomfortPhys ?? 0) / 100);

  const actDepth01 = actDepth01FromChannel(primary, recipient.sex);
  const aShort = arousalShortfall01(
    merge.arousalRequired,
    merge.arousalEffectiveForGate,
    merge.arousalHardBlocked
  );
  // Intimacy/trust block: full shortfall, stronger when partner interest is low
  // (stranger / unattracted) so intimate acts still draw hard rejection.
  let iShort = 0;
  if (!merge.intimacyAllowed) {
    iShort = clamp01(0.72 + 0.28 * (1 - partner01));
  }
  const overSev = merge.overstep ? clamp01(merge.overstepSeverity) : 0;
  let { protest01 } = computeGateProtest({
    actDepth01,
    arousalShortfall01: aShort,
    intimacyShortfall01: iShort,
    overstepSeverity01: overSev,
    mindDistress01: psychD,
  });
  if (!merge.intimacyAllowed && partner01 < 0.35 && actDepth01 >= 0.4) {
    protest01 = clamp01(
      protest01 + (0.35 - partner01) * 0.7 * actDepth01
    );
  }

  let valence01 = 0.55;
  valence01 += (clamp01(merge.psychQuality) - 0.5) * 0.35;
  valence01 += (partner01 - 0.4) * 0.2;
  valence01 += (act01 - 0.4) * 0.1;
  // Gradient protest replaces flat softUnready / intimacy / overstep chops.
  valence01 -= protest01 * 0.62;
  valence01 -= psychD * 0.22;
  valence01 -= physD * 0.2;
  valence01 = clamp01(valence01);

  // When protesting, voice intensity tracks protest severity (mild → low band).
  // Otherwise arousal-led blend; act share gated by arousal so cold matched
  // acts stay low/mid (clarity / early climb) while tip still reaches peak.
  const Blend = T.stimResponse.intensityBlend;
  const actGate =
    Blend.actArousalFloor + (1 - Blend.actArousalFloor) * arousal01;
  const intensity01 =
    protest01 >= 0.06
      ? clamp01(0.12 + protest01 * 0.88)
      : clamp01(
          arousal01 * Blend.arousal + act01 * actGate * Blend.act
        );

  return {
    arousal01,
    partner01,
    act01,
    valence01,
    intensity01,
    protest01,
    actDepth01,
    arousalShortfall01: aShort,
    intimacyShortfall01: iShort,
  };
}

function hashPick(salt: number, n: number): number {
  if (n <= 1) return 0;
  const x = Math.imul(salt ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  return x % n;
}

export function pickStimResponseEntry(
  valence: StimValenceBand,
  intensity: StimIntensityBand,
  pickSalt = 0,
  orientationFrame: StimOrientationFrame = 'sapphicOpen',
  expressionFrame: StimExpressionFrame = 'private'
): StimResponseLexiconEntry {
  // Discreet presentation first — same heat, stifled lines.
  let pool: StimResponseLexiconEntry[] = [];
  if (expressionFrame === 'discreetAudience') {
    pool = expressionOverlayEntries(expressionFrame, valence, intensity);
  }
  if (pool.length < 1) {
    if (orientationFrame === 'teaseClose' || orientationFrame === 'teaseDistant') {
      pool = teaseOverlayEntries(orientationFrame, valence, intensity);
    }
  }
  if (pool.length < 1) {
    // Tease frames: never use hungry seek banks.
    const v =
      orientationFrame !== 'sapphicOpen' && valence === 'seek'
        ? 'accept'
        : valence;
    pool = lexiconEntriesFor(v, intensity);
  }
  if (pool.length === 0) {
    return {
      id: 'fallback',
      action: 'stays with the touch',
      motion: 'breath changes',
      voice: '…',
    };
  }
  return pool[hashPick(pickSalt, pool.length)]!;
}

export function buildStimResponse(
  input: BuildStimResponseInput
): StimResponsePacket | null {
  if (input.primary.clothingBlocked) return null;

  const orientationFrame = resolveOrientationFrame(
    input.recipient,
    input.proactive,
    input.relationships
  );
  const expressionFrame: StimExpressionFrame =
    input.expressionFrame ?? 'private';

  const drivers = computeStimResponseDrivers(input);
  // Resistant F→F: pull valence slightly off “seek” hunger toward reluctance.
  let valence01 = drivers.valence01;
  if (orientationFrame === 'teaseClose') {
    valence01 = clamp01(valence01 - 0.08 - drivers.protest01 * 0.05);
  } else if (orientationFrame === 'teaseDistant') {
    valence01 = clamp01(valence01 - 0.06 - drivers.protest01 * 0.08);
  }
  drivers.valence01 = valence01;

  let valenceBand = valenceBandFrom01(valence01);
  if (
    (orientationFrame === 'teaseClose' || orientationFrame === 'teaseDistant') &&
    valenceBand === 'seek'
  ) {
    valenceBand = 'accept';
  }
  const intensityBand = intensityBandFrom01(drivers.intensity01);
  const protestTier = protestTierFrom01(drivers.protest01);
  const salt =
    (input.pickSalt ?? 0) +
    Math.floor(input.encounter.arousal) * 3 +
    Math.floor(drivers.valence01 * 100) +
    Math.floor(drivers.protest01 * 40) +
    (expressionFrame === 'discreetAudience' ? 11 : 0);
  const entry = pickStimResponseEntry(
    valenceBand,
    intensityBand,
    salt,
    orientationFrame,
    expressionFrame
  );

  return {
    subjectId: input.recipient.id,
    subjectName: input.recipient.name,
    partnerName: input.proactive.name,
    action: entry.action,
    motion: entry.motion,
    voice: entry.voice,
    drivers,
    valenceBand,
    intensityBand,
    protestTier,
    orientationFrame,
    expressionFrame,
    entryId: entry.id,
  };
}

/** One-line Lab / smoke summary. */
export function formatStimResponseLog(p: StimResponsePacket): string {
  const protest =
    p.protestTier !== 'none' ? ` protest:${p.protestTier}` : '';
  const frame =
    p.orientationFrame !== 'sapphicOpen' ? ` ${p.orientationFrame}` : '';
  const expr =
    p.expressionFrame === 'discreetAudience' ? ' expr:discreet' : '';
  return (
    `response · ${p.subjectName} [${p.valenceBand}/${p.intensityBand}${protest}${frame}${expr}] ` +
    `action: ${p.action} · motion: ${p.motion} · voice: ${p.voice}`
  );
}

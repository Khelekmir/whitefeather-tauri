/**
 * Synthesized victim stim overlay for combat-lewd approaches.
 *
 * Compiles drivers across all prongs/channels into one psych / phys /
 * discomfort / surprise nudge, then one AMV line (never two opposing verdicts).
 *
 * Forced is the default frame. Conflicted covers half-afraid / half-excited
 * (berserk aggressor + rising victim A). Loathing / terror cover deep fear
 * and hate. Cruel deny stays frustration — never claims she loved the act.
 */
import type { Unit as DetailedUnit } from '../../types/characters';
import {
  combatApproachStyle,
  type CombatApproachStyleStub,
  type CombatApproachTag,
} from '../../data/combat/combatLewdApproaches';
import {
  combatApproachOverlayEntries,
  type CombatApproachOverlayEntry,
  type CombatApproachOverlayTone,
} from '../../data/combat/combatLewdApproachOverlayLexicon';
import { lewdProtestReadMult } from '../lewd/dispositionLewd';
import type { EncounterArousalState } from '../lewd/encounterArousal';
import type { BondSnapshot } from '../lewd/intimacyBond';
import type { LewdChannel } from '../lewd/lewdChannels';
import {
  isColdOrHostileBond,
  isTrustedBond,
  readVictimFear,
} from './combatLewdWill';

export type { CombatApproachOverlayTone };

export interface CombatApproachOverlayDrivers {
  /** Weighted erogenous feel from prongs (0–1). */
  erogenous01: number;
  /** Physical / digital discomfort (0–1). */
  discomfort01: number;
  /** Surprise spike — sudden anal / deny twist (0–1). */
  surprise01: number;
  /** Victim fear 0–1. */
  fear01: number;
  /** Encounter arousal 0–1. */
  arousal01: number;
  /** How forced / unwanted the frame still feels (0–1). */
  protest01: number;
}

export interface CombatApproachOverlayPacket {
  tone: CombatApproachOverlayTone;
  hitch: boolean;
  drivers: CombatApproachOverlayDrivers;
  action: string;
  motion: string;
  voice: string;
  /** Single composed prose line for narrative / log. */
  prose: string;
  entryId: string;
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function hashPick(salt: number, len: number): number {
  if (len <= 1) return 0;
  let x = (salt | 0) * 1664525 + 1013904223;
  x = (x >>> 0) % len;
  return x;
}

/** Tag → driver nudges from style catalog. */
function tagDriverNudge(tags: readonly CombatApproachTag[]): {
  erogenous: number;
  discomfort: number;
  surprise: number;
  deny: boolean;
  cruel: boolean;
} {
  let erogenous = 0;
  let discomfort = 0;
  let surprise = 0;
  let deny = false;
  let cruel = false;
  for (const t of tags) {
    switch (t) {
      case 'clitFocus':
      case 'deepTongue':
      case 'hungry':
      case 'thrust':
      case 'grind':
      case 'reachAround':
        erogenous += 0.12;
        break;
      case 'gentle':
      case 'teasing':
      case 'shallow':
        erogenous += 0.06;
        break;
      case 'digitalV':
        erogenous += 0.1;
        discomfort += 0.04;
        break;
      case 'digitalA':
      case 'surpriseAnal':
        erogenous += 0.08;
        discomfort += 0.28;
        surprise += t === 'surpriseAnal' ? 0.45 : 0.22;
        break;
      case 'dryRisk':
        discomfort += 0.32;
        break;
      case 'teeth':
      case 'wristPin':
        discomfort += 0.14;
        break;
      case 'cruel':
        cruel = true;
        discomfort += 0.1;
        break;
      case 'deny':
      case 'clitAvoid':
        deny = true;
        erogenous -= 0.08;
        break;
      default:
        break;
    }
  }
  return {
    erogenous: clamp01(erogenous),
    discomfort: clamp01(discomfort),
    surprise: clamp01(surprise),
    deny,
    cruel,
  };
}

/** Channel locus heuristics when tags are thin. */
function channelDriverNudge(channels: readonly LewdChannel[]): {
  erogenous: number;
  discomfort: number;
} {
  let erogenous = 0;
  let discomfort = 0;
  const n = Math.max(1, channels.length);
  for (const ch of channels) {
    const i = Math.max(1, Math.min(10, ch.intensity ?? 5)) / 10;
    const target = (ch.targetPart || '').toLowerCase();
    const action = (ch.actionId || '').toLowerCase();
    if (
      /clitoris|labia|mons|nipple|vagina|penis|glans/.test(target) ||
      /lick|suck|thrust|grind|rub|finger/.test(action)
    ) {
      erogenous += (0.15 + i * 0.2) / n;
    }
    if (/anus|rectum|throat/.test(target) || /fingerprobe|nibble|pull/.test(action)) {
      discomfort += (0.12 + i * 0.15) / n;
    }
  }
  return {
    erogenous: clamp01(erogenous),
    discomfort: clamp01(discomfort),
  };
}

export function compileApproachOverlayDrivers(input: {
  style: CombatApproachStyleStub;
  channels: readonly LewdChannel[];
  victim: DetailedUnit;
  victimArousal: EncounterArousalState;
  bond?: BondSnapshot | null;
  trustedAccommodate?: boolean;
  aggressorBerserk?: boolean;
  aggressorIsEnemy?: boolean;
}): CombatApproachOverlayDrivers & {
  deny: boolean;
  cruel: boolean;
  coldOrEnemy: boolean;
} {
  const tag = tagDriverNudge(input.style.tags);
  const ch = channelDriverNudge(input.channels);
  const intensity =
    input.channels.reduce((s, c) => s + (c.intensity ?? 5), 0) /
    Math.max(1, input.channels.length) /
    10;
  const erogenous01 = clamp01(
    tag.erogenous * 0.6 + ch.erogenous * 0.55 + intensity * 0.22
  );
  const discomfort01 = clamp01(
    tag.discomfort * 0.65 + ch.discomfort * 0.35 + (tag.cruel ? 0.08 : 0)
  );
  const surprise01 = tag.surprise;
  const fear01 = clamp01(readVictimFear(input.victim) / 100);
  const arousal01 = clamp01(input.victimArousal.arousal / 100);
  const coldOrEnemy =
    !!input.aggressorIsEnemy ||
    (!!input.bond && isColdOrHostileBond(input.bond));
  const trusted =
    !!input.trustedAccommodate ||
    (!!input.bond && isTrustedBond(input.bond));

  // Forced frame protest: high when cold/enemy or high fear; softens with
  // trusted accommodate and rising arousal (conflicted path still keeps some).
  let protest01 = 0.42;
  protest01 += fear01 * 0.35;
  if (coldOrEnemy) protest01 += 0.22;
  if (trusted) protest01 -= 0.28;
  if (input.trustedAccommodate) protest01 -= 0.12;
  protest01 -= arousal01 * 0.18;
  if (tag.deny) protest01 += 0.12;
  if (tag.cruel) protest01 += 0.08;
  // Berserk trusted partner: fear may stay up while body heats — keep protest
  // mid so conflicted can win over pure endure/terror.
  if (input.aggressorBerserk && trusted && arousal01 >= 0.28) {
    protest01 = clamp01(protest01 * 0.85);
  }
  protest01 = clamp01(protest01 * lewdProtestReadMult(input.victim));

  return {
    erogenous01,
    discomfort01,
    surprise01,
    fear01,
    arousal01,
    protest01,
    deny: tag.deny,
    cruel: tag.cruel,
    coldOrEnemy,
  };
}

/**
 * Pick tone from compiled drivers.
 * Priority: terror → loathing → cruelFrustration → conflicted → reluctantHeat → endure.
 * Extreme fear freezes (terror) before hate-voice (loathing).
 */
export function pickApproachOverlayTone(
  d: CombatApproachOverlayDrivers & {
    deny: boolean;
    cruel: boolean;
    coldOrEnemy: boolean;
  }
): CombatApproachOverlayTone {
  // Pure terror: extreme fear, little heat — freeze / plead.
  if (d.fear01 >= 0.72 && d.arousal01 < 0.32) {
    return 'terror';
  }
  if (d.fear01 >= 0.62 && d.protest01 >= 0.7 && d.arousal01 < 0.28) {
    return 'terror';
  }
  // Deep dislike / cold-enemy with room for anger (not total freeze).
  if (
    d.coldOrEnemy &&
    d.fear01 >= 0.4 &&
    d.fear01 < 0.72 &&
    d.arousal01 < 0.38 &&
    d.erogenous01 < 0.55
  ) {
    return 'loathing';
  }
  // Cruel deny: frustration without claiming pleasure.
  if (d.deny && d.erogenous01 < 0.42) {
    return 'cruelFrustration';
  }
  if (d.deny && d.cruel && d.arousal01 >= 0.35 && d.erogenous01 < 0.5) {
    return 'cruelFrustration';
  }
  // Half-afraid, half-excited.
  if (
    d.fear01 >= 0.28 &&
    d.fear01 <= 0.75 &&
    d.arousal01 >= 0.32 &&
    d.erogenous01 >= 0.22
  ) {
    return 'conflicted';
  }
  // Forced but body answering.
  if (
    d.arousal01 >= 0.4 &&
    d.erogenous01 >= 0.32 &&
    d.fear01 < 0.45 &&
    d.protest01 < 0.55
  ) {
    return 'reluctantHeat';
  }
  return 'endure';
}

/** Hitch when pleasure is real and digitalA / surprise discomfort bites. */
export function approachOverlayWantsHitch(
  d: CombatApproachOverlayDrivers,
  tone: CombatApproachOverlayTone
): boolean {
  if (tone === 'loathing' || tone === 'terror' || tone === 'cruelFrustration') {
    return false;
  }
  // Only tones that authored hitch lines (or conflicted / heat / endure with hitch fields).
  if (
    tone !== 'conflicted' &&
    tone !== 'reluctantHeat' &&
    tone !== 'endure'
  ) {
    return false;
  }
  return (
    d.erogenous01 >= 0.3 &&
    d.discomfort01 >= 0.28 &&
    (d.surprise01 >= 0.2 || d.discomfort01 >= 0.4)
  );
}

function formatOverlayProse(
  victimName: string,
  entry: CombatApproachOverlayEntry,
  hitch: boolean
): string {
  const motion = hitch && entry.hitchMotion ? entry.hitchMotion : entry.motion;
  const voice = hitch && entry.hitchVoice ? entry.hitchVoice : entry.voice;
  return `${victimName} ${entry.action}; ${motion}. ${voice}`;
}

export function synthesizeCombatApproachVictimOverlay(input: {
  styleId: string;
  channels: readonly LewdChannel[];
  victim: DetailedUnit;
  victimArousal: EncounterArousalState;
  bond?: BondSnapshot | null;
  trustedAccommodate?: boolean;
  aggressorBerserk?: boolean;
  aggressorIsEnemy?: boolean;
  pickSalt?: number;
}): CombatApproachOverlayPacket | null {
  const style = combatApproachStyle(input.styleId);
  if (!style) return null;

  const compiled = compileApproachOverlayDrivers({
    style,
    channels: input.channels,
    victim: input.victim,
    victimArousal: input.victimArousal,
    bond: input.bond,
    trustedAccommodate: input.trustedAccommodate,
    aggressorBerserk: input.aggressorBerserk,
    aggressorIsEnemy: input.aggressorIsEnemy,
  });
  const tone = pickApproachOverlayTone(compiled);
  const hitch = approachOverlayWantsHitch(compiled, tone);
  const pool = combatApproachOverlayEntries(tone);
  if (pool.length === 0) return null;

  const salt =
    (input.pickSalt ?? 0) +
    Math.floor(compiled.arousal01 * 100) +
    Math.floor(compiled.fear01 * 80) +
    Math.floor(compiled.erogenous01 * 60) +
    (hitch ? 17 : 0) +
    style.id.length * 3;
  const entry = pool[hashPick(salt, pool.length)]!;
  const drivers: CombatApproachOverlayDrivers = {
    erogenous01: compiled.erogenous01,
    discomfort01: compiled.discomfort01,
    surprise01: compiled.surprise01,
    fear01: compiled.fear01,
    arousal01: compiled.arousal01,
    protest01: compiled.protest01,
  };
  const prose = formatOverlayProse(input.victim.name, entry, hitch);

  return {
    tone,
    hitch,
    drivers,
    action: entry.action,
    motion: hitch && entry.hitchMotion ? entry.hitchMotion : entry.motion,
    voice: hitch && entry.hitchVoice ? entry.hitchVoice : entry.voice,
    prose,
    entryId: entry.id,
  };
}

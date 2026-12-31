/**
 * Friction → orificeSlick spend (kind-weighted, amount-proportional).
 * Sites: vagina | anus | cleavage | thighGap
 * (mouth skipped — saliva renews constantly).
 *
 * Intercrural: thighGap film + optional panty wick (saturated gusset while
 * crotch cloth remains) or bare-vagina weep when underwear is clear.
 */

import type { Unit as DetailedUnit } from '../../types/characters';
import type { Item } from '../../types/items';
import type { LewdChannel } from './lewdChannels';
import { LEWD_TUNING as T } from './lewdTuning';
import {
  isInsertAction,
  isProbeAction,
  isTeaseAction,
} from './insertableSize';
import { orificeFamilyFromTarget } from './orificePlayState';
import {
  addOrificeSlickLayer,
  blendOrificeSlick,
  spendOrificeSlickFriction,
  type OrificeId,
  type OrificeSlickById,
} from './orificeSlick';
import {
  getEquippedItem,
  normalizeSoilBag,
  soilBagForRegion,
  soilIntensity,
} from './fluidSoil';
import { describeUnderwearWetness } from './undergarmentWetnessFlavor';

export type FrictionTier =
  | 'tease'
  | 'probe'
  | 'insert'
  | 'mammary'
  | 'intercrural'
  | 'surfaceFrot';

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function setOrificeSlick(
  unit: DetailedUnit,
  slick: OrificeSlickById
): DetailedUnit {
  return {
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      dynamic: {
        ...unit.lewdStats.dynamic,
        orificeSlick: slick,
      },
    },
  };
}

/** Map target (or thigh actor context) → slick site. */
export function slickSiteFromTarget(targetPart: string): OrificeId | null {
  const family = orificeFamilyFromTarget(targetPart);
  if (family === 'vagina') return 'vagina';
  if (family === 'anal') return 'anus';
  if (family === 'mouth') return 'mouth';
  if (
    targetPart === 'breast' ||
    targetPart === 'areola' ||
    targetPart === 'nipple' ||
    targetPart === 'sternum' ||
    targetPart === 'clavicle'
  ) {
    return 'cleavage';
  }
  if (
    targetPart === 'thighInner' ||
    targetPart === 'thighFront' ||
    targetPart === 'thighBack' ||
    targetPart === 'hip'
  ) {
    return 'thighGap';
  }
  return null;
}

export function frictionLoad01(input: {
  intensity: number;
  tier: FrictionTier;
  /** Extra mult (combat penetrate / mammary / intercrural). */
  mult?: number;
}): number {
  const F = T.frictionSpend;
  const intensity01 = clamp01(
    Math.max(0, input.intensity) / Math.max(1, F.intensityDivisor)
  );
  const curved = Math.pow(intensity01, F.intensityPower);
  const tier = F.tierMult[input.tier] ?? 0.5;
  const raw = curved * tier * (input.mult ?? 1);
  return Math.max(F.loadMin, Math.min(F.loadMax, raw));
}

function isPenisPart(part: string): boolean {
  return /^penis/i.test(part) || part === 'penisShaft';
}

function isThighPart(part: string): boolean {
  return (
    part === 'thighInner' ||
    part === 'thighFront' ||
    part === 'thighBack' ||
    part === 'hip' ||
    part === 'thighs'
  );
}

/** True when underwear still covers the crotch for intercrural wick. */
export function underwearCoversCrotch(
  unit: DetailedUnit,
  underwearItem?: Item | null
): boolean {
  const item =
    underwearItem === undefined
      ? getEquippedItem(unit, 'underwear')
      : underwearItem;
  if (!item) return false;
  if (item.garmentState?.macros?.crotchAside) return false;
  const groin = item.garmentState?.displace?.groin ?? 0;
  if (groin >= 0.55) return false;
  return true;
}

/**
 * Saturated panty gusset → thighGap (vaginalSecretion), or bare vagina weep
 * when crotch cloth is clear. Drains panty wet pool when wicking.
 */
export function transferIntercruralLubeToThighGap(input: {
  thighOwner: DetailedUnit;
  seconds: number;
  frictionLoad01: number;
  /** Combat live item; omit to use catalog getEquippedItem. */
  underwearItem?: Item | null;
}): {
  unit: DetailedUnit;
  transferred01: number;
  source: 'panty' | 'bareVagina' | null;
  note: string | null;
} {
  const W = T.frictionSpend.pantyWick;
  const seconds = Math.max(0, input.seconds);
  const load = Math.max(0, input.frictionLoad01);
  if (!(seconds > 0) || !(load > 1e-6) || input.thighOwner.sex !== 'F') {
    return {
      unit: input.thighOwner,
      transferred01: 0,
      source: null,
      note: null,
    };
  }

  const covered = underwearCoversCrotch(
    input.thighOwner,
    input.underwearItem
  );
  let unit = input.thighOwner;

  if (covered) {
    const item =
      input.underwearItem === undefined
        ? getEquippedItem(unit, 'underwear')
        : input.underwearItem;
    if (!item) {
      return { unit, transferred01: 0, source: null, note: null };
    }
    const wet = describeUnderwearWetness(unit);
    // Prefer live item bag when combat passes it (may diverge from catalog).
    const bag = normalizeSoilBag(soilBagForRegion(item, 'crotch'));
    const arousalScore =
      input.underwearItem != null
        ? soilIntensity(bag.arousalFluid) +
          soilIntensity(bag.vaginalDischarge) * 0.55
        : wet.arousalScore;
    if (arousalScore + 1e-6 < W.minArousalScore) {
      return { unit, transferred01: 0, source: null, note: null };
    }
    const sat01 = clamp01(
      (arousalScore - W.minArousalScore) /
        Math.max(1, W.fullArousalScore - W.minArousalScore)
    );
    const raw =
      W.transferPerSecAtFull * sat01 * load * seconds;
    const transferred01 = Math.min(W.perBeatCap01, raw);
    if (transferred01 < 0.001) {
      return { unit, transferred01: 0, source: null, note: null };
    }
    const prev = unit.lewdStats.dynamic.orificeSlick ?? {};
    const layers = addOrificeSlickLayer(
      prev.thighGap,
      'vaginalSecretion',
      transferred01
    );
    unit = setOrificeSlick(unit, { ...prev, thighGap: layers });

    // Drain wet arousal/discharge from the gusset (used-up damp).
    const drainPts = transferred01 * W.clothWetDrainPerAmount;
    let left = drainPts;
    const nextBag = { ...bag };
    const take = (kind: 'arousalFluid' | 'vaginalDischarge', share: number) => {
      if (left <= 1e-6) return;
      const row = nextBag[kind];
      const lose = Math.min(row.wet, left * share);
      nextBag[kind] = { ...row, wet: Math.max(0, row.wet - lose) };
      left -= lose;
    };
    take('arousalFluid', 1);
    take('vaginalDischarge', 1);
    item.lewdStats = {
      ...item.lewdStats,
      soiled: nextBag,
      soiledByRegion: {
        ...(item.lewdStats.soiledByRegion ?? {}),
        crotch: nextBag,
      },
    };

    return {
      unit,
      transferred01,
      source: 'panty',
      note: `panty wick +${(transferred01 * 100).toFixed(0)}% → thighGap`,
    };
  }

  // Bare crotch: weep a share of vagina orifice slick into the thigh gap.
  const prev = unit.lewdStats.dynamic.orificeSlick ?? {};
  const vagLayers = prev.vagina ?? [];
  const vaginaWet = blendOrificeSlick(vagLayers).wet01;
  if (vaginaWet < 0.04) {
    return { unit, transferred01: 0, source: null, note: null };
  }
  const weep = Math.min(
    W.bareVaginaWeepCap01,
    vaginaWet * 0.85,
    W.bareVaginaWeepPerSec * load * seconds * Math.min(1, vaginaWet)
  );
  if (weep < 0.001) {
    return { unit, transferred01: 0, source: null, note: null };
  }
  const keep = Math.max(0, 1 - weep / vaginaWet);
  const nextVagina = vagLayers
    .map((l) => ({ ...l, amount01: l.amount01 * keep }))
    .filter((l) => l.amount01 > 0.002);
  const thighLayers = addOrificeSlickLayer(
    prev.thighGap,
    'vaginalSecretion',
    weep
  );
  unit = setOrificeSlick(unit, {
    ...prev,
    vagina: nextVagina,
    thighGap: thighLayers,
  });
  return {
    unit,
    transferred01: weep,
    source: 'bareVagina',
    note: `bare weep +${(weep * 100).toFixed(0)}% → thighGap`,
  };
}

function tierForChannel(ch: LewdChannel): FrictionTier | null {
  if (ch.actionId === 'intercruralSqueeze') return 'intercrural';

  const site = slickSiteFromTarget(ch.targetPart);
  if (!site || site === 'mouth') return null;

  const penisActor = isPenisPart(ch.actorPart);

  if (site === 'cleavage') {
    if (penisActor || ch.actionId === 'frotMale' || ch.actionId === 'thrust') {
      return 'mammary';
    }
    return null;
  }

  if (site === 'thighGap') {
    if (
      penisActor ||
      ch.actionId === 'frotMale' ||
      ch.actionId === 'thrust' ||
      ch.actionId === 'grind'
    ) {
      return 'intercrural';
    }
    return null;
  }

  if (isInsertAction(ch.actionId) || ch.actionId === 'thrust') return 'insert';
  if (isProbeAction(ch.actionId)) return 'probe';
  if (penisActor && (ch.actionId === 'frotMale' || ch.actionId === 'grind')) {
    return site === 'vagina' || site === 'anus' ? 'surfaceFrot' : null;
  }
  if (isTeaseAction(ch.actionId)) return 'tease';
  return null;
}

/**
 * Which unit owns the thighs for an intercrural-style channel.
 * intercruralSqueeze: actor = thighs. Penis→thigh: recipient = thighs.
 */
export function thighOwnerRoleForChannel(
  ch: LewdChannel
): 'proactive' | 'recipient' | null {
  if (ch.actionId === 'intercruralSqueeze') return 'proactive';
  if (isThighPart(ch.targetPart) && isPenisPart(ch.actorPart)) {
    return 'recipient';
  }
  if (isThighPart(ch.actorPart) && isPenisPart(ch.targetPart)) {
    return 'proactive';
  }
  return null;
}

/**
 * Accumulate friction load per slick site from Lewd channels on the
 * **recipient** (non-intercrural thigh-owner cases). Intercrural thigh
 * ownership is handled in applyPartneredFrictionSpend.
 */
export function frictionLoadsFromChannels(
  channels: LewdChannel[]
): Map<OrificeId, number> {
  const loads = new Map<OrificeId, number>();
  for (const ch of channels) {
    if (thighOwnerRoleForChannel(ch)) continue; // handled with thigh owner
    const site = slickSiteFromTarget(ch.targetPart);
    const tier = tierForChannel(ch);
    if (!site || !tier || site === 'mouth') continue;
    const load = frictionLoad01({
      intensity: ch.intensity,
      tier,
    });
    loads.set(site, (loads.get(site) ?? 0) + load);
  }
  for (const [site, load] of loads) {
    loads.set(site, Math.min(T.frictionSpend.loadMax, load));
  }
  return loads;
}

export interface ApplyFrictionSpendResult {
  unit: DetailedUnit;
  spentByOrifice: Partial<Record<OrificeId, number>>;
  note: string | null;
}

/** Apply friction spend to one or more sites on a unit. */
export function applyFrictionSpendToUnit(
  unit: DetailedUnit,
  loads: Map<OrificeId, number>,
  seconds: number
): ApplyFrictionSpendResult {
  if (!(seconds > 0) || loads.size === 0) {
    return { unit, spentByOrifice: {}, note: null };
  }
  let next = unit;
  const spentByOrifice: Partial<Record<OrificeId, number>> = {};
  const bits: string[] = [];
  for (const [orifice, load] of loads) {
    if (!(load > 1e-6)) continue;
    const prev = next.lewdStats.dynamic.orificeSlick ?? {};
    const result = spendOrificeSlickFriction(prev[orifice], {
      seconds,
      frictionLoad01: load,
    });
    if (result.spent01 < 0.001) continue;
    spentByOrifice[orifice] = result.spent01;
    next = setOrificeSlick(next, { ...prev, [orifice]: result.layers });
    bits.push(
      `${orifice} −${(result.spent01 * 100).toFixed(0)}% (${(result.wetBefore * 100).toFixed(0)}→${(result.wetAfter * 100).toFixed(0)})`
    );
  }
  return {
    unit: next,
    spentByOrifice,
    note: bits.length ? `friction ${bits.join(' · ')}` : null,
  };
}

export function applyChannelFrictionSpend(
  unit: DetailedUnit,
  channels: LewdChannel[],
  holdSeconds: number
): ApplyFrictionSpendResult {
  return applyFrictionSpendToUnit(
    unit,
    frictionLoadsFromChannels(channels),
    Math.max(0.5, holdSeconds)
  );
}

export interface PartneredFrictionSpendResult {
  recipient: DetailedUnit;
  proactive: DetailedUnit;
  note: string | null;
}

/**
 * Full partnered friction: orifice/cleavage on recipient, intercrural on the
 * thigh owner (with panty wick / bare weep before spend).
 */
export function applyPartneredFrictionSpend(input: {
  recipient: DetailedUnit;
  proactive: DetailedUnit;
  channels: LewdChannel[];
  holdSeconds: number;
  /** Combat live underwear on the thigh owner. */
  thighOwnerUnderwear?: Item | null;
}): PartneredFrictionSpendResult {
  const seconds = Math.max(0.5, input.holdSeconds);
  let recipient = input.recipient;
  let proactive = input.proactive;
  const notes: string[] = [];

  // Intercrural channels → thigh owner film + wick, then spend.
  const thighLoads = new Map<'proactive' | 'recipient', number>();
  for (const ch of input.channels) {
    const role = thighOwnerRoleForChannel(ch);
    if (!role) continue;
    const load = frictionLoad01({
      intensity: ch.intensity,
      tier: 'intercrural',
    });
    thighLoads.set(role, (thighLoads.get(role) ?? 0) + load);
  }
  for (const [role, rawLoad] of thighLoads) {
    const load = Math.min(T.frictionSpend.loadMax, rawLoad);
    let owner = role === 'proactive' ? proactive : recipient;
    const wick = transferIntercruralLubeToThighGap({
      thighOwner: owner,
      seconds,
      frictionLoad01: load,
      underwearItem: input.thighOwnerUnderwear,
    });
    owner = wick.unit;
    if (wick.note) notes.push(wick.note);
    const spend = applyFrictionSpendToUnit(
      owner,
      new Map([['thighGap', load]]),
      seconds
    );
    owner = spend.unit;
    if (spend.note) notes.push(spend.note);
    if (role === 'proactive') proactive = owner;
    else recipient = owner;
  }

  // Other friction sites on the recipient.
  const other = applyChannelFrictionSpend(
    recipient,
    input.channels,
    seconds
  );
  recipient = other.unit;
  if (other.note) notes.push(other.note);

  return {
    recipient,
    proactive,
    note: notes.length ? notes.join(' · ') : null,
  };
}

/** Soft quality mult when cleavage film is below readiness (mammary). */
export function cleavageFilmQualityMult(unit: DetailedUnit): number {
  const F = T.frictionSpend;
  const blend = blendOrificeSlick(unit.lewdStats.dynamic.orificeSlick?.cleavage);
  const comfort01 = blend.wet01 * blend.quality01;
  if (comfort01 + 1e-6 >= F.cleavageDryThreshold) return 1;
  return F.cleavageDryQualityMult;
}

/** Soft quality mult when thigh-gap film is dry (intercrural). */
export function thighGapFilmQualityMult(unit: DetailedUnit): number {
  const F = T.frictionSpend;
  const blend = blendOrificeSlick(unit.lewdStats.dynamic.orificeSlick?.thighGap);
  const comfort01 = blend.wet01 * blend.quality01;
  if (comfort01 + 1e-6 >= F.thighGapDryThreshold) return 1;
  return F.thighGapDryQualityMult;
}

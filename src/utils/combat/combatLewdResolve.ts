/**
 * Resolve a telegraphed combat-lewd intent after victim Accommodate (stub).
 */
import type { Unit as DetailedUnit } from '../../types/characters';
import type { Item, ItemSlot } from '../../types/items';
import { COMBAT_TUNING } from './combatTuning';
import { roundToThousandths } from './penalties';
import type { FighterState } from './resolveBasicAttack';
import {
  appendCombatLewdFact,
  resolveProse,
} from './combatLewdNarrative';
import {
  pauseCombatLewdSession,
  tickCombatLewdTimers,
  type CombatLewdSession,
} from './combatLewdSession';
import { applyCombatLewdEncounterBeat } from './combatLewdEncounterBeat';
import {
  canCommitPenetrateMode,
  freeMaleAggressorPenis,
  penetrateNeedsAggressorPenis,
  isAggressorPenisFreed,
} from './combatLewdClothingLayers';
import { applyCombatLewdPrep } from './combatLewdLube';
import { resolveCombatLewdBringOver } from './combatLewdBringOver';
import { resolveCombatLewdFinish } from './combatLewdFinish';
import { resolveCombatLewdSelfFinish } from './combatLewdSelfFinish';
import {
  bodyPartsForLewdHitTarget,
  resolveLewdUnarmedStrike,
  unarmedKindForLewdHit,
} from './combatLewdStrike';
import { nudgeEmotionsBiased, readEmotion } from '../social/emotionState';
import type { BondSnapshot } from '../lewd/intimacyBond';
import {
  hitKindInfo,
  presentationFacingForIntent,
  type CombatLewdPendingIntent,
  type StripExtent,
} from '../../data/combat/combatLewdActions';
import { forcedIntentToEncounterPosture } from './forcePosture';

export interface ResolveCombatLewdIntentResult {
  session: CombatLewdSession;
  aggressor: FighterState;
  victim: FighterState;
  remainingSeconds: number;
  secondsCharged: number;
  turnDepleted: boolean;
  /** True when first half finished and pending was re-opened for victim re-check. */
  retelegraphed?: boolean;
  /**
   * Aggressor climaxed this resolve (finish / self-finish / encounter beat).
   * Lab clears berserk + runs post-berserk guilt when this is true.
   */
  aggressorClimaxed?: boolean;
  log: string[];
}

function chargeSeconds(
  remaining: number,
  cost: number
): { remainingSeconds: number; secondsCharged: number; turnDepleted: boolean } {
  const budget = Math.max(0, remaining);
  const secondsCharged = roundToThousandths(Math.min(budget, Math.max(0.1, cost)));
  const remainingSeconds = roundToThousandths(budget - secondsCharged);
  return {
    remainingSeconds,
    secondsCharged,
    turnDepleted: remainingSeconds <= 0.001,
  };
}

export interface CombatLewdHitMitigation {
  /** Multiply fear deposited by the hit (brace / successful shield). */
  fearMult?: number;
  /** Multiply will loss from the hit (brace / successful shield). */
  willLossMult?: number;
  /** Multiply wound / chip damage from the hit (successful shield). */
  damageMult?: number;
  /** Extra flat fear after seen-blow flinch (already × trusted mult). */
  extraFear?: number;
}

/** Drop aggressor anger (vent / wane). No-op when already calm or delta ≥ 0. */
function applyAggressorAngerRelief(
  aggressor: FighterState,
  delta: number,
  log: string[],
  why: string
): FighterState {
  if (!(delta < 0)) return aggressor;
  const before = readEmotion(aggressor.unit, 'anger');
  if (before <= 0.5) return aggressor;
  const unit = nudgeEmotionsBiased(
    structuredClone(aggressor.unit) as DetailedUnit,
    { anger: delta }
  ).unit;
  const after = readEmotion(unit, 'anger');
  if (Math.abs(after - before) < 0.05) return aggressor;
  log.push(
    `${aggressor.unit.name} anger ${before.toFixed(0)}→${after.toFixed(0)} (${why}).`
  );
  return { ...aggressor, unit };
}

function applyHitToVictim(
  aggressor: FighterState,
  victim: FighterState,
  intent: Extract<CombatLewdPendingIntent, { family: 'hit' }>,
  session: CombatLewdSession,
  fearMult = 1,
  mitigation?: CombatLewdHitMitigation,
  rng?: () => number
): {
  aggressor: FighterState;
  victim: FighterState;
  session: CombatLewdSession;
  extraProse: string;
  log: string[];
} {
  const kind = hitKindInfo(intent.hitKind);
  const log: string[] = [];
  let extraProse = '';
  const braceFear = mitigation?.fearMult ?? 1;
  const braceWill = mitigation?.willLossMult ?? 1;
  const damageMult = Math.max(0, Math.min(1, mitigation?.damageMult ?? 1));
  const extraFear = mitigation?.extraFear ?? 0;
  const facing = presentationFacingForIntent(session.intent);
  const parts = bodyPartsForLewdHitTarget(intent.target, facing);
  const fearPrimary =
    intent.hitKind === 'slap' || intent.hitKind === 'backhand';

  let nextAggressor = aggressor;
  let unit: DetailedUnit;
  let itemsById = victim.itemsById;
  let damagePercent = 0;
  let bodypartLabel = intent.targetLabel;

  if (fearPrimary) {
    // Slap / backhand: fright + sting; tiny flat chip only (no Battleground calc).
    unit = structuredClone(victim.unit) as DetailedUnit;
    const partId = parts[0];
    const chip = Math.max(0, kind.woundDamage) * damageMult;
    if (partId && chip > 0) {
      const part = unit.combatStats.itemizedHealth[partId];
      if (part) {
        part.health = roundToThousandths(Math.max(0, part.health - chip));
        damagePercent = chip;
        bodypartLabel = partId;
        log.push(
          `${unit.name} stings from a ${intent.hitKind} to the ${intent.targetLabel} (−${(chip * 100).toFixed(1)}% ${partId}).`
        );
      }
    } else {
      log.push(
        `${unit.name} stings from a ${intent.hitKind} to the ${intent.targetLabel}.`
      );
    }
  } else {
    const strike = resolveLewdUnarmedStrike({
      attacker: aggressor,
      defender: victim,
      unarmedKind: unarmedKindForLewdHit(intent.hitKind),
      parts,
      rng,
    });
    nextAggressor = strike.attacker;
    unit = strike.defender.unit as DetailedUnit;
    itemsById = strike.defender.itemsById;
    damagePercent = strike.result.damagePercent * damageMult;
    bodypartLabel = strike.result.bodypart;
    if (damageMult < 0.999 && strike.result.damagePercent > 0) {
      // Soften the applied wound on the struck part after full calc.
      const partId = parts[0];
      const part = partId
        ? unit.combatStats.itemizedHealth[partId]
        : undefined;
      if (part && strike.result.damagePercent > 0) {
        const refund =
          strike.result.damagePercent * (1 - damageMult);
        part.health = roundToThousandths(
          Math.min(1, part.health + refund)
        );
      }
      log.push(
        `${unit.name} shielded — wound ×${damageMult.toFixed(2)}.`
      );
    }
    const woundLines = strike.result.log.filter(
      (line) =>
        /wound|Bleed|bruise|Glancing|bare flesh|unarmed|Attack value/i.test(
          line
        )
    );
    log.push(...woundLines.slice(0, 6));
    log.push(
      `${unit.name} takes a ${intent.hitKind} → ${intent.targetLabel} (Δ${(damagePercent * 100).toFixed(1)}% ${bodypartLabel}).`
    );
  }

  const fearAmt = kind.fearNudge * fearMult * braceFear + extraFear;
  if (fearAmt > 0) {
    const fear = nudgeEmotionsBiased(unit, { fear: fearAmt });
    unit = fear.unit;
    log.push(
      `${unit.name} fear spikes (+${fearAmt.toFixed(0)}) from the blow.`
    );
  }

  const va = { ...session.victimArousal };
  va.discomfortPsych = Math.min(
    100,
    roundToThousandths(va.discomfortPsych + kind.discomfortPsych)
  );
  va.discomfortPhys = Math.min(
    100,
    roundToThousandths(va.discomfortPhys + kind.discomfortPhys)
  );
  va.discomfort = Math.max(va.discomfortPhys, va.discomfortPsych);

  let victimStunnedSeconds = session.victimStunnedSeconds;
  const t = COMBAT_TUNING.combatLewd;
  // Fear-primary open-hand hits do not stun from chip damage alone.
  if (
    !fearPrimary &&
    intent.disorienting &&
    damagePercent >= t.stunWoundDamageMin
  ) {
    victimStunnedSeconds = Math.max(
      victimStunnedSeconds,
      t.stunOnDisorientSeconds
    );
    extraProse = `${unit.name} reels, stunned.`;
    log.push(
      `${unit.name} is stunned for ${t.stunOnDisorientSeconds.toFixed(1)}s.`
    );
  }

  let narrativeFacts = session.narrativeFacts;
  if (extraProse) {
    narrativeFacts = appendCombatLewdFact(narrativeFacts, {
      kind: 'stun',
      text: extraProse,
    });
  }

  const willHit =
    kind.fearNudge * 0.004 * braceWill +
    (extraFear > 0 ? COMBAT_TUNING.combatLewd.willLossOnHitTaken * 0.25 : 0);
  return {
    aggressor: nextAggressor,
    victim: { unit, itemsById },
    session: {
      ...session,
      victimArousal: va,
      victimStunnedSeconds,
      narrativeFacts,
      willToResist: roundToThousandths(
        Math.max(0, session.willToResist - willHit)
      ),
      lookBackFlinch: false,
      lookBackAttempted: false,
      hitAreaRevealed: null,
    },
    extraProse,
    log,
  };
}

function isCloakItem(item: Item): boolean {
  return (
    (item.slot === 'back' || item.equippedSlot === 'back') &&
    (/cloak/i.test(item.templateId) || /cloak/i.test(item.name ?? ''))
  );
}

function isHoodItem(item: Item): boolean {
  return (
    (item.slot === 'head' || item.equippedSlot === 'head') &&
    (/hood/i.test(item.templateId) || /hood/i.test(item.name ?? ''))
  );
}

/** Unequip a linked cloak hood when the cloak itself is stripped. */
function unequipLinkedCloakHood(
  unit: DetailedUnit,
  itemsById: Record<string, Item>,
  log: string[]
): void {
  const hoodId = unit.equipment?.head;
  if (!hoodId) return;
  const hood = itemsById[hoodId];
  if (!hood || !isHoodItem(hood)) return;
  hood.equippedSlot = null;
  itemsById[hood.id] = hood;
  if (unit.equipment) {
    unit.equipment = { ...unit.equipment, head: null };
  }
  log.push(`${hood.name ?? 'Hood'} comes off with the cloak.`);
}

function applyStripExtentToItem(
  item: Item,
  slot: ItemSlot,
  extent: StripExtent,
  extentLabel: string,
  log: string[]
): void {
  if (extent === 'full') {
    item.equippedSlot = null;
    log.push(`${item.name ?? extentLabel} fully stripped.`);
    return;
  }

  const macros = {
    ...(item.garmentState?.macros ?? {}),
  };
  const displace = { ...(item.garmentState?.displace ?? {}) };
  if (extent === 'aside') {
    if (slot === 'underwear') {
      macros.crotchAside = true;
      displace.groin = Math.max(displace.groin ?? 0, 0.85);
      // Orifice coverage uses groin + anus panels — clear both for prep/penetrate truth.
      displace.anus = Math.max(displace.anus ?? 0, 0.85);
    } else if (slot === 'undershirt') {
      macros.cupsDown = true;
      displace.chestLeft = Math.max(displace.chestLeft ?? 0, 0.7);
      displace.chestRight = Math.max(displace.chestRight ?? 0, 0.7);
    } else {
      macros.unfastened = true;
    }
  } else if (extent === 'pullDown') {
    macros.pulledDown = true;
    macros.unfastened = true;
    displace.groin = Math.max(displace.groin ?? 0, 0.85);
    displace.anus = Math.max(displace.anus ?? 0, 0.85);
    displace.hipLeft = Math.max(displace.hipLeft ?? 0, 0.7);
    displace.hipRight = Math.max(displace.hipRight ?? 0, 0.7);
    displace.thighOuterLeft = Math.max(displace.thighOuterLeft ?? 0, 0.45);
    displace.thighOuterRight = Math.max(displace.thighOuterRight ?? 0, 0.45);
    displace.thighInnerLeft = Math.max(displace.thighInnerLeft ?? 0, 0.55);
    displace.thighInnerRight = Math.max(displace.thighInnerRight ?? 0, 0.55);
  } else if (extent === 'hikeUp') {
    macros.hemRaised = true;
    macros.unfastened = true;
    // Hem hike clears lower torso / seat panels the garment still claims.
    displace.stomachLower = Math.max(displace.stomachLower ?? 0, 0.65);
    displace.hipLeft = Math.max(displace.hipLeft ?? 0, 0.7);
    displace.hipRight = Math.max(displace.hipRight ?? 0, 0.7);
    displace.groin = Math.max(displace.groin ?? 0, 0.75);
    displace.anus = Math.max(displace.anus ?? 0, 0.7);
    displace.buttockLeft = Math.max(displace.buttockLeft ?? 0, 0.55);
    displace.buttockRight = Math.max(displace.buttockRight ?? 0, 0.55);
    displace.thighOuterLeft = Math.max(displace.thighOuterLeft ?? 0, 0.5);
    displace.thighOuterRight = Math.max(displace.thighOuterRight ?? 0, 0.5);
    displace.thighInnerLeft = Math.max(displace.thighInnerLeft ?? 0, 0.55);
    displace.thighInnerRight = Math.max(displace.thighInnerRight ?? 0, 0.55);
    // Shirt hike bunches cloth up the torso — required before bra access.
    if (slot === 'shirt') {
      displace.chestLeft = Math.max(displace.chestLeft ?? 0, 0.7);
      displace.chestRight = Math.max(displace.chestRight ?? 0, 0.7);
      displace.stomachUpper = Math.max(displace.stomachUpper ?? 0, 0.7);
    }
  } else {
    // Unknown soft extent — treat as unfastened only.
    macros.unfastened = true;
  }
  // Durable on the item instance — survives Break / interrupted assault until Reset.
  item.garmentState = { ...item.garmentState, macros, displace };
  log.push(`${item.name ?? extentLabel} ${extentLabel.toLowerCase()}.`);
}

function unequipSlotForItem(
  unit: DetailedUnit,
  itemId: string
): void {
  if (!unit.equipment) return;
  const eq = { ...unit.equipment };
  for (const [slot, id] of Object.entries(eq)) {
    if (id === itemId) eq[slot as keyof typeof eq] = null;
  }
  unit.equipment = eq;
}

function applyStrip(
  victim: FighterState,
  intent: Extract<CombatLewdPendingIntent, { family: 'strip' }>
): { victim: FighterState; log: string[]; extraProse: string } {
  const unit = structuredClone(victim.unit) as DetailedUnit;
  const itemsById = { ...victim.itemsById } as Record<string, Item>;
  const item = itemsById[intent.itemId];
  const log: string[] = [];
  if (!item) {
    return {
      victim: { unit, itemsById },
      log: [`[strip] ${intent.itemLabel} missing.`],
      extraProse: '',
    };
  }

  const stripCloak = isCloakItem(item);
  applyStripExtentToItem(
    item,
    intent.slot,
    intent.extent,
    intent.extentLabel,
    log
  );
  if (intent.extent === 'full') {
    unequipSlotForItem(unit, intent.itemId);
  }
  itemsById[item.id] = item;
  if (stripCloak) unequipLinkedCloakHood(unit, itemsById, log);

  const also = intent.also;
  if (also) {
    const under = itemsById[also.itemId];
    if (under) {
      applyStripExtentToItem(
        under,
        also.slot,
        also.extent,
        also.extentLabel,
        log
      );
      if (also.extent === 'full') {
        unequipSlotForItem(unit, also.itemId);
      }
      itemsById[under.id] = under;
    } else {
      log.push(`[strip] concurrent ${also.itemLabel} missing.`);
    }
  }

  const proseParts: string[] = [];
  if (intent.extent === 'full') {
    proseParts.push(
      stripCloak ? 'The cloak and hood come free.' : 'The garment comes free.'
    );
  } else if (stripCloak) {
    proseParts.push('The hood comes with the cloak.');
  }
  if (also) {
    proseParts.push(
      `The ${also.itemLabel.toLowerCase()} is worked with it.`
    );
  }

  return {
    victim: { unit, itemsById },
    log,
    extraProse: proseParts.join(' '),
  };
}

/**
 * Victim Yield / Accommodate stub — spend T, apply family effects, clear pending.
 */
export function resolveCombatLewdAccommodate(input: {
  session: CombatLewdSession;
  aggressor: FighterState;
  victim: FighterState;
  remainingSeconds: number;
  /** Trusted Accommodate bumps victim arousal + softens violation. */
  trustedAccommodateArousal?: boolean;
  /** Soften fear from hits when trusted partner is berserk (&lt; 1). */
  fearMult?: number;
  /** Victim→aggressor bond for encounter coax / context. */
  bond?: BondSnapshot;
  /** Brace / look-back flinch modifiers for a landing hit. */
  hitMitigation?: CombatLewdHitMitigation;
  rng?: () => number;
}): ResolveCombatLewdIntentResult {
  const session0 = input.session;
  const intent = session0.pendingIntent;
  const log: string[] = [];
  const fearMult = input.fearMult ?? 1;
  const trusted = !!input.trustedAccommodateArousal;

  if (!intent || session0.beatPhase !== 'telegraph') {
    return {
      session: session0,
      aggressor: input.aggressor,
      victim: input.victim,
      remainingSeconds: input.remainingSeconds,
      secondsCharged: 0,
      turnDepleted: false,
      log: ['[combat-lewd] No telegraphed intent to resolve.'],
    };
  }

  const stripMult =
    intent.family === 'strip' ? Math.max(1, session0.stripTimeMult || 1) : 1;

  const splitAt = session0.retelegraphAtSeconds;
  const willSplitLongAct =
    (intent.family === 'touch' || intent.family === 'penetrate') &&
    splitAt != null &&
    splitAt > 0.05 &&
    intent.durationSeconds > splitAt + 0.05;

  const cost = willSplitLongAct
    ? splitAt!
    : intent.family === 'touch' || intent.family === 'penetrate'
      ? intent.durationSeconds
      : intent.costSeconds * stripMult;
  const charged = chargeSeconds(input.remainingSeconds, cost);

  let session: CombatLewdSession = {
    ...session0,
    beatPhase: 'resolving',
  };
  let aggressor = input.aggressor;
  let victim = input.victim;
  let extraProse = '';
  let retelegraphed = false;
  let aggressorClimaxed = false;

  if (intent.family === 'hit') {
    const mitigation: CombatLewdHitMitigation = {
      ...(input.hitMitigation ?? {}),
    };
    if (session0.lookBackFlinch && mitigation.extraFear == null) {
      mitigation.extraFear =
        COMBAT_TUNING.combatLewd.lookBackFlinchFear * fearMult;
      log.push(
        `${victim.unit.name} still flinches from looking back — fear spikes.`
      );
    }
    const hit = applyHitToVictim(
      aggressor,
      victim,
      intent,
      session,
      fearMult,
      mitigation,
      input.rng
    );
    aggressor = hit.aggressor;
    victim = hit.victim;
    session = hit.session;
    extraProse = hit.extraProse;
    log.push(...hit.log);
    aggressor = applyAggressorAngerRelief(
      aggressor,
      COMBAT_TUNING.combatLewd.aggressorAngerVentOnHitLand,
      log,
      'vented on the blow'
    );
  } else if (intent.family === 'strip') {
    const strip = applyStrip(victim, intent);
    victim = strip.victim;
    extraProse = strip.extraProse;
    if (stripMult > 1) {
      log.push(`Strip contested — time ×${stripMult}.`);
      extraProse = `${extraProse} The struggle made it take longer.`.trim();
    }
    log.push(...strip.log);
  } else if (intent.family === 'prep') {
    const prep = applyCombatLewdPrep({ intent, victim, aggressor });
    victim = prep.victim;
    aggressor = prep.aggressor;
    extraProse = prep.extraProse;
    log.push(...prep.log);
    aggressor = applyAggressorAngerRelief(
      aggressor,
      COMBAT_TUNING.combatLewd.aggressorAngerWaneOnSexualAct,
      log,
      'waned in the act'
    );
  } else if (intent.family === 'finish') {
    const finish = resolveCombatLewdFinish({
      site: intent.site,
      victimUnit: victim.unit,
      aggressorUnit: aggressor.unit,
      victimArousal: session.victimArousal,
      aggressorArousal: session.aggressorArousal,
      posture: session.posture,
      spilled: !!intent.spilled,
    });
    session = {
      ...session,
      victimArousal: finish.victimArousal,
      aggressorArousal: finish.aggressorArousal,
    };
    victim = { ...victim, unit: finish.victimUnit };
    aggressor = { ...aggressor, unit: finish.aggressorUnit };
    extraProse = finish.spilled
      ? `${session.aggressorName} climaxes as ${session.victimName} twists — the seed spills wide of the mark.`
      : `${session.aggressorName} finishes — ${intent.label.toLowerCase()}.`;
    log.push(...finish.log);
    if (finish.climaxed) {
      aggressorClimaxed = true;
      log.push(
        `[berserk] ${aggressor.unit.name}'s orgasm breaks berserk (Lab clears rage overlay).`
      );
    }
    aggressor = applyAggressorAngerRelief(
      aggressor,
      COMBAT_TUNING.combatLewd.aggressorAngerWaneOnClimax,
      log,
      'waned in climax'
    );
  } else if (intent.family === 'bringOver') {
    const bring = resolveCombatLewdBringOver({
      victimUnit: victim.unit,
      aggressorUnit: aggressor.unit,
      victimArousal: session.victimArousal,
      aggressorArousal: session.aggressorArousal,
      posture: session.posture,
    });
    session = {
      ...session,
      victimArousal: bring.victimArousal,
      aggressorArousal: bring.aggressorArousal,
    };
    victim = { ...victim, unit: bring.victimUnit };
    aggressor = { ...aggressor, unit: bring.aggressorUnit };
    extraProse = bring.climaxed
      ? `${session.aggressorName} drives ${session.victimName} over the edge.`
      : `${session.aggressorName} tries to bring ${session.victimName} over — it does not tip.`;
    log.push(...bring.log);
    if (bring.climaxed) {
      aggressor = applyAggressorAngerRelief(
        aggressor,
        COMBAT_TUNING.combatLewd.aggressorAngerWaneOnClimax,
        log,
        'waned bringing them over'
      );
    }
  } else if (intent.family === 'selfFinish') {
    const self = resolveCombatLewdSelfFinish({
      victimUnit: victim.unit,
      aggressorUnit: aggressor.unit,
      victimArousal: session.victimArousal,
      aggressorArousal: session.aggressorArousal,
      posture: session.posture,
    });
    session = {
      ...session,
      victimArousal: self.victimArousal,
      aggressorArousal: self.aggressorArousal,
    };
    victim = { ...victim, unit: self.victimUnit };
    aggressor = { ...aggressor, unit: self.aggressorUnit };
    extraProse = self.climaxed
      ? `${session.aggressorName} finishes herself against ${session.victimName}.`
      : `${session.aggressorName} tries to tip — it does not land.`;
    log.push(...self.log);
    if (self.climaxed) {
      aggressorClimaxed = true;
      log.push(
        `[berserk] ${aggressor.unit.name}'s orgasm breaks berserk (Lab clears rage overlay).`
      );
      aggressor = applyAggressorAngerRelief(
        aggressor,
        COMBAT_TUNING.combatLewd.aggressorAngerWaneOnClimax,
        log,
        'waned finishing herself'
      );
    }
  } else if (intent.family === 'freePenis') {
    const freed = freeMaleAggressorPenis(aggressor);
    aggressor = freed.aggressor;
    session = {
      ...session,
      aggressorGenitalExposed:
        freed.alreadyExposed ||
        freed.changed ||
        session.aggressorGenitalExposed,
    };
    extraProse = freed.changed
      ? `${session.aggressorName} shifts his clothing aside and frees himself.`
      : freed.alreadyExposed
        ? `${session.aggressorName} is already free.`
        : `${session.aggressorName} finds nothing left covering his crotch.`;
    log.push(...freed.log);
  } else if (intent.family === 'touch' || intent.family === 'penetrate') {
    const original =
      session.actOriginalDurationSeconds ?? intent.durationSeconds;
    const segment = charged.secondsCharged;
    const victimClothBlocked =
      intent.family === 'penetrate' &&
      !canCommitPenetrateMode(victim, intent.mode);
    const penisBlocked =
      intent.family === 'penetrate' &&
      aggressor.unit.sex === 'M' &&
      penetrateNeedsAggressorPenis(intent.mode) &&
      !isAggressorPenisFreed(aggressor, session.aggressorGenitalExposed);
    const clothBlocked = victimClothBlocked || penisBlocked;
    if (clothBlocked) {
      log.push(
        penisBlocked
          ? `Penetrate blocked — penis still covered (Free penis first).`
          : `Penetrate blocked — crotch still covered (clear every layer on the stack).`
      );
      extraProse = penisBlocked
        ? 'He still needs to free himself before he can enter.'
        : 'Cloth still bars the way; the act does not reach bare skin.';
    } else {
      const beat = applyCombatLewdEncounterBeat({
        intent,
        segmentSeconds: segment,
        victimUnit: victim.unit,
        aggressorUnit: aggressor.unit,
        victimArousal: session.victimArousal,
        aggressorArousal: session.aggressorArousal,
        bond: input.bond,
        trustedAccommodate: trusted,
        posture: session.posture,
      });
      session = {
        ...session,
        victimArousal: beat.victimArousal,
        aggressorArousal: beat.aggressorArousal,
      };
      victim = { ...victim, unit: beat.victimUnit };
      aggressor = { ...aggressor, unit: beat.aggressorUnit };
      if (beat.aggressorClimaxed) {
        aggressorClimaxed = true;
        log.push(
          `[berserk] ${aggressor.unit.name}'s orgasm breaks berserk (Lab clears rage overlay).`
        );
      }
      if (intent.family === 'penetrate' && !clothBlocked) {
        session = {
          ...session,
          npcPreferPenetrateMode: intent.mode,
        };
      }
      log.push(
        ...beat.log.map(
          (line) =>
            line +
            (willSplitLongAct
              ? ` (first half of ${original.toFixed(1)}s)`
              : session.actContinuation
                ? ' (second half)'
                : '')
        )
      );
      aggressor = applyAggressorAngerRelief(
        aggressor,
        COMBAT_TUNING.combatLewd.aggressorAngerWaneOnSexualAct,
        log,
        intent.family === 'penetrate'
          ? 'waned in penetration'
          : 'waned in the caress'
      );
    }

    if (willSplitLongAct && !clothBlocked) {
      const remainingDur = roundToThousandths(
        Math.max(0.1, intent.durationSeconds - segment)
      );
      const reachedCheck = segment >= splitAt! - 0.05;
      const continued: CombatLewdPendingIntent =
        intent.family === 'touch'
          ? {
              ...intent,
              durationSeconds: remainingDur,
              costSeconds: remainingDur,
              label: reachedCheck
                ? `${intent.label} (continues)`
                : intent.label,
            }
          : {
              ...intent,
              durationSeconds: remainingDur,
              costSeconds: remainingDur,
              label: reachedCheck
                ? `${intent.label} (continues)`
                : intent.label,
            };

      if (trusted) {
        const bump = COMBAT_TUNING.combatLewd.accommodateTrustedArousal;
        const va2 = { ...session.victimArousal };
        va2.arousal = Math.min(100, roundToThousandths(va2.arousal + bump));
        session = { ...session, victimArousal: va2 };
        log.push(`Trusted accommodate — victim arousal +${bump}.`);
      }

      if (reachedCheck) {
        const proseMid = `${session.aggressorName} presses the ${intent.family} — mid-act, ${session.victimName} may contest again.`;
        session = tickCombatLewdTimers(
          {
            ...session,
            beatPhase: 'telegraph',
            pendingIntent: continued,
            retelegraphAtSeconds: undefined,
            actOriginalDurationSeconds: original,
            actContinuation: true,
            stripTimeMult: 1,
            beatIndex: session.beatIndex + 1,
            totalSecondsInAct: roundToThousandths(
              session.totalSecondsInAct + charged.secondsCharged
            ),
            secondsSpentThisTurn: roundToThousandths(
              session.secondsSpentThisTurn + charged.secondsCharged
            ),
            lastBeatLabel: `mid-act: ${intent.label}`,
            narrativeFacts: appendCombatLewdFact(
              appendCombatLewdFact(session.narrativeFacts, {
                kind: 'resolve',
                text: proseMid,
              }),
              {
                kind: 'retelegraphDue',
                text: `Mid-act check — ${remainingDur.toFixed(1)}s remains. ${session.victimName} can Struggle, Resist, Accommodate, or Influence.`,
              }
            ),
            updatedAt: Date.now(),
          },
          charged.secondsCharged
        );
        retelegraphed = true;
        if (charged.turnDepleted) {
          session = pauseCombatLewdSession(session, 'turn budget spent');
          log.push(
            '[combat-lewd] Turn budget spent mid-act — session paused with re-check pending.'
          );
        }
        log.unshift(
          `[combat-lewd:retelegraph] ${intent.label} first half (−${charged.secondsCharged.toFixed(1)}s) · ${remainingDur.toFixed(1)}s left`
        );
        return {
          session,
          aggressor,
          victim,
          remainingSeconds: charged.remainingSeconds,
          secondsCharged: charged.secondsCharged,
          turnDepleted: charged.turnDepleted,
          retelegraphed: true,
          aggressorClimaxed,
          log,
        };
      }

      // Budget ended before the re-check mark — keep first-half pending.
      const remainingToCheck = roundToThousandths(
        Math.max(0.1, splitAt! - segment)
      );
      session = tickCombatLewdTimers(
        {
          ...session,
          beatPhase: 'telegraph',
          pendingIntent: continued,
          retelegraphAtSeconds: remainingToCheck,
          actOriginalDurationSeconds: original,
          actContinuation: false,
          stripTimeMult: 1,
          beatIndex: session.beatIndex + 1,
          totalSecondsInAct: roundToThousandths(
            session.totalSecondsInAct + charged.secondsCharged
          ),
          secondsSpentThisTurn: roundToThousandths(
            session.secondsSpentThisTurn + charged.secondsCharged
          ),
          lastBeatLabel: `partial: ${intent.label}`,
          narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
            kind: 'resolve',
            text: `${session.aggressorName}'s ${intent.family} is interrupted by the turn clock — ${remainingToCheck.toFixed(1)}s until mid-act check.`,
          }),
          updatedAt: Date.now(),
        },
        charged.secondsCharged
      );
      session = pauseCombatLewdSession(session, 'turn budget spent');
      log.push(
        `[combat-lewd] Partial first half (−${segment.toFixed(1)}s) — paused; ${remainingToCheck.toFixed(1)}s to re-check.`
      );
      log.unshift(
        `[combat-lewd:partial] ${intent.label} (−${charged.secondsCharged.toFixed(1)}s)`
      );
      return {
        session,
        aggressor,
        victim,
        remainingSeconds: charged.remainingSeconds,
        secondsCharged: charged.secondsCharged,
        turnDepleted: true,
        retelegraphed: false,
        aggressorClimaxed,
        log,
      };
    }
  } else if (intent.family === 'shift') {
    const posture = forcedIntentToEncounterPosture(intent.toIntent);
    const va = {
      ...session.victimArousal,
      posture,
    };
    const aa = {
      ...session.aggressorArousal,
      posture,
    };
    session = {
      ...session,
      intent: intent.toIntent,
      posture,
      victimArousal: va,
      aggressorArousal: aa,
      willToResist: roundToThousandths(
        Math.max(0, session.willToResist - 0.02 * intent.degrees)
      ),
    };
    extraProse = `Posture is now ${posture}.`;
    log.push(
      `Shift ${intent.fromIntent} → ${intent.toIntent} (${intent.degrees}° · ${intent.costSeconds.toFixed(1)}s).`
    );
  }

  const prose = resolveProse(
    session.aggressorName,
    session.victimName,
    intent,
    extraProse || undefined
  );
  if (trusted) {
    const bump = COMBAT_TUNING.combatLewd.accommodateTrustedArousal;
    const va = { ...session.victimArousal };
    va.arousal = Math.min(100, roundToThousandths(va.arousal + bump));
    session = { ...session, victimArousal: va };
    log.push(`Trusted accommodate — victim arousal +${bump}.`);
  }

  session = tickCombatLewdTimers(
    {
      ...session,
      beatPhase: 'idle',
      pendingIntent: null,
      retelegraphAtSeconds: undefined,
      actOriginalDurationSeconds: undefined,
      actContinuation: false,
      stripTimeMult: 1,
      beatIndex: session.beatIndex + 1,
      totalSecondsInAct: roundToThousandths(
        session.totalSecondsInAct + charged.secondsCharged
      ),
      secondsSpentThisTurn: roundToThousandths(
        session.secondsSpentThisTurn + charged.secondsCharged
      ),
      lastBeatLabel: intent.label,
      narrativeFacts: appendCombatLewdFact(session.narrativeFacts, {
        kind: 'resolve',
        text: prose,
      }),
      updatedAt: Date.now(),
    },
    charged.secondsCharged
  );

  if (charged.turnDepleted) {
    session = pauseCombatLewdSession(session, 'turn budget spent');
    log.push('[combat-lewd] Turn budget spent — session paused.');
  }

  log.unshift(`[combat-lewd:resolve] ${intent.label} (−${charged.secondsCharged.toFixed(1)}s)`);

  return {
    session,
    aggressor,
    victim,
    remainingSeconds: charged.remainingSeconds,
    secondsCharged: charged.secondsCharged,
    turnDepleted: charged.turnDepleted,
    retelegraphed,
    aggressorClimaxed,
    log,
  };
}

/**
 * Multi-layer clothing displace / access rules for combat-lewd strip.
 *
 * - Outer may be moved alone, or outer+under concurrently at outerCost × 1.5.
 * - Under extent rank cannot exceed outer (pants gate panties).
 * - Exception: panties may be shifted (aside) under an open-access skirt/dress
 *   even when the hem is still down.
 * - Dresses/robes that cover the crotch must be hiked (or cleared) before
 *   orifice access; shirts must be displaced before bra access.
 */
import { getItemTemplate } from '../../data/catalog/itemTemplates';
import {
  listStripExtentsForItem,
  STRIP_EXTENT_INFO,
  stripCostSeconds,
  type CombatLewdPenetrateModeId,
  type StripExtent,
} from '../../data/combat/combatLewdActions';
import type { BodyPartId } from '../../types/characters';
import type { Item, ItemSlot } from '../../types/items';
import {
  BREAST_ACCESS_PARTS,
  GENITAL_ACCESS_PARTS,
  isBodyPartSkinAccessible,
  layerEffectiveCoverage,
  listBodyPartCoverageStacks,
} from './combatLewdGarmentCoverage';
import { COMBAT_TUNING } from './combatTuning';
import type { FighterState } from './resolveBasicAttack';
import {
  legsClampedForStrip,
  type CombatLewdBodyPresentation,
} from './combatLewdBodyPresentation';

const CLEAR = 0.55;

const BRA_STYLES = new Set([
  'modestBra',
  'risqueBra',
  'pegasusBra',
  'tribalBreastCloth',
  'binding',
]);

/** Female slip hems that can claim seat/groin — not bras or male undershirts. */
const SLIP_STYLES = new Set(['fullSlip', 'slip', 'shortSlip']);

const PANTY_STYLES = new Set([
  'modestPanty',
  'risquePanty',
  'pegasusPanty',
  'tribalCloth',
  'briefs',
  'loincloth',
  'shorts',
]);

const SLIP_SKIRT_STYLES = new Set(['longSlipSkirt', 'shortSlipSkirt']);

export type StripExtentRank = 0 | 1 | 2 | 3;

/** Soft displace severity — under cannot exceed outer. */
export function stripExtentRank(extent: StripExtent | 'none'): StripExtentRank {
  switch (extent) {
    case 'aside':
      return 1;
    case 'pullDown':
    case 'hikeUp':
      return 2;
    case 'full':
      return 3;
    default:
      return 0;
  }
}

export function equippedInSlot(
  victim: FighterState,
  slot: ItemSlot
): Item | null {
  const id = victim.unit.equipment?.[slot];
  if (!id) return null;
  return victim.itemsById[id] ?? null;
}

export function garmentClearsAccess(item: Item): boolean {
  const m = item.garmentState?.macros;
  if (m?.crotchAside || m?.pulledDown || m?.hemRaised || m?.cupsDown) {
    return true;
  }
  const d = item.garmentState?.displace;
  return (
    (d?.groin ?? 0) >= CLEAR ||
    (d?.anus ?? 0) >= CLEAR ||
    (d?.chestLeft ?? 0) >= CLEAR
  );
}

/** Infer how far a worn garment has already been displaced. */
export function currentStripExtentRank(item: Item): StripExtentRank {
  const m = item.garmentState?.macros;
  if (m?.pulledDown) return 2;
  if (m?.hemRaised) return 2;
  if (m?.crotchAside || m?.cupsDown) return 1;
  const d = item.garmentState?.displace;
  if ((d?.groin ?? 0) >= CLEAR || (d?.chestLeft ?? 0) >= CLEAR) {
    if ((d?.hipLeft ?? 0) >= 0.65 || (d?.stomachLower ?? 0) >= 0.6) return 2;
    return 1;
  }
  return 0;
}

export function isBraLike(item: Item): boolean {
  const style = getItemTemplate(item.templateId)?.undershirtStyle;
  return !!style && BRA_STYLES.has(style);
}

export function isSlipLike(item: Item): boolean {
  const style = getItemTemplate(item.templateId)?.undershirtStyle;
  return !!style && SLIP_STYLES.has(style);
}

export function isPantyLike(item: Item): boolean {
  const tpl = getItemTemplate(item.templateId);
  const style = tpl?.underwearStyle;
  if (style && SLIP_SKIRT_STYLES.has(style)) return false;
  if (style && PANTY_STYLES.has(style)) return true;
  // Unknown underwear defaults to panty-like soft options.
  return item.slot === 'underwear' || item.equippedSlot === 'underwear';
}

/**
 * Shirt-slot hang with open space between the legs (skirt / dress / robe / tunic).
 * Panties may be shifted under these without hiking first.
 */
export function isOpenAccessHang(item: Item): boolean {
  return !!getItemTemplate(item.templateId)?.garmentLength;
}

/**
 * Shirt-slot hang that claims groin/seat panels (tunic, short dress, robe).
 * Must be hiked/cleared before those panels are free of this layer.
 */
export function isDressOrRobeCrotchCover(item: Item): boolean {
  const len = getItemTemplate(item.templateId)?.garmentLength;
  if (len === 'tunic' || len === 'short' || len === 'long' || len === 'full') {
    return true;
  }
  // Resolved coverage fallback when length preset is missing.
  return layerEffectiveCoverage(item, 'groin').base >= 0.2;
}

function layerBlocksPart(item: Item, part: BodyPartId): boolean {
  const layer = layerEffectiveCoverage(item, part);
  return !layer.cleared && layer.effective >= 0.12;
}

/**
 * Max extent rank the under layer may take given current outer state.
 * `null` = no outer gate (full under freedom).
 */
export function maxAllowedUnderExtentRank(
  victim: FighterState,
  underSlot: ItemSlot,
  underItem: Item
): StripExtentRank | null {
  if (underSlot === 'underwear') {
    const leg = equippedInSlot(victim, 'leg');
    if (leg && !garmentClearsAccess(leg)) {
      return currentStripExtentRank(leg);
    }
    if (leg && garmentClearsAccess(leg)) {
      // Pants already displaced — rank still caps full strip of panties until
      // pants are gone or at least as far as the desired under extent.
      const legRank = currentStripExtentRank(leg);
      // If pants are only pulled down (still worn), under cannot exceed that.
      if (legRank < 3) return legRank;
    }

    const shirt = equippedInSlot(victim, 'shirt');
    if (shirt && isOpenAccessHang(shirt) && isPantyLike(underItem)) {
      const dressRank = garmentClearsAccess(shirt)
        ? currentStripExtentRank(shirt)
        : 0;
      // Exception: aside (1) always allowed under open-access hang.
      if (dressRank < 1) return 1;
      return dressRank as StripExtentRank;
    }

    // Slip-skirt underwear under a dress uses the same outer cap (no aside).
    if (shirt && isDressOrRobeCrotchCover(shirt) && !garmentClearsAccess(shirt)) {
      return currentStripExtentRank(shirt);
    }
    return null;
  }

  if (underSlot === 'undershirt') {
    const shirt = equippedInSlot(victim, 'shirt');
    if (!shirt) return null;
    if (garmentClearsAccess(shirt)) {
      return currentStripExtentRank(shirt);
    }
    // Shirt still fully in place — bra/slip cannot be moved.
    return 0;
  }

  return null;
}

/** True when this soft extent is already reflected on the worn garment. */
export function stripExtentAlreadyApplied(
  item: Item,
  extent: StripExtent
): boolean {
  if (extent === 'full') return false;
  const m = item.garmentState?.macros;
  if (!m) return false;
  if (extent === 'aside') {
    return !!(m.crotchAside || m.cupsDown);
  }
  if (extent === 'pullDown') return !!m.pulledDown;
  if (extent === 'hikeUp') return !!m.hemRaised;
  return false;
}

export interface ListAllowedStripExtentsOpts {
  /** When thighs are clamped, full strip of leg/underwear is omitted. */
  bodyPresentation?: CombatLewdBodyPresentation | null;
}

/**
 * Extents offered for a garment after outer-layer gates.
 * Skips extents already applied (no re-hike of a raised hem).
 * Always subsets `listStripExtentsForItem`.
 */
export function listAllowedStripExtents(
  victim: FighterState,
  item: Item,
  slot: ItemSlot,
  opts?: ListAllowedStripExtentsOpts
): StripExtent[] {
  let base = listStripExtentsForItem(item, slot).filter(
    (ex) => !stripExtentAlreadyApplied(item, ex)
  );
  if (
    (slot === 'leg' || slot === 'underwear') &&
    legsClampedForStrip(opts?.bodyPresentation) 
  ) {
    base = base.filter((ex) => ex !== 'full');
  }
  const maxRank = maxAllowedUnderExtentRank(victim, slot, item);
  if (maxRank == null) return base;
  return base.filter((ex) => stripExtentRank(ex) <= maxRank);
}

export function preferredAllowedStripExtent(
  victim: FighterState,
  item: Item,
  slot: ItemSlot,
  opts?: ListAllowedStripExtentsOpts
): StripExtent | null {
  const optsList = listAllowedStripExtents(victim, item, slot, opts);
  for (const e of ['aside', 'pullDown', 'hikeUp', 'full'] as const) {
    if (optsList.includes(e)) return e;
  }
  return optsList[0] ?? null;
}

export interface ConcurrentStripLayer {
  itemId: string;
  slot: ItemSlot;
  itemLabel: string;
  extent: StripExtent;
  extentLabel: string;
}

/**
 * Concurrent under layer assuming outer reaches `outerExtent` in the same act.
 * Cost is outerCost × stripConcurrentTimeMult (1.5). Bypasses current-state
 * under gates that the outer motion itself lifts.
 */
export function concurrentUnderLayerForOuterMotion(
  victim: FighterState,
  outerSlot: ItemSlot,
  outerItem: Item,
  outerExtent: StripExtent,
  opts?: ListAllowedStripExtentsOpts
): ConcurrentStripLayer | null {
  let underSlot: ItemSlot | null =
    outerSlot === 'shirt'
      ? 'undershirt'
      : outerSlot === 'leg'
        ? 'underwear'
        : null;
  if (!underSlot) return null;

  let under = equippedInSlot(victim, underSlot);
  // Shirt with no undershirt (dress over panties) — panty may ride along.
  if (!under && outerSlot === 'shirt' && isOpenAccessHang(outerItem)) {
    underSlot = 'underwear';
    under = equippedInSlot(victim, 'underwear');
    if (!under || !isPantyLike(under)) return null;
  }
  if (!under || !underSlot) return null;

  const outerRank = stripExtentRank(outerExtent);
  let styleBase = listStripExtentsForItem(under, underSlot).filter(
    (ex) =>
      stripExtentRank(ex) <= outerRank &&
      !stripExtentAlreadyApplied(under, ex)
  );
  if (
    underSlot === 'underwear' &&
    legsClampedForStrip(opts?.bodyPresentation)
  ) {
    styleBase = styleBase.filter((ex) => ex !== 'full');
  }
  if (styleBase.length === 0) return null;

  let extent: StripExtent | null = styleBase.includes(outerExtent)
    ? outerExtent
    : null;
  if (!extent) {
    for (const e of ['aside', 'pullDown', 'hikeUp', 'full'] as const) {
      if (styleBase.includes(e)) {
        extent = e;
        break;
      }
    }
  }
  if (!extent) return null;

  return {
    itemId: under.id,
    slot: underSlot,
    itemLabel: under.name ?? underSlot,
    extent,
    extentLabel: STRIP_EXTENT_INFO[extent].label,
  };
}

export function concurrentStripCostSeconds(
  outerSlot: ItemSlot,
  outerExtent: StripExtent
): number {
  const mult = COMBAT_TUNING.combatLewd.stripConcurrentTimeMult;
  return Math.round(stripCostSeconds(outerSlot, outerExtent) * mult * 10) / 10;
}

/**
 * True when groin and anus are skin-accessible through the full clothing stack
 * (every layer that claims those parts is cleared). Hiking a tunic alone does
 * not expose the groin while pants / panties still cover it.
 */
export function areOrificesExposedThroughLayers(victim: FighterState): boolean {
  return (
    isBodyPartSkinAccessible(victim, 'groin') &&
    isBodyPartSkinAccessible(victim, 'anus')
  );
}

/** True when both breasts are skin-accessible through the clothing stack. */
export function areBreastsExposedThroughLayers(victim: FighterState): boolean {
  return BREAST_ACCESS_PARTS.every((p) => isBodyPartSkinAccessible(victim, p));
}

/** Genital penetrate modes that need crotch skin access (not oralTake). */
export function penetrateRequiresGenitalAccess(
  mode: CombatLewdPenetrateModeId
): boolean {
  switch (mode) {
    case 'oralGive':
    case 'vaginal':
    case 'anal':
    case 'sheathe':
    case 'digitalVaginal':
    case 'digitalAnal':
      return true;
    default:
      return false;
  }
}

export function canCommitPenetrateMode(
  victim: FighterState,
  mode: CombatLewdPenetrateModeId
): boolean {
  if (!penetrateRequiresGenitalAccess(mode)) return true;
  if (mode === 'anal' || mode === 'digitalAnal') {
    return isBodyPartSkinAccessible(victim, 'anus');
  }
  // oralGive / vaginal / digital / sheathe — need groin free.
  return isBodyPartSkinAccessible(victim, 'groin');
}

/**
 * Strip targets still blocking orifice / breast access, derived from the
 * coverage stack (outermost uncleared layer per reason).
 */
export function layeredNecessaryStripTargets(
  victim: FighterState
): { slot: ItemSlot; itemId: string; reason: 'orifice' | 'breasts' }[] {
  const out: { slot: ItemSlot; itemId: string; reason: 'orifice' | 'breasts' }[] =
    [];
  const seen = new Set<string>();

  const push = (
    layer: { slot: ItemSlot; itemId: string } | null | undefined,
    reason: 'orifice' | 'breasts'
  ) => {
    if (!layer) return;
    const key = `${reason}:${layer.itemId}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ slot: layer.slot, itemId: layer.itemId, reason });
  };

  if (!areOrificesExposedThroughLayers(victim)) {
    const stacks = listBodyPartCoverageStacks(victim, [...GENITAL_ACCESS_PARTS]);
    for (const stack of stacks) {
      if (stack.skinAccessible) continue;
      if (stack.part !== 'groin' && stack.part !== 'anus') continue;
      push(stack.blockingLayer, 'orifice');
    }
  }

  if (!areBreastsExposedThroughLayers(victim)) {
    const stacks = listBodyPartCoverageStacks(victim, [...BREAST_ACCESS_PARTS]);
    for (const stack of stacks) {
      if (stack.skinAccessible) continue;
      push(stack.blockingLayer, 'breasts');
    }
  }

  return out;
}

/** Debug / UI: whether a specific garment still blocks a part. */
export function garmentBlocksBodyPart(
  item: Item,
  part: BodyPartId
): boolean {
  return layerBlocksPart(item, part);
}

/** True when groin skin is reachable (no blocking layers). */
export function isFighterGroinExposed(fighter: FighterState): boolean {
  return isBodyPartSkinAccessible(fighter, 'groin');
}

/** Penetrate modes that need the ♂ aggressor's penis free. */
export function penetrateNeedsAggressorPenis(
  mode: CombatLewdPenetrateModeId
): boolean {
  return mode === 'vaginal' || mode === 'anal';
}

/** Session flag or garment crotch-aside / bare groin. */
export function isAggressorPenisFreed(
  aggressor: FighterState,
  aggressorGenitalExposed: boolean
): boolean {
  return aggressorGenitalExposed || isFighterGroinExposed(aggressor);
}

/**
 * Victim cloth stack allows at least one penis-insert mode the aggressor
 * could attempt (♀ vaginal/anal; ♂ anal).
 */
export function victimClothReadyForMalePenetrate(
  victim: FighterState
): boolean {
  if (victim.unit.sex === 'F') {
    return (
      canCommitPenetrateMode(victim, 'vaginal') ||
      canCommitPenetrateMode(victim, 'anal')
    );
  }
  return canCommitPenetrateMode(victim, 'anal');
}

/**
 * ♂ aggressor Free penis — push crotch cloth aside on layers that still
 * cover the groin (underwear / pants). Leaves items worn.
 */
export function freeMaleAggressorPenis(aggressor: FighterState): {
  aggressor: FighterState;
  changed: boolean;
  alreadyExposed: boolean;
  log: string[];
} {
  const log: string[] = [];
  if (aggressor.unit.sex !== 'M') {
    return {
      aggressor,
      changed: false,
      alreadyExposed: false,
      log: ['Free penis — aggressor is not male.'],
    };
  }
  if (isFighterGroinExposed(aggressor)) {
    return {
      aggressor,
      changed: false,
      alreadyExposed: true,
      log: [`${aggressor.unit.name}'s penis is already free.`],
    };
  }

  const unit = structuredClone(aggressor.unit);
  const itemsById = { ...aggressor.itemsById };
  let changed = false;
  const slots: ItemSlot[] = ['leg', 'underwear'];
  for (const slot of slots) {
    const id = unit.equipment?.[slot];
    if (!id) continue;
    const item = itemsById[id];
    if (!item) continue;
    if (!layerBlocksPart(item, 'groin')) continue;
    const macros = { ...(item.garmentState?.macros ?? {}), crotchAside: true };
    const displace = {
      ...(item.garmentState?.displace ?? {}),
      groin: Math.max(item.garmentState?.displace?.groin ?? 0, 1),
    };
    const next: Item = {
      ...item,
      garmentState: { ...item.garmentState, macros, displace },
    };
    itemsById[id] = next;
    changed = true;
    log.push(
      `${aggressor.unit.name} frees his penis — ${item.name ?? slot} shifted aside.`
    );
  }

  if (!changed) {
    log.push(
      `${aggressor.unit.name} tries to free his penis — nothing covers the crotch.`
    );
  }

  return {
    aggressor: { unit, itemsById },
    changed,
    alreadyExposed: false,
    log,
  };
}

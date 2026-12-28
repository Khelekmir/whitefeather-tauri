/**
 * Victim clothing coverage — per-garment panels and stacked body-part access.
 *
 * A body part is skin-accessible only when every worn layer that claims it
 * has been cleared (displaced / hiked / aside / removed). Hiking a tunic that
 * only partially covered the groin does not uncover the groin while pants and
 * panties still claim it.
 */
import { COMBAT_LEWD_STRIP_SLOTS } from '../../data/combat/combatLewdActions';
import { formatBodyPartLabel, type BodyPartId } from '../../types/characters';
import {
  formatEquipmentSlotLabel,
  type Item,
  type ItemSlot,
} from '../../types/items';
import { resolveItem } from '../items/resolveItem';
import type { FighterState } from './resolveBasicAttack';

const CLEAR_DISPLACE = 0.55;
const MIN_SHOW_COV = 0.12;
/**
 * Effective coverage at or above this still blocks skin access.
 * Light incidental panels (e.g. cloak chest 0.15) do not gate lewd access.
 */
const MIN_BLOCK_COV = 0.28;

/** Outer → inner order for stacking claims on a body part. */
const STACK_SLOT_ORDER: readonly ItemSlot[] = [
  'back',
  'chest',
  'shoulder',
  'shirt',
  'undershirt',
  'waist',
  'leg',
  'underwear',
  'shin',
  'foot',
  'hand',
  'wrist',
  'neck',
  'head',
] as const;

export interface GarmentCoveragePartRow {
  part: BodyPartId;
  label: string;
  /** Template coverage 0–1 before displace. */
  base: number;
  /** Effective coverage after displace. */
  effective: number;
  /** True when this garment no longer claims the panel. */
  clearedOnLayer: boolean;
}

export interface GarmentCoverageRow {
  itemId: string;
  slot: ItemSlot;
  slotLabel: string;
  name: string;
  macros: string[];
  covered: GarmentCoveragePartRow[];
  /** Panels this garment no longer claims (cleared / hiked on this layer only). */
  cleared: GarmentCoveragePartRow[];
  /** @deprecated alias of cleared — kept for older call sites */
  uncovered: GarmentCoveragePartRow[];
}

export interface CoverageStackLayer {
  itemId: string;
  slot: ItemSlot;
  slotLabel: string;
  name: string;
  base: number;
  effective: number;
  /** This layer no longer blocks the part. */
  cleared: boolean;
}

export interface BodyPartCoverageStack {
  part: BodyPartId;
  label: string;
  /** Outer → inner layers that claim this part (base ≥ MIN_SHOW). */
  layers: CoverageStackLayer[];
  /** Strongest effective coverage among uncleared layers. */
  blockingCoverage: number;
  /** True when no uncleared layer still blocks skin. */
  skinAccessible: boolean;
  /** Outermost uncleared layer, if any. */
  blockingLayer: CoverageStackLayer | null;
}

function macroLabels(item: Item): string[] {
  const m = item.garmentState?.macros;
  if (!m) return [];
  const out: string[] = [];
  if (m.crotchAside) out.push('crotch aside');
  if (m.cupsDown) out.push('cups down');
  if (m.pulledDown) out.push('pulled down');
  if (m.hemRaised) out.push('hem raised');
  if (m.unfastened) out.push('unfastened');
  return out;
}

function isGroinSeatPart(part: BodyPartId): boolean {
  return (
    part === 'groin' ||
    part === 'anus' ||
    part === 'buttockLeft' ||
    part === 'buttockRight' ||
    part === 'hipLeft' ||
    part === 'hipRight' ||
    part === 'thighInnerLeft' ||
    part === 'thighInnerRight' ||
    part === 'thighOuterLeft' ||
    part === 'thighOuterRight' ||
    part === 'stomachLower'
  );
}

function isChestPart(part: BodyPartId): boolean {
  return (
    part === 'chestLeft' ||
    part === 'chestRight' ||
    part === 'stomachUpper'
  );
}

/**
 * Effective coverage this garment still exerts on a body part after displace
 * / soft macros. 0 = this layer does not block the part.
 */
export function layerEffectiveCoverage(
  item: Item,
  part: BodyPartId
): { base: number; effective: number; cleared: boolean } {
  const resolved = resolveItem(item);
  const base = resolved?.coverage?.[part] ?? 0;
  if (base < MIN_SHOW_COV) {
    return { base: 0, effective: 0, cleared: true };
  }

  const m = item.garmentState?.macros;
  const d = item.garmentState?.displace?.[part] ?? 0;

  // Region macros clear their panels even before per-part displace is filled.
  if (m?.crotchAside && (part === 'groin' || part === 'anus')) {
    return { base, effective: 0, cleared: true };
  }
  if (m?.cupsDown && isChestPart(part)) {
    return { base, effective: 0, cleared: true };
  }
  if (m?.pulledDown && isGroinSeatPart(part)) {
    return { base, effective: 0, cleared: true };
  }
  if (m?.hemRaised && isGroinSeatPart(part)) {
    return { base, effective: 0, cleared: true };
  }
  // Shirt hike also bunches past the bust.
  if (
    m?.hemRaised &&
    (item.slot === 'shirt' || item.equippedSlot === 'shirt') &&
    isChestPart(part)
  ) {
    return { base, effective: 0, cleared: true };
  }

  const effective = Math.max(0, base * (1 - d));
  const cleared = d >= CLEAR_DISPLACE || effective < MIN_SHOW_COV;
  return { base, effective: cleared ? 0 : effective, cleared };
}

export function listVictimGarmentCoverage(
  victim: FighterState
): GarmentCoverageRow[] {
  const eq = victim.unit.equipment;
  const rows: GarmentCoverageRow[] = [];
  for (const slot of COMBAT_LEWD_STRIP_SLOTS) {
    const id = eq?.[slot];
    if (!id) continue;
    const item = victim.itemsById[id];
    if (!item) continue;
    const resolved = resolveItem(item);
    const coverage = resolved?.coverage ?? {};
    const covered: GarmentCoveragePartRow[] = [];
    const cleared: GarmentCoveragePartRow[] = [];
    for (const [part, baseRaw] of Object.entries(coverage) as [
      BodyPartId,
      number | undefined,
    ][]) {
      const base = baseRaw ?? 0;
      if (base < MIN_SHOW_COV) continue;
      const layer = layerEffectiveCoverage(item, part);
      const row: GarmentCoveragePartRow = {
        part,
        label: formatBodyPartLabel(part),
        base,
        effective: layer.cleared ? 0 : Math.max(0, base * (1 - (item.garmentState?.displace?.[part] ?? 0))),
        clearedOnLayer: layer.cleared,
      };
      // Keep effective display for still-covered panels.
      if (!layer.cleared) {
        row.effective = layer.effective;
        covered.push(row);
      } else {
        cleared.push(row);
      }
    }
    covered.sort((a, b) => b.effective - a.effective);
    cleared.sort((a, b) => b.base - a.base);
    rows.push({
      itemId: id,
      slot,
      slotLabel: formatEquipmentSlotLabel(slot),
      name: item.name ?? formatEquipmentSlotLabel(slot),
      macros: macroLabels(item),
      covered,
      cleared,
      uncovered: cleared,
    });
  }
  return rows;
}

export function listBodyPartCoverageStacks(
  victim: FighterState,
  parts?: readonly BodyPartId[]
): BodyPartCoverageStack[] {
  const eq = victim.unit.equipment;
  const partSet = new Set<BodyPartId>();
  if (parts) {
    for (const p of parts) partSet.add(p);
  } else {
    for (const slot of STACK_SLOT_ORDER) {
      const id = eq?.[slot];
      if (!id) continue;
      const item = victim.itemsById[id];
      if (!item) continue;
      const coverage = resolveItem(item)?.coverage ?? {};
      for (const [part, base] of Object.entries(coverage) as [
        BodyPartId,
        number | undefined,
      ][]) {
        if ((base ?? 0) >= MIN_SHOW_COV) partSet.add(part);
      }
    }
  }

  const stacks: BodyPartCoverageStack[] = [];
  for (const part of partSet) {
    const layers: CoverageStackLayer[] = [];
    for (const slot of STACK_SLOT_ORDER) {
      const id = eq?.[slot];
      if (!id) continue;
      const item = victim.itemsById[id];
      if (!item) continue;
      const layer = layerEffectiveCoverage(item, part);
      if (layer.base < MIN_SHOW_COV) continue;
      layers.push({
        itemId: id,
        slot,
        slotLabel: formatEquipmentSlotLabel(slot),
        name: item.name ?? formatEquipmentSlotLabel(slot),
        base: layer.base,
        effective: layer.effective,
        cleared: layer.cleared,
      });
    }
    if (layers.length === 0) continue;
    let blockingCoverage = 0;
    let blockingLayer: CoverageStackLayer | null = null;
    for (const layer of layers) {
      if (layer.cleared) continue;
      if (layer.effective >= MIN_BLOCK_COV) {
        if (!blockingLayer) blockingLayer = layer;
        blockingCoverage = Math.max(blockingCoverage, layer.effective);
      }
    }
    stacks.push({
      part,
      label: formatBodyPartLabel(part),
      layers,
      blockingCoverage,
      skinAccessible: blockingLayer == null,
      blockingLayer,
    });
  }
  stacks.sort((a, b) => a.label.localeCompare(b.label));
  return stacks;
}

export function isBodyPartSkinAccessible(
  victim: FighterState,
  part: BodyPartId
): boolean {
  const stack = listBodyPartCoverageStacks(victim, [part])[0];
  if (!stack) return true;
  return stack.skinAccessible;
}

/** Key lewd access parts — used by Stage summary and orifice/breast gates. */
export const GENITAL_ACCESS_PARTS = [
  'groin',
  'anus',
  'buttockLeft',
  'buttockRight',
] as const satisfies readonly BodyPartId[];

export const BREAST_ACCESS_PARTS = [
  'chestLeft',
  'chestRight',
] as const satisfies readonly BodyPartId[];

export function formatCoverageParts(
  parts: GarmentCoveragePartRow[],
  mode: 'covered' | 'uncovered' | 'cleared',
  limit = 6
): string {
  if (parts.length === 0) {
    return mode === 'covered' ? '—' : 'none';
  }
  const slice = parts.slice(0, limit);
  const text = slice
    .map((p) =>
      mode === 'covered'
        ? `${p.label} ${(p.effective * 100).toFixed(0)}%`
        : p.label
    )
    .join(' · ');
  const more = parts.length > limit ? ` · +${parts.length - limit}` : '';
  return text + more;
}

export function formatStackBlockingSummary(
  stacks: BodyPartCoverageStack[],
  limit = 6
): string {
  const blocked = stacks.filter((s) => !s.skinAccessible);
  if (blocked.length === 0) return 'Skin clear on listed parts';
  const slice = blocked.slice(0, limit);
  const text = slice
    .map((s) => {
      const who = s.blockingLayer?.name ?? 'cloth';
      return `${s.label} ← ${who}`;
    })
    .join(' · ');
  const more =
    blocked.length > limit ? ` · +${blocked.length - limit}` : '';
  return text + more;
}

/**
 * Lab / sim relationship presets for non-hostile pairings.
 *
 * Categories (current work):
 * - stranger — neutral acquaintance; minimal trust, no affection/desire
 * - cold / warm / lovers — comrade spectrum with or without intimacy
 *
 * Hostile (enemies) is a separate category for later: even wrist-grabs would
 * draw strong negative female responses. Numbers are stubbed only — do not
 * wire hostile into stim response or Lab play until that pass.
 */

import type {
  LongTermRelationshipId,
  ShortTermRelationshipId,
} from '../social/relationships';
import type { Unit as DetailedUnit } from '../../types/characters';
import {
  ensureBidirectional,
  setLongTerm,
  setShortTerm,
  type RelationshipGraph,
} from '../../utils/social/relationshipState';

/** Playable non-hostile presets (regular regression set). */
export type NonHostileBondKind = 'stranger' | 'cold' | 'warm' | 'lovers';

/** Deferred enemy tier — stub only. */
export type HostileBondKind = 'hostile';

export type BondPresetKind = NonHostileBondKind | HostileBondKind;

export type BondRelationCategory = 'nonHostile' | 'hostile';

export interface BondPresetValues {
  trust: number;
  affection: number;
  desire: number;
  familiarity: number;
  respect: number;
  warmth: number;
  desireHeat: number;
  hurt: number;
  suspicion: number;
  /** Optional rivalry (hostile stub). */
  rivalry?: number;
}

export interface BondPresetDef<K extends BondPresetKind = BondPresetKind> {
  id: K;
  label: string;
  blurb: string;
  category: BondRelationCategory;
  values: BondPresetValues;
}

/** Non-hostile presets used by Lab + arousal matrix + smokes. */
export const NON_HOSTILE_BOND_PRESETS: Record<
  NonHostileBondKind,
  BondPresetDef<NonHostileBondKind>
> = {
  stranger: {
    id: 'stranger',
    label: 'Stranger',
    blurb:
      'Neutral / untrusted — minimal trust, no affection or desire. Intimate acts should draw strong rejection.',
    category: 'nonHostile',
    values: {
      trust: 10,
      affection: 0,
      desire: 0,
      familiarity: 2,
      respect: 28,
      warmth: 0,
      desireHeat: 0,
      hurt: 0,
      suspicion: 18,
    },
  },
  cold: {
    id: 'cold',
    label: 'Cold',
    blurb: 'Distant comrade — low trust/affection; light acts may pass, deep acts gated.',
    category: 'nonHostile',
    values: {
      trust: 25,
      affection: 20,
      desire: 5,
      familiarity: 10,
      respect: 40,
      warmth: 0,
      desireHeat: 0,
      hurt: 0,
      suspicion: 15,
    },
  },
  warm: {
    id: 'warm',
    label: 'Warm',
    blurb: 'Affectionate / dating — kiss & breast OK; groin still Desire-budget gated.',
    category: 'nonHostile',
    values: {
      trust: 68,
      affection: 70,
      desire: 28,
      familiarity: 50,
      respect: 62,
      warmth: 35,
      desireHeat: 12,
      hurt: 0,
      suspicion: 0,
    },
  },
  lovers: {
    id: 'lovers',
    label: 'Lovers',
    blurb: 'Deep relational intimacy — Desire unlocks genital budget.',
    category: 'nonHostile',
    values: {
      trust: 88,
      affection: 90,
      desire: 78,
      familiarity: 80,
      respect: 78,
      warmth: 55,
      desireHeat: 48,
      hurt: 0,
      suspicion: 0,
    },
  },
};

/**
 * Enemy / hostile stub — not applied in Lab or stim until the hostile pass.
 * Kept here so the category boundary stays explicit.
 */
export const HOSTILE_BOND_PRESET: BondPresetDef<HostileBondKind> = {
  id: 'hostile',
  label: 'Hostile',
  blurb:
    'Deferred: enemy framing. Even non-intimate grabs (e.g. wrist) should draw strong ♀ rejection; separate stim path later.',
  category: 'hostile',
  values: {
    trust: 0,
    affection: 0,
    desire: 0,
    familiarity: 5,
    respect: 5,
    warmth: 0,
    desireHeat: 0,
    hurt: 55,
    suspicion: 70,
    rivalry: 60,
  },
};

export const BOND_PRESET_ORDER: NonHostileBondKind[] = [
  'stranger',
  'cold',
  'warm',
  'lovers',
];

export function getNonHostileBondPreset(
  kind: NonHostileBondKind
): BondPresetDef<NonHostileBondKind> {
  return NON_HOSTILE_BOND_PRESETS[kind];
}

export function listNonHostileBondPresets(): BondPresetDef<NonHostileBondKind>[] {
  return BOND_PRESET_ORDER.map((id) => NON_HOSTILE_BOND_PRESETS[id]);
}

export interface ApplyBondPresetOpts {
  /**
   * Mirror recipient→proactive onto proactive→recipient.
   * Lab uses ~0.9 LT / ~0.85 ST; sim matrix often uses 1.0 both ways.
   */
  mirrorLt?: number;
  mirrorSt?: number;
}

/**
 * Write preset LT/ST onto recipient→proactive (and optional mirror).
 * Only non-hostile kinds — hostile is intentionally not applied here yet.
 */
export function applyNonHostileBondPreset(
  graph: RelationshipGraph,
  recipient: DetailedUnit,
  proactive: DetailedUnit,
  kind: NonHostileBondKind,
  opts?: ApplyBondPresetOpts
): RelationshipGraph {
  const p = NON_HOSTILE_BOND_PRESETS[kind].values;
  const mirrorLt = opts?.mirrorLt ?? 0.9;
  const mirrorSt = opts?.mirrorSt ?? 0.85;
  let g = ensureBidirectional(graph, recipient, proactive);

  const ltVals: [LongTermRelationshipId, number][] = [
    ['trust', p.trust],
    ['affection', p.affection],
    ['desire', p.desire],
    ['familiarity', p.familiarity],
    ['respect', p.respect],
  ];
  if (p.rivalry != null) {
    ltVals.push(['rivalry', p.rivalry]);
  }
  for (const [id, val] of ltVals) {
    g = setLongTerm(g, recipient, proactive, id, val);
    g = setLongTerm(
      g,
      proactive,
      recipient,
      id,
      Math.round(val * mirrorLt)
    );
  }

  const stVals: [ShortTermRelationshipId, number][] = [
    ['warmth', p.warmth],
    ['desireHeat', p.desireHeat],
    ['hurt', p.hurt],
    ['suspicion', p.suspicion],
  ];
  for (const [id, val] of stVals) {
    g = setShortTerm(g, recipient, proactive, id, val);
    g = setShortTerm(
      g,
      proactive,
      recipient,
      id,
      Math.round(val * mirrorSt)
    );
  }
  return g;
}

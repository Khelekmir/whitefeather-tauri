/**
 * Multi-lubricant orifice slick layers
 * (vagina | anus | mouth | cleavage | thighGap).
 * Registry + writers/readers for Lab, verge dwell, act saliva/oil, friction
 * spend, and dilation×lube comfort (see orificeComfort). Cloth soil stays anonymous.
 */

export type OrificeId =
  | 'vagina'
  | 'anus'
  | 'mouth'
  | 'cleavage'
  | 'thighGap';

export const ORIFICE_IDS: readonly OrificeId[] = [
  'vagina',
  'anus',
  'mouth',
  'cleavage',
  'thighGap',
] as const;

export type LubricantKind =
  | 'vaginalSecretion'
  | 'analBaseline'
  | 'saliva'
  | 'semen'
  | 'preEjaculate'
  | 'oilRefined'
  | 'oilImprovised'
  | 'plantExtract'
  | 'slugMucin';

export interface OrificeSlickLayer {
  kind: LubricantKind;
  /** Local wet load 0–1 (soft-capped when blending). */
  amount01: number;
  /**
   * Comfort effectiveness 0–1 for this layer.
   * Usually taken from the catalog; stored so temporary modifiers can stick.
   */
  quality01: number;
}

export interface LubricantCatalogEntry {
  kind: LubricantKind;
  label: string;
  /** Default comfort quality 0–1. */
  quality01: number;
  /** Evaporate / dry-out rate per hour (higher = gone faster). */
  evaporatePerHour: number;
  /**
   * Friction spend rate per second at frictionLoad01 = 1.
   * Higher = used up faster by thrusting / frotting. Oils burn slowly.
   * Layer loss is proportional to amount × this rate (mixed films thin evenly;
   * oil still outlasts spit).
   */
  frictionBurnPerSec: number;
  /** Short Lab blurb. */
  note: string;
}

/**
 * Catalog — qualities, idle dry-out, and friction burn.
 * Biological thin films use skin/orifice timescales (minutes), not cloth soak drying.
 * Half-life ≈ ln(2) / evaporatePerHour hours.
 * vaginalSecretion ~4.2 → ~10 min half-life; mostly gone by ~20–30 min unless refreshed.
 */
export const LUBRICANT_CATALOG: Record<LubricantKind, LubricantCatalogEntry> = {
  vaginalSecretion: {
    kind: 'vaginalSecretion',
    label: 'vaginal secretion',
    quality01: 0.72,
    evaporatePerHour: 4.2,
    frictionBurnPerSec: 0.055,
    note: 'Mid-high slick; idle ~10–20 min; friction burns mid-fast (mammary/anal need refresh).',
  },
  analBaseline: {
    kind: 'analBaseline',
    label: 'anal baseline',
    quality01: 0.4,
    evaporatePerHour: 1.2,
    frictionBurnPerSec: 0.04,
    note: 'Default anal film at scene start; poorer than vaginal secretion; not enough alone for dry penis entry.',
  },
  saliva: {
    kind: 'saliva',
    label: 'saliva',
    quality01: 0.5,
    evaporatePerHour: 6.0,
    frictionBurnPerSec: 0.085,
    note: 'Act-sized; idle minutes; friction burns fast — spit needs re-application.',
  },
  semen: {
    kind: 'semen',
    label: 'semen',
    quality01: 0.28,
    evaporatePerHour: 5.0,
    frictionBurnPerSec: 0.06,
    note: 'Effective but poor/short-lived lubricant (~minutes of useful slick).',
  },
  preEjaculate: {
    kind: 'preEjaculate',
    label: 'pre-ejaculate',
    quality01: 0.34,
    evaporatePerHour: 7.0,
    frictionBurnPerSec: 0.09,
    note: 'Tiny male arousal volume — flashes off quickly under friction.',
  },
  oilRefined: {
    kind: 'oilRefined',
    label: 'refined oil',
    quality01: 0.92,
    evaporatePerHour: 0.08,
    frictionBurnPerSec: 0.006,
    note: 'Purpose lube; idle hours; friction-resistant — low-effort lasting anal/mammary prep.',
  },
  oilImprovised: {
    kind: 'oilImprovised',
    label: 'improvised oil',
    quality01: 0.55,
    evaporatePerHour: 0.18,
    frictionBurnPerSec: 0.014,
    note: 'Butter / cooking oil; hours-scale idle; slower friction burn than spit; irritation later.',
  },
  plantExtract: {
    kind: 'plantExtract',
    label: 'plant extract',
    quality01: 0.7,
    evaporatePerHour: 0.45,
    frictionBurnPerSec: 0.022,
    note: 'Harvest volume later; slower than spit, faster than refined oil.',
  },
  slugMucin: {
    kind: 'slugMucin',
    label: 'slug mucin',
    quality01: 0.88,
    evaporatePerHour: 0.12,
    frictionBurnPerSec: 0.008,
    note: 'Fantasy infestation slick; persistent under friction; wriggle stimulus later.',
  },
};

/** Soft cap on summed wet01 per orifice before blend clamp. */
export const ORIFICE_SLICK_WET_CAP = 1.35;

export type OrificeSlickById = Partial<Record<OrificeId, OrificeSlickLayer[]>>;

export interface OrificeSlickReport {
  orifice: OrificeId;
  wet01: number;
  quality01: number;
  dominant: LubricantKind | null;
  layers: OrificeSlickLayer[];
  /** Short Lab tag, e.g. "anus 42% · vaginal secretion". */
  label: string;
  /** Present-tense flavor when wet. */
  flavor: string | null;
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

export function catalogEntry(kind: LubricantKind): LubricantCatalogEntry {
  return LUBRICANT_CATALOG[kind];
}

export function normalizeLayers(
  layers: OrificeSlickLayer[] | undefined
): OrificeSlickLayer[] {
  if (!layers?.length) return [];
  const byKind = new Map<LubricantKind, OrificeSlickLayer>();
  for (const layer of layers) {
    if (!(layer.amount01 > 1e-6)) continue;
    const prev = byKind.get(layer.kind);
    if (!prev) {
      byKind.set(layer.kind, {
        kind: layer.kind,
        amount01: Math.max(0, layer.amount01),
        quality01: clamp01(layer.quality01),
      });
      continue;
    }
    const total = prev.amount01 + layer.amount01;
    const quality01 =
      total > 1e-6
        ? (prev.quality01 * prev.amount01 + layer.quality01 * layer.amount01) /
          total
        : prev.quality01;
    byKind.set(layer.kind, {
      kind: layer.kind,
      amount01: total,
      quality01: clamp01(quality01),
    });
  }
  return [...byKind.values()].sort((a, b) => b.amount01 - a.amount01);
}

export function blendOrificeSlick(layers: OrificeSlickLayer[] | undefined): {
  wet01: number;
  quality01: number;
  dominant: LubricantKind | null;
  layers: OrificeSlickLayer[];
} {
  const normalized = normalizeLayers(layers);
  if (!normalized.length) {
    return { wet01: 0, quality01: 0, dominant: null, layers: [] };
  }
  const rawWet = normalized.reduce((sum, l) => sum + l.amount01, 0);
  const wet01 = Math.min(ORIFICE_SLICK_WET_CAP, rawWet);
  let qualityAcc = 0;
  for (const l of normalized) {
    qualityAcc += l.quality01 * l.amount01;
  }
  const quality01 = rawWet > 1e-6 ? clamp01(qualityAcc / rawWet) : 0;
  return {
    wet01,
    quality01,
    dominant: normalized[0]?.kind ?? null,
    layers: normalized,
  };
}

export function describeOrificeSlick(
  orifice: OrificeId,
  layers: OrificeSlickLayer[] | undefined
): OrificeSlickReport {
  const blend = blendOrificeSlick(layers);
  if (blend.wet01 < 0.02 || !blend.dominant) {
    return {
      orifice,
      wet01: 0,
      quality01: 0,
      dominant: null,
      layers: [],
      label: `${orifice} dry`,
      flavor: null,
    };
  }
  const entry = catalogEntry(blend.dominant);
  const label = `${orifice} ${(blend.wet01 * 100).toFixed(0)}% · ${entry.label} · q${(blend.quality01 * 100).toFixed(0)}`;
  const flavor = `a ${entry.label} slick wetting the ${orifice}`;
  return {
    orifice,
    wet01: blend.wet01,
    quality01: blend.quality01,
    dominant: blend.dominant,
    layers: blend.layers,
    label,
    flavor,
  };
}

/**
 * Add lubricant to an orifice layer stack (merges same kind).
 * amount01 is additive; quality defaults from catalog unless overridden.
 */
export function addOrificeSlickLayer(
  layers: OrificeSlickLayer[] | undefined,
  kind: LubricantKind,
  amount01: number,
  quality01?: number
): OrificeSlickLayer[] {
  if (!(amount01 > 1e-6)) return normalizeLayers(layers);
  const entry = catalogEntry(kind);
  return normalizeLayers([
    ...(layers ?? []),
    {
      kind,
      amount01,
      quality01: quality01 != null ? clamp01(quality01) : entry.quality01,
    },
  ]);
}

/** Evaporate each layer by its catalog dry-out rate. */
export function advanceOrificeSlickLayers(
  layers: OrificeSlickLayer[] | undefined,
  hours: number
): OrificeSlickLayer[] {
  if (!(hours > 0) || !layers?.length) return normalizeLayers(layers);
  const next: OrificeSlickLayer[] = [];
  for (const layer of layers) {
    const rate = catalogEntry(layer.kind).evaporatePerHour;
    const remain = layer.amount01 * Math.exp(-rate * hours);
    if (remain > 0.002) {
      next.push({ ...layer, amount01: remain });
    }
  }
  return normalizeLayers(next);
}

export interface FrictionSpendResult {
  layers: OrificeSlickLayer[];
  /** Total amount01 removed this beat. */
  spent01: number;
  wetBefore: number;
  wetAfter: number;
}

/**
 * Kind-weighted friction spend: each layer thins by
 * amount × exp(−frictionBurnPerSec × frictionLoad01 × seconds).
 * Mixed films lose proportional to amount; oils outlast saliva/secretion.
 */
export function spendOrificeSlickFriction(
  layers: OrificeSlickLayer[] | undefined,
  input: { seconds: number; frictionLoad01: number }
): FrictionSpendResult {
  const before = blendOrificeSlick(layers);
  const seconds = Math.max(0, input.seconds);
  const load = Math.max(0, Math.min(1.5, input.frictionLoad01));
  if (!(seconds > 0) || !(load > 1e-6) || !layers?.length) {
    return {
      layers: normalizeLayers(layers),
      spent01: 0,
      wetBefore: before.wet01,
      wetAfter: before.wet01,
    };
  }
  const next: OrificeSlickLayer[] = [];
  let spent01 = 0;
  for (const layer of normalizeLayers(layers)) {
    const burn = catalogEntry(layer.kind).frictionBurnPerSec;
    const remain = layer.amount01 * Math.exp(-burn * load * seconds);
    const lost = Math.max(0, layer.amount01 - remain);
    spent01 += lost;
    if (remain > 0.002) {
      next.push({ ...layer, amount01: remain });
    }
  }
  const normalized = normalizeLayers(next);
  return {
    layers: normalized,
    spent01,
    wetBefore: before.wet01,
    wetAfter: blendOrificeSlick(normalized).wet01,
  };
}

/** Map cloth/skin soil kinds onto lubricant kinds for passive writers. */
export function lubricantKindFromSoilKind(
  soilKind: string
): LubricantKind | null {
  switch (soilKind) {
    case 'arousalFluid':
    case 'vaginalDischarge':
      return 'vaginalSecretion';
    case 'semen':
      return 'semen';
    default:
      return null;
  }
}

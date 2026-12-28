import type { AttackTargetKey } from './attackTargets';
import type { StanceLine } from './stances';

/**
 * Fighting styles — counter-aim decision bias + per-aim accuracy boons/banes.
 * Discipline 0 = haphazard (near-uniform aim); 1 = follows the matrix closely.
 */

export const FIGHTING_STYLE_IDS = [
  'undisciplined',
  'hopeless',
  'caelinKnight',
  'ilianLancer',
  'crafty',
  'lorcaBlade',
  'pheraeArcher',
  'brigand',
  'rustic',
] as const;

export type FightingStyleId = (typeof FIGHTING_STYLE_IDS)[number];

export const AIM_TARGET_LINE: Record<AttackTargetKey, StanceLine> = {
  head: 'high',
  chest: 'mid',
  stomach: 'mid',
  armLeft: 'mid',
  armRight: 'mid',
  groin: 'low',
  legLeft: 'low',
  legRight: 'low',
};

export const ALL_AIM_TARGETS: readonly AttackTargetKey[] = [
  'head',
  'chest',
  'stomach',
  'armLeft',
  'armRight',
  'groin',
  'legLeft',
  'legRight',
];

export interface FightingStyleDef {
  id: FightingStyleId;
  label: string;
  /**
   * How strongly counters follow style bias + exposure react (0–1).
   * Low → near-random aim; high → tactical opposite-line / preferred zones.
   */
  discipline: number;
  /**
   * Baseline counter-aim preference weights (≥0). Missing aims get a small floor.
   */
  counterBias: Partial<Record<AttackTargetKey, number>>;
  /**
   * Extra weight when the opponent’s current aim sits on that line
   * (striking low → vulnerable high, etc.).
   */
  exposureReact: Record<StanceLine, Partial<Record<AttackTargetKey, number>>>;
  /**
   * Additive attacker-miss chance by aim.
   * Negative = boon (easier to land); positive = bane (more misses).
   */
  aimMissMod: Partial<Record<AttackTargetKey, number>>;
}

const OPPOSITE_HIGH: Partial<Record<AttackTargetKey, number>> = {
  head: 2.4,
  chest: 1.1,
  armLeft: 0.6,
  armRight: 0.6,
};

const OPPOSITE_LOW: Partial<Record<AttackTargetKey, number>> = {
  groin: 2.2,
  legLeft: 1.5,
  legRight: 1.5,
  stomach: 0.7,
};

const OPPOSITE_MID: Partial<Record<AttackTargetKey, number>> = {
  head: 1.0,
  groin: 1.0,
  chest: 0.8,
  stomach: 0.8,
};

/** Flat bane on every aim zone (Hopeless). */
function allAimBane(amount: number): Partial<Record<AttackTargetKey, number>> {
  const out: Partial<Record<AttackTargetKey, number>> = {};
  for (const k of ALL_AIM_TARGETS) out[k] = amount;
  return out;
}

export const FIGHTING_STYLES: Record<FightingStyleId, FightingStyleDef> = {
  undisciplined: {
    id: 'undisciplined',
    label: 'Undisciplined',
    discipline: 0.22,
    counterBias: {
      chest: 1.2,
      stomach: 1.0,
      head: 0.7,
      armLeft: 0.8,
      armRight: 0.8,
      groin: 0.6,
      legLeft: 0.7,
      legRight: 0.7,
    },
    exposureReact: {
      high: { groin: 0.5, legLeft: 0.35, legRight: 0.35 },
      mid: { chest: 0.4, head: 0.25 },
      low: { head: 0.5, chest: 0.35 },
    },
    aimMissMod: {
      head: 0.05,
      groin: 0.04,
      legLeft: 0.03,
      legRight: 0.03,
      armLeft: 0.02,
      armRight: 0.02,
    },
  },

  hopeless: {
    id: 'hopeless',
    label: 'Hopeless',
    discipline: 0.08,
    counterBias: {
      chest: 1,
      stomach: 1,
      head: 1,
      armLeft: 1,
      armRight: 1,
      groin: 1,
      legLeft: 1,
      legRight: 1,
    },
    exposureReact: {
      high: { chest: 0.2 },
      mid: { chest: 0.2 },
      low: { chest: 0.2 },
    },
    aimMissMod: allAimBane(0.07),
  },

  caelinKnight: {
    id: 'caelinKnight',
    label: 'Caelin Knight',
    discipline: 0.86,
    counterBias: {
      head: 1.6,
      chest: 1.8,
      armLeft: 1.1,
      armRight: 1.1,
      stomach: 0.7,
      groin: 0.35,
      legLeft: 0.45,
      legRight: 0.45,
    },
    exposureReact: {
      high: OPPOSITE_LOW,
      mid: { head: 1.2, chest: 1.0, groin: 0.6 },
      low: OPPOSITE_HIGH,
    },
    aimMissMod: {
      head: -0.04,
      chest: -0.035,
      armLeft: -0.02,
      armRight: -0.02,
      groin: 0.03,
      legLeft: 0.02,
      legRight: 0.02,
    },
  },

  ilianLancer: {
    id: 'ilianLancer',
    label: 'Ilian Lancer',
    discipline: 0.8,
    counterBias: {
      stomach: 2.0,
      groin: 1.8,
      chest: 1.0,
      legLeft: 0.9,
      legRight: 0.9,
      head: 0.25,
      armLeft: 0.55,
      armRight: 0.55,
    },
    exposureReact: {
      high: { stomach: 1.4, groin: 1.6, legLeft: 0.7, legRight: 0.7 },
      mid: { stomach: 1.5, groin: 1.2 },
      low: { chest: 1.0, head: 0.4, stomach: 0.8 },
    },
    aimMissMod: {
      stomach: -0.05,
      groin: -0.045,
      head: 0.06,
      chest: -0.01,
    },
  },

  crafty: {
    id: 'crafty',
    label: 'Crafty',
    discipline: 0.78,
    counterBias: {
      groin: 1.9,
      head: 1.7,
      armLeft: 1.0,
      armRight: 1.0,
      chest: 0.7,
      stomach: 0.8,
      legLeft: 0.6,
      legRight: 0.6,
    },
    exposureReact: {
      high: { groin: 2.0, legLeft: 0.8, legRight: 0.8 },
      mid: { head: 1.3, groin: 1.3 },
      low: { head: 2.0, armLeft: 0.7, armRight: 0.7 },
    },
    aimMissMod: {
      groin: -0.05,
      head: -0.04,
      chest: 0.02,
      stomach: 0.015,
    },
  },

  lorcaBlade: {
    id: 'lorcaBlade',
    label: 'Lorca Blade',
    discipline: 0.72,
    counterBias: {
      chest: 1.3,
      armLeft: 1.2,
      armRight: 1.2,
      head: 1.1,
      stomach: 0.9,
      groin: 0.7,
      legLeft: 0.8,
      legRight: 0.8,
    },
    exposureReact: {
      high: OPPOSITE_LOW,
      mid: OPPOSITE_MID,
      low: OPPOSITE_HIGH,
    },
    aimMissMod: {
      armLeft: -0.025,
      armRight: -0.025,
      chest: -0.02,
      head: -0.015,
    },
  },

  pheraeArcher: {
    id: 'pheraeArcher',
    label: 'Pherae Archer',
    discipline: 0.55,
    counterBias: {
      chest: 1.4,
      stomach: 1.1,
      head: 0.9,
      legLeft: 0.8,
      legRight: 0.8,
      groin: 0.5,
      armLeft: 0.7,
      armRight: 0.7,
    },
    exposureReact: {
      high: { legLeft: 0.8, legRight: 0.8, groin: 0.6 },
      mid: { chest: 0.7, head: 0.5 },
      low: { chest: 0.8, head: 0.6 },
    },
    aimMissMod: {
      chest: -0.02,
      head: 0.03,
      groin: 0.025,
    },
  },

  brigand: {
    id: 'brigand',
    label: 'Brigand',
    discipline: 0.14,
    counterBias: {
      chest: 1.3,
      head: 1.1,
      armLeft: 1.0,
      armRight: 1.0,
      stomach: 0.9,
      groin: 0.8,
      legLeft: 0.7,
      legRight: 0.7,
    },
    exposureReact: {
      high: { chest: 0.3, head: 0.3 },
      mid: { chest: 0.3 },
      low: { chest: 0.3, head: 0.2 },
    },
    aimMissMod: {
      head: 0.04,
      groin: 0.035,
      legLeft: 0.025,
      legRight: 0.025,
    },
  },

  rustic: {
    id: 'rustic',
    label: 'Rustic',
    discipline: 0.4,
    counterBias: {
      chest: 1.4,
      stomach: 1.2,
      armLeft: 1.0,
      armRight: 1.0,
      head: 0.6,
      groin: 0.5,
      legLeft: 0.9,
      legRight: 0.9,
    },
    exposureReact: {
      high: { legLeft: 0.7, legRight: 0.7, stomach: 0.5 },
      mid: { chest: 0.6, stomach: 0.5 },
      low: { chest: 0.7, head: 0.35 },
    },
    aimMissMod: {
      head: 0.035,
      groin: 0.03,
      chest: -0.015,
    },
  },
};

export function getFightingStyle(
  id: FightingStyleId | null | undefined
): FightingStyleDef {
  if (id && FIGHTING_STYLES[id]) return FIGHTING_STYLES[id];
  return FIGHTING_STYLES.undisciplined;
}

export function formatFightingStyleLabel(
  id: FightingStyleId | null | undefined
): string {
  return getFightingStyle(id).label;
}

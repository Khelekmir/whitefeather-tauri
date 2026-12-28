import type { AttackTargetKey } from './attackTargets';

/**
 * Combination attacks — one swing period opens multiple aim QTEs on the same
 * encounter clock (staggered land times). Each strike resolves like a normal hit.
 */

export interface ComboStrike {
  aim: AttackTargetKey;
  /** Seconds after the parent swing’s nominal land time (first is usually 0). */
  delaySeconds: number;
}

export interface CombinationAttackDef {
  id: string;
  label: string;
  /** Short lab blurb (aims + timing). */
  description: string;
  /** Units that may select this as Player. */
  unitIds: readonly string[];
  strikes: readonly ComboStrike[];
}

export const COMBINATION_ATTACK_IDS = [
  'sainDoubleAttack',
  'kentWideSlash',
] as const;

export type CombinationAttackId = (typeof COMBINATION_ATTACK_IDS)[number];

/** Default stagger between successive combo strikes (seconds). */
export const COMBO_STRIKE_SEPARATION_SECONDS = 0.5;

export const COMBINATION_ATTACKS: Record<
  CombinationAttackId,
  CombinationAttackDef
> = {
  sainDoubleAttack: {
    id: 'sainDoubleAttack',
    label: 'Double Attack',
    description: 'Two chest thrusts, 0.5s apart.',
    unitIds: ['unit_sain'],
    strikes: [
      { aim: 'chest', delaySeconds: 0 },
      { aim: 'chest', delaySeconds: COMBO_STRIKE_SEPARATION_SECONDS },
    ],
  },
  kentWideSlash: {
    id: 'kentWideSlash',
    label: 'Wide Slash',
    description: 'Left arm → right arm → chest, 0.5s between strikes.',
    unitIds: ['unit_kent'],
    strikes: [
      { aim: 'armLeft', delaySeconds: 0 },
      { aim: 'armRight', delaySeconds: COMBO_STRIKE_SEPARATION_SECONDS },
      {
        aim: 'chest',
        delaySeconds: COMBO_STRIKE_SEPARATION_SECONDS * 2,
      },
    ],
  },
};

export function getCombinationAttack(
  id: CombinationAttackId | null | undefined
): CombinationAttackDef | null {
  if (!id) return null;
  return COMBINATION_ATTACKS[id] ?? null;
}

/** Combos the given unit may select when fighting as Player. */
export function listCombinationAttacksForUnit(
  unitId: string | null | undefined
): CombinationAttackDef[] {
  if (!unitId) return [];
  return COMBINATION_ATTACK_IDS.map((id) => COMBINATION_ATTACKS[id]).filter(
    (def) => def.unitIds.includes(unitId)
  );
}

export function formatCombinationAttackLabel(
  id: CombinationAttackId | null | undefined
): string {
  return getCombinationAttack(id)?.label ?? 'Normal';
}

/** First strike aim — used for NPC exposure react / lab summaries. */
export function combinationPrimaryAim(
  def: CombinationAttackDef
): AttackTargetKey {
  return def.strikes[0]?.aim ?? 'chest';
}

import type { Unit as DetailedUnit } from '../../types/characters';
import { getBloodStatus } from './bloodVolume';
import { COMBAT_TUNING } from './combatTuning';
import { deriveHealthFromItemized } from './deriveHealthPool';
import { roundToThousandths } from './penalties';

export type IncapacitationCause =
  | 'woundHp'
  | 'bloodCollapse'
  | 'heart'
  | null;

export interface SyncCombatIncapacitationResult {
  healthCurrent: number;
  healthCap: number;
  shockLoad: number;
  hpFraction: number;
  /** True after sync. */
  incapacitated: boolean;
  /** Why they are down (priority: heart → woundHp → blood). */
  cause: IncapacitationCause;
  /** Newly set this call. */
  becameIncapacitated: boolean;
  /** Cleared this call. */
  recovered: boolean;
  bloodLostFraction: number;
}

function heartKeepsDown(unit: DetailedUnit): boolean {
  const heart = unit.combatStats.organs?.heart ?? 1;
  return heart <= COMBAT_TUNING.woundHp.heartIncapIntegrityMax;
}

/**
 * Recompute wound HP from itemized parts and sync `incapacitated`.
 *
 * Gates (any → downed):
 * - derived HP empty (shock budget full)
 * - blood lost ≥ collapse threshold
 * - heart integrity at/below floor (keeps down after pierce)
 *
 * Clears incap when none of the above hold (wound healed, blood restored, heart ok).
 */
export function syncCombatIncapacitation(
  unit: DetailedUnit
): SyncCombatIncapacitationResult {
  const base = unit.combatStats.base;
  const healthCap = Math.max(1e-6, base.health);
  const derived = deriveHealthFromItemized(
    unit.combatStats.itemizedHealth,
    healthCap,
    base.bloodLoss ?? 0
  );
  base.healthCurrent = derived.healthCurrent;

  const blood = getBloodStatus(unit);
  const collapseAt = COMBAT_TUNING.bloodStamina.collapseLostFraction;
  const eps = COMBAT_TUNING.woundHp.incapHealthEpsilon;
  const hpEmpty = derived.hpFraction <= eps || derived.healthCurrent <= eps * healthCap;
  const bloodCollapsed = blood.lostFraction >= collapseAt;
  const heartDown = heartKeepsDown(unit);

  let cause: IncapacitationCause = null;
  if (heartDown) cause = 'heart';
  else if (hpEmpty) cause = 'woundHp';
  else if (bloodCollapsed) cause = 'bloodCollapse';

  const shouldIncap = cause != null;
  const was = !!unit.combatStats.incapacitated;
  unit.combatStats.incapacitated = shouldIncap;

  return {
    healthCurrent: derived.healthCurrent,
    healthCap,
    shockLoad: derived.shockLoad,
    hpFraction: derived.hpFraction,
    incapacitated: shouldIncap,
    cause,
    becameIncapacitated: shouldIncap && !was,
    recovered: !shouldIncap && was,
    bloodLostFraction: roundToThousandths(blood.lostFraction),
  };
}

export function formatIncapacitationCause(cause: IncapacitationCause): string {
  switch (cause) {
    case 'woundHp':
      return 'wound shock (HP depleted)';
    case 'bloodCollapse':
      return 'blood collapse';
    case 'heart':
      return 'heart trauma';
    default:
      return 'unknown';
  }
}

import type { Unit as DetailedUnit } from '../../types/characters';
import type { Item } from '../../types/items';
import { getBloodStatus } from './bloodVolume';
import { COMBAT_TUNING } from './combatTuning';
import { summarizeBleed } from './deriveHealthPool';
import { roundToThousandths } from './penalties';
import { tickBleed } from './tickBleed';

/** Minimal fighter shape shared with Battleground / resolve (avoid circular import). */
export type AcuteBleedFighter = {
  unit: DetailedUnit;
  itemsById: Record<string, Item>;
};

export interface AcuteBleedTickResult {
  fighter: AcuteBleedFighter;
  /** Minutes simulated (0 if skipped). */
  minutes: number;
  bloodLossDelta: number;
  /** Compact log lines (empty if skipped / no volume change worth noting). */
  log: string[];
}

/**
 * Advance a short bleed interval after a wounding connect so blood volume can
 * inch during encounters without waiting for Pass. No-op when tuner is 0,
 * minutes ≤ 0, or there is no active bleed rate.
 */
export function applyAcuteBleedTick(
  fighter: AcuteBleedFighter,
  opts?: { minutes?: number }
): AcuteBleedTickResult {
  const minutes = Math.max(
    0,
    opts?.minutes ?? COMBAT_TUNING.acuteBleedTickMinutes
  );
  const rate = summarizeBleed(fighter.unit.combatStats.itemizedHealth)
    .totalBleedRate;
  if (minutes <= 0 || rate <= 0) {
    return { fighter, minutes: 0, bloodLossDelta: 0, log: [] };
  }

  const before = getBloodStatus(fighter.unit);
  const tick = tickBleed(fighter, minutes);
  const after = getBloodStatus(tick.fighter.unit);
  const delta = roundToThousandths(
    Math.max(0, after.lostLiters - before.lostLiters)
  );
  const projectedPerMin = roundToThousandths(
    rate * COMBAT_TUNING.bleedToBloodLossScale
  );

  const log: string[] = [
    `Acute bleed ${minutes.toFixed(2)} min · rate ${rate.toFixed(2)} (≈${projectedPerMin.toFixed(3)} L/min) · volume −${delta.toFixed(3)} L → ${after.remainingLiters.toFixed(2)}/${after.volumeLiters.toFixed(2)} L (${after.lossClass}).`,
  ];
  if (tick.fighter.unit.combatStats.incapacitated && !fighter.unit.combatStats.incapacitated) {
    log.push(
      `${tick.fighter.unit.name} is incapacitated after acute bleed.`
    );
  }

  return {
    fighter: tick.fighter,
    minutes,
    bloodLossDelta: delta,
    log,
  };
}

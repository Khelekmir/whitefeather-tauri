import { BODY_PARTS, type Unit as DetailedUnit } from '../../types/characters';
import {
  applyBleedSoilToLoadout,
  type BleedSoilEntry,
} from './bleedClothSoil';
import {
  calcBloodCombatPenalties,
  getBloodStatus,
} from './bloodVolume';
import { COMBAT_TUNING } from './combatTuning';
import {
  calcPartBleedRate,
  getExternalBleedIntensity,
  getInternalBleedIntensity,
  isExternalBleedPinned,
} from './deriveHealthPool';
import { roundToThousandths } from './penalties';
import type { Item } from '../../types/items';
import {
  applyNaturalHealing,
  clotRatePerMinute,
  clotRatePerMinuteInternal,
} from './woundCare';
import { fadeAllBruises, bruiseFlavor } from './bruise';
import { aggravateLodgedArrows } from './lodgedArrow';
import { formatBodyPartLabel } from '../../types/characters';
import {
  formatIncapacitationCause,
  syncCombatIncapacitation,
} from './syncCombatIncapacitation';

/** Fighter bank for bleed ticks (avoids importing resolveBasicAttack). */
export type BleedTickFighter = {
  unit: DetailedUnit;
  itemsById: Record<string, Item>;
};

export interface BleedTickResult {
  log: string[];
  /** Minutes simulated. */
  minutes: number;
  bloodLossDelta: number;
  staminaDelta: number;
  totalBleedRate: number;
  /** Cloth/armor blood soil deposited this tick. */
  soilEntries: BleedSoilEntry[];
  fighter: BleedTickFighter;
}

/**
 * Advance bleeding + natural healing by `minutes`.
 *
 * - Raises part.health via natural heal (bandage / vulnerary accelerate).
 * - Increases systemic bloodLoss in **liters** from current bleed rates.
 * - Drains stamina points directly + blood-fraction stamina effectiveness applies in combat.
 * - Soils covering armor/clothing from active bleeds (innermost layer first).
 * - Clots (reduces part.bleed) over time — faster when dressed / vulnerary;
 *   ruined undressed parts stay at max bleed.
 *
 * Also used for the short post-hit acute bleed tick (`applyAcuteBleedTick` /
 * `COMBAT_TUNING.acuteBleedTickMinutes`) so volume can inch without Pass.
 */
export function tickBleed(
  fighterIn: BleedTickFighter,
  minutes: number
): BleedTickResult {
  const fighter: BleedTickFighter = {
    unit: structuredClone(fighterIn.unit) as DetailedUnit,
    itemsById: structuredClone(fighterIn.itemsById),
  };
  const log: string[] = [];
  const dt = Math.max(0, minutes);
  const base = fighter.unit.combatStats.base;
  const itemized = fighter.unit.combatStats.itemizedHealth;

  if (dt <= 0) {
    return {
      log: ['No time passed.'],
      minutes: 0,
      bloodLossDelta: 0,
      staminaDelta: 0,
      totalBleedRate: 0,
      soilEntries: [],
      fighter,
    };
  }

  // Hypovolemia uses blood already lost *before* this interval.
  const bloodBefore = getBloodStatus(fighter.unit);
  const lostFrac = bloodBefore.lostFraction;

  // Lodged shafts wriggle with time/movement — raises internal before rate sum.
  const aggravated = aggravateLodgedArrows(itemized, { minutes: dt });
  if (aggravated.log.length > 0) {
    log.push(
      `Lodged arrows shift: ${aggravated.parts
        .slice(0, 3)
        .map((p) => formatBodyPartLabel(p))
        .join(', ')}${aggravated.parts.length > 3 ? '…' : ''}.`
    );
  }

  let totalRate = 0;
  for (const part of BODY_PARTS) {
    totalRate += calcPartBleedRate(part, itemized[part], lostFrac);
  }

  const bloodLossDelta = roundToThousandths(
    totalRate * dt * COMBAT_TUNING.bleedToBloodLossScale
  );
  const staminaDelta = roundToThousandths(
    totalRate * dt * COMBAT_TUNING.bleedToStaminaScale
  );

  base.bloodLoss = roundToThousandths((base.bloodLoss ?? 0) + bloodLossDelta);
  base.staminaCurrent = Math.max(
    0,
    roundToThousandths(base.staminaCurrent - staminaDelta)
  );

  // Soil from rates during this interval (before clotting reduces intensity).
  const soil = applyBleedSoilToLoadout(fighter.unit, fighter.itemsById, dt);

  for (const part of BODY_PARTS) {
    const s = itemized[part];
    if (!s) continue;

    // —— External channel (can clot fully to 0 while wound still open) ——
    if (isExternalBleedPinned(s)) {
      // Undressed ruin without pressure: no clotting; intensity relapses toward full
      // spray (does not instantly snap to 1 when pressure is released).
      const ceiling = COMBAT_TUNING.unclottableRuinedIntensity;
      const climb = COMBAT_TUNING.ruinedBleedRelapsePerMinute * dt;
      s.bleed = Math.min(ceiling, Math.max(0, s.bleed) + climb);
    } else if (getExternalBleedIntensity(s) <= 0) {
      s.bleed = 0;
    } else {
      const clotExt =
        clotRatePerMinute(s, {
          bloodLostFraction: lostFrac,
          bodyPartId: part,
        }) * dt;
      s.bleed = Math.max(0, s.bleed - clotExt);
    }

    // —— Internal channel (dressing irrelevant; always clotable) ——
    if (getInternalBleedIntensity(s) <= 0) {
      s.internalBleed = 0;
    } else {
      const clotInt = clotRatePerMinuteInternal(s) * dt;
      s.internalBleed = Math.max(0, s.internalBleed - clotInt);
    }
  }

  const heal = applyNaturalHealing(itemized, dt);
  const bruiseChanged = fadeAllBruises(itemized, dt);

  const blood = getBloodStatus(fighter.unit);
  const bloodPen = calcBloodCombatPenalties(blood.remainingFraction);
  const sync = syncCombatIncapacitation(fighter.unit);

  log.push(
    `${fighter.unit.name}: ${dt} min — bleed rate ${totalRate.toFixed(2)} → lost +${bloodLossDelta.toFixed(3)} L (total ${base.bloodLoss.toFixed(3)} / ${blood.volumeLiters.toFixed(2)} L), stamina −${staminaDelta}.`
  );
  if (heal.healedParts.length > 0) {
    log.push(
      `Natural heal: ${heal.healedParts
        .map((p) => formatBodyPartLabel(p))
        .join(', ')}.`
    );
  }
  if (heal.clearedCare.length > 0) {
    log.push(
      `Care removed (healed): ${heal.clearedCare
        .map((p) => formatBodyPartLabel(p))
        .join(', ')}.`
    );
  }
  if (bruiseChanged.length > 0) {
    const sample = bruiseChanged.slice(0, 3).map((p) => {
      const sev = itemized[p]?.bruise ?? 0;
      const fl = bruiseFlavor(sev);
      const ib = itemized[p]?.internalBleed ?? 0;
      if (ib > COMBAT_TUNING.bruise.activeInternalThreshold) {
        return `${formatBodyPartLabel(p)} settling (${fl.label})`;
      }
      return `${formatBodyPartLabel(p)}${sev > 0 ? ` (${fl.label})` : ' (cleared)'}`;
    });
    const anySettling = bruiseChanged.some(
      (p) =>
        (itemized[p]?.internalBleed ?? 0) >
        COMBAT_TUNING.bruise.activeInternalThreshold
    );
    log.push(
      `${anySettling ? 'Bruises shifting' : 'Bruises easing'}: ${sample.join(', ')}${
        bruiseChanged.length > 3 ? '…' : ''
      }.`
    );
  }
  const collapseAt = COMBAT_TUNING.bloodStamina.collapseLostFraction;
  const deathAt = COMBAT_TUNING.bloodStamina.deathLostFraction;

  // Death (~50% lost) — exsanguination. Wound HP bar is separate; force empty for UI.
  if (blood.lostFraction >= deathAt) {
    base.staminaCurrent = 0;
    base.healthCurrent = 0;
    fighter.unit.combatStats.incapacitated = true;
    log.push(
      `${fighter.unit.name} dies from blood loss (${(blood.lostFraction * 100).toFixed(0)}% lost · ${blood.lossClass}).`
    );
  } else if (blood.lostFraction >= collapseAt) {
    // Collapse / faint (~40% lost) — stamina gone + incapacitated; soft margin to death.
    if (base.staminaCurrent > 0) {
      base.staminaCurrent = 0;
      log.push(
        `${fighter.unit.name} collapses from blood loss — stamina depleted (${(blood.lostFraction * 100).toFixed(0)}% lost · ${blood.lossClass}).`
      );
    }
    if (sync.becameIncapacitated && sync.cause === 'bloodCollapse') {
      log.push(
        `${fighter.unit.name} is incapacitated — ${formatIncapacitationCause('bloodCollapse')}.`
      );
    } else if (!fighter.unit.combatStats.incapacitated) {
      // sync already ran before death check; re-assert collapse gate
      fighter.unit.combatStats.incapacitated = true;
      log.push(
        `${fighter.unit.name} is incapacitated — ${formatIncapacitationCause('bloodCollapse')}.`
      );
    }
  } else if (sync.becameIncapacitated && sync.cause) {
    log.push(
      `${fighter.unit.name} is incapacitated — ${formatIncapacitationCause(sync.cause)}.`
    );
  } else if (sync.recovered) {
    log.push(`${fighter.unit.name} is no longer incapacitated.`);
  }

  log.push(
    `Blood remaining ${(blood.remainingFraction * 100).toFixed(0)}% (${blood.lossClass}) · stamina factor ${bloodPen.stamina.toFixed(2)} · wound HP ${sync.healthCurrent.toFixed(1)}/${base.health} (shock ${sync.shockLoad.toFixed(1)}).`
  );
  if (soil.soiledNames.length > 0) {
    const byName = new Map<string, number>();
    for (const e of soil.entries) {
      byName.set(e.name, (byName.get(e.name) ?? 0) + e.amount01);
    }
    const bits = [...byName.entries()]
      .map(([name, amt]) => `${name} (+${(amt * 100).toFixed(0)} wet)`)
      .join(', ');
    log.push(`Bleed soaks into cloth: ${bits}.`);
  }
  if (totalRate > 0) {
    log.push(`Remaining bleed rate after clotting: ${totalRate.toFixed(2)}.`);
  } else {
    log.push('Bleeding has stopped.');
  }

  return {
    log,
    minutes: dt,
    bloodLossDelta,
    staminaDelta,
    totalBleedRate: totalRate,
    soilEntries: soil.entries,
    fighter,
  };
}

import type { Unit as DetailedUnit } from '../../types/characters';
import type { Item } from '../../types/items';
import {
  calcDefenseChancesVsAttacker,
  type DefenseChances,
} from './calcDefenseChances';
import { calcDodgeStamina, calcParryStamina } from './calcStaminaLoss';
import { roundToThousandths } from './penalties';
import { COMBAT_LOG_TAG } from './combatLogTags';
import type { FighterState } from './resolveBasicAttack';
import { calcTraumaPenalties } from './traumaFlags';

export type NpcDefenseOutcome = 'dodge' | 'parry' | 'none';

export interface NpcDefenseResult {
  outcome: NpcDefenseOutcome;
  chances: DefenseChances;
  /** Defender after stamina spend on success; unchanged reference on `none`. */
  defender: FighterState;
  log: string[];
  roll: number;
}

export interface NpcDefenseOptions {
  /** Injected RNG for tests; default Math.random */
  rng?: () => number;
}

function cloneFighter(f: FighterState): FighterState {
  return {
    unit: structuredClone(f.unit) as DetailedUnit,
    itemsById: structuredClone(f.itemsById) as Record<string, Item>,
  };
}

/** Apply a known dodge/parry (QTE band zoning) — no RNG. */
export function applyNpcDefenseOutcome(
  attackerIn: FighterState,
  defenderIn: FighterState,
  outcome: 'dodge' | 'parry',
  chances: DefenseChances,
  detail?: string
): NpcDefenseResult {
  const trauma = calcTraumaPenalties(
    defenderIn.unit.combatStats.itemizedHealth,
    defenderIn.unit.combatStats.organs
  );
  const defender = cloneFighter(defenderIn);
  const log: string[] = [];
  const detailBit = detail ? `, ${detail}` : '';

  if (outcome === 'dodge') {
    const cost = calcDodgeStamina('precise', trauma.staminaDrainMult);
    const b = defender.unit.combatStats.base;
    b.staminaCurrent = Math.max(
      0,
      roundToThousandths(b.staminaCurrent - cost)
    );
    log.push(
      `${COMBAT_LOG_TAG.dodge} ${defender.unit.name} dodges ${attackerIn.unit.name}'s attack (QTE edge zone · dodge ${(chances.dodge * 100).toFixed(0)}%${detailBit}). Stamina −${cost} → ${b.staminaCurrent}. · no wound`
    );
    return { outcome: 'dodge', chances, defender, log, roll: 0 };
  }

  const cost = calcParryStamina({
    quality: 'clean',
    attackerCon: attackerIn.unit.combatStats.base.constitution,
    defenderCon: defender.unit.combatStats.base.constitution,
    staminaDrainMult: trauma.staminaDrainMult,
  });
  const b = defender.unit.combatStats.base;
  b.staminaCurrent = Math.max(
    0,
    roundToThousandths(b.staminaCurrent - cost)
  );
  log.push(
    `${COMBAT_LOG_TAG.parry} ${defender.unit.name} parries ${attackerIn.unit.name}'s attack (QTE band zone · parry ${(chances.parry * 100).toFixed(0)}%${detailBit}). Stamina −${cost} → ${b.staminaCurrent}. · no wound`
  );
  return { outcome: 'parry', chances, defender, log, roll: 0 };
}

/**
 * NPC chance-based defense gate (bypass / non-QTE path).
 * Independent rolls: dodge first; if it fails, separate parry roll.
 */
export function resolveNpcDefense(
  attackerIn: FighterState,
  defenderIn: FighterState,
  opts: NpcDefenseOptions = {}
): NpcDefenseResult {
  const rng = opts.rng ?? Math.random;
  const chances = calcDefenseChancesVsAttacker(defenderIn, attackerIn);
  const log: string[] = [];

  const trauma = calcTraumaPenalties(
    defenderIn.unit.combatStats.itemizedHealth,
    defenderIn.unit.combatStats.organs
  );
  const dodgeRoll = rng();
  if (dodgeRoll < chances.dodge) {
    const defender = cloneFighter(defenderIn);
    const cost = calcDodgeStamina('precise', trauma.staminaDrainMult);
    const b = defender.unit.combatStats.base;
    b.staminaCurrent = Math.max(
      0,
      roundToThousandths(b.staminaCurrent - cost)
    );
    log.push(
      `${COMBAT_LOG_TAG.dodge} ${defender.unit.name} dodges ${attackerIn.unit.name}'s attack (p=${chances.dodge.toFixed(2)}, roll=${dodgeRoll.toFixed(2)}). Stamina −${cost} → ${b.staminaCurrent}. · no wound`
    );
    return {
      outcome: 'dodge',
      chances,
      defender,
      log,
      roll: dodgeRoll,
    };
  }

  const parryRoll = rng();
  const mainId = defenderIn.unit.equipment.mainhand;
  const mainhand = mainId ? defenderIn.itemsById[mainId] : null;
  if (
    parryRoll < chances.parry &&
    chances.parry > 0 &&
    mainhand &&
    mainhand.durability > 0
  ) {
    const defender = cloneFighter(defenderIn);
    const cost = calcParryStamina({
      quality: 'clean',
      attackerCon: attackerIn.unit.combatStats.base.constitution,
      defenderCon: defender.unit.combatStats.base.constitution,
      staminaDrainMult: trauma.staminaDrainMult,
    });
    const b = defender.unit.combatStats.base;
    b.staminaCurrent = Math.max(
      0,
      roundToThousandths(b.staminaCurrent - cost)
    );
    log.push(
      `${COMBAT_LOG_TAG.parry} ${defender.unit.name} parries ${attackerIn.unit.name}'s attack (p=${chances.parry.toFixed(2)}, roll=${parryRoll.toFixed(2)}). Stamina −${cost} → ${b.staminaCurrent}. · no wound`
    );
    return {
      outcome: 'parry',
      chances,
      defender,
      log,
      roll: parryRoll,
    };
  }

  log.push(
    `${defenderIn.unit.name} fails to dodge/parry (dodge p=${chances.dodge.toFixed(2)}, parry p=${chances.parry.toFixed(2)}).`
  );
  return {
    outcome: 'none',
    chances,
    defender: defenderIn,
    log,
    roll: dodgeRoll,
  };
}

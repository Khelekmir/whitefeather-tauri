import type { AttackTargetKey } from '../../data/combat/attackTargets';
import type { Unit as DetailedUnit } from '../../types/characters';
import type { Item } from '../../types/items';
import { COMBAT_TUNING } from './combatTuning';
import { fightingStyleAimMissMod } from './pickCounterAim';
import { calcRhythmCompetence } from './rhythmCompetence';
import { roundToThousandths } from './penalties';

/**
 * NPC (or any attacker) intrinsic miss chance from competence alone.
 * Never 0; never above missChanceMax (33%) even at zero skill.
 *
 * competence 0    → missChanceMax
 * competence 1.25 → missChanceMin
 *
 * Optional `aim` adds fighting-style boon/bane (still clamped to miss min/max).
 */
export function calcAttackerMissChance(
  attacker: DetailedUnit,
  weaponType: string,
  itemsById?: Record<string, Item>,
  aim?: AttackTargetKey,
  /** Extra miss from unarmed kind (kick clumsier than knee/punch). */
  missChanceAdd = 0
): { chance: number; competence: number; styleAimMod: number } {
  const t = COMBAT_TUNING.attackerMiss;
  const strike = attacker.combatStats.currentStance.strike;
  const { competence } = calcRhythmCompetence(attacker, weaponType, strike, {
    itemsById,
  });
  const c = Math.max(0, Math.min(1.25, competence));
  // High competence → low miss; lerp max → min across 0..1.25
  const tNorm = c / 1.25;
  let chance =
    t.missChanceMax + (t.missChanceMin - t.missChanceMax) * tNorm;
  const styleAimMod = aim
    ? fightingStyleAimMissMod(attacker.combatStats.fightingStyleId, aim)
    : 0;
  chance = roundToThousandths(chance + styleAimMod + missChanceAdd);
  return {
    chance: Math.max(t.missChanceMin, Math.min(t.missChanceMax, chance)),
    competence: roundToThousandths(c),
    styleAimMod,
  };
}

export function rollAttackerMiss(
  attacker: DetailedUnit,
  weaponType: string,
  rng: () => number = Math.random,
  itemsById?: Record<string, Item>,
  aim?: AttackTargetKey,
  missChanceAdd = 0
): {
  missed: boolean;
  chance: number;
  roll: number;
  competence: number;
  styleAimMod: number;
} {
  const { chance, competence, styleAimMod } = calcAttackerMissChance(
    attacker,
    weaponType,
    itemsById,
    aim,
    missChanceAdd
  );
  const roll = rng();
  return {
    missed: roll < chance,
    chance,
    roll: roundToThousandths(roll),
    competence,
    styleAimMod,
  };
}

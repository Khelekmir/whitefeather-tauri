import { getItemTemplate } from '../../data/catalog/itemTemplates';
import { getWeaponTypeInfo } from '../../data/combat/weaponTypes';
import {
  calcBloodCombatPenalties,
  getBloodStatus,
} from './bloodVolume';
import {
  calcAttackPeriod,
  type AttackPeriodBreakdown,
  type EncounterCadenceRole,
} from './encounterCadence';
import {
  calcLimbAttackMult,
  isTwoHandGrip,
  resolveAttackWeapon,
  weaponWeightOf,
} from './limbAttack';
import { getCannotStandCombatMods } from './effectiveMovement';
import { calcStaminaPenalty } from './penalties';
import type { FighterState } from './resolveBasicAttack';

/**
 * Build attack/counter period for a fighter from live combat state
 * (SPD/Reflex, weapon, arm integrity, stamina, blood).
 */
export function fighterAttackPeriod(
  fighter: FighterState,
  role: EncounterCadenceRole
): AttackPeriodBreakdown {
  const base = fighter.unit.combatStats.base;
  const resolved = resolveAttackWeapon(fighter.unit, fighter.itemsById);
  const w = resolved.weapon;
  const weaponType =
    w?.weaponType ??
    (w ? getItemTemplate(w.templateId)?.weaponType : undefined) ??
    'unequipped';
  const typeInfo = getWeaponTypeInfo(weaponType);
  const offhandId = fighter.unit.equipment.offhand;
  const offhandOccupied = !!offhandId;
  const twoHand = isTwoHandGrip(resolved.weapon, offhandOccupied);

  const limb = calcLimbAttackMult({
    itemized: fighter.unit.combatStats.itemizedHealth,
    dominantHand: fighter.unit.combatStats.dominantHand ?? 'right',
    attackSlot: resolved.slot,
    twoHandGrip: twoHand,
    weaponWeight: weaponWeightOf(resolved.weapon),
    strength: base.strength,
    constitution: base.constitution,
  });

  const staminaRatio = calcStaminaPenalty(
    base.staminaCap,
    base.staminaCurrent
  );
  const blood = getBloodStatus(fighter.unit);
  const bloodPens = calcBloodCombatPenalties(blood.remainingFraction);
  const cannotStand = getCannotStandCombatMods(fighter.unit);

  return calcAttackPeriod(
    {
      speed: base.speed,
      reflex: base.reflex,
      weaponType,
      armIntegrity: limb.mult,
      staminaRatio,
      bloodStamina: bloodPens.stamina,
      twoHanded: twoHand || typeInfo.twoHanded,
      sizeFactor: typeInfo.sizeFactor,
      cannotStandPeriodMult: cannotStand.periodMult,
    },
    role
  );
}

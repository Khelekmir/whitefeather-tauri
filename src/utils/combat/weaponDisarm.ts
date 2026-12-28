/**
 * Weapon disarm: stun-drop retention, ground drops, pickup, hand transfer, pry.
 * Subdue holds can bypass pry evade later; stub `weaponHandCaught` for now.
 */
import type { BodyPartId, DominantHand } from '../../types/characters';
import type { Item, ItemSlot } from '../../types/items';
import { equipItem, unequipSlot } from '../items/equipGear';
import {
  armSideForWeaponSlot,
  calcArmSideIntegrity,
  type ArmSide,
  type AttackWeaponSlot,
} from './limbAttack';
import { COMBAT_TUNING } from './combatTuning';
import { roundToThousandths } from './penalties';
import type { FighterState } from './resolveBasicAttack';
import type { MagicQteDirection, MagicQteSequenceSpec } from './magicDirectionalQte';

export type StunDropLocus = 'face' | 'groin' | 'gut' | 'weaponHand' | 'none';

export interface GroundWeaponDrop {
  /** Stable id for React keys / pickup. */
  id: string;
  itemId: string;
  name: string;
  /** Which fighter's itemsById currently banks this instance. */
  bankSide: 'left' | 'right';
  droppedByUnitId: string;
  droppedByName: string;
}

export type StunDropResult = {
  dropped: boolean;
  chance: number;
  roll: number;
  locus: StunDropLocus;
  slot: AttackWeaponSlot | null;
  itemId: string | null;
  itemName: string | null;
  armIntegrity: number;
  log: string[];
};

const FACE_PARTS = new Set<BodyPartId>([
  'head',
  'face',
  'eyeLeft',
  'eyeRight',
  'earLeft',
  'earRight',
]);
const GUT_PARTS = new Set<BodyPartId>([
  'stomachUpper',
  'stomachLower',
  'obliqueLeft',
  'obliqueRight',
]);

export function classifyStunDropLocus(
  bodypart: BodyPartId,
  weaponArmSide: ArmSide | null
): StunDropLocus {
  if (FACE_PARTS.has(bodypart)) return 'face';
  if (bodypart === 'groin') return 'groin';
  if (GUT_PARTS.has(bodypart)) return 'gut';
  if (weaponArmSide) {
    const hand = weaponArmSide === 'left' ? 'handLeft' : 'handRight';
    const lower = weaponArmSide === 'left' ? 'lowerArmLeft' : 'lowerArmRight';
    if (bodypart === hand || bodypart === lower) return 'weaponHand';
  }
  return 'none';
}

/** Equipped weapon slot used for attacks (mainhand preferred). */
export function findHeldWeaponSlot(
  fighter: FighterState
): { slot: AttackWeaponSlot; item: Item } | null {
  for (const slot of ['mainhand', 'offhand'] as const) {
    const id = fighter.unit.equipment[slot];
    if (!id) continue;
    const item = fighter.itemsById[id];
    if (item && item.itemType === 'weapon') return { slot, item };
  }
  return null;
}

export function weaponArmSideForFighter(fighter: FighterState): ArmSide | null {
  const held = findHeldWeaponSlot(fighter);
  if (!held) return null;
  const dominant = fighter.unit.combatStats.dominantHand ?? 'right';
  return armSideForWeaponSlot(held.slot, dominant);
}

/**
 * Normalize damagePercent for stun shock: live resolve uses 0–1 fraction;
 * lab smokes sometimes pass 0–100 style percents.
 */
export function stunShockFromDamagePercent(damagePercent: number): number {
  const raw = Math.max(0, damagePercent);
  const asFraction = raw > 1 ? raw / 100 : raw;
  return Math.min(
    1,
    asFraction * COMBAT_TUNING.disarm.damageShockScale
  );
}

/**
 * Retention check after a wounding hit. Does not mutate; caller applies drop.
 */
export function rollStunWeaponDrop(
  defender: FighterState,
  bodypart: BodyPartId,
  damagePercent: number,
  rng: () => number = Math.random
): StunDropResult {
  const t = COMBAT_TUNING.disarm;
  const held = findHeldWeaponSlot(defender);
  const empty: StunDropResult = {
    dropped: false,
    chance: 0,
    roll: 0,
    locus: 'none',
    slot: null,
    itemId: null,
    itemName: null,
    armIntegrity: 1,
    log: [],
  };
  if (!held) return empty;

  const dominant = defender.unit.combatStats.dominantHand ?? 'right';
  const armSide = armSideForWeaponSlot(held.slot, dominant);
  const locus = classifyStunDropLocus(bodypart, armSide);
  if (locus === 'none') return { ...empty, slot: held.slot, itemId: held.item.id, itemName: held.item.name };

  const armIntegrity = calcArmSideIntegrity(
    defender.unit.combatStats.itemizedHealth,
    armSide
  );
  const locusWeight = t.stunLocusWeight[locus];
  const shock = stunShockFromDamagePercent(damagePercent);
  const skill =
    (defender.unit.combatStats.weaponSkill as Record<string, number>)[
      held.item.weaponType ?? 'unequipped'
    ] ??
    defender.unit.combatStats.weaponSkill.unequipped ??
    1;
  const skillNorm = Math.min(1, skill / t.skillPivot);
  const con = defender.unit.combatStats.base.constitution;
  const conNorm = Math.min(1.2, con / t.conPivot);

  // High integrity / skill / CON → keep; shock × locus → drop.
  const keep =
    armIntegrity *
    (t.keepBase + t.keepFromSkill * skillNorm + t.keepFromCon * conNorm);
  let chance = roundToThousandths(
    Math.max(
      0,
      Math.min(t.dropChanceMax, locusWeight * shock * (1 - Math.min(1, keep)))
    )
  );
  // Direct hand hits always have a floor chance once any damage lands.
  if (locus === 'weaponHand' && damagePercent > 0) {
    chance = Math.max(chance, t.weaponHandDropFloor);
  }

  const roll = rng();
  const dropped = roll < chance;
  const log: string[] = [];
  if (dropped) {
    log.push(
      `${defender.unit.name} loses grip on ${held.item.name} (${locus} shock, p=${chance.toFixed(2)}, roll=${roll.toFixed(2)}, arm ×${armIntegrity.toFixed(2)}).`
    );
  } else if (chance >= 0.04) {
    log.push(
      `${defender.unit.name} keeps ${held.item.name} through ${locus} shock (p=${chance.toFixed(2)}, roll=${roll.toFixed(2)}).`
    );
  }

  return {
    dropped,
    chance,
    roll: roundToThousandths(roll),
    locus,
    slot: held.slot,
    itemId: held.item.id,
    itemName: held.item.name,
    armIntegrity,
    log,
  };
}

let dropSeq = 0;

/** Unequip weapon into a ground token (item stays in this fighter's bank). */
export function applyWeaponDropToGround(
  fighter: FighterState,
  slot: AttackWeaponSlot,
  bankSide: 'left' | 'right'
): { fighter: FighterState; drop: GroundWeaponDrop | null; log: string[] } {
  const log: string[] = [];
  const id = fighter.unit.equipment[slot];
  if (!id) return { fighter, drop: null, log: ['Nothing to drop.'] };
  const item = fighter.itemsById[id];
  if (!item || item.itemType !== 'weapon') {
    return { fighter, drop: null, log: ['Slot is not a weapon.'] };
  }

  const ctx = { unit: fighter.unit, itemsById: fighter.itemsById };
  const r = unequipSlot(ctx, slot);
  if (!r.ok) return { fighter, drop: null, log: [r.message] };

  dropSeq += 1;
  const drop: GroundWeaponDrop = {
    id: `ground-${dropSeq}-${id}`,
    itemId: id,
    name: item.name,
    bankSide,
    droppedByUnitId: fighter.unit.id,
    droppedByName: fighter.unit.name,
  };
  log.push(`${fighter.unit.name} drops ${item.name} to the ground.`);
  return {
    fighter: { unit: ctx.unit, itemsById: ctx.itemsById },
    drop,
    log,
  };
}

export type PickupResult = {
  ok: boolean;
  picker: FighterState;
  /** Bank that lost the item if transferred across fighters. */
  donor: FighterState | null;
  consumedDropId: string | null;
  equippedSlot: ItemSlot | null;
  log: string[];
  secondsCost: number;
};

/**
 * Pick up a ground weapon into an empty hand (mainhand preferred).
 * Moves the item between fighter banks when picker ≠ bank owner.
 */
export function pickupGroundWeapon(input: {
  picker: FighterState;
  pickerSide: 'left' | 'right';
  donor: FighterState;
  drop: GroundWeaponDrop;
}): PickupResult {
  const t = COMBAT_TUNING.disarm;
  const secondsCost = t.pickupSeconds;
  const { picker, pickerSide, drop } = input;
  let donor = input.donor;
  const log: string[] = [];

  const sameBank = drop.bankSide === pickerSide;
  let item = sameBank
    ? picker.itemsById[drop.itemId]
    : donor.itemsById[drop.itemId];
  if (!item) {
    return {
      ok: false,
      picker,
      donor: sameBank ? null : donor,
      consumedDropId: null,
      equippedSlot: null,
      log: [`${drop.name} is no longer on the field.`],
      secondsCost: 0,
    };
  }

  // Prefer empty mainhand, else empty offhand.
  const mainEmpty = !picker.unit.equipment.mainhand;
  const offEmpty = !picker.unit.equipment.offhand;

  let target: ItemSlot | null = null;
  if (mainEmpty) target = 'mainhand';
  else if (offEmpty) target = 'offhand';
  else {
    return {
      ok: false,
      picker,
      donor: sameBank ? null : donor,
      consumedDropId: null,
      equippedSlot: null,
      log: [
        `${picker.unit.name} has no free hand for ${drop.name} (unequip or transfer first).`,
      ],
      secondsCost: 0,
    };
  }

  // Cross-bank transfer: move instance into picker's itemsById.
  if (!sameBank) {
    const moved = { ...item };
    delete donor.itemsById[drop.itemId];
    picker.itemsById[drop.itemId] = moved;
    item = moved;
    donor = { unit: donor.unit, itemsById: donor.itemsById };
  }

  const ctx = { unit: picker.unit, itemsById: picker.itemsById };
  const equipSlot = target;
  const r = equipItem(ctx, drop.itemId, equipSlot);
  if (!r.ok) {
    return {
      ok: false,
      picker: { unit: ctx.unit, itemsById: ctx.itemsById },
      donor: sameBank ? null : donor,
      consumedDropId: null,
      equippedSlot: null,
      log: [r.message],
      secondsCost: 0,
    };
  }

  log.push(
    `${picker.unit.name} picks up ${drop.name} into ${equipSlot} (−${secondsCost}s action).`
  );
  if (!sameBank) {
    log.push(`(claimed from ${drop.droppedByName}'s drop)`);
  }

  return {
    ok: true,
    picker: { unit: ctx.unit, itemsById: ctx.itemsById },
    donor: sameBank ? null : donor,
    consumedDropId: drop.id,
    equippedSlot: equipSlot,
    log,
    secondsCost,
  };
}

export type TransferResult = {
  ok: boolean;
  fighter: FighterState;
  log: string[];
  secondsCost: number;
};

/**
 * Move a weapon between mainhand and offhand (empty destination required).
 * Offhand tax applies on subsequent swings via existing resolve path.
 */
export function transferWeaponHand(fighter: FighterState): TransferResult {
  const t = COMBAT_TUNING.disarm;
  const secondsCost = t.transferSeconds;
  const mainId = fighter.unit.equipment.mainhand;
  const offId = fighter.unit.equipment.offhand;
  const main = mainId ? fighter.itemsById[mainId] : null;
  const off = offId ? fighter.itemsById[offId] : null;
  const log: string[] = [];

  const ctx = { unit: fighter.unit, itemsById: fighter.itemsById };

  if (main?.itemType === 'weapon' && !offId) {
    unequipSlot(ctx, 'mainhand');
    const r = equipItem(ctx, main.id, 'offhand');
    if (!r.ok) {
      equipItem(ctx, main.id, 'mainhand');
      return { ok: false, fighter: { unit: ctx.unit, itemsById: ctx.itemsById }, log: [r.message], secondsCost: 0 };
    }
    log.push(
      `${fighter.unit.name} shifts ${main.name} to offhand (−${secondsCost}s; offhand skill tax applies).`
    );
    return {
      ok: true,
      fighter: { unit: ctx.unit, itemsById: ctx.itemsById },
      log,
      secondsCost,
    };
  }

  if (off?.itemType === 'weapon' && !mainId) {
    unequipSlot(ctx, 'offhand');
    const r = equipItem(ctx, off.id, 'mainhand');
    if (!r.ok) {
      equipItem(ctx, off.id, 'offhand');
      return { ok: false, fighter: { unit: ctx.unit, itemsById: ctx.itemsById }, log: [r.message], secondsCost: 0 };
    }
    log.push(
      `${fighter.unit.name} returns ${off.name} to mainhand (−${secondsCost}s).`
    );
    return {
      ok: true,
      fighter: { unit: ctx.unit, itemsById: ctx.itemsById },
      log,
      secondsCost,
    };
  }

  if (main?.itemType === 'weapon' && off?.itemType === 'shield') {
    return {
      ok: false,
      fighter,
      log: [
        `${fighter.unit.name} cannot transfer ${main.name} — offhand holds ${off.name}.`,
      ],
      secondsCost: 0,
    };
  }

  if (main?.itemType === 'weapon' && off?.itemType === 'weapon') {
    // Swap both weapons.
    unequipSlot(ctx, 'mainhand');
    unequipSlot(ctx, 'offhand');
    equipItem(ctx, off.id, 'mainhand');
    equipItem(ctx, main.id, 'offhand');
    log.push(
      `${fighter.unit.name} swaps hands: ${off.name} main / ${main.name} off (−${secondsCost}s).`
    );
    return {
      ok: true,
      fighter: { unit: ctx.unit, itemsById: ctx.itemsById },
      log,
      secondsCost,
    };
  }

  return {
    ok: false,
    fighter,
    log: [`${fighter.unit.name} has no one-handed weapon transfer available.`],
    secondsCost: 0,
  };
}

/** Stub until Subdue holds exist — lab can force weapon-hand catch. */
export function pryEvadeBypassed(weaponHandCaught: boolean): boolean {
  return weaponHandCaught;
}

export function pryEvadeChance(input: {
  defender: FighterState;
  /** Already Caught (any locus) — harder evade, but not free bypass unless weapon hand. */
  caught: boolean;
  weaponHandCaught: boolean;
}): number {
  const t = COMBAT_TUNING.disarm.pry;
  if (pryEvadeBypassed(input.weaponHandCaught)) return 0;
  let p = t.baseEvadeChance;
  const agi = input.defender.unit.combatStats.base.agility;
  p += ((agi - t.agiPivot) / t.agiPivot) * t.agiEvadeAdd;
  if (input.caught) p *= t.caughtEvadeMult;
  return roundToThousandths(
    Math.max(t.evadeChanceMin, Math.min(t.evadeChanceMax, p))
  );
}

export function rollNpcPryEvade(
  input: {
    defender: FighterState;
    caught: boolean;
    weaponHandCaught: boolean;
  },
  rng: () => number = Math.random
): { evaded: boolean; chance: number; roll: number; bypassed: boolean } {
  if (pryEvadeBypassed(input.weaponHandCaught)) {
    return { evaded: false, chance: 0, roll: 0, bypassed: true };
  }
  const chance = pryEvadeChance(input);
  const roll = rng();
  return {
    evaded: roll < chance,
    chance,
    roll: roundToThousandths(roll),
    bypassed: false,
  };
}

/** Defender keeps weapon if struggle succeeds (NPC auto-roll). */
export function rollNpcPryStruggle(
  defender: FighterState,
  rng: () => number = Math.random
): { kept: boolean; chance: number; roll: number } {
  const t = COMBAT_TUNING.disarm.pry;
  const held = findHeldWeaponSlot(defender);
  const dominant = defender.unit.combatStats.dominantHand ?? 'right';
  const armSide = held
    ? armSideForWeaponSlot(held.slot, dominant)
    : (dominant === 'left' ? 'left' : 'right');
  const armIntegrity = calcArmSideIntegrity(
    defender.unit.combatStats.itemizedHealth,
    armSide
  );
  const str = defender.unit.combatStats.base.strength;
  let chance =
    t.baseStruggleKeepChance +
    armIntegrity * t.struggleFromArm +
    ((str - t.strPivot) / t.strPivot) * t.struggleFromStr;
  chance = roundToThousandths(
    Math.max(t.struggleKeepMin, Math.min(t.struggleKeepMax, chance))
  );
  const roll = rng();
  return { kept: roll < chance, chance, roll: roundToThousandths(roll) };
}

const PRY_DIRS: MagicQteDirection[] = ['left', 'right', 'up', 'down'];

/** Short directional sequence for player resisting a pry. */
export function buildPryStruggleSequence(
  rng: () => number = Math.random
): MagicQteSequenceSpec {
  const t = COMBAT_TUNING.disarm.pry;
  const beats = [];
  for (let i = 0; i < t.struggleBeats; i++) {
    const dir = PRY_DIRS[Math.floor(rng() * PRY_DIRS.length)]!;
    beats.push({
      direction: dir,
      trueDirection: dir,
      arrowMode: 'directional' as const,
      startAtMs: i * t.struggleBeatGapMs,
    });
  }
  return {
    id: 'pry-struggle',
    label: 'Pry struggle',
    beats,
  };
}

/** Player struggle success = enough non-miss beats. */
export function pryStruggleDefenderKept(
  timedHits: number,
  totalBeats: number
): boolean {
  const t = COMBAT_TUNING.disarm.pry;
  if (totalBeats <= 0) return true;
  return timedHits / totalBeats >= t.struggleHitRatioToKeep;
}

export function formatDominantHand(h: DominantHand | null | undefined): string {
  return h === 'left' ? 'left' : 'right';
}

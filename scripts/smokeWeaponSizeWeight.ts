/**
 * Smoke: weapon/shield weight = sizeFactor × material.weight.
 * Run: npx tsx scripts/smokeWeaponSizeWeight.ts
 */
import { getItemTemplate } from '../src/data/catalog/itemTemplates.ts';
import { getMaterial } from '../src/data/combat/materials.ts';
import { getWeaponTypeInfo } from '../src/data/combat/weaponTypes.ts';
import { calcItemWeight } from '../src/utils/items/resolveItem.ts';
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import { calcAttackerSwingStamina } from '../src/utils/combat/calcStaminaLoss.ts';
import { fighterAttackPeriod } from '../src/utils/combat/fighterEncounterPeriod.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function expectWeaponWeight(templateId: string): number {
  const t = getItemTemplate(templateId)!;
  const mat = getMaterial(t.material).weight;
  const size = getWeaponTypeInfo(t.weaponType ?? 'unequipped').sizeFactor;
  return Math.max(0.1, size) * Math.max(0.1, mat);
}

const cases: [string, number][] = [
  ['steel-dagger', 0.5], // size 0.5
  ['caelin-lance', 2], // size 2
  ['caelin-sword', 1], // size 1
  ['ilian-lance', 1.4], // if exists
];

console.log('— calcItemWeight = sizeFactor × material —');
for (const [id, size] of cases) {
  const t = getItemTemplate(id);
  if (!t) {
    console.log(`  skip missing ${id}`);
    continue;
  }
  const w = calcItemWeight(t);
  const expect = expectWeaponWeight(id);
  assert(
    Math.abs(w - expect) < 1e-9,
    `${id}: got ${w}, expected ${expect} (size ${size})`
  );
  console.log(
    `  ${id}: size ${getWeaponTypeInfo(t.weaponType!).sizeFactor} × mat ${getMaterial(t.material).weight} = ${w}`
  );
}

assert(
  calcItemWeight(getItemTemplate('steel-dagger')!) <
    calcItemWeight(getItemTemplate('caelin-lance')!),
  'dagger lighter than lance'
);
assert(
  Math.abs(
    calcItemWeight(getItemTemplate('caelin-lance')!) /
      calcItemWeight(getItemTemplate('steel-dagger')!) -
      4
  ) < 1e-6,
  'lance ~4× dagger when same-ish material (size 2 / 0.5)'
);

function swing(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  const mainId = unit.equipment.mainhand;
  const mainhand = mainId ? itemsById[mainId]! : null;
  const mainT = mainhand ? getItemTemplate(mainhand.templateId) : null;
  const typeInfo = getWeaponTypeInfo(
    mainT?.weaponType ?? mainhand?.itemType ?? 'unequipped'
  );
  const cost = calcAttackerSwingStamina({
    attacker: unit,
    mainhand,
    offhandWeight: 0,
    twoHanding: !!typeInfo.twoHanded,
  });
  const p = fighterAttackPeriod({ unit, itemsById }, 'attacker');
  const w = mainT ? calcItemWeight(mainT) : 0;
  return {
    name: unit.name,
    w: +w.toFixed(2),
    cost,
    P: p.period,
    stamPer10s: +((cost * 10) / p.period).toFixed(2),
  };
}

console.log('— live swing stamina after size weight —');
const amberyl = swing('unit_amberyl');
const sain = swing('unit_sain');
console.log('  Amberyl', amberyl);
console.log('  Sain', sain);
assert(sain.w > amberyl.w * 2, 'Sain lance mass ≫ Amberyl dagger');
assert(
  sain.cost > amberyl.cost,
  `lance swing should cost more than dagger: sain ${sain.cost} vs amberyl ${amberyl.cost}`
);

console.log('\nOK smokeWeaponSizeWeight');

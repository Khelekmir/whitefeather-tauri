/**
 * Party larder: catalog, auto-eat, beats, and purse.
 *
 * Usage: npx tsx scripts/smokePartyPantry.ts
 */

import { FOODS } from '../src/data/social/foodCatalog.ts';
import { getRecipe } from '../src/data/social/recipes.ts';
import { CAST_TRADE, canStartFire } from '../src/data/social/tradeSkills.ts';
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import { progressTaskBoard } from '../src/utils/social/applyTaskPlan.ts';
import { describeSocialTaskEffects } from '../src/utils/social/describeSocialTaskEffects.ts';
import { planSocialTask } from '../src/utils/social/planSocialTask.ts';
import {
  addTraveler,
  advanceHunger,
  appetiteScale,
  advancePartyHunger,
  buyProvisions,
  companyIdsFor,
  cookSharedMeal,
  createStarterPantry,
  forageSupplies,
  startCampfire,
  estateTable,
  eatServing,
  houseTable,
  huntGame,
  joyOf,
  offerFavorite,
  satietyFor,
  savePortion,
  servingCount,
  shareSweet,
  snareGame,
  tavernSupper,
  trapGame,
  type PartyPantry,
} from '../src/utils/social/partyPantry.ts';
import { ensureBidirectional } from '../src/utils/social/relationshipState.ts';
import { createAssignment } from '../src/utils/social/taskAssignmentClock.ts';

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}

function clone(id: string): DetailedUnit {
  const u = getDetailedCharacter(id);
  if (!u) throw new Error(`missing ${id}`);
  return structuredClone(u) as DetailedUnit;
}

function withSatiety(unit: DetailedUnit, satiety01: number): DetailedUnit {
  return {
    ...unit,
    socialStats: {
      ...unit.socialStats,
      dynamic: { ...unit.socialStats.dynamic, satiety01 },
    },
  };
}

const florina = clone('unit_florina');
const sain = clone('unit_sain');
const amberyl = clone('unit_amberyl');
const graph = ensureBidirectional({}, amberyl, sain);

const SHELVES = ['ready', 'raw', 'spice', 'cooked', 'stop'] as const;
assert(FOODS.length >= 30, `catalog ≥30 (got ${FOODS.length})`);
assert(
  FOODS.every((f) => (SHELVES as readonly string[]).includes(f.shelf)),
  'every food sits on a shelf'
);
for (const shelf of SHELVES) {
  assert(FOODS.some((f) => f.shelf === shelf), `catalog has ${shelf} foods`);
}
assert(FOODS.some((f) => f.tag === 'sweet' && f.shelf === 'ready'), 'catalog has sweets');
assert(FOODS.some((f) => f.moodLift != null && (f.moodLift ?? 0) >= 8), 'saffron lifts the mood');

const starter = createStarterPantry();
assert(starter.gold === 40, 'starter purse is 40');
assert(starter.servings.camp_bread === 4, 'starter bread');
assert(starter.plates.length === 0, 'starter has no plates');
assert(
  companyIdsFor(starter).join() === 'unit_amberyl',
  'the road starts with Amberyl'
);

const day = advancePartyHunger([florina], starter, 10);
const dayBites = servingCount(starter) - servingCount(day.pantry);
assert(dayBites >= 1 && dayBites <= 2, `a long jump takes at most two bites (took ${dayBites})`);
assert(satietyFor(day.units[0]!) > 0, 'Florina is not left at empty after a stocked day');
assert(day.notes.length === dayBites, 'each automatic bite leaves a note');

const breadOnly = advanceHunger(
  florina,
  { gold: 0, servings: { camp_bread: 4 }, plates: [] },
  10
);
assert(breadOnly.pantry.servings.camp_bread === 3, 'one loaf crosses the bite line');
assert(satietyFor(breadOnly.unit) >= 0.4, 'bread stops the automatic bites');

const florinaScale = 150 / 96;
const dorcasScale = 150 / 208;
assert(Math.abs(appetiteScale(florina) - florinaScale) < 1e-9, 'Florina fills above the 150 lb portion');
assert(
  Math.abs(appetiteScale(clone('unit_dorcas')) - dorcasScale) < 1e-9,
  'Dorcas fills under the 150 lb portion'
);
assert(appetiteScale({ ...florina, weight: 0 }) === 1, 'a missing weight eats the reference portion');

const emptyBoard: PartyPantry = { gold: 0, servings: { hardtack: 1 }, plates: [] };
const florinaTack = eatServing(withSatiety(clone('unit_florina'), 0), emptyBoard, 'hardtack');
const dorcasTack = eatServing(withSatiety(clone('unit_dorcas'), 0), emptyBoard, 'hardtack');
assert(florinaTack && dorcasTack, 'Florina and Dorcas can each eat hardtack');
assert(
  satietyFor(florinaTack!.unit) > satietyFor(dorcasTack!.unit),
  `hardtack fills Florina ${satietyFor(florinaTack!.unit).toFixed(3)} more than Dorcas ${satietyFor(dorcasTack!.unit).toFixed(3)}`
);
assert(satietyFor(florinaTack!.unit) > 0.6, 'one hardtack is a large meal for Florina');
assert(satietyFor(dorcasTack!.unit) < 0.4, 'one hardtack still leaves Dorcas hungry');

const berriesOnly: PartyPantry = { gold: 0, servings: { berries: 4 }, plates: [] };
const florinaBerriesHour = advanceHunger(withSatiety(clone('unit_florina'), 0.3), berriesOnly, 1);
const dorcasBerriesHour = advanceHunger(withSatiety(clone('unit_dorcas'), 0.3), berriesOnly, 1);
const florinaBerryBites = 4 - (florinaBerriesHour.pantry.servings.berries ?? 0);
const dorcasBerryBites = 4 - (dorcasBerriesHour.pantry.servings.berries ?? 0);
assert(florinaBerryBites === 1, `Florina stops after one handful of berries (took ${florinaBerryBites})`);
assert(dorcasBerryBites === 2, `Dorcas takes a second handful of berries (took ${dorcasBerryBites})`);

const empty: PartyPantry = { gold: 0, servings: {}, plates: [] };
const stressBefore = florina.socialStats.dynamic.stress ?? 0;
const energyBefore = florina.socialStats.dynamic.energy ?? 0;
const pinched = advanceHunger(florina, empty, 10);
assert(pinched.unit.socialStats.dynamic.hungryNoted === true, 'empty larder notes the pinch');
assert(
  (pinched.unit.socialStats.dynamic.stress ?? 0) >= stressBefore + 3,
  'empty larder raises stress'
);
assert(
  (pinched.unit.socialStats.dynamic.energy ?? 0) <= energyBefore - 2,
  'empty larder costs energy'
);
assert(pinched.notes.some((n) => n.includes('nothing left')), 'empty larder says so');

const pork = eatServing(clone('unit_sain'), {
  gold: 0,
  servings: { salt_pork: 1 },
  plates: [],
}, 'salt_pork');
const tack = eatServing(clone('unit_sain'), {
  gold: 0,
  servings: { hardtack: 1 },
  plates: [],
}, 'hardtack');
assert(pork && tack, 'Sain can eat pork and hardtack');
assert(pork!.joy > tack!.joy, `salt pork joy ${pork!.joy} should beat hardtack ${tack!.joy}`);

const florinaPork = eatServing(clone('unit_florina'), {
  gold: 0,
  servings: { salt_pork: 1 },
  plates: [],
}, 'salt_pork');
const florinaBerries = eatServing(clone('unit_florina'), {
  gold: 0,
  servings: { berries: 1 },
  plates: [],
}, 'berries');
assert(florinaPork && florinaBerries, 'Florina eats what is there');
assert(
  florinaPork!.joy < florinaBerries!.joy,
  'disliked pork is a smaller joy than berries'
);

const bought = buyProvisions(starter);
assert(bought.spent > 0, 'a full purse buys something');
assert(bought.pantry.gold === starter.gold - bought.spent, 'gold matches the spend');
assert((bought.pantry.servings.honey_cake ?? 0) >= 1, 'the bundle includes a sweet');
assert((bought.pantry.servings.cooking_salt ?? 0) >= 1, 'the bundle includes salt');
assert((bought.pantry.servings.black_pepper ?? 0) >= 1, 'the bundle includes pepper');
const broke = buyProvisions({ gold: 0, servings: {}, plates: [] });
assert(broke.spent === 0, 'an empty purse spends nothing');
assert(servingCount(broke.pantry) === 0, 'an empty purse adds no food');

function atTable(id: string, weight: number, satiety01: number): DetailedUnit {
  return withSatiety({ ...clone(id), weight }, satiety01);
}

const emptyPot = cookSharedMeal(starter, []);
assert(/no one is at the pot/i.test(emptyPot.note), 'a pot with no cook stays put');
assert(emptyPot.pantry.servings.camp_bread === 4, 'an empty pot spends nothing');

const amberylPot = cookSharedMeal(createStarterPantry(), [atTable('unit_amberyl', 150, 0)]);
const lynPot = cookSharedMeal(createStarterPantry(), [atTable('unit_lyn', 150, 0)]);
assert((amberylPot.pantry.servings.bern_hare_stew ?? 0) >= 1, 'Amberyl cooks Bern hare stew from the road pack');
assert((lynPot.pantry.servings.sacae_hare_stew ?? 0) >= 1, 'Lyn cooks Sacae hare stew from the same pack');
assert((amberylPot.pantry.servings.sacae_hare_stew ?? 0) === 0, 'Amberyl does not plate Lyn\'s stew');
assert(amberylPot.pantry.servings.salt_pork === 1, 'the road stew spends a pork');
assert(amberylPot.pantry.servings.camp_bread === 3, 'the road stew spends a loaf');
assert(amberylPot.pantry.servings.berries === 1, 'the road stew spends berries for the greens');
assert(
  Math.abs(satietyFor(amberylPot.units[0]!) - 0.66) < 0.02,
  `a 150 lb moderate plate fills 0.66 (got ${satietyFor(amberylPot.units[0]!)})`
);
assert(
  Math.abs(satietyFor(lynPot.units[0]!) - satietyFor(amberylPot.units[0]!)) < 0.02,
  'the same size of hare stew fills the same 150 lb body'
);

const bernHome = cookSharedMeal(
  { gold: 0, servings: { barley: 2, stone_leek: 1, mountain_hare: 1 }, plates: [] },
  [clone('unit_amberyl')]
);
assert((bernHome.pantry.servings.bern_hare_stew ?? 0) >= 1, 'homeland food is still Bern hare stew');
assert(bernHome.pantry.servings.barley === 1, 'barley is the grain');
assert((bernHome.pantry.servings.stone_leek ?? 0) === 0, 'stone leek is the vegetable');
assert((bernHome.pantry.servings.mountain_hare ?? 0) === 0, 'the mountain hare goes in the pot');
assert(/mountain hare/i.test(bernHome.note) && /stone leek/i.test(bernHome.note), 'the note names the mountain hand');

const anyHare = cookSharedMeal(
  { gold: 0, servings: { barley: 1, stone_leek: 1, plains_hare: 1 }, plates: [] },
  [clone('unit_amberyl')]
);
assert((anyHare.pantry.servings.bern_hare_stew ?? 0) >= 1, 'a plains hare still makes Bern hare stew');
assert(/plains hare/i.test(anyHare.note) && /stone leek/i.test(anyHare.note), 'the vegetables stay Bern');

const lynHome = cookSharedMeal(
  { gold: 0, servings: { millet_cake: 1, plains_tuber: 1, mountain_hare: 1 }, plates: [] },
  [atTable('unit_lyn', 150, 0)]
);
assert((lynHome.pantry.servings.sacae_hare_stew ?? 0) >= 1, 'Lyn\'s stew stays Sacae with a mountain hare');
assert(/mountain hare/i.test(lynHome.note) && /plains tuber/i.test(lynHome.note), 'the roots stay Sacae');

const mountainBody = cookSharedMeal(
  { gold: 0, servings: { barley: 1, stone_leek: 1, mountain_hare: 1 }, plates: [] },
  [atTable('unit_amberyl', 150, 0)]
);
const frostBody = cookSharedMeal(
  { gold: 0, servings: { barley: 1, stone_leek: 1, frost_hare: 1 }, plates: [] },
  [atTable('unit_amberyl', 150, 0)]
);
assert(
  satietyFor(mountainBody.units[0]!) > satietyFor(frostBody.units[0]!),
  `a mountain hare fills more (${satietyFor(mountainBody.units[0]!).toFixed(3)}) than a frost hare (${satietyFor(frostBody.units[0]!).toFixed(3)})`
);

const bigCompany = [
  'unit_amberyl',
  'unit_sain',
  'unit_lyn',
  'unit_kent',
  'unit_serra',
  'unit_florina',
];
const bigPot = cookSharedMeal(
  { ...createStarterPantry(), companyIds: bigCompany },
  [clone('unit_sain')]
);
assert(bigPot.pantry.servings.caelin_roast === 5, 'six travelers get six plates and Sain eats one');
assert(bigPot.pantry.servings.camp_bread === 1, 'six travelers take three loaves from four');
assert((bigPot.pantry.servings.berries ?? 0) === 0, 'the roast takes both handfuls of berries');
assert(bigPot.pantry.servings.salt_pork === 1, 'the roast takes one pork');

const thinPot = cookSharedMeal(
  { gold: 0, servings: { camp_bread: 2 }, plates: [], companyIds: bigCompany },
  [clone('unit_sain')]
);
assert(/does not know/i.test(thinPot.note), 'two loaves and no greens are not a Caelin roast');
assert(thinPot.pantry.servings.camp_bread === 2, 'a failed pot puts the bread back');

const spiceOnly = cookSharedMeal(
  { gold: 0, servings: { juniper: 3 }, plates: [] },
  [clone('unit_amberyl')]
);
assert(/does not know/i.test(spiceOnly.note), 'spice alone is not a meal');
assert(spiceOnly.pantry.servings.juniper === 3, 'a spice-only pack is unchanged');

const castIds = Object.keys(CAST_TRADE);
assert(castIds.length === 18, `the cast has trade skills (got ${castIds.length})`);
assert(
  castIds.every((id) => CAST_TRADE[id]!.cooking.recipes.length >= 1),
  'every cast member knows a recipe'
);
const natalieSheet = clone('unit_natalie');
assert(natalieSheet.tradeSkills.firstAid, 'Natalie keeps first aid beside cooking');
const natalieCook = natalieSheet.tradeSkills.cooking as { recipes?: string[] };
assert(natalieCook.recipes?.includes('bern_home_pot'), 'Natalie knows the Bern pot');
const seenRecipes = new Set<string>();
for (const id of castIds) {
  for (const recipeId of CAST_TRADE[id]!.cooking.recipes) {
    assert(!seenRecipes.has(recipeId), `${recipeId} is cooked by two people`);
    seenRecipes.add(recipeId);
    assert(getRecipe(recipeId), `${id} names a real meal ${recipeId}`);
  }
}

const wetCamp = { precip01: 0.9, surfaceWet01: 0.9 };
const soakedCamp = { precip01: 1, surfaceWet01: 1 };
for (const id of ['unit_sain', 'unit_kent', 'unit_florina']) {
  const hand = clone(id);
  assert(canStartFire(hand), `${hand.name} lights a dry fire`);
  assert(canStartFire(hand, wetCamp), `${hand.name} lights a fire in the wet`);
  assert(!canStartFire(hand, soakedCamp), `${hand.name} still needs some dry fuel at a total soak`);
  const lit = startCampfire(hand, wetCamp);
  const soaked = startCampfire(hand, soakedCamp);
  assert(lit.lit && /fire going/i.test(lit.note), `${hand.name} gets a wet fire going`);
  assert(!soaked.lit, `${hand.name} misses a soaked fire`);
}
const serra = clone('unit_serra');
assert(!canStartFire(serra), 'Serra cannot start a fire on a clear day');
const serraFire = startCampfire(serra);
assert(!serraFire.lit && /cannot get a fire/i.test(serraFire.note), 'Serra misses a dry fire');
const serraPot = cookSharedMeal(createStarterPantry(), [serra]);
assert(!/cannot get a fire|fire going/i.test(serraPot.note), 'cooking does not ask Serra to light the fire');
assert(/ostian supper/i.test(serraPot.note), 'Serra cooks the supper she knows');
assert((serraPot.pantry.servings.camp_bread ?? 0) < 4, 'Serra\'s supper spends bread');
assert((serraPot.pantry.servings.ostian_supper ?? 0) >= 1, 'the supper is packed');

const florinaPepper = cookSharedMeal(
  { gold: 0, servings: { camp_bread: 4, black_pepper: 2 }, plates: [] },
  [clone('unit_florina')]
);
assert((florinaPepper.pantry.servings.black_oat_gruel ?? 0) >= 1, 'Florina cooks black-oat gruel from bread');
assert(florinaPepper.pantry.servings.black_pepper === 2, 'Florina leaves the pepper alone');

const matthewSpice = cookSharedMeal(
  { gold: 0, servings: { camp_bread: 4, salt_pork: 1, berries: 1, black_pepper: 3 }, plates: [] },
  [clone('unit_matthew')]
);
assert(matthewSpice.pantry.servings.black_pepper === 1, 'Matthew spends two pinches');
assert((matthewSpice.pantry.servings.ostian_pepper_hare ?? 0) >= 1, 'Matthew cooks Ostian pepper hare');
assert(/2 pinches/i.test(matthewSpice.note), 'the note counts Matthew\'s spice');

const saffronBoard: PartyPantry = {
  gold: 0,
  servings: { camp_bread: 2, salt_pork: 1, berries: 1, saffron: 1, cooking_salt: 1 },
  plates: [],
};
const saltBoard: PartyPantry = {
  gold: 0,
  servings: { camp_bread: 2, salt_pork: 1, berries: 1, cooking_salt: 1 },
  plates: [],
};
const saffronMeal = cookSharedMeal(saffronBoard, [clone('unit_matthew'), atTable('unit_amberyl', 150, 0.8)]);
const saltMeal = cookSharedMeal(saltBoard, [clone('unit_matthew'), atTable('unit_amberyl', 150, 0.8)]);
assert(
  joyOf(saffronMeal.units[1]!) > joyOf(saltMeal.units[1]!),
  `saffron joy ${joyOf(saffronMeal.units[1]!)} should beat salt ${joyOf(saltMeal.units[1]!)}`
);
assert((saffronMeal.pantry.servings.saffron ?? 0) === 0, 'the dear spice is spent');

function onlyDish(unit: DetailedUnit, craft: number, recipes: string[]): DetailedUnit {
  return {
    ...unit,
    tradeSkills: {
      ...unit.tradeSkills,
      cooking: { craft, recipes },
    },
  };
}
const pinchBoard: PartyPantry = {
  gold: 0,
  servings: { camp_bread: 2, black_pepper: 3 },
  plates: [],
};
const pinchMatthew = cookSharedMeal(pinchBoard, [onlyDish(clone('unit_matthew'), 0.5, ['salt_bread'])]);
const pinchNatalie = cookSharedMeal(pinchBoard, [onlyDish(clone('unit_natalie'), 0.5, ['salt_bread'])]);
assert((pinchMatthew.pantry.servings.salt_bread ?? 0) >= 1, 'Matthew plates salt bread');
assert((pinchNatalie.pantry.servings.salt_bread ?? 0) >= 1, 'Natalie plates the same bread');
assert(pinchMatthew.pantry.servings.black_pepper === 1, 'a spice-lover uses two pinches');
assert(pinchNatalie.pantry.servings.black_pepper === 3, 'a cook who dislikes spice uses none');

const tackBoard: PartyPantry = { gold: 0, servings: { camp_bread: 2 }, plates: [] };
const natalieTable = cookSharedMeal(tackBoard, [
  onlyDish(clone('unit_natalie'), 0.92, ['tack_soak']),
  clone('unit_amberyl'),
]);
const brigandTable = cookSharedMeal(tackBoard, [
  onlyDish(clone('unit_brigand'), 0.18, ['tack_soak']),
  clone('unit_amberyl'),
]);
assert((natalieTable.pantry.servings.tack_soak ?? 0) >= 1, 'Natalie soaks the tack');
assert((brigandTable.pantry.servings.tack_soak ?? 0) >= 1, 'the brigand soaks the same tack');
assert(
  joyOf(natalieTable.units[1]!) > joyOf(brigandTable.units[1]!),
  `Natalie's hand (${joyOf(natalieTable.units[1]!)}) should outcook the brigand (${joyOf(brigandTable.units[1]!)})`
);

const offerBoard: PartyPantry = { gold: 0, servings: { camp_bread: 4, salt_pork: 2 }, plates: [] };
const offeredMeal = cookSharedMeal(offerBoard, [
  withSatiety(onlyDish(clone('unit_florina'), 0.38, ['stolen_stew']), 0.5),
  withSatiety(clone('unit_sain'), 0),
]);
const keptMeal = cookSharedMeal(offerBoard, [
  withSatiety(onlyDish(clone('unit_florina'), 0.38, ['stolen_stew']), 0.1),
  withSatiety(clone('unit_sain'), 0),
]);
assert(/offers the salt pork to sain/i.test(offeredMeal.note), 'Florina offers the pork when she is fed');
assert(!/offers/i.test(keptMeal.note), 'a hungry Florina keeps the pork');
assert(
  satietyFor(offeredMeal.units[1]!) > satietyFor(keptMeal.units[1]!),
  'Sain is fuller when he takes the offered pork'
);
assert(
  satietyFor(offeredMeal.units[0]!) - 0.5 < satietyFor(keptMeal.units[0]!) - 0.1,
  'Florina keeps less of a meal she offers away'
);

const florinaLost = cookSharedMeal(
  { gold: 0, servings: { salt_pork: 2 }, plates: [] },
  [clone('unit_florina')]
);
assert(/does not know/i.test(florinaLost.note), 'Florina will not invent a meat dish');
assert(florinaLost.pantry.servings.salt_pork === 2, 'an unknown dish spends nothing');

const hunted = huntGame(createStarterPantry());
assert(hunted.pantry.servings.venison === 2, 'a Lycian hunt brings venison');
const snared = snareGame(createStarterPantry());
assert(snared.pantry.servings.forest_hare === 2, 'Lycian snares bring forest hare');
const trapped = trapGame(createStarterPantry());
assert(trapped.pantry.servings.wild_fowl === 1, 'the trap line brings a bird');
assert(trapped.pantry.servings.forest_hare === 1, 'the trap line brings a forest hare');
const bernForage = forageSupplies({ ...createStarterPantry(), region: 'bern' });
assert((bernForage.pantry.servings.stone_leek ?? 0) >= 2, 'Bern forage brings stone leek');
assert((bernForage.pantry.servings.juniper ?? 0) >= 1, 'Bern forage brings juniper');
const lyciaForage = forageSupplies(createStarterPantry());
assert((lyciaForage.pantry.servings.stone_leek ?? 0) === 0, 'Lycia forage brings no stone leek');
assert((lyciaForage.pantry.servings.wild_greens ?? 0) >= 2, 'Lycia forage brings wild greens');

const saltOnly = advanceHunger(
  florina,
  { gold: 0, servings: { cooking_salt: 3 }, plates: [] },
  10
);
assert(saltOnly.pantry.servings.cooking_salt === 3, 'salt is not supper');
assert(saltOnly.unit.socialStats.dynamic.hungryNoted === true, 'salt does not hold off hunger');

const stewPlate: PartyPantry = { gold: 0, servings: { bern_hare_stew: 1 }, plates: [] };
const plainStew = eatServing(clone('unit_matthew'), stewPlate, 'bern_hare_stew');
const seasonedStew = eatServing(clone('unit_matthew'), stewPlate, 'bern_hare_stew', {
  seasoned: true,
  seasonedMood: 2.2,
});
assert(plainStew && seasonedStew, 'Matthew can eat a seasoned stew');
assert(
  seasonedStew!.joy > plainStew!.joy,
  `seasoned stew joy ${seasonedStew!.joy} should beat plain ${plainStew!.joy}`
);
const florinaPlain = eatServing(clone('unit_florina'), stewPlate, 'bern_hare_stew');
const florinaSeasoned = eatServing(clone('unit_florina'), stewPlate, 'bern_hare_stew', {
  seasoned: true,
  seasonedMood: 0.4,
});
assert(
  florinaPlain && florinaSeasoned && florinaSeasoned.joy < florinaPlain.joy,
  'a cheap spice still tastes wrong to Florina'
);
const rawOnly = advanceHunger(
  withSatiety(clone('unit_florina'), 0.2),
  { gold: 0, servings: { mountain_hare: 2 }, plates: [] },
  4
);
assert(rawOnly.pantry.servings.mountain_hare === 2, 'a raw hare is not supper');
assert(rawOnly.unit.socialStats.dynamic.hungryNoted === true, 'raw meat does not hold off hunger');

const held = savePortion(starter, florina);
assert(held.pantry.plates.length === 1, 'a plate is set aside');
assert(held.pantry.plates[0]!.mark === null, 'the plate mark stays empty');
assert(held.pantry.plates[0]!.forUnitId === florina.id, 'the plate names her');

const plated = advanceHunger(
  withSatiety(florina, 0.39),
  {
    gold: 10,
    servings: { salt_pork: 2 },
    plates: [{ foodId: 'camp_bread', forUnitId: florina.id, mark: null }],
  },
  1
);
assert(plated.pantry.plates.length === 0, 'she eats the plate before the stacks');
assert(plated.pantry.servings.salt_pork === 2, 'the pork stack is untouched');
assert(satietyFor(plated.unit) >= 0.4, 'the plate fills her past the bite line');

const sweetPantry: PartyPantry = {
  gold: 0,
  servings: { honey_cake: 1 },
  plates: [],
};
const joyFlorina = joyOf(florina);
const joySain = joyOf(sain);
const shared = shareSweet(sweetPantry, [florina, sain]);
assert((shared.pantry.servings.honey_cake ?? 0) === 0, 'one sweet is spent');
assert(joyOf(shared.units[0]!) > joyFlorina, 'Florina brightens at the sweet');
assert(joyOf(shared.units[1]!) > joySain, 'Sain brightens at the sweet');

const missed = offerFavorite(
  { gold: 0, servings: { salt_pork: 1 }, plates: [] },
  amberyl,
  florina
);
assert(missed.pantry.servings.salt_pork === 1, 'a miss does not spend the pork');
assert(/likes|none/i.test(missed.note), 'a miss says the larder has nothing she likes');

const liked = offerFavorite(starter, amberyl, florina);
assert(liked.pantry !== starter, 'a hit spends a serving');
assert(satietyFor(liked.recipient) > satietyFor(florina), 'the favorite is eaten');

const road = addTraveler(createStarterPantry(), sain.id);
const table = tavernSupper(road, { [amberyl.id]: amberyl, [sain.id]: sain });
assert(table.pantry.gold === 34, `two plates cost 6 gold (left ${table.pantry.gold})`);
assert((table.pantry.servings.tavern_supper ?? 0) === 0, 'a tavern plate is not packed');
assert(satietyFor(table.units[0]!) > satietyFor(amberyl), 'Amberyl eats at the inn');
assert(satietyFor(table.units[1]!) > satietyFor(sain), 'Sain eats at the inn');
const shortPurse = tavernSupper(
  { ...road, gold: 4 },
  { [amberyl.id]: amberyl, [sain.id]: sain }
);
assert(shortPurse.pantry.gold === 1, 'a short purse buys one plate');
assert(/short/i.test(shortPurse.note), 'the note says the purse ran out');
const hosted = houseTable(road, { [amberyl.id]: amberyl, [sain.id]: sain });
assert(hosted.pantry.gold === road.gold, 'a private house does not charge');
assert((hosted.pantry.servings.house_supper ?? 0) === 0, 'a house supper is not packed');
const nobody = tavernSupper({ ...createStarterPantry(), companyIds: [] }, {});
assert(nobody.pantry.gold === 40, 'an empty company spends nothing');
assert(/no one/i.test(nobody.note), 'an empty company is named');

const lyn = clone('unit_lyn');
const lynEstate = eatServing(lyn, {
  gold: 0,
  servings: { estate_supper: 1 },
  plates: [],
}, 'estate_supper');
const sainEstate = eatServing(clone('unit_sain'), {
  gold: 0,
  servings: { estate_supper: 1 },
  plates: [],
}, 'estate_supper');
assert(lynEstate && sainEstate, 'the estate serves Lyn and Sain');
assert(
  lynEstate!.joy < sainEstate!.joy,
  `Lyn's rich-table joy ${lynEstate!.joy} stays under Sain's ${sainEstate!.joy}`
);
const estate = estateTable(
  addTraveler(createStarterPantry(), lyn.id),
  { [amberyl.id]: amberyl, [lyn.id]: lyn }
);
assert(estate.pantry.gold === 40, 'an estate table does not charge');

const oneMouth = advancePartyHunger(
  [amberyl],
  { gold: 0, servings: { camp_bread: 2 }, plates: [] },
  10
);
const twoMouths = advancePartyHunger(
  [amberyl, sain],
  { gold: 0, servings: { camp_bread: 2 }, plates: [] },
  10
);
assert(oneMouth.pantry.servings.camp_bread === 1, 'one traveler leaves a loaf');
assert((twoMouths.pantry.servings.camp_bread ?? 0) === 0, 'two travelers finish the loaves');

const foodBeats = [
  'buy_provisions',
  'tavern_supper',
  'house_table',
  'estate_table',
  'sit_meal',
  'share_sweet',
  'offer_favorite',
  'cook_meal',
  'start_fire',
  'forage_food',
  'hunt_game',
  'set_snares',
  'run_trapline',
  'save_portion',
] as const;
for (const taskId of foodBeats) {
  const planned = planSocialTask({
    taskId,
    primary: amberyl,
    partner: sain,
    relationships: graph,
    skipBondGate: true,
  });
  assert(planned.ok, `${taskId} should plan: ${planned.reason}`);
  assert(
    planned.plan.completion.mutations.length > 0,
    `${taskId} should carry a larder mutation`
  );
}

const sweetPlan = planSocialTask({
  taskId: 'share_sweet',
  primary: amberyl,
  partner: sain,
  relationships: graph,
  skipBondGate: true,
});
const blurbs = describeSocialTaskEffects(sweetPlan.plan, [amberyl, sain]);
assert(
  blurbs.every((b) => b.mutations.some((line) => line.includes('sweet'))),
  'both diners see the sweet in the plan'
);

const buyPlan = planSocialTask({
  taskId: 'buy_provisions',
  primary: amberyl,
  partner: null,
  relationships: graph,
  skipBondGate: true,
});
const buyTick = progressTaskBoard(
  [
    createAssignment({
      taskId: 'buy_provisions',
      label: buyPlan.label,
      participantIds: buyPlan.participantIds,
      totalMinutes: buyPlan.totalMinutes,
      plan: buyPlan.plan,
    }),
  ],
  {
    unitsById: { [amberyl.id]: amberyl },
    relationships: graph,
    pantry: createStarterPantry(),
  },
  buyPlan.totalMinutes
);
assert(buyTick.state.pantry != null, 'the purse survives the task clock');
assert(buyTick.state.pantry!.gold < 40, 'buying spends gold on the clock');
assert(buyTick.flags.includes('bought_provisions'), 'buy flag lands');

const laundryPlan = planSocialTask({
  taskId: 'do_laundry',
  primary: amberyl,
  relationships: graph,
  skipBondGate: true,
});
const kept = createStarterPantry();
const laundryTick = progressTaskBoard(
  [
    createAssignment({
      taskId: 'do_laundry',
      label: laundryPlan.label,
      participantIds: laundryPlan.participantIds,
      totalMinutes: laundryPlan.totalMinutes,
      plan: laundryPlan.plan,
    }),
  ],
  {
    unitsById: { [amberyl.id]: amberyl },
    relationships: graph,
    pantry: kept,
  },
  laundryPlan.totalMinutes
);
assert(laundryTick.state.pantry?.gold === kept.gold, 'laundry leaves the purse');
assert(
  laundryTick.state.pantry?.servings.camp_bread === kept.servings.camp_bread,
  'laundry leaves the bread'
);

const serraPlan = planSocialTask({
  taskId: 'cook_meal',
  primary: serra,
  partner: null,
  relationships: graph,
  skipBondGate: true,
});
const serraTick = progressTaskBoard(
  [
    createAssignment({
      taskId: 'cook_meal',
      label: serraPlan.label,
      participantIds: serraPlan.participantIds,
      totalMinutes: serraPlan.totalMinutes,
      plan: serraPlan.plan,
    }),
  ],
  {
    unitsById: { [serra.id]: serra },
    relationships: graph,
    pantry: createStarterPantry(),
    camp: { precip01: 0, surfaceWet01: 0 },
  },
  serraPlan.totalMinutes
);
assert(serraTick.log.some((line) => /ostian supper/i.test(line)), 'the task clock reports Serra\'s supper');
assert(
  !serraTick.log.some((line) => /cannot get a fire/i.test(line)),
  'the cook task does not fail on her fire'
);
assert((serraTick.state.pantry?.servings.camp_bread ?? 0) < 4, 'the clock spends bread when Serra cooks');
assert(serraTick.state.pantry?.servings.ostian_supper != null, 'the supper lands in the pack');

const pair = advancePartyHunger([florina, sain], createStarterPantry(), 10);
assert(pair.notes.length >= 2, 'two people each take a bite from the shared larder');
assert(satietyFor(pair.units[0]!) > 0 && satietyFor(pair.units[1]!) > 0, 'both stay fed');

console.log(
  `OK — party pantry · ${FOODS.length} foods · Florina day satiety ${satietyFor(day.units[0]!).toFixed(2)} · pork joy ${pork!.joy} / tack ${tack!.joy} · buy ${bought.spent}g`
);

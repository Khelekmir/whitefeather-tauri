/**
 * Camp food. Ready foods are eaten as they are. Raw foods only enter a pot.
 * A cooked meal is a recipe someone knows. Spices season that pot.
 * Quality is authored on the dish. There is no spoilage clock.
 */

import { RECIPES } from './recipes';
import { MEAL_FILL, type FoodShelf, type FoodTag } from './foodTypes';

export type { FoodShelf, FoodTag } from './foodTypes';

export interface FoodDef {
  id: string;
  label: string;
  blurb: string;
  /** Preference tag. One enduring flavor, not a recipe score. */
  tag: FoodTag;
  shelf: FoodShelf;
  /** 0 poor, 1 fine. Drives the morale of an ordinary bite. */
  quality: number;
  /** Buy price for one serving. 0 means it is not on the market list. */
  gold: number;
  /** Satiety restored for a 150 lb body, 0–1. A lighter body fills more. */
  satiety: number;
  /** Gut water from a wet dish. Most foods are 0. */
  hydration: number;
  /** Hare size. 1 is an ordinary animal. Only the hares in this pot use it. */
  bulk?: number;
  /** Mood from a pinch in a cooked meal. The first pinch is full; the second is half. */
  moodLift?: number;
}

interface FoodInit {
  id: string;
  label: string;
  blurb: string;
  tag: FoodTag;
  shelf: FoodShelf;
  quality: number;
  gold?: number;
  satiety: number;
  hydration?: number;
  bulk?: number;
  moodLift?: number;
}

function food(init: FoodInit): FoodDef {
  return {
    id: init.id,
    label: init.label,
    blurb: init.blurb,
    tag: init.tag,
    shelf: init.shelf,
    quality: init.quality,
    gold: init.gold ?? 0,
    satiety: init.satiety,
    hydration: init.hydration ?? 0,
    bulk: init.bulk,
    moodLift: init.moodLift,
  };
}

const CARRIED: FoodDef[] = [
  food({ id: 'hardtack', label: 'Hardtack', blurb: 'Twice-baked camp biscuit. It keeps, and it argues with the jaw.', tag: 'plain', shelf: 'ready', quality: 0.25, gold: 1, satiety: 0.42 }),
  food({ id: 'camp_bread', label: 'Camp bread', blurb: 'A round loaf baked in the coals. The ordinary meal.', tag: 'bread', shelf: 'ready', quality: 0.55, gold: 2, satiety: 0.5 }),
  food({ id: 'rye_loaf', label: 'Rye loaf', blurb: 'Dark, dense, and better with anything salted.', tag: 'bread', shelf: 'ready', quality: 0.62, gold: 3, satiety: 0.55 }),
  food({ id: 'wheat_loaf', label: 'Wheat loaf', blurb: 'A pale loaf from good soil. It toasts cleanly.', tag: 'bread', shelf: 'ready', quality: 0.64, gold: 3, satiety: 0.52 }),
  food({ id: 'oat_cake', label: 'Oat cake', blurb: 'A pressed cake of oats. Travelers soak it when they can.', tag: 'bread', shelf: 'ready', quality: 0.4, gold: 1, satiety: 0.4 }),
  food({ id: 'millet_cake', label: 'Millet cake', blurb: 'A dry cake of plains millet. It keeps through a windy week.', tag: 'plain', shelf: 'ready', quality: 0.42, gold: 1, satiety: 0.4 }),
  food({ id: 'black_oat_cake', label: 'Black-oat cake', blurb: 'Ilian oats pressed dark. Heavy for their size.', tag: 'plain', shelf: 'ready', quality: 0.38, gold: 1, satiety: 0.4 }),
  food({ id: 'flatbread', label: 'Flatbread', blurb: 'A thin round, cooked on a stone and folded.', tag: 'bread', shelf: 'ready', quality: 0.48, gold: 2, satiety: 0.44 }),
  food({ id: 'salt_pork', label: 'Salt pork', blurb: 'Fatty, briny, and the reason the pot smells like a march.', tag: 'meat', shelf: 'ready', quality: 0.42, gold: 3, satiety: 0.55 }),
  food({ id: 'jerky', label: 'Jerky', blurb: 'Dried meat for the road. Chewing is part of the meal.', tag: 'plain', shelf: 'ready', quality: 0.45, gold: 3, satiety: 0.4 }),
  food({ id: 'hard_cheese', label: 'Hard cheese', blurb: 'A wedge that travels. Sharp enough to wake the mouth.', tag: 'dairy', shelf: 'ready', quality: 0.62, gold: 3, satiety: 0.38 }),
  food({ id: 'soft_cheese', label: 'Soft cheese', blurb: 'A young cheese that wants bread the same day.', tag: 'dairy', shelf: 'ready', quality: 0.58, gold: 2, satiety: 0.32 }),
  food({ id: 'honey', label: 'Honey', blurb: 'A spoon of honey. It sweetens a pot or a crust.', tag: 'sweet', shelf: 'ready', quality: 0.7, gold: 3, satiety: 0.12 }),
  food({ id: 'honey_cake', label: 'Honey cake', blurb: 'A small cake heavy with honey. People share it on purpose.', tag: 'sweet', shelf: 'ready', quality: 0.78, gold: 4, satiety: 0.22 }),
  food({ id: 'sweet_roll', label: 'Sweet roll', blurb: 'A soft roll with sugar on the crust.', tag: 'sweet', shelf: 'ready', quality: 0.7, gold: 3, satiety: 0.28 }),
  food({ id: 'candied_nuts', label: 'Candied nuts', blurb: 'Nuts in a hard sugar shell. A pocket treat.', tag: 'sweet', shelf: 'ready', quality: 0.66, gold: 3, satiety: 0.18 }),
  food({ id: 'fruit_tart', label: 'Fruit tart', blurb: 'A bakery tart. Too fine for a march, which is the point.', tag: 'sweet', shelf: 'ready', quality: 0.88, gold: 6, satiety: 0.24 }),
  food({ id: 'spiced_biscuit', label: 'Spiced biscuit', blurb: 'A dry biscuit with ginger and clove.', tag: 'sweet', shelf: 'ready', quality: 0.6, gold: 3, satiety: 0.2 }),
  food({ id: 'molasses_candy', label: 'Molasses candy', blurb: 'A sticky chip of molasses. It stains the fingers.', tag: 'sweet', shelf: 'ready', quality: 0.52, gold: 2, satiety: 0.12 }),
  food({ id: 'berries', label: 'Berries', blurb: 'A handful of roadside berries, eaten before they burst.', tag: 'fruit', shelf: 'ready', quality: 0.58, satiety: 0.16 }),
  food({ id: 'apple', label: 'Apple', blurb: 'A firm apple from a tended hillside.', tag: 'fruit', shelf: 'ready', quality: 0.6, satiety: 0.2 }),
  food({ id: 'cloudberry', label: 'Cloudberry', blurb: 'A tart gold berry from the Ilian moss.', tag: 'fruit', shelf: 'ready', quality: 0.66, satiety: 0.14 }),
  food({ id: 'pine_nut', label: 'Pine nut', blurb: 'Small nuts shaken from a mountain pine.', tag: 'forage', shelf: 'ready', quality: 0.52, satiety: 0.16 }),
  food({ id: 'walnut', label: 'Walnut', blurb: 'A cracked walnut from a sparse plains tree.', tag: 'forage', shelf: 'ready', quality: 0.5, satiety: 0.22 }),

  food({ id: 'barley', label: 'Barley', blurb: 'Hard grain from a high field. It wants a pot.', tag: 'bread', shelf: 'raw', quality: 0.4, satiety: 0.3 }),
  food({ id: 'pease', label: 'Pease', blurb: 'Dried peas, still whole. They thicken a pot.', tag: 'vegetable', shelf: 'raw', quality: 0.42, satiety: 0.28 }),
  food({ id: 'wild_greens', label: 'Wild greens', blurb: 'Bitter leaves from the verge. They bulk a pot.', tag: 'forage', shelf: 'raw', quality: 0.34, satiety: 0.26, hydration: 0.02 }),
  food({ id: 'onion', label: 'Onion', blurb: 'A keeping onion. It sweetens when it browns.', tag: 'vegetable', shelf: 'raw', quality: 0.4, satiety: 0.18 }),
  food({ id: 'mushroom', label: 'Mushroom', blurb: 'A camp-safe mushroom. It wants the pan.', tag: 'vegetable', shelf: 'raw', quality: 0.46, satiety: 0.24, hydration: 0.02 }),
  food({ id: 'stone_leek', label: 'Stone leek', blurb: 'A short leek from Bern scree. Sharp and green.', tag: 'vegetable', shelf: 'raw', quality: 0.44, satiety: 0.16 }),
  food({ id: 'mountain_turnip', label: 'Mountain turnip', blurb: 'A dense turnip that grows between rocks.', tag: 'vegetable', shelf: 'raw', quality: 0.4, satiety: 0.22 }),
  food({ id: 'frost_cabbage', label: 'Frost cabbage', blurb: 'A pale cabbage that keeps in the cold.', tag: 'vegetable', shelf: 'raw', quality: 0.42, satiety: 0.2 }),
  food({ id: 'garden_pea', label: 'Garden pea', blurb: 'Sweet peas from an Etrurian garden row.', tag: 'vegetable', shelf: 'raw', quality: 0.48, satiety: 0.16 }),
  food({ id: 'garden_leek', label: 'Garden leek', blurb: 'A long leek from turned hill soil.', tag: 'vegetable', shelf: 'raw', quality: 0.44, satiety: 0.16 }),
  food({ id: 'plains_tuber', label: 'Plains tuber', blurb: 'A starchy root from the Sacae grass.', tag: 'vegetable', shelf: 'raw', quality: 0.42, satiety: 0.22 }),
  food({ id: 'steppe_onion', label: 'Steppe onion', blurb: 'A small wild onion from open grass.', tag: 'vegetable', shelf: 'raw', quality: 0.4, satiety: 0.14 }),
  food({ id: 'mountain_hare', label: 'Mountain hare', blurb: 'A heavy hare from the Bern slopes.', tag: 'meat', shelf: 'raw', quality: 0.62, satiety: 0.46, bulk: 1.15 }),
  food({ id: 'forest_hare', label: 'Forest hare', blurb: 'A Lycian hare from the wood edge.', tag: 'meat', shelf: 'raw', quality: 0.56, satiety: 0.42, bulk: 1.05 }),
  food({ id: 'plains_hare', label: 'Plains hare', blurb: 'A lean hare from the Sacae grass.', tag: 'meat', shelf: 'raw', quality: 0.54, satiety: 0.4, bulk: 1 }),
  food({ id: 'frost_hare', label: 'Frost hare', blurb: 'A small hare from the Ilian snow.', tag: 'meat', shelf: 'raw', quality: 0.5, satiety: 0.36, bulk: 0.85 }),
  food({ id: 'alpine_goat', label: 'Alpine goat', blurb: 'Goat from the high pastures. Strong, and it fills.', tag: 'meat', shelf: 'raw', quality: 0.64, satiety: 0.58 }),
  food({ id: 'venison', label: 'Venison', blurb: 'A deer broken down at the kill. Lean, and it fills the pot.', tag: 'meat', shelf: 'raw', quality: 0.7, satiety: 0.62, hydration: 0.02 }),
  food({ id: 'forest_boar', label: 'Forest boar', blurb: 'A boar from the Lycian woods. Fatty and loud in the pot.', tag: 'meat', shelf: 'raw', quality: 0.68, satiety: 0.6 }),
  food({ id: 'wild_fowl', label: 'Wild fowl', blurb: 'A bird off the trap line, still warm.', tag: 'meat', shelf: 'raw', quality: 0.66, satiety: 0.5 }),
  food({ id: 'hill_fowl', label: 'Hill fowl', blurb: 'A plump bird from an Etrurian slope.', tag: 'meat', shelf: 'raw', quality: 0.72, satiety: 0.52 }),
  food({ id: 'steppe_fowl', label: 'Steppe fowl', blurb: 'A lean bird flushed from the Sacae grass.', tag: 'meat', shelf: 'raw', quality: 0.6, satiety: 0.48 }),
  food({ id: 'ice_char', label: 'Ice char', blurb: 'A cold-water char. The flesh stays firm.', tag: 'fish', shelf: 'raw', quality: 0.7, satiety: 0.48 }),
  food({ id: 'river_trout', label: 'River trout', blurb: 'Fresh trout, barely an hour off the line.', tag: 'fish', shelf: 'raw', quality: 0.74, gold: 5, satiety: 0.5 }),

  food({ id: 'cooking_salt', label: 'Cooking salt', blurb: 'A pinch from the sack. The pot notices when it is missing.', tag: 'spice', shelf: 'spice', quality: 0.3, gold: 1, satiety: 0.02, moodLift: 0.4 }),
  food({ id: 'wild_garlic', label: 'Wild garlic', blurb: 'A bulb from the verge. It sweetens a plain pot.', tag: 'spice', shelf: 'spice', quality: 0.48, satiety: 0.06, moodLift: 1 }),
  food({ id: 'dried_dill', label: 'Dried dill', blurb: 'Ilian dill, dried on a cold rack.', tag: 'spice', shelf: 'spice', quality: 0.52, gold: 2, satiety: 0.02, moodLift: 1.1 }),
  food({ id: 'dried_herbs', label: 'Dried herbs', blurb: 'Thyme and bay, tied in a scrap of cloth.', tag: 'spice', shelf: 'spice', quality: 0.55, gold: 2, satiety: 0.04, moodLift: 1.2 }),
  food({ id: 'wild_cumin', label: 'Wild cumin', blurb: 'A plains seed with a warm, dusty heat.', tag: 'spice', shelf: 'spice', quality: 0.58, gold: 3, satiety: 0.02, moodLift: 1.5 }),
  food({ id: 'juniper', label: 'Juniper', blurb: 'Mountain berries, sharp as the slope they grew on.', tag: 'spice', shelf: 'spice', quality: 0.62, gold: 3, satiety: 0.02, moodLift: 1.6 }),
  food({ id: 'garden_herbs', label: 'Garden herbs', blurb: 'A tied bunch from an Etrurian kitchen garden.', tag: 'spice', shelf: 'spice', quality: 0.68, gold: 4, satiety: 0.02, moodLift: 1.8 }),
  food({ id: 'black_pepper', label: 'Black pepper', blurb: 'Dear, sharp, and worth guarding.', tag: 'spice', shelf: 'spice', quality: 0.75, gold: 4, satiety: 0.02, moodLift: 2.2 }),
  food({ id: 'clove', label: 'Clove', blurb: 'A few nails of clove. The pot smells rich at once.', tag: 'spice', shelf: 'spice', quality: 0.86, gold: 9, satiety: 0.02, moodLift: 4.5 }),
  food({ id: 'cinnamon', label: 'Cinnamon', blurb: 'A curl of bark. People notice it across the fire.', tag: 'spice', shelf: 'spice', quality: 0.92, gold: 12, satiety: 0.02, moodLift: 5.5 }),
  food({ id: 'saffron', label: 'Saffron', blurb: 'A few threads. The meal turns gold, and so does the mood.', tag: 'spice', shelf: 'spice', quality: 0.98, gold: 18, satiety: 0.02, moodLift: 8 }),

  food({ id: 'tavern_supper', label: 'Tavern supper', blurb: 'A hot plate at an inn. Paid for, eaten there, not packed.', tag: 'bread', shelf: 'stop', quality: 0.62, gold: 3, satiety: 0.68, hydration: 0.08 }),
  food({ id: 'house_supper', label: 'House supper', blurb: 'A private table. The host eats with the company.', tag: 'vegetable', shelf: 'stop', quality: 0.74, satiety: 0.7, hydration: 0.08 }),
  food({ id: 'estate_supper', label: 'Estate supper', blurb: 'A formal table. Fine food, and the room knows it.', tag: 'rich', shelf: 'stop', quality: 0.9, satiety: 0.78, hydration: 0.04 }),
];

const COOKED: FoodDef[] = RECIPES.map((recipe) => {
  const fill = MEAL_FILL[recipe.size];
  return food({
    id: recipe.id,
    label: recipe.label,
    blurb: recipe.blurb,
    tag: recipe.tag,
    shelf: 'cooked',
    quality: recipe.quality,
    satiety: fill.satiety,
    hydration: fill.hydration,
  });
});

export const FOODS: FoodDef[] = [...CARRIED, ...COOKED];

const BY_ID = new Map(FOODS.map((f) => [f.id, f]));

export function getFood(id: string): FoodDef | undefined {
  return BY_ID.get(id);
}

/** Road rations from a village shop or a wayside stall, in order, while gold lasts. */
export const PROVISION_BUNDLE: { id: string; count: number }[] = [
  { id: 'camp_bread', count: 4 },
  { id: 'salt_pork', count: 2 },
  { id: 'hard_cheese', count: 2 },
  { id: 'honey_cake', count: 1 },
  { id: 'cooking_salt', count: 2 },
  { id: 'dried_herbs', count: 1 },
  { id: 'black_pepper', count: 1 },
];

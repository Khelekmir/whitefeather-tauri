/**
 * Shared food vocabulary. Recipes, the catalog, and tastes all read these.
 */

export type FoodTag =
  | 'bread'
  | 'meat'
  | 'fish'
  | 'fruit'
  | 'vegetable'
  | 'dairy'
  | 'sweet'
  | 'spice'
  | 'plain'
  | 'rich'
  | 'forage';

/** Ready foods are eaten as they are. Raw foods only enter a pot. Cooked foods are meals. */
export type FoodShelf = 'ready' | 'raw' | 'spice' | 'cooked' | 'stop';

export type MealSize = 'meager' | 'light' | 'moderate' | 'hearty';

export type FoodRegion = 'bern' | 'ilia' | 'etruria' | 'lycia' | 'sacae';

export interface IngredientSlot {
  /** Servings this slot takes for a company of four or fewer. */
  count: number;
  /** Homeland ingredients, tried first. */
  prefer: string[];
  /** Other foods that may fill the slot, including road substitutes. */
  accept: string[];
}

export interface MealRecipe {
  id: string;
  label: string;
  blurb: string;
  size: MealSize;
  region: FoodRegion;
  tag: FoodTag;
  /** Catalog quality before the cook's hand. */
  quality: number;
  staple: IngredientSlot;
  protein?: IngredientSlot;
  produce?: IngredientSlot;
}

/** Fill of a 150 lb portion before a hare's bulk and before body size. */
export const MEAL_FILL: Record<MealSize, { satiety: number; hydration: number }> = {
  meager: { satiety: 0.36, hydration: 0.02 },
  light: { satiety: 0.5, hydration: 0.05 },
  moderate: { satiety: 0.66, hydration: 0.08 },
  hearty: { satiety: 0.78, hydration: 0.1 },
};

export const SIZE_RANK: Record<MealSize, number> = {
  meager: 1,
  light: 2,
  moderate: 3,
  hearty: 4,
};

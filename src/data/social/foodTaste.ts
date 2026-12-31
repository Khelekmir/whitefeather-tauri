/**
 * Enduring food taste. Tags, plus particular ingredients.
 * A character with no row eats whatever is in the pot.
 * A liked tag is +4 joy and a disliked tag is −4.
 * A liked ingredient in the bite is +2, a disliked one −2, capped at ±4 together.
 */

import type { FoodTag } from './foodTypes';

export interface FoodTaste {
  likes: FoodTag[];
  dislikes: FoodTag[];
  ingredientLikes?: string[];
  ingredientDislikes?: string[];
}

const FRESH_MEAT = [
  'salt_pork',
  'jerky',
  'mountain_hare',
  'forest_hare',
  'plains_hare',
  'frost_hare',
  'alpine_goat',
  'venison',
  'wild_fowl',
  'hill_fowl',
  'steppe_fowl',
  'forest_boar',
];

export const FOOD_TASTE_BY_ID: Record<string, FoodTaste> = {
  unit_amberyl: {
    likes: ['fruit', 'sweet'],
    dislikes: ['plain'],
    ingredientLikes: ['pine_nut', 'apple', 'honey'],
    ingredientDislikes: ['hardtack'],
  },
  unit_sain: {
    likes: ['meat', 'rich', 'sweet'],
    dislikes: ['plain'],
    ingredientLikes: ['forest_boar', 'honey', 'salt_pork'],
    ingredientDislikes: ['hardtack'],
  },
  unit_lyn: {
    likes: ['meat', 'plain'],
    dislikes: ['rich', 'sweet'],
    ingredientLikes: ['plains_hare', 'plains_tuber'],
    ingredientDislikes: ['honey', 'soft_cheese'],
  },
  unit_kent: {
    likes: ['bread', 'plain'],
    dislikes: ['sweet'],
    ingredientLikes: ['camp_bread', 'pease'],
    ingredientDislikes: ['honey'],
  },
  unit_serra: {
    likes: ['sweet', 'rich'],
    dislikes: ['plain', 'forage'],
    ingredientLikes: ['honey', 'hill_fowl', 'soft_cheese'],
    ingredientDislikes: ['hardtack', 'wild_greens'],
  },
  unit_florina: {
    likes: ['fruit', 'sweet', 'bread'],
    dislikes: ['spice', 'meat'],
    ingredientLikes: ['cloudberry', 'camp_bread', 'honey'],
    ingredientDislikes: ['salt_pork', 'mountain_hare', 'plains_hare', 'black_pepper'],
  },
  unit_wil: {
    likes: ['meat', 'forage'],
    dislikes: ['rich'],
    ingredientLikes: ['venison', 'berries'],
    ingredientDislikes: ['soft_cheese'],
  },
  unit_sapphira: {
    likes: ['sweet', 'fruit', 'dairy'],
    dislikes: ['plain'],
    ingredientLikes: ['apple', 'soft_cheese', 'honey'],
    ingredientDislikes: ['hardtack'],
  },
  unit_matthew: {
    likes: ['rich', 'spice', 'meat'],
    dislikes: ['plain'],
    ingredientLikes: ['forest_boar', 'black_pepper', 'mushroom'],
    ingredientDislikes: ['hardtack'],
  },
  unit_dorcas: {
    likes: ['meat', 'plain'],
    dislikes: ['sweet'],
    ingredientLikes: ['alpine_goat', 'rye_loaf'],
    ingredientDislikes: ['honey'],
  },
  unit_natalie: {
    likes: ['bread', 'dairy', 'vegetable'],
    dislikes: ['spice'],
    ingredientLikes: ['hard_cheese', 'stone_leek', 'barley'],
    ingredientDislikes: ['black_pepper', 'juniper'],
  },
  unit_brigand: {
    likes: ['meat', 'rich'],
    dislikes: ['vegetable'],
    ingredientLikes: ['salt_pork', 'forest_boar'],
    ingredientDislikes: ['wild_greens'],
  },
  unit_erk: {
    likes: ['bread', 'plain'],
    dislikes: ['forage', 'spice'],
    ingredientLikes: ['river_trout', 'wheat_loaf'],
    ingredientDislikes: ['wild_greens', 'mushroom', 'black_pepper'],
  },
  unit_lucy: {
    likes: ['fruit', 'sweet', 'dairy'],
    dislikes: ['meat'],
    ingredientLikes: ['apple', 'hard_cheese', 'honey'],
    ingredientDislikes: [...FRESH_MEAT],
  },
  unit_blackfang_shaman_m: {
    likes: ['spice', 'plain'],
    dislikes: ['sweet'],
    ingredientLikes: ['black_pepper', 'barley'],
    ingredientDislikes: ['honey'],
  },
  unit_blackfang_shaman_f: {
    likes: ['vegetable', 'spice'],
    dislikes: ['rich'],
    ingredientLikes: ['mushroom', 'wild_greens'],
    ingredientDislikes: ['soft_cheese'],
  },
  unit_merc_cold: {
    likes: ['plain', 'meat'],
    dislikes: ['sweet'],
    ingredientLikes: ['jerky', 'salt_pork'],
    ingredientDislikes: ['honey'],
  },
  unit_merc_deny: {
    likes: ['rich', 'meat', 'sweet'],
    dislikes: ['plain'],
    ingredientLikes: ['hill_fowl', 'honey', 'soft_cheese'],
    ingredientDislikes: ['hardtack'],
  },
};

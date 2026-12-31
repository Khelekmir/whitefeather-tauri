/**
 * Where ingredients live. A hare keeps its regional name and still fills any hare slot.
 * Mountain, plains, and frost vegetables are what make a stew local.
 */

import type { FoodRegion } from './foodTypes';

export const FOOD_REGIONS: FoodRegion[] = ['bern', 'ilia', 'etruria', 'lycia', 'sacae'];

export const FOOD_REGION_LABEL: Record<FoodRegion, string> = {
  bern: 'Bern',
  ilia: 'Ilia',
  etruria: 'Etruria',
  lycia: 'Lycia',
  sacae: 'Sacae',
};

/** Any of these may fill a hare slot. Bulk on the food is the animal's size. */
export const HARE_IDS = ['mountain_hare', 'forest_hare', 'plains_hare', 'frost_hare'] as const;

export function forageHaul(region: FoodRegion): { id: string; count: number }[] {
  switch (region) {
    case 'bern':
      return [
        { id: 'stone_leek', count: 2 },
        { id: 'pine_nut', count: 1 },
        { id: 'juniper', count: 1 },
      ];
    case 'ilia':
      return [
        { id: 'frost_cabbage', count: 2 },
        { id: 'cloudberry', count: 1 },
        { id: 'dried_dill', count: 1 },
      ];
    case 'etruria':
      return [
        { id: 'garden_pea', count: 2 },
        { id: 'apple', count: 1 },
        { id: 'garden_herbs', count: 1 },
      ];
    case 'sacae':
      return [
        { id: 'plains_tuber', count: 2 },
        { id: 'walnut', count: 1 },
        { id: 'wild_cumin', count: 1 },
      ];
    case 'lycia':
      return [
        { id: 'wild_greens', count: 2 },
        { id: 'berries', count: 1 },
        { id: 'wild_garlic', count: 1 },
      ];
  }
}

export function huntHaul(region: FoodRegion): { id: string; count: number }[] {
  switch (region) {
    case 'bern':
      return [{ id: 'alpine_goat', count: 2 }];
    case 'ilia':
      return [
        { id: 'frost_hare', count: 1 },
        { id: 'ice_char', count: 1 },
      ];
    case 'etruria':
      return [{ id: 'hill_fowl', count: 2 }];
    case 'sacae':
      return [{ id: 'steppe_fowl', count: 2 }];
    case 'lycia':
      return [{ id: 'venison', count: 2 }];
  }
}

export function snareHaul(region: FoodRegion): { id: string; count: number }[] {
  switch (region) {
    case 'bern':
      return [{ id: 'mountain_hare', count: 2 }];
    case 'ilia':
      return [{ id: 'frost_hare', count: 2 }];
    case 'etruria':
      return [{ id: 'hill_fowl', count: 2 }];
    case 'sacae':
      return [{ id: 'plains_hare', count: 2 }];
    case 'lycia':
      return [{ id: 'forest_hare', count: 2 }];
  }
}

export function trapHaul(region: FoodRegion): { id: string; count: number }[] {
  switch (region) {
    case 'bern':
      return [
        { id: 'mountain_hare', count: 1 },
        { id: 'alpine_goat', count: 1 },
      ];
    case 'ilia':
      return [
        { id: 'ice_char', count: 1 },
        { id: 'frost_hare', count: 1 },
      ];
    case 'etruria':
      return [
        { id: 'river_trout', count: 1 },
        { id: 'hill_fowl', count: 1 },
      ];
    case 'sacae':
      return [
        { id: 'steppe_fowl', count: 1 },
        { id: 'plains_hare', count: 1 },
      ];
    case 'lycia':
      return [
        { id: 'wild_fowl', count: 1 },
        { id: 'forest_hare', count: 1 },
      ];
  }
}

/**
 * Trade skills the cast already has.
 * Cooking craft is how well they execute a recipe. The recipe list is separate.
 * Fire craft is whether the camp fire catches, including in the wet.
 * A value on the unit overrides the row here.
 */

export interface CookingTrade {
  /** 0–1. A 0.5 hand serves the dish as written. */
  craft: number;
  recipes: string[];
}

export interface FireTrade {
  /** 0–1. Compared with rain and wet ground. */
  craft: number;
}

export interface CampDamp {
  precip01?: number;
  surfaceWet01?: number;
}

export const FIRE_TUNING = {
  /** A clear, dry camp still asks for a little skill. */
  idealBar: 0.22,
  /** Added across the wetter of rain and ground, up to a soaked camp. */
  wetSpan: 0.78,
} as const;

export const CAST_TRADE: Record<string, { cooking: CookingTrade; fireStarting: FireTrade }> = {
  unit_amberyl: {
    cooking: { craft: 0.52, recipes: ['bern_hare_stew', 'pine_nut_porridge', 'scorched_barley'] },
    fireStarting: { craft: 0.58 },
  },
  unit_sain: {
    cooking: { craft: 0.6, recipes: ['caelin_roast', 'sain_camp_stew', 'onion_toast'] },
    fireStarting: { craft: 0.98 },
  },
  unit_lyn: {
    cooking: { craft: 0.45, recipes: ['sacae_hare_stew', 'steppe_greens', 'millet_soak'] },
    fireStarting: { craft: 0.74 },
  },
  unit_kent: {
    cooking: { craft: 0.68, recipes: ['pease_pot', 'bread_and_onion', 'tack_soak'] },
    fireStarting: { craft: 0.98 },
  },
  unit_serra: {
    cooking: { craft: 0.26, recipes: ['ostian_supper', 'serra_fowl', 'honey_porridge'] },
    fireStarting: { craft: 0.08 },
  },
  unit_florina: {
    cooking: { craft: 0.38, recipes: ['ice_char_cabbage', 'cloudberry_oats', 'black_oat_gruel'] },
    fireStarting: { craft: 0.98 },
  },
  unit_wil: {
    cooking: { craft: 0.48, recipes: ['pherae_venison', 'mushroom_skillet', 'berry_oats'] },
    fireStarting: { craft: 0.6 },
  },
  unit_sapphira: {
    cooking: { craft: 0.7, recipes: ['araphen_pie', 'cream_fish', 'cheese_and_apple'] },
    fireStarting: { craft: 0.32 },
  },
  unit_matthew: {
    cooking: { craft: 0.55, recipes: ['ostian_pepper_hare', 'spiced_mushrooms', 'salt_bread'] },
    fireStarting: { craft: 0.66 },
  },
  unit_dorcas: {
    cooking: { craft: 0.42, recipes: ['goat_and_turnip', 'hare_and_rye', 'rye_mash'] },
    fireStarting: { craft: 0.52 },
  },
  unit_natalie: {
    cooking: { craft: 0.92, recipes: ['bern_home_pot', 'cheese_barley_bake', 'leek_broth'] },
    fireStarting: { craft: 0.4 },
  },
  unit_brigand: {
    cooking: { craft: 0.18, recipes: ['stolen_stew', 'burnt_scrap', 'tack_fat'] },
    fireStarting: { craft: 0.45 },
  },
  unit_erk: {
    cooking: { craft: 0.34, recipes: ['etrurian_fowl', 'trout_and_peas', 'apple_porridge'] },
    fireStarting: { craft: 0.36 },
  },
  unit_lucy: {
    cooking: { craft: 0.64, recipes: ['cheese_and_greens', 'baked_apple', 'honey_oats'] },
    fireStarting: { craft: 0.4 },
  },
  unit_blackfang_shaman_m: {
    cooking: { craft: 0.5, recipes: ['fang_pepper_stew', 'bitter_greens', 'ash_grain'] },
    fireStarting: { craft: 0.34 },
  },
  unit_blackfang_shaman_f: {
    cooking: { craft: 0.58, recipes: ['fang_mushroom_stew', 'herb_roots', 'plain_mash'] },
    fireStarting: { craft: 0.34 },
  },
  unit_merc_cold: {
    cooking: { craft: 0.4, recipes: ['campaign_stew', 'roast_strip', 'merc_tack'] },
    fireStarting: { craft: 0.72 },
  },
  unit_merc_deny: {
    cooking: { craft: 0.3, recipes: ['rich_plate', 'honey_toast', 'dry_crust'] },
    fireStarting: { craft: 0.5 },
  },
};

export interface TradeCarrier {
  id: string;
  tradeSkills?: Record<string, unknown>;
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function asCooking(raw: unknown): CookingTrade | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as { craft?: unknown; recipes?: unknown };
  if (typeof row.craft !== 'number' || !Array.isArray(row.recipes)) return null;
  return {
    craft: row.craft,
    recipes: row.recipes.filter((id): id is string => typeof id === 'string'),
  };
}

function asFire(raw: unknown): number | null {
  if (!raw || typeof raw !== 'object') return null;
  const craft = (raw as { craft?: unknown }).craft;
  return typeof craft === 'number' ? craft : null;
}

export function cookingFor(unit: TradeCarrier): CookingTrade {
  const authored = asCooking(unit.tradeSkills?.cooking);
  if (authored) return { craft: clamp01(authored.craft), recipes: authored.recipes };
  const cast = CAST_TRADE[unit.id]?.cooking;
  if (cast) return { craft: clamp01(cast.craft), recipes: [...cast.recipes] };
  return { craft: 0.35, recipes: ['road_crust'] };
}

export function fireCraftFor(unit: TradeCarrier): number {
  const authored = asFire(unit.tradeSkills?.fireStarting);
  if (authored != null) return clamp01(authored);
  const cast = CAST_TRADE[unit.id]?.fireStarting.craft;
  if (cast != null) return clamp01(cast);
  return 0.4;
}

/** Wetter of the rain and the ground. A missing report is a dry camp. */
export function campDamp01(damp?: CampDamp): number {
  const precip = clamp01(damp?.precip01 ?? 0);
  const ground = clamp01(damp?.surfaceWet01 ?? 0);
  return Math.max(precip, ground);
}

export function fireDifficulty(damp?: CampDamp): number {
  return FIRE_TUNING.idealBar + campDamp01(damp) * FIRE_TUNING.wetSpan;
}

export function canStartFire(unit: TradeCarrier, damp?: CampDamp): boolean {
  return fireCraftFor(unit) >= fireDifficulty(damp);
}

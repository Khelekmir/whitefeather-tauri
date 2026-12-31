/**
 * Road purse and pack. The company eats when hungry.
 * Between stops they carry rations. A tavern, a house, or an estate feeds them there.
 * A named cook makes a meal they know. Starting the fire is its own task.
 * The company starts small and grows as people join the road.
 * A plate's mark stays empty until a later preparation beat.
 */

import type { Unit as DetailedUnit } from '../../types/characters';
import {
  PROVISION_BUNDLE,
  getFood,
  type FoodDef,
} from '../../data/social/foodCatalog';
import { FOOD_TASTE_BY_ID, type FoodTaste } from '../../data/social/foodTaste';
import { HARE_IDS, forageHaul, huntHaul, snareHaul, trapHaul } from '../../data/social/foodRegions';
import { getRecipe, type MealRecipe } from '../../data/social/recipes';
import { SIZE_RANK, type FoodRegion, type IngredientSlot } from '../../data/social/foodTypes';
import {
  canStartFire,
  cookingFor,
  type CampDamp,
} from '../../data/social/tradeSkills';
import { ingestFluid } from '../lewd/bladderFill';
import { loadBowelFromBite } from './bowelFill';
import { nudgeEmotionsBiased, readEmotion } from './emotionState';

export const FOOD_TUNING = {
  defaultSatiety01: 0.72,
  /** Satiety lost each hour. A morning meal is gone by evening. */
  lossPerHour: 0.085,
  /** Below this, an automatic bite is taken if the larder has one. */
  eatBelow: 0.4,
  /** Below this with an empty larder, morale dips once. */
  hungryLine: 0.22,
  /** Automatic bites in one Pass Time, so a long jump is not a feast. */
  maxAutoBites: 2,
  /** A serving is written for this weight. Lighter bodies fill more from the same plate. */
  referenceWeightLb: 150,
  weightFloorLb: 80,
  weightCapLb: 280,
} as const;

/** A serving pulled off the stacks for one person. */
export interface HeldPlate {
  foodId: string;
  forUnitId: string;
  /** Later preparation may set this. This pass leaves it empty. */
  mark: null;
}

/** Who is on the road when a pantry does not name a company yet. */
export const ROAD_START_ID = 'unit_amberyl';

export interface PartyPantry {
  gold: number;
  servings: Record<string, number>;
  plates: HeldPlate[];
  /**
   * People drawing the pack and sitting at stops.
   * Omitted means the road starts with Amberyl. An empty list means no one is traveling.
   */
  companyIds?: string[];
  /** Where forage and the hunt draw from. Omitted is Lycia. */
  region?: FoodRegion;
}

/** Full enough to pass along a disliked portion. Below this, they keep the bite. */
const HUNGER_KEEPS = 0.35;

export function companyIdsFor(pantry: PartyPantry): string[] {
  if (pantry.companyIds) return [...pantry.companyIds];
  return [ROAD_START_ID];
}

export function addTraveler(pantry: PartyPantry, unitId: string): PartyPantry {
  const companyIds = companyIdsFor(pantry);
  if (companyIds.includes(unitId)) return { ...pantry, companyIds };
  return { ...pantry, companyIds: [...companyIds, unitId] };
}

export function removeTraveler(pantry: PartyPantry, unitId: string): PartyPantry {
  return {
    ...pantry,
    companyIds: companyIdsFor(pantry).filter((id) => id !== unitId),
  };
}

export function createStarterPantry(): PartyPantry {
  return {
    gold: 40,
    servings: {
      camp_bread: 4,
      salt_pork: 2,
      hardtack: 4,
      berries: 2,
    },
    plates: [],
    companyIds: [ROAD_START_ID],
    region: 'lycia',
  };
}

export function pantryRegion(pantry: PartyPantry): FoodRegion {
  return pantry.region ?? 'lycia';
}

export function foodTasteFor(unit: DetailedUnit): FoodTaste {
  const authored = unit.socialStats?.static?.foodTaste;
  if (authored) return authored;
  return FOOD_TASTE_BY_ID[unit.id] ?? { likes: [], dislikes: [] };
}

export function satietyFor(unit: DetailedUnit): number {
  const raw = unit.socialStats?.dynamic?.satiety01;
  if (raw == null || Number.isNaN(raw)) return FOOD_TUNING.defaultSatiety01;
  return clamp01(raw);
}

/**
 * How much of a reference serving this body keeps.
 * A missing or non-positive weight eats the 150 lb portion.
 * The hour still empties the same share of "full" for everyone.
 */
export function appetiteScale(unit: DetailedUnit): number {
  const pounds = unit.weight;
  if (!(pounds > 0)) return 1;
  const bounded = Math.min(
    FOOD_TUNING.weightCapLb,
    Math.max(FOOD_TUNING.weightFloorLb, pounds)
  );
  return FOOD_TUNING.referenceWeightLb / bounded;
}

export function servingCount(pantry: PartyPantry, foodId?: string): number {
  if (foodId) return pantry.servings[foodId] ?? 0;
  return Object.values(pantry.servings).reduce((sum, n) => sum + (n > 0 ? n : 0), 0);
}

export function pantrySummary(pantry: PartyPantry): string {
  const lines = Object.entries(pantry.servings)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => `${getFood(id)?.label ?? id} ×${n}`);
  const held = pantry.plates.length
    ? ` · ${pantry.plates.length} plate${pantry.plates.length === 1 ? '' : 's'} set aside`
    : '';
  const stock = lines.length ? lines.join(', ') : 'larder empty';
  return `${pantry.gold} gold · ${stock}${held}`;
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function clamp100(n: number): number {
  return Math.max(0, Math.min(100, n));
}

function writeDynamic(
  unit: DetailedUnit,
  patch: Partial<DetailedUnit['socialStats']['dynamic']>
): DetailedUnit {
  return {
    ...unit,
    socialStats: {
      ...unit.socialStats,
      dynamic: { ...unit.socialStats.dynamic, ...patch },
    },
  };
}

function addServings(pantry: PartyPantry, foodId: string, count: number): PartyPantry {
  if (!(count > 0)) return pantry;
  const next = (pantry.servings[foodId] ?? 0) + count;
  return { ...pantry, servings: { ...pantry.servings, [foodId]: next } };
}

function takeServing(pantry: PartyPantry, foodId: string): PartyPantry | null {
  const n = pantry.servings[foodId] ?? 0;
  if (n <= 0) return null;
  return { ...pantry, servings: { ...pantry.servings, [foodId]: n - 1 } };
}

function likesFood(taste: FoodTaste, food: FoodDef): boolean {
  return taste.likes.includes(food.tag);
}

function dislikesFood(taste: FoodTaste, food: FoodDef): boolean {
  return taste.dislikes.includes(food.tag);
}

function stocked(pantry: PartyPantry): FoodDef[] {
  return Object.entries(pantry.servings)
    .filter(([, n]) => n > 0)
    .map(([id]) => getFood(id))
    .filter((f): f is FoodDef => !!f);
}

/** Best stack serving for this mouth. Null when the larder has nothing they will take. */
export function chooseStackFood(
  unit: DetailedUnit,
  pantry: PartyPantry,
  opts?: { sweetOnly?: boolean; likedOnly?: boolean }
): FoodDef | null {
  let pool = stocked(pantry).filter((f) => f.shelf !== 'raw' && f.shelf !== 'spice');
  if (opts?.sweetOnly) pool = pool.filter((f) => f.tag === 'sweet');
  if (pool.length === 0) return null;
  const taste = foodTasteFor(unit);
  const rank = (f: FoodDef): number => {
    let score = f.quality;
    if (likesFood(taste, f)) score += 2;
    if (dislikesFood(taste, f)) score -= 3;
    if (f.shelf === 'cooked' || f.shelf === 'stop') score += 0.15;
    return score;
  };
  const liked = pool.filter((f) => likesFood(taste, f));
  if (opts?.likedOnly) {
    if (liked.length === 0) return null;
    return [...liked].sort((a, b) => rank(b) - rank(a))[0] ?? null;
  }
  const acceptable = pool.filter((f) => !dislikesFood(taste, f));
  const use = liked.length > 0 ? liked : acceptable.length > 0 ? acceptable : pool;
  return [...use].sort((a, b) => rank(b) - rank(a))[0] ?? null;
}

export interface EatResult {
  unit: DetailedUnit;
  pantry: PartyPantry;
  note: string;
  joy: number;
}

function ingredientJoy(taste: FoodTaste, ids: string[]): number {
  const likes = new Set(taste.ingredientLikes ?? []);
  const hates = new Set(taste.ingredientDislikes ?? []);
  let joy = 0;
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    if (likes.has(id)) joy += 2;
    if (hates.has(id)) joy -= 2;
  }
  return Math.max(-4, Math.min(4, joy));
}

/**
 * Eat one named serving, a held plate first when it matches.
 * `fromPlate` forces the held plate for this unit.
 */
export function eatServing(
  unit: DetailedUnit,
  pantry: PartyPantry,
  foodId: string,
  opts?: {
    fromPlate?: boolean;
    sharedBite?: boolean;
    quality?: number;
    /** Hare bulk, and a share kept when a disliked portion is offered away. */
    satietyMul?: number;
    /** Fill from a portion someone else passed over, before body size. */
    extraFill?: number;
    extraJoy?: number;
    /** Ingredients in this bite. A cooked leftover matches the dish tag only. */
    ingredientIds?: string[];
    /** Mood from the spices in this pot. The packed meal does not remember them. */
    seasonedMood?: number;
    seasoned?: boolean;
    /** Scales a disliked tag when part of the dish was offered away. */
    dislikeScale?: number;
  }
): EatResult | null {
  const food = getFood(foodId);
  if (!food) return null;
  let nextPantry = pantry;
  if (opts?.fromPlate) {
    const idx = pantry.plates.findIndex(
      (p) => p.forUnitId === unit.id && p.foodId === foodId
    );
    if (idx < 0) return null;
    nextPantry = {
      ...pantry,
      plates: pantry.plates.filter((_, i) => i !== idx),
    };
  } else {
    const taken = takeServing(pantry, foodId);
    if (!taken) return null;
    nextPantry = taken;
  }
  const wasHungry = satietyFor(unit) < FOOD_TUNING.eatBelow;
  const taste = foodTasteFor(unit);
  const shared = opts?.sharedBite ? 0.55 : 1;
  const portion = shared * appetiteScale(unit);
  const quality = opts?.quality ?? food.quality;
  const satietyMul = opts?.satietyMul ?? 1;
  const extraFill = opts?.extraFill ?? 0;
  const ingredientIds = opts?.ingredientIds ?? (food.shelf === 'cooked' ? [] : [food.id]);
  const dislikeScale = opts?.dislikeScale ?? 1;
  let joy = (1 + quality * 6) * (opts?.sharedBite ? 0.85 : 1);
  if (likesFood(taste, food)) joy += 4;
  if (dislikesFood(taste, food)) joy -= 4 * dislikeScale;
  joy += ingredientJoy(taste, ingredientIds);
  if (food.tag === 'sweet') joy += 2;
  if (opts?.seasoned && taste.likes.includes('spice')) joy += 2;
  if (opts?.seasoned && taste.dislikes.includes('spice')) joy -= 2;
  if (wasHungry) joy += 2;
  if (opts?.seasonedMood) joy += opts.seasonedMood;
  if (opts?.extraJoy) joy += opts.extraJoy;
  joy = Math.round(joy * 10) / 10;
  let next = nudgeEmotionsBiased(unit, { joy }).unit;
  const energy = clamp100(
    (next.socialStats.dynamic.energy ?? 70) + (2 + food.quality * 5) * shared
  );
  const fill = food.satiety * satietyMul + extraFill;
  const satiety01 = clamp01(satietyFor(next) + fill * portion);
  next = writeDynamic(next, { energy, satiety01, hungryNoted: false });
  const waterShare = food.satiety > 0 ? fill / food.satiety : satietyMul;
  const hydrationGain =
    food.hydration > 0 && waterShare > 0 ? food.hydration * waterShare * portion : 0;
  if (hydrationGain > 0) next = ingestFluid(next, hydrationGain);
  next = loadBowelFromBite(next, fill * portion, hydrationGain);
  const tasteWord = likesFood(taste, food)
    ? 'a favorite'
    : dislikesFood(taste, food)
      ? 'reluctantly'
      : 'quietly';
  return {
    unit: next,
    pantry: nextPantry,
    joy,
    note: `${next.name} eats ${food.label.toLowerCase()} ${tasteWord}.`,
  };
}

function eatBest(
  unit: DetailedUnit,
  pantry: PartyPantry,
  opts?: { sweetOnly?: boolean; likedOnly?: boolean }
): EatResult | null {
  const plate = pantry.plates.find((p) => p.forUnitId === unit.id);
  if (plate && !opts?.sweetOnly && !opts?.likedOnly) {
    return eatServing(unit, pantry, plate.foodId, { fromPlate: true });
  }
  const food = chooseStackFood(unit, pantry, opts);
  if (!food) return null;
  return eatServing(unit, pantry, food.id);
}

export function advanceHunger(
  unit: DetailedUnit,
  pantry: PartyPantry,
  hours: number
): { unit: DetailedUnit; pantry: PartyPantry; notes: string[] } {
  if (!(hours > 0)) return { unit, pantry, notes: [] };
  let next = writeDynamic(unit, {
    satiety01: clamp01(satietyFor(unit) - hours * FOOD_TUNING.lossPerHour),
  });
  let purse = pantry;
  const notes: string[] = [];
  let bites = 0;
  while (satietyFor(next) < FOOD_TUNING.eatBelow && bites < FOOD_TUNING.maxAutoBites) {
    const eaten = eatBest(next, purse);
    if (!eaten) break;
    next = eaten.unit;
    purse = eaten.pantry;
    notes.push(eaten.note);
    bites += 1;
  }
  if (
    bites === 0 &&
    satietyFor(next) < FOOD_TUNING.hungryLine &&
    next.socialStats.dynamic.hungryNoted !== true
  ) {
    next = nudgeEmotionsBiased(next, { joy: -3 }).unit;
    const stress = clamp100((next.socialStats.dynamic.stress ?? 30) + 4);
    const energy = clamp100((next.socialStats.dynamic.energy ?? 70) - 3);
    next = writeDynamic(next, { stress, energy, hungryNoted: true });
    notes.push(`${next.name} has nothing left to eat.`);
  }
  return { unit: next, pantry: purse, notes };
}

export function advancePartyHunger(
  units: DetailedUnit[],
  pantry: PartyPantry,
  hours: number
): { units: DetailedUnit[]; pantry: PartyPantry; notes: string[] } {
  let purse = pantry;
  const notes: string[] = [];
  const next: DetailedUnit[] = [];
  for (const unit of units) {
    const step = advanceHunger(unit, purse, hours);
    purse = step.pantry;
    notes.push(...step.notes);
    next.push(step.unit);
  }
  return { units: next, pantry: purse, notes };
}

export function buyProvisions(pantry: PartyPantry): {
  pantry: PartyPantry;
  note: string;
  spent: number;
} {
  let purse = pantry;
  let spent = 0;
  const got: string[] = [];
  for (const row of PROVISION_BUNDLE) {
    const food = getFood(row.id);
    if (!food || !(food.gold > 0)) continue;
    let n = 0;
    for (let i = 0; i < row.count; i += 1) {
      if (purse.gold < food.gold) break;
      purse = { ...purse, gold: purse.gold - food.gold };
      purse = addServings(purse, food.id, 1);
      spent += food.gold;
      n += 1;
    }
    if (n > 0) got.push(`${food.label.toLowerCase()} ×${n}`);
  }
  if (got.length === 0) {
    return {
      pantry,
      spent: 0,
      note: 'The purse is too thin. They come back with nothing.',
    };
  }
  return {
    pantry: purse,
    spent,
    note: `Provisions bought for ${spent} gold: ${got.join(', ')}.`,
  };
}

function bringIn(
  pantry: PartyPantry,
  rows: { id: string; count: number }[],
  verb: string
): { pantry: PartyPantry; note: string } {
  let purse = pantry;
  const got: string[] = [];
  for (const row of rows) {
    const food = getFood(row.id);
    if (!food) continue;
    purse = addServings(purse, food.id, row.count);
    got.push(`${food.label.toLowerCase()} ×${row.count}`);
  }
  return { pantry: purse, note: `${verb} ${got.join(', ')}.` };
}

export function forageSupplies(pantry: PartyPantry): { pantry: PartyPantry; note: string } {
  return bringIn(pantry, forageHaul(pantryRegion(pantry)), 'Foraged');
}

export function huntGame(pantry: PartyPantry): { pantry: PartyPantry; note: string } {
  return bringIn(pantry, huntHaul(pantryRegion(pantry)), 'Hunted');
}

export function snareGame(pantry: PartyPantry): { pantry: PartyPantry; note: string } {
  return bringIn(pantry, snareHaul(pantryRegion(pantry)), 'Snared');
}

export function trapGame(pantry: PartyPantry): { pantry: PartyPantry; note: string } {
  return bringIn(pantry, trapHaul(pantryRegion(pantry)), 'Trapped');
}

function foodLabel(id: string): string {
  return getFood(id)?.label.toLowerCase() ?? id;
}

function spicePinchesFor(unit: DetailedUnit): number {
  const taste = foodTasteFor(unit);
  if (taste.likes.includes('spice')) return 2;
  if (taste.dislikes.includes('spice')) return 0;
  return 1;
}

function cookHandQuality(quality: number, craft: number, pinches: number): number {
  const hand = (Math.max(0, Math.min(1, craft)) - 0.5) * 0.45;
  const extra = Math.max(0, pinches - 1) * 0.05;
  return clamp01(quality + hand + extra);
}

function countsOf(pantry: PartyPantry): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const [id, n] of Object.entries(pantry.servings)) {
    if (n > 0) counts[id] = n;
  }
  return counts;
}

function commitCounts(counts: Record<string, number>, draft: Record<string, number>): void {
  for (const key of Object.keys(counts)) delete counts[key];
  Object.assign(counts, draft);
}

/** Walk prefer, then the rest of accept, and take the first stocked id. Repeat until need. */
function resolveSlot(
  counts: Record<string, number>,
  slot: IngredientSlot,
  need: number
): string[] | null {
  const rest = slot.accept.filter((id) => !slot.prefer.includes(id));
  const walk = [...slot.prefer, ...rest];
  const draft = { ...counts };
  const picked: string[] = [];
  while (picked.length < need) {
    let took = false;
    for (const id of walk) {
      if ((draft[id] ?? 0) > 0) {
        draft[id] -= 1;
        picked.push(id);
        took = true;
        break;
      }
    }
    if (!took) return null;
  }
  commitCounts(counts, draft);
  return picked;
}

function stapleNeed(recipe: MealRecipe, mouths: number): number {
  if (mouths <= 4) return recipe.staple.count;
  return recipe.staple.count + Math.ceil((mouths - 4) / 2);
}

function hareBulk(proteinIds: string[]): number {
  if (proteinIds.length === 0) return 1;
  let sum = 0;
  for (const id of proteinIds) {
    const hare = (HARE_IDS as readonly string[]).includes(id);
    sum += hare ? (getFood(id)?.bulk ?? 1) : 1;
  }
  return sum / proteinIds.length;
}

interface MealPlan {
  spent: string[];
  proteinIds: string[];
  spiceIds: string[];
  mood: number;
}

function takeSpices(
  counts: Record<string, number>,
  want: number
): { ids: string[]; mood: number } {
  const ids: string[] = [];
  let mood = 0;
  while (ids.length < want) {
    const id = Object.keys(counts)
      .filter((key) => (counts[key] ?? 0) > 0 && getFood(key)?.shelf === 'spice')
      .sort((a, b) => (getFood(b)?.quality ?? 0) - (getFood(a)?.quality ?? 0))[0];
    if (!id) break;
    counts[id] -= 1;
    const lift = getFood(id)?.moodLift ?? 0;
    mood += ids.length === 0 ? lift : lift * 0.5;
    ids.push(id);
  }
  return { ids, mood };
}

function planMeal(recipe: MealRecipe, pantry: PartyPantry, pinches: number): MealPlan | null {
  const mouths = Math.max(1, companyIdsFor(pantry).length);
  const counts = countsOf(pantry);
  const spent: string[] = [];
  const staple = resolveSlot(counts, recipe.staple, stapleNeed(recipe, mouths));
  if (!staple) return null;
  spent.push(...staple);
  let proteinIds: string[] = [];
  if (recipe.protein) {
    const protein = resolveSlot(counts, recipe.protein, recipe.protein.count);
    if (!protein) return null;
    proteinIds = protein;
    spent.push(...protein);
  }
  if (recipe.produce) {
    const produce = resolveSlot(counts, recipe.produce, recipe.produce.count);
    if (!produce) return null;
    spent.push(...produce);
  }
  const spice = takeSpices(counts, pinches);
  return { spent, proteinIds, spiceIds: spice.ids, mood: spice.mood };
}

/** Largest known meal the pack can fill, then the finer one. */
function pickRecipe(unit: DetailedUnit, pantry: PartyPantry): MealRecipe | null {
  const pinches = spicePinchesFor(unit);
  const known = cookingFor(unit).recipes
    .map((id) => getRecipe(id))
    .filter((recipe): recipe is MealRecipe => !!recipe)
    .filter((recipe) => planMeal(recipe, pantry, pinches) != null);
  known.sort((a, b) => {
    const rank = SIZE_RANK[b.size] - SIZE_RANK[a.size];
    if (rank !== 0) return rank;
    return b.quality - a.quality;
  });
  return known[0] ?? null;
}

function trait(unit: DetailedUnit, key: 'warmth' | 'pride' | 'restraint'): number {
  const value = unit.socialStats?.static?.disposition?.[key];
  return typeof value === 'number' ? value : 5;
}

function offerJoyGiver(unit: DetailedUnit): number {
  let joy = 2.2 * (trait(unit, 'warmth') / 10) - 1.2 * (trait(unit, 'pride') / 10) + 0.6 * (trait(unit, 'restraint') / 10);
  const stress = unit.socialStats?.dynamic?.stress ?? 0;
  if (stress >= 60) joy *= 0.55;
  if (readEmotion(unit, 'joy') >= 70) joy *= 0.75;
  return joy;
}

function offerJoyRecipient(unit: DetailedUnit, liked: boolean): number {
  let joy = (liked ? 2.4 : 1.2) * (0.45 + trait(unit, 'warmth') / 10);
  const stress = unit.socialStats?.dynamic?.stress ?? 0;
  if (stress >= 60) joy *= 0.5;
  const mood = readEmotion(unit, 'joy');
  if (mood <= 20) joy *= 1.35;
  else if (mood >= 75) joy *= 0.7;
  return joy;
}

interface PortionOffer {
  to: DetailedUnit;
  share: number;
  offeredIds: string[];
  liked: boolean;
}

function considersOffer(
  unit: DetailedUnit,
  food: FoodDef,
  ingredientIds: string[],
  diners: DetailedUnit[]
): PortionOffer | null {
  if (satietyFor(unit) < HUNGER_KEEPS) return null;
  const taste = foodTasteFor(unit);
  const hates = new Set(taste.ingredientDislikes ?? []);
  const offeredIds = ingredientIds.filter((id) => hates.has(id));
  const uniqueOffered = [...new Set(offeredIds)];
  let share = 0;
  if (uniqueOffered.length > 0) {
    share = Math.min(0.6, uniqueOffered.length / Math.max(1, ingredientIds.length));
  } else if (taste.dislikes.includes(food.tag)) {
    share = 0.5;
  } else {
    return null;
  }
  const accepts = (other: DetailedUnit): boolean => {
    if (other.id === unit.id) return false;
    const theirs = foodTasteFor(other);
    if (uniqueOffered.length === 0) return !theirs.dislikes.includes(food.tag);
    if (uniqueOffered.some((id) => (theirs.ingredientDislikes ?? []).includes(id))) return false;
    return !uniqueOffered.some((id) => {
      const piece = getFood(id);
      return !!piece && theirs.dislikes.includes(piece.tag);
    });
  };
  const likesIt = (other: DetailedUnit): boolean => {
    const theirs = foodTasteFor(other);
    if (uniqueOffered.some((id) => (theirs.ingredientLikes ?? []).includes(id))) return true;
    if (uniqueOffered.length === 0 && theirs.likes.includes(food.tag)) return true;
    return uniqueOffered.some((id) => {
      const piece = getFood(id);
      return !!piece && theirs.likes.includes(piece.tag);
    });
  };
  const pool = diners.filter(accepts).sort((a, b) => Number(likesIt(b)) - Number(likesIt(a)));
  const to = pool[0];
  if (!to) return null;
  return { to, share, offeredIds: uniqueOffered, liked: likesIt(to) };
}

interface Seat {
  unit: DetailedUnit;
  satietyMul: number;
  extraFill: number;
  extraJoy: number;
  ingredientIds: string[];
  dislikeScale: number;
  notes: string[];
}

function serveCookedPot(
  purse: PartyPantry,
  units: DetailedUnit[],
  outId: string,
  quality: number,
  ingredientIds: string[],
  bulk: number,
  seasonedMood: number,
  pinches: number
): { pantry: PartyPantry; units: DetailedUnit[]; bits: string[] } {
  const food = getFood(outId);
  const seats = new Map<string, Seat>();
  for (const unit of units) {
    seats.set(unit.id, {
      unit,
      satietyMul: bulk,
      extraFill: 0,
      extraJoy: 0,
      ingredientIds: [...ingredientIds],
      dislikeScale: 1,
      notes: [],
    });
  }
  if (food) {
    for (const unit of units) {
      const offer = considersOffer(unit, food, ingredientIds, units);
      if (!offer) continue;
      const giver = seats.get(unit.id);
      const recipient = seats.get(offer.to.id);
      if (!giver || !recipient) continue;
      giver.satietyMul = bulk * (1 - offer.share);
      giver.dislikeScale = 1 - offer.share;
      const offered = new Set(offer.offeredIds);
      if (offered.size > 0) {
        giver.ingredientIds = ingredientIds.filter((id) => !offered.has(id));
      }
      giver.extraJoy += offerJoyGiver(unit);
      recipient.extraFill += food.satiety * bulk * offer.share;
      recipient.extraJoy += offerJoyRecipient(offer.to, offer.liked);
      const named = offer.offeredIds.length
        ? offer.offeredIds.map(foodLabel).join(' and ')
        : food.label.toLowerCase();
      giver.notes.push(`${unit.name} offers the ${named} to ${offer.to.name}.`);
    }
  }
  const fed: DetailedUnit[] = [];
  const bits: string[] = [];
  let next = purse;
  for (const unit of units) {
    const seat = seats.get(unit.id);
    if (!seat) {
      fed.push(unit);
      continue;
    }
    const eaten = eatServing(unit, next, outId, {
      quality,
      satietyMul: seat.satietyMul,
      extraFill: seat.extraFill,
      extraJoy: seat.extraJoy,
      ingredientIds: seat.ingredientIds,
      seasonedMood,
      seasoned: pinches > 0,
      dislikeScale: seat.dislikeScale,
    });
    if (!eaten) {
      fed.push(unit);
      continue;
    }
    next = eaten.pantry;
    fed.push(eaten.unit);
    bits.push(...seat.notes, eaten.note);
  }
  return { pantry: next, units: fed, bits };
}

/** Light a fire. The pack stays where it is. Cooking does not call this. */
export function startCampfire(
  unit: DetailedUnit,
  damp?: CampDamp
): { note: string; lit: boolean } {
  const lit = canStartFire(unit, damp);
  return {
    lit,
    note: lit ? `${unit.name} gets a fire going.` : `${unit.name} cannot get a fire started.`,
  };
}

export function cookSharedMeal(
  pantry: PartyPantry,
  units: DetailedUnit[]
): { pantry: PartyPantry; units: DetailedUnit[]; note: string } {
  const cook = units[0];
  if (!cook) return { pantry, units, note: 'No one is at the pot.' };
  const recipe = pickRecipe(cook, pantry);
  if (!recipe) {
    return { pantry, units, note: `${cook.name} does not know a dish for this pack.` };
  }
  const pinches = spicePinchesFor(cook);
  const planned = planMeal(recipe, pantry, pinches);
  if (!planned) {
    return { pantry, units, note: `${cook.name} does not know a dish for this pack.` };
  }
  let purse = pantry;
  for (const id of [...planned.spent, ...planned.spiceIds]) {
    const next = takeServing(purse, id);
    if (!next) {
      return { pantry, units, note: `${cook.name} does not know a dish for this pack.` };
    }
    purse = next;
  }
  const mouths = Math.max(1, companyIdsFor(pantry).length);
  const yieldCount = Math.max(3, mouths);
  purse = addServings(purse, recipe.id, yieldCount);
  const quality = cookHandQuality(recipe.quality, cookingFor(cook).craft, planned.spiceIds.length);
  const bulk = hareBulk(planned.proteinIds);
  const eaters = units.slice(0, yieldCount);
  const served = serveCookedPot(
    purse,
    eaters,
    recipe.id,
    quality,
    planned.spent,
    bulk,
    planned.mood,
    planned.spiceIds.length
  );
  const idle = units.slice(eaters.length);
  const from = planned.spent.map(foodLabel).join(', ');
  const spiceBit =
    planned.spiceIds.length > 0
      ? `, seasoned with ${planned.spiceIds.length} pinch${planned.spiceIds.length === 1 ? '' : 'es'} of ${planned.spiceIds.map(foodLabel).join(' and ')}`
      : '';
  return {
    pantry: served.pantry,
    units: [...served.units, ...idle],
    note: `${cook.name} cooks ${recipe.label} from ${from}${spiceBit}. ${served.bits.join(' ')}`.trim(),
  };
}

function serveCompany(
  pantry: PartyPantry,
  unitsById: Record<string, DetailedUnit>,
  foodId: string,
  goldEach: number,
  place: string
): { pantry: PartyPantry; units: DetailedUnit[]; note: string } {
  const ids = companyIdsFor(pantry);
  if (ids.length === 0) {
    return { pantry, units: [], note: `${place} has no one from the road to feed.` };
  }
  let purse = pantry;
  const fed: DetailedUnit[] = [];
  const bits: string[] = [];
  let paid = 0;
  let skipped = 0;
  for (const id of ids) {
    const unit = unitsById[id];
    if (!unit) continue;
    if (goldEach > 0 && purse.gold < goldEach) {
      skipped += 1;
      fed.push(unit);
      bits.push(`${unit.name} stays hungry. The purse is short.`);
      continue;
    }
    if (goldEach > 0) {
      purse = { ...purse, gold: purse.gold - goldEach };
      paid += goldEach;
    }
    purse = addServings(purse, foodId, 1);
    const eaten = eatServing(unit, purse, foodId);
    if (!eaten) {
      fed.push(unit);
      continue;
    }
    purse = eaten.pantry;
    fed.push(eaten.unit);
    bits.push(eaten.note);
  }
  if (fed.length === 0) {
    return { pantry, units: [], note: `${place} finds none of the company at the table.` };
  }
  const bill = goldEach > 0 ? ` ${paid} gold.` : '';
  const short = skipped > 0 ? ` ${skipped} go without.` : '';
  return {
    pantry: purse,
    units: fed,
    note: `${place} feeds the company.${bill}${short} ${bits.join(' ')}`.trim(),
  };
}

/** A paid inn plate for each traveler the purse can cover. Nothing is packed. */
export function tavernSupper(
  pantry: PartyPantry,
  unitsById: Record<string, DetailedUnit>
): { pantry: PartyPantry; units: DetailedUnit[]; note: string } {
  const price = getFood('tavern_supper')?.gold ?? 3;
  return serveCompany(pantry, unitsById, 'tavern_supper', price, 'The tavern');
}

/** A private table. The purse stays shut. */
export function houseTable(
  pantry: PartyPantry,
  unitsById: Record<string, DetailedUnit>
): { pantry: PartyPantry; units: DetailedUnit[]; note: string } {
  return serveCompany(pantry, unitsById, 'house_supper', 0, 'The house');
}

/** A formal table. Fine food, and no bill. */
export function estateTable(
  pantry: PartyPantry,
  unitsById: Record<string, DetailedUnit>
): { pantry: PartyPantry; units: DetailedUnit[]; note: string } {
  return serveCompany(pantry, unitsById, 'estate_supper', 0, 'The estate');
}

export function sitMeal(
  pantry: PartyPantry,
  units: DetailedUnit[]
): { pantry: PartyPantry; units: DetailedUnit[]; note: string } {
  let purse = pantry;
  const fed: DetailedUnit[] = [];
  const bits: string[] = [];
  for (const unit of units) {
    const eaten = eatBest(unit, purse);
    if (!eaten) {
      fed.push(unit);
      bits.push(`${unit.name} sits down to an empty board.`);
      continue;
    }
    purse = eaten.pantry;
    fed.push(eaten.unit);
    bits.push(eaten.note);
  }
  return { pantry: purse, units: fed, note: bits.join(' ') };
}

export function shareSweet(
  pantry: PartyPantry,
  units: DetailedUnit[]
): { pantry: PartyPantry; units: DetailedUnit[]; note: string } {
  const sweet = stocked(pantry).find(
    (f) => f.tag === 'sweet' && f.shelf !== 'raw' && f.shelf !== 'spice'
  );
  if (!sweet || units.length === 0) {
    return {
      pantry,
      units,
      note: 'There is no sweet to pass around.',
    };
  }
  let purse = takeServing(pantry, sweet.id) ?? pantry;
  const fed: DetailedUnit[] = [];
  const bits: string[] = [];
  for (const unit of units) {
    const taste = foodTasteFor(unit);
    const hated = taste.dislikes.includes(sweet.tag);
    let joy = hated ? 0.5 : 4 + sweet.quality * 2;
    if (taste.likes.includes(sweet.tag)) joy += 2;
    joy = Math.round(joy * 10) / 10;
    let next = nudgeEmotionsBiased(unit, { joy }).unit;
    next = writeDynamic(next, {
      satiety01: clamp01(satietyFor(next) + sweet.satiety * 0.45 * appetiteScale(unit)),
      hungryNoted: false,
    });
    fed.push(next);
    bits.push(
      hated
        ? `${next.name} takes a polite bite of ${sweet.label.toLowerCase()}.`
        : `${next.name} shares ${sweet.label.toLowerCase()}.`
    );
  }
  return { pantry: purse, units: fed, note: bits.join(' ') };
}

export function offerFavorite(
  pantry: PartyPantry,
  giver: DetailedUnit,
  recipient: DetailedUnit
): { pantry: PartyPantry; giver: DetailedUnit; recipient: DetailedUnit; note: string } {
  const food = chooseStackFood(recipient, pantry, { likedOnly: true });
  if (!food) {
    return {
      pantry,
      giver,
      recipient,
      note: `${giver.name} looks for something ${recipient.name} likes, and the larder has none.`,
    };
  }
  const eaten = eatServing(recipient, pantry, food.id);
  if (!eaten) {
    return { pantry, giver, recipient, note: `${giver.name} comes up empty-handed.` };
  }
  return {
    pantry: eaten.pantry,
    giver,
    recipient: eaten.unit,
    note: `${giver.name} sets ${food.label.toLowerCase()} in front of ${recipient.name}. ${eaten.note}`,
  };
}

export function savePortion(
  pantry: PartyPantry,
  forUnit: DetailedUnit
): { pantry: PartyPantry; note: string } {
  const food =
    chooseStackFood(forUnit, pantry, { likedOnly: true }) ??
    chooseStackFood(forUnit, pantry);
  if (!food) {
    return { pantry, note: `Nothing left to set aside for ${forUnit.name}.` };
  }
  const taken = takeServing(pantry, food.id);
  if (!taken) return { pantry, note: `Nothing left to set aside for ${forUnit.name}.` };
  return {
    pantry: {
      ...taken,
      plates: [...taken.plates, { foodId: food.id, forUnitId: forUnit.id, mark: null }],
    },
    note: `${food.label} is set aside for ${forUnit.name}.`,
  };
}

/** Joy on the unit, for tests and lab lines. */
export function joyOf(unit: DetailedUnit): number {
  return readEmotion(unit, 'joy');
}

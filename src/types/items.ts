import type { BodyPartId, WeaponTypeId } from './characters';

export type ItemType =
  | 'weapon'
  | 'shield'
  | 'armor'
  | 'amulet'
  | 'trinket'
  | 'ring'
  | 'consumable'
  | 'other';

/** Matches keys in data/combat/materials.ts */
export type MaterialId =
  | 'unequipped'
  | 'body'
  | 'cloth'
  | 'leather'
  | 'wood'
  | 'iron'
  | 'lowGradeSteel'
  | 'highGradeSteel'
  | 'springSteel'
  | 'mithril'
  | 'adamantite';

/** How far a chest piece extends over the torso. */
export type ArmorSizePreset = 'small' | 'medium' | 'large';

/**
 * Armor construction class — drives glancing-blow interactions.
 * Explicit on templates; do not infer from material (leather gloves ≠ leather armor).
 */
export type ArmorClass = 'plate' | 'chainmail' | 'leather' | 'cloth';

/**
 * How far a shirt-slot garment hangs (tunics, dresses, robes).
 * Casters often wear short/mid dresses or long robes with bare legs underneath.
 */
export type GarmentLengthPreset = 'tunic' | 'short' | 'long' | 'full';

/**
 * Shirt-slot sleeve cut — orthogonal to garmentLength (hem).
 * - none: sleeveless (Serra dress)
 * - short: to upper arm (Florina / Lyn)
 * - long: through forearm (Amberyl tunic)
 */
export type GarmentSleevePreset = 'none' | 'short' | 'long';

/** Arrow shaft mass grade (flight / impact mass). */
export type ArrowShaftGrade = 'light' | 'mid' | 'heavy';

/**
 * Arrowhead style — lodged/extract rules key off these (not ad-hoc barbed variants).
 * Unique/special heads can extend later.
 */
export type ArrowHeadStyle = 'practice' | 'hunting' | 'war' | 'bodkin';

/**
 * How high footwear rises (foot slot).
 * - slipper: below the ankle
 * - shoe: above the ankle
 * - boot: about mid-calf
 * - kneeHigh: just below the knee
 * - riding: above the knee (pegasus / cavalry)
 */
export type FootwearLengthPreset =
  | 'slipper'
  | 'shoe'
  | 'boot'
  | 'kneeHigh'
  | 'riding';

/**
 * Head-slot coverage style.
 * - fullHelmet: enclosed — head, face, eyes, ears
 * - halfHelm: open-face / nasal — head + partial face/ears
 * - hat: crown / brim — mainly scalp, light ears
 * - hairOrnament: ribbons, ties, circlets — negligible combat coverage
 *   (value comes from flags / lewd / presentation later)
 */
export type HeadwearStyle = 'fullHelmet' | 'halfHelm' | 'hat' | 'hairOrnament';

/** Female underwear-slot styles (panties, tribal cloth, slip skirts). */
export type FemaleUnderwearStyle =
  | 'pegasusPanty'
  | 'tribalCloth'
  | 'modestPanty'
  | 'risquePanty'
  | 'longSlipSkirt'
  | 'shortSlipSkirt';

/** Male underwear-slot styles. */
export type MaleUnderwearStyle = 'briefs' | 'loincloth' | 'shorts';

export type UnderwearStyle = FemaleUnderwearStyle | MaleUnderwearStyle;

/** Female undershirt-slot styles (slips, bras, breast cloth). */
export type FemaleUndershirtStyle =
  | 'fullSlip'
  | 'slip'
  | 'shortSlip'
  | 'tribalBreastCloth'
  | 'modestBra'
  | 'risqueBra'
  | 'pegasusBra';

/** Male undershirt-slot styles. */
export type MaleUndershirtStyle = 'undershirt' | 'binding';

export type UndershirtStyle = FemaleUndershirtStyle | MaleUndershirtStyle;

/** Hit-location coverage strength 0–1 */
export type CoverageMap = Partial<Record<BodyPartId, number>>;

/**
 * Remaining integrity per covered body part (same 0…maxDurability scale as Item.durability).
 * Sparse: only parts the garment narratively covers (coverage > 0). Armor only — not shields.
 */
export type PanelDurabilityMap = Partial<Record<BodyPartId, number>>;

/**
 * Canonical equipment slots on every character (and valid item equip targets).
 * Order is the authoring / display order for loadouts.
 */
export const EQUIPMENT_SLOTS = [
  'undershirt',
  'underwear',
  'offhand',
  'head',
  'neck',
  'shoulder',
  'back',
  'chest',
  'shirt',
  'wrist',
  'hand',
  'waist',
  'leg',
  'shin',
  'foot',
  'ring1',
  'ring2',
  'trinket1',
  'trinket2',
  'mainhand',
] as const;

export type ItemSlot = (typeof EQUIPMENT_SLOTS)[number];

/** Alias used on character loadouts. */
export type EquipmentSlotId = ItemSlot;

/** Full loadout: every slot present; null = empty. Values are Item.id. */
export type EquipmentLoadout = Record<EquipmentSlotId, string | null>;

/** Sparse overrides when building a character (only equipped slots). */
export type EquipmentLoadoutPatch = Partial<Record<EquipmentSlotId, string | null>>;

export function createEmptyEquipmentLoadout(
  overrides?: EquipmentLoadoutPatch
): EquipmentLoadout {
  const result = {} as EquipmentLoadout;
  for (const slot of EQUIPMENT_SLOTS) {
    result[slot] = overrides?.[slot] !== undefined ? overrides[slot]! : null;
  }
  return result;
}

/** Human-readable slot label for UI. */
export function formatEquipmentSlotLabel(slot: EquipmentSlotId): string {
  const special: Partial<Record<EquipmentSlotId, string>> = {
    undershirt: 'Undershirt',
    underwear: 'Underwear',
    offhand: 'Off-hand',
    mainhand: 'Main-hand',
    ring1: 'Ring 1',
    ring2: 'Ring 2',
    trinket1: 'Trinket 1',
    trinket2: 'Trinket 2',
  };
  if (special[slot]) return special[slot]!;
  return slot.replace(/^./, (c) => c.toUpperCase());
}

export interface CombatBonus {
  chance: {
    parry: number;
    dodge: number;
    block: number;
    hit: number;
    critical: number;
    resist?: Record<string, number>;
  };
  value: {
    block: number;
    damage: number;
    critical: number;
    effectiveMultiplier: number;
    armor?: number;
    resist?: Record<string, number>;
  };
}

/** Fresh damp vs dried residue on cloth (0–100 each). */
export interface FluidSoilChannel {
  wet: number;
  dry: number;
}

export type FluidSoilKind =
  | 'blood'
  | 'sweat'
  | 'semen'
  | 'urine'
  | 'vaginalDischarge'
  | 'arousalFluid';

export type FluidSoilBag = Record<FluidSoilKind, FluidSoilChannel>;

/**
 * Wet-spot / drip zones on a garment.
 * Supports soak-through and direct outer deposits (e.g. ejaculate on seat/thigh).
 */
export type ClothSoilRegion =
  /**
   * Legacy crotch sum/mirror of fill-order bands (crotchCoin→Palm→Panel).
   * Prefer bands for writers; readers of `crotch` / `soiled` still work.
   */
  | 'crotch'
  /** Fill-order crotch bands (Phase B) — capacities align coin / palm / soaked. */
  | 'crotchCoin'
  | 'crotchPalm'
  | 'crotchPanel'
  /** Underwear rear panel — anal adjacency (anus → verge → seat → rearGusset → crotch). */
  | 'rearGusset'
  | 'seat'
  | 'innerThigh'
  | 'hem';

/** Underwear crotch fill-order band regions (Phase B). */
export type CrotchBandRegion = 'crotchCoin' | 'crotchPalm' | 'crotchPanel';

export type FluidSoilByRegion = Partial<
  Record<ClothSoilRegion, Partial<FluidSoilBag>>
>;

/**
 * How a garment remaps presentation impulse into allure vs charisma.
 * - dancer: stage spice (allure-heavy for ♀)
 * - military: presence/authority (charisma-weighted; short hem still reveals)
 * - fine: ♀ allure only, ♂ charisma only (well-made, not necessarily formal)
 * - extravagant: both sexes both stats; ♂ lean charisma, ♀ lean allure
 * - modest: dampens reveal; slight respectability
 * - neutral: from coverage / sheer / cling only
 */
export type PresentationBias =
  | 'neutral'
  | 'dancer'
  | 'military'
  | 'modest'
  | 'fine'
  | 'extravagant';

/**
 * Authored presentation knobs on a garment template.
 * Cling is standalone (can cling dry); wetness may raise cling and sheer separately.
 */
export interface GarmentPresentation {
  bias?: PresentationBias;
  /** Dry opacity 0 = sheer, 1 = opaque. */
  opacity01?: number;
  /** Extra sheerness as envWet01 → 1. */
  wetSheerGain01?: number;
  /** Dry cling 0–1 (form-reveal through cloth). */
  cling01?: number;
  /** Extra cling as envWet01 → 1. */
  wetClingGain01?: number;
}

/**
 * Cloth sperm identity (Phase C). Soil intensity stays anonymous;
 * traces keep whose-load + volume for splash conception / harvest fantasy.
 */
export interface ClothSpermTrace {
  fromId: string;
  volume01: number;
  /** Hours of splash-viable motility left on cloth / skin. */
  motilityHoursLeft: number;
}

export interface LewdBonus {
  bonus: {
    /** Flat allure override added after derived presentation. */
    allure: number;
    /** Flat charisma override added after derived presentation. */
    charisma: number;
    libido: number;
    dominance: number;
  };
  /**
   * Legacy flat soil bag — treated as the `crotch` region.
   * Prefer soiledByRegion for multi-zone tracking.
   */
  soiled?: Partial<FluidSoilBag>;
  /**
   * Per-region soil (crotch / seat / innerThigh / hem).
   * Outer-area male/female ejaculate can deposit directly into seat/innerThigh/hem.
   */
  soiledByRegion?: FluidSoilByRegion;
  /**
   * Phase C: identity-bearing sperm traces by region (fromId + volume).
   * Anonymous soil bags stay intensity-only; splash conception reads these.
   */
  spermTracesByRegion?: Partial<Record<ClothSoilRegion, ClothSpermTrace[]>>;
  /**
   * Environment wetness 0–1 (rain + whole-body sweat damp).
   * Separate from genital fluid soil. Worn wetness feeds evaporative chill;
   * unequipped pieces keep their wetness for fire-dry / laundry beats.
   */
  envWet01?: number;
}

export interface ItemFlags {
  starter?: string | string[];
  prf?: string[];
  effective?: Record<string, boolean>;
  indestructible?: boolean;
  unequipped?: boolean;
  twoHandOptional?: boolean;
  healing?: boolean;
  erotic?: boolean;
  visible?: boolean;
  sex?: 'male' | 'female' | 'any';
  /**
   * Long hem with deep side slits (e.g. Sacaean riding skirt) — does not
   * restrict kick/knee height the way a closed robe/dress does.
   */
  slitHem?: boolean;
}

export const EMPTY_COMBAT_BONUS: CombatBonus = {
  chance: { parry: 0, dodge: 0, block: 0, hit: 0, critical: 0 },
  value: { block: 0, damage: 0, critical: 0, effectiveMultiplier: 1 },
};

export const EMPTY_LEWD_BONUS: LewdBonus = {
  bonus: { allure: 0, charisma: 0, libido: 0, dominance: 0 },
};

/**
 * Static blueprint — authored in the catalog, not saved per playthrough.
 */
export interface ItemTemplate {
  templateId: string;
  name: string;
  itemType: ItemType;
  slot: ItemSlot;
  description: string;
  material: MaterialId;

  /** Weapons / some shields */
  weaponType?: WeaponTypeId;
  /**
   * Specific spell for tome / staff-magic items (Flux, Fire, …).
   * School rank stays on weaponType (anima/light/dark/staffMagic).
   */
  spellId?: import('../data/combat/spellCatalog').SpellId;
  /** Shields — maps to SHIELD_TYPES (buckler / heater / …). */
  shieldType?: string;

  /**
   * Armor construction class for glancing blows (plate / chainmail / leather / cloth).
   * Omit on decorative soft pieces so they never decide glance class.
   */
  armorClass?: ArmorClass;

  /**
   * Armor torso reach. Ignored if `coverage` is set explicitly.
   * Caelin breastplate = large (covers stomach).
   */
  sizePreset?: ArmorSizePreset;

  /**
   * Shirt-slot garment hang length (tunic / short dress / long robe / full).
   * Used when `coverage` is omitted. See GARMENT_LENGTH_COVERAGE.
   */
  garmentLength?: GarmentLengthPreset;

  /**
   * Shirt-slot sleeve cut (none / short / long). Orthogonal to garmentLength.
   * Merged with hem coverage in resolve. See GARMENT_SLEEVE_COVERAGE.
   * Omit or `none` = sleeveless.
   */
  sleeveStyle?: GarmentSleevePreset;

  /**
   * Foot-slot rise height (slipper → riding).
   * Used when `coverage` is omitted. See FOOTWEAR_LENGTH_COVERAGE.
   */
  footwearLength?: FootwearLengthPreset;

  /**
   * Head-slot style (full helmet → hair ornament).
   * See HEADWEAR_COVERAGE. Hair ornaments have negligible combat coverage.
   */
  headwearStyle?: HeadwearStyle;

  /**
   * Underwear-slot style (sex-split panties / slip skirts / briefs).
   * See FEMALE_UNDERWEAR_COVERAGE / MALE_UNDERWEAR_COVERAGE.
   */
  underwearStyle?: UnderwearStyle;

  /**
   * Undershirt-slot style (sex-split slips / bras / male undershirt).
   * See FEMALE_UNDERSHIRT_COVERAGE / MALE_UNDERSHIRT_COVERAGE.
   */
  undershirtStyle?: UndershirtStyle;

  /** Explicit hit-location coverage (0–1). Overrides length/size presets when set. */
  coverage?: CoverageMap;

  /**
   * Rain-wrap cloak size (small / medium / large).
   * Selects `CLOAK_RAIN_COVERAGE` slot shelter — not combat body-part coverage.
   * Only meaningful on `back` cloaks.
   */
  cloakSize?: import('../data/world/cloakRainCoverage').CloakSize;

  /**
   * Soft / lewd presentation (allure & charisma). Optional — defaults derive from
   * material, garmentLength, and undershirt/underwear style when omitted.
   * `lewdBonus.bonus.allure|charisma` remain a flat authored override on top.
   */
  presentation?: GarmentPresentation;

  combatBonus?: CombatBonus;
  lewdBonus?: LewdBonus;
  flags?: ItemFlags;

  /** Fresh instance max durability (fraction scale, typically 1). */
  maxDurability: number;

  /** Arrow / projectile mass (abstract units; higher = more punch, worse long falloff). */
  projectileMass?: number;
  /** Tip energy coupling (style × head material). */
  tipFactor?: number;
  /** Arrow shaft grade (light / mid / heavy). */
  shaftGrade?: ArrowShaftGrade;
  /** Arrowhead style (practice / hunting / war / bodkin). */
  arrowHeadStyle?: ArrowHeadStyle;
}

/**
 * Runtime / saveable instance of a template.
 */
export interface Item {
  id: string;
  templateId: string;
  /** Denormalized for UI; always match template unless renamed later */
  name: string;
  itemType: ItemType;
  slot: ItemSlot;
  description: string;
  /** For arrows: arrowhead material. */
  material: MaterialId;
  weaponType?: WeaponTypeId;
  /** Specific spell for tome / staff-magic items. */
  spellId?: import('../data/combat/spellCatalog').SpellId;
  /** Shields — see SHIELD_TYPES. */
  shieldType?: string;
  /** Arrow / projectile mass (from template / shaft). */
  projectileMass?: number;
  /** Tip energy coupling (from template / style × material). */
  tipFactor?: number;
  /** Arrow shaft grade. */
  shaftGrade?: ArrowShaftGrade;
  /** Arrowhead style. */
  arrowHeadStyle?: ArrowHeadStyle;

  combatStats: CombatBonus;
  lewdStats: LewdBonus;
  flags: ItemFlags;

  /**
   * Summary durability (compat / bars). For armor with panels, this is
   * coverage-weighted from `panelDurability` — not an independent wear track.
   */
  durability: number;
  maxDurability: number;
  /**
   * Sparse per-area integrity for armor. Keys ⊆ resolved coverage parts.
   * Omitted on weapons, shields, and non-armor. Combat apply + mitigation
   * by panel come later; schema/init only for now.
   */
  panelDurability?: PanelDurabilityMap;
  /**
   * Soft clothing fit / partial undress. Affects lewd clothing barriers
   * (displace crotch, hike hem). Combat coverage unchanged until opted in.
   */
  garmentState?: GarmentFitState;
  ownerId?: string;
  equippedSlot?: ItemSlot | null;
}

/**
 * Persistent dress displacement on an armor instance.
 * displace[part] 0 = seated/normal, 1 = clear of that coverage panel.
 */
export interface GarmentFitState {
  displace?: Partial<Record<BodyPartId, number>>;
  macros?: {
    hemRaised?: boolean;
    /** Pants / panties pulled down the hips — cloth still worn. */
    pulledDown?: boolean;
    crotchAside?: boolean;
    cupsDown?: boolean;
    unfastened?: boolean;
  };
}

export interface EquipmentSlot {
  slot: ItemSlot;
  itemId: string | null;
}

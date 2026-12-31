/**
 * Detailed character model (design / combat / details UI).
 * Lightweight roster + saves still use `types/game.ts` until migration.
 */

import type { Position } from './game';
import {
  createEmptyEquipmentLoadout,
  type ArrowHeadStyle,
  type ArrowShaftGrade,
  type ClothSpermTrace,
  type EquipmentLoadout,
  type EquipmentLoadoutPatch,
  type FluidSoilBag,
  type MaterialId,
} from './items';
import {
  DEFAULT_SPELL_SKILL_RANK,
  SPELL_IDS,
  type SpellId,
} from '../data/combat/spellCatalog';
import type { FluidSample, UnitSubstanceTrace } from './fluids';

export type { Position };
export type { EquipmentLoadout, EquipmentLoadoutPatch, EquipmentSlotId, ItemSlot } from './items';
export { EQUIPMENT_SLOTS, createEmptyEquipmentLoadout, formatEquipmentSlotLabel } from './items';
export type { SpellId } from '../data/combat/spellCatalog';
export { SPELL_IDS, DEFAULT_SPELL_SKILL_RANK } from '../data/combat/spellCatalog';

/** Arrow shaft currently occupying a wound (one per body part). */
export interface LodgedArrow {
  headStyle: ArrowHeadStyle;
  shaftGrade: ArrowShaftGrade;
  material: MaterialId;
  templateId: string;
  name: string;
}

export type Sex = 'M' | 'F';

// ---------------------------------------------------------------------------
// Body parts — single source of truth for hit locations & itemized health
// ---------------------------------------------------------------------------

/**
 * Canonical combat hit locations. Armor coverage and injury UI must use these ids.
 * Iterate with BODY_PARTS; type keys with BodyPartId.
 */
export const BODY_PARTS = [
  'anus',
  'face',
  'head',
  'neck',
  'groin',
  'earLeft',
  'eyeLeft',
  'hipLeft',
  'earRight',
  'eyeRight',
  'footLeft',
  'handLeft',
  'hipRight',
  'kneeLeft',
  'chestLeft',
  'footRight',
  'handRight',
  'kneeRight',
  'chestRight',
  'buttockLeft',
  'obliqueLeft',
  'buttockRight',
  'lowerArmLeft',
  'lowerLegLeft',
  'obliqueRight',
  'shoulderLeft',
  'stomachLower',
  'stomachUpper',
  'upperArmLeft',
  'lowerArmRight',
  'lowerLegRight',
  'shoulderRight',
  'upperArmRight',
  'thighInnerLeft',
  'thighOuterLeft',
  'thighInnerRight',
  'thighOuterRight',
] as const;

export type BodyPartId = (typeof BODY_PARTS)[number];

// ---------------------------------------------------------------------------
// Weapon types — comprehensive skill list per character
// ---------------------------------------------------------------------------

/**
 * Every character tracks rank in each of these weapon types.
 * Ranks are unbounded numbers that grow through combat use (no soft/hard cap in the type).
 */
export const WEAPON_TYPES = [
  '1hAxe',
  '2hAxe',
  'flail',
  'lance',
  'staff',
  '1hMace',
  '2hMace',
  'dagger',
  'shield',
  '1hSword',
  '2hSword',
  'javelin',
  'longbow',
  'shortbow',
  'ilianLance',
  'recurveBow',
  'unequipped',
  'throwingAxe',
  'throwingKnife',
  /** Anima school rank (tomes: fire / thunder / wind). */
  'anima',
  /** Light school rank (faith tomes). */
  'light',
  /** Dark school rank (Shaman / Druid tomes). */
  'dark',
  /**
   * Staff magic school rank (healing / support casting).
   * Distinct from physical blunt `staff`.
   */
  'staffMagic',
] as const;

export type WeaponTypeId = (typeof WEAPON_TYPES)[number];

/** Default starting rank for most weapon types (untrained baseline). */
export const DEFAULT_WEAPON_SKILL_RANK = 1;

/** Default rank for unarmed / unequipped (slightly practiced). */
export const DEFAULT_UNEQUIPPED_SKILL_RANK = 10;

// ---------------------------------------------------------------------------
// Stances — cover (defense) + strike (offense), straightforward labels
// ---------------------------------------------------------------------------

/**
 * Defensive postures. Each reshapes which body regions are presented as
 * targets (see data/combat/stances.ts). Thematic names come later.
 */
export const COVER_STANCES = ['coverHigh', 'coverMid', 'coverLow'] as const;
export type CoverStanceId = (typeof COVER_STANCES)[number];

/**
 * Offensive lines. Match / mismatch vs the defender's cover is a 3-way
 * relation (same / adjacent / opposite), not a unique rule per pair.
 */
export const STRIKE_STANCES = ['strikeHigh', 'strikeMid', 'strikeLow'] as const;
export type StrikeStanceId = (typeof STRIKE_STANCES)[number];

export const STANCE_IDS = [...COVER_STANCES, ...STRIKE_STANCES] as const;
export type StanceId = (typeof STANCE_IDS)[number];

/** Untrained baseline — same idea as weapon rank 1. */
export const DEFAULT_STANCE_SKILL_RANK = 1;

export const DEFAULT_COVER_STANCE: CoverStanceId = 'coverMid';
export const DEFAULT_STRIKE_STANCE: StrikeStanceId = 'strikeMid';

/** Per-stance ranks — unbounded, grow with use like weapon skill. */
export type StanceSkill = Record<StanceId, number>;
export type StanceSkillPatch = Partial<StanceSkill>;

/** Live combat pair: how you stand vs how you strike. Chosen separately. */
export interface CombatStance {
  cover: CoverStanceId;
  strike: StrikeStanceId;
}

// ---------------------------------------------------------------------------
// Combat
// ---------------------------------------------------------------------------

export interface BaseCombatStats {
  luck: number;
  magic: number;
  skill: number;
  speed: number;
  health: number;
  reflex: number;
  agility: number;
  defense: number;
  movement: number;
  strength: number;
  resistance: number;
  staminaCap: number;
  constitution: number;
  /**
   * Book learning / tactical analysis / academic & magical theory aptitude.
   * Distinct from `magic` (raw anima/light/dark power). Typical band ~2–18.
   */
  intelligence: number;
  /**
   * Judgment / prudence / spiritual & emotional insight / reading people.
   * Distinct from `intelligence` (scholarship). Typical band ~2–18.
   */
  wisdom: number;
  /**
   * Hip/hamstring mobility for high kicks and contorted grapples.
   * Typical band ~1–20; females generally higher. Gates kick reach vs height.
   */
  flexibility: number;
  healthCurrent: number;
  staminaCurrent: number;
  /**
   * Systemic blood lost in **liters** (same units as synthesized blood volume).
   * Not the same as part.health — wounds vs hemorrhage stay separate.
   * Remaining fraction = (bloodVolume − bloodLoss) / bloodVolume.
   */
  bloodLoss: number;
}

/**
 * Full weapon-skill map — every WeaponTypeId must be present.
 * Values are ranks ≥ 0 that scale up indefinitely with use.
 */
export type WeaponSkill = Record<WeaponTypeId, number>;

/** Sparse overrides when building or training skills. */
export type WeaponSkillPatch = Partial<Record<WeaponTypeId, number>>;

/**
 * Full spell-skill map — every SpellId must be present.
 * Values are ranks ≥ 0 that grow through cast practice (unbounded).
 * School ranks (anima/light/dark/staffMagic) live on weaponSkill.
 */
export type SpellSkill = Record<SpellId, number>;

/** Sparse overrides when building or training spell skills. */
export type SpellSkillPatch = Partial<Record<SpellId, number>>;

/**
 * Per-body-part injury state.
 * `health` / bleed fields use 0–1 fractions (1 = full / max severity scale).
 */
export interface BodyPartHealth {
  /** Remaining integrity: 0 = ruined, 1 = uninjured */
  health: number;
  /** External bleed severity relative to this part's max bleed rate */
  bleed: number;
  /** Internal bleed severity relative to this area's max bleed rate */
  internalBleed: number;
  /**
   * Contusion severity 0–1 — deposited by internal trauma, persists after
   * internalBleed clots (day-scale fade; vulnerary accelerates).
   * Lowers lewd preferredIntensity on mapped parts.
   */
  bruise: number;
  /**
   * Lodged arrow shaft (if any). Plugs external bleed; movement aggravates
   * internal bleed; extract spikes bleed by head style × material.
   */
  lodgedArrow: LodgedArrow | null;
  sprain: boolean;
  fracture: boolean;
  broken: boolean;
  /**
   * Significant head injury (synced when head.health ≤ concussion threshold).
   * Meaningful on `head`; ignored on other parts.
   */
  concussed: boolean;
  dressed: boolean;
  vulnerary: boolean;
  /**
   * Hand pressure on the wound — emergency bleed control.
   * Weaker than bandage alone; stacks with bandage while held.
   */
  directPressure: boolean;
}

/** Every tracked body area must be present. */
export type ItemizedHealth = Record<BodyPartId, BodyPartHealth>;

/** Sparse updates when applying damage / treatment. */
export type ItemizedHealthPatch = Partial<Record<BodyPartId, Partial<BodyPartHealth>>>;

/**
 * Vital organs — not BodyPartIds. Integrity 1 = intact, 0 = fully compromised.
 * Pierced by thrust when hard chest armor does not deter.
 */
export interface VitalOrgans {
  heart: number;
  lungLeft: number;
  lungRight: number;
}

export type VitalOrganId = keyof VitalOrgans;

/** Which hand is dominant for weapon limb mapping + offhand skill tax. */
export type DominantHand = 'left' | 'right';

export interface CombatStats {
  base: BaseCombatStats;
  weaponSkill: WeaponSkill;
  /** Per-spell practice ranks (Flux, Fire, …). School ranks stay on weaponSkill. */
  spellSkill: SpellSkill;
  /**
   * Spells the unit may cast (tome acquisition / lab unlock).
   * Missing / false → locked (shown but not castable).
   */
  spellUnlocked?: Partial<Record<SpellId, boolean>>;
  /**
   * Per-spell decipher / study progress 0–1.
   * 0–0.5 reveals timing (spinning arrows); 0.5–1 reveals true directions.
   * Undeciphered dirs: per-cast random required dir; glyph spins to land on it at eclipse.
   */
  spellDecipher01?: Partial<Record<SpellId, number>>;
  stanceSkill: StanceSkill;
  /** Out-of-battle default cover. */
  preferredCover: CoverStanceId;
  /** Out-of-battle default strike. */
  preferredStrike: StrikeStanceId;
  /** Live cover + strike (Battleground mutates this per fighter). */
  currentStance: CombatStance;
  itemizedHealth: ItemizedHealth;
  /** Heart / lungs integrity. */
  organs: VitalOrgans;
  /**
   * Downed / unable to act (e.g. heart pierce). Not death — leaves room for
   * magical healing / recovery later.
   */
  incapacitated: boolean;
  /**
   * Dominant weapon hand. Mainhand attacks use this arm chain; offhand slot
   * uses the other (with offhand skill tax until trained).
   */
  dominantHand: DominantHand;
  /**
   * 0–1 progress toward mitigating the offhand skill tax.
   * 0 → full tax (×0.5); 1 → no tax. Raised by future offhand training.
   */
  offhandTraining: number;
  /**
   * School of fencing / counter-aim habits (see fightingStyles.ts).
   * Drives NPC counter target pick + per-aim miss boons/banes.
   */
  fightingStyleId?: import('../data/combat/fightingStyles').FightingStyleId;
  /**
   * On a mount — broken-leg movement caps do not apply (cavalry / lab stub).
   * Mount acquisition system fills this later; Battleground can toggle for tests.
   */
  mounted?: boolean;
}

// ---------------------------------------------------------------------------
// Social (unchanged structure; factories use sensible defaults)
// ---------------------------------------------------------------------------

/**
 * Static disposition sheet. 0–10, 5 = ordinary.
 * Who they are before a scene — not lived pressures or emotion weather.
 * Systems may read these later; do not duplicate them as per-arena knobs.
 */
export interface CharacterDisposition {
  /** Faces danger. Dampens fear, freeze, and yield. */
  bravery: number;
  /** Body and face under a spike. Tears, embarrassment, fear-incontinence. */
  composure: number;
  /** Care for other people. Mercy and comfort; low reads cold or cruel. */
  warmth: number;
  /** Delay before an impulse. Drink, lust chase, anger snap, holding back. */
  restraint: number;
  /** Plain speech. Low = scheming, reserved, or hard to read. */
  candor: number;
  /**
   * Self-regard seed. Humiliation resistance and the pride-pressure anchor.
   * Lived pride still drifts.
   */
  pride: number;
}

export const NEUTRAL_DISPOSITION: CharacterDisposition = {
  bravery: 5,
  composure: 5,
  warmth: 5,
  restraint: 5,
  candor: 5,
  pride: 5,
};

/**
 * Rare class aversion, 0–1. Omit or 0 means none.
 * Not orientation and not a disposition axis.
 */
export interface SocialAversions {
  /** Shrinks affiliative approach toward men. attractedToBoys stays orientation. */
  men?: number;
}

/** Mood-shift rates from character data (includes legacy CSV wording). */
export type GrowthRate =
  | 'very slow'
  | 'slow'
  | 'pretty slow'
  | 'moderately slow'
  | 'normal'
  | 'moderate'
  | 'moderately fast'
  | 'fast'
  | 'rapid'
  | 'very fast'
  | (string & {});

export interface SocialStatic {
  personality: string;
  temperament: string;
  /**
   * Legacy happiness baselines/rates — happiness is increasingly treated as
   * synthesized wellbeing; prefer durable pressure profiles.
   */
  baselineHappiness: number;
  baselineStress: number;
  happinessGrowth: GrowthRate;
  happinessDecay: GrowthRate;
  stressGrowth: GrowthRate;
  stressDecay: GrowthRate;
  note: string | null;
  /**
   * Enduring disposition (0–10, 5 = ordinary).
   * Bravery, composure, warmth, restraint, candor, pride.
   */
  disposition: CharacterDisposition;
  /**
   * Rare class aversion (0–1). Omit or 0 means none.
   * Readers diminish affiliative approach and add closeness-scaled threat.
   * Not a bond-gate term and not standing fear of the whole class.
   */
  socialAversions?: SocialAversions;
  /**
   * Enduring food taste. Omit and the cast table is used.
   * Tags, not a per-scene favorite dish.
   */
  foodTaste?: import('../data/social/foodTaste').FoodTaste;
  alcoholTolerance: Record<string, number>;
  /**
   * Per-character modifiers on temperament pressure baselines/rates.
   * Pain load is derived from itemized health and is not modified here.
   */
  pressureMods?: import('../data/social/durablePressures').CharacterPressureModifiers;
}

export interface SocialDynamic {
  mood: string;
  /** Legacy / display wellbeing — prefer synthesizing from durable pressures. */
  happiness: number;
  stress: number;
  /**
   * How fed they are, 0–1. Omitted reads as a camp morning (~0.72).
   * Pass Time lowers it. A hungry character eats from the party larder.
   */
  satiety01?: number;
  /** Set when an empty larder leaves them hungry, so the pinch lands once. */
  hungryNoted?: boolean;
  /**
   * Bowel load, 0–1. Omitted reads as a modest morning load (~0.35).
   * Food solids raise it. A slow basal rise covers the hours between meals.
   */
  bowelFill01?: number;
  /** Hours since they last emptied. Omitted reads as 8, so an old save is not "she just went." */
  hoursSinceBowel?: number;
  /** Set once when a hold crosses the note line, so the stress lands one time. */
  bowelNoted?: boolean;
  /** Social/fatigue energy (0–100). Distinct from combat stamina, though combat can write into it. */
  energy: number;
  belonging: number;
  agency: number;
  pride: number;
  shame: number;
  /**
   * Dynamic idle targets for personalized pressures (incl. lust).
   * Anchors come from temperament × pressureMods and do not change;
   * these wander within ±baselineWanderMax of the anchor as lived experience accumulates.
   */
  pressureBaselines?: Partial<
    Record<import('../data/social/durablePressures').PersonalizedPressureId, number>
  >;
  /**
   * Unit-local emotion weather (joy, fear, embarrassment, …) — 0–100.
   * Writes may use expression bias; fade crystallizes into durable pressures.
   * Absorbed former fleeting moodSwings. See emotionState / EMOTION_CRYSTALLIZE.
   */
  emotions?: Partial<
    Record<import('../data/social/emotionCatalog').UnitEmotionId, number>
  >;
  /**
   * Frame for Embarrassment’s thin direct crystallize on next fade(s).
   * Set by beats (e.g. public exposure); cleared when embarrassment snaps off.
   */
  embarrassmentCrystalContext?: import('../data/social/emotionPressureCrystallization').EmbarrassmentCrystalContext;
  /** Blood alcohol percent (0.08 = 0.08%). Rises as gut ethanol absorbs. */
  BAC: number;
  peakBAC: number;
  /**
   * Ethanol (grams) swallowed but not yet in the blood — stomach/gut pool.
   * Consuming drinks adds here; time ticks move it into BAC.
   */
  unabsorbedEthanolG: number;
  hoursSinceLastDrink: number | null;
  intoxicationStage: string;
  alcoholFatigue: number;
  hangoverSeverity: number;
}

export interface SocialStats {
  static: SocialStatic;
  dynamic: SocialDynamic;
}

// ---------------------------------------------------------------------------
// Lewd (still open-keyed for regions; can align to BodyPartId later)
// ---------------------------------------------------------------------------

export interface LewdExperience {
  first: string;
  partners: Record<string, number>;
  encounters: number;
}

/**
 * Authored physical looks (0–10 scales unless noted).
 * Body trait magnitudes are not globally “better”; observers match them to prefs.
 * Face / hair appearance are absolute beauty; hair length is preference-matched.
 *
 * Conversion legend (authoring aid — not bra cups / clothing sizes):
 * - faceBeauty: 0–2 plain · 3–4 ordinary · 5 pleasant · 6–7 attractive ·
 *   8 striking · 9–10 legendary
 * - hairLength: 0 cropped · 1–2 short (nape/ear) · 3–4 chin/jaw · 5 shoulder ·
 *   6–7 mid-back · 8–9 waist · 10 past waist
 * - hairAppearance: 0–2 dull/unkempt · 3–4 plain · 5 tidy · 6–7 lustrous ·
 *   8–9 striking · 10 exquisite
 * - breastSize: 0 flat · 1–2 slight · 3 modest · 4 soft handful · 5 hand-filling ·
 *   6 full · 7 ample · 8 heavy · 9–10 extreme
 * - hipWidth: 0–1 narrow · 2–3 slim · 4 gentle curve · 5 balanced · 6 full ·
 *   7 wide · 8–9 very wide · 10 extreme
 * - buttockFullness: 0–1 flat · 2–3 slight · 4 modest · 5 rounded · 6 full ·
 *   7 plump · 8–9 very full · 10 extreme
 * - shoulderChestWidth: 0–2 narrow · 3–4 slender · 5 average · 6 solid ·
 *   7 broad · 8 very broad · 9–10 massive
 * - fitness: 0–1 sedentary soft · 2–3 soft/untoned · 4 gently soft · 5 average ·
 *   6 toned · 7 athletic · 8 labor-hard · 9–10 peak
 * - penisSize (shaft band when visible/inserting; tip is a play phase):
 *   ~5–6.4 average (plug L) · 6.5–7.7 soft imposing · 7.75+ imposing
 * - clothing `allure` (LewdStatic): 0–2 drab/armor · 3–4 plain · 5 ordinary ·
 *   6 flattering · 7 alluring · 8–9 striking · 10 dazzling
 */
export interface PhysicalAppearance {
  /** Facial beauty 0–10 (legendary ~9–10). */
  faceBeauty: number;
  /** Hair length 0–10 (0 cropped … 5 shoulder … 10 past waist). */
  hairLength: number;
  /** Hair grooming / luster / style appeal 0–10. */
  hairAppearance: number;
  /** Bust fullness 0–10 (used when target is F). See scale legend above. */
  breastSize: number;
  /** Hip width 0–10 (used when target is F). */
  hipWidth: number;
  /** Buttocks fullness 0–10 (used when target is F). */
  buttockFullness: number;
  /** Shoulder / chest breadth 0–10 (used when target is M). */
  shoulderChestWidth: number;
  /** Physical fitness / tone 0–10. */
  fitness: number;
  /**
   * Optional shaft girth authoring (0–10). Unused in clothed attraction.
   * On insert, maps to average / soft-imposing / imposing size classes
   * (see orificePlay.penisSizeBands). Tip play stays tip-scale for all.
   */
  penisSize?: number;
}

/** How readily an orifice accepts a given insertable band (background). */
export type OrificeCapacityBand = 'petite' | 'average' | 'accommodating';

export interface OrificeCapacity {
  vaginal: OrificeCapacityBand;
  anal: OrificeCapacityBand;
}

/**
 * Ideal body/hair values toward one sex (0–10 unless noted).
 * Matched against a target's PhysicalAppearance — not global beauty rankings.
 */
export interface GenderedBodyPrefs {
  preferredHairLength: number;
  preferredBreastSize: number;
  preferredHipWidth: number;
  preferredButtockFullness: number;
  preferredShoulderChestWidth: number;
  preferredFitness: number;
  /**
   * Absolute preferred target height (inches). When set, height matching uses
   * this instead of the generic ±idealHeightDeltaIn band.
   */
  preferredHeightIn?: number;
  /**
   * Preference curve sharpness (default ~2.2). Lower = broader taste;
   * higher = pickier about body match.
   */
  preferenceSharpness?: number;
}

/**
 * Split F/M preference targets so a woman can want different things in women
 * vs men (and vice versa). Male observers mainly use `towardFemale` (M→M gated).
 */
export interface AttractionPrefs {
  towardFemale: GenderedBodyPrefs;
  towardMale: GenderedBodyPrefs;
}

export interface LewdStatic {
  /**
   * Clothing / presentation allure (0–10). Item bonuses stack here later
   * (dancer attire vs plate). Physical Desire math uses `appearance` +
   * observer `attractionPrefs` instead of this field alone.
   */
  allure: number;
  /**
   * Face / hair / gendered body traits. Height lives on Unit (inches).
   */
  appearance: PhysicalAppearance;
  /**
   * Preferred body/hair/height when evaluating others sexually, split by
   * target sex (`towardFemale` / `towardMale`). F observers weight face+hair
   * higher and body prefs lower than M observers.
   */
  attractionPrefs: AttractionPrefs;
  /**
   * Per-orifice capacity bands (petite / average / accommodating).
   * Shifts how much dilation is needed for the same insertable — background,
   * not a player-facing comparison stat.
   */
  orificeCapacity: OrificeCapacity;
  libido: number;
  charisma: number;
  experience: {
    /** Receiver accommodation (orifice practice). */
    anal: LewdExperience;
    vaginal: LewdExperience;
    oralPitchMale: LewdExperience;
    oralPitchFemale: LewdExperience;
    oralReceiveMale: LewdExperience;
    oralReceiveFemale: LewdExperience;
    /**
     * Giver thrusting skill (orifice-agnostic) → pleasure mult.
     * Separate from anal/vaginal receive accommodation.
     */
    penisPitch: LewdExperience;
    /**
     * Giver digital skill → pleasure mult.
     * Includes penetrative fingering and external clit/labia/mons tease
     * (no separate manualPitch — exclusive clit play still trains this ledger).
     */
    fingerPitch: LewdExperience;
  };
  submissive: boolean;
  /**
   * How much nociception they can take before physical discomfort spikes (0–10).
   * 5 = average; higher = sting lands softer on the body meter.
   */
  painTolerance: number;
  /**
   * How readily good-bond pain reads as wanted rather than scary (0–10).
   * High appetite + warm bond → little/no psych discomfort from spank/bite.
   */
  painAppetite: number;
  /**
   * %BAC where lewd inhibition credit begins (recipient intimacy budget).
   * Lower = Buzzed already softens gates; higher = needs Drunk+.
   * Typical authored band ~0.02–0.10; default 0.05 (Tipsy).
   */
  alcoholInhibitionOnsetBac: number;
  /**
   * How hard inhibitions fall past onset (0–10). 5 = average;
   * high = liquid courage; low = drunk but still guarded.
   */
  alcoholInhibitionGain: number;
  /**
   * How much the recipient's disinclination brakes this character as giver (0–10).
   * High = holds earlier when partner isn't ready; low = bolder overshoot.
   * Liquid courage (later) will temporarily lower effective regard.
   */
  partnerRegard: number;
  /**
   * Ilian Whitewing culture — sapphic bonding is normative (mentor/mentee etc.).
   * Counts as native attraction toward women for Desire gating.
   */
  whitewing: boolean;
  /**
   * Non-Ilian (or loosely any) woman inducted into sapphic practice by a Whitewing,
   * or colloquially any woman engaging in sapphic behavior. Counts as attraction
   * toward women once set.
   */
  whitefeather: boolean;
  attractedToBoys: boolean;
  attractedToGirls: boolean;
  /**
   * How normal “sapphic on the side” feels (0–1), from knowing Whitewings /
   * Whitefeathers / similar. For female feelers, softens exclusive-interest
   * guilt when the intimate partner or the owed commitment is a woman.
   */
  sapphicSideNorm01: number;
  /**
   * Belief that only covenantal M↔F vaginal intercourse “counts” as prohibited
   * sex (corrupt Elimine sect). For female feelers, softens guilt for other
   * acts; vaginal-M refusal later.
   */
  elimiteSexDoctrine01: number;
  /** Cycle length in **days** (typically 24–32). */
  ovulationCycleLength: number;
  /**
   * Per-character amplitude on cycle hormone *excursions* above nadir (=1).
   * Authored for noticeable individuality (~0.82–1.22); not every castmate
   * needs the edges. Applied in hormonesForUnit as `1 + (raw − 1) × mult`
   * so peaks personalize without lifting menstrual floor.
   */
  hormoneSwing?: {
    estrogen?: number;
    testosterone?: number;
    progesterone?: number;
  };
  /**
   * How strongly arousal/lust climb preferred intensity (default 1).
   * >1 = heat hungrier for intensity; <1 = stays near baseline longer.
   */
  intensityArousalGain?: number;
  /**
   * Per-character climax tip / fluid modifiers (optional).
   * Currently unused — hybrid B+C+A gates in orgasmIntensity drive wet/squirt.
   * Slot kept for a possible Amberyl (or other) special re-implement later.
   */
  climaxTipMods?: {
    /** @deprecated Volume hose — unused. */
    volumeMult?: number;
    /** Target-part id substrings that activate these mods (e.g. 'rectumDeep', 'anus'). */
    tipTargetIncludes?: string[];
    /** Short Lab tag when mod fires. */
    label?: string;
    /** @deprecated Random squirt chance — unused; hybrid gates replace this. */
    squirtChance01?: number;
    /** @deprecated Guaranteed squirt — unused; hybrid gates replace this. */
    guaranteeSquirt?: boolean;
  };
  /**
   * Personal overworld discharge traits (leukorrhea / menses / sleep pool).
   * Defaults 1 when omitted. Sweat damp deferred with whole-body sweat.
   */
  cycleFluidTraits?: {
    /** Mult on baseline leukorrhea volume (light ↔ heavy discharge). ~0.65–1.4 */
    leukorrheaMult?: number;
    /** Mult on menstrual fluid volume / hourly bleed curve. ~0.55–1.5 */
    menstrualFlowMult?: number;
    /** Mult on sleep/recumbent leukorrhea pooling. */
    sleepPoolMult?: number;
    /** Bias added to ambient wetness01 floor (ambient slick intensity). */
    ambientSlickBias?: number;
  };
  /**
   * Personal erotic fluid traits (arousal secretion / Skene / bladder refill).
   * Distinct from cycleFluidTraits (overworld leukorrhea). Defaults 1 when omitted.
   * Squirt *volume* comes from bladderFill01; this only speeds/slows refill.
   */
  eroticFluidTraits?: {
    /** Mult on arousal-gated vaginal secretion (+ lust trickle). ~0.7–1.4 */
    arousalSecretionMult?: number;
    /** Mult on female ejaculate (Skene) climax volume. ~0.7–1.35 */
    ejaculateVolumeMult?: number;
    /** Mult on bladder refill rate (squirt reservoir). ~0.75–1.35 */
    bladderFillMult?: number;
  };
  /**
   * Ideal-encounter sexual appetites by agency role (0–10, 5 = neutral).
   * asDominant = I lead this participation; asSubmissive = they lead it.
   * Combat-lewd aggressor/victim maps these at use time; omitted keys read as 5.
   */
  sexualAppetites?: SexualAppetites;
}

/** 0–10 desire; 5 = neutral. */
export type SexualAppetiteScore = number;

/**
 * Act participation keys for sexual appetites.
 * Give = I use my mouth/hands/etc.; Receive = partner’s mouth on me (oral/nipple).
 * Agency (dominant vs submissive) is which map the score lives on — not a separate key.
 */
export type SexualAppetiteId =
  | 'impact'
  | 'strip'
  | 'kiss'
  | 'breastPlay'
  | 'nippleOralGive'
  | 'nippleOralReceive'
  | 'buttockPlay'
  | 'monsPlay'
  | 'throatControl'
  | 'prepLick'
  | 'fellatioGive'
  | 'cunnilingusGive'
  | 'fellatioReceive'
  | 'cunnilingusReceive'
  | 'vaginal'
  | 'anal'
  | 'sheathe'
  | 'digitalVaginal'
  | 'digitalAnal'
  | 'mammary'
  | 'intercrural'
  | 'manual'
  | 'finishVaginal'
  | 'finishAnal'
  | 'finishOral'
  | 'finishBreasts'
  | 'finishFace'
  | 'finishBody';

export type SexualAppetiteRole = 'asDominant' | 'asSubmissive';

export interface SexualAppetites {
  asDominant: Partial<Record<SexualAppetiteId, SexualAppetiteScore>>;
  asSubmissive: Partial<Record<SexualAppetiteId, SexualAppetiteScore>>;
}

/** Where a sperm cohort enters / where conception is attributed. */
export type SpermEntrySite =
  | 'vaginaDeep'
  | 'vaginaShallow'
  | 'labia'
  | 'perineum'
  | 'anus';

export type OvumStation = 'tubeProximal' | 'tubeDistal' | 'uterine';

/** Live ovum in transit (S4). */
export interface OvumState {
  id: string;
  ageHours: number;
  station: OvumStation;
  viabilityHoursLeft: number;
}

/** Motile semen cohort ascending the tract (S4). */
export interface SpermCohort {
  id: string;
  fromId: string;
  entrySite: SpermEntrySite;
  volume: number;
  motilityHoursLeft: number;
  /** 0 = entry site, 1 = tube meeting zone. */
  ascent01: number;
}

/**
 * Durable anal plug stopper (overworld + Pass-Time).
 * Encounter orificePlay.heldInsertable mirrors this while inserted.
 */
export interface AnalPlugState {
  /** InsertableSizeClass id (toyS / toyM / toyL / …). */
  sizeClass: string;
  itemId?: string;
}

/**
 * After plug removal: residual anal fluid for recovery trickle + late wet emission.
 * Late emission is a wet semen reminder (not named a fart); due hour is randomized.
 */
export interface AnalPostPlugLeakState {
  /** Remaining anal fluid (same family as cohort volume / seepage amount01). */
  residualVolume01: number;
  /** Dilation at removal — trickle while open; fades with recovery. */
  dilation01AtRemoval: number;
  /** Hours since plug removed. */
  hoursSinceRemoval: number;
  /** When the late wet emission fires (~0.35–1.15h, fatigue-biased earlier). */
  lateEmissionDueHours: number;
  lateEmissionDone?: boolean;
  /** Stretch fatigue at removal — pulls late emission earlier. */
  stretchFatigue01?: number;
}

export type PregnancyStatus =
  | 'ongoing'
  | 'miscarried'
  | 'terminated'
  | 'birthed';

export type ImplantationKind = 'intrauterine' | 'ectopic';

export interface ConceptusState {
  id: string;
  stage: 'zygote' | 'embryo' | 'fetus';
  /** Stub for future child health (0–100). */
  health: number;
}

export interface PregnancyState {
  /** Cycle-hour stamp at conception (diagnostic). */
  conceivedAtCycleHour: number;
  gestationDay: number;
  fatherId?: string;
  conceptionSite: SpermEntrySite;
  fertStation: OvumStation;
  implantation: ImplantationKind;
  conceptus: ConceptusState;
  status: PregnancyStatus;
}

/** Common cold → lingering → pneumonia ladder (Pass Time body physiology). */
export type RespiratoryIllnessStage =
  | 'none'
  | 'cold'
  | 'lingering'
  | 'pneumonia';

/** Learned coax trust for overcoming authored aversions (first slice: anal). */
export type CoaxTrustDomain = 'anal';

export interface CoaxTrustLedger {
  /** 0–1 progress toward preferenceCoaxCap. */
  trust01: number;
  /** Successful positive coax episodes credited. */
  goodEpisodes: number;
  /** Skip this many further positive credits after a bad episode. */
  freezeCreditsRemaining?: number;
}

export interface LewdDynamic {
  /**
   * Encounter meters (Arousal / Edge / Discomfort) are ephemeral lab/combat-sex
   * state — not persisted here. Lust remains the standing lewd drive meter.
   */
  lust: number;
  timeSinceLast: Record<string, number>;
  /**
   * Long-term aversion coax (positive-episode ledger). Maps to effective
   * preference for psych debt only; soft-capped per part preferenceCoaxCap.
   */
  coaxTrustByDomain?: Partial<Record<CoaxTrustDomain, CoaxTrustLedger>>;
  /**
   * Hours since menses / cycle start (0 … ovulationCycleLength*24).
   * Not a day index — see `utils/lewd/ovulationCycle.ts`.
   */
  ovulationCycleCurrent: number;
  /**
   * Skin / nude crotch soil (legacy). Prefer skinFluidByRegion.
   * Cloth soil lives on item.lewdStats.soiled / soiledByRegion.
   */
  crotchSoil?: Partial<FluidSoilBag>;
  /**
   * Bare-skin surface film by region (does not soak into flesh).
   * - running: free trail when uncovered
   *   standing: crotch → thighInner → calf
   *   handsKnees: crotch → thighInner (no calf — knees on a surface)
   *   lying/seated: crotch → seat (buttocks trail)
   * - tacky: contact-wick under wet cloth, or smear left after undress
   * Feel map: skinFilmFeelByRegion.
   */
  skinFluidByRegion?: Partial<
    Record<'crotch' | 'thighInner' | 'calf' | 'seat', Partial<FluidSoilBag>>
  >;
  /**
   * Per-region feel for skin film: running (migrates) vs tacky (smear, stays put).
   * Default when bag present but feel omitted: running.
   */
  skinFilmFeelByRegion?: Partial<
    Record<'crotch' | 'thighInner' | 'calf' | 'seat', 'running' | 'tacky'>
  >;
  /**
   * Last known wet scores for growth-rate flavor (cloth `slot:region`, skin `skin:region`).
   * Updated when soil is applied / advanced; compared on the next change.
   */
  soilScoreSnap?: Partial<Record<string, number>>;
  /** Most recent growth-rate class per snap key (for Lab / narrative). */
  soilGrowthRate?: Partial<
    Record<
      string,
      | 'clearlyEstablished'
      | 'slowlyCreeping'
      | 'steadilyExpanding'
      | 'swiftlyBlossoming'
    >
  >;
  /**
   * Lasting anal-verge wetness pool (kind-aware).
   * Filled from lying/seated seat-trail dwell; survives runoff past the verge.
   * Passive writer into orificeSlick.anus.
   */
  analVergeWet?: Partial<FluidSoilBag>;
  /**
   * Multi-lubricant slick layers by orifice
   * (vagina | anus | mouth | cleavage | thighGap).
   * Feeds dilation×lube comfort + mammary/intercrural friction film.
   * Writers: secretion, verge dwell, act saliva/oil, panty wick, climax
   * retain, friction spend. Layers are kind+amount+quality only (no donor id).
   */
  orificeSlick?: Partial<
    Record<
      'vagina' | 'anus' | 'mouth' | 'cleavage' | 'thighGap',
      Array<{
        kind:
          | 'vaginalSecretion'
          | 'analBaseline'
          | 'saliva'
          | 'semen'
          | 'preEjaculate'
          | 'oilRefined'
          | 'oilImprovised'
          | 'plantExtract'
          | 'slugMucin';
        amount01: number;
        quality01: number;
      }>
    >
  >;
  /**
   * Urine bladder fullness 0–1. Also the ♀ squirt reservoir:
   * squirt volume is this fill × want, and a squirt drains it.
   * Pass Time refills from hydration × eroticFluidTraits.bladderFillMult.
   * Omitted on a woman reads as the tuning start fill.
   */
  bladderFill01?: number;
  /**
   * Body water 0–1. Falls over hours. Drinking fills the gut first.
   * Omitted reads as a normal camp morning (~0.72).
   */
  hydration01?: number;
  /** Swallowed water not yet in the body. Pass Time moves it into hydration. */
  gutWater01?: number;
  /** Gut illness 0–1 from unsafe water. Decays slowly. Rest cuts it. */
  gutSickness01?: number;
  /**
   * Set after a fear-void so the same fear peak does not empty the bladder again.
   * Clears once fear has fallen below the continence gate.
   */
  incontinenceLatch?: boolean;
  /**
   * Period cloth worn inside underwear (pad-like absorb layer).
   * Catalog items later — stub via equipStubPeriodCloth / Lab. Menstrual fluid
   * fills this first; excess bleedthrough soils underwear blood.
   */
  periodCloth?: {
    /** Absorb capacity in soil points (same family as wet scores / cloth intensity). */
    capacity01: number;
    /** Current absorbed load in soil points (wet+dry blood intensity on the cloth). */
    absorbed01: number;
    /** Soil bag on the cloth (blood primary; discharge optional later). */
    soiled?: Partial<FluidSoilBag>;
    /** Future catalog template id. */
    templateId?: string;
    /** Short display label for Lab / supply UI. */
    label?: string;
  };
  /** Live egg in tract, if any. */
  ovum?: OvumState | null;
  /** Active motile sperm cohorts. */
  spermCohorts?: SpermCohort[];
  /** Ongoing / resolved pregnancy stub. */
  pregnancy?: PregnancyState | null;
  /**
   * Core body temperature (°F). Defaults ~98.6 when omitted.
   * Drifted by weather exposure × CON / height / weight / sex on Pass Time.
   */
  coreTempF?: number;
  /** Peripheral skin °F — hands (cool / warm fastest). */
  skinHandsF?: number;
  /** Peripheral skin °F — nose / cheeks. */
  skinFaceF?: number;
  /**
   * Heat-stress intensity 0–1. Sweat writes garment envWet01 via
   * advanceGarmentWetness.
   */
  heatStress01?: number;
  /**
   * Shared body physiology (thermoregulation / respiratory) — not sexual.
   * Future extract candidate: unit.physiology alongside coreTempF / heatStress.
   * Wet×cold dose accumulator 0–1; onset when past coldIllness tuning threshold.
   */
  coldExposureDebt01?: number;
  /**
   * Respiratory illness stage from sustained wet-cold exposure.
   * Social/combat read via helpers; this field owns the truth.
   */
  respiratoryIllness?: RespiratoryIllnessStage;
  /** Hours spent in the current respiratoryIllness stage. */
  respiratoryIllnessHours?: number;
  /**
   * Short-lived erotic memories for masturbation fantasy (witnessed / participated).
   * Freshness decays with Pass-Time / Lab clock; capped by LEWD_TUNING.masturbation.
   */
  eroticMemory?: EroticMemoryEntry[];
  /**
   * Active consumable / medicine / elixir traces that stamp onto emitted fluids.
   * See `utils/lewd/fluidSample.ts` — cloth soil does not carry these.
   */
  substanceTraces?: UnitSubstanceTrace[];
  /**
   * Harvested / collected fluid vials (identity + frozen properties).
   * Ephemeral encounter deposits live on EncounterArousalState.fluidDeposits.
   */
  fluidSamples?: FluidSample[];
  /**
   * Durable anal plug stopper. While set, anal retained-semen leak rate → 0.
   * Removal (Lab / combat / Pass-Time) may surge residual via anal adjacency
   * unless posture is handsKnees chest-down open.
   */
  analPlug?: AnalPlugState | null;
  /**
   * Post-removal residual: recovery trickle while dilation fades, then one
   * late wet anal emission within ~1h (randomized). Cleared when drained.
   */
  analPostPlugLeak?: AnalPostPlugLeakState | null;
  /**
   * Phase C: bare perineum / seat skin sperm identity for splash conception.
   * Cloth traces live on item.lewdStats.spermTracesByRegion.
   */
  skinSpermTraces?: Partial<Record<'crotch' | 'seat', ClothSpermTrace[]>>;
  /**
   * Phase F: cumulative swallowed / mucosal-consumed semen volume (relative 01).
   * No absorb gameplay yet — data harvest for later swallow loop.
   * Identity retained in semenConsumedByFromId (cast + generic_untracked).
   */
  semenConsumedVolume01?: number;
  /**
   * Phase F: consumed volume by depositor id (normalizeSpermFromId).
   * Future V/A mucosal absorb can credit the same map while retiring cohorts.
   */
  semenConsumedByFromId?: Record<string, number>;
}

/** Kind of erotic memory available for solo fantasy. */
export type EroticMemoryKind = 'witnessed' | 'participated';

/**
 * Something a character can mentally replay while masturbating.
 * Relationship to partnerIds + actIntimacy scale fantasy psych.
 */
export interface EroticMemoryEntry {
  id: string;
  kind: EroticMemoryKind;
  /** Who they think of (directed fantasy targets). */
  partnerIds: string[];
  /** Catalog act id when known. */
  actionId?: string;
  /** Peak intimacy of the remembered beat (catalog act and/or target). */
  actIntimacy: number;
  /** Optional locus hints for Lab labels. */
  targetParts?: string[];
  /** World/lab hours when recorded. */
  recordedAtHours: number;
  /** Optional intensity snapshot 1–10. */
  intensity?: number;
}

export interface BodyPartLewd {
  preference: number;
  sensitivity: number;
  prefIntensity?: number;
  maxIntensity: number;
  /**
   * Soft ceiling for coax-trust effective preference (aversion overcoming).
   * Authored preference never grinds above this via positive episodes.
   * Omit → domain default (anal ~5.5) or no coax track.
   */
  preferenceCoaxCap?: number;
}

export interface ItemizedLewd {
  [bodyPart: string]: BodyPartLewd;
}

export interface LewdStats {
  static: LewdStatic;
  dynamic: LewdDynamic;
  itemizedLewd: ItemizedLewd;
}

// ---------------------------------------------------------------------------
// Unit
// ---------------------------------------------------------------------------

export interface Pictures {
  fullbodyDamaged?: string | null;
  fullbodyStanding?: string | null;
  fullbodyAttacking?: string | null;
  fullbodyAttackingSpecial?: string | null;
  unitMini?: string | null;
}

/** Detailed character — combat, social, lewd, equipment references. */
export interface Unit {
  id: string;
  name: string;
  sex: Sex;
  age: number;
  height: number; // inches
  weight: number; // lbs
  description: string;

  combatStats: CombatStats;
  socialStats: SocialStats;
  lewdStats: LewdStats;

  tradeSkills: Record<string, unknown>;
  misc: Record<string, unknown>;

  pictures: Pictures;

  /**
   * Full equipment loadout — every EQUIPMENT_SLOTS entry is present.
   * Value is Item.id, or null if the slot is empty.
   */
  equipment: EquipmentLoadout;

  allegiance: 'player' | 'enemy' | 'ally';
  class?: string;
  level?: number;
  position?: Position;
}

// ---------------------------------------------------------------------------
// Factories
// ---------------------------------------------------------------------------

export function createDefaultBodyPartHealth(
  overrides?: Partial<BodyPartHealth>
): BodyPartHealth {
  return {
    health: 1,
    bleed: 0,
    internalBleed: 0,
    bruise: 0,
    lodgedArrow: null,
    sprain: false,
    fracture: false,
    broken: false,
    concussed: false,
    dressed: false,
    vulnerary: false,
    directPressure: false,
    ...overrides,
  };
}

/**
 * Full itemized health map for all BODY_PARTS.
 * Pass sparse per-part overrides for injuries without listing every key.
 */
export function createDefaultItemizedHealth(
  overrides?: ItemizedHealthPatch
): ItemizedHealth {
  const result = {} as ItemizedHealth;
  for (const part of BODY_PARTS) {
    result[part] = createDefaultBodyPartHealth(overrides?.[part]);
  }
  return result;
}

/**
 * Full weapon-skill map for all WEAPON_TYPES.
 * Defaults: rank 1 for each type, unequipped at 10; pass sparse overrides for specialties.
 */
export function createDefaultWeaponSkill(
  overrides?: WeaponSkillPatch
): WeaponSkill {
  const result = {} as WeaponSkill;
  for (const weaponType of WEAPON_TYPES) {
    if (overrides?.[weaponType] !== undefined) {
      result[weaponType] = overrides[weaponType]!;
    } else if (weaponType === 'unequipped') {
      result[weaponType] = DEFAULT_UNEQUIPPED_SKILL_RANK;
    } else {
      result[weaponType] = DEFAULT_WEAPON_SKILL_RANK;
    }
  }
  return result;
}

/** Full stance-skill map. Defaults rank 1; pass sparse overrides for specialties. */
export function createDefaultStanceSkill(
  overrides?: StanceSkillPatch
): StanceSkill {
  const result = {} as StanceSkill;
  for (const id of STANCE_IDS) {
    result[id] = overrides?.[id] ?? DEFAULT_STANCE_SKILL_RANK;
  }
  return result;
}

/** Full spell-skill map. Defaults rank 1; pass sparse overrides for specialties. */
export function createDefaultSpellSkill(
  overrides?: SpellSkillPatch
): SpellSkill {
  const result = {} as SpellSkill;
  for (const id of SPELL_IDS) {
    result[id] = overrides?.[id] ?? DEFAULT_SPELL_SKILL_RANK;
  }
  return result;
}

export function createDefaultCombatStance(options?: {
  preferredCover?: CoverStanceId;
  preferredStrike?: StrikeStanceId;
  currentStance?: Partial<CombatStance>;
}): CombatStance {
  return {
    cover:
      options?.currentStance?.cover ??
      options?.preferredCover ??
      DEFAULT_COVER_STANCE,
    strike:
      options?.currentStance?.strike ??
      options?.preferredStrike ??
      DEFAULT_STRIKE_STANCE,
  };
}

export function createDefaultBaseCombatStats(
  overrides?: Partial<BaseCombatStats>
): BaseCombatStats {
  const health = overrides?.health ?? 28;
  const staminaCap = overrides?.staminaCap ?? 20;
  return {
    luck: 5,
    magic: 3,
    skill: 8,
    speed: 10,
    health,
    reflex: 8,
    agility: 9,
    defense: 6,
    movement: 5,
    strength: 8,
    resistance: 4,
    staminaCap,
    constitution: 7,
    intelligence: 7,
    wisdom: 7,
    /** Neutral mid; createDetailedUnit raises females when unset. */
    flexibility: 8,
    healthCurrent: overrides?.healthCurrent ?? health,
    staminaCurrent: overrides?.staminaCurrent ?? staminaCap,
    bloodLoss: 0,
    ...overrides,
  };
}

export function createDefaultVitalOrgans(
  overrides?: Partial<VitalOrgans>
): VitalOrgans {
  return {
    heart: 1,
    lungLeft: 1,
    lungRight: 1,
    ...overrides,
  };
}

export function createDefaultCombatStats(options?: {
  base?: Partial<BaseCombatStats>;
  weaponSkill?: WeaponSkillPatch;
  spellSkill?: SpellSkillPatch;
  spellUnlocked?: Partial<Record<SpellId, boolean>>;
  spellDecipher01?: Partial<Record<SpellId, number>>;
  stanceSkill?: StanceSkillPatch;
  preferredCover?: CoverStanceId;
  preferredStrike?: StrikeStanceId;
  currentStance?: Partial<CombatStance>;
  itemizedHealth?: ItemizedHealthPatch;
  organs?: Partial<VitalOrgans>;
  incapacitated?: boolean;
  dominantHand?: DominantHand;
  offhandTraining?: number;
  fightingStyleId?: import('../data/combat/fightingStyles').FightingStyleId;
  mounted?: boolean;
}): CombatStats {
  const preferredCover = options?.preferredCover ?? DEFAULT_COVER_STANCE;
  const preferredStrike = options?.preferredStrike ?? DEFAULT_STRIKE_STANCE;
  return {
    base: createDefaultBaseCombatStats(options?.base),
    weaponSkill: createDefaultWeaponSkill(options?.weaponSkill),
    spellSkill: createDefaultSpellSkill(options?.spellSkill),
    spellUnlocked: options?.spellUnlocked
      ? { ...options.spellUnlocked }
      : undefined,
    spellDecipher01: options?.spellDecipher01
      ? { ...options.spellDecipher01 }
      : undefined,
    stanceSkill: createDefaultStanceSkill(options?.stanceSkill),
    preferredCover,
    preferredStrike,
    currentStance: createDefaultCombatStance({
      preferredCover,
      preferredStrike,
      currentStance: options?.currentStance,
    }),
    itemizedHealth: createDefaultItemizedHealth(options?.itemizedHealth),
    organs: createDefaultVitalOrgans(options?.organs),
    incapacitated: options?.incapacitated ?? false,
    dominantHand: options?.dominantHand ?? 'right',
    fightingStyleId: options?.fightingStyleId ?? 'undisciplined',
    offhandTraining: Math.max(
      0,
      Math.min(1, options?.offhandTraining ?? 0)
    ),
    mounted: options?.mounted ?? false,
  };
}

export function createDefaultLewdExperience(
  overrides?: Partial<LewdExperience>
): LewdExperience {
  return {
    first: 'virgin',
    partners: {},
    encounters: 0,
    ...overrides,
  };
}

export function createDefaultSocialStats(options?: {
  static?: Partial<SocialStatic>;
  dynamic?: Partial<SocialDynamic>;
}): SocialStats {
  const baselineHappiness = options?.static?.baselineHappiness ?? 0.7;
  const baselineStress = options?.static?.baselineStress ?? 0.3;
  return {
    static: {
      personality: 'neutral',
      temperament: 'neutral',
      baselineHappiness,
      baselineStress,
      happinessGrowth: 'normal',
      happinessDecay: 'normal',
      stressGrowth: 'normal',
      stressDecay: 'normal',
      note: null,
      alcoholTolerance: {},
      ...options?.static,
      disposition: {
        ...NEUTRAL_DISPOSITION,
        ...options?.static?.disposition,
      },
    },
    dynamic: {
      mood: 'calm',
      happiness: baselineHappiness,
      stress: baselineStress,
      energy: 70,
      belonging: 60,
      agency: 60,
      pride: 50,
      shame: 20,
      BAC: 0,
      peakBAC: 0,
      unabsorbedEthanolG: 0,
      hoursSinceLastDrink: null,
      intoxicationStage: 'sober',
      alcoholFatigue: 0,
      hangoverSeverity: 0,
      ...options?.dynamic,
    },
  };
}

export function createDefaultPhysicalAppearance(
  overrides?: Partial<PhysicalAppearance>
): PhysicalAppearance {
  return {
    faceBeauty: 5,
    hairLength: 5,
    hairAppearance: 5,
    breastSize: 5,
    hipWidth: 5,
    buttockFullness: 5,
    shoulderChestWidth: 5,
    fitness: 5,
    ...overrides,
  };
}

export function createDefaultGenderedBodyPrefs(
  overrides?: Partial<GenderedBodyPrefs>
): GenderedBodyPrefs {
  return {
    preferredHairLength: 5,
    preferredBreastSize: 5,
    preferredHipWidth: 5,
    preferredButtockFullness: 5,
    preferredShoulderChestWidth: 5,
    preferredFitness: 5,
    preferenceSharpness: 2.2,
    ...overrides,
  };
}

export function createDefaultAttractionPrefs(overrides?: {
  towardFemale?: Partial<GenderedBodyPrefs>;
  towardMale?: Partial<GenderedBodyPrefs>;
}): AttractionPrefs {
  return {
    towardFemale: createDefaultGenderedBodyPrefs(overrides?.towardFemale),
    towardMale: createDefaultGenderedBodyPrefs(overrides?.towardMale),
  };
}

export function createDefaultOrificeCapacity(
  overrides?: Partial<OrificeCapacity>
): OrificeCapacity {
  return {
    vaginal: 'average',
    anal: 'average',
    ...overrides,
  };
}

/** Authoring shape: nested appearance/prefs/experience may be partial. */
export type LewdExperienceBlock = LewdStatic['experience'];
export type LewdStaticAuthoring = Omit<
  Partial<LewdStatic>,
  'appearance' | 'attractionPrefs' | 'orificeCapacity' | 'experience'
> & {
  appearance?: Partial<PhysicalAppearance>;
  attractionPrefs?: {
    towardFemale?: Partial<GenderedBodyPrefs>;
    towardMale?: Partial<GenderedBodyPrefs>;
  };
  orificeCapacity?: Partial<OrificeCapacity>;
  experience?: Partial<{
    [K in keyof LewdExperienceBlock]: Partial<LewdExperience>;
  }>;
};

export function createDefaultLewdExperienceBlock(
  overrides?: LewdStaticAuthoring['experience']
): LewdExperienceBlock {
  return {
    anal: createDefaultLewdExperience(overrides?.anal),
    vaginal: createDefaultLewdExperience(overrides?.vaginal),
    oralPitchMale: createDefaultLewdExperience(overrides?.oralPitchMale),
    oralPitchFemale: createDefaultLewdExperience(overrides?.oralPitchFemale),
    oralReceiveMale: createDefaultLewdExperience(overrides?.oralReceiveMale),
    oralReceiveFemale: createDefaultLewdExperience(overrides?.oralReceiveFemale),
    penisPitch: createDefaultLewdExperience(overrides?.penisPitch),
    fingerPitch: createDefaultLewdExperience(overrides?.fingerPitch),
  };
}

export function createDefaultLewdStats(options?: {
  sex?: Sex;
  static?: LewdStaticAuthoring;
  dynamic?: Partial<LewdDynamic>;
  itemizedLewd?: ItemizedLewd;
}): LewdStats {
  const s = options?.static;
  const {
    appearance: appearanceOverride,
    attractionPrefs: prefsOverride,
    orificeCapacity: capacityOverride,
    experience: experienceOverride,
    ...staticRest
  } = s ?? {};
  return {
    static: {
      allure: 5,
      libido: 5,
      charisma: 5,
      submissive: false,
      painTolerance: 5,
      painAppetite: 3,
      alcoholInhibitionOnsetBac: 0.05,
      alcoholInhibitionGain: 5,
      partnerRegard: 5,
      whitewing: false,
      whitefeather: false,
      attractedToBoys: true,
      attractedToGirls: true,
      sapphicSideNorm01: 0,
      elimiteSexDoctrine01: 0,
      ovulationCycleLength: 28,
      ...staticRest,
      // Nested merges so Partial appearance/prefs/capacity/experience do not wipe defaults.
      appearance: createDefaultPhysicalAppearance(appearanceOverride),
      attractionPrefs: createDefaultAttractionPrefs(prefsOverride),
      orificeCapacity: createDefaultOrificeCapacity(capacityOverride),
      experience: createDefaultLewdExperienceBlock(experienceOverride),
    },
    dynamic: {
      lust: 0,
      timeSinceLast: {},
      /** Default ~day 10 follicular (hours). */
      ovulationCycleCurrent: 10 * 24,
      coreTempF: 98.6,
      skinHandsF: 90,
      skinFaceF: 93,
      heatStress01: 0,
      coldExposureDebt01: 0,
      respiratoryIllness: 'none',
      respiratoryIllnessHours: 0,
      hydration01: 0.72,
      gutWater01: 0,
      gutSickness01: 0,
      /** Urine bladder. Women also squirt from this tank. */
      bladderFill01: options?.sex === 'F' ? 0.7 : 0.45,
      ...options?.dynamic,
    },
    itemizedLewd: options?.itemizedLewd ?? {},
  };
}

export type CreateDetailedUnitInput = Omit<
  Unit,
  'combatStats' | 'socialStats' | 'lewdStats' | 'tradeSkills' | 'misc' | 'pictures' | 'equipment'
> & {
  combatStats?: {
    base?: Partial<BaseCombatStats>;
    weaponSkill?: WeaponSkillPatch;
    spellSkill?: SpellSkillPatch;
    spellUnlocked?: Partial<Record<SpellId, boolean>>;
    spellDecipher01?: Partial<Record<SpellId, number>>;
    stanceSkill?: StanceSkillPatch;
    preferredCover?: CoverStanceId;
    preferredStrike?: StrikeStanceId;
    currentStance?: Partial<CombatStance>;
    itemizedHealth?: ItemizedHealthPatch;
    organs?: Partial<VitalOrgans>;
    incapacitated?: boolean;
    dominantHand?: DominantHand;
    offhandTraining?: number;
    fightingStyleId?: import('../data/combat/fightingStyles').FightingStyleId;
  };
  socialStats?: {
    static?: Partial<SocialStatic>;
    dynamic?: Partial<SocialDynamic>;
  };
  lewdStats?: {
    static?: LewdStaticAuthoring;
    dynamic?: Partial<LewdDynamic>;
    itemizedLewd?: ItemizedLewd;
  };
  tradeSkills?: Record<string, unknown>;
  misc?: Record<string, unknown>;
  pictures?: Pictures;
  /** Sparse equip map; unspecified slots default to null (empty). */
  equipment?: EquipmentLoadoutPatch;
};

/** Build a full detailed unit without hand-writing every nested default. */
export function createDetailedUnit(input: CreateDetailedUnitInput): Unit {
  const base = { ...input.combatStats?.base };
  if (base.flexibility == null) {
    // Females generally more flexible; authored cast still overrides key units.
    base.flexibility = input.sex === 'F' ? 12 : 8;
  }
  return {
    id: input.id,
    name: input.name,
    sex: input.sex,
    age: input.age,
    height: input.height,
    weight: input.weight,
    description: input.description,
    allegiance: input.allegiance,
    class: input.class,
    level: input.level,
    position: input.position,
    combatStats: createDefaultCombatStats({
      ...input.combatStats,
      base,
    }),
    socialStats: createDefaultSocialStats(input.socialStats),
    lewdStats: createDefaultLewdStats({ ...input.lewdStats, sex: input.sex }),
    tradeSkills: input.tradeSkills ?? {},
    misc: input.misc ?? {},
    pictures: input.pictures ?? {},
    equipment: createEmptyEquipmentLoadout(input.equipment),
  };
}

/** Human-readable label for body part ids (UI). */
export function formatBodyPartLabel(id: BodyPartId): string {
  return id
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (c) => c.toUpperCase())
    .trim();
}

/** Human-readable label for stance ids (UI). */
export function formatStanceLabel(id: StanceId): string {
  const labels: Record<StanceId, string> = {
    coverHigh: 'Cover High',
    coverMid: 'Cover Mid',
    coverLow: 'Cover Low',
    strikeHigh: 'Strike High',
    strikeMid: 'Strike Mid',
    strikeLow: 'Strike Low',
  };
  return labels[id];
}

/** Human-readable label for weapon type ids (UI). */
export function formatWeaponTypeLabel(id: WeaponTypeId): string {
  const special: Partial<Record<WeaponTypeId, string>> = {
    '1hAxe': '1H Axe',
    '2hAxe': '2H Axe',
    '1hMace': '1H Mace',
    '2hMace': '2H Mace',
    '1hSword': '1H Sword',
    '2hSword': '2H Sword',
    ilianLance: 'Ilian Lance',
    recurveBow: 'Recurve Bow',
    throwingAxe: 'Throwing Axe',
    throwingKnife: 'Throwing Knife',
    anima: 'Anima',
    light: 'Light',
    dark: 'Dark',
    staffMagic: 'Staff (Magic)',
  };
  if (special[id]) return special[id]!;
  return id.replace(/^./, (c) => c.toUpperCase());
}

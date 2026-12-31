/**
 * Mid-combat lewd aggressor action catalogs — Hit / Strip / Touch / Penetrate / Shift.
 */
import { getItemTemplate } from '../catalog/itemTemplates';
import type { BodyPartId } from '../../types/characters';
import type { ItemSlot } from '../../types/items';
import {
  FORCED_POSTURE_INTENTS,
  type ForcedPostureIntent,
} from '../../utils/combat/forcePosture';
import type { AggressorRelativeStanceId } from './combatLewdAggressorStances';
import { COMBAT_TUNING } from '../../utils/combat/combatTuning';

export type CombatLewdPresentationFacing = 'front' | 'rear';

export type CombatLewdHitKind =
  | 'slap'
  | 'backhand'
  | 'scratch'
  | 'punch'
  | 'kick';

export type CombatLewdHitTargetId =
  | 'head'
  | 'face'
  | 'shoulders'
  | 'chest'
  | 'stomach'
  | 'groin'
  | 'innerThigh'
  | 'shin'
  | 'backOfHead'
  | 'shouldersRear'
  | 'back'
  | 'buttock'
  | 'backOfThigh'
  | 'vulvaRear'
  | 'calves';

/**
 * Clothing displace / remove extents.
 * - aside: panty crotch or bra/breastcloth shift (cloth stays worn)
 * - pullDown: pants / panties / shorts down the hips
 * - hikeUp: shirts, skirts, dress/robe / slip hems
 * - full: remove entirely (every garment)
 */
export type StripExtent = 'aside' | 'pullDown' | 'hikeUp' | 'full';

export type CombatLewdTouchTool =
  | 'hands'
  | 'mouth'
  | 'foot'
  | 'penis'
  | 'vulva';

/** Male aggressor intentional climax locus (combat-lewd finish acts). */
export type CombatLewdFinishSiteId =
  | 'vaginal'
  | 'anal'
  | 'oral'
  | 'breasts'
  | 'face'
  | 'body';

export const COMBAT_LEWD_FINISH_SITES: readonly {
  id: CombatLewdFinishSiteId;
  label: string;
  /** Destined for an orifice — victim may resist → spill redirect. */
  orificeDestined: boolean;
}[] = [
  { id: 'vaginal', label: 'Finish inside (vaginal)', orificeDestined: true },
  { id: 'anal', label: 'Finish inside (anal)', orificeDestined: true },
  { id: 'oral', label: 'Finish in mouth', orificeDestined: true },
  { id: 'breasts', label: 'Finish on breasts', orificeDestined: false },
  { id: 'face', label: 'Finish on face', orificeDestined: false },
  { id: 'body', label: 'Finish on body', orificeDestined: false },
] as const;

export function finishSiteInfo(id: CombatLewdFinishSiteId) {
  const row = COMBAT_LEWD_FINISH_SITES.find((s) => s.id === id);
  if (!row) throw new Error(`Unknown finish site ${id}`);
  return row;
}

export type CombatLewdPenetrateModeId =
  | 'oralGive' // aggressor mouth on victim genitals
  | 'oralTake' // aggressor takes victim orally (♀ on ♂ or reciprocal framing)
  | 'vaginal' // ♂→♀ insert
  | 'anal'
  | 'sheathe' // ♀ aggressor mounts / sheathes on ♂ penis
  | 'digitalVaginal'
  | 'digitalAnal';

export interface CombatLewdHitKindInfo {
  id: CombatLewdHitKind;
  label: string;
  blurb: string;
  /** Base combat-seconds cost. */
  costSeconds: number;
  /** Applies itemized wound HP (punch/kick). */
  dealsWound: boolean;
  fearNudge: number;
  discomfortPsych: number;
  discomfortPhys: number;
  /** Part health damage fraction when dealsWound. */
  woundDamage: number;
}

export interface CombatLewdHitTargetInfo {
  id: CombatLewdHitTargetId;
  label: string;
  facing: CombatLewdPresentationFacing;
  /** Primary body part for wound / bruise mapping. */
  bodyPart: BodyPartId;
  /** Face/head disorientation → stun candidate after failed defense. */
  disorienting: boolean;
}

export interface CombatLewdTouchActionInfo {
  id: string;
  tool: CombatLewdTouchTool;
  label: string;
  blurb: string;
  /** Base seconds; UI duration slider overrides committed length. */
  baseCostSeconds: number;
  /**
   * When set, action is offered only in these forced postures.
   * Omit = available in every posture.
   */
  intents?: readonly ForcedPostureIntent[];
}

/** Intercrural: laying face-up / face-down / hands & knees. */
export const INTERCRURAL_TOUCH_INTENTS: readonly ForcedPostureIntent[] = [
  'pinSupine',
  'pinProne',
  'handsKneesRear',
] as const;

export interface CombatLewdPenetrateModeInfo {
  id: CombatLewdPenetrateModeId;
  label: string;
  blurb: string;
  /** Who can pick this as aggressor. */
  aggressorSex: 'M' | 'F' | 'any';
  baseCostSeconds: number;
}

export const COMBAT_LEWD_HIT_KINDS: readonly CombatLewdHitKindInfo[] = [
  {
    id: 'slap',
    label: 'Slap',
    blurb: 'Stinging open hand — mostly fright and sting, tiny bruise.',
    costSeconds: 1.2,
    dealsWound: false,
    fearNudge: 10,
    discomfortPsych: 8,
    discomfortPhys: 5,
    /** Tiny flat chip — fear-primary; not Battleground calc. */
    woundDamage: 0.01,
  },
  {
    id: 'backhand',
    label: 'Backhand',
    blurb: 'Harder open-hand sting — fright first, light bruise.',
    costSeconds: 1.4,
    dealsWound: false,
    fearNudge: 14,
    discomfortPsych: 10,
    discomfortPhys: 7,
    woundDamage: 0.015,
  },
  {
    id: 'scratch',
    label: 'Scratch',
    blurb: 'Nail rake — light slash with external bleed bias.',
    costSeconds: 1.5,
    dealsWound: true,
    fearNudge: 9,
    discomfortPsych: 8,
    discomfortPhys: 10,
    woundDamage: 0.03,
  },
  {
    id: 'punch',
    label: 'Punch',
    blurb: 'Fist strike — pain, fright, and calculated wounding.',
    costSeconds: 1.8,
    dealsWound: true,
    fearNudge: 10,
    discomfortPsych: 7,
    discomfortPhys: 12,
    woundDamage: 0.06,
  },
  {
    id: 'kick',
    label: 'Kick',
    blurb: 'Boot or shin — heavier calculated damage with pain and fright.',
    costSeconds: 2.2,
    dealsWound: true,
    fearNudge: 11,
    discomfortPsych: 8,
    discomfortPhys: 16,
    woundDamage: 0.1,
  },
] as const;

export const COMBAT_LEWD_HIT_TARGETS: readonly CombatLewdHitTargetInfo[] = [
  {
    id: 'head',
    label: 'Head',
    facing: 'front',
    bodyPart: 'head',
    disorienting: true,
  },
  {
    id: 'face',
    label: 'Face',
    facing: 'front',
    bodyPart: 'face',
    disorienting: true,
  },
  {
    id: 'shoulders',
    label: 'Shoulders',
    facing: 'front',
    bodyPart: 'shoulderLeft',
    disorienting: false,
  },
  {
    id: 'chest',
    label: 'Chest',
    facing: 'front',
    bodyPart: 'chestLeft',
    disorienting: false,
  },
  {
    id: 'stomach',
    label: 'Stomach',
    facing: 'front',
    bodyPart: 'stomachUpper',
    disorienting: false,
  },
  {
    id: 'groin',
    label: 'Groin',
    facing: 'front',
    bodyPart: 'groin',
    disorienting: false,
  },
  {
    id: 'innerThigh',
    label: 'Inner thigh',
    facing: 'front',
    bodyPart: 'thighInnerLeft',
    disorienting: false,
  },
  {
    id: 'shin',
    label: 'Shin',
    facing: 'front',
    bodyPart: 'lowerLegLeft',
    disorienting: false,
  },
  {
    id: 'backOfHead',
    label: 'Back of head',
    facing: 'rear',
    bodyPart: 'head',
    disorienting: true,
  },
  {
    id: 'shouldersRear',
    label: 'Shoulders',
    facing: 'rear',
    bodyPart: 'shoulderLeft',
    disorienting: false,
  },
  {
    id: 'back',
    label: 'Back',
    facing: 'rear',
    bodyPart: 'shoulderRight',
    disorienting: false,
  },
  {
    id: 'buttock',
    label: 'Buttock',
    facing: 'rear',
    bodyPart: 'buttockLeft',
    disorienting: false,
  },
  {
    id: 'backOfThigh',
    label: 'Back of thigh',
    facing: 'rear',
    bodyPart: 'thighOuterLeft',
    disorienting: false,
  },
  {
    id: 'vulvaRear',
    label: 'Vulva',
    facing: 'rear',
    bodyPart: 'groin',
    disorienting: false,
  },
  {
    id: 'calves',
    label: 'Calves',
    facing: 'rear',
    bodyPart: 'lowerLegLeft',
    disorienting: false,
  },
] as const;

/** Soft / strip-relevant slots (hide weapons, rings, etc.). */
export const COMBAT_LEWD_STRIP_SLOTS: readonly ItemSlot[] = [
  'head',
  'neck',
  'shoulder',
  'back',
  'chest',
  'shirt',
  'undershirt',
  'waist',
  'leg',
  'underwear',
  'shin',
  'foot',
  'hand',
  'wrist',
] as const;

export const STRIP_EXTENT_INFO: Record<
  StripExtent,
  { label: string; blurb: string; costMult: number }
> = {
  aside: {
    label: 'Shift aside',
    blurb: 'Push crotch cloth or breast covering aside — fastest; stays worn.',
    costMult: 0.45,
  },
  pullDown: {
    label: 'Pull down',
    blurb: 'Yank pants / panties / shorts down the hips — still equipped.',
    costMult: 0.75,
  },
  hikeUp: {
    label: 'Hike up',
    blurb: 'Raise hem of shirt, skirt, dress, robe, or slip — still equipped.',
    costMult: 0.75,
  },
  full: {
    label: 'Strip',
    blurb: 'Remove entirely.',
    costMult: 1.35,
  },
};

/** Slots that only offer full Strip (gear / wraps / armor layers). */
export const STRIP_FULL_ONLY_SLOTS: ReadonlySet<ItemSlot> = new Set([
  'head',
  'neck',
  'shoulder',
  'back',
  'chest',
  'waist',
  'shin',
  'foot',
  'hand',
  'wrist',
]);

const PANTY_ASIDE_STYLES = new Set([
  'modestPanty',
  'risquePanty',
  'pegasusPanty',
  'tribalCloth',
  'briefs',
  'loincloth',
]);

const PANTY_PULL_STYLES = new Set([
  'modestPanty',
  'risquePanty',
  'pegasusPanty',
  'tribalCloth',
  'briefs',
  'shorts',
]);

const SLIP_SKIRT_STYLES = new Set(['longSlipSkirt', 'shortSlipSkirt']);

const BRA_ASIDE_STYLES = new Set([
  'modestBra',
  'risqueBra',
  'pegasusBra',
  'tribalBreastCloth',
  'binding',
]);

const SHIRT_HIKE_UNDERSHIRT_STYLES = new Set([
  'fullSlip',
  'slip',
  'shortSlip',
  'undershirt',
]);

/**
 * Extents offered for a worn garment. Always includes `full` (Strip).
 * Soft options depend on slot + underwearStyle / undershirtStyle / hem.
 */
export function listStripExtentsForItem(
  item: { templateId: string },
  slot: ItemSlot
): StripExtent[] {
  if (STRIP_FULL_ONLY_SLOTS.has(slot)) return ['full'];

  const tpl = getItemTemplate(item.templateId);
  const out: StripExtent[] = [];

  if (slot === 'underwear') {
    const style = tpl?.underwearStyle;
    if (style && PANTY_ASIDE_STYLES.has(style)) out.push('aside');
    if (style && PANTY_PULL_STYLES.has(style)) out.push('pullDown');
    if (style && SLIP_SKIRT_STYLES.has(style)) out.push('hikeUp');
    // Unknown underwear style: allow crotch soft options.
    if (!style) {
      out.push('aside', 'pullDown');
    }
  } else if (slot === 'undershirt') {
    const style = tpl?.undershirtStyle;
    if (style && BRA_ASIDE_STYLES.has(style)) out.push('aside');
    if (style && SHIRT_HIKE_UNDERSHIRT_STYLES.has(style)) out.push('hikeUp');
    if (!style) out.push('aside', 'hikeUp');
  } else if (slot === 'shirt') {
    out.push('hikeUp');
  } else if (slot === 'leg') {
    out.push('pullDown');
  }

  out.push('full');
  return out;
}

/** Softest valid displace for NPC strip (aside → pullDown → hikeUp → full). */
export function preferredSoftStripExtent(
  item: { templateId: string },
  slot: ItemSlot
): StripExtent {
  const opts = listStripExtentsForItem(item, slot);
  for (const e of ['aside', 'pullDown', 'hikeUp', 'full'] as const) {
    if (opts.includes(e)) return e;
  }
  return 'full';
}

/** Base strip seconds by slot before extent mult. */
export const STRIP_SLOT_BASE_SECONDS: Partial<Record<ItemSlot, number>> = {
  waist: 1.2,
  neck: 1.4,
  head: 1.6,
  hand: 1.5,
  wrist: 1.5,
  undershirt: 2.2,
  underwear: 2.0,
  shirt: 2.6,
  chest: 3.2,
  shoulder: 2.8,
  back: 3.0,
  leg: 3.4,
  shin: 2.4,
  foot: 2.0,
};

export const COMBAT_LEWD_TOUCH_ACTIONS: readonly CombatLewdTouchActionInfo[] = [
  {
    id: 'caressBreast',
    tool: 'hands',
    label: 'Caress breast',
    blurb: 'Palm and fingers over chest.',
    baseCostSeconds: 2.5,
  },
  {
    id: 'squeezeButtock',
    tool: 'hands',
    label: 'Squeeze buttock',
    blurb: 'Gripping handful.',
    baseCostSeconds: 2.2,
  },
  {
    id: 'rubMons',
    tool: 'hands',
    label: 'Rub mons',
    blurb: 'Over-cloth or skin mound.',
    baseCostSeconds: 2.8,
  },
  {
    id: 'gripThroatSoft',
    tool: 'hands',
    label: 'Soft throat grip',
    blurb: 'Control hold — not a choke wound.',
    baseCostSeconds: 2.0,
  },
  {
    id: 'pinWrist',
    tool: 'hands',
    label: 'Pin wrist',
    blurb: 'Hold a hand down.',
    baseCostSeconds: 1.8,
  },
  {
    id: 'kissLips',
    tool: 'mouth',
    label: 'Kiss lips',
    blurb: 'Mouth on mouth.',
    baseCostSeconds: 2.4,
  },
  {
    id: 'kissNeck',
    tool: 'mouth',
    label: 'Kiss neck',
    blurb: 'Lips along the throat.',
    baseCostSeconds: 2.6,
  },
  {
    id: 'lickNipple',
    tool: 'mouth',
    label: 'Lick nipple',
    blurb: 'Tongue on breast.',
    baseCostSeconds: 2.8,
  },
  {
    id: 'biteShoulderSoft',
    tool: 'mouth',
    label: 'Soft shoulder bite',
    blurb: 'Teeth without breaking skin.',
    baseCostSeconds: 2.2,
  },
  {
    id: 'pressGroin',
    tool: 'foot',
    label: 'Press groin',
    blurb: 'Sole or toes against crotch.',
    baseCostSeconds: 2.4,
  },
  {
    id: 'strokeInnerThigh',
    tool: 'foot',
    label: 'Stroke inner thigh',
    blurb: 'Foot along the thigh.',
    baseCostSeconds: 2.5,
  },
  {
    id: 'mammaryIntercourse',
    tool: 'penis',
    label: 'Mammary intercourse',
    blurb: 'Between the breasts — not penetration.',
    baseCostSeconds: 3.0,
  },
  {
    id: 'intercrural',
    tool: 'penis',
    label: 'Intercrural',
    blurb: 'Between the thighs — laying face-up/down or hands & knees.',
    baseCostSeconds: 3.0,
    intents: INTERCRURAL_TOUCH_INTENTS,
  },
  {
    id: 'forcedHandjob',
    tool: 'penis',
    label: 'Forced handjob',
    blurb: 'Guide victim’s hand on the shaft.',
    baseCostSeconds: 2.8,
  },
  {
    id: 'tribadism',
    tool: 'vulva',
    label: 'Tribadism',
    blurb: 'Genital-on-genital grind — F→F kneeling / body press.',
    baseCostSeconds: 3.0,
  },
] as const;

export const COMBAT_LEWD_PENETRATE_MODES: readonly CombatLewdPenetrateModeInfo[] =
  [
    {
      id: 'oralGive',
      label: 'Oral (give)',
      blurb: 'Mouth on the victim’s genitals.',
      aggressorSex: 'any',
      baseCostSeconds: 3.2,
    },
    {
      id: 'oralTake',
      label: 'Oral (take)',
      blurb: 'Take the partner into the mouth (♀ aggressor on ♂, etc.).',
      aggressorSex: 'any',
      baseCostSeconds: 3.2,
    },
    {
      id: 'vaginal',
      label: 'Vaginal',
      blurb: 'Penile vaginal insertion.',
      aggressorSex: 'M',
      baseCostSeconds: 3.5,
    },
    {
      id: 'anal',
      label: 'Anal',
      blurb: 'Penile anal insertion.',
      aggressorSex: 'M',
      baseCostSeconds: 3.5,
    },
    {
      id: 'sheathe',
      label: 'Sheathe',
      blurb: '♀ aggressor mounts / sheathes on the male penis.',
      aggressorSex: 'F',
      baseCostSeconds: 3.5,
    },
    {
      id: 'digitalVaginal',
      label: 'Digital (vaginal)',
      blurb: 'Fingers into the vagina.',
      aggressorSex: 'any',
      baseCostSeconds: 2.8,
    },
    {
      id: 'digitalAnal',
      label: 'Digital (anal)',
      blurb: 'Fingers into the anus.',
      aggressorSex: 'any',
      baseCostSeconds: 2.8,
    },
  ] as const;

export function presentationFacingForIntent(
  intent: ForcedPostureIntent
): CombatLewdPresentationFacing {
  switch (intent) {
    case 'standingPinRear':
    case 'handsKneesRear':
    case 'pinProne':
      return 'rear';
    default:
      return 'front';
  }
}

export function hitKindInfo(id: CombatLewdHitKind): CombatLewdHitKindInfo {
  const row = COMBAT_LEWD_HIT_KINDS.find((k) => k.id === id);
  if (!row) throw new Error(`Unknown hit kind ${id}`);
  return row;
}

export function hitTargetsForFacing(
  facing: CombatLewdPresentationFacing
): CombatLewdHitTargetInfo[] {
  // shoulders appears for both facings with same id — filter by facing field.
  return COMBAT_LEWD_HIT_TARGETS.filter((t) => t.facing === facing);
}

export function hitTargetInfo(
  id: CombatLewdHitTargetId,
  facing: CombatLewdPresentationFacing
): CombatLewdHitTargetInfo | undefined {
  return COMBAT_LEWD_HIT_TARGETS.find((t) => t.id === id && t.facing === facing);
}

/** True when a touch action is legal for the current forced posture. */
export function touchActionAllowedForIntent(
  action: Pick<CombatLewdTouchActionInfo, 'intents'> | string,
  intent: ForcedPostureIntent
): boolean {
  const row =
    typeof action === 'string'
      ? COMBAT_LEWD_TOUCH_ACTIONS.find((a) => a.id === action)
      : action;
  if (!row) return false;
  if (!row.intents || row.intents.length === 0) return true;
  return row.intents.includes(intent);
}

export function touchActionsForTool(
  tool: CombatLewdTouchTool,
  intent?: ForcedPostureIntent
): CombatLewdTouchActionInfo[] {
  return COMBAT_LEWD_TOUCH_ACTIONS.filter((a) => {
    if (a.tool !== tool) return false;
    if (intent == null) return true;
    return touchActionAllowedForIntent(a, intent);
  });
}

export function penetrateModesForAggressorSex(
  sex: 'M' | 'F' | string
): CombatLewdPenetrateModeInfo[] {
  const s = sex === 'F' ? 'F' : sex === 'M' ? 'M' : 'any';
  return COMBAT_LEWD_PENETRATE_MODES.filter(
    (m) => m.aggressorSex === 'any' || m.aggressorSex === s
  );
}

export function stripBaseSeconds(slot: ItemSlot): number {
  return STRIP_SLOT_BASE_SECONDS[slot] ?? 2.5;
}

export function stripCostSeconds(slot: ItemSlot, extent: StripExtent): number {
  return Math.round(stripBaseSeconds(slot) * STRIP_EXTENT_INFO[extent].costMult * 10) /
    10;
}

/**
 * Pose “height” band for shift distance:
 * 3 standing · 2 kneeling/seated · 1 hands&knees · 0 pinned to ground.
 */
export const SHIFT_POSE_BAND: Record<ForcedPostureIntent, number> = {
  standingPinFront: 3,
  standingPinRear: 3,
  kneelingOral: 2,
  seatedOral: 2,
  handsKneesRear: 1,
  pinSupine: 0,
  pinProne: 0,
};

/** 0 = face aggressor / front presentation; 1 = rear / prone-away. */
export const SHIFT_POSE_FACING: Record<ForcedPostureIntent, 0 | 1> = {
  standingPinFront: 0,
  kneelingOral: 0,
  seatedOral: 0,
  pinSupine: 0,
  standingPinRear: 1,
  handsKneesRear: 1,
  pinProne: 1,
};

/**
 * Degrees removed between two forced intents (0 = same).
 * Band steps + facing flip + half-step when swapping kneeling↔seated.
 */
export function shiftDegreesRemoved(
  from: ForcedPostureIntent,
  to: ForcedPostureIntent
): number {
  if (from === to) return 0;
  const band = Math.abs(SHIFT_POSE_BAND[from] - SHIFT_POSE_BAND[to]);
  const facing =
    SHIFT_POSE_FACING[from] === SHIFT_POSE_FACING[to] ? 0 : 1;
  const sibling =
    (from === 'kneelingOral' && to === 'seatedOral') ||
    (from === 'seatedOral' && to === 'kneelingOral')
      ? 0.5
      : 0;
  return band + facing + sibling;
}

export function shiftCostSeconds(
  from: ForcedPostureIntent,
  to: ForcedPostureIntent
): number {
  const t = COMBAT_TUNING.combatLewd;
  const deg = shiftDegreesRemoved(from, to);
  if (deg <= 0) return 0;
  const raw = t.shiftBaseSeconds + t.shiftSecondsPerDegree * deg;
  return Math.round(Math.max(t.shiftMinSeconds, raw) * 10) / 10;
}

/** Other forced poses the aggressor can shove the victim into. */
export function shiftTargetOptions(
  current: ForcedPostureIntent
): { intent: ForcedPostureIntent; label: string; degrees: number; costSeconds: number }[] {
  return FORCED_POSTURE_INTENTS.filter((i) => i.id !== current).map((i) => {
    const degrees = shiftDegreesRemoved(current, i.id);
    return {
      intent: i.id,
      label: i.label,
      degrees,
      costSeconds: shiftCostSeconds(current, i.id),
    };
  });
}

/** Locked aggressor choice awaiting victim response / resolve. */
export type CombatLewdPendingIntent =
  | {
      family: 'hit';
      hitKind: CombatLewdHitKind;
      target: CombatLewdHitTargetId;
      targetLabel: string;
      label: string;
      costSeconds: number;
      disorienting: boolean;
      dealsWound: boolean;
    }
  | {
      family: 'strip';
      itemId: string;
      slot: ItemSlot;
      itemLabel: string;
      extent: StripExtent;
      extentLabel: string;
      label: string;
      costSeconds: number;
      /**
       * Optional under layer moved in the same motion (outer cost × 1.5).
       * Under extent is capped at the outer extent rank.
       */
      also?: {
        itemId: string;
        slot: ItemSlot;
        itemLabel: string;
        extent: StripExtent;
        extentLabel: string;
      };
    }
  | {
      family: 'touch';
      tool: CombatLewdTouchTool;
      actionId: string;
      label: string;
      /** Lewd encounter intensity 1–10. */
      intensity: number;
      durationSeconds: number;
      costSeconds: number;
    }
  | {
      /**
       * Named multi-prong approach style (stance-keyed catalog).
       * Expands to LewdChannel[] at resolve; beat maps to touch/penetrate stim.
       */
      family: 'approach';
      styleId: string;
      label: string;
      intensity: number;
      durationSeconds: number;
      costSeconds: number;
    }
  | {
      family: 'penetrate';
      mode: CombatLewdPenetrateModeId;
      label: string;
      intensity: number;
      durationSeconds: number;
      costSeconds: number;
    }
  | {
      /** Spit / lick / smear / anointing oil before penetrate. */
      family: 'prep';
      prepKind: 'spit' | 'lick' | 'smearAnus' | 'anointOil';
      orifice: 'vagina' | 'anus';
      label: string;
      costSeconds: number;
    }
  | {
      family: 'shift';
      fromIntent: ForcedPostureIntent;
      toIntent: ForcedPostureIntent;
      toLabel: string;
      degrees: number;
      label: string;
      costSeconds: number;
    }
  | {
      /** Aggressor repositions relative to the same victim pose. */
      family: 'shiftStance';
      fromStance: AggressorRelativeStanceId;
      toStance: AggressorRelativeStanceId;
      toLabel: string;
      label: string;
      costSeconds: number;
    }
  | {
      /** Male aggressor intentional climax at a chosen site. */
      family: 'finish';
      site: CombatLewdFinishSiteId;
      label: string;
      costSeconds: number;
      /**
       * Set when orifice resist succeeded — climax still fires but deposit
       * spills externally (labia / anus exterior / face).
       */
      spilled?: boolean;
    }
  | {
      /** Force the victim over the edge (resist denies the climax entirely). */
      family: 'bringOver';
      label: string;
      costSeconds: number;
    }
  | {
      /** ♀ aggressor rides out her own climax (no site menu; not resistable). */
      family: 'selfFinish';
      label: string;
      costSeconds: number;
    }
  | {
      /**
       * ♂ aggressor partial self-undress — trousers / crotch cloth aside
       * so penis-based penetrate can proceed.
       */
      family: 'freePenis';
      label: string;
      costSeconds: number;
    };

export type CombatLewdBeatPhase =
  | 'idle'
  | 'building'
  | 'telegraph'
  | 'resolving';

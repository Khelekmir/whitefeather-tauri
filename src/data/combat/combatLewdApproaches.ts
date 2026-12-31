/**
 * Combat-lewd multi-prong approaches — named styles keyed by aggressor stance.
 *
 * v1 player flow: stance → pick named style → intensity/duration.
 * Styles encode primary + optional left/right (+ hips). Expand → LewdChannel[]
 * is deferred; slot refs are stub loci for catalog authoring.
 *
 * Prone packs are separate from hands-and-knees (flat dorsal ≠ HK rear).
 */

import type { Sex } from '../../types/characters';
import type { AggressorRelativeStanceId } from './combatLewdAggressorStances';
import type {
  CombatLewdPendingIntent,
  CombatLewdPenetrateModeId,
  CombatLewdTouchTool,
} from './combatLewdActions';
import {
  BACK_ARCH_DEEP_PENETRATE_MIN,
  BACK_ARCH_IC_MAX,
  BACK_ARCH_VULVA_ORAL_MIN,
  HIP_RAISE_REAR_IC_MIN,
  HIP_RAISE_VULVA_ORAL_MIN,
  THIGH_OPEN_CUNNI_MIN,
  THIGH_OPEN_HK_IC_MAX,
  THIGH_OPEN_MISSIONARY_MIN,
  THIGH_OPEN_TRIB_MIN,
  presentationMeetsRequires,
  type CombatApproachPresentationRequires,
  type CombatLewdBodyPresentation,
} from '../../utils/combat/combatLewdBodyPresentation';
import { LEWD_TUNING as T } from '../../utils/lewd/lewdTuning';
import {
  attentionCostForActorPart,
  totalAttentionCost,
  type LewdChannel,
} from '../../utils/lewd/lewdChannels';
import {
  labCustomApproachStyle,
  listLabCustomApproachStyles,
} from './combatLewdApproachCustomStyles';

/** Style / prong tags for NPC weighting + Lab filters. */
export type CombatApproachTag =
  | 'gentle'
  | 'teasing'
  | 'hungry'
  | 'cruel'
  | 'deny'
  | 'teeth'
  | 'clitFocus'
  | 'clitAvoid'
  | 'deepTongue'
  | 'digitalV'
  | 'digitalA'
  | 'buttockHold'
  | 'breastTease'
  | 'wristPin'
  | 'throatSoft'
  | 'thrust'
  | 'grind'
  | 'shallow'
  | 'reachAround'
  | 'surpriseAnal'
  | 'dryRisk'
  | 'intercrural'
  | 'prep'
  | 'rearOnly'
  | 'noChest'
  | 'kiss'
  | 'tribadism'
  | 'sixtyNine'
  | 'mutualOral'
  | 'sheathe';

export type CombatApproachLimb =
  | 'mouth'
  | 'leftHand'
  | 'rightHand'
  | 'hips'
  | 'penis'
  | 'vulva';

/** Stub locus — mirrors LewdPreloadLocus until expand wires real channels. */
export interface CombatApproachLocusStub {
  actorPart: string;
  actionId: string;
  targetPart: string;
  intensity?: number;
}

export interface CombatApproachProngStub {
  id: string;
  label: string;
  blurb: string;
  limb: CombatApproachLimb;
  loci: CombatApproachLocusStub[];
  /** Attention cost toward lewdTuning.channels.attentionBudget. */
  attentionCost: number;
  tags: readonly CombatApproachTag[];
}

export type CombatApproachPrimaryFamily =
  | 'oralGive'
  | 'oralTake'
  | 'penetrate'
  | 'intercrural'
  | 'prep'
  | 'tribadism'
  | 'touchBundle'
  /** Mutual oral (sixty-nine) — aggressor give + receive in one beat. */
  | 'sixtyNine';

export interface CombatApproachStyleStub {
  id: string;
  label: string;
  blurb: string;
  /** Which aggressor stances may offer this style. */
  stanceIds: readonly AggressorRelativeStanceId[];
  primaryFamily: CombatApproachPrimaryFamily;
  /** Penetrate mode when primaryFamily is penetrate / oral*. */
  penetrateMode?: CombatLewdPenetrateModeId;
  /** Touch action id when primary is a non-penetrate frotting (e.g. intercrural). */
  touchActionId?: string;
  aggressorSex?: Sex | 'any';
  victimSex?: Sex | 'any';
  tags: readonly CombatApproachTag[];
  /**
   * Body-presentation mins (hip raise / arch / thigh open).
   * Omit = legal at flat / default presentation.
   */
  requiresPresentation?: CombatApproachPresentationRequires;
  /**
   * When false, NPC approach weights skip this row.
   * Authored catalog defaults to usable; Lab customs set false.
   */
  npcUsable?: boolean;
  /** Slot → prong id (from COMBAT_APPROACH_PRONGS). */
  slots: {
    mouth?: string;
    left?: string;
    right?: string;
    hips?: string;
  };
}

// ─── Prong atoms (stubs) ─────────────────────────────────────────────

export const COMBAT_APPROACH_PRONGS: readonly CombatApproachProngStub[] = [
  {
    id: 'mouth_clit_intermittent',
    label: 'Intermittent clit',
    blurb: 'Flick / circle clit with pauses.',
    limb: 'mouth',
    loci: [
      { actorPart: 'tongue', actionId: 'lick', targetPart: 'clitoris', intensity: 5 },
    ],
    attentionCost: 1.2,
    tags: ['teasing', 'clitFocus'],
  },
  {
    id: 'mouth_labia_nips',
    label: 'Labia nips',
    blurb: 'Soft teeth along the labia.',
    limb: 'mouth',
    loci: [
      { actorPart: 'lips', actionId: 'nibble', targetPart: 'labiaMinora', intensity: 4 },
    ],
    attentionCost: 1.1,
    tags: ['teasing', 'teeth'],
  },
  {
    id: 'mouth_deep_tongue',
    label: 'Deep tongue',
    blurb: 'Probe vestibule / entrance; rare clit suck.',
    limb: 'mouth',
    loci: [
      { actorPart: 'tongue', actionId: 'tongueProbe', targetPart: 'vaginaShallow', intensity: 6 },
    ],
    attentionCost: 1.3,
    tags: ['hungry', 'deepTongue'],
  },
  {
    id: 'mouth_broad_tongue',
    label: 'Broad tongue',
    blurb: 'Flat tongue across the vulva.',
    limb: 'mouth',
    loci: [
      { actorPart: 'tongue', actionId: 'lick', targetPart: 'labiaMinora', intensity: 5 },
    ],
    attentionCost: 1.1,
    tags: ['hungry'],
  },
  {
    id: 'mouth_clit_avoid',
    label: 'Avoid clit',
    blurb: 'Labia / perineum only — deliberate deny.',
    limb: 'mouth',
    loci: [
      { actorPart: 'tongue', actionId: 'lick', targetPart: 'labiaMajora', intensity: 4 },
    ],
    attentionCost: 1.0,
    tags: ['cruel', 'deny', 'clitAvoid'],
  },
  {
    id: 'mouth_teeth_cruel',
    label: 'Harder labia teeth',
    blurb: 'Meaner nips — still skin-safe.',
    limb: 'mouth',
    loci: [
      { actorPart: 'lips', actionId: 'nibble', targetPart: 'labiaMinora', intensity: 6 },
    ],
    attentionCost: 1.2,
    tags: ['cruel', 'teeth'],
  },
  {
    id: 'mouth_clit_suck_steady',
    label: 'Steady clit suck',
    blurb: 'Sustained suck while hands work elsewhere.',
    limb: 'mouth',
    loci: [
      { actorPart: 'lips', actionId: 'suck', targetPart: 'clitoris', intensity: 6 },
    ],
    attentionCost: 1.3,
    tags: ['hungry', 'clitFocus'],
  },
  {
    id: 'mouth_rim_prep',
    label: 'Rim / spit prep',
    blurb: 'Anus / perineum lick — spit for rear entry.',
    limb: 'mouth',
    loci: [
      { actorPart: 'tongue', actionId: 'lick', targetPart: 'anus', intensity: 4 },
    ],
    attentionCost: 1.2,
    tags: ['prep', 'rearOnly'],
  },
  {
    id: 'mouth_perineum',
    label: 'Perineum tongue',
    blurb: 'Flat prone rear oral — not vulva.',
    limb: 'mouth',
    loci: [
      { actorPart: 'tongue', actionId: 'lick', targetPart: 'perineum', intensity: 4 },
    ],
    attentionCost: 1.1,
    tags: ['prep', 'rearOnly', 'noChest'],
  },
  {
    id: 'hand_labia_spread',
    label: 'Spread labia',
    blurb: 'Hold open for mouthwork.',
    limb: 'leftHand',
    loci: [
      { actorPart: 'fingers', actionId: 'spread', targetPart: 'labiaMinora', intensity: 3 },
    ],
    attentionCost: 0.6,
    tags: ['gentle'],
  },
  {
    id: 'hand_cup_buttock',
    label: 'Cup buttock',
    blurb: 'Palm on cheek.',
    limb: 'leftHand',
    loci: [
      { actorPart: 'hand', actionId: 'squeeze', targetPart: 'buttockMain', intensity: 4 },
    ],
    attentionCost: 0.5,
    tags: ['buttockHold'],
  },
  {
    id: 'hand_palm_mons',
    label: 'Palm mons',
    blurb: 'Heel of palm on the mound.',
    limb: 'rightHand',
    loci: [
      { actorPart: 'hand', actionId: 'rub', targetPart: 'mons', intensity: 4 },
    ],
    attentionCost: 0.6,
    tags: ['teasing'],
  },
  {
    id: 'hand_idle_thigh',
    label: 'Idle on thigh',
    blurb: 'Resting hold — low attention.',
    limb: 'rightHand',
    loci: [
      { actorPart: 'hand', actionId: 'rest', targetPart: 'thighInner', intensity: 1 },
    ],
    attentionCost: 0.2,
    tags: ['gentle'],
  },
  {
    id: 'hand_two_finger_vaginal',
    label: 'Two fingers vaginal',
    blurb: 'Digital vaginal while mouth works.',
    limb: 'leftHand',
    loci: [
      {
        actorPart: 'fingers',
        actionId: 'fingerProbe',
        targetPart: 'vaginaShallow',
        intensity: 5,
      },
    ],
    attentionCost: 0.9,
    tags: ['hungry', 'digitalV'],
  },
  {
    id: 'hand_one_finger_rectum',
    label: 'One finger rectum',
    blurb: 'Single digital anal — surprise or inclusive.',
    limb: 'leftHand',
    loci: [
      { actorPart: 'fingers', actionId: 'fingerProbe', targetPart: 'anus', intensity: 5 },
    ],
    attentionCost: 0.9,
    tags: ['digitalA', 'surpriseAnal'],
  },
  {
    id: 'hand_thumb_clit',
    label: 'Thumb clit',
    blurb: 'Thumb on clit while other work continues.',
    limb: 'rightHand',
    loci: [
      { actorPart: 'thumb', actionId: 'rub', targetPart: 'clitoris', intensity: 5 },
    ],
    attentionCost: 0.7,
    tags: ['clitFocus'],
  },
  {
    id: 'hand_pinch_thigh',
    label: 'Pinch inner thigh',
    blurb: 'Mean pinch — deny flavor.',
    limb: 'leftHand',
    loci: [
      { actorPart: 'fingers', actionId: 'pinch', targetPart: 'thighInner', intensity: 5 },
    ],
    attentionCost: 0.5,
    tags: ['cruel', 'deny'],
  },
  {
    id: 'hand_cover_mons',
    label: 'Cover mons',
    blurb: 'Palm blocks clit access — deny.',
    limb: 'rightHand',
    loci: [
      { actorPart: 'hand', actionId: 'cover', targetPart: 'mons', intensity: 3 },
    ],
    attentionCost: 0.5,
    tags: ['cruel', 'deny', 'clitAvoid'],
  },
  {
    id: 'hand_grip_buttock_hard',
    label: 'Hard buttock grip',
    blurb: 'Bruising hold.',
    limb: 'leftHand',
    loci: [
      { actorPart: 'hand', actionId: 'squeeze', targetPart: 'buttockMain', intensity: 7 },
    ],
    attentionCost: 0.6,
    tags: ['cruel', 'buttockHold'],
  },
  {
    id: 'hand_hold_hip',
    label: 'Hold hip',
    blurb: 'Stabilize hips for thrust / oral.',
    limb: 'rightHand',
    loci: [
      { actorPart: 'hand', actionId: 'hold', targetPart: 'hip', intensity: 3 },
    ],
    attentionCost: 0.4,
    tags: ['noChest'],
  },
  {
    id: 'hand_breast_squeeze',
    label: 'Breast squeeze',
    blurb: 'Palm on breast — face-to-face / HK only.',
    limb: 'leftHand',
    loci: [
      { actorPart: 'hand', actionId: 'squeeze', targetPart: 'breast', intensity: 5 },
    ],
    attentionCost: 0.6,
    tags: ['breastTease'],
  },
  {
    id: 'hand_nipple_roll',
    label: 'Nipple roll',
    blurb: 'Fingers on nipple.',
    limb: 'leftHand',
    loci: [
      { actorPart: 'fingers', actionId: 'roll', targetPart: 'nipple', intensity: 5 },
    ],
    attentionCost: 0.6,
    tags: ['breastTease'],
  },
  {
    id: 'hand_pin_wrist',
    label: 'Pin wrist',
    blurb: 'Hold a wrist down.',
    limb: 'leftHand',
    loci: [
      { actorPart: 'hand', actionId: 'pin', targetPart: 'wrist', intensity: 4 },
    ],
    attentionCost: 0.5,
    tags: ['wristPin'],
  },
  {
    id: 'hand_throat_soft',
    label: 'Soft throat hold',
    blurb: 'Control hold — not a wound choke.',
    limb: 'rightHand',
    loci: [
      { actorPart: 'hand', actionId: 'grip', targetPart: 'throat', intensity: 4 },
    ],
    attentionCost: 0.6,
    tags: ['throatSoft'],
  },
  {
    id: 'hand_hair_yank',
    label: 'Hair yank',
    blurb: 'Pull hair from rear / prone.',
    limb: 'leftHand',
    loci: [
      { actorPart: 'hand', actionId: 'pull', targetPart: 'hair', intensity: 6 },
    ],
    attentionCost: 0.5,
    tags: ['cruel'],
  },
  {
    id: 'hand_cheek_spread',
    label: 'Spread cheeks',
    blurb: 'Open for rim / rear entry.',
    limb: 'leftHand',
    loci: [
      { actorPart: 'hands', actionId: 'spread', targetPart: 'buttockMain', intensity: 4 },
    ],
    attentionCost: 0.7,
    tags: ['buttockHold', 'rearOnly'],
  },
  {
    id: 'hand_reach_clit_front',
    label: 'Reach-around clit',
    blurb: 'From behind / HK — front clit.',
    limb: 'leftHand',
    loci: [
      { actorPart: 'fingers', actionId: 'rub', targetPart: 'clitoris', intensity: 5 },
    ],
    attentionCost: 0.8,
    tags: ['clitFocus', 'reachAround'],
  },
  {
    id: 'hips_thrust',
    label: 'Thrust',
    blurb: 'Repeating penetrative thrust.',
    limb: 'hips',
    loci: [
      { actorPart: 'penisShaft', actionId: 'thrust', targetPart: 'vaginaDeep', intensity: 6 },
    ],
    attentionCost: 1.4,
    tags: ['thrust'],
  },
  {
    id: 'hips_thrust_anal',
    label: 'Anal thrust',
    blurb: 'Rear penetrative thrust.',
    limb: 'hips',
    loci: [
      { actorPart: 'penisShaft', actionId: 'thrust', targetPart: 'anus', intensity: 6 },
    ],
    attentionCost: 1.4,
    tags: ['thrust', 'rearOnly'],
  },
  {
    id: 'hips_grind',
    label: 'Deep grind',
    blurb: 'Long grind holds.',
    limb: 'hips',
    loci: [
      { actorPart: 'penisShaft', actionId: 'grind', targetPart: 'vaginaDeep', intensity: 5 },
    ],
    attentionCost: 1.3,
    tags: ['grind'],
  },
  {
    id: 'hips_shallow',
    label: 'Shallow tease',
    blurb: 'Tip / shallow only.',
    limb: 'hips',
    loci: [
      { actorPart: 'penisHead', actionId: 'thrust', targetPart: 'vaginaShallow', intensity: 4 },
    ],
    attentionCost: 1.1,
    tags: ['teasing', 'shallow'],
  },
  {
    id: 'hips_intercrural',
    label: 'Thigh gap',
    blurb: 'Penis between thighs.',
    limb: 'hips',
    loci: [
      { actorPart: 'penisShaft', actionId: 'thrust', targetPart: 'thighInner', intensity: 5 },
    ],
    attentionCost: 1.2,
    tags: ['intercrural'],
  },
  {
    id: 'hips_thrust_hard',
    label: 'Hard thrust',
    blurb: 'Cruel cadence.',
    limb: 'hips',
    loci: [
      { actorPart: 'penisShaft', actionId: 'thrust', targetPart: 'vaginaDeep', intensity: 8 },
    ],
    attentionCost: 1.5,
    tags: ['cruel', 'thrust'],
  },
  {
    id: 'hand_brace',
    label: 'Brace',
    blurb: 'Weight on mattress / shoulder — low stim.',
    limb: 'leftHand',
    loci: [
      { actorPart: 'hand', actionId: 'brace', targetPart: 'shoulder', intensity: 1 },
    ],
    attentionCost: 0.2,
    tags: ['gentle'],
  },
  // —— sapphic / F→F atoms ——
  {
    id: 'mouth_kiss_lips',
    label: 'Kiss lips',
    blurb: 'Mouth on mouth — body-press / face-to-face.',
    limb: 'mouth',
    loci: [
      { actorPart: 'lips', actionId: 'kiss', targetPart: 'lips', intensity: 4 },
    ],
    attentionCost: 1.0,
    tags: ['gentle', 'kiss'],
  },
  {
    id: 'mouth_kiss_hungry',
    label: 'Hungry kiss',
    blurb: 'Deeper kiss while hands work.',
    limb: 'mouth',
    loci: [
      { actorPart: 'lips', actionId: 'kiss', targetPart: 'lips', intensity: 6 },
    ],
    attentionCost: 1.1,
    tags: ['hungry', 'kiss'],
  },
  {
    id: 'hips_vulva_grind',
    label: 'Vulva grind',
    blurb: 'Genital-on-genital grind (tribadism).',
    limb: 'vulva',
    loci: [
      {
        actorPart: 'vulva',
        actionId: 'grind',
        targetPart: 'vulva',
        intensity: 6,
      },
    ],
    attentionCost: 1.4,
    tags: ['grind', 'tribadism'],
  },
  {
    id: 'hips_vulva_grind_hard',
    label: 'Hard vulva grind',
    blurb: 'Forceful tribadism cadence.',
    limb: 'vulva',
    loci: [
      {
        actorPart: 'vulva',
        actionId: 'grind',
        targetPart: 'vulva',
        intensity: 8,
      },
    ],
    attentionCost: 1.5,
    tags: ['cruel', 'grind', 'tribadism'],
  },
  {
    id: 'hips_vulva_clit_focus',
    label: 'Clit-on-clit grind',
    blurb: 'Align for clit friction.',
    limb: 'vulva',
    loci: [
      {
        actorPart: 'clitoris',
        actionId: 'grind',
        targetPart: 'clitoris',
        intensity: 6,
      },
    ],
    attentionCost: 1.4,
    tags: ['grind', 'clitFocus', 'tribadism'],
  },
  {
    id: 'hips_face_sit',
    label: 'Face sit',
    blurb: 'Vulva over mouth — face-mount oral take.',
    limb: 'vulva',
    loci: [
      {
        actorPart: 'vulva',
        actionId: 'press',
        targetPart: 'lips',
        intensity: 5,
      },
    ],
    attentionCost: 1.3,
    tags: ['hungry'],
  },
  // —— sixty-nine atoms ——
  {
    id: 'mouth_shaft_lick',
    label: 'Shaft lick',
    blurb: 'Tongue along the shaft — ♀→♂ oral give.',
    limb: 'mouth',
    loci: [
      {
        actorPart: 'tongue',
        actionId: 'lick',
        targetPart: 'penisShaft',
        intensity: 5,
      },
    ],
    attentionCost: 1.2,
    tags: ['hungry', 'sixtyNine'],
  },
  {
    id: 'mouth_tip_suck',
    label: 'Tip suck',
    blurb: 'Lips on the head — tease or focus.',
    limb: 'mouth',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'suck',
        targetPart: 'penisHead',
        intensity: 5,
      },
    ],
    attentionCost: 1.2,
    tags: ['teasing', 'sixtyNine'],
  },
  {
    id: 'mouth_shaft_deep',
    label: 'Deep shaft',
    blurb: 'Deeper take on the shaft.',
    limb: 'mouth',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'suck',
        targetPart: 'penisShaft',
        intensity: 7,
      },
    ],
    attentionCost: 1.4,
    tags: ['hungry', 'throatSoft', 'sixtyNine'],
  },
  {
    id: 'mouth_shaft_teeth',
    label: 'Mean shaft teeth',
    blurb: 'Careful teeth scrape — cruel flavor.',
    limb: 'mouth',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'nibble',
        targetPart: 'penisShaft',
        intensity: 5,
      },
    ],
    attentionCost: 1.2,
    tags: ['cruel', 'teeth', 'sixtyNine'],
  },
  {
    id: 'hips_oral_receive',
    label: 'Oral receive',
    blurb: 'Penis to partner’s mouth — sixty-nine take.',
    limb: 'penis',
    loci: [
      {
        actorPart: 'penisShaft',
        actionId: 'thrust',
        targetPart: 'lips',
        intensity: 5,
      },
    ],
    attentionCost: 1.3,
    tags: ['sixtyNine', 'mutualOral'],
  },
  {
    id: 'hips_oral_shallow',
    label: 'Shallow oral receive',
    blurb: 'Tip only — deny / tease take.',
    limb: 'penis',
    loci: [
      {
        actorPart: 'penisHead',
        actionId: 'thrust',
        targetPart: 'lips',
        intensity: 4,
      },
    ],
    attentionCost: 1.1,
    tags: ['teasing', 'deny', 'shallow', 'sixtyNine'],
  },
  {
    id: 'hips_oral_deep',
    label: 'Deep oral receive',
    blurb: 'Deeper push into the mouth.',
    limb: 'penis',
    loci: [
      {
        actorPart: 'penisShaft',
        actionId: 'thrust',
        targetPart: 'lips',
        intensity: 7,
      },
    ],
    attentionCost: 1.4,
    tags: ['hungry', 'throatSoft', 'sixtyNine', 'mutualOral'],
  },
  {
    id: 'hips_face_sit_tease',
    label: 'Hover face sit',
    blurb: 'Light vulva press — deny / tease receive.',
    limb: 'vulva',
    loci: [
      {
        actorPart: 'vulva',
        actionId: 'press',
        targetPart: 'lips',
        intensity: 3,
      },
    ],
    attentionCost: 1.0,
    tags: ['teasing', 'deny', 'sixtyNine'],
  },
  // —— F→M sheathe atoms ——
  {
    id: 'hips_sheathe_steady',
    label: 'Sheathe ride',
    blurb: '♀ takes him vaginally — steady bounce.',
    limb: 'vulva',
    loci: [
      {
        actorPart: 'vaginaDeep',
        actionId: 'sheathe',
        targetPart: 'penisShaft',
        intensity: 6,
      },
    ],
    attentionCost: 1.4,
    tags: ['thrust', 'sheathe'],
  },
  {
    id: 'hips_sheathe_grind',
    label: 'Sheathe grind',
    blurb: 'Seated grind on the shaft.',
    limb: 'vulva',
    loci: [
      {
        actorPart: 'vaginaDeep',
        actionId: 'grind',
        targetPart: 'penisShaft',
        intensity: 5,
      },
    ],
    attentionCost: 1.3,
    tags: ['grind', 'sheathe'],
  },
  {
    id: 'hips_sheathe_shallow',
    label: 'Shallow sheathe',
    blurb: 'Tip / shallow only — teasing ride.',
    limb: 'vulva',
    loci: [
      {
        actorPart: 'vaginaShallow',
        actionId: 'sheathe',
        targetPart: 'penisHead',
        intensity: 4,
      },
    ],
    attentionCost: 1.1,
    tags: ['teasing', 'shallow', 'sheathe'],
  },
  {
    id: 'hips_sheathe_hard',
    label: 'Hard sheathe',
    blurb: 'Forceful ride cadence.',
    limb: 'vulva',
    loci: [
      {
        actorPart: 'vaginaDeep',
        actionId: 'sheathe',
        targetPart: 'penisShaft',
        intensity: 8,
      },
    ],
    attentionCost: 1.5,
    tags: ['cruel', 'thrust', 'sheathe'],
  },
  {
    id: 'hips_sheathe_anal',
    label: 'Anal sheathe',
    blurb: '♀ takes him anally while mounted facing.',
    limb: 'hips',
    loci: [
      {
        actorPart: 'anus',
        actionId: 'sheathe',
        targetPart: 'penisShaft',
        intensity: 6,
      },
    ],
    attentionCost: 1.4,
    tags: ['thrust', 'rearOnly', 'sheathe'],
  },
] as const;

const PRONG_BY_ID = Object.fromEntries(
  COMBAT_APPROACH_PRONGS.map((p) => [p.id, p])
) as Record<string, CombatApproachProngStub>;

export function combatApproachProng(
  id: string
): CombatApproachProngStub | undefined {
  return PRONG_BY_ID[id];
}

// ─── Named styles ────────────────────────────────────────────────────

export const COMBAT_APPROACH_STYLES: readonly CombatApproachStyleStub[] = [
  // —— supineCunniLower ——
  {
    id: 'cunni_intermittent_clit',
    label: 'Intermittent clit',
    blurb: 'Flick clit with pauses; labia spread; idle thigh.',
    stanceIds: ['supineCunniLower'],
    primaryFamily: 'oralGive',
    penetrateMode: 'oralGive',
    victimSex: 'F',
    tags: ['gentle', 'teasing', 'clitFocus'],
    slots: {
      mouth: 'mouth_clit_intermittent',
      left: 'hand_labia_spread',
      right: 'hand_idle_thigh',
    },
    requiresPresentation: { thighOpenMin: THIGH_OPEN_CUNNI_MIN },
  },
  {
    id: 'cunni_labia_nips',
    label: 'Labia nips',
    blurb: 'Soft teeth on labia; cup buttock; palm mons.',
    stanceIds: ['supineCunniLower'],
    primaryFamily: 'oralGive',
    penetrateMode: 'oralGive',
    victimSex: 'F',
    tags: ['teasing', 'teeth'],
    slots: {
      mouth: 'mouth_labia_nips',
      left: 'hand_cup_buttock',
      right: 'hand_palm_mons',
    },
    requiresPresentation: { thighOpenMin: THIGH_OPEN_CUNNI_MIN },
  },
  {
    id: 'cunni_deep_rare_suck',
    label: 'Deep tongue, rare suck',
    blurb: 'Deep probe; cup buttocks.',
    stanceIds: ['supineCunniLower'],
    primaryFamily: 'oralGive',
    penetrateMode: 'oralGive',
    victimSex: 'F',
    tags: ['hungry', 'deepTongue'],
    slots: {
      mouth: 'mouth_deep_tongue',
      left: 'hand_cup_buttock',
    },
    requiresPresentation: { thighOpenMin: THIGH_OPEN_CUNNI_MIN },
  },
  {
    id: 'cunni_two_finger',
    label: 'Tongue + two fingers',
    blurb: 'Broad tongue with digital vaginal.',
    stanceIds: ['supineCunniLower'],
    primaryFamily: 'oralGive',
    penetrateMode: 'oralGive',
    victimSex: 'F',
    tags: ['hungry', 'digitalV'],
    slots: {
      mouth: 'mouth_broad_tongue',
      left: 'hand_two_finger_vaginal',
    },
    requiresPresentation: { thighOpenMin: THIGH_OPEN_CUNNI_MIN },
  },
  {
    id: 'cunni_ass_inclusive',
    label: 'Ass-inclusive',
    blurb: 'Tongue on vulva; rectal finger; thumb clit.',
    stanceIds: ['supineCunniLower'],
    primaryFamily: 'oralGive',
    penetrateMode: 'oralGive',
    victimSex: 'F',
    tags: ['hungry', 'digitalA', 'clitFocus', 'surpriseAnal'],
    slots: {
      mouth: 'mouth_broad_tongue',
      left: 'hand_one_finger_rectum',
      right: 'hand_thumb_clit',
    },
    requiresPresentation: { thighOpenMin: THIGH_OPEN_CUNNI_MIN },
  },
  {
    id: 'cunni_mean_deny',
    label: 'Mean deny',
    blurb: 'Avoid clit; pinch thigh; cover mons.',
    stanceIds: ['supineCunniLower'],
    primaryFamily: 'oralGive',
    penetrateMode: 'oralGive',
    victimSex: 'F',
    tags: ['cruel', 'deny', 'clitAvoid'],
    slots: {
      mouth: 'mouth_clit_avoid',
      left: 'hand_pinch_thigh',
      right: 'hand_cover_mons',
    },
    requiresPresentation: { thighOpenMin: THIGH_OPEN_CUNNI_MIN },
  },
  {
    id: 'cunni_teeth_cruel',
    label: 'Teeth + hold',
    blurb: 'Harder labia nips; hard buttock grip.',
    stanceIds: ['supineCunniLower'],
    primaryFamily: 'oralGive',
    penetrateMode: 'oralGive',
    victimSex: 'F',
    tags: ['cruel', 'teeth'],
    slots: {
      mouth: 'mouth_teeth_cruel',
      left: 'hand_grip_buttock_hard',
    },
    requiresPresentation: { thighOpenMin: THIGH_OPEN_CUNNI_MIN },
  },
  {
    id: 'cunni_surprise_anal',
    label: 'Surprise finger',
    blurb: 'Steady clit suck; sudden rectal finger; hip hold.',
    stanceIds: ['supineCunniLower'],
    primaryFamily: 'oralGive',
    penetrateMode: 'oralGive',
    victimSex: 'F',
    tags: ['cruel', 'surpriseAnal', 'digitalA', 'clitFocus'],
    slots: {
      mouth: 'mouth_clit_suck_steady',
      left: 'hand_one_finger_rectum',
      right: 'hand_hold_hip',
    },
    requiresPresentation: { thighOpenMin: THIGH_OPEN_CUNNI_MIN },
  },

  // —— supineMissionary ——
  {
    id: 'miss_steady_thrust',
    label: 'Steady thrust',
    blurb: 'Repeating thrust; brace.',
    stanceIds: ['supineMissionary'],
    primaryFamily: 'penetrate',
    penetrateMode: 'vaginal',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['thrust'],
    slots: { hips: 'hips_thrust', left: 'hand_brace' },
    requiresPresentation: { thighOpenMin: THIGH_OPEN_MISSIONARY_MIN },
  },
  {
    id: 'miss_deep_grind',
    label: 'Deep grind',
    blurb: 'Grind holds; breast; clit/mons.',
    stanceIds: ['supineMissionary'],
    primaryFamily: 'penetrate',
    penetrateMode: 'vaginal',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['grind', 'breastTease', 'clitFocus'],
    slots: {
      hips: 'hips_grind',
      left: 'hand_breast_squeeze',
      right: 'hand_thumb_clit',
    },
    requiresPresentation: { thighOpenMin: THIGH_OPEN_MISSIONARY_MIN },
  },
  {
    id: 'miss_breast_tease',
    label: 'Breast-tease fuck',
    blurb: 'Medium thrust; both breasts.',
    stanceIds: ['supineMissionary'],
    primaryFamily: 'penetrate',
    penetrateMode: 'vaginal',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['thrust', 'breastTease'],
    slots: {
      hips: 'hips_thrust',
      left: 'hand_nipple_roll',
      right: 'hand_breast_squeeze',
    },
    requiresPresentation: { thighOpenMin: THIGH_OPEN_MISSIONARY_MIN },
  },
  {
    id: 'miss_wrist_pin',
    label: 'Wrist-pin',
    blurb: 'Thrust; pin wrist; soft throat.',
    stanceIds: ['supineMissionary'],
    primaryFamily: 'penetrate',
    penetrateMode: 'vaginal',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['thrust', 'wristPin', 'throatSoft'],
    slots: {
      hips: 'hips_thrust',
      left: 'hand_pin_wrist',
      right: 'hand_throat_soft',
    },
    requiresPresentation: { thighOpenMin: THIGH_OPEN_MISSIONARY_MIN },
  },
  {
    id: 'miss_shallow_tease',
    label: 'Shallow tease',
    blurb: 'Tip only; nipple; mons.',
    stanceIds: ['supineMissionary'],
    primaryFamily: 'penetrate',
    penetrateMode: 'vaginal',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['teasing', 'shallow'],
    slots: {
      hips: 'hips_shallow',
      left: 'hand_nipple_roll',
      right: 'hand_palm_mons',
    },
    requiresPresentation: { thighOpenMin: THIGH_OPEN_MISSIONARY_MIN },
  },
  {
    id: 'miss_cruel_pin_hard',
    label: 'Hard pin fuck',
    blurb: 'Hard thrust; wrist pin; throat.',
    stanceIds: ['supineMissionary'],
    primaryFamily: 'penetrate',
    penetrateMode: 'vaginal',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['cruel', 'thrust', 'wristPin', 'throatSoft'],
    slots: {
      hips: 'hips_thrust_hard',
      left: 'hand_pin_wrist',
      right: 'hand_throat_soft',
    },
    requiresPresentation: { thighOpenMin: THIGH_OPEN_MISSIONARY_MIN },
  },
  {
    id: 'miss_cruel_ignore_clit',
    label: 'Use her, ignore clit',
    blurb: 'Thrust; rough breast; hip — no clit.',
    stanceIds: ['supineMissionary'],
    primaryFamily: 'penetrate',
    penetrateMode: 'vaginal',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['cruel', 'clitAvoid', 'breastTease'],
    slots: {
      hips: 'hips_thrust',
      left: 'hand_breast_squeeze',
      right: 'hand_hold_hip',
    },
    requiresPresentation: { thighOpenMin: THIGH_OPEN_MISSIONARY_MIN },
  },
  {
    id: 'ic_thigh_missionary',
    label: 'Intercrural (face-up)',
    blurb:
      'Thigh frottage; breast; hip. Clamped thighs squeeze harder (more stim) — not gated shut.',
    stanceIds: ['supineMissionary'],
    primaryFamily: 'intercrural',
    touchActionId: 'intercrural',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['intercrural', 'breastTease'],
    slots: {
      hips: 'hips_intercrural',
      left: 'hand_breast_squeeze',
      right: 'hand_hold_hip',
    },
  },

  // —— hands & knees mounting (separate from prone) ——
  // Closed (hollow + clamped): shallow V + IC. Open (chest-down): deep / hard / cruel.
  {
    id: 'hk_rear_shallow',
    label: 'Shallow rear (HK)',
    blurb:
      'Tip / shallow vaginal on hollow HK — available before chest-down open.',
    stanceIds: ['hkMounting'],
    primaryFamily: 'penetrate',
    penetrateMode: 'vaginal',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['teasing', 'shallow'],
    slots: {
      hips: 'hips_shallow',
      left: 'hand_hold_hip',
      right: 'hand_brace',
    },
  },
  {
    id: 'hk_rear_hard_thrust',
    label: 'Hard rear (HK)',
    blurb: 'HK mount thrust; hip; shoulder — needs chest-down open.',
    stanceIds: ['hkMounting'],
    primaryFamily: 'penetrate',
    penetrateMode: 'vaginal',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['thrust'],
    requiresPresentation: {
      backArchMin: BACK_ARCH_DEEP_PENETRATE_MIN,
      thighOpenMin: BACK_ARCH_DEEP_PENETRATE_MIN,
    },
    slots: {
      hips: 'hips_thrust',
      left: 'hand_hold_hip',
      right: 'hand_brace',
    },
  },
  {
    id: 'hk_rear_slow_deep',
    label: 'Slow deep (HK)',
    blurb: 'Grind; cheek spread — needs chest-down open / knees wide.',
    stanceIds: ['hkMounting'],
    primaryFamily: 'penetrate',
    penetrateMode: 'anal',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['grind', 'rearOnly'],
    requiresPresentation: {
      backArchMin: BACK_ARCH_DEEP_PENETRATE_MIN,
      thighOpenMin: BACK_ARCH_DEEP_PENETRATE_MIN,
    },
    slots: { hips: 'hips_grind', left: 'hand_cheek_spread' },
  },
  {
    id: 'hk_rear_reach_around',
    label: 'Reach-around (HK)',
    blurb: 'Thrust; front clit; hip — needs chest-down open / knees wide.',
    stanceIds: ['hkMounting'],
    primaryFamily: 'penetrate',
    penetrateMode: 'vaginal',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['thrust', 'clitFocus', 'reachAround'],
    requiresPresentation: {
      backArchMin: BACK_ARCH_DEEP_PENETRATE_MIN,
      thighOpenMin: BACK_ARCH_DEEP_PENETRATE_MIN,
    },
    slots: {
      hips: 'hips_thrust',
      left: 'hand_reach_clit_front',
      right: 'hand_hold_hip',
    },
  },
  {
    id: 'hk_rear_cruel_hair',
    label: 'Hair-yank rear (HK)',
    blurb: 'Hard thrust; hair; hip — needs chest-down open / knees wide.',
    stanceIds: ['hkMounting'],
    primaryFamily: 'penetrate',
    penetrateMode: 'vaginal',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['cruel', 'thrust'],
    requiresPresentation: {
      backArchMin: BACK_ARCH_DEEP_PENETRATE_MIN,
      thighOpenMin: BACK_ARCH_DEEP_PENETRATE_MIN,
    },
    slots: {
      hips: 'hips_thrust_hard',
      left: 'hand_hair_yank',
      right: 'hand_hold_hip',
    },
  },
  {
    id: 'hk_rear_cruel_dryish',
    label: 'Push through (HK dry risk)',
    blurb:
      'Thrust despite dry risk; hip; brace — needs chest-down open / knees wide.',
    stanceIds: ['hkMounting'],
    primaryFamily: 'penetrate',
    penetrateMode: 'anal',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['cruel', 'dryRisk', 'thrust'],
    requiresPresentation: {
      backArchMin: BACK_ARCH_DEEP_PENETRATE_MIN,
      thighOpenMin: BACK_ARCH_DEEP_PENETRATE_MIN,
    },
    slots: {
      hips: 'hips_thrust_anal',
      left: 'hand_hold_hip',
      right: 'hand_brace',
    },
  },
  {
    id: 'hk_rear_ic',
    label: 'HK intercrural',
    blurb:
      'Thigh channel from behind on hollow HK — body off the ground allows IC with clamped thighs; chest-down / open legs lock it. Clamp squeeze adds stim.',
    stanceIds: ['hkMounting'],
    primaryFamily: 'intercrural',
    touchActionId: 'intercrural',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['intercrural'],
    requiresPresentation: {
      backArchMax: BACK_ARCH_IC_MAX,
      thighOpenMax: THIGH_OPEN_HK_IC_MAX,
    },
    slots: {
      hips: 'hips_intercrural',
      left: 'hand_hold_hip',
      right: 'hand_brace',
    },
  },

  // —— HK kneel oral (vulva-from-behind needs chest-down open) ——
  {
    id: 'hk_oral_rim_prep',
    label: 'Rim + spit prep (HK)',
    blurb: 'Rim; spread cheeks.',
    stanceIds: ['hkKneelBehindOral'],
    primaryFamily: 'prep',
    penetrateMode: 'oralGive',
    tags: ['prep', 'gentle', 'rearOnly'],
    slots: { mouth: 'mouth_rim_prep', left: 'hand_cheek_spread' },
  },
  {
    id: 'hk_oral_vulva_behind',
    label: 'Vulva from behind (HK)',
    blurb:
      'HK presents vulva for oral — needs chest-down open / knees wide; hollow hides the angle.',
    stanceIds: ['hkKneelBehindOral'],
    primaryFamily: 'oralGive',
    penetrateMode: 'oralGive',
    victimSex: 'F',
    tags: ['hungry'],
    requiresPresentation: {
      backArchMin: BACK_ARCH_VULVA_ORAL_MIN,
      thighOpenMin: BACK_ARCH_VULVA_ORAL_MIN,
    },
    slots: { mouth: 'mouth_broad_tongue', left: 'hand_hold_hip' },
  },
  {
    id: 'hk_oral_finger_tongue',
    label: 'Finger + tongue (HK)',
    blurb:
      'Tongue with digital V — needs chest-down open / knees wide for vulva reach.',
    stanceIds: ['hkKneelBehindOral'],
    primaryFamily: 'oralGive',
    penetrateMode: 'oralGive',
    victimSex: 'F',
    tags: ['digitalV'],
    requiresPresentation: {
      backArchMin: BACK_ARCH_VULVA_ORAL_MIN,
      thighOpenMin: BACK_ARCH_VULVA_ORAL_MIN,
    },
    slots: {
      mouth: 'mouth_broad_tongue',
      left: 'hand_two_finger_vaginal',
      right: 'hand_hold_hip',
    },
  },
  {
    id: 'hk_oral_cruel_bite',
    label: 'Mean bite/hold (HK)',
    blurb:
      'Teeth near labia; hard cheek spread — needs chest-down open / knees wide.',
    stanceIds: ['hkKneelBehindOral'],
    primaryFamily: 'oralGive',
    penetrateMode: 'oralGive',
    victimSex: 'F',
    tags: ['cruel', 'teeth'],
    requiresPresentation: {
      backArchMin: BACK_ARCH_VULVA_ORAL_MIN,
      thighOpenMin: BACK_ARCH_VULVA_ORAL_MIN,
    },
    slots: {
      mouth: 'mouth_teeth_cruel',
      left: 'hand_cheek_spread',
    },
  },
  {
    id: 'hk_oral_surprise_digit',
    label: 'Lick then dig (HK)',
    blurb:
      'Tongue then sudden digital A — needs chest-down open / knees wide for the lick.',
    stanceIds: ['hkKneelBehindOral'],
    primaryFamily: 'oralGive',
    penetrateMode: 'oralGive',
    victimSex: 'F',
    tags: ['cruel', 'surpriseAnal'],
    requiresPresentation: {
      backArchMin: BACK_ARCH_VULVA_ORAL_MIN,
      thighOpenMin: BACK_ARCH_VULVA_ORAL_MIN,
    },
    slots: {
      mouth: 'mouth_broad_tongue',
      left: 'hand_one_finger_rectum',
    },
  },

  // —— pronePress (flat penetrative — NO chest, separate from HK) ——
  {
    id: 'prone_press_steady',
    label: 'Prone press thrust',
    blurb: 'Flat dorsal thrust; hip holds — chest unreachable.',
    stanceIds: ['pronePress'],
    primaryFamily: 'penetrate',
    penetrateMode: 'vaginal',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['thrust', 'noChest', 'rearOnly'],
    slots: {
      hips: 'hips_thrust',
      left: 'hand_hold_hip',
      right: 'hand_hold_hip',
    },
  },
  {
    id: 'prone_press_anal_grind',
    label: 'Prone press anal grind',
    blurb: 'Flat anal grind; cheek spread; hip.',
    stanceIds: ['pronePress'],
    primaryFamily: 'penetrate',
    penetrateMode: 'anal',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['grind', 'noChest', 'rearOnly'],
    slots: {
      hips: 'hips_grind',
      left: 'hand_cheek_spread',
      right: 'hand_hold_hip',
    },
  },
  {
    id: 'prone_press_cruel',
    label: 'Prone press cruel',
    blurb: 'Hard flat thrust; hair; wrist — still no chest.',
    stanceIds: ['pronePress'],
    primaryFamily: 'penetrate',
    penetrateMode: 'vaginal',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['cruel', 'thrust', 'noChest', 'wristPin'],
    slots: {
      hips: 'hips_thrust_hard',
      left: 'hand_hair_yank',
      right: 'hand_pin_wrist',
    },
  },
  {
    id: 'prone_press_dryish',
    label: 'Prone press dry risk',
    blurb: 'Methodical push through dry rear — cold merc flavor.',
    stanceIds: ['pronePress'],
    primaryFamily: 'penetrate',
    penetrateMode: 'anal',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['cruel', 'dryRisk', 'thrust', 'noChest'],
    slots: {
      hips: 'hips_thrust_anal',
      left: 'hand_hold_hip',
      right: 'hand_brace',
    },
  },
  {
    id: 'prone_press_ic',
    label: 'Prone intercrural',
    blurb:
      'Thigh gap from behind — needs hips angled; flat belly blocks the channel.',
    stanceIds: ['pronePress', 'proneBodyPress'],
    primaryFamily: 'intercrural',
    touchActionId: 'intercrural',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['intercrural', 'noChest'],
    requiresPresentation: { hipRaiseMin: HIP_RAISE_REAR_IC_MIN },
    slots: {
      hips: 'hips_intercrural',
      left: 'hand_hold_hip',
      right: 'hand_pin_wrist',
    },
  },

  // —— proneKneelRearOral (anus/perineum only — NOT vulva) ——
  {
    id: 'prone_oral_rim_prep',
    label: 'Prone rim prep',
    blurb: 'Anus/perineum spit prep on flat prone — vulva not presented.',
    stanceIds: ['proneKneelRearOral'],
    primaryFamily: 'prep',
    penetrateMode: 'oralGive',
    tags: ['prep', 'rearOnly', 'noChest'],
    slots: {
      mouth: 'mouth_rim_prep',
      left: 'hand_cheek_spread',
    },
  },
  {
    id: 'prone_oral_perineum',
    label: 'Prone perineum tongue',
    blurb: 'Perineum only while flat — hip-raise stance deferred for vulva.',
    stanceIds: ['proneKneelRearOral'],
    primaryFamily: 'oralGive',
    penetrateMode: 'oralGive',
    tags: ['prep', 'rearOnly', 'noChest'],
    slots: {
      mouth: 'mouth_perineum',
      left: 'hand_hold_hip',
    },
  },
  {
    id: 'prone_oral_surprise_digit',
    label: 'Prone lick then dig',
    blurb: 'Rim then sudden digital A — cold/cruel.',
    stanceIds: ['proneKneelRearOral'],
    primaryFamily: 'oralGive',
    penetrateMode: 'oralGive',
    tags: ['cruel', 'surpriseAnal', 'rearOnly', 'noChest'],
    slots: {
      mouth: 'mouth_rim_prep',
      left: 'hand_one_finger_rectum',
    },
  },
  /**
   * Prove-case for bodyPresentation.hipRaise01: vulva oral while prone only
   * when hips are raised (flat belly does not present the vulva).
   */
  {
    id: 'prone_oral_vulva_hip_raise',
    label: 'Prone vulva oral (hips raised)',
    blurb:
      'Tongue on vulva from behind — requires hips lifted while face-down. Locked out when flat.',
    stanceIds: ['proneKneelRearOral'],
    primaryFamily: 'oralGive',
    penetrateMode: 'oralGive',
    victimSex: 'F',
    tags: ['hungry', 'clitFocus'],
    requiresPresentation: { hipRaiseMin: HIP_RAISE_VULVA_ORAL_MIN },
    slots: {
      mouth: 'mouth_broad_tongue',
      left: 'hand_hold_hip',
      right: 'hand_thumb_clit',
    },
  },

  // —— proneBodyPress ——
  {
    id: 'prone_body_grind',
    label: 'Prone body grind',
    blurb:
      'Full-weight thigh grind; dual wrist pin — needs hips angled for the gap.',
    stanceIds: ['proneBodyPress'],
    primaryFamily: 'intercrural',
    touchActionId: 'intercrural',
    tags: ['grind', 'wristPin', 'noChest'],
    requiresPresentation: { hipRaiseMin: HIP_RAISE_REAR_IC_MIN },
    slots: {
      hips: 'hips_intercrural',
      left: 'hand_pin_wrist',
      right: 'hand_pin_wrist',
    },
  },
  {
    id: 'prone_body_cruel',
    label: 'Prone crush and take',
    blurb: 'Hard rear under full weight; hair + wrist.',
    stanceIds: ['proneBodyPress'],
    primaryFamily: 'penetrate',
    penetrateMode: 'anal',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['cruel', 'thrust', 'noChest'],
    slots: {
      hips: 'hips_thrust_hard',
      left: 'hand_hair_yank',
      right: 'hand_pin_wrist',
    },
  },

  // —— force oral (thin) ——
  {
    id: 'forceoral_hold_hair',
    label: 'Hold hair (force oral)',
    blurb: 'Oral take; hair; jaw brace.',
    stanceIds: ['supineKneelForceOral'],
    primaryFamily: 'oralTake',
    penetrateMode: 'oralTake',
    aggressorSex: 'M',
    tags: ['throatSoft'],
    slots: { left: 'hand_hair_yank', right: 'hand_brace' },
  },
  {
    id: 'forceoral_cruel_throat',
    label: 'Guide deep (cruel)',
    blurb: 'Oral take; hard hair; breast.',
    stanceIds: ['supineKneelForceOral'],
    primaryFamily: 'oralTake',
    penetrateMode: 'oralTake',
    aggressorSex: 'M',
    tags: ['cruel', 'throatSoft', 'breastTease'],
    slots: {
      left: 'hand_hair_yank',
      right: 'hand_breast_squeeze',
    },
  },
  {
    id: 'forceoral_tease_deny',
    label: 'Tip tease deny',
    blurb: 'Shallow oral take; hair only.',
    stanceIds: ['supineKneelForceOral'],
    primaryFamily: 'oralTake',
    penetrateMode: 'oralTake',
    aggressorSex: 'M',
    tags: ['teasing', 'deny'],
    slots: { left: 'hand_hair_yank' },
  },

  // —— sapphic F→F: supineBodyPress ——
  {
    id: 'press_kiss_fondle',
    label: 'Kiss + fondle',
    blurb: 'Kiss while squeezing breasts — body press.',
    stanceIds: ['supineBodyPress'],
    primaryFamily: 'touchBundle',
    touchActionId: 'kissLips',
    aggressorSex: 'F',
    victimSex: 'F',
    tags: ['gentle', 'kiss', 'breastTease'],
    slots: {
      mouth: 'mouth_kiss_lips',
      left: 'hand_breast_squeeze',
      right: 'hand_nipple_roll',
    },
  },
  {
    id: 'press_hungry_kiss_mons',
    label: 'Hungry kiss + mons',
    blurb: 'Deep kiss; palm mons; breast.',
    stanceIds: ['supineBodyPress'],
    primaryFamily: 'touchBundle',
    touchActionId: 'rubMons',
    aggressorSex: 'F',
    victimSex: 'F',
    tags: ['hungry', 'kiss', 'breastTease'],
    slots: {
      mouth: 'mouth_kiss_hungry',
      left: 'hand_breast_squeeze',
      right: 'hand_palm_mons',
    },
  },
  {
    id: 'press_digital_clit',
    label: 'Digital + clit',
    blurb: 'Two fingers vaginal; thumb clit; brace.',
    stanceIds: ['supineBodyPress'],
    primaryFamily: 'penetrate',
    penetrateMode: 'digitalVaginal',
    aggressorSex: 'F',
    victimSex: 'F',
    tags: ['hungry', 'digitalV', 'clitFocus'],
    slots: {
      left: 'hand_two_finger_vaginal',
      right: 'hand_thumb_clit',
    },
  },
  {
    id: 'press_mean_deny',
    label: 'Mean deny (press)',
    blurb: 'Pinch thigh; cover mons; wrist pin — no kiss.',
    stanceIds: ['supineBodyPress'],
    primaryFamily: 'touchBundle',
    touchActionId: 'rubMons',
    aggressorSex: 'F',
    victimSex: 'F',
    tags: ['cruel', 'deny', 'clitAvoid', 'wristPin'],
    slots: {
      left: 'hand_pinch_thigh',
      right: 'hand_cover_mons',
    },
  },

  // —— sapphic F→F: supineKneelTribadism ——
  {
    id: 'triba_steady_grind',
    label: 'Steady grind',
    blurb: 'Vulva grind; hip hold; breast.',
    stanceIds: ['supineKneelTribadism'],
    primaryFamily: 'tribadism',
    touchActionId: 'tribadism',
    aggressorSex: 'F',
    victimSex: 'F',
    tags: ['grind', 'tribadism', 'breastTease'],
    slots: {
      hips: 'hips_vulva_grind',
      left: 'hand_breast_squeeze',
      right: 'hand_hold_hip',
    },
    requiresPresentation: { thighOpenMin: THIGH_OPEN_TRIB_MIN },
  },
  {
    id: 'triba_clit_focus',
    label: 'Clit-focus grind',
    blurb: 'Clit-on-clit; thumb assist; hip.',
    stanceIds: ['supineKneelTribadism'],
    primaryFamily: 'tribadism',
    touchActionId: 'tribadism',
    aggressorSex: 'F',
    victimSex: 'F',
    tags: ['grind', 'clitFocus', 'tribadism'],
    slots: {
      hips: 'hips_vulva_clit_focus',
      left: 'hand_thumb_clit',
      right: 'hand_hold_hip',
    },
    requiresPresentation: { thighOpenMin: THIGH_OPEN_TRIB_MIN },
  },
  {
    id: 'triba_cruel_hard',
    label: 'Hard grind (cruel)',
    blurb: 'Forceful grind; hard buttock; wrist pin.',
    stanceIds: ['supineKneelTribadism'],
    primaryFamily: 'tribadism',
    touchActionId: 'tribadism',
    aggressorSex: 'F',
    victimSex: 'F',
    tags: ['cruel', 'grind', 'tribadism', 'wristPin'],
    slots: {
      hips: 'hips_vulva_grind_hard',
      left: 'hand_grip_buttock_hard',
      right: 'hand_pin_wrist',
    },
    requiresPresentation: { thighOpenMin: THIGH_OPEN_TRIB_MIN },
  },

  // —— sapphic F→F: supineFaceMountOral ——
  {
    id: 'facemount_ride_oral',
    label: 'Ride oral',
    blurb: 'Face-sit; breast reach; hip hold.',
    stanceIds: ['supineFaceMountOral'],
    primaryFamily: 'oralTake',
    penetrateMode: 'oralTake',
    aggressorSex: 'F',
    victimSex: 'F',
    tags: ['hungry', 'breastTease'],
    slots: {
      hips: 'hips_face_sit',
      left: 'hand_breast_squeeze',
      right: 'hand_hold_hip',
    },
  },
  {
    id: 'facemount_tease_deny',
    label: 'Hover deny',
    blurb: 'Light face press; cover own access — teasing deny.',
    stanceIds: ['supineFaceMountOral'],
    primaryFamily: 'oralTake',
    penetrateMode: 'oralTake',
    aggressorSex: 'F',
    victimSex: 'F',
    tags: ['teasing', 'deny'],
    slots: {
      hips: 'hips_face_sit',
      left: 'hand_cover_mons',
    },
  },
  {
    id: 'facemount_cruel_pin',
    label: 'Pin and ride',
    blurb: 'Face-sit; dual wrist pin.',
    stanceIds: ['supineFaceMountOral'],
    primaryFamily: 'oralTake',
    penetrateMode: 'oralTake',
    aggressorSex: 'F',
    victimSex: 'F',
    tags: ['cruel', 'wristPin'],
    slots: {
      hips: 'hips_face_sit',
      left: 'hand_pin_wrist',
      right: 'hand_pin_wrist',
    },
  },

  // —— F aggressor cunni (supine only; HK uses gated hk_oral_* like M) ——
  {
    id: 'ff_cunni_broad',
    label: 'Broad tongue (F)',
    blurb: 'F→F oral give; spread; idle thigh.',
    stanceIds: ['supineCunniLower'],
    primaryFamily: 'oralGive',
    penetrateMode: 'oralGive',
    aggressorSex: 'F',
    victimSex: 'F',
    tags: ['hungry'],
    requiresPresentation: { thighOpenMin: THIGH_OPEN_CUNNI_MIN },
    slots: {
      mouth: 'mouth_broad_tongue',
      left: 'hand_labia_spread',
      right: 'hand_idle_thigh',
    },
  },
  {
    id: 'ff_cunni_digital',
    label: 'Tongue + fingers (F)',
    blurb: 'F→F oral with digital V.',
    stanceIds: ['supineCunniLower'],
    primaryFamily: 'oralGive',
    penetrateMode: 'oralGive',
    aggressorSex: 'F',
    victimSex: 'F',
    tags: ['hungry', 'digitalV'],
    requiresPresentation: { thighOpenMin: THIGH_OPEN_CUNNI_MIN },
    slots: {
      mouth: 'mouth_broad_tongue',
      left: 'hand_two_finger_vaginal',
    },
  },

  // —— HK semirecumbent face-mount force oral (M or F; breast reach) ——
  {
    id: 'hk_forceoral_hair_breast',
    label: 'Hair + breast (HK force oral)',
    blurb: 'Semirecumbent oral take; hair; breast tease.',
    stanceIds: ['hkFaceMountOral'],
    primaryFamily: 'oralTake',
    penetrateMode: 'oralTake',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['throatSoft', 'breastTease'],
    slots: {
      left: 'hand_hair_yank',
      right: 'hand_breast_squeeze',
    },
  },
  {
    id: 'hk_forceoral_tease_deny',
    label: 'Tip tease (HK force oral)',
    blurb: 'Shallow oral take; nipple roll — teasing deny.',
    stanceIds: ['hkFaceMountOral'],
    primaryFamily: 'oralTake',
    penetrateMode: 'oralTake',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['teasing', 'deny', 'breastTease'],
    slots: {
      left: 'hand_hair_yank',
      right: 'hand_nipple_roll',
    },
  },
  {
    id: 'hk_forceoral_cruel',
    label: 'Guide deep (HK force oral)',
    blurb: 'Hard oral take; hair; breast squeeze.',
    stanceIds: ['hkFaceMountOral'],
    primaryFamily: 'oralTake',
    penetrateMode: 'oralTake',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['cruel', 'throatSoft', 'breastTease'],
    slots: {
      left: 'hand_hair_yank',
      right: 'hand_breast_squeeze',
    },
  },
  {
    id: 'hk_facemount_ride',
    label: 'Face press (HK)',
    blurb: 'Semirecumbent face-sit; breast reach; hip hold.',
    stanceIds: ['hkFaceMountOral'],
    primaryFamily: 'oralTake',
    penetrateMode: 'oralTake',
    aggressorSex: 'F',
    victimSex: 'F',
    tags: ['hungry', 'breastTease'],
    slots: {
      hips: 'hips_face_sit',
      left: 'hand_breast_squeeze',
      right: 'hand_hold_hip',
    },
  },
  {
    id: 'hk_facemount_tease',
    label: 'Hover deny (HK face)',
    blurb: 'Light face press; nipple tease — deny.',
    stanceIds: ['hkFaceMountOral'],
    primaryFamily: 'oralTake',
    penetrateMode: 'oralTake',
    aggressorSex: 'F',
    victimSex: 'F',
    tags: ['teasing', 'deny', 'breastTease'],
    slots: {
      hips: 'hips_face_sit_tease',
      left: 'hand_nipple_roll',
    },
  },
  {
    id: 'hk_facemount_cruel',
    label: 'Pin and press (HK face)',
    blurb: 'Face-sit; wrist pin; breast squeeze.',
    stanceIds: ['hkFaceMountOral'],
    primaryFamily: 'oralTake',
    penetrateMode: 'oralTake',
    aggressorSex: 'F',
    victimSex: 'F',
    tags: ['cruel', 'wristPin', 'breastTease'],
    slots: {
      hips: 'hips_face_sit',
      left: 'hand_pin_wrist',
      right: 'hand_breast_squeeze',
    },
  },

  // —— sixty-nine: M→F ——
  {
    id: 'sn_mf_mutual_eager',
    label: 'Mutual eager',
    blurb: 'Clit suck; oral receive; hip hold.',
    stanceIds: ['supineSixtyNine'],
    primaryFamily: 'sixtyNine',
    penetrateMode: 'oralGive',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['hungry', 'clitFocus', 'sixtyNine', 'mutualOral'],
    slots: {
      mouth: 'mouth_clit_suck_steady',
      hips: 'hips_oral_receive',
      right: 'hand_hold_hip',
    },
  },
  {
    id: 'sn_mf_broad_grind',
    label: 'Broad + shallow take',
    blurb: 'Broad tongue; shallow oral receive; buttock cup.',
    stanceIds: ['supineSixtyNine'],
    primaryFamily: 'sixtyNine',
    penetrateMode: 'oralGive',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['hungry', 'shallow', 'sixtyNine', 'mutualOral'],
    slots: {
      mouth: 'mouth_broad_tongue',
      hips: 'hips_oral_shallow',
      left: 'hand_cup_buttock',
    },
  },
  {
    id: 'sn_mf_deep_hungry',
    label: 'Deep mutual',
    blurb: 'Deep tongue; deep oral receive.',
    stanceIds: ['supineSixtyNine'],
    primaryFamily: 'sixtyNine',
    penetrateMode: 'oralGive',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['hungry', 'deepTongue', 'throatSoft', 'sixtyNine', 'mutualOral'],
    slots: {
      mouth: 'mouth_deep_tongue',
      hips: 'hips_oral_deep',
      left: 'hand_hold_hip',
    },
  },
  {
    id: 'sn_mf_mean_deny',
    label: 'Mean deny 69',
    blurb: 'Avoid clit; tip-only oral receive; pinch thigh.',
    stanceIds: ['supineSixtyNine'],
    primaryFamily: 'sixtyNine',
    penetrateMode: 'oralGive',
    aggressorSex: 'M',
    victimSex: 'F',
    tags: ['cruel', 'deny', 'clitAvoid', 'shallow', 'sixtyNine'],
    slots: {
      mouth: 'mouth_clit_avoid',
      hips: 'hips_oral_shallow',
      left: 'hand_pinch_thigh',
    },
  },

  // —— sixty-nine: F→F ——
  {
    id: 'sn_ff_mutual_eager',
    label: 'Mutual eager (FF)',
    blurb: 'Broad tongue; face sit; hip hold.',
    stanceIds: ['supineSixtyNine'],
    primaryFamily: 'sixtyNine',
    penetrateMode: 'oralGive',
    aggressorSex: 'F',
    victimSex: 'F',
    tags: ['hungry', 'sixtyNine', 'mutualOral'],
    slots: {
      mouth: 'mouth_broad_tongue',
      hips: 'hips_face_sit',
      right: 'hand_hold_hip',
    },
  },
  {
    id: 'sn_ff_clit_focus',
    label: 'Clit-focus 69',
    blurb: 'Steady clit suck; face sit; labia spread.',
    stanceIds: ['supineSixtyNine'],
    primaryFamily: 'sixtyNine',
    penetrateMode: 'oralGive',
    aggressorSex: 'F',
    victimSex: 'F',
    tags: ['hungry', 'clitFocus', 'sixtyNine', 'mutualOral'],
    slots: {
      mouth: 'mouth_clit_suck_steady',
      hips: 'hips_face_sit',
      left: 'hand_labia_spread',
    },
  },
  {
    id: 'sn_ff_hungry_deep',
    label: 'Deep mutual (FF)',
    blurb: 'Deep tongue; face sit; buttock grip.',
    stanceIds: ['supineSixtyNine'],
    primaryFamily: 'sixtyNine',
    penetrateMode: 'oralGive',
    aggressorSex: 'F',
    victimSex: 'F',
    tags: ['hungry', 'deepTongue', 'sixtyNine', 'mutualOral'],
    slots: {
      mouth: 'mouth_deep_tongue',
      hips: 'hips_face_sit',
      left: 'hand_cup_buttock',
    },
  },
  {
    id: 'sn_ff_mean_deny',
    label: 'Mean deny 69 (FF)',
    blurb: 'Avoid clit; hover face sit; pinch thigh.',
    stanceIds: ['supineSixtyNine'],
    primaryFamily: 'sixtyNine',
    penetrateMode: 'oralGive',
    aggressorSex: 'F',
    victimSex: 'F',
    tags: ['cruel', 'deny', 'clitAvoid', 'sixtyNine'],
    slots: {
      mouth: 'mouth_clit_avoid',
      hips: 'hips_face_sit_tease',
      left: 'hand_pinch_thigh',
    },
  },

  // —— sixty-nine: F→M ——
  {
    id: 'sn_fm_mutual_eager',
    label: 'Mutual eager (FM)',
    blurb: 'Shaft lick; face sit; hip hold.',
    stanceIds: ['supineSixtyNine'],
    primaryFamily: 'sixtyNine',
    penetrateMode: 'oralGive',
    aggressorSex: 'F',
    victimSex: 'M',
    tags: ['hungry', 'sixtyNine', 'mutualOral'],
    slots: {
      mouth: 'mouth_shaft_lick',
      hips: 'hips_face_sit',
      right: 'hand_hold_hip',
    },
  },
  {
    id: 'sn_fm_tip_focus',
    label: 'Tip-focus 69',
    blurb: 'Tip suck; hover face; brace.',
    stanceIds: ['supineSixtyNine'],
    primaryFamily: 'sixtyNine',
    penetrateMode: 'oralGive',
    aggressorSex: 'F',
    victimSex: 'M',
    tags: ['teasing', 'sixtyNine', 'mutualOral'],
    slots: {
      mouth: 'mouth_tip_suck',
      hips: 'hips_face_sit_tease',
      left: 'hand_brace',
    },
  },
  {
    id: 'sn_fm_deep_hungry',
    label: 'Deep mutual (FM)',
    blurb: 'Deep shaft; face sit; wrist pin.',
    stanceIds: ['supineSixtyNine'],
    primaryFamily: 'sixtyNine',
    penetrateMode: 'oralGive',
    aggressorSex: 'F',
    victimSex: 'M',
    tags: ['hungry', 'throatSoft', 'wristPin', 'sixtyNine', 'mutualOral'],
    slots: {
      mouth: 'mouth_shaft_deep',
      hips: 'hips_face_sit',
      left: 'hand_pin_wrist',
    },
  },
  {
    id: 'sn_fm_cruel_teeth',
    label: 'Mean teeth 69',
    blurb: 'Shaft teeth; face sit; hard buttock.',
    stanceIds: ['supineSixtyNine'],
    primaryFamily: 'sixtyNine',
    penetrateMode: 'oralGive',
    aggressorSex: 'F',
    victimSex: 'M',
    tags: ['cruel', 'teeth', 'sixtyNine'],
    slots: {
      mouth: 'mouth_shaft_teeth',
      hips: 'hips_face_sit',
      left: 'hand_grip_buttock_hard',
    },
  },

  // —— F→M sheathe: supineMountFacing ——
  {
    id: 'sheathe_steady_ride',
    label: 'Steady ride',
    blurb: 'Sheathe bounce; brace; hip.',
    stanceIds: ['supineMountFacing'],
    primaryFamily: 'penetrate',
    penetrateMode: 'sheathe',
    aggressorSex: 'F',
    victimSex: 'M',
    tags: ['thrust', 'sheathe'],
    slots: {
      hips: 'hips_sheathe_steady',
      left: 'hand_brace',
      right: 'hand_hold_hip',
    },
  },
  {
    id: 'sheathe_grind_kiss',
    label: 'Grind + kiss',
    blurb: 'Seated grind; hungry kiss; breast.',
    stanceIds: ['supineMountFacing'],
    primaryFamily: 'penetrate',
    penetrateMode: 'sheathe',
    aggressorSex: 'F',
    victimSex: 'M',
    tags: ['grind', 'kiss', 'breastTease', 'sheathe'],
    slots: {
      hips: 'hips_sheathe_grind',
      mouth: 'mouth_kiss_hungry',
      left: 'hand_breast_squeeze',
    },
  },
  {
    id: 'sheathe_breast_tease',
    label: 'Breast-tease ride',
    blurb: 'Steady sheathe; both breasts.',
    stanceIds: ['supineMountFacing'],
    primaryFamily: 'penetrate',
    penetrateMode: 'sheathe',
    aggressorSex: 'F',
    victimSex: 'M',
    tags: ['thrust', 'breastTease', 'sheathe'],
    slots: {
      hips: 'hips_sheathe_steady',
      left: 'hand_breast_squeeze',
      right: 'hand_nipple_roll',
    },
  },
  {
    id: 'sheathe_shallow_tease',
    label: 'Shallow tease',
    blurb: 'Tip only; kiss; mons palm on self/his.',
    stanceIds: ['supineMountFacing'],
    primaryFamily: 'penetrate',
    penetrateMode: 'sheathe',
    aggressorSex: 'F',
    victimSex: 'M',
    tags: ['teasing', 'shallow', 'kiss', 'sheathe'],
    slots: {
      hips: 'hips_sheathe_shallow',
      mouth: 'mouth_kiss_lips',
      right: 'hand_palm_mons',
    },
  },
  {
    id: 'sheathe_wrist_pin',
    label: 'Wrist-pin ride',
    blurb: 'Sheathe; pin both wrists.',
    stanceIds: ['supineMountFacing'],
    primaryFamily: 'penetrate',
    penetrateMode: 'sheathe',
    aggressorSex: 'F',
    victimSex: 'M',
    tags: ['thrust', 'wristPin', 'sheathe'],
    slots: {
      hips: 'hips_sheathe_steady',
      left: 'hand_pin_wrist',
      right: 'hand_pin_wrist',
    },
  },
  {
    id: 'sheathe_cruel_hard',
    label: 'Hard ride (cruel)',
    blurb: 'Hard sheathe; throat soft; wrist pin.',
    stanceIds: ['supineMountFacing'],
    primaryFamily: 'penetrate',
    penetrateMode: 'sheathe',
    aggressorSex: 'F',
    victimSex: 'M',
    tags: ['cruel', 'thrust', 'throatSoft', 'wristPin', 'sheathe'],
    slots: {
      hips: 'hips_sheathe_hard',
      left: 'hand_pin_wrist',
      right: 'hand_throat_soft',
    },
  },
  {
    id: 'sheathe_anal_ride',
    label: 'Anal sheathe',
    blurb: 'Take him anally; hip hold; brace.',
    stanceIds: ['supineMountFacing'],
    primaryFamily: 'penetrate',
    penetrateMode: 'sheathe',
    aggressorSex: 'F',
    victimSex: 'M',
    tags: ['thrust', 'rearOnly', 'sheathe'],
    slots: {
      hips: 'hips_sheathe_anal',
      left: 'hand_brace',
      right: 'hand_hold_hip',
    },
  },
  {
    id: 'sheathe_anal_cruel',
    label: 'Hard anal sheathe',
    blurb: 'Forceful anal sheathe; wrist pin; hair.',
    stanceIds: ['supineMountFacing'],
    primaryFamily: 'penetrate',
    penetrateMode: 'sheathe',
    aggressorSex: 'F',
    victimSex: 'M',
    tags: ['cruel', 'thrust', 'rearOnly', 'wristPin', 'sheathe'],
    slots: {
      hips: 'hips_sheathe_anal',
      left: 'hand_pin_wrist',
      right: 'hand_hair_yank',
    },
  },
] as const;

const STYLE_BY_ID = Object.fromEntries(
  COMBAT_APPROACH_STYLES.map((s) => [s.id, s])
) as Record<string, CombatApproachStyleStub>;

export function combatApproachStyle(
  id: string
): CombatApproachStyleStub | undefined {
  return STYLE_BY_ID[id] ?? labCustomApproachStyle(id);
}

function sexOk(gate: Sex | 'any' | undefined, sex: Sex): boolean {
  return gate == null || gate === 'any' || gate === sex;
}

function styleMatchesListFilter(
  s: CombatApproachStyleStub,
  input: {
    stanceId: AggressorRelativeStanceId;
    aggressorSex: Sex;
    victimSex: Sex;
    bodyPresentation?: CombatLewdBodyPresentation | null;
    requireTags?: readonly CombatApproachTag[];
  }
): boolean {
  if (!s.stanceIds.includes(input.stanceId)) return false;
  if (!sexOk(s.aggressorSex, input.aggressorSex)) return false;
  if (!sexOk(s.victimSex, input.victimSex)) return false;
  // Omitted bodyPresentation = catalog browse (no presentation gate).
  // Session / Stage always pass presentation (incl. default shut).
  if (
    input.bodyPresentation !== undefined &&
    !presentationMeetsRequires(input.bodyPresentation, s.requiresPresentation)
  ) {
    return false;
  }
  if (input.requireTags?.length) {
    for (const t of input.requireTags) {
      if (!s.tags.includes(t)) return false;
    }
  }
  return true;
}

/** Styles legal for this stance + sex pair (+ optional body presentation). */
export function listCombatApproachStyles(input: {
  stanceId: AggressorRelativeStanceId;
  aggressorSex: Sex;
  victimSex: Sex;
  /** Session overlay; omit = treat as flat defaults (hipRaise 0). */
  bodyPresentation?: CombatLewdBodyPresentation | null;
  /** If set, require all of these tags (e.g. ['cruel']). */
  requireTags?: readonly CombatApproachTag[];
  /** Include Lab custom styles (default true). */
  includeLabCustom?: boolean;
}): CombatApproachStyleStub[] {
  const authored = COMBAT_APPROACH_STYLES.filter((s) =>
    styleMatchesListFilter(s, input)
  );
  if (input.includeLabCustom === false) return [...authored];
  const customs = listLabCustomApproachStyles().filter((s) =>
    styleMatchesListFilter(s, input)
  );
  return [...authored, ...customs];
}

/** Resolve slot prongs for Lab / future expand. */
export function resolveApproachStyleSlots(styleId: string): {
  style: CombatApproachStyleStub;
  prongs: CombatApproachProngStub[];
} | null {
  const style = combatApproachStyle(styleId);
  if (!style) return null;
  const ids = [
    style.slots.mouth,
    style.slots.left,
    style.slots.right,
    style.slots.hips,
  ].filter(Boolean) as string[];
  const prongs = ids
    .map((id) => combatApproachProng(id))
    .filter((p): p is CombatApproachProngStub => !!p);
  return { style, prongs };
}

/**
 * Expand a named style into concurrent LewdChannels (capped by maxChannels /
 * attention budget — drop lowest-attention prong loci first).
 */
export function expandCombatApproachStyle(input: {
  styleId: string;
  intensity: number;
}): {
  style: CombatApproachStyleStub;
  channels: LewdChannel[];
  droppedLoci: number;
  note: string;
} | null {
  const resolved = resolveApproachStyleSlots(input.styleId);
  if (!resolved) return null;
  const intensity = Math.max(1, Math.min(10, Math.round(input.intensity)));
  const loci: { locus: CombatApproachLocusStub; attentionCost: number }[] = [];
  for (const prong of resolved.prongs) {
    for (const locus of prong.loci) {
      loci.push({
        locus,
        attentionCost:
          prong.attentionCost || attentionCostForActorPart(locus.actorPart),
      });
    }
  }
  // Prefer keeping higher-attention (primary) loci when capping.
  loci.sort((a, b) => b.attentionCost - a.attentionCost);

  const channels: LewdChannel[] = [];
  let droppedLoci = 0;
  for (const row of loci) {
    if (channels.length >= T.channels.maxChannels) {
      droppedLoci += 1;
      continue;
    }
    const candidate: LewdChannel = {
      actorPart: row.locus.actorPart,
      actionId: row.locus.actionId,
      targetPart: row.locus.targetPart,
      intensity: row.locus.intensity ?? intensity,
      source: 'npc',
    };
    const next = [...channels, candidate];
    if (totalAttentionCost(next) > T.channels.attentionBudget + 1e-6) {
      droppedLoci += 1;
      continue;
    }
    channels.push(candidate);
  }

  const slotBits = [
    resolved.style.slots.mouth && 'mouth',
    resolved.style.slots.hips && 'hips',
    resolved.style.slots.left && 'L',
    resolved.style.slots.right && 'R',
  ].filter(Boolean);
  const note =
    `approach ${resolved.style.id} · ${channels.length} ch` +
    (slotBits.length ? ` [${slotBits.join('+')}]` : '') +
    (droppedLoci ? ` · dropped ${droppedLoci}` : '');

  return { style: resolved.style, channels, droppedLoci, note };
}

/**
 * Map an approach pending intent to the touch/penetrate beat shape the
 * encounter stim / dry-tax path already understands.
 */
export function approachIntentAsBeatIntent(
  intent: Extract<CombatLewdPendingIntent, { family: 'approach' }>
): Extract<CombatLewdPendingIntent, { family: 'touch' | 'penetrate' }> {
  const style = combatApproachStyle(intent.styleId);
  const base = {
    label: intent.label,
    intensity: intent.intensity,
    durationSeconds: intent.durationSeconds,
    costSeconds: intent.costSeconds,
  };
  if (!style) {
    return {
      family: 'touch',
      tool: 'hands',
      actionId: 'rubMons',
      ...base,
    };
  }
  if (
    style.primaryFamily === 'penetrate' ||
    style.primaryFamily === 'oralGive' ||
    style.primaryFamily === 'oralTake' ||
    style.primaryFamily === 'prep' ||
    style.primaryFamily === 'sixtyNine'
  ) {
    const mode =
      style.penetrateMode ??
      (style.primaryFamily === 'oralTake'
        ? 'oralTake'
        : style.primaryFamily === 'oralGive' ||
            style.primaryFamily === 'prep' ||
            style.primaryFamily === 'sixtyNine'
          ? 'oralGive'
          : 'vaginal');
    return { family: 'penetrate', mode, ...base };
  }
  if (style.primaryFamily === 'intercrural') {
    return {
      family: 'touch',
      tool: 'penis',
      actionId: style.touchActionId ?? 'intercrural',
      ...base,
    };
  }
  if (style.primaryFamily === 'tribadism') {
    return {
      family: 'touch',
      tool: 'vulva',
      actionId: style.touchActionId ?? 'tribadism',
      ...base,
    };
  }
  if (style.primaryFamily === 'touchBundle') {
    const actionId = style.touchActionId ?? 'rubMons';
    const tool: CombatLewdTouchTool =
      actionId === 'kissLips' || actionId === 'kissNeck' || actionId === 'lickNipple'
        ? 'mouth'
        : 'hands';
    return { family: 'touch', tool, actionId, ...base };
  }
  const tool: CombatLewdTouchTool =
    style.touchActionId === 'intercrural' ||
    style.touchActionId === 'mammaryIntercourse'
      ? 'penis'
      : style.touchActionId === 'tribadism'
        ? 'vulva'
        : 'hands';
  return {
    family: 'touch',
    tool,
    actionId: style.touchActionId ?? 'rubMons',
    ...base,
  };
}

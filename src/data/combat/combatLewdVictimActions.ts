/**
 * Facing- / posture-gated victim defend / attack catalogs for mid-combat lewd.
 * Hit defend choices live in combatLewdHitDefend (ward / cover / twist / brace).
 * Attack options and selectable targets depend on relative position + sex gates.
 */
import type { BodyPartId, Sex } from '../../types/characters';
import type { ForcedPostureIntent } from '../../utils/combat/forcePosture';
import {
  hkArmsSupporting,
  hkKneesTogether,
  type CombatLewdBodyPresentation,
} from '../../utils/combat/combatLewdBodyPresentation';
import {
  stanceIsHkRearRelative,
  type AggressorRelativeStanceId,
} from './combatLewdAggressorStances';
import {
  presentationFacingForIntent,
  SHIFT_POSE_BAND,
} from './combatLewdActions';
import type { VictimHitDefendId } from '../../utils/combat/combatLewdHitDefend';

/** Hit-defend ids (ward / cover / lookBack / twistAway / brace). */
export type VictimDefendId = VictimHitDefendId;

/**
 * Victim strike kinds. Hand strikes are sex-gated on front poses
 * (♂ punch; ♀ slap/scratch) until a future close-combat training flag.
 */
export type VictimAttackId =
  | 'punch'
  | 'slap'
  | 'scratch'
  | 'knee'
  | 'kick'
  | 'headbutt'
  | 'rearElbow'
  | 'muleKick'
  | 'biteGenital';

/** Selectable / resolved strike loci for victim attacks. */
export type VictimAttackTargetId =
  | 'face'
  | 'neck'
  | 'shoulders'
  | 'chest'
  | 'stomach'
  | 'groin'
  | 'thigh'
  | 'knee'
  | 'shin'
  | 'calf'
  | 'elbowHigh'
  | 'elbowLow';

export interface VictimDefendInfo {
  id: VictimDefendId;
  label: string;
  blurb: string;
  /** Lab success chance before prowess adjust (ward / cover). */
  baseSuccess01: number;
}

export interface VictimAttackInfo {
  id: VictimAttackId;
  label: string;
  blurb: string;
  baseSuccess01: number;
  /**
   * Selectable targets. Empty → no picker; resolve uses `autoResolve`.
   */
  selectableTargets: VictimAttackTargetId[];
  /**
   * When the victim cannot pick (rear / auto strikes), how to resolve the locus.
   */
  autoResolve?:
    | { kind: 'fixed'; target: VictimAttackTargetId }
    | { kind: 'randomFace' }
    | { kind: 'randomLowerLeg' }
    | { kind: 'elbowBand'; band: 'high' | 'low' };
  /** Base wound fraction applied to the resolved body part when dealsWound. */
  woundDamage: number;
  dealsWound: boolean;
  /** @deprecated Prefer woundDamage on the resolved part — kept for old face-only callers. */
  faceDamage: number;
}

export type VictimPresentationBucket = 'front' | 'rear' | 'ground';

export type AggressorMountStyle = 'mounted' | 'laying';

export function victimPresentationBucket(
  intent: ForcedPostureIntent
): VictimPresentationBucket {
  const band = SHIFT_POSE_BAND[intent];
  if (band <= 0) return 'ground';
  return presentationFacingForIntent(intent) === 'rear' ? 'rear' : 'front';
}

/** Default pin-supine mount style from aggressor sex (♀ mounted, ♂ laying). */
export function defaultAggressorMount(
  aggressorSex: Sex,
  _victimSex?: Sex
): AggressorMountStyle {
  return aggressorSex === 'F' ? 'mounted' : 'laying';
}

/** @deprecated Prefer listVictimHitDefendChoices — kept for NPC weight baselines. */
const FRONT_DEFEND: VictimDefendInfo[] = [
  {
    id: 'wardOffBlow',
    label: 'Ward off blow',
    blurb: 'Meet the blow with a free hand.',
    baseSuccess01: 0.55,
  },
  {
    id: 'cover',
    label: 'Cover',
    blurb: 'Shield the telegraphed area.',
    baseSuccess01: 0.52,
  },
  {
    id: 'twistAway',
    label: 'Twist away',
    blurb: 'Wrench aside via struggle QTE.',
    baseSuccess01: 0.48,
  },
  {
    id: 'brace',
    label: 'Brace',
    blurb: 'Tense for the blow.',
    baseSuccess01: 1,
  },
];

const REAR_DEFEND: VictimDefendInfo[] = [
  {
    id: 'lookBack',
    label: 'Look back',
    blurb: 'Glimpse the strike line.',
    baseSuccess01: 0.5,
  },
  {
    id: 'cover',
    label: 'Cover',
    blurb: 'Guess-cover head, backside, or groin.',
    baseSuccess01: 0.42,
  },
  {
    id: 'twistAway',
    label: 'Twist away',
    blurb: 'Wrench aside via struggle QTE.',
    baseSuccess01: 0.48,
  },
  {
    id: 'brace',
    label: 'Brace',
    blurb: 'Tense for the blow.',
    baseSuccess01: 1,
  },
];

const GROUND_DEFEND: VictimDefendInfo[] = REAR_DEFEND;

const UPPER_BODY_TARGETS: VictimAttackTargetId[] = [
  'face',
  'neck',
  'shoulders',
  'chest',
  'stomach',
];

const CHEST_TO_KNEE_TARGETS: VictimAttackTargetId[] = [
  'chest',
  'stomach',
  'groin',
  'thigh',
  'knee',
];

const LOWER_BODY_TARGETS: VictimAttackTargetId[] = [
  'groin',
  'thigh',
  'knee',
  'shin',
  'calf',
];

const LOWER_LEG_TARGETS: VictimAttackTargetId[] = ['knee', 'shin', 'calf'];

function handStrikeAttacks(
  victimSex: Sex,
  targets: VictimAttackTargetId[],
  opts?: { closeCombat?: boolean }
): VictimAttackInfo[] {
  const close = !!opts?.closeCombat;
  const out: VictimAttackInfo[] = [];
  // ♂ punch; ♀ slap + scratch. Future close-combat training unlocks punch for ♀.
  if (victimSex === 'M' || close) {
    out.push({
      id: 'punch',
      label: 'Punch',
      blurb: 'Fist at the assailant.',
      baseSuccess01: 0.42,
      selectableTargets: targets,
      woundDamage: 0.05,
      dealsWound: true,
      faceDamage: 0.05,
    });
  }
  if (victimSex === 'F' || close) {
    out.push({
      id: 'slap',
      label: 'Slap',
      blurb: 'Open-hand sting.',
      baseSuccess01: 0.44,
      selectableTargets: targets,
      woundDamage: 0,
      dealsWound: false,
      faceDamage: 0.02,
    });
    out.push({
      id: 'scratch',
      label: 'Scratch',
      blurb: 'Rake nails across skin.',
      baseSuccess01: 0.4,
      selectableTargets: targets,
      woundDamage: 0.025,
      dealsWound: true,
      faceDamage: 0.03,
    });
  }
  return out;
}

export interface ListVictimAttackOptionsInput {
  intent: ForcedPostureIntent;
  victimSex: Sex;
  aggressorSex: Sex;
  /** pinSupine only — mounted vs laying-on-top. */
  aggressorMount?: AggressorMountStyle;
  /** Oral postures — bite when ♂ aggressor penis is exposed. */
  aggressorPenisExposed?: boolean;
  /**
   * Future: close-combat training unlocks punch for women.
   * Unused until the flag exists on units.
   */
  closeCombat?: boolean;
  /**
   * HK presentation — elbows while arms still support; mule-kick while knees together.
   * Omit / default zeros = hollow closed (both strikes available when rear-relative).
   */
  bodyPresentation?: CombatLewdBodyPresentation | null;
  /**
   * HK aggressor stance — mule-kick only while aggressor is behind
   * (mounting / kneel-behind). Face-mount is in front.
   */
  aggressorStance?: AggressorRelativeStanceId | null;
}

/**
 * Relative-position attack menu.
 * Hands & knees: elbows while still on her arms; mule-kick while knees together
 * and the aggressor is behind.
 */
export function listVictimAttackOptions(
  input: ListVictimAttackOptionsInput
): VictimAttackInfo[] {
  const {
    intent,
    victimSex,
    aggressorSex,
    aggressorMount = 'laying',
    aggressorPenisExposed = false,
    closeCombat = false,
    bodyPresentation = null,
    aggressorStance = null,
  } = input;

  if (intent === 'handsKneesRear') {
    const armsSupporting = hkArmsSupporting(bodyPresentation);
    const kneesTogether = hkKneesTogether(bodyPresentation);
    // Null stance → assume rear (seed default mounting); face-mount is front.
    const aggressorBehind =
      aggressorStance == null || stanceIsHkRearRelative(aggressorStance);

    const out: VictimAttackInfo[] = [];
    if (armsSupporting) {
      out.push({
        id: 'rearElbow',
        label: 'Elbow',
        blurb:
          'Elbow back while still on her arms — high (toward face) or low (torso). Chest-down open unloads the arms and bars this.',
        baseSuccess01: 0.34,
        selectableTargets: ['elbowHigh', 'elbowLow'],
        woundDamage: 0.04,
        dealsWound: true,
        faceDamage: 0.035,
      });
    }
    if (kneesTogether && aggressorBehind) {
      out.push({
        id: 'muleKick',
        label: 'Mule kick',
        blurb:
          'Kick backward into knees and below while knees are still together. Knees-wide open bars this.',
        baseSuccess01: 0.34,
        selectableTargets: [],
        autoResolve: { kind: 'randomLowerLeg' },
        woundDamage: 0.08,
        dealsWound: true,
        faceDamage: 0.03,
      });
    }
    return out;
  }

  if (intent === 'standingPinRear') {
    return [
      {
        id: 'rearElbow',
        label: 'Elbow',
        blurb: 'Elbow back — high (toward face) or low (torso above the waist).',
        baseSuccess01: 0.36,
        selectableTargets: ['elbowHigh', 'elbowLow'],
        woundDamage: 0.04,
        dealsWound: true,
        faceDamage: 0.035,
      },
      {
        id: 'headbutt',
        label: 'Headbutt',
        blurb: 'Snap the back of the head into their face.',
        baseSuccess01: 0.33,
        selectableTargets: [],
        autoResolve: { kind: 'randomFace' },
        woundDamage: 0.06,
        dealsWound: true,
        faceDamage: 0.06,
      },
      {
        id: 'muleKick',
        label: 'Mule kick',
        blurb: 'Kick backward into knees and below.',
        baseSuccess01: 0.34,
        selectableTargets: [],
        autoResolve: { kind: 'randomLowerLeg' },
        woundDamage: 0.08,
        dealsWound: true,
        faceDamage: 0.03,
      },
    ];
  }

  if (intent === 'pinProne') {
    return [
      {
        id: 'headbutt',
        label: 'Headbutt',
        blurb: 'Drive the head back into their face.',
        baseSuccess01: 0.3,
        selectableTargets: [],
        autoResolve: { kind: 'randomFace' },
        woundDamage: 0.055,
        dealsWound: true,
        faceDamage: 0.055,
      },
    ];
  }

  if (intent === 'standingPinFront') {
    return [
      ...handStrikeAttacks(victimSex, UPPER_BODY_TARGETS, { closeCombat }),
      {
        id: 'knee',
        label: 'Knee',
        blurb: 'Drive a knee into the groin.',
        baseSuccess01: 0.38,
        selectableTargets: ['groin'],
        woundDamage: 0.07,
        dealsWound: true,
        faceDamage: 0.04,
      },
      {
        id: 'kick',
        label: 'Kick',
        blurb: 'Kick the lower legs.',
        baseSuccess01: 0.36,
        selectableTargets: LOWER_LEG_TARGETS,
        woundDamage: 0.08,
        dealsWound: true,
        faceDamage: 0.03,
      },
    ];
  }

  if (intent === 'kneelingOral') {
    const out = handStrikeAttacks(victimSex, CHEST_TO_KNEE_TARGETS, {
      closeCombat,
    });
    if (aggressorSex === 'M' && aggressorPenisExposed) {
      out.push({
        id: 'biteGenital',
        label: 'Bite',
        blurb: 'Bite the exposed penis.',
        baseSuccess01: 0.4,
        selectableTargets: ['groin'],
        woundDamage: 0.09,
        dealsWound: true,
        faceDamage: 0,
      });
    }
    return out;
  }

  if (intent === 'seatedOral') {
    const out = handStrikeAttacks(victimSex, LOWER_BODY_TARGETS, {
      closeCombat,
    });
    if (aggressorSex === 'M' && aggressorPenisExposed) {
      out.push({
        id: 'biteGenital',
        label: 'Bite',
        blurb: 'Bite the exposed penis.',
        baseSuccess01: 0.42,
        selectableTargets: ['groin'],
        woundDamage: 0.1,
        dealsWound: true,
        faceDamage: 0,
      });
    }
    return out;
  }

  if (intent === 'pinSupine') {
    if (aggressorMount === 'mounted') {
      return handStrikeAttacks(victimSex, UPPER_BODY_TARGETS, { closeCombat });
    }
    // Laying-on-top: only knee or headbutt.
    return [
      {
        id: 'knee',
        label: 'Knee',
        blurb: 'Drive a knee up into the body on top.',
        baseSuccess01: 0.32,
        selectableTargets: ['groin', 'stomach', 'chest'],
        woundDamage: 0.06,
        dealsWound: true,
        faceDamage: 0.025,
      },
      {
        id: 'headbutt',
        label: 'Headbutt',
        blurb: 'Snap the head up into their face.',
        baseSuccess01: 0.3,
        selectableTargets: [],
        autoResolve: { kind: 'randomFace' },
        woundDamage: 0.055,
        dealsWound: true,
        faceDamage: 0.055,
      },
    ];
  }

  return [];
}

/**
 * Compatibility wrapper — posture-only, assumes ♀ victim / ♂ aggressor / laying.
 * Prefer `listVictimAttackOptions` with live fighters.
 */
export function victimAttackOptions(
  intent: ForcedPostureIntent
): VictimAttackInfo[] {
  return listVictimAttackOptions({
    intent,
    victimSex: 'F',
    aggressorSex: 'M',
    aggressorMount: 'laying',
    aggressorPenisExposed: false,
  });
}

export function victimDefendOptions(
  intent: ForcedPostureIntent
): VictimDefendInfo[] {
  const bucket = victimPresentationBucket(intent);
  if (bucket === 'ground') return GROUND_DEFEND;
  if (bucket === 'rear') return REAR_DEFEND;
  return FRONT_DEFEND;
}

export const VICTIM_ATTACK_TARGET_LABELS: Record<VictimAttackTargetId, string> =
  {
    face: 'Face',
    neck: 'Neck',
    shoulders: 'Shoulders',
    chest: 'Chest',
    stomach: 'Stomach',
    groin: 'Groin',
    thigh: 'Thigh',
    knee: 'Knee',
    shin: 'Shin',
    calf: 'Calf',
    elbowHigh: 'High (toward face)',
    elbowLow: 'Low (torso)',
  };

/** Map a victim attack target id to itemized body-part damage loci. */
export function bodyPartsForVictimAttackTarget(
  target: VictimAttackTargetId,
  rng: () => number = Math.random
): BodyPartId[] {
  switch (target) {
    case 'face':
      return pickRandomFaceParts(rng);
    case 'neck':
      return ['neck'];
    case 'shoulders':
      return rng() < 0.5 ? ['shoulderLeft'] : ['shoulderRight'];
    case 'chest':
      return rng() < 0.5 ? ['chestLeft'] : ['chestRight'];
    case 'stomach':
      return rng() < 0.5 ? ['stomachUpper'] : ['stomachLower'];
    case 'groin':
      return ['groin'];
    case 'thigh':
      return rng() < 0.5 ? ['thighOuterLeft'] : ['thighOuterRight'];
    case 'knee':
      return rng() < 0.5 ? ['kneeLeft'] : ['kneeRight'];
    case 'shin':
    case 'calf':
      return rng() < 0.5 ? ['lowerLegLeft'] : ['lowerLegRight'];
    case 'elbowHigh': {
      // High chance aimed toward face.
      const roll = rng();
      if (roll < 0.62) return pickRandomFaceParts(rng);
      if (roll < 0.82) return ['neck'];
      return rng() < 0.5 ? ['shoulderLeft'] : ['shoulderRight'];
    }
    case 'elbowLow': {
      const roll = rng();
      if (roll < 0.4) return rng() < 0.5 ? ['chestLeft'] : ['chestRight'];
      if (roll < 0.75) return rng() < 0.5 ? ['stomachUpper'] : ['stomachLower'];
      return rng() < 0.5 ? ['obliqueLeft'] : ['obliqueRight'];
    }
  }
}

const FACE_DAMAGE_PARTS: BodyPartId[] = [
  'face',
  'eyeLeft',
  'eyeRight',
  'earLeft',
  'earRight',
];

export function pickRandomFaceParts(
  rng: () => number = Math.random
): BodyPartId[] {
  const i = Math.floor(rng() * FACE_DAMAGE_PARTS.length);
  return [FACE_DAMAGE_PARTS[i]!];
}

export function pickRandomLowerLegParts(
  rng: () => number = Math.random
): BodyPartId[] {
  const pool: BodyPartId[] = [
    'kneeLeft',
    'kneeRight',
    'lowerLegLeft',
    'lowerLegRight',
    'footLeft',
    'footRight',
  ];
  const i = Math.floor(rng() * pool.length);
  return [pool[i]!];
}

/**
 * Resolve the concrete body parts for an attack option + optional player pick.
 */
export function resolveVictimAttackBodyParts(input: {
  info: VictimAttackInfo;
  chosenTarget?: VictimAttackTargetId;
  rng?: () => number;
}): { target: VictimAttackTargetId; parts: BodyPartId[] } {
  const rng = input.rng ?? Math.random;
  const selectable = input.info.selectableTargets;
  let target: VictimAttackTargetId;

  if (selectable.length > 0) {
    if (input.chosenTarget && selectable.includes(input.chosenTarget)) {
      target = input.chosenTarget;
    } else {
      target = selectable[0]!;
    }
  } else if (input.info.autoResolve?.kind === 'randomFace') {
    return { target: 'face', parts: pickRandomFaceParts(rng) };
  } else if (input.info.autoResolve?.kind === 'randomLowerLeg') {
    return { target: 'knee', parts: pickRandomLowerLegParts(rng) };
  } else if (input.info.autoResolve?.kind === 'fixed') {
    target = input.info.autoResolve.target;
  } else if (input.info.autoResolve?.kind === 'elbowBand') {
    target =
      input.info.autoResolve.band === 'high' ? 'elbowHigh' : 'elbowLow';
  } else {
    target = 'chest';
  }

  return { target, parts: bodyPartsForVictimAttackTarget(target, rng) };
}

export type VictimOptionId =
  | 'defend'
  | 'attack'
  | 'struggle'
  | 'resist'
  /** Touch / prep graded Respond-to submenu (replaces binary Resist). */
  | 'respond'
  | 'doNothing'
  | 'accommodate'
  | 'influence';

export interface VictimOptionAvailability {
  id: VictimOptionId;
  available: boolean;
  reason?: string;
  /** Do-nothing flavor when available. */
  doNothingFlavor?: 'exhausted' | 'afraid' | 'lostWill';
}

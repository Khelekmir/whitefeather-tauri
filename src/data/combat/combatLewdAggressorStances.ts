/**
 * Aggressor relative stance — pose of the aggressor relative to a fixed
 * victim ForcedPostureIntent (handsKneesRear / pinSupine in v1).
 *
 * Distinct from victim Shift position. Stance changes use family 'shiftStance'.
 */
import type { ForcedPostureIntent } from '../../utils/combat/forcePosture';
import type { Sex } from '../../types/characters';
import { COMBAT_TUNING } from '../../utils/combat/combatTuning';

export type AggressorRelativeStanceId =
  | 'hkMounting'
  | 'hkKneelBehindOral'
  /**
   * Semirecumbent / in-front forced oral on hands & knees.
   * Locks victim out of chest-down open (head must stay raised for oral).
   * Breast / chest reach available. M→M deferred.
   */
  | 'hkFaceMountOral'
  | 'supineMissionary'
  | 'supineCunniLower'
  | 'supineKneelForceOral'
  | 'supineMountFacing'
  | 'supineBodyPress'
  | 'supineKneelTribadism'
  | 'supineFaceMountOral'
  /** Mutual oral — heads toward crotches (M↔F / F→F; M→M deferred). */
  | 'supineSixtyNine'
  /** Flat on a face-down victim — penetrative press; no chest reach. */
  | 'pronePress'
  /** Kneeling over prone for rear oral / anal prep (not vulva unless hips raised later). */
  | 'proneKneelRearOral'
  /** Full-weight dorsal press — IC / shallow; wrists; still no chest. */
  | 'proneBodyPress';

export type StanceTouchReach =
  | 'fullFaceToFace'
  | 'breastAndBelow'
  | 'rearPelvic'
  | 'faceMountReach'
  | 'upperForceOral'
  /**
   * Mutual oral (sixty-nine): buttocks, hips, thighs, genitals at the mouth.
   * No face/neck kiss; chest mostly out of easy reach.
   */
  | 'sixtyNineMutual'
  /**
   * Flat prone dorsal: buttocks, hips, back, rear genital / thigh gap.
   * No breast/chest, no face/neck — unlike hands-and-knees rear reach.
   */
  | 'proneDorsal';

export type StanceAllow = {
  penetrate: boolean;
  oralGive: boolean;
  oralTake: boolean;
  prepOral: boolean;
  kissFace: boolean;
  touchReach: StanceTouchReach;
};

export type AggressorStanceInfo = {
  id: AggressorRelativeStanceId;
  label: string;
  blurb: string;
  victimIntent: ForcedPostureIntent;
  aggressorSex: Sex | 'any';
  victimSex: Sex | 'any';
  allow: StanceAllow;
  /** Maps into legacy victim-attack mount gates. */
  legacyMount: 'mounted' | 'laying';
};

export const AGGRESSOR_RELATIVE_STANCES: readonly AggressorStanceInfo[] = [
  {
    id: 'hkMounting',
    label: 'Mounting (rear, penetrative)',
    blurb: 'Mounted behind for vaginal/anal penetration — oral on orifices blocked.',
    victimIntent: 'handsKneesRear',
    aggressorSex: 'M',
    victimSex: 'F',
    allow: {
      penetrate: true,
      oralGive: false,
      oralTake: false,
      prepOral: false,
      kissFace: false,
      touchReach: 'rearPelvic',
    },
    legacyMount: 'mounted',
  },
  {
    id: 'hkKneelBehindOral',
    label: 'Kneeling behind (oral / prep)',
    blurb: 'Kneeling behind for oral stimulation and saliva prep of orifices.',
    victimIntent: 'handsKneesRear',
    aggressorSex: 'any',
    victimSex: 'any',
    allow: {
      penetrate: false,
      oralGive: true,
      oralTake: false,
      prepOral: true,
      kissFace: false,
      touchReach: 'rearPelvic',
    },
    legacyMount: 'laying',
  },
  {
    id: 'hkFaceMountOral',
    label: 'Semirecumbent (force oral)',
    blurb:
      'In front / semirecumbent for forced oral — breast and chest reach. Keeps the victim’s head raised, so chest-down open (knees wide) is locked out.',
    victimIntent: 'handsKneesRear',
    aggressorSex: 'any',
    victimSex: 'F',
    allow: {
      penetrate: false,
      oralGive: false,
      oralTake: true,
      prepOral: false,
      kissFace: false,
      touchReach: 'faceMountReach',
    },
    legacyMount: 'laying',
  },
  {
    id: 'supineMissionary',
    label: 'Laying (missionary)',
    blurb: 'Laying on top face-to-face — penetrative sex, kissing, fondling breasts.',
    victimIntent: 'pinSupine',
    aggressorSex: 'M',
    victimSex: 'F',
    allow: {
      penetrate: true,
      oralGive: false,
      oralTake: false,
      prepOral: false,
      kissFace: true,
      touchReach: 'fullFaceToFace',
    },
    legacyMount: 'laying',
  },
  {
    id: 'supineCunniLower',
    label: 'Laying lower (cunnilingus)',
    blurb:
      'Lower along the body for oral on the vulva — touch breasts and below, not face/neck.',
    victimIntent: 'pinSupine',
    aggressorSex: 'any',
    victimSex: 'F',
    allow: {
      penetrate: false,
      oralGive: true,
      oralTake: false,
      prepOral: true,
      kissFace: false,
      touchReach: 'breastAndBelow',
    },
    legacyMount: 'laying',
  },
  {
    id: 'supineKneelForceOral',
    label: 'Kneeling over torso (force oral)',
    blurb: 'Kneeling over the upper body to force oral sex.',
    victimIntent: 'pinSupine',
    aggressorSex: 'M',
    victimSex: 'F',
    allow: {
      penetrate: false,
      oralGive: false,
      oralTake: true,
      prepOral: false,
      kissFace: false,
      touchReach: 'upperForceOral',
    },
    legacyMount: 'laying',
  },
  {
    id: 'supineMountFacing',
    label: 'Mounted facing (ride)',
    blurb: 'Mounted facing the male victim — sheathe / anal sheathe, kiss, fondle.',
    victimIntent: 'pinSupine',
    aggressorSex: 'F',
    victimSex: 'M',
    allow: {
      penetrate: true,
      oralGive: false,
      oralTake: false,
      prepOral: false,
      kissFace: true,
      touchReach: 'fullFaceToFace',
    },
    legacyMount: 'mounted',
  },
  {
    id: 'supineBodyPress',
    label: 'Laying on top (body press)',
    blurb:
      'Neutral laying-on-top — kiss and fondle breasts; shift for oral, tribadism, or face-mount.',
    victimIntent: 'pinSupine',
    aggressorSex: 'F',
    victimSex: 'F',
    allow: {
      penetrate: false,
      oralGive: false,
      oralTake: false,
      prepOral: false,
      kissFace: true,
      touchReach: 'fullFaceToFace',
    },
    legacyMount: 'laying',
  },
  {
    id: 'supineKneelTribadism',
    label: 'Kneeling (tribadism)',
    blurb: 'Kneeling for genital-on-genital contact (tribadism).',
    victimIntent: 'pinSupine',
    aggressorSex: 'F',
    victimSex: 'F',
    allow: {
      penetrate: true,
      oralGive: false,
      oralTake: false,
      prepOral: false,
      kissFace: false,
      touchReach: 'breastAndBelow',
    },
    legacyMount: 'mounted',
  },
  {
    id: 'supineFaceMountOral',
    label: 'Mounted on face (force oral)',
    blurb: 'Mounted on the victim’s face for oral — can reach back to breasts.',
    victimIntent: 'pinSupine',
    aggressorSex: 'F',
    victimSex: 'F',
    allow: {
      penetrate: false,
      oralGive: false,
      oralTake: true,
      prepOral: false,
      kissFace: false,
      touchReach: 'faceMountReach',
    },
    legacyMount: 'mounted',
  },
  {
    id: 'supineSixtyNine',
    label: 'Sixty-nine',
    blurb:
      'Mutual oral — mouths on genitals. Legal for M→F, F→F, and F→M on pin-supine.',
    victimIntent: 'pinSupine',
    aggressorSex: 'any',
    victimSex: 'any',
    allow: {
      penetrate: false,
      oralGive: true,
      oralTake: true,
      prepOral: false,
      kissFace: false,
      touchReach: 'sixtyNineMutual',
    },
    legacyMount: 'laying',
  },
  {
    id: 'pronePress',
    label: 'Prone press (penetrative)',
    blurb:
      'Lying flat atop a face-down victim for rear penetration — hips and back only; chest unreachable.',
    victimIntent: 'pinProne',
    aggressorSex: 'M',
    victimSex: 'F',
    allow: {
      penetrate: true,
      oralGive: false,
      oralTake: false,
      prepOral: false,
      kissFace: false,
      touchReach: 'proneDorsal',
    },
    legacyMount: 'laying',
  },
  {
    id: 'proneKneelRearOral',
    label: 'Kneeling (prone rear oral / prep)',
    blurb:
      'Kneeling over a flat prone victim for anus / perineum oral and spit prep. Vulva oral needs a later hip-raise stance — flat belly does not present it.',
    victimIntent: 'pinProne',
    aggressorSex: 'any',
    victimSex: 'any',
    allow: {
      penetrate: false,
      oralGive: true,
      oralTake: false,
      prepOral: true,
      kissFace: false,
      touchReach: 'proneDorsal',
    },
    legacyMount: 'laying',
  },
  {
    id: 'proneBodyPress',
    label: 'Prone body press',
    blurb:
      'Full-weight dorsal press — intercrural / shallow rear, wrist control; still no chest access.',
    victimIntent: 'pinProne',
    aggressorSex: 'any',
    victimSex: 'any',
    allow: {
      penetrate: true,
      oralGive: false,
      oralTake: false,
      prepOral: false,
      kissFace: false,
      touchReach: 'proneDorsal',
    },
    legacyMount: 'laying',
  },
] as const;

const BY_ID = Object.fromEntries(
  AGGRESSOR_RELATIVE_STANCES.map((s) => [s.id, s])
) as Record<AggressorRelativeStanceId, AggressorStanceInfo>;

export function aggressorStanceInfo(
  id: AggressorRelativeStanceId
): AggressorStanceInfo {
  return BY_ID[id];
}

function sexMatch(row: Sex | 'any', sex: Sex): boolean {
  return row === 'any' || row === sex;
}

/** Stances legal for this victim intent + sex pair. */
export function listAggressorStancesForPair(input: {
  victimIntent: ForcedPostureIntent;
  aggressorSex: Sex;
  victimSex: Sex;
}): AggressorStanceInfo[] {
  // M→M stance matrix deferred.
  if (input.aggressorSex === 'M' && input.victimSex === 'M') return [];
  return AGGRESSOR_RELATIVE_STANCES.filter(
    (s) =>
      s.victimIntent === input.victimIntent &&
      sexMatch(s.aggressorSex, input.aggressorSex) &&
      sexMatch(s.victimSex, input.victimSex)
  );
}

/**
 * Sex-aware seed stance. Null when the intent has no multi-stance matrix
 * (standing / oral kneel / M→M, etc.).
 */
export function defaultAggressorStance(input: {
  victimIntent: ForcedPostureIntent;
  aggressorSex: Sex;
  victimSex: Sex;
}): AggressorRelativeStanceId | null {
  const { victimIntent, aggressorSex, victimSex } = input;
  if (victimIntent === 'handsKneesRear') {
    if (aggressorSex === 'M' && victimSex === 'F') return 'hkMounting';
    if (aggressorSex === 'F') return 'hkKneelBehindOral';
    return null;
  }
  if (victimIntent === 'pinSupine') {
    if (aggressorSex === 'M' && victimSex === 'F') return 'supineMissionary';
    if (aggressorSex === 'F' && victimSex === 'M') return 'supineMountFacing';
    if (aggressorSex === 'F' && victimSex === 'F') return 'supineBodyPress';
    return null;
  }
  if (victimIntent === 'pinProne') {
    if (aggressorSex === 'M' && victimSex === 'F') return 'pronePress';
    if (aggressorSex === 'F') return 'proneBodyPress';
    return null;
  }
  return null;
}

export function legacyMountFromStance(
  stance: AggressorRelativeStanceId | null | undefined,
  fallback: 'mounted' | 'laying' = 'laying'
): 'mounted' | 'laying' {
  if (!stance) return fallback;
  return BY_ID[stance].legacyMount;
}

export function shiftStanceCostSeconds(_from: AggressorRelativeStanceId, _to: AggressorRelativeStanceId): number {
  const t = COMBAT_TUNING.combatLewd;
  const base = t.shiftStanceBaseSeconds ?? 1.0;
  const per = t.shiftStanceSecondsPerHop ?? 0.8;
  const min = t.shiftStanceMinSeconds ?? 1.2;
  return Math.max(min, Math.round((base + per) * 10) / 10);
}

export function listShiftStanceOptions(input: {
  victimIntent: ForcedPostureIntent;
  aggressorSex: Sex;
  victimSex: Sex;
  current: AggressorRelativeStanceId | null;
}): {
  stance: AggressorRelativeStanceId;
  label: string;
  costSeconds: number;
}[] {
  if (!input.current) return [];
  return listAggressorStancesForPair(input)
    .filter((s) => s.id !== input.current)
    .map((s) => ({
      stance: s.id,
      label: s.label,
      costSeconds: shiftStanceCostSeconds(input.current!, s.id),
    }));
}

export type StanceActKind =
  | 'penetrate'
  | 'oralGive'
  | 'oralTake'
  | 'prepOral'
  | 'kissFace';

export function stanceAllows(
  stance: AggressorRelativeStanceId | null | undefined,
  kind: StanceActKind
): boolean {
  if (!stance) return true; // no matrix → do not gate
  const a = BY_ID[stance].allow;
  switch (kind) {
    case 'penetrate':
      return a.penetrate;
    case 'oralGive':
      return a.oralGive;
    case 'oralTake':
      return a.oralTake;
    case 'prepOral':
      return a.prepOral;
    case 'kissFace':
      return a.kissFace;
    default:
      return true;
  }
}

/** Filter penetrate modes by current stance allows. */
export function penetrateModesAllowedByStance(
  stance: AggressorRelativeStanceId | null | undefined,
  modeId: string
): boolean {
  if (!stance) return true;
  if (modeId === 'oralGive') return stanceAllows(stance, 'oralGive');
  if (modeId === 'oralTake') return stanceAllows(stance, 'oralTake');
  if (
    modeId === 'vaginal' ||
    modeId === 'anal' ||
    modeId === 'sheathe' ||
    modeId === 'digitalVaginal' ||
    modeId === 'digitalAnal'
  ) {
    return stanceAllows(stance, 'penetrate');
  }
  return true;
}

export type FemaleStanceMotive = 'ownPleasure' | 'victimPleasure';

export function femaleStanceMotive(berserk: boolean): FemaleStanceMotive {
  return berserk ? 'ownPleasure' : 'victimPleasure';
}

/**
 * NPC ♀ aggressor: prefer Shift stance targets by motive.
 * Body-press is transit — not a terminal goal.
 */
export function pickNpcFemaleStanceShift(input: {
  victimIntent: ForcedPostureIntent;
  victimSex: Sex;
  current: AggressorRelativeStanceId | null;
  berserk: boolean;
  rng?: () => number;
}): AggressorRelativeStanceId | null {
  const rng = input.rng ?? Math.random;
  const options = listShiftStanceOptions({
    victimIntent: input.victimIntent,
    aggressorSex: 'F',
    victimSex: input.victimSex,
    current: input.current,
  });
  if (!options.length) return null;

  const motive = femaleStanceMotive(input.berserk);
  const prefer =
    input.victimIntent === 'handsKneesRear'
      ? motive === 'ownPleasure'
        ? (['hkFaceMountOral'] as AggressorRelativeStanceId[])
        : (['hkKneelBehindOral'] as AggressorRelativeStanceId[])
      : motive === 'ownPleasure'
        ? ([
            'supineFaceMountOral',
            'supineSixtyNine',
            'supineKneelTribadism',
          ] as AggressorRelativeStanceId[])
        : (['supineCunniLower', 'supineSixtyNine'] as AggressorRelativeStanceId[]);

  const ranked = [...options].sort((a, b) => {
    const ap = prefer.indexOf(a.stance);
    const bp = prefer.indexOf(b.stance);
    const aw = ap === -1 ? 99 : ap;
    const bw = bp === -1 ? 99 : bp;
    return aw - bw;
  });

  // Soft pick: 70% top preference when present, else first ranked.
  const top = ranked.filter((o) => prefer.includes(o.stance));
  if (top.length && rng() < 0.7) {
    return top[Math.floor(rng() * top.length)]!.stance;
  }
  return ranked[0]?.stance ?? null;
}

/** Display line for Stage aggressor card. */
export function aggressorStanceDisplayLabel(input: {
  stance: AggressorRelativeStanceId | null | undefined;
  fallbackLabel: string;
}): string {
  if (!input.stance) return input.fallbackLabel;
  return BY_ID[input.stance].label;
}

/**
 * HK face-mount / semirecumbent forced oral keeps the victim’s head raised —
 * chest-down open (knees apart) cannot develop while this stance holds.
 */
export function stanceLocksHkChestDownOpen(
  stance: AggressorRelativeStanceId | null | undefined
): boolean {
  return stance === 'hkFaceMountOral';
}

/** Aggressor is behind the victim on HK (rear mule-kick can land). */
export function stanceIsHkRearRelative(
  stance: AggressorRelativeStanceId | null | undefined
): boolean {
  return stance === 'hkMounting' || stance === 'hkKneelBehindOral';
}

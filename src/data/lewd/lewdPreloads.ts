/**
 * Preload actions — authored timed sequences of loci for Lewd Lab Play.
 * Catalog actions remain atoms; preloads compose them into phases.
 *
 * Gender locks (optional):
 * - recipientSex / giverSex: 'M' | 'F' — that role must match
 * - omit or 'any' — unlocked for that role
 * - both set → pair lock (e.g. M→F)
 */

import type { ClothingAccessMode } from '../../utils/lewd/clothingAccess';
import type { Sex } from '../../types/characters';

export type LewdPreloadSexGate = Sex | 'any';

/**
 * Authored body posture for a preload (Lab metadata; may later seed encounter).
 * `seatedGround` = sit on the ground; distinct from `seatedChair`.
 */
export type LewdPreloadPosture =
  | 'standing'
  | 'seatedGround'
  | 'seatedChair'
  | 'kneeling'
  | 'lying'
  | 'handsKnees'
  | 'sideLying'
  | 'mounted'
  | 'unspecified';

/**
 * How the pair is arranged relative to each other.
 * `cradledFromBehind` — recipient sits between the giver's legs; giver behind.
 */
export type LewdPreloadArrangement =
  | 'faceToFace'
  | 'sideBySide'
  | 'cradledFromBehind'
  | 'unspecified';

export interface LewdPreloadPosition {
  posture: LewdPreloadPosture;
  arrangement: LewdPreloadArrangement;
}

export interface LewdPreloadLocus {
  actorPart: string;
  actionId: string;
  targetPart: string;
  /** Absolute intensity; omitted → variant intensity. */
  intensity?: number;
  /**
   * How the actor reaches the target through clothing.
   * under = skip outer soft (skirt/leg); underneath = direct under all soft
   * cloth (stim like displace, garments stay + soil); displace = push cloth aside.
   */
  clothingAccess?: ClothingAccessMode;
}

export interface LewdPreloadPhase {
  /** Encounter-seconds this phase runs. */
  durationSeconds: number;
  loci: LewdPreloadLocus[];
  /** Lab log label. */
  label?: string;
}

export interface LewdPreloadVariant {
  label: string;
  /** Applied where locus.intensity is omitted. */
  intensity: number;
  /** Optional full choreography override for this variant. */
  phases?: LewdPreloadPhase[];
}

export interface LewdPreloadDef {
  id: string;
  label: string;
  blurb: string;
  defaultVariant: string;
  variants: Record<string, LewdPreloadVariant>;
  /** Shared choreography when a variant does not override phases. */
  phases: LewdPreloadPhase[];
  /**
   * Who may receive this sequence. Default / omit = any.
   * Female anatomy paths (breast, labia, …) should set 'F'.
   */
  recipientSex?: LewdPreloadSexGate;
  /** Who may give / be proactive. Default / omit = any. */
  giverSex?: LewdPreloadSexGate;
  /** Optional posture + pair arrangement (Lab / future encounter seed). */
  position?: LewdPreloadPosition;
}

/** Shared ground cradle: recipient between giver's legs, giver behind. */
export const CRADLE_GROUND_POSITION: LewdPreloadPosition = {
  posture: 'seatedGround',
  arrangement: 'cradledFromBehind',
};

const PRELOAD_POSTURE_LABEL: Record<LewdPreloadPosture, string> = {
  standing: 'standing',
  seatedGround: 'seated on ground',
  seatedChair: 'seated on chair',
  kneeling: 'kneeling',
  lying: 'lying',
  handsKnees: 'hands & knees',
  sideLying: 'side-lying',
  mounted: 'mounted',
  unspecified: 'posture n/a',
};

const PRELOAD_ARRANGEMENT_LABEL: Record<LewdPreloadArrangement, string> = {
  faceToFace: 'face to face',
  sideBySide: 'side by side',
  cradledFromBehind: 'cradled from behind',
  unspecified: 'arrangement n/a',
};

/** Short Lab / log line for authored position, or null if unset. */
export function formatPreloadPosition(
  position: LewdPreloadPosition | undefined
): string | null {
  if (!position) return null;
  const bits: string[] = [];
  if (position.posture !== 'unspecified') {
    bits.push(PRELOAD_POSTURE_LABEL[position.posture]);
  }
  if (position.arrangement !== 'unspecified') {
    bits.push(PRELOAD_ARRANGEMENT_LABEL[position.arrangement]);
  }
  return bits.length > 0 ? bits.join(' · ') : null;
}

function sexGateOk(gate: LewdPreloadSexGate | undefined, sex: Sex): boolean {
  return gate == null || gate === 'any' || gate === sex;
}

/** True when this preload may run for the given pair roles. */
export function preloadFitsPair(
  def: LewdPreloadDef,
  opts: { giverSex: Sex; recipientSex: Sex }
): boolean {
  return (
    sexGateOk(def.giverSex, opts.giverSex) &&
    sexGateOk(def.recipientSex, opts.recipientSex)
  );
}

export function preloadGenderLockLabel(def: LewdPreloadDef): string | null {
  const g = def.giverSex && def.giverSex !== 'any' ? def.giverSex : null;
  const r =
    def.recipientSex && def.recipientSex !== 'any' ? def.recipientSex : null;
  if (!g && !r) return null;
  if (g && r) return `${g}→${r}`;
  if (r) return `on ${r}`;
  return `by ${g}`;
}

/** Shared shoulder-rub path (~66s). Variants mainly change intensity / a few actions. */
const SHOULDER_RUB_PHASES: LewdPreloadPhase[] = [
  {
    durationSeconds: 8,
    label: 'palm on shoulder',
    loci: [{ actorPart: 'handPalm', actionId: 'palmRub', targetPart: 'shoulder' }],
  },
  {
    durationSeconds: 8,
    label: 'fingers on nape',
    loci: [{ actorPart: 'handFinger', actionId: 'fingerStroke', targetPart: 'neckNape' }],
  },
  {
    durationSeconds: 8,
    label: 'palm on upper back',
    loci: [{ actorPart: 'handPalm', actionId: 'palmRub', targetPart: 'backUpper' }],
  },
  {
    durationSeconds: 8,
    label: 'trace neck side',
    loci: [{ actorPart: 'handFinger', actionId: 'fingerTrace', targetPart: 'neckSide' }],
  },
  {
    durationSeconds: 8,
    label: 'palm on shoulder',
    loci: [{ actorPart: 'handPalm', actionId: 'palmRub', targetPart: 'shoulder' }],
  },
  {
    durationSeconds: 8,
    label: 'fingers on nape',
    loci: [{ actorPart: 'handFinger', actionId: 'fingerStroke', targetPart: 'neckNape' }],
  },
  {
    durationSeconds: 10,
    label: 'palm on upper back',
    loci: [{ actorPart: 'handPalm', actionId: 'palmRub', targetPart: 'backUpper' }],
  },
  {
    durationSeconds: 8,
    label: 'stroke neck side',
    loci: [{ actorPart: 'handFinger', actionId: 'fingerStroke', targetPart: 'neckSide' }],
  },
];

/** Sensual: more tracing / nape dwell, slightly longer soft phases. */
const SHOULDER_RUB_SENSUAL_PHASES: LewdPreloadPhase[] = [
  {
    durationSeconds: 8,
    label: 'trace shoulder',
    loci: [{ actorPart: 'handFinger', actionId: 'fingerTrace', targetPart: 'shoulder' }],
  },
  {
    durationSeconds: 10,
    label: 'linger on nape',
    loci: [{ actorPart: 'handFinger', actionId: 'fingerStroke', targetPart: 'neckNape' }],
  },
  {
    durationSeconds: 8,
    label: 'soft palm on back',
    loci: [{ actorPart: 'handPalm', actionId: 'palmRub', targetPart: 'backUpper' }],
  },
  {
    durationSeconds: 10,
    label: 'trace neck side',
    loci: [{ actorPart: 'handFinger', actionId: 'fingerTrace', targetPart: 'neckSide' }],
  },
  {
    durationSeconds: 8,
    label: 'palm on shoulder',
    loci: [{ actorPart: 'handPalm', actionId: 'palmRub', targetPart: 'shoulder' }],
  },
  {
    durationSeconds: 10,
    label: 'nape again',
    loci: [{ actorPart: 'handFinger', actionId: 'fingerStroke', targetPart: 'neckNape' }],
  },
  {
    durationSeconds: 8,
    label: 'trace upper back',
    loci: [{ actorPart: 'handFinger', actionId: 'fingerTrace', targetPart: 'backUpper' }],
  },
];

/** Light: prefer trace over stroke, same skeleton as firm. */
const SHOULDER_RUB_LIGHT_PHASES: LewdPreloadPhase[] = SHOULDER_RUB_PHASES.map((p) => ({
  ...p,
  loci: p.loci.map((l) =>
    l.actionId === 'fingerStroke'
      ? { ...l, actionId: 'fingerTrace' }
      : l
  ),
}));

/**
 * Light kissing + fondling (~90s). Intensities stay in 1–3.
 * Mouth + one/two hands concurrent after the soft open.
 */
const LIGHT_KISS_FONDLE_PHASES: LewdPreloadPhase[] = [
  {
    durationSeconds: 8,
    label: 'soft lip kiss',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'kissLips',
        targetPart: 'lips',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 8,
    label: 'kiss neck side',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'kissLips',
        targetPart: 'neckSide',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 10,
    label: 'kiss lips · palm on breast',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'kissLips',
        targetPart: 'lips',
        intensity: 2,
      },
      {
        actorPart: 'handPalm',
        actionId: 'palmRub',
        targetPart: 'breast',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 10,
    label: 'kiss neck · fondle breast',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'kissLips',
        targetPart: 'neckSide',
        intensity: 2,
      },
      {
        actorPart: 'handPalm',
        actionId: 'palmRub',
        targetPart: 'breast',
        intensity: 2,
      },
    ],
  },
  {
    durationSeconds: 10,
    label: 'kiss · palm · circle nipple',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'kissLips',
        targetPart: 'lips',
        intensity: 2,
      },
      {
        actorPart: 'handPalm',
        actionId: 'palmRub',
        targetPart: 'breast',
        intensity: 2,
      },
      {
        actorPart: 'handFinger',
        actionId: 'fingerTrace',
        targetPart: 'nipple',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 10,
    label: 'kiss nape · thumb on nipple',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'kissLips',
        targetPart: 'neckNape',
        intensity: 2,
      },
      {
        actorPart: 'handPalm',
        actionId: 'palmRub',
        targetPart: 'breast',
        intensity: 3,
      },
      {
        actorPart: 'handFinger',
        actionId: 'thumbRub',
        targetPart: 'nipple',
        intensity: 2,
      },
    ],
  },
  {
    durationSeconds: 10,
    label: 'deeper kiss · circle areola',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'kissLips',
        targetPart: 'lips',
        intensity: 3,
      },
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'breast',
        intensity: 2,
      },
      {
        actorPart: 'handFinger',
        actionId: 'fingerTrace',
        targetPart: 'areola',
        intensity: 2,
      },
    ],
  },
  {
    durationSeconds: 8,
    label: 'neck kisses · thumb circles nipple',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'kissLips',
        targetPart: 'neckSide',
        intensity: 2,
      },
      {
        actorPart: 'handFinger',
        actionId: 'thumbRub',
        targetPart: 'nipple',
        intensity: 3,
      },
    ],
  },
  {
    durationSeconds: 8,
    label: 'soften — kiss · light palm',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'kissLips',
        targetPart: 'lips',
        intensity: 2,
      },
      {
        actorPart: 'handPalm',
        actionId: 'palmRub',
        targetPart: 'breast',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 8,
    label: 'closing lip kiss',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'kissLips',
        targetPart: 'lips',
        intensity: 1,
      },
    ],
  },
];

/** Shy: stay on intensity 1–2, skip the firmest palm/thumb peaks. */
const LIGHT_KISS_FONDLE_SHY_PHASES: LewdPreloadPhase[] = [
  {
    durationSeconds: 8,
    label: 'hesitant lip kiss',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'kissLips',
        targetPart: 'lips',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 8,
    label: 'brush neck',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'kissLips',
        targetPart: 'neckSide',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 10,
    label: 'kiss · light palm',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'kissLips',
        targetPart: 'lips',
        intensity: 1,
      },
      {
        actorPart: 'handPalm',
        actionId: 'palmRub',
        targetPart: 'breast',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 10,
    label: 'kiss neck · hold breast',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'kissLips',
        targetPart: 'neckSide',
        intensity: 2,
      },
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'breast',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 10,
    label: 'kiss · trace nipple',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'kissLips',
        targetPart: 'lips',
        intensity: 2,
      },
      {
        actorPart: 'handPalm',
        actionId: 'palmRub',
        targetPart: 'breast',
        intensity: 2,
      },
      {
        actorPart: 'handFinger',
        actionId: 'fingerTrace',
        targetPart: 'nipple',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 10,
    label: 'nape kiss · soft thumb',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'kissLips',
        targetPart: 'neckNape',
        intensity: 2,
      },
      {
        actorPart: 'handFinger',
        actionId: 'thumbRub',
        targetPart: 'nipple',
        intensity: 2,
      },
    ],
  },
  {
    durationSeconds: 8,
    label: 'soft closing kiss',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'kissLips',
        targetPart: 'lips',
        intensity: 1,
      },
    ],
  },
];

/** Intensity ramp for groin fondle: under-cloth phases → displace/direct peak. */
interface GroinFondleRamp {
  kissOpen: number;
  underMons: number;
  underLabia: number;
  underCombo: number;
  asideLabia: number;
  asideClit: number;
  peak: number;
}

function buildGroinFondlePhases(r: GroinFondleRamp): LewdPreloadPhase[] {
  return [
    {
      durationSeconds: 8,
      label: 'kiss lips · open',
      loci: [
        {
          actorPart: 'lips',
          actionId: 'kissLips',
          targetPart: 'lips',
          intensity: r.kissOpen,
        },
      ],
    },
    {
      durationSeconds: 10,
      label: 'kiss neck · palm mons (under)',
      loci: [
        {
          actorPart: 'lips',
          actionId: 'kissLips',
          targetPart: 'neckSide',
          intensity: r.kissOpen,
        },
        {
          actorPart: 'handPalm',
          actionId: 'palmRub',
          targetPart: 'monsVenus',
          intensity: r.underMons,
          clothingAccess: 'under',
        },
      ],
    },
    {
      durationSeconds: 10,
      label: 'kiss throat · palm mons (under)',
      loci: [
        {
          actorPart: 'lips',
          actionId: 'kissLips',
          targetPart: 'throat',
          intensity: r.kissOpen + 1,
        },
        {
          actorPart: 'handPalm',
          actionId: 'palmRub',
          targetPart: 'monsVenus',
          intensity: r.underMons + 1,
          clothingAccess: 'under',
        },
      ],
    },
    {
      durationSeconds: 10,
      label: 'kiss lips · stroke labia (under)',
      loci: [
        {
          actorPart: 'lips',
          actionId: 'kissLips',
          targetPart: 'lips',
          intensity: r.kissOpen + 1,
        },
        {
          actorPart: 'handFinger',
          actionId: 'fingerStroke',
          targetPart: 'labiaMajora',
          intensity: r.underLabia,
          clothingAccess: 'under',
        },
      ],
    },
    {
      durationSeconds: 10,
      label: 'kiss neck · mons + labia (under)',
      loci: [
        {
          actorPart: 'lips',
          actionId: 'kissLips',
          targetPart: 'neckSide',
          intensity: r.kissOpen + 1,
        },
        {
          actorPart: 'handPalm',
          actionId: 'palmRub',
          targetPart: 'monsVenus',
          intensity: r.underCombo,
          clothingAccess: 'under',
        },
        {
          actorPart: 'handFinger',
          actionId: 'fingerStroke',
          targetPart: 'labiaMajora',
          intensity: r.underLabia + 1,
          clothingAccess: 'under',
        },
      ],
    },
    {
      durationSeconds: 10,
      label: 'kiss throat · stroke labia minora (under)',
      loci: [
        {
          actorPart: 'lips',
          actionId: 'kissLips',
          targetPart: 'throat',
          intensity: r.kissOpen + 1,
        },
        {
          actorPart: 'handFinger',
          actionId: 'fingerStroke',
          targetPart: 'labiaMinora',
          intensity: r.underCombo,
          clothingAccess: 'under',
        },
      ],
    },
    {
      durationSeconds: 10,
      label: 'kiss · labia aside (displace)',
      loci: [
        {
          actorPart: 'lips',
          actionId: 'kissLips',
          targetPart: 'lips',
          intensity: r.kissOpen + 1,
        },
        {
          actorPart: 'handFinger',
          actionId: 'fingerStroke',
          targetPart: 'labiaMajora',
          intensity: r.asideLabia,
          clothingAccess: 'displace',
        },
      ],
    },
    {
      durationSeconds: 10,
      label: 'tongue kiss · labia + thumb clit (aside)',
      loci: [
        {
          actorPart: 'lips',
          actionId: 'kissTongue',
          targetPart: 'mouthShallow',
          intensity: r.asideClit,
        },
        {
          actorPart: 'handFinger',
          actionId: 'fingerStroke',
          targetPart: 'labiaMinora',
          intensity: r.asideLabia + 1,
          clothingAccess: 'displace',
        },
        {
          actorPart: 'handFinger',
          actionId: 'thumbRub',
          targetPart: 'clitoris',
          intensity: r.asideClit,
          clothingAccess: 'displace',
        },
      ],
    },
    {
      durationSeconds: 10,
      label: 'tongue kiss · thumb clit peak (aside)',
      loci: [
        {
          actorPart: 'lips',
          actionId: 'kissTongue',
          targetPart: 'mouthShallow',
          intensity: r.peak,
        },
        {
          actorPart: 'handFinger',
          actionId: 'thumbRub',
          targetPart: 'clitoris',
          intensity: r.peak,
          clothingAccess: 'displace',
        },
      ],
    },
    {
      durationSeconds: 8,
      label: 'closing lip kiss · soft thumb',
      loci: [
        {
          actorPart: 'lips',
          actionId: 'kissLips',
          targetPart: 'lips',
          intensity: r.kissOpen,
        },
        {
          actorPart: 'handFinger',
          actionId: 'thumbRub',
          targetPart: 'clitoris',
          intensity: r.asideClit,
          clothingAccess: 'displace',
        },
      ],
    },
  ];
}

/** Soft: gentle under-cloth, direct contact still climbs to 4. */
const GROIN_FONDLE_SOFT_PHASES = buildGroinFondlePhases({
  kissOpen: 2,
  underMons: 2,
  underLabia: 2,
  underCombo: 3,
  asideLabia: 3,
  asideClit: 3,
  peak: 4,
});

/** Firm: mid ramp; aside/direct peaks at 6. */
const GROIN_FONDLE_FIRM_PHASES = buildGroinFondlePhases({
  kissOpen: 3,
  underMons: 3,
  underLabia: 3,
  underCombo: 4,
  asideLabia: 4,
  asideClit: 5,
  peak: 6,
});

/** Hungry: firmer under-cloth; direct contact climbs to 7. */
const GROIN_FONDLE_HUNGRY_PHASES = buildGroinFondlePhases({
  kissOpen: 3,
  underMons: 4,
  underLabia: 4,
  underCombo: 5,
  asideLabia: 5,
  asideClit: 6,
  peak: 7,
});

/**
 * Short flirt on a woman (~12s): tug into a light embrace, chaste lip kiss,
 * light buttock squeeze. Over-cloth; intensities 1–2 (playful bumps squeeze).
 */
const FLIRT_EMBRACE_KISS_SQUEEZE_PHASES: LewdPreloadPhase[] = [
  {
    durationSeconds: 3,
    label: 'draw into embrace',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 2,
      },
      {
        actorPart: 'handPalm',
        actionId: 'palmRub',
        targetPart: 'backLower',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 2,
    label: 'settle the hold',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 2,
      },
      {
        actorPart: 'handPalm',
        actionId: 'palmRub',
        targetPart: 'backLower',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 2,
    label: 'chaste lip kiss',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'kissLips',
        targetPart: 'lips',
        intensity: 1,
      },
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 2,
      },
    ],
  },
  {
    durationSeconds: 3,
    label: 'flirtatious butt squeeze',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'buttockMain',
        intensity: 2,
        clothingAccess: 'over',
      },
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 2,
    label: 'linger in the hold',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 1,
      },
    ],
  },
];

/** Shy: softer draw-in; squeeze stays a brief pat-hold. */
const FLIRT_EMBRACE_KISS_SQUEEZE_SHY_PHASES: LewdPreloadPhase[] = [
  {
    durationSeconds: 3,
    label: 'hesitant draw-in',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 2,
    label: 'light embrace',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'palmRub',
        targetPart: 'backLower',
        intensity: 1,
      },
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 2,
    label: 'quick chaste kiss',
    loci: [
      {
        actorPart: 'lips',
        actionId: 'kissLips',
        targetPart: 'lips',
        intensity: 1,
      },
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 2,
    label: 'shy buttock squeeze',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'buttockMain',
        intensity: 1,
        clothingAccess: 'over',
      },
    ],
  },
  {
    durationSeconds: 2,
    label: 'step back a little',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 1,
      },
    ],
  },
];

/** Playful: same skeleton as default; squeeze a touch firmer. */
const FLIRT_EMBRACE_KISS_SQUEEZE_PLAYFUL_PHASES: LewdPreloadPhase[] =
  FLIRT_EMBRACE_KISS_SQUEEZE_PHASES.map((p) =>
    p.label === 'flirtatious butt squeeze'
      ? {
          ...p,
          loci: p.loci.map((l) =>
            l.targetPart === 'buttockMain' ? { ...l, intensity: 3 } : l
          ),
        }
      : p
  );

/**
 * Ground cradle idle (~64s): settle hold, then light rubs of arm / thigh / belly
 * while the other hand keeps her cradled. Over-cloth; intensities 1–2.
 */
const CRADLE_GROUND_IDLE_PHASES: LewdPreloadPhase[] = [
  {
    durationSeconds: 8,
    label: 'settle the cradle',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 2,
      },
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'armUpper',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 8,
    label: 'hold · light arm rub',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 2,
      },
      {
        actorPart: 'handPalm',
        actionId: 'palmRub',
        targetPart: 'armUpper',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 8,
    label: 'hold · light thigh rub',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 2,
      },
      {
        actorPart: 'handPalm',
        actionId: 'palmRub',
        targetPart: 'thighFront',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 8,
    label: 'hold · soft belly rub',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 1,
      },
      {
        actorPart: 'handPalm',
        actionId: 'palmRub',
        targetPart: 'bellyLower',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 8,
    label: 'hold · trace forearm',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 2,
      },
      {
        actorPart: 'handFinger',
        actionId: 'fingerTrace',
        targetPart: 'armLower',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 8,
    label: 'hold · thigh again',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 2,
      },
      {
        actorPart: 'handPalm',
        actionId: 'palmRub',
        targetPart: 'thighFront',
        intensity: 2,
      },
    ],
  },
  {
    durationSeconds: 8,
    label: 'hold · belly linger',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'armUpper',
        intensity: 1,
      },
      {
        actorPart: 'handPalm',
        actionId: 'palmRub',
        targetPart: 'bellyLower',
        intensity: 2,
      },
    ],
  },
  {
    durationSeconds: 8,
    label: 'idle cradle hold',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 1,
      },
      {
        actorPart: 'handPalm',
        actionId: 'palmRub',
        targetPart: 'bellyLower',
        intensity: 1,
      },
    ],
  },
];

/** Still idle; slightly firmer palm on thigh/belly (still light). */
const CRADLE_GROUND_IDLE_WARM_PHASES: LewdPreloadPhase[] =
  CRADLE_GROUND_IDLE_PHASES.map((p) => ({
    ...p,
    loci: p.loci.map((l) => {
      if (l.actionId === 'handHold') return l;
      const next = Math.min(3, (l.intensity ?? 1) + 1);
      return { ...l, intensity: next };
    }),
  }));

/**
 * Ground cradle covert groin (~64s): keep the cradle hold while the free hand
 * lightly traces/rubs iliac → mons over cloth — discreet, not displace.
 */
const CRADLE_GROUND_COVERT_GROIN_PHASES: LewdPreloadPhase[] = [
  {
    durationSeconds: 8,
    label: 'settle the cradle',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 2,
      },
      {
        actorPart: 'handPalm',
        actionId: 'palmRub',
        targetPart: 'bellyLower',
        intensity: 1,
      },
    ],
  },
  {
    durationSeconds: 8,
    label: 'hold · trace iliac (over)',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 2,
      },
      {
        actorPart: 'handFinger',
        actionId: 'fingerTrace',
        targetPart: 'iliacRegion',
        intensity: 1,
        clothingAccess: 'over',
      },
    ],
  },
  {
    durationSeconds: 8,
    label: 'hold · soft iliac rub (over)',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 2,
      },
      {
        actorPart: 'handPalm',
        actionId: 'palmRub',
        targetPart: 'iliacRegion',
        intensity: 1,
        clothingAccess: 'over',
      },
    ],
  },
  {
    durationSeconds: 8,
    label: 'hold · trace toward mons (over)',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 1,
      },
      {
        actorPart: 'handFinger',
        actionId: 'fingerTrace',
        targetPart: 'monsVenus',
        intensity: 1,
        clothingAccess: 'over',
      },
    ],
  },
  {
    durationSeconds: 8,
    label: 'hold · light mons rub (over)',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 2,
      },
      {
        actorPart: 'handPalm',
        actionId: 'palmRub',
        targetPart: 'monsVenus',
        intensity: 2,
        clothingAccess: 'over',
      },
    ],
  },
  {
    durationSeconds: 8,
    label: 'hold · iliac linger (over)',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 2,
      },
      {
        actorPart: 'handFinger',
        actionId: 'fingerTrace',
        targetPart: 'iliacRegion',
        intensity: 2,
        clothingAccess: 'over',
      },
    ],
  },
  {
    durationSeconds: 8,
    label: 'hold · discreet mons stroke (over)',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 1,
      },
      {
        actorPart: 'handFinger',
        actionId: 'fingerStroke',
        targetPart: 'monsVenus',
        intensity: 2,
        clothingAccess: 'over',
      },
    ],
  },
  {
    durationSeconds: 8,
    label: 'return to idle cradle',
    loci: [
      {
        actorPart: 'handPalm',
        actionId: 'handHold',
        targetPart: 'hip',
        intensity: 1,
      },
      {
        actorPart: 'handPalm',
        actionId: 'palmRub',
        targetPart: 'bellyLower',
        intensity: 1,
      },
    ],
  },
];

/** Same path; peaks at intensity 3 over cloth (still discreet). */
const CRADLE_GROUND_COVERT_GROIN_BOLD_PHASES: LewdPreloadPhase[] =
  CRADLE_GROUND_COVERT_GROIN_PHASES.map((p) => ({
    ...p,
    loci: p.loci.map((l) => {
      if (l.actionId === 'handHold') return l;
      if (
        l.targetPart !== 'iliacRegion' &&
        l.targetPart !== 'monsVenus'
      ) {
        return l;
      }
      return { ...l, intensity: Math.min(3, (l.intensity ?? 1) + 1) };
    }),
  }));

export const LEWD_PRELOADS: Record<string, LewdPreloadDef> = {
  give_shoulder_rub: {
    id: 'give_shoulder_rub',
    label: 'Give shoulder rub',
    blurb:
      'Scripted ~60s rub: palm and fingers alternate across shoulder, nape, neck side, and upper back.',
    defaultVariant: 'firm',
    phases: SHOULDER_RUB_PHASES,
    variants: {
      light: {
        label: 'Light',
        intensity: 2,
        phases: SHOULDER_RUB_LIGHT_PHASES,
      },
      firm: {
        label: 'Firm',
        intensity: 5,
      },
      sensual: {
        label: 'Sensual',
        intensity: 4,
        phases: SHOULDER_RUB_SENSUAL_PHASES,
      },
    },
  },

  flirt_embrace_kiss_squeeze: {
    id: 'flirt_embrace_kiss_squeeze',
    label: 'Flirt embrace · kiss · squeeze',
    blurb:
      'Short ~12s on a woman: tug her into a light embrace, a chaste quick kiss on the lips, then a light flirtatious squeeze of the buttocks (over cloth).',
    recipientSex: 'F',
    defaultVariant: 'chaste',
    phases: FLIRT_EMBRACE_KISS_SQUEEZE_PHASES,
    variants: {
      shy: {
        label: 'Shy',
        intensity: 1,
        phases: FLIRT_EMBRACE_KISS_SQUEEZE_SHY_PHASES,
      },
      chaste: {
        label: 'Chaste',
        intensity: 2,
      },
      playful: {
        label: 'Playful',
        intensity: 2,
        phases: FLIRT_EMBRACE_KISS_SQUEEZE_PLAYFUL_PHASES,
      },
    },
  },

  light_kiss_fondle: {
    id: 'light_kiss_fondle',
    label: 'Light kiss & fondle',
    blurb:
      'Soft ~90s makeout: lip and neck kisses, then concurrent palm on breast and thumb/finger circling nipple. Intensities stay in 1–3.',
    recipientSex: 'F',
    defaultVariant: 'tender',
    phases: LIGHT_KISS_FONDLE_PHASES,
    variants: {
      shy: {
        label: 'Shy',
        intensity: 1,
        phases: LIGHT_KISS_FONDLE_SHY_PHASES,
      },
      tender: {
        label: 'Tender',
        intensity: 2,
      },
      warm: {
        label: 'Warm',
        intensity: 3,
        // Same choreography; loci already pin 1–3. Fallback 3 only if a locus omits intensity.
      },
    },
  },

  groin_fondle_aside: {
    id: 'groin_fondle_aside',
    label: 'Groin fondle (under → aside)',
    blurb:
      '~110s: persistent lip/neck/throat kisses while palm rubs mons and fingers stroke labia under the outer layer, then cloth pushed aside for labia stroke + thumb on clit with tongue kissing. Direct contact ramps within each intensity variant.',
    recipientSex: 'F',
    defaultVariant: 'firm',
    phases: GROIN_FONDLE_FIRM_PHASES,
    variants: {
      soft: {
        label: 'Soft',
        intensity: 3,
        phases: GROIN_FONDLE_SOFT_PHASES,
      },
      firm: {
        label: 'Firm',
        intensity: 4,
        phases: GROIN_FONDLE_FIRM_PHASES,
      },
      hungry: {
        label: 'Hungry',
        intensity: 6,
        phases: GROIN_FONDLE_HUNGRY_PHASES,
      },
    },
  },

  cradle_ground_idle_rub: {
    id: 'cradle_ground_idle_rub',
    label: 'Cradle (ground) · idle rub',
    blurb:
      '~64s on the ground: she sits cradled between the holder’s legs. One hand keeps the hold while the other lightly rubs arm, thigh, or belly — companionable, mostly idle.',
    recipientSex: 'F',
    position: CRADLE_GROUND_POSITION,
    defaultVariant: 'idle',
    phases: CRADLE_GROUND_IDLE_PHASES,
    variants: {
      idle: {
        label: 'Idle',
        intensity: 1,
      },
      warm: {
        label: 'Warm',
        intensity: 2,
        phases: CRADLE_GROUND_IDLE_WARM_PHASES,
      },
    },
  },

  cradle_ground_covert_groin: {
    id: 'cradle_ground_covert_groin',
    label: 'Cradle (ground) · covert groin',
    blurb:
      '~64s on the ground in the same cradle hold: free hand lightly traces and rubs the iliac region and mons over cloth — discreet / covert, no cloth aside.',
    recipientSex: 'F',
    position: CRADLE_GROUND_POSITION,
    defaultVariant: 'discreet',
    phases: CRADLE_GROUND_COVERT_GROIN_PHASES,
    variants: {
      discreet: {
        label: 'Discreet',
        intensity: 1,
      },
      bold: {
        label: 'Bold',
        intensity: 2,
        phases: CRADLE_GROUND_COVERT_GROIN_BOLD_PHASES,
      },
    },
  },
};

export function listLewdPreloads(opts?: {
  giverSex?: Sex;
  recipientSex?: Sex;
}): LewdPreloadDef[] {
  const all = Object.values(LEWD_PRELOADS);
  if (!opts) return all;
  return all.filter((def) => {
    if (opts.giverSex != null && !sexGateOk(def.giverSex, opts.giverSex)) {
      return false;
    }
    if (
      opts.recipientSex != null &&
      !sexGateOk(def.recipientSex, opts.recipientSex)
    ) {
      return false;
    }
    return true;
  });
}

export function getLewdPreload(id: string): LewdPreloadDef | null {
  return LEWD_PRELOADS[id] ?? null;
}

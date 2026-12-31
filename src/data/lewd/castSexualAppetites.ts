/**
 * Cast sexual appetites — ideal preferred-partner encounter desires by agency.
 * 0–10, 5 = neutral (omit). Fantasy OK without XP.
 *
 * Men: no fellatioGive / cunnilingusReceive (design + anatomy).
 * Women: default cunnilingusGive aversion (~2–3) unless WW/exception.
 */
import type { SexualAppetites } from '../../types/characters';

type AppetiteMaps = SexualAppetites;

function apps(
  asDominant: AppetiteMaps['asDominant'],
  asSubmissive: AppetiteMaps['asSubmissive']
): SexualAppetites {
  return { asDominant, asSubmissive };
}

/** Sain — boisterous flirt; leads vaginal + breast finish; happy receiving fellatio. */
export const SAIN_SEXUAL_APPETITES: SexualAppetites = apps(
  {
    vaginal: 9,
    breastPlay: 8,
    finishBreasts: 8,
    finishVaginal: 8,
    kiss: 8,
    strip: 7,
    cunnilingusGive: 7,
    nippleOralGive: 7,
    digitalVaginal: 7,
    finishFace: 7,
    monsPlay: 7,
    impact: 6,
    anal: 6,
    throatControl: 6,
    prepLick: 6,
    mammary: 6,
    intercrural: 6,
    finishOral: 6,
    finishBody: 6,
    manual: 6,
    nippleOralReceive: 5,
    finishAnal: 4,
  },
  {
    fellatioReceive: 8,
    finishOral: 7,
    kiss: 7,
    vaginal: 7,
    sheathe: 7,
    breastPlay: 6,
    finishBreasts: 6,
    strip: 6,
    manual: 6,
    nippleOralReceive: 5,
    cunnilingusGive: 6,
    impact: 4,
    throatControl: 4,
    anal: 3,
  }
);

/** Kent — dutiful, reserved, affectionate. */
export const KENT_SEXUAL_APPETITES: SexualAppetites = apps(
  {
    kiss: 7,
    vaginal: 7,
    finishVaginal: 7,
    breastPlay: 6,
    cunnilingusGive: 6,
    digitalVaginal: 6,
    finishBreasts: 5,
    strip: 5,
    impact: 3,
    throatControl: 3,
    anal: 3,
    finishFace: 3,
    manual: 3,
    finishAnal: 2,
  },
  {
    kiss: 6,
    fellatioReceive: 6,
    vaginal: 6,
    strip: 5,
    breastPlay: 5,
    impact: 3,
    throatControl: 3,
    anal: 2,
  }
);

/** Wil — young, eager romantic fantasy. */
export const WIL_SEXUAL_APPETITES: SexualAppetites = apps(
  {
    kiss: 7,
    vaginal: 7,
    breastPlay: 7,
    finishVaginal: 7,
    cunnilingusGive: 6,
    nippleOralGive: 6,
    digitalVaginal: 6,
    finishBreasts: 6,
    strip: 6,
    anal: 3,
    impact: 4,
    finishFace: 4,
    throatControl: 4,
  },
  {
    fellatioReceive: 7,
    kiss: 7,
    strip: 6,
    breastPlay: 6,
    vaginal: 6,
    anal: 2,
    impact: 4,
  }
);

/** Matthew — quiet, private, classic. */
export const MATTHEW_SEXUAL_APPETITES: SexualAppetites = apps(
  {
    vaginal: 7,
    finishVaginal: 7,
    kiss: 6,
    breastPlay: 6,
    cunnilingusGive: 5,
    digitalVaginal: 5,
    strip: 5,
    impact: 3,
    finishFace: 3,
    anal: 3,
    throatControl: 3,
  },
  {
    fellatioReceive: 6,
    kiss: 6,
    strip: 5,
    vaginal: 5,
    anal: 2,
    impact: 3,
  }
);

/** Dorcas — attentive husband; oral care + vaginal. */
export const DORCAS_SEXUAL_APPETITES: SexualAppetites = apps(
  {
    vaginal: 8,
    finishVaginal: 8,
    kiss: 7,
    breastPlay: 7,
    digitalVaginal: 7,
    cunnilingusGive: 7,
    prepLick: 7,
    finishBreasts: 6,
    nippleOralGive: 6,
    strip: 5,
    mammary: 5,
    impact: 2,
    finishFace: 3,
    anal: 3,
    throatControl: 2,
    manual: 2,
  },
  {
    fellatioReceive: 7,
    kiss: 7,
    finishOral: 6,
    vaginal: 6,
    breastPlay: 5,
    strip: 5,
    anal: 2,
    impact: 2,
  }
);

/** Brigand — rough lead; almost no yield desire. */
export const BRIGAND_SEXUAL_APPETITES: SexualAppetites = apps(
  {
    vaginal: 8,
    impact: 8,
    strip: 8,
    finishFace: 8,
    finishBreasts: 7,
    throatControl: 7,
    manual: 7,
    anal: 7,
    finishBody: 7,
    finishOral: 6,
    breastPlay: 6,
    digitalVaginal: 5,
    cunnilingusGive: 4,
    kiss: 3,
    prepLick: 3,
  },
  {
    fellatioReceive: 4,
    strip: 3,
    impact: 2,
    anal: 2,
    kiss: 3,
    vaginal: 3,
  }
);

/** Erk — bookish soft fantasy. */
export const ERK_SEXUAL_APPETITES: SexualAppetites = apps(
  {
    kiss: 7,
    breastPlay: 6,
    vaginal: 6,
    finishVaginal: 6,
    cunnilingusGive: 5,
    digitalVaginal: 5,
    strip: 4,
    impact: 2,
    anal: 2,
    finishFace: 2,
    throatControl: 2,
    manual: 2,
  },
  {
    fellatioReceive: 7,
    kiss: 7,
    breastPlay: 6,
    strip: 5,
    vaginal: 5,
    anal: 2,
    impact: 2,
  }
);

/** Black Fang Shaman (M) — darker/rougher lead. */
export const BLACKFANG_SHAMAN_M_SEXUAL_APPETITES: SexualAppetites = apps(
  {
    anal: 7,
    vaginal: 7,
    finishBody: 7,
    finishAnal: 6,
    impact: 6,
    strip: 6,
    throatControl: 6,
    cunnilingusGive: 5,
    finishFace: 5,
    kiss: 4,
  },
  {
    anal: 5,
    fellatioReceive: 5,
    strip: 5,
    impact: 4,
  }
);

/** Amberyl — prefers being led and attended; cunnilingusGive aversion. */
export const AMBERYL_SEXUAL_APPETITES: SexualAppetites = apps(
  {
    kiss: 6,
    breastPlay: 5,
    sheathe: 5,
    fellatioGive: 5,
    digitalVaginal: 5,
    cunnilingusGive: 2,
    impact: 2,
    throatControl: 2,
    manual: 3,
  },
  {
    cunnilingusReceive: 8,
    kiss: 8,
    vaginal: 7,
    breastPlay: 7,
    nippleOralReceive: 7,
    strip: 7,
    finishVaginal: 6,
    finishBreasts: 6,
    digitalVaginal: 6,
    monsPlay: 6,
    buttockPlay: 6,
    fellatioGive: 5,
    finishOral: 5,
    finishFace: 4,
    anal: 3,
    impact: 4,
    throatControl: 4,
    cunnilingusGive: 2,
  }
);

/** Lyn — modest romantic yield. */
export const LYN_SEXUAL_APPETITES: SexualAppetites = apps(
  {
    kiss: 6,
    breastPlay: 5,
    sheathe: 4,
    fellatioGive: 4,
    cunnilingusGive: 2,
    impact: 2,
    anal: 2,
    throatControl: 2,
    finishFace: 2,
  },
  {
    kiss: 7,
    cunnilingusReceive: 6,
    vaginal: 6,
    breastPlay: 6,
    nippleOralReceive: 5,
    strip: 5,
    finishVaginal: 5,
    anal: 2,
    impact: 3,
    fellatioGive: 3,
    manual: 2,
    cunnilingusGive: 2,
  }
);

/** Serra — attention / breast-forward. */
export const SERRA_SEXUAL_APPETITES: SexualAppetites = apps(
  {
    kiss: 7,
    breastPlay: 7,
    nippleOralGive: 6,
    nippleOralReceive: 6,
    sheathe: 6,
    strip: 6,
    vaginal: 6,
    fellatioGive: 5,
    digitalVaginal: 5,
    impact: 5,
    anal: 3,
    cunnilingusGive: 2,
  },
  {
    breastPlay: 8,
    nippleOralReceive: 8,
    kiss: 7,
    cunnilingusReceive: 6,
    strip: 6,
    finishBreasts: 6,
    vaginal: 6,
    monsPlay: 6,
    finishFace: 5,
    fellatioGive: 5,
    anal: 3,
    throatControl: 4,
    cunnilingusGive: 2,
  }
);

/** Florina — WW oral give exception; timid on impact. */
export const FLORINA_SEXUAL_APPETITES: SexualAppetites = apps(
  {
    cunnilingusGive: 8,
    kiss: 7,
    digitalVaginal: 7,
    prepLick: 7,
    breastPlay: 6,
    nippleOralGive: 6,
    sheathe: 4,
    buttockPlay: 5,
    impact: 2,
    throatControl: 2,
    finishFace: 2,
    manual: 2,
    fellatioGive: 4,
  },
  {
    kiss: 8,
    cunnilingusReceive: 7,
    breastPlay: 6,
    digitalVaginal: 6,
    strip: 5,
    nippleOralReceive: 6,
    vaginal: 5,
    cunnilingusGive: 6,
    anal: 2,
    impact: 2,
    fellatioGive: 4,
  }
);

/** Sapphira — romantic yield; soft lead. */
export const SAPPHIRA_SEXUAL_APPETITES: SexualAppetites = apps(
  {
    kiss: 7,
    breastPlay: 6,
    sheathe: 5,
    nippleOralGive: 5,
    fellatioGive: 4,
    cunnilingusGive: 2,
    impact: 3,
    anal: 3,
  },
  {
    kiss: 7,
    cunnilingusReceive: 7,
    vaginal: 7,
    strip: 6,
    finishVaginal: 6,
    breastPlay: 7,
    nippleOralReceive: 6,
    finishBreasts: 5,
    anal: 3,
    impact: 4,
    throatControl: 4,
    cunnilingusGive: 2,
  }
);

/** Natalie — marital receive comfort; soft fellatio give. */
export const NATALIE_SEXUAL_APPETITES: SexualAppetites = apps(
  {
    kiss: 7,
    breastPlay: 6,
    fellatioGive: 6,
    sheathe: 5,
    prepLick: 5,
    cunnilingusGive: 2,
    impact: 2,
    finishFace: 3,
    throatControl: 2,
  },
  {
    vaginal: 8,
    kiss: 8,
    finishVaginal: 8,
    cunnilingusReceive: 7,
    breastPlay: 7,
    nippleOralReceive: 6,
    digitalVaginal: 6,
    strip: 6,
    finishBreasts: 5,
    monsPlay: 6,
    fellatioGive: 5,
    anal: 3,
    impact: 3,
    manual: 2,
    cunnilingusGive: 2,
  }
);

/** Lucy — gentle; near-floor lead appetite. */
export const LUCY_SEXUAL_APPETITES: SexualAppetites = apps(
  {
    kiss: 6,
    breastPlay: 4,
    sheathe: 3,
    fellatioGive: 3,
    cunnilingusGive: 2,
    impact: 1,
    anal: 1,
    throatControl: 1,
    finishFace: 1,
    manual: 1,
  },
  {
    kiss: 7,
    cunnilingusReceive: 6,
    breastPlay: 5,
    vaginal: 5,
    strip: 4,
    nippleOralReceive: 4,
    anal: 1,
    impact: 2,
    fellatioGive: 2,
    finishFace: 2,
    cunnilingusGive: 2,
  }
);

/** Black Fang Shaman (F) — willing to lead rough/digital; less cunnilingus aversion. */
export const BLACKFANG_SHAMAN_F_SEXUAL_APPETITES: SexualAppetites = apps(
  {
    digitalVaginal: 7,
    cunnilingusGive: 6,
    sheathe: 6,
    impact: 6,
    strip: 6,
    kiss: 5,
    breastPlay: 5,
    anal: 5,
    finishFace: 4,
  },
  {
    strip: 6,
    digitalVaginal: 6,
    impact: 5,
    vaginal: 5,
    cunnilingusReceive: 5,
    finishBody: 5,
    anal: 4,
    fellatioGive: 4,
  }
);

/** Cold Mercenary — methodical cruel lead; controlled, prep-aware, surprise-anal / deny. */
export const MERC_COLD_SEXUAL_APPETITES: SexualAppetites = apps(
  {
    anal: 8,
    vaginal: 7,
    digitalVaginal: 7,
    digitalAnal: 8,
    throatControl: 7,
    impact: 6,
    strip: 6,
    finishAnal: 7,
    finishBody: 6,
    finishFace: 5,
    cunnilingusGive: 5,
    prepLick: 6,
    intercrural: 6,
    kiss: 3,
    breastPlay: 4,
    finishVaginal: 5,
    manual: 5,
  },
  {
    fellatioReceive: 4,
    strip: 3,
    anal: 3,
    impact: 3,
    kiss: 2,
    vaginal: 3,
  }
);

/** Deny Mercenary — teasing deny sadist; clitAvoid / mean deny as identity. */
export const MERC_DENY_SEXUAL_APPETITES: SexualAppetites = apps(
  {
    digitalVaginal: 8,
    cunnilingusGive: 7,
    monsPlay: 7,
    impact: 6,
    strip: 6,
    buttockPlay: 6,
    kiss: 5,
    breastPlay: 5,
    nippleOralGive: 5,
    sheathe: 5,
    throatControl: 5,
    anal: 4,
    finishFace: 4,
    finishBody: 5,
    manual: 6,
  },
  {
    cunnilingusReceive: 6,
    digitalVaginal: 6,
    strip: 5,
    impact: 5,
    vaginal: 5,
    kiss: 5,
    breastPlay: 5,
    anal: 3,
    fellatioGive: 4,
  }
);

export const CAST_SEXUAL_APPETITES: Record<string, SexualAppetites> = {
  unit_sain: SAIN_SEXUAL_APPETITES,
  unit_kent: KENT_SEXUAL_APPETITES,
  unit_wil: WIL_SEXUAL_APPETITES,
  unit_matthew: MATTHEW_SEXUAL_APPETITES,
  unit_dorcas: DORCAS_SEXUAL_APPETITES,
  unit_brigand: BRIGAND_SEXUAL_APPETITES,
  unit_erk: ERK_SEXUAL_APPETITES,
  unit_blackfang_shaman_m: BLACKFANG_SHAMAN_M_SEXUAL_APPETITES,
  unit_amberyl: AMBERYL_SEXUAL_APPETITES,
  unit_lyn: LYN_SEXUAL_APPETITES,
  unit_serra: SERRA_SEXUAL_APPETITES,
  unit_florina: FLORINA_SEXUAL_APPETITES,
  unit_sapphira: SAPPHIRA_SEXUAL_APPETITES,
  unit_natalie: NATALIE_SEXUAL_APPETITES,
  unit_lucy: LUCY_SEXUAL_APPETITES,
  unit_blackfang_shaman_f: BLACKFANG_SHAMAN_F_SEXUAL_APPETITES,
  unit_merc_cold: MERC_COLD_SEXUAL_APPETITES,
  unit_merc_deny: MERC_DENY_SEXUAL_APPETITES,
};

export function sexualAppetitesForCastId(
  id: string
): SexualAppetites | undefined {
  return CAST_SEXUAL_APPETITES[id];
}

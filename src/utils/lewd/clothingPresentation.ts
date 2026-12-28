/**
 * Clothing presentation → effective allure / charisma.
 *
 * Model: exposure attenuation + garment spice.
 * - Opaque coverage attenuates inherent body allure (nude ≈ full baseline).
 * - Sheer + cling pierce attenuation (form through cloth) — cling is standalone;
 *   wetness may raise sheer and cling separately.
 * - Reveal routes ♀ → allure, ♂ → charisma.
 * - Bias tags remix spice (dancer / military / fine / extravagant / modest).
 */

import type { Unit as DetailedUnit } from '../../types/characters';
import type {
  GarmentPresentation,
  Item,
  ItemTemplate,
  PresentationBias,
} from '../../types/items';
import { getItemTemplate } from '../../data/catalog/itemTemplates';
import { LEWD_TUNING as T } from './lewdTuning';

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function clamp01(n: number): number {
  return clamp(n, 0, 1);
}

export interface PresentationMaterialDefaults {
  opacity01: number;
  wetSheerGain01: number;
  cling01: number;
  wetClingGain01: number;
}

/** Coarse material defaults — style overlays may lighten opacity / raise cling. */
export const PRESENTATION_MATERIAL_DEFAULTS: Record<
  string,
  PresentationMaterialDefaults
> = {
  cloth: {
    opacity01: 0.78,
    wetSheerGain01: 0.28,
    cling01: 0.22,
    wetClingGain01: 0.35,
  },
  leather: {
    opacity01: 0.94,
    wetSheerGain01: 0.04,
    cling01: 0.12,
    wetClingGain01: 0.08,
  },
  wood: {
    opacity01: 1,
    wetSheerGain01: 0,
    cling01: 0,
    wetClingGain01: 0,
  },
  iron: {
    opacity01: 1,
    wetSheerGain01: 0,
    cling01: 0,
    wetClingGain01: 0,
  },
  lowGradeSteel: {
    opacity01: 1,
    wetSheerGain01: 0,
    cling01: 0,
    wetClingGain01: 0,
  },
  highGradeSteel: {
    opacity01: 1,
    wetSheerGain01: 0,
    cling01: 0,
    wetClingGain01: 0,
  },
  springSteel: {
    opacity01: 1,
    wetSheerGain01: 0,
    cling01: 0,
    wetClingGain01: 0,
  },
  mithril: {
    opacity01: 1,
    wetSheerGain01: 0,
    cling01: 0,
    wetClingGain01: 0,
  },
  adamantite: {
    opacity01: 1,
    wetSheerGain01: 0,
    cling01: 0,
    wetClingGain01: 0,
  },
  unequipped: {
    opacity01: 0,
    wetSheerGain01: 0,
    cling01: 0,
    wetClingGain01: 0,
  },
  body: {
    opacity01: 0,
    wetSheerGain01: 0,
    cling01: 0,
    wetClingGain01: 0,
  },
};

/** Thin / decorative soft styles — lower dry opacity, higher cling. */
const STYLE_SOFTEN: Partial<
  Record<string, Partial<PresentationMaterialDefaults>>
> = {
  slip: { opacity01: 0.52, cling01: 0.4, wetSheerGain01: 0.38, wetClingGain01: 0.4 },
  shortSlip: {
    opacity01: 0.58,
    cling01: 0.36,
    wetSheerGain01: 0.36,
    wetClingGain01: 0.4,
  },
  fullSlip: {
    opacity01: 0.55,
    cling01: 0.38,
    wetSheerGain01: 0.36,
    wetClingGain01: 0.38,
  },
  chemise: {
    opacity01: 0.5,
    cling01: 0.42,
    wetSheerGain01: 0.4,
    wetClingGain01: 0.42,
  },
  fineLinen: {
    opacity01: 0.7,
    cling01: 0.3,
    wetSheerGain01: 0.34,
    wetClingGain01: 0.4,
  },
  risquePanty: { opacity01: 0.55, cling01: 0.35 },
  pegasusPanty: { opacity01: 0.72, cling01: 0.2 },
  tribalCloth: { opacity01: 0.65, cling01: 0.28 },
  breastcloth: { opacity01: 0.68, cling01: 0.25 },
  pegasusBra: { opacity01: 0.75, cling01: 0.18 },
};

const SLOT_BODY_WEIGHT: Partial<Record<string, number>> = {
  chest: 1,
  shirt: 0.95,
  undershirt: 0.55,
  leg: 0.7,
  underwear: 0.4,
  back: 0.25,
  shoulder: 0.35,
  waist: 0.15,
  hand: 0.05,
  foot: 0.05,
  shin: 0.2,
  wrist: 0.05,
  head: 0.08,
};

function isArmorWearable(template: ItemTemplate): boolean {
  return template.itemType === 'armor';
}

function styleKey(template: ItemTemplate): string | null {
  if (template.undershirtStyle) {
    if (template.undershirtStyle === 'slip') return 'slip';
    if (template.undershirtStyle === 'shortSlip') return 'shortSlip';
    if (template.undershirtStyle === 'fullSlip') return 'fullSlip';
    if (template.undershirtStyle === 'pegasusBra') return 'pegasusBra';
    if (
      template.undershirtStyle === 'tribalBreastCloth' ||
      /breastcloth/i.test(template.undershirtStyle)
    ) {
      return 'breastcloth';
    }
  }
  if (template.underwearStyle) {
    if (template.underwearStyle === 'risquePanty') return 'risquePanty';
    if (template.underwearStyle === 'pegasusPanty') return 'pegasusPanty';
    if (template.underwearStyle === 'tribalCloth') return 'tribalCloth';
  }
  if (/chemise/i.test(template.templateId) || /chemise/i.test(template.name)) {
    return 'chemise';
  }
  if (/fine-linen/i.test(template.templateId)) return 'fineLinen';
  return null;
}

export function resolveGarmentPresentationParams(
  template: ItemTemplate
): Required<GarmentPresentation> {
  const mat =
    PRESENTATION_MATERIAL_DEFAULTS[template.material] ??
    PRESENTATION_MATERIAL_DEFAULTS.cloth;
  const style = styleKey(template);
  const soften = style ? STYLE_SOFTEN[style] : undefined;
  const authored = template.presentation ?? {};

  const plateLike =
    template.armorClass === 'plate' ||
    template.armorClass === 'chainmail' ||
    (template.material !== 'cloth' &&
      template.material !== 'leather' &&
      template.material !== 'unequipped' &&
      template.material !== 'body' &&
      template.armorClass != null);

  let opacity01 = authored.opacity01 ?? soften?.opacity01 ?? mat.opacity01;
  let wetSheerGain01 =
    authored.wetSheerGain01 ?? soften?.wetSheerGain01 ?? mat.wetSheerGain01;
  let cling01 = authored.cling01 ?? soften?.cling01 ?? mat.cling01;
  let wetClingGain01 =
    authored.wetClingGain01 ?? soften?.wetClingGain01 ?? mat.wetClingGain01;

  if (plateLike && authored.opacity01 == null) {
    opacity01 = 1;
    wetSheerGain01 = 0;
    cling01 = 0;
    wetClingGain01 = 0;
  }

  // Thick wool / short riding tunic: slightly more opaque dry, moderate cling.
  if (
    /wool/i.test(template.templateId) &&
    authored.opacity01 == null &&
    !soften
  ) {
    opacity01 = Math.max(opacity01, 0.88);
    wetSheerGain01 = Math.min(wetSheerGain01, 0.14);
    cling01 = Math.min(cling01, 0.18);
    wetClingGain01 = Math.min(wetClingGain01, 0.22);
  }

  return {
    bias: authored.bias ?? 'neutral',
    opacity01: clamp01(opacity01),
    wetSheerGain01: clamp01(wetSheerGain01),
    cling01: clamp01(cling01),
    wetClingGain01: clamp01(wetClingGain01),
  };
}

export interface GarmentPresentationLine {
  itemId: string;
  templateId: string;
  name: string;
  bias: PresentationBias;
  envWet01: number;
  opacity01: number;
  sheer01: number;
  cling01: number;
  pierce01: number;
  opaqueWeight: number;
  skimpyImpulse: number;
  spiceAllure: number;
  spiceCharisma: number;
  overrideAllure: number;
  overrideCharisma: number;
}

function hemSkimpyImpulse(template: ItemTemplate): number {
  const P = T.bond.clothingPresentation;
  const len = template.garmentLength;
  if (len === 'short') return P.shortHemAllure;
  if (len === 'tunic') return P.shortHemAllure * 0.35;
  if (len === 'long') return P.longHemAllure;
  if (len === 'full') return P.longHemAllure * 1.2;
  return 0;
}

function biasSpice(
  bias: PresentationBias,
  sex: 'M' | 'F',
  skimpy: number,
  pierce: number
): { allure: number; charisma: number } {
  const P = T.bond.clothingPresentation;
  const b = P.bias[bias] ?? P.bias.neutral;
  const revealImpulse = skimpy * 0.55 + pierce * 0.9;

  if (bias === 'neutral') {
    if (sex === 'F') return { allure: revealImpulse, charisma: 0 };
    return { allure: skimpy * 0.15, charisma: revealImpulse * 0.9 };
  }

  if (bias === 'fine') {
    // ♀ allure only; ♂ charisma only. Style spice > pierce double-count.
    if (sex === 'F') {
      return {
        allure: b.allure + Math.max(0, skimpy) * 0.25 + pierce * 0.15,
        charisma: 0,
      };
    }
    return {
      allure: 0,
      charisma: b.charisma + Math.max(0, skimpy) * 0.15 + pierce * 0.2,
    };
  }

  if (bias === 'extravagant') {
    const total = b.allure + b.charisma + revealImpulse * 0.4;
    if (sex === 'F') {
      const aShare = P.extravagantFemaleAllureShare;
      return { allure: total * aShare, charisma: total * (1 - aShare) };
    }
    const cShare = P.extravagantMaleCharismaShare;
    return { allure: total * (1 - cShare), charisma: total * cShare };
  }

  if (bias === 'military') {
    // Charisma-weighted; short hem / pierce still feed allure (pegasus skirt).
    const allure = Math.max(0, skimpy) * 1.15 + pierce * 0.35 + b.allure * 0.15;
    return {
      allure: sex === 'F' ? allure : allure * 0.25,
      charisma: b.charisma + Math.max(0, skimpy) * 0.15,
    };
  }

  if (bias === 'modest') {
    return {
      allure: b.allure - revealImpulse * 0.2,
      charisma: b.charisma,
    };
  }

  // dancer
  if (sex === 'F') {
    return {
      allure: b.allure + revealImpulse * 0.75,
      charisma: b.charisma * 0.85,
    };
  }
  return {
    allure: b.allure * 0.45 + revealImpulse * 0.25,
    charisma: b.charisma + revealImpulse * 0.55,
  };
}

function softCapSigned(n: number, cap: number): number {
  if (!(cap > 0)) return n;
  const s = n < 0 ? -1 : 1;
  const a = Math.abs(n);
  if (a <= cap) return n;
  return s * (cap + (a - cap) / (1 + (a - cap)));
}

export interface ClothingPresentationBreakdown {
  baseAllure: number;
  baseCharisma: number;
  outfitOpaque01: number;
  formPierce01: number;
  bodyShownAllure: number;
  revealAllure: number;
  revealCharisma: number;
  spiceAllure: number;
  spiceCharisma: number;
  wetNote: string | null;
  effectiveAllure: number;
  effectiveCharisma: number;
  garments: GarmentPresentationLine[];
}

function listWornArmor(itemsById: Record<string, Item> | undefined): Item[] {
  if (!itemsById) return [];
  return Object.values(itemsById).filter((it) => {
    if (!it.equippedSlot) return false;
    const t = getItemTemplate(it.templateId);
    return !!t && isArmorWearable(t);
  });
}

/**
 * Aggregate worn presentation for a unit.
 * Pass equipped `itemsById` (Lab / cast inventory). Missing wardrobe ≈ nude baseline.
 */
export function clothingPresentationBreakdown(
  unit: DetailedUnit,
  itemsById?: Record<string, Item>
): ClothingPresentationBreakdown {
  const P = T.bond.clothingPresentation;
  const sex = unit.sex;
  const baseAllure = unit.lewdStats.static.allure;
  const baseCharisma = unit.lewdStats.static.charisma;

  const worn = listWornArmor(itemsById);
  const garments: GarmentPresentationLine[] = [];

  let opaqueAcc = 0;
  let pierceAcc = 0;
  let spiceAllure = 0;
  let spiceCharisma = 0;
  let overrideAllure = 0;
  let overrideCharisma = 0;
  let maxWet = 0;

  for (const item of worn) {
    const template = getItemTemplate(item.templateId);
    if (!template) continue;

    const params = resolveGarmentPresentationParams(template);
    const envWet01 = clamp01(item.lewdStats?.envWet01 ?? 0);
    maxWet = Math.max(maxWet, envWet01);

    const sheer01 = clamp01(
      1 - params.opacity01 + envWet01 * params.wetSheerGain01
    );
    const clingLive = clamp01(params.cling01 + envWet01 * params.wetClingGain01);
    // Sheer and cling converge for form-through-cloth (not a wet-specific flag).
    const pierce01 = clamp01(1 - (1 - sheer01) * (1 - clingLive * 0.85));

    const slotW = SLOT_BODY_WEIGHT[template.slot] ?? 0.2;
    const plateBoost =
      template.armorClass === 'plate' || template.armorClass === 'chainmail'
        ? P.plateOpaque
        : params.opacity01;
    const opaqueWeight = slotW * plateBoost * (1 - sheer01 * 0.85);
    opaqueAcc += opaqueWeight;

    const pierceWeight = slotW * pierce01;
    pierceAcc += pierceWeight;

    const skimpy = hemSkimpyImpulse(template) * slotW;
    const spice = biasSpice(params.bias, sex, skimpy, pierce01 * slotW);

    const oA = item.lewdStats?.bonus?.allure ?? 0;
    const oC = item.lewdStats?.bonus?.charisma ?? 0;
    overrideAllure += oA;
    overrideCharisma += oC;
    spiceAllure += spice.allure;
    spiceCharisma += spice.charisma;

    garments.push({
      itemId: item.id,
      templateId: template.templateId,
      name: template.name,
      bias: params.bias,
      envWet01,
      opacity01: params.opacity01,
      sheer01,
      cling01: clingLive,
      pierce01,
      opaqueWeight,
      skimpyImpulse: skimpy,
      spiceAllure: spice.allure,
      spiceCharisma: spice.charisma,
      overrideAllure: oA,
      overrideCharisma: oC,
    });
  }

  const outfitOpaque01 = clamp01(1 - Math.exp(-opaqueAcc * 1.1));
  const formPierce01 = clamp01(1 - Math.exp(-pierceAcc * 1.15));

  // Exposure attenuation + pierce recover (nude → full base allure for ♀ path).
  const attenuated = baseAllure * (1 - outfitOpaque01);
  const pierceRecover = baseAllure * formPierce01 * P.pierceRecover;

  let bodyShownAllure = 0;
  let revealAllure = 0;
  let revealCharisma = 0;

  if (sex === 'F') {
    // Exposure ceiling: attenuated + pierce ≤ inherent (nude = full base).
    // Garment spice may still sit on top (dancer cut, wet-shirt drama).
    bodyShownAllure = attenuated;
    revealAllure = Math.min(pierceRecover, Math.max(0, baseAllure - attenuated));
    revealCharisma = 0;
  } else {
    // Males: inherent allure barely from exposure; pierce/cling → charisma.
    bodyShownAllure = attenuated * 0.25;
    revealAllure = Math.min(
      pierceRecover * 0.15,
      Math.max(0, baseAllure * 0.25 - bodyShownAllure)
    );
    revealCharisma = (baseCharisma * 0.15 + baseAllure * 0.35) * formPierce01;
  }

  spiceAllure = softCapSigned(spiceAllure, P.spiceSoftCap);
  spiceCharisma = softCapSigned(spiceCharisma, P.spiceSoftCap);

  const effectiveAllure = clamp(
    bodyShownAllure + revealAllure + spiceAllure + overrideAllure,
    0,
    10
  );
  const effectiveCharisma = clamp(
    baseCharisma + revealCharisma + spiceCharisma + overrideCharisma,
    0,
    10
  );

  const wetNote =
    maxWet >= 0.45
      ? `envWet max ${(maxWet * 100).toFixed(0)}% · sheer/cling raised`
      : null;

  return {
    baseAllure,
    baseCharisma,
    outfitOpaque01,
    formPierce01,
    bodyShownAllure,
    revealAllure,
    revealCharisma,
    spiceAllure,
    spiceCharisma,
    wetNote,
    effectiveAllure,
    effectiveCharisma,
    garments,
  };
}

export function effectiveAllure(
  unit: DetailedUnit,
  itemsById?: Record<string, Item>
): number {
  return clothingPresentationBreakdown(unit, itemsById).effectiveAllure;
}

export function effectiveCharisma(
  unit: DetailedUnit,
  itemsById?: Record<string, Item>
): number {
  return clothingPresentationBreakdown(unit, itemsById).effectiveCharisma;
}

/** effectiveAllure 5 → ×1; used with physicalAttraction heat. */
export function presentationHeatMult(effectiveAllureScore: number): number {
  const span = T.bond.clothingPresentation.presentationHeatHalfSpan;
  const a = Number.isFinite(effectiveAllureScore) ? effectiveAllureScore : 5;
  const m = 1 + ((a - 5) / 5) * span;
  return clamp(m, 1 - span, 1 + span);
}

export function presentationPushMult(effectiveAllureScore: number): number {
  const span = T.bond.clothingPresentation.presentationPushHalfSpan;
  const a = Number.isFinite(effectiveAllureScore) ? effectiveAllureScore : 5;
  const m = 1 + ((a - 5) / 5) * span;
  return clamp(m, 1 - span, 1 + span);
}

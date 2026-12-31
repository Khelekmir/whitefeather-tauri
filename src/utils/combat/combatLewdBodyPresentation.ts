/**
 * Thin body-presentation overlay on ForcedPostureIntent + aggressor stance.
 * Same hold / stance class; knobs change reach and which approach styles unlock.
 *
 * Live:
 * - hipRaise01 (pinProne) — vulva rear oral / rear IC angle
 * - backArch01 (handsKneesRear) — hollow (shoulders high, back curved up) vs
 *   arched-down / open (chest lowered; breasts may press ground). HK couples
 *   thighOpen both ways (opening parts legs; closing pulls them shut).
 *   Closed (hollow + clamped) → shallow V + IC; open → deep V/A + vulva oral.
 * - thighOpen01 (pinSupine primarily; also coupled on HK) — missionary / cunni;
 *   digital exempt. Face-up IC is NOT gated by thighOpen — clamp boosts IC stim.
 *   Prone does NOT couple hipRaise ↔ thighOpen.
 * Combative defaults: shut / hollow / flat.
 */

import type { ForcedPostureIntent } from './forcePosture';
import type { AggressorRelativeStanceId } from '../../data/combat/combatLewdAggressorStances';
import { COMBAT_TUNING } from './combatTuning';
import type { BondSnapshot } from '../lewd/intimacyBond';

export interface CombatLewdBodyPresentation {
  /**
   * Prone face-down: pelvis lifted toward aggressor.
   * Below HIP_RAISE_VULVA_ORAL_MIN → flat dorsal (anus/perineum only for oral).
   */
  hipRaise01: number;
  /**
   * Hands & knees: hollow vs arched-down (chest drop).
   * Low = hollow — shoulders high, back curved up; IC + shallow only.
   * High = arched down — chest toward / on the ground; deep V/A + vulva oral.
   * On HK, open tracks thighOpen (coupled).
   */
  backArch01: number;
  /**
   * Supine (and HK-coupled): thighs parted.
   * Low = clamped / combative — blocks missionary shaft + cunni; digital still reaches.
   * On HK closed band, clamped thighs are required for rear IC.
   */
  thighOpen01: number;
}

/** Style / reach gate: vulva oral on prone needs at least this hip raise. */
export const HIP_RAISE_VULVA_ORAL_MIN = 0.45;
/** Rear / prone intercrural needs hips angled (flat belly = no thigh channel). */
export const HIP_RAISE_REAR_IC_MIN = 0.4;

/** HK vulva-from-behind oral needs chest-down (arched down) open. */
export const BACK_ARCH_VULVA_ORAL_MIN = 0.45;
/** HK deep / hard / cruel penetrate needs the same open band. */
export const BACK_ARCH_DEEP_PENETRATE_MIN = 0.45;
/**
 * HK rear IC only while still closed (hollow / not yet arched down).
 * At or below this arch; above → IC locked, deep path opens later.
 */
export const BACK_ARCH_IC_MAX = 0.35;
/**
 * @deprecated Use {@link BACK_ARCH_IC_MAX}. Old “IC needs arch” semantics inverted.
 */
export const BACK_ARCH_REAR_IC_MIN = BACK_ARCH_IC_MAX;
/** HK rear IC also needs thighs still clamped (body off ground allows IC without open). */
export const THIGH_OPEN_HK_IC_MAX = 0.35;

/** Face-up vaginal / anal / sheathe missionary. */
export const THIGH_OPEN_MISSIONARY_MIN = 0.45;
/** Face-up cunnilingus / oral-give on vulva. */
export const THIGH_OPEN_CUNNI_MIN = 0.4;
/** Face-up trib soft floor (face-up IC is not thigh-gated). */
export const THIGH_OPEN_TRIB_MIN = 0.35;
/**
 * @deprecated Use {@link THIGH_OPEN_TRIB_MIN}. Name implied face-up IC gating.
 */
export const THIGH_OPEN_IC_MIN = THIGH_OPEN_TRIB_MIN;
/**
 * Below this, legs count as clamped for full pants/panty strip.
 * Aside + pullDown remain allowed.
 */
export const THIGH_OPEN_CLAMP_STRIP_MAX = 0.35;

export function createDefaultBodyPresentation(
  _partial?: Partial<CombatLewdBodyPresentation>
): CombatLewdBodyPresentation {
  return {
    hipRaise01: 0,
    backArch01: 0,
    thighOpen01: 0,
    ..._partial,
  };
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

export function normalizeBodyPresentation(
  p: CombatLewdBodyPresentation | null | undefined
): CombatLewdBodyPresentation {
  if (!p) return createDefaultBodyPresentation();
  return {
    hipRaise01: clamp01(p.hipRaise01 ?? 0),
    backArch01: clamp01(p.backArch01 ?? 0),
    thighOpen01: clamp01(p.thighOpen01 ?? 0),
  };
}

/** Lab / test: set hip raise (other knobs unchanged). */
export function withHipRaise01(
  presentation: CombatLewdBodyPresentation,
  hipRaise01: number
): CombatLewdBodyPresentation {
  return normalizeBodyPresentation({
    ...presentation,
    hipRaise01,
  });
}

/** Lab / test: set thigh open (other knobs unchanged). */
export function withThighOpen01(
  presentation: CombatLewdBodyPresentation,
  thighOpen01: number
): CombatLewdBodyPresentation {
  return normalizeBodyPresentation({
    ...presentation,
    thighOpen01,
  });
}

/** Lab / test: set back arch (other knobs unchanged). */
export function withBackArch01(
  presentation: CombatLewdBodyPresentation,
  backArch01: number
): CombatLewdBodyPresentation {
  return normalizeBodyPresentation({
    ...presentation,
    backArch01,
  });
}

/**
 * Lab / HK: set arched-down open and couple thighs both ways.
 * Opening: thighs rise to at least backArch01 (chest drop needs legs parted).
 * Closing: thighs fall with arch so closed-band IC + mule-kick can return.
 * Thighs may stay wider than arch while opening; closing never leaves them above arch.
 */
export function withHkOpen01(
  presentation: CombatLewdBodyPresentation,
  backArch01: number
): CombatLewdBodyPresentation {
  const arch = clamp01(backArch01);
  const p = normalizeBodyPresentation(presentation);
  const thighOpen01 =
    arch + 1e-6 >= p.backArch01
      ? Math.max(p.thighOpen01, arch)
      : Math.min(p.thighOpen01, arch);
  return normalizeBodyPresentation({
    ...p,
    backArch01: arch,
    thighOpen01,
  });
}

/**
 * True when prone oral may target the vulva (hips presented).
 * Flat belly → false even on proneKneelRearOral.
 */
export function proneVulvaOralUnlocked(
  presentation: CombatLewdBodyPresentation | null | undefined
): boolean {
  return (
    normalizeBodyPresentation(presentation).hipRaise01 + 1e-6 >=
    HIP_RAISE_VULVA_ORAL_MIN
  );
}

/** True when thighs are still clamped shut enough to block full lower strip. */
export function legsClampedForStrip(
  presentation: CombatLewdBodyPresentation | null | undefined
): boolean {
  return (
    normalizeBodyPresentation(presentation).thighOpen01 + 1e-6 <
    THIGH_OPEN_CLAMP_STRIP_MAX
  );
}

export function missionaryThighsUnlocked(
  presentation: CombatLewdBodyPresentation | null | undefined
): boolean {
  return (
    normalizeBodyPresentation(presentation).thighOpen01 + 1e-6 >=
    THIGH_OPEN_MISSIONARY_MIN
  );
}

export function cunniThighsUnlocked(
  presentation: CombatLewdBodyPresentation | null | undefined
): boolean {
  return (
    normalizeBodyPresentation(presentation).thighOpen01 + 1e-6 >=
    THIGH_OPEN_CUNNI_MIN
  );
}

/** Short Stage / log bit when presentation matters for this intent. */
export function bodyPresentationLabel(
  intent: ForcedPostureIntent,
  presentation: CombatLewdBodyPresentation | null | undefined
): string | null {
  const p = normalizeBodyPresentation(presentation);
  if (intent === 'pinProne') {
    if (p.hipRaise01 + 1e-6 >= HIP_RAISE_VULVA_ORAL_MIN) {
      return `hips raised (${(p.hipRaise01 * 100).toFixed(0)}%)`;
    }
    if (p.hipRaise01 > 0.08) {
      return `hips lifting (${(p.hipRaise01 * 100).toFixed(0)}%)`;
    }
    return 'hips flat';
  }
  if (intent === 'pinSupine') {
    if (p.thighOpen01 + 1e-6 >= THIGH_OPEN_MISSIONARY_MIN) {
      return `thighs open (${(p.thighOpen01 * 100).toFixed(0)}%)`;
    }
    if (p.thighOpen01 > 0.08) {
      return `thighs parting (${(p.thighOpen01 * 100).toFixed(0)}%)`;
    }
    return 'thighs shut';
  }
  if (intent === 'handsKneesRear') {
    const knees =
      p.thighOpen01 - 1e-6 <= THIGH_OPEN_HK_IC_MAX
        ? 'knees together'
        : `knees wide (${(p.thighOpen01 * 100).toFixed(0)}%)`;
    if (p.backArch01 + 1e-6 >= BACK_ARCH_VULVA_ORAL_MIN) {
      return `chest down / arched down (${(p.backArch01 * 100).toFixed(0)}%); ${knees}`;
    }
    if (p.backArch01 - 1e-6 > BACK_ARCH_IC_MAX) {
      return `chest lowering — IC locked, deep not yet (${(p.backArch01 * 100).toFixed(0)}%); ${knees}`;
    }
    if (p.backArch01 > 0.08) {
      return `chest lowering (${(p.backArch01 * 100).toFixed(0)}%); ${knees}`;
    }
    return `back hollow (shoulders high); ${knees}`;
  }
  return null;
}

/**
 * How hard thighs squeeze an IC shaft (0 = wide open, 1 = clamped shut).
 * Used to boost IC stim — not a style gate.
 */
export function intercruralThighSqueeze01(
  presentation: CombatLewdBodyPresentation | null | undefined
): number {
  return 1 - normalizeBodyPresentation(presentation).thighOpen01;
}

/**
 * Combine trusted yield, bond desire, and low will into a 0–1 coax/haul.
 */
export function coax01FromSessionContext(input: {
  trustedAccommodate?: boolean;
  willToResist01: number;
  bond?: BondSnapshot | null;
}): number {
  const will = clamp01(input.willToResist01);
  const bond = input.bond;
  const desire = bond ? clamp01(bond.desire / 100) : 0;
  const heat = bond ? clamp01(bond.desireHeat / 100) : 0;
  return clamp01(
    (input.trustedAccommodate ? 0.35 : 0) +
      desire * 0.28 +
      heat * 0.22 +
      (1 - will) * 0.25
  );
}

export interface AdvanceHipRaiseResult {
  presentation: CombatLewdBodyPresentation;
  delta: number;
  crossedVulvaOralGate: boolean;
  crossedRearIcGate: boolean;
  note: string | null;
}

/**
 * Live hipRaise writer for pinProne.
 * Positive drivers: arousal², coax, act haul, and fear×(1−will) (both required).
 * High will damps lifts; soft decay when cold and un-coaxed.
 */
export function advanceHipRaise(input: {
  intent: ForcedPostureIntent;
  presentation: CombatLewdBodyPresentation;
  /** Victim arousal 0–100. */
  victimArousal01: number;
  /** Victim will to resist 0–1. */
  willToResist01?: number;
  /** Victim fear 0–1 (from emotion / 100). */
  fear01?: number;
  /** Combined haul/coax 0–1. */
  coax01?: number;
  /** Act family haul 0–1. */
  actHaul01?: number;
  seconds?: number;
}): AdvanceHipRaiseResult {
  const p = normalizeBodyPresentation(input.presentation);
  if (input.intent !== 'pinProne') {
    return {
      presentation: p,
      delta: 0,
      crossedVulvaOralGate: false,
      crossedRearIcGate: false,
      note: null,
    };
  }

  const t = COMBAT_TUNING.combatLewd.bodyPresentation.hipRaise;
  const seconds = Math.max(0, input.seconds ?? 1);
  const a = clamp01(Math.max(0, Math.min(100, input.victimArousal01)) / 100);
  const coax = clamp01(input.coax01 ?? 0);
  const haul = clamp01(input.actHaul01 ?? 0);
  const will = clamp01(input.willToResist01 ?? 0.5);
  const fear = clamp01(input.fear01 ?? 0);
  const yieldWill = 1 - will;
  /** Terror + broken fight together present the hips (both must be up). */
  const fearWillYield = fear * yieldWill;

  let delta =
    seconds *
    (t.arousalRate * a * a +
      t.fearWillYieldRate * fearWillYield +
      t.coaxRate * coax +
      t.arousalCoaxCross * a * coax +
      t.actHaulRate * haul);

  if (delta > 0) {
    delta *= 1 - will * t.willResistMult;
  }

  const driversWeak =
    a * 100 < t.decayBelowArousal &&
    fearWillYield < t.decayMaxFearWillYield &&
    coax < t.decayMaxCoax &&
    haul < 0.12;
  if (driversWeak && p.hipRaise01 > 0) {
    delta -= seconds * t.decayPerSecond;
  }

  const before = p.hipRaise01;
  const after = clamp01(before + delta);
  const crossedVulvaOralGate =
    before + 1e-6 < HIP_RAISE_VULVA_ORAL_MIN &&
    after + 1e-6 >= HIP_RAISE_VULVA_ORAL_MIN;
  const crossedRearIcGate =
    before + 1e-6 < HIP_RAISE_REAR_IC_MIN &&
    after + 1e-6 >= HIP_RAISE_REAR_IC_MIN;

  let note: string | null = null;
  if (Math.abs(after - before) >= 0.008) {
    note = crossedVulvaOralGate
      ? `hips raised past vulva-oral gate (${(after * 100).toFixed(0)}%)`
      : crossedRearIcGate
        ? `hips raised past rear-IC gate (${(after * 100).toFixed(0)}%)`
        : after > before
          ? `hips lifting (${(before * 100).toFixed(0)}% → ${(after * 100).toFixed(0)}%)`
          : `hips settling (${(before * 100).toFixed(0)}% → ${(after * 100).toFixed(0)}%)`;
  } else if (crossedVulvaOralGate) {
    note = `hips raised past vulva-oral gate (${(after * 100).toFixed(0)}%)`;
  } else if (crossedRearIcGate) {
    note = `hips raised past rear-IC gate (${(after * 100).toFixed(0)}%)`;
  }

  return {
    presentation: withHipRaise01(p, after),
    delta: after - before,
    crossedVulvaOralGate,
    crossedRearIcGate,
    note,
  };
}

/** True when prone / rear intercrural has enough hip angle. */
export function rearIcHipUnlocked(
  presentation: CombatLewdBodyPresentation | null | undefined
): boolean {
  return (
    normalizeBodyPresentation(presentation).hipRaise01 + 1e-6 >=
    HIP_RAISE_REAR_IC_MIN
  );
}

/** HK vulva-from-behind oral: chest-down open and knees wide (same band as deep). */
export function hkVulvaOralUnlocked(
  presentation: CombatLewdBodyPresentation | null | undefined
): boolean {
  const p = normalizeBodyPresentation(presentation);
  return (
    p.backArch01 + 1e-6 >= BACK_ARCH_VULVA_ORAL_MIN &&
    p.thighOpen01 + 1e-6 >= BACK_ARCH_VULVA_ORAL_MIN
  );
}

/** HK deep / hard / cruel free or approach penetrate: arch and thighs both open. */
export function hkDeepPenetrateUnlocked(
  presentation: CombatLewdBodyPresentation | null | undefined
): boolean {
  const p = normalizeBodyPresentation(presentation);
  return (
    p.backArch01 + 1e-6 >= BACK_ARCH_DEEP_PENETRATE_MIN &&
    p.thighOpen01 + 1e-6 >= BACK_ARCH_DEEP_PENETRATE_MIN
  );
}

/**
 * HK rear IC: only while hollow / closed — body raised off the ground allows
 * thigh-channel sex with clamped legs; arched-down open locks IC.
 */
export function hkRearIcUnlocked(
  presentation: CombatLewdBodyPresentation | null | undefined
): boolean {
  const p = normalizeBodyPresentation(presentation);
  return (
    p.backArch01 - 1e-6 <= BACK_ARCH_IC_MAX &&
    p.thighOpen01 - 1e-6 <= THIGH_OPEN_HK_IC_MAX
  );
}

/** Arms still supporting weight — elbows legal before chest-down open. */
export function hkArmsSupporting(
  presentation: CombatLewdBodyPresentation | null | undefined
): boolean {
  return (
    normalizeBodyPresentation(presentation).backArch01 + 1e-6 <
    BACK_ARCH_DEEP_PENETRATE_MIN
  );
}

/** Knees together / not yet wide — mule-kick legal; IC closed-band uses same ceiling. */
export function hkKneesTogether(
  presentation: CombatLewdBodyPresentation | null | undefined
): boolean {
  return (
    normalizeBodyPresentation(presentation).thighOpen01 - 1e-6 <=
    THIGH_OPEN_HK_IC_MAX
  );
}

/** Clamp HK presentation into the closed band (face-mount lock / shift in). */
export function clampHkPresentationClosed(
  presentation: CombatLewdBodyPresentation | null | undefined
): CombatLewdBodyPresentation {
  const p = normalizeBodyPresentation(presentation);
  return normalizeBodyPresentation({
    ...p,
    backArch01: Math.min(p.backArch01, BACK_ARCH_IC_MAX),
    thighOpen01: Math.min(p.thighOpen01, THIGH_OPEN_HK_IC_MAX),
  });
}

export interface AdvanceBackArchResult {
  presentation: CombatLewdBodyPresentation;
  delta: number;
  crossedVulvaOralGate: boolean;
  /** Left the closed IC band (arch rose past BACK_ARCH_IC_MAX). */
  crossedOutOfIcBand: boolean;
  /** Entered deep / open band (arch ≥ BACK_ARCH_DEEP_PENETRATE_MIN). */
  crossedDeepPenetrateGate: boolean;
  /**
   * @deprecated Alias of crossedOutOfIcBand (old “IC unlock by arching” inverted).
   */
  crossedRearIcGate: boolean;
  note: string | null;
}

/**
 * Live backArch writer for handsKneesRear.
 * Same driver family as hipRaise: arousal, coax, haul, fear×(1−will).
 * High will braces hollow; soft decay when cold.
 * Couples thighOpen both ways via {@link withHkOpen01} (HK only).
 * When `lockChestDownOpen` (HK face-mount), opening is blocked and excess clamps shut.
 */
export function advanceBackArch(input: {
  intent: ForcedPostureIntent;
  presentation: CombatLewdBodyPresentation;
  victimArousal01: number;
  willToResist01?: number;
  fear01?: number;
  coax01?: number;
  actHaul01?: number;
  seconds?: number;
  /** Face-mount / semirecumbent: head must stay up — no chest-down open. */
  lockChestDownOpen?: boolean;
}): AdvanceBackArchResult {
  const p = normalizeBodyPresentation(input.presentation);
  if (input.intent !== 'handsKneesRear') {
    return {
      presentation: p,
      delta: 0,
      crossedVulvaOralGate: false,
      crossedOutOfIcBand: false,
      crossedDeepPenetrateGate: false,
      crossedRearIcGate: false,
      note: null,
    };
  }

  const t = COMBAT_TUNING.combatLewd.bodyPresentation.backArch;
  const seconds = Math.max(0, input.seconds ?? 1);
  const a = clamp01(Math.max(0, Math.min(100, input.victimArousal01)) / 100);
  const coax = clamp01(input.coax01 ?? 0);
  const haul = clamp01(input.actHaul01 ?? 0);
  const will = clamp01(input.willToResist01 ?? 0.5);
  const fear = clamp01(input.fear01 ?? 0);
  const yieldWill = 1 - will;
  const fearWillYield = fear * yieldWill;
  const locked = !!input.lockChestDownOpen;

  let delta =
    seconds *
    (t.arousalRate * a * a +
      t.fearWillYieldRate * fearWillYield +
      t.coaxRate * coax +
      t.arousalCoaxCross * a * coax +
      t.actHaulRate * haul);

  if (delta > 0) {
    delta *= 1 - will * t.willResistMult;
  }

  const driversWeak =
    a * 100 < t.decayBelowArousal &&
    fearWillYield < t.decayMaxFearWillYield &&
    coax < t.decayMaxCoax &&
    haul < 0.12;
  if (driversWeak && p.backArch01 > 0) {
    delta -= seconds * t.decayPerSecond;
  }

  // Face-mount: never open further; pull excess back into the closed band.
  if (locked && delta > 0) delta = 0;

  const before = p.backArch01;
  let after = clamp01(before + delta);
  if (locked) {
    after = Math.min(after, BACK_ARCH_IC_MAX);
  }
  const crossedVulvaOralGate =
    before + 1e-6 < BACK_ARCH_VULVA_ORAL_MIN &&
    after + 1e-6 >= BACK_ARCH_VULVA_ORAL_MIN;
  const crossedDeepPenetrateGate =
    before + 1e-6 < BACK_ARCH_DEEP_PENETRATE_MIN &&
    after + 1e-6 >= BACK_ARCH_DEEP_PENETRATE_MIN;
  const crossedOutOfIcBand =
    before - 1e-6 <= BACK_ARCH_IC_MAX && after - 1e-6 > BACK_ARCH_IC_MAX;

  let note: string | null = null;
  if (locked && before - 1e-6 > BACK_ARCH_IC_MAX && after <= BACK_ARCH_IC_MAX) {
    note = `face-mount keeps head raised — chest-down open locked (${(after * 100).toFixed(0)}%)`;
  } else if (Math.abs(after - before) >= 0.008) {
    note = crossedDeepPenetrateGate
      ? `chest down past deep-penetrate gate (${(after * 100).toFixed(0)}%)`
      : crossedVulvaOralGate
        ? `chest down past vulva-oral gate (${(after * 100).toFixed(0)}%)`
        : crossedOutOfIcBand
          ? `chest lowering — HK IC locked (${(after * 100).toFixed(0)}%)`
          : after > before
            ? `chest lowering (${(before * 100).toFixed(0)}% → ${(after * 100).toFixed(0)}%)`
            : `settling hollow / shoulders high (${(before * 100).toFixed(0)}% → ${(after * 100).toFixed(0)}%)`;
  } else if (crossedDeepPenetrateGate || crossedVulvaOralGate) {
    note = crossedDeepPenetrateGate
      ? `chest down past deep-penetrate gate (${(after * 100).toFixed(0)}%)`
      : `chest down past vulva-oral gate (${(after * 100).toFixed(0)}%)`;
  } else if (crossedOutOfIcBand) {
    note = `chest lowering — HK IC locked (${(after * 100).toFixed(0)}%)`;
  }

  // HK-only couple: chest-down open parts thighs; settling hollow pulls them shut.
  // Face-mount lock also clamps knees shut into the closed band.
  const next = locked
    ? clampHkPresentationClosed(withBackArch01(p, after))
    : withHkOpen01(p, after);

  return {
    presentation: next,
    delta: after - before,
    crossedVulvaOralGate,
    crossedOutOfIcBand,
    crossedDeepPenetrateGate,
    crossedRearIcGate: crossedOutOfIcBand,
    note,
  };
}

/**
 * @deprecated Prefer {@link advanceHipRaise}. Kept for older smokes / Lab probes.
 */
export function stubAdvanceHipRaiseFromArousal(input: {
  intent: ForcedPostureIntent;
  presentation: CombatLewdBodyPresentation;
  victimArousal01: number;
  coax01?: number;
  seconds?: number;
}): CombatLewdBodyPresentation {
  return advanceHipRaise({
    intent: input.intent,
    presentation: input.presentation,
    victimArousal01: input.victimArousal01,
    coax01: input.coax01,
    seconds: input.seconds,
    willToResist01: 0.35,
    actHaul01: 0,
  }).presentation;
}

export interface AdvanceThighOpenResult {
  presentation: CombatLewdBodyPresentation;
  delta: number;
  crossedMissionaryGate: boolean;
  crossedCunniGate: boolean;
  note: string | null;
}

/**
 * Live thighOpen writer for pinSupine.
 * Opens when fear is high OR will is worn down (either), plus arousal / coax / haul.
 * High will × low fear damps opening and decays back toward shut when cold.
 */
export function advanceThighOpen(input: {
  intent: ForcedPostureIntent;
  presentation: CombatLewdBodyPresentation;
  /** Victim arousal 0–100. */
  victimArousal01: number;
  /** Victim will to resist 0–1. */
  willToResist01?: number;
  /** Victim fear 0–1 (from emotion / 100). */
  fear01?: number;
  coax01?: number;
  actHaul01?: number;
  seconds?: number;
}): AdvanceThighOpenResult {
  const p = normalizeBodyPresentation(input.presentation);
  if (input.intent !== 'pinSupine') {
    return {
      presentation: p,
      delta: 0,
      crossedMissionaryGate: false,
      crossedCunniGate: false,
      note: null,
    };
  }

  const t = COMBAT_TUNING.combatLewd.bodyPresentation.thighOpen;
  const seconds = Math.max(0, input.seconds ?? 1);
  const a = clamp01(Math.max(0, Math.min(100, input.victimArousal01)) / 100);
  const coax = clamp01(input.coax01 ?? 0);
  const haul = clamp01(input.actHaul01 ?? 0);
  const will = clamp01(input.willToResist01 ?? 0.5);
  const fear = clamp01(input.fear01 ?? 0);
  const yieldWill = 1 - will;

  let delta =
    seconds *
    (t.arousalRate * a * a +
      t.fearRate * fear * fear +
      t.willYieldRate * yieldWill * yieldWill +
      t.coaxRate * coax +
      t.arousalCoaxCross * a * coax +
      t.actHaulRate * haul);

  // Combative brace: only while fight remains and terror is low.
  const brace01 = will * (1 - fear);
  if (delta > 0) {
    delta *= 1 - brace01 * t.combativeResistMult;
  }

  const driversWeak =
    a * 100 < t.decayBelowArousal &&
    fear < t.decayMaxFear &&
    yieldWill < t.decayMaxWillYield &&
    coax < t.decayMaxCoax &&
    haul < 0.12;
  // Hard hold shut: high brace + weak drivers → no creep open (decay only).
  if (driversWeak && brace01 >= t.decayMinBrace && delta > 0) {
    delta = 0;
  }
  if (driversWeak && brace01 >= t.decayMinBrace && p.thighOpen01 > 0) {
    delta -= seconds * t.decayPerSecond;
  }

  const before = p.thighOpen01;
  const after = clamp01(before + delta);
  const crossedMissionaryGate =
    before + 1e-6 < THIGH_OPEN_MISSIONARY_MIN &&
    after + 1e-6 >= THIGH_OPEN_MISSIONARY_MIN;
  const crossedCunniGate =
    before + 1e-6 < THIGH_OPEN_CUNNI_MIN &&
    after + 1e-6 >= THIGH_OPEN_CUNNI_MIN;

  let note: string | null = null;
  if (Math.abs(after - before) >= 0.008) {
    note = crossedMissionaryGate
      ? `thighs open past missionary gate (${(after * 100).toFixed(0)}%)`
      : crossedCunniGate
        ? `thighs open past cunni gate (${(after * 100).toFixed(0)}%)`
        : after > before
          ? `thighs parting (${(before * 100).toFixed(0)}% → ${(after * 100).toFixed(0)}%)`
          : `thighs clamping (${(before * 100).toFixed(0)}% → ${(after * 100).toFixed(0)}%)`;
  } else if (crossedMissionaryGate || crossedCunniGate) {
    note = crossedMissionaryGate
      ? `thighs open past missionary gate (${(after * 100).toFixed(0)}%)`
      : `thighs open past cunni gate (${(after * 100).toFixed(0)}%)`;
  }

  return {
    presentation: withThighOpen01(p, after),
    delta: after - before,
    crossedMissionaryGate,
    crossedCunniGate,
    note,
  };
}

/**
 * Presentation requirements on an approach style (all listed mins/maxes must pass).
 * Omit / empty = no presentation gate.
 * Max fields gate closed-only styles (e.g. HK IC while hollow + clamped).
 */
export interface CombatApproachPresentationRequires {
  hipRaiseMin?: number;
  backArchMin?: number;
  /** Inclusive ceiling — style only while arch is still at/below this. */
  backArchMax?: number;
  thighOpenMin?: number;
  /** Inclusive ceiling — style only while thighs are still at/below this. */
  thighOpenMax?: number;
}

export function presentationMeetsRequires(
  presentation: CombatLewdBodyPresentation | null | undefined,
  requires: CombatApproachPresentationRequires | null | undefined
): boolean {
  if (!requires) return true;
  const p = normalizeBodyPresentation(presentation);
  if (
    requires.hipRaiseMin != null &&
    p.hipRaise01 + 1e-6 < requires.hipRaiseMin
  ) {
    return false;
  }
  if (
    requires.backArchMin != null &&
    p.backArch01 + 1e-6 < requires.backArchMin
  ) {
    return false;
  }
  if (
    requires.backArchMax != null &&
    p.backArch01 - 1e-6 > requires.backArchMax
  ) {
    return false;
  }
  if (
    requires.thighOpenMin != null &&
    p.thighOpen01 + 1e-6 < requires.thighOpenMin
  ) {
    return false;
  }
  if (
    requires.thighOpenMax != null &&
    p.thighOpen01 - 1e-6 > requires.thighOpenMax
  ) {
    return false;
  }
  return true;
}

/** Stance ids where hip-raise vulva oral is the prove-case. */
export const PRONE_HIP_RAISE_ORAL_STANCES: readonly AggressorRelativeStanceId[] =
  ['proneKneelRearOral'] as const;

/** Stance ids where thigh-open gates face-up shaft / oral (not IC). */
export const SUPINE_THIGH_OPEN_STANCES: readonly AggressorRelativeStanceId[] = [
  'supineMissionary',
  'supineCunniLower',
  'supineKneelTribadism',
] as const;

/** Stance ids where back-arch (chest-down) gates HK open / deep / vulva oral. */
export const HK_BACK_ARCH_STANCES: readonly AggressorRelativeStanceId[] = [
  'hkMounting',
  'hkKneelBehindOral',
] as const;

/**
 * Free penetrate menu / AI: thighOpen min for this mode on this stance, or null
 * when presentation does not gate via thighs alone (e.g. digitalVaginal, HK dual).
 */
export function thighOpenMinForPenetrateMode(
  stanceId: AggressorRelativeStanceId | null | undefined,
  modeId: string
): number | null {
  if (!stanceId) return null;
  if (modeId === 'digitalVaginal' || modeId === 'digitalAnal') return null;
  if (stanceId === 'supineMissionary') {
    if (modeId === 'vaginal' || modeId === 'anal' || modeId === 'sheathe') {
      return THIGH_OPEN_MISSIONARY_MIN;
    }
  }
  if (stanceId === 'supineCunniLower' && modeId === 'oralGive') {
    return THIGH_OPEN_CUNNI_MIN;
  }
  return null;
}

/**
 * Free penetrate presentation block reason, or null when allowed.
 * Supine: thighOpen floors. HK mounting shaft modes: dual open (shallow → Approach).
 * Digital exempt.
 */
export function penetrateModePresentationBlockReason(
  stanceId: AggressorRelativeStanceId | null | undefined,
  modeId: string,
  presentation: CombatLewdBodyPresentation | null | undefined
): string | null {
  if (modeId === 'digitalVaginal' || modeId === 'digitalAnal') return null;

  const thighMin = thighOpenMinForPenetrateMode(stanceId, modeId);
  if (thighMin != null) {
    if (
      normalizeBodyPresentation(presentation).thighOpen01 + 1e-6 <
      thighMin
    ) {
      return 'thighs shut (need them open)';
    }
  }

  if (
    stanceId === 'hkMounting' &&
    (modeId === 'vaginal' || modeId === 'anal' || modeId === 'sheathe')
  ) {
    if (!hkDeepPenetrateUnlocked(presentation)) {
      return 'need chest-down open + knees wide (or use Approach shallow)';
    }
  }

  return null;
}

export function penetrateModeBlockedByPresentation(
  stanceId: AggressorRelativeStanceId | null | undefined,
  modeId: string,
  presentation: CombatLewdBodyPresentation | null | undefined
): boolean {
  return (
    penetrateModePresentationBlockReason(stanceId, modeId, presentation) !=
    null
  );
}

/** @deprecated Prefer {@link penetrateModeBlockedByPresentation}. */
export function penetrateModeBlockedByThighs(
  stanceId: AggressorRelativeStanceId | null | undefined,
  modeId: string,
  presentation: CombatLewdBodyPresentation | null | undefined
): boolean {
  return penetrateModeBlockedByPresentation(stanceId, modeId, presentation);
}

/**
 * Free intercrural touch block reason, or null when allowed.
 * HK: closed-band only. Prone: hip raise. Face-up: ungated (clamp boosts stim).
 */
export function intercruralTouchBlockReason(
  intent: ForcedPostureIntent,
  presentation: CombatLewdBodyPresentation | null | undefined
): string | null {
  if (intent === 'handsKneesRear') {
    if (!hkRearIcUnlocked(presentation)) {
      return 'HK IC needs hollow chest + knees together (or use Approach)';
    }
    return null;
  }
  if (intent === 'pinProne') {
    if (!rearIcHipUnlocked(presentation)) {
      return 'rear IC needs hips raised';
    }
    return null;
  }
  return null;
}

export function intercruralTouchBlockedByPresentation(
  intent: ForcedPostureIntent,
  presentation: CombatLewdBodyPresentation | null | undefined
): boolean {
  return intercruralTouchBlockReason(intent, presentation) != null;
}

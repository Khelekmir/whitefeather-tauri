/**
 * Phase D: per-kind skin + cloth rheology helpers.
 * Anonymous soil stays intensity-only; viscosity only changes stick / migrate /
 * evaporate / cloth through rates.
 */

import type { FluidSoilKind } from '../../types/items';
import { LEWD_TUNING as T } from './lewdTuning';

export interface FluidViscosityProfile {
  /** Bare deposit film stick share mult (higher = stickier). */
  stickMult: number;
  /** Downhill migrate rate mult (higher = runs more). */
  migrateMult: number;
  /** Tacky-in-place evaporate rate mult (higher = dries faster). */
  tackyEvapMult: number;
  /** Cloth through / bleed rate mult (lower = holds blot longer). */
  clothThroughMult: number;
  /** Cloth wet→dry rate mult. */
  clothDryMult: number;
  /** Anal-verge film evaporate mult. */
  vergeEvapMult: number;
}

const BASELINE: FluidViscosityProfile = {
  stickMult: 1,
  migrateMult: 1,
  tackyEvapMult: 1,
  clothThroughMult: 1,
  clothDryMult: 1,
  vergeEvapMult: 1,
};

/** Stub keys ready when oil/mucin become FluidSoilKinds. */
export type ViscosityStubKind = 'oil' | 'mucin';

export type ViscosityKind = FluidSoilKind | ViscosityStubKind;

function clampMult(n: number, lo = 0.05, hi = 2.5): number {
  if (!Number.isFinite(n)) return 1;
  return Math.max(lo, Math.min(hi, n));
}

function normalizeProfile(
  partial: Partial<FluidViscosityProfile> | undefined
): FluidViscosityProfile {
  if (!partial) return { ...BASELINE };
  return {
    stickMult: clampMult(partial.stickMult ?? 1),
    migrateMult: clampMult(partial.migrateMult ?? 1),
    tackyEvapMult: clampMult(partial.tackyEvapMult ?? 1),
    clothThroughMult: clampMult(partial.clothThroughMult ?? 1),
    clothDryMult: clampMult(partial.clothDryMult ?? 1),
    vergeEvapMult: clampMult(partial.vergeEvapMult ?? 1),
  };
}

/** Rheology for a soil kind (or oil/mucin stub). */
export function viscosityForKind(kind: ViscosityKind): FluidViscosityProfile {
  const table = T.cycle.clothSeepage.viscosityByKind;
  const row = table?.[kind as keyof typeof table];
  const profile = normalizeProfile(row);
  // Legacy semen verge mult if table omitted vergeEvapMult historically.
  if (kind === 'semen' && (!row || row.vergeEvapMult == null)) {
    profile.vergeEvapMult = clampMult(
      T.cycle.clothSeepage.skinDrip.vergeSemenEvaporateMult ?? 1.35
    );
  }
  return profile;
}

export function viscosityForSoilKind(kind: FluidSoilKind): FluidViscosityProfile {
  return viscosityForKind(kind);
}

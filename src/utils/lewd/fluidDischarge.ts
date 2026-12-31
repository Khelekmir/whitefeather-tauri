import type {
  Sex,
  SpermEntrySite,
  Unit as DetailedUnit,
} from '../../types/characters';
import { bladderFillForUnit } from './bladderFill';
import { LEWD_TUNING as T } from './lewdTuning';
import {
  resolveHybridClimaxStreams,
  type HybridStreamGateInput,
  type HybridStreamGateResult,
  type OrgasmIntensityResult,
} from './orgasmIntensity';

/**
 * Stub discharge events on climax — foundation for semen / fluids / impregnation.
 * Volumes are relative lab units (not mL yet).
 * ♀ climax may emit zero, one, or both of femaleEjaculate + femaleSquirt.
 */
export type FluidKind =
  | 'semen'
  | 'preEjaculate'
  | 'femaleEjaculate'
  | 'femaleSquirt'
  | 'lubricationSurge';

export type FemaleClimaxSurgeBand = 'modest' | 'strong' | 'soaking';

export interface FluidDischargeEvent {
  fromId: string;
  fromSex: Sex;
  kind: FluidKind;
  /** Relative 0–1+ volume for this beat (truth). */
  volume: number;
  climaxIndex: number;
  note: string;
  /** Deposit / entry site for conception ascent (semen). */
  site?: SpermEntrySite;
  /**
   * Phase F: oral (or future mucosal) volume marked ingested — increments
   * semenConsumed* counters; skips crotch soil + reproduction cohorts.
   */
  swallowed?: boolean;
  /** ♀ surge band — prefer squirt volume when present. */
  surgeBand?: FemaleClimaxSurgeBand;
  /** Share of volume retained in orifice (♀). */
  orificeShare?: number;
  /** Share of volume onto cloth (♀). */
  clothShare?: number;
}

export interface FemaleClimaxVolumeInput {
  edgeAtClimax: number;
  arousalAtClimax: number;
  climaxCountAfter: number;
  lubricationRate01: number;
  orificeWet01: number;
  /**
   * @deprecated Unused after stream split — kept for call-site compatibility.
   */
  characterVolumeMult?: number;
  /** Personal Skene volume mult (eroticFluidTraits.ejaculateVolumeMult). */
  ejaculateVolumeMult?: number;
  /**
   * Squirt reservoir fullness 0–1. When omitted, tuning startFill01 is used.
   * Volume scales from fill; personal trait only affects refill rate.
   */
  bladderFill01?: number;
}

/** Hybrid B+C+A gate context for ♀ stream split. */
export interface FemaleClimaxStreamOpts {
  female: FemaleClimaxVolumeInput;
  /**
   * Attentive-focus / tipPush / intensity gates (hybrid).
   * When omitted, climax is dry (no random stub).
   */
  gate?: HybridStreamGateInput;
  /** Precomputed gate — skips recompute when caller already scored intensity. */
  gateResult?: HybridStreamGateResult;
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

/** Build climax volume input from unit traits + bladder + tip snapshot. */
export function femaleClimaxVolumeInputFromUnit(
  unit: DetailedUnit,
  tip: {
    edgeAtClimax: number;
    arousalAtClimax: number;
    climaxCountAfter: number;
  },
  opts?: { lubricationRate01?: number; orificeWet01?: number }
): FemaleClimaxVolumeInput {
  return {
    edgeAtClimax: tip.edgeAtClimax,
    arousalAtClimax: tip.arousalAtClimax,
    climaxCountAfter: tip.climaxCountAfter,
    lubricationRate01: opts?.lubricationRate01 ?? 0.7,
    orificeWet01: opts?.orificeWet01 ?? 0,
    ejaculateVolumeMult:
      unit.lewdStats.static.eroticFluidTraits?.ejaculateVolumeMult,
    bladderFill01: bladderFillForUnit(unit),
  };
}

export function femaleClimaxSurgeBand(volume: number): FemaleClimaxSurgeBand {
  const S = T.cycle.femaleClimaxStreams.squirt;
  if (volume < S.surgeModestBelow) return 'modest';
  if (volume < S.surgeStrongBelow) return 'strong';
  return 'soaking';
}

/** @deprecated Legacy single-volume helper — prefer stream volumes. */
export function computeFemaleClimaxVolume(
  input: FemaleClimaxVolumeInput
): { volume: number; surgeBand: FemaleClimaxSurgeBand } {
  const F = T.cycle.femaleClimaxFluid;
  const edge01 = clamp01(input.edgeAtClimax / 100);
  const arousal01 = clamp01(input.arousalAtClimax / 100);
  const prior = Math.max(0, input.climaxCountAfter - 1);
  const fatigue = Math.max(
    F.fatigueFloor,
    1 - prior * F.fatiguePerPrior
  );
  const raw =
    F.volumeBase *
    (1 + F.edgeVolumeWeight * edge01) *
    (1 + F.arousalVolumeWeight * arousal01) *
    (1 + F.cycleVolumeWeight * (input.lubricationRate01 - 0.7)) *
    (1 + F.orificeVolumeWeight * Math.min(1, input.orificeWet01)) *
    fatigue *
    (input.characterVolumeMult ?? 1);
  const volume = Math.max(F.volumeMin, Math.min(F.volumeMax, raw));
  return { volume, surgeBand: femaleClimaxSurgeBand(volume) };
}

function priorFatigue(prior: number, per: number, floor: number): number {
  return Math.max(floor, 1 - Math.max(0, prior) * per);
}

/** Skene-scale ejaculate volume (small / tacky). */
export function computeFemaleEjaculateVolume(
  input: FemaleClimaxVolumeInput
): number {
  const E = T.cycle.femaleClimaxStreams.ejaculate;
  const edge01 = clamp01(input.edgeAtClimax / 100);
  const arousal01 = clamp01(input.arousalAtClimax / 100);
  const prior = Math.max(0, input.climaxCountAfter - 1);
  const fatigue = priorFatigue(prior, E.priorFatigue, E.fatigueFloor);
  const personal =
    input.ejaculateVolumeMult != null && input.ejaculateVolumeMult > 0
      ? input.ejaculateVolumeMult
      : 1;
  const raw =
    E.base *
    (1 + E.edgeWeight * edge01) *
    (1 + E.arousalWeight * arousal01) *
    (1 + E.cycleWeight * (input.lubricationRate01 - 0.7)) *
    (1 + E.orificeWetWeight * Math.min(1, input.orificeWet01)) *
    fatigue *
    personal;
  if (raw < E.min * 0.5) return 0;
  return Math.max(E.min, Math.min(E.max, raw));
}

/**
 * Modest squirt volume (clear / thin).
 * Available volume = bladderFill01 × squirt.max; want from edge/arousal.
 * Personal bladderFillMult only affects refill — not this tip's hose.
 */
export function computeFemaleSquirtVolume(
  input: FemaleClimaxVolumeInput
): number {
  const S = T.cycle.femaleClimaxStreams.squirt;
  const edge01 = clamp01(input.edgeAtClimax / 100);
  const arousal01 = clamp01(input.arousalAtClimax / 100);
  const fill = clamp01(
    input.bladderFill01 ?? T.cycle.bladder.startFill01
  );
  const available = fill * S.max;
  if (available < S.min * 0.45) return 0;
  const want =
    S.base *
    (1 + S.edgeWeight * edge01) *
    (1 + S.arousalWeight * arousal01);
  const raw = Math.min(want, available);
  if (raw < S.min * 0.45) return 0;
  return Math.max(S.min, Math.min(S.max, raw));
}

/**
 * Resolve ♀ stream emit flags via hybrid gates (or precomputed result).
 */
export function resolveFemaleStreamGates(
  opts: FemaleClimaxStreamOpts
): HybridStreamGateResult {
  if (opts.gateResult) return opts.gateResult;
  if (opts.gate) return resolveHybridClimaxStreams(opts.gate);
  // No gate → dry (Lab / combat must pass hybrid inputs).
  const dryIntensity: OrgasmIntensityResult = {
    intensity01: 0,
    band: 'quiet',
    label: 'quiet 0%',
    tipPush01: 0,
    edge01: 0,
    arousal01: 0,
    focus01: 0,
    strainPenalty01: 0,
  };
  return {
    emitEjaculate: false,
    emitSquirt: false,
    intensity: dryIntensity,
    note: 'quiet 0% · dry · no gate',
  };
}

/**
 * ♀ climax → zero or more stream events (ejaculate and/or squirt).
 * Hybrid B+C+A: attentive focus → ejaculate; first-peak + peak intensity → squirt.
 */
export function dischargeFemaleClimaxStreams(input: {
  unitId: string;
  climaxCountAfter: number;
  role: 'proactive' | 'recipient';
  streams: FemaleClimaxStreamOpts;
}): FluidDischargeEvent[] {
  const { unitId, climaxCountAfter, role, streams } = input;
  const E = T.cycle.femaleClimaxStreams.ejaculate;
  const S = T.cycle.femaleClimaxStreams.squirt;
  const gate = resolveFemaleStreamGates(streams);
  const out: FluidDischargeEvent[] = [];

  if (gate.emitEjaculate) {
    const volume = computeFemaleEjaculateVolume(streams.female);
    if (volume >= E.min * 0.9) {
      out.push({
        fromId: unitId,
        fromSex: 'F',
        kind: 'femaleEjaculate',
        volume,
        climaxIndex: climaxCountAfter,
        orificeShare: E.orificeShare,
        clothShare: E.clothShare,
        note: `${role} female climax → ejaculate (vol ${volume.toFixed(2)}) · ${gate.note}`,
      });
    }
  }

  if (gate.emitSquirt) {
    const volume = computeFemaleSquirtVolume(streams.female);
    if (volume >= S.min * 0.85) {
      const surgeBand = femaleClimaxSurgeBand(volume);
      out.push({
        fromId: unitId,
        fromSex: 'F',
        kind: 'femaleSquirt',
        volume,
        climaxIndex: climaxCountAfter,
        surgeBand,
        orificeShare: S.orificeShare,
        clothShare: S.clothShare,
        note: `${role} female climax → ${surgeBand} squirt (vol ${volume.toFixed(2)}) · ${gate.note}`,
      });
    }
  }

  if (out.length === 0) {
    // Dry orgasm — explicit zero-volume marker for Lab / reactions (no soil).
    out.push({
      fromId: unitId,
      fromSex: 'F',
      kind: 'femaleEjaculate',
      volume: 0,
      climaxIndex: climaxCountAfter,
      note: `${role} female climax → dry · ${gate.note}`,
    });
  }

  return out;
}

/**
 * One or more discharge events for a climax.
 * ♂ → single semen event; ♀ → stream split (possibly dry marker).
 */
export function dischargesOnClimax(input: {
  unitId: string;
  sex: Sex;
  climaxCountAfter: number;
  role: 'proactive' | 'recipient';
  site?: SpermEntrySite;
  female?: FemaleClimaxVolumeInput;
  /** Hybrid wet/squirt gates (♀). */
  gate?: HybridStreamGateInput;
  gateResult?: HybridStreamGateResult;
}): FluidDischargeEvent[] {
  const { unitId, sex, climaxCountAfter, role, site } = input;
  if (sex === 'M') {
    return [
      {
        fromId: unitId,
        fromSex: sex,
        kind: 'semen',
        volume: Math.max(0.35, 1.05 - (climaxCountAfter - 1) * 0.18),
        climaxIndex: climaxCountAfter,
        site,
        note: `${role} male climax → semen discharge${site ? ` @ ${site}` : ''}`,
      },
    ];
  }

  const female = input.female ?? {
    edgeAtClimax: 70,
    arousalAtClimax: 70,
    climaxCountAfter,
    lubricationRate01: 0.7,
    orificeWet01: 0.3,
  };
  return dischargeFemaleClimaxStreams({
    unitId,
    climaxCountAfter,
    role,
    streams: {
      female,
      gate: input.gate,
      gateResult: input.gateResult,
    },
  });
}

/**
 * @deprecated Prefer dischargesOnClimax (♀ may emit multiple streams).
 * Returns the first event only.
 */
export function dischargeOnClimax(input: {
  unitId: string;
  sex: Sex;
  climaxCountAfter: number;
  role: 'proactive' | 'recipient';
  site?: SpermEntrySite;
  female?: FemaleClimaxVolumeInput;
  gate?: HybridStreamGateInput;
  gateResult?: HybridStreamGateResult;
}): FluidDischargeEvent {
  const list = dischargesOnClimax(input);
  return (
    list[0] ?? {
      fromId: input.unitId,
      fromSex: input.sex,
      kind: input.sex === 'M' ? 'semen' : 'femaleEjaculate',
      volume: 0,
      climaxIndex: input.climaxCountAfter,
      note: `${input.role} climax → empty`,
    }
  );
}

/** Prefer squirt surge band when present; else undefined (dry / ejaculate-only). */
export function primaryFemaleSurgeBand(
  discharges: FluidDischargeEvent[]
): FemaleClimaxSurgeBand | undefined {
  const squirt = discharges.find(
    (d) => d.kind === 'femaleSquirt' && d.volume > 1e-6
  );
  if (squirt?.surgeBand) return squirt.surgeBand;
  return undefined;
}

/** True when a real (non-marker) squirt event is present. */
export function dischargesIncludeSquirt(
  discharges: FluidDischargeEvent[]
): boolean {
  return discharges.some((d) => d.kind === 'femaleSquirt' && d.volume > 1e-6);
}

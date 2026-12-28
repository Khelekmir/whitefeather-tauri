/**
 * Long-term aversion coax: positive-episode ledger + soft ceiling.
 * First slice: anal domain (anus / rectum*) → effective preference for psych debt.
 */

import type {
  CoaxTrustDomain,
  CoaxTrustLedger,
  Unit as DetailedUnit,
} from '../../types/characters';
import type { ResolvedChannel } from './lewdChannels';
import { LEWD_TUNING as T } from './lewdTuning';

const ANAL_PARTS = new Set([
  'anus',
  'rectumShallow',
  'rectumDeep',
]);

export function coaxDomainForPart(targetPart: string): CoaxTrustDomain | null {
  if (ANAL_PARTS.has(targetPart)) return 'anal';
  return null;
}

export function getCoaxTrustLedger(
  unit: DetailedUnit,
  domain: CoaxTrustDomain
): CoaxTrustLedger {
  const raw = unit.lewdStats.dynamic.coaxTrustByDomain?.[domain];
  return {
    trust01: Math.max(0, Math.min(1, raw?.trust01 ?? 0)),
    goodEpisodes: Math.max(0, raw?.goodEpisodes ?? 0),
    freezeCreditsRemaining: Math.max(0, raw?.freezeCreditsRemaining ?? 0),
  };
}

export function preferenceCoaxCapForPart(
  unit: DetailedUnit,
  targetPart: string
): number | null {
  const domain = coaxDomainForPart(targetPart);
  if (!domain) return null;
  const row = unit.lewdStats.itemizedLewd[targetPart];
  const authoredCap = row?.preferenceCoaxCap;
  if (authoredCap != null && authoredCap > 0) return authoredCap;
  return T.psych.preferenceDebt.coaxTrust.defaultCapByDomain[domain] ?? 5.5;
}

/**
 * Effective preference for psych debt / lexicon.
 * Authored baseline + trust toward soft ceiling (never grind past cap).
 */
export function effectivePreferenceForPart(
  unit: DetailedUnit,
  targetPart: string,
  authoredPreference?: number
): number {
  const row = unit.lewdStats.itemizedLewd[targetPart];
  const authored = authoredPreference ?? row?.preference ?? 5;
  const domain = coaxDomainForPart(targetPart);
  if (!domain) return authored;
  const cap = preferenceCoaxCapForPart(unit, targetPart);
  if (cap == null) return authored;
  if (authored >= cap - 1e-6) return authored;
  const { trust01 } = getCoaxTrustLedger(unit, domain);
  return authored + trust01 * (cap - authored);
}

export function isPositiveAnalCoaxEpisode(r: ResolvedChannel): boolean {
  const C = T.psych.preferenceDebt.coaxTrust;
  if (coaxDomainForPart(r.channel.targetPart) == null) return false;
  if (!r.intimacyAllowed || r.clothingBlocked) return false;
  if (r.arousalReadiness === 'hardUnready') return false;
  if (r.overstep || r.stimulation.overMax) return false;
  const authored = r.authoredPreference ?? r.preference;
  const cap = r.preferenceCoaxCap ?? C.defaultCapByDomain.anal;
  // Already at soft ceiling — no further grind.
  if (authored >= cap - 0.05 || r.preference >= cap - 0.05) return false;
  if (r.channel.intensity > r.preferredIntensity + C.intensitySlop) {
    return false;
  }
  if (r.psychQuality < C.minPsychQuality) return false;
  // Still in aversion (effective below neutral): need coax forgiveness.
  if (r.preference < 5 - 1e-6) {
    const forgivenEnough =
      r.preferenceDebtForgiveness01 >= C.minForgiveness ||
      r.preferenceDebt01 <= C.maxEffectiveDebt;
    if (!forgivenEnough) return false;
  }
  return true;
}

export function isBadAnalCoaxEpisode(r: ResolvedChannel): boolean {
  if (coaxDomainForPart(r.channel.targetPart) == null) return false;
  if (!r.intimacyAllowed || r.clothingBlocked) return false;
  if (r.arousalReadiness === 'hardUnready') return false;
  return r.overstep || r.stimulation.overMax;
}

function patchAnalLedger(
  unit: DetailedUnit,
  patch: (prev: CoaxTrustLedger) => CoaxTrustLedger
): DetailedUnit {
  const prev = getCoaxTrustLedger(unit, 'anal');
  const next = patch(prev);
  return {
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      dynamic: {
        ...unit.lewdStats.dynamic,
        coaxTrustByDomain: {
          ...unit.lewdStats.dynamic.coaxTrustByDomain,
          anal: {
            trust01: Math.max(0, Math.min(1, next.trust01)),
            goodEpisodes: Math.max(0, next.goodEpisodes),
            freezeCreditsRemaining: Math.max(
              0,
              next.freezeCreditsRemaining ?? 0
            ),
          },
        },
      },
    },
  };
}

export interface CoaxTrustBeatResult {
  unit: DetailedUnit;
  credited: boolean;
  penalized: boolean;
  trust01: number;
  note: string | null;
}

/**
 * Apply at most one anal coax trust credit (or a bad-episode penalty) per call
 * when encounterGranted is false. Caller tracks encounter coaxTrustGranted.
 */
export function applyAnalCoaxTrustBeat(
  unit: DetailedUnit,
  resolved: ResolvedChannel[],
  opts?: { alreadyGrantedThisEncounter?: boolean }
): CoaxTrustBeatResult {
  const C = T.psych.preferenceDebt.coaxTrust;
  const ledger = getCoaxTrustLedger(unit, 'anal');
  const analResolved = resolved.filter(
    (r) => coaxDomainForPart(r.channel.targetPart) != null
  );
  if (analResolved.length === 0) {
    return {
      unit,
      credited: false,
      penalized: false,
      trust01: ledger.trust01,
      note: null,
    };
  }

  const bad = analResolved.some(isBadAnalCoaxEpisode);
  if (bad) {
    const next = patchAnalLedger(unit, (prev) => ({
      trust01: Math.max(0, prev.trust01 - C.badTrustLoss),
      goodEpisodes: prev.goodEpisodes,
      freezeCreditsRemaining: Math.max(
        prev.freezeCreditsRemaining ?? 0,
        C.badFreezeCredits
      ),
    }));
    const t = getCoaxTrustLedger(next, 'anal').trust01;
    return {
      unit: next,
      credited: false,
      penalized: true,
      trust01: t,
      note: `anal coax setback (trust ${t.toFixed(2)}, freeze ${C.badFreezeCredits})`,
    };
  }

  if (opts?.alreadyGrantedThisEncounter) {
    return {
      unit,
      credited: false,
      penalized: false,
      trust01: ledger.trust01,
      note: null,
    };
  }

  const good = analResolved.find(isPositiveAnalCoaxEpisode);
  if (!good) {
    return {
      unit,
      credited: false,
      penalized: false,
      trust01: ledger.trust01,
      note: null,
    };
  }

  if ((ledger.freezeCreditsRemaining ?? 0) > 0) {
    const next = patchAnalLedger(unit, (prev) => ({
      ...prev,
      freezeCreditsRemaining: Math.max(0, (prev.freezeCreditsRemaining ?? 0) - 1),
    }));
    return {
      unit: next,
      credited: false,
      penalized: false,
      trust01: getCoaxTrustLedger(next, 'anal').trust01,
      note: 'anal coax freeze (no trust credit)',
    };
  }

  const headroom = Math.pow(Math.max(0, 1 - ledger.trust01), C.diminishExp);
  const quality =
    0.55 +
    0.25 * Math.min(1, good.preferenceDebtForgiveness01) +
    0.2 * Math.min(1, good.psychQuality);
  const gain = C.baseTrustGain * headroom * quality;
  if (gain < 0.008) {
    return {
      unit,
      credited: false,
      penalized: false,
      trust01: ledger.trust01,
      note: null,
    };
  }

  const next = patchAnalLedger(unit, (prev) => ({
    trust01: Math.min(1, prev.trust01 + gain),
    goodEpisodes: prev.goodEpisodes + 1,
    freezeCreditsRemaining: 0,
  }));
  const t = getCoaxTrustLedger(next, 'anal').trust01;
  return {
    unit: next,
    credited: true,
    penalized: false,
    trust01: t,
    note: `anal coax trust +${gain.toFixed(2)} → ${t.toFixed(2)}`,
  };
}

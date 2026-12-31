/**
 * Victim "Respond to touch/prep" — replaces binary Resist for soft sexual acts.
 * Emotion weather + ST relationship writers are stubbed pending review of the
 * proposed impact matrix (see applyTouchPrepRespondImpactStub).
 */
import type { BondSnapshot } from '../lewd/intimacyBond';
import type { Unit as DetailedUnit } from '../../types/characters';
import { isColdOrHostileBond } from './combatLewdWill';
import { COMBAT_TUNING } from './combatTuning';

export type TouchPrepRespondId =
  | 'strongResist'
  | 'weakResist'
  | 'fearfullyYield'
  | 'shamefullyYield'
  | 'reluctantlyYield'
  | 'cautiousInvitation'
  | 'eagerAcceptance';

export interface TouchPrepRespondOption {
  id: TouchPrepRespondId;
  label: string;
  available: boolean;
  reason?: string;
  /** Contest → existing resist QTE path. */
  kind: 'resist' | 'yield' | 'invite';
  /** For resist: stronger = easier success / better window later. */
  resistStrength?: 'strong' | 'weak';
}

const LABELS: Record<TouchPrepRespondId, string> = {
  strongResist: 'Strong resist',
  weakResist: 'Weak resist',
  fearfullyYield: 'Fearfully yield',
  shamefullyYield: 'Shamefully yield',
  reluctantlyYield: 'Reluctantly yield',
  cautiousInvitation: 'Cautious invitation',
  eagerAcceptance: 'Eager acceptance',
};

export function listTouchPrepRespondOptions(input: {
  willToResist: number;
  fear: number;
  /** Encounter arousal 0–100. */
  victimArousal: number;
  bond: BondSnapshot;
  /** Aggressor allegiance — enemy forces cold/hostile path. */
  aggressorAllegiance?: DetailedUnit['allegiance'];
}): TouchPrepRespondOption[] {
  const t = COMBAT_TUNING.combatLewd.touchPrepRespond;
  const will = Math.max(0, Math.min(1, input.willToResist));
  const fear = input.fear;
  const arousal = input.victimArousal;
  const bond = input.bond;
  const enemy = input.aggressorAllegiance === 'enemy';
  const coldOrEnemy = enemy || isColdOrHostileBond(bond);
  /** Above-cold, non-enemy standing for invitation gates. */
  const aboveColdNonEnemy = !enemy && !isColdOrHostileBond(bond);

  const out: TouchPrepRespondOption[] = [];

  // Strong resist — high will only
  {
    const ok = will >= t.strongWillMin;
    out.push({
      id: 'strongResist',
      label: LABELS.strongResist,
      available: ok,
      reason: ok
        ? undefined
        : `Need will ≥ ${(t.strongWillMin * 100).toFixed(0)}%`,
      kind: 'resist',
      resistStrength: 'strong',
    });
  }

  // Weak resist — any will remaining
  {
    const ok = will > 0;
    out.push({
      id: 'weakResist',
      label: LABELS.weakResist,
      available: ok,
      reason: ok ? undefined : 'No will to resist',
      kind: 'resist',
      resistStrength: 'weak',
    });
  }

  // Fearfully yield — high fear, any bond
  {
    const ok = fear >= t.fearfullyFearMin;
    out.push({
      id: 'fearfullyYield',
      label: LABELS.fearfullyYield,
      available: ok,
      reason: ok
        ? undefined
        : `Need fear ≥ ${t.fearfullyFearMin.toFixed(0)}`,
      kind: 'yield',
    });
  }

  // Reluctantly yield — cold/enemy, arousal still low
  {
    const ok = coldOrEnemy && arousal <= t.arousalLowMax;
    out.push({
      id: 'reluctantlyYield',
      label: LABELS.reluctantlyYield,
      available: ok,
      reason: !coldOrEnemy
        ? 'Need cold / hostile bond (or enemy aggressor)'
        : arousal > t.arousalLowMax
          ? 'Arousal above low — use Shamefully yield'
          : undefined,
      kind: 'yield',
    });
  }

  // Shamefully yield — same cold/enemy gate, arousal above low
  {
    const ok = coldOrEnemy && arousal > t.arousalLowMax;
    out.push({
      id: 'shamefullyYield',
      label: LABELS.shamefullyYield,
      available: ok,
      reason: !coldOrEnemy
        ? 'Need cold / hostile bond (or enemy aggressor)'
        : arousal <= t.arousalLowMax
          ? 'Arousal still low — use Reluctantly yield'
          : undefined,
      kind: 'yield',
    });
  }

  // Cautious invitation — desireHeat moderate+, fear low, will present, above-cold non-enemy
  {
    const ok =
      aboveColdNonEnemy &&
      will > 0 &&
      fear <= t.fearLowMax &&
      bond.desireHeat >= t.desireHeatModerateMin;
    out.push({
      id: 'cautiousInvitation',
      label: LABELS.cautiousInvitation,
      available: ok,
      reason: !aboveColdNonEnemy
        ? 'Need non-enemy, above-cold relationship'
        : will <= 0
          ? 'No will left'
          : fear > t.fearLowMax
            ? `Need fear ≤ ${t.fearLowMax.toFixed(0)}`
            : bond.desireHeat < t.desireHeatModerateMin
              ? `Need desire heat ≥ ${t.desireHeatModerateMin.toFixed(0)}`
              : undefined,
      kind: 'invite',
    });
  }

  // Eager acceptance — LT desire high OR desireHeat high
  {
    const ok =
      bond.desire >= t.ltDesireHighMin ||
      bond.desireHeat >= t.desireHeatHighMin;
    out.push({
      id: 'eagerAcceptance',
      label: LABELS.eagerAcceptance,
      available: ok,
      reason: ok
        ? undefined
        : `Need LT desire ≥ ${t.ltDesireHighMin.toFixed(0)} or desire heat ≥ ${t.desireHeatHighMin.toFixed(0)}`,
      kind: 'invite',
    });
  }

  return out;
}

/**
 * Stub: proposed emotion weather + ST relationship deltas (review before live writes).
 * Logs only — no meter mutation yet.
 */
export function applyTouchPrepRespondImpactStub(input: {
  responseId: TouchPrepRespondId;
  victimName: string;
  aggressorName: string;
}): { log: string[] } {
  const row = TOUCH_PREP_RESPOND_IMPACT_PROPOSAL[input.responseId];
  return {
    log: [
      `[stub:respond] ${input.victimName} → ${LABELS[input.responseId]} vs ${input.aggressorName}.`,
      `[stub:respond] Emotion (proposed): ${row.emotionBlurb}`,
      `[stub:respond] ST rel (proposed): ${row.stBlurb}`,
    ],
  };
}

/** Proposed impact matrix for designer review (not applied live). */
export const TOUCH_PREP_RESPOND_IMPACT_PROPOSAL: Record<
  TouchPrepRespondId,
  {
    emotionBlurb: string;
    stBlurb: string;
    /** Draft numbers for when approved. */
    emotion?: Partial<
      Record<
        | 'fear'
        | 'anger'
        | 'embarrassment'
        | 'sorrow'
        | 'arousal'
        | 'surprise'
        | 'vulnerability'
        | 'shock',
        number
      >
    >;
    /** Victim→aggressor ST. */
    stTowardAggressor?: Partial<
      Record<
        | 'hurt'
        | 'suspicion'
        | 'warmth'
        | 'desireHeat'
        | 'irritation'
        | 'threat',
        number
      >
    >;
    /** Victim→romantic partners ST (exclusive-interest triangle). */
    stTowardPartners?: Partial<Record<'guilt' | 'hurt', number>>;
  }
> = {
  strongResist: {
    emotionBlurb: 'anger +12–18, fear −4–8, surprise +6',
    stBlurb: 'V→A hurt +8, suspicion +6, warmth −4; irritation +10',
    emotion: { anger: 15, fear: -6, surprise: 6 },
    stTowardAggressor: { hurt: 8, suspicion: 6, warmth: -4, irritation: 10 },
  },
  weakResist: {
    emotionBlurb: 'fear +6–10, anger +4–8, embarrassment +4',
    stBlurb: 'V→A hurt +5, suspicion +4, warmth −2',
    emotion: { fear: 8, anger: 6, embarrassment: 4 },
    stTowardAggressor: { hurt: 5, suspicion: 4, warmth: -2 },
  },
  fearfullyYield: {
    emotionBlurb:
      'fear +8–12, vulnerability +10–14, embarrassment +14–20, sorrow +4',
    stBlurb: 'V→A hurt +6, suspicion +4, warmth −3, threat +4; desireHeat −4',
    emotion: { fear: 10, vulnerability: 12, embarrassment: 16, sorrow: 4 },
    stTowardAggressor: {
      hurt: 6,
      suspicion: 4,
      warmth: -3,
      desireHeat: -4,
      threat: 4,
    },
  },
  reluctantlyYield: {
    emotionBlurb:
      'vulnerability +8–12, embarrassment +10–14, sorrow +6, anger +4',
    stBlurb:
      'V→A hurt +8, warmth −6; V→romantic partner(s) guilt +12–18, hurt +4 (stub partners)',
    emotion: { vulnerability: 10, embarrassment: 12, sorrow: 6, anger: 4 },
    stTowardAggressor: { hurt: 8, warmth: -6 },
    stTowardPartners: { guilt: 15, hurt: 4 },
  },
  shamefullyYield: {
    emotionBlurb:
      'vulnerability +12–16, embarrassment +16–22, arousal +6–10, sorrow +4',
    stBlurb:
      'V→A hurt +5, desireHeat +6, warmth −4; V→partner(s) guilt +14–20, hurt +6',
    emotion: {
      vulnerability: 14,
      embarrassment: 18,
      arousal: 8,
      sorrow: 4,
    },
    stTowardAggressor: { hurt: 5, desireHeat: 6, warmth: -4 },
    stTowardPartners: { guilt: 16, hurt: 6 },
  },
  cautiousInvitation: {
    emotionBlurb:
      'arousal +8–12, vulnerability +4–8, embarrassment +6–10, fear −4',
    stBlurb: 'V→A desireHeat +10–14, warmth +6, hurt −2, suspicion −2',
    emotion: {
      arousal: 10,
      vulnerability: 6,
      embarrassment: 8,
      fear: -4,
      surprise: 4,
    },
    stTowardAggressor: {
      desireHeat: 12,
      warmth: 6,
      hurt: -2,
      suspicion: -2,
    },
  },
  eagerAcceptance: {
    emotionBlurb:
      'arousal +14–20, vulnerability +6–10, embarrassment +4–8, fear −6',
    stBlurb: 'V→A desireHeat +16–22, warmth +10, hurt −4; suspicion −4',
    emotion: {
      arousal: 16,
      vulnerability: 8,
      embarrassment: 6,
      fear: -6,
    },
    stTowardAggressor: {
      desireHeat: 18,
      warmth: 10,
      hurt: -4,
      suspicion: -4,
    },
  },
};

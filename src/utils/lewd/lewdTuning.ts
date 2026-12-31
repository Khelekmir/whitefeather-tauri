/**
 * Knobs for lewd encounter sandbox.
 * Surface model: Arousal / Edge / Discomfort (0–100).
 * Psych vs physio: mental charge can warm someone up; Edge/climax needs erogenous physio.
 */
export const LEWD_TUNING = {
  intensityMin: 1,
  intensityMax: 10,

  /** How far past preferredIntensity still counts as “attuned”. */
  attunedIntensitySlop: 1.0,

  /** Overstep begins this far above preferredIntensity. */
  overstepAbovePreferred: 1.5,

  /**
   * Combat bruise → intimacy: full bruise (1.0) subtracts this many
   * preferred-intensity ranks on the mapped body region.
   */
  bruisePrefIntensityPenalty: 3,

  /**
   * Arousal-warped preferred intensity: baseline prefIntensity climbs with heat.
   * Gate (may we act?) stays separate — this only moves the attunement sweet spot.
   */
  intensityWarp: {
    /** Share of heat01 from encounter arousal 0–100. */
    encounterArousalWeight: 0.8,
    /** Share of heat01 from standing lust 0–100. */
    lustWeight: 0.2,
    /**
     * Minimum intensity ranks of climb span at libido scale.
     * ~2× prior (0.45/0.4) — tip-plateau heat rarely hits heat01=1, so climb
     * needed more voice toward firmer contact in the lived A band.
     */
    spanFloor: 0.9,
    /** Added span per (libido/5); lib 5 → +0.8 before temperament. */
    spanPerLibido: 0.8,
    /** 1 = linear; >1 = late takeoff (need more heat before craving intensity). */
    warpCurve: 1,
    /** Temperament mult on hotSpan (blended primary/secondary). */
    temperament: {
      Sanguine: 1.15,
      Choleric: 1.12,
      Melancholic: 0.82,
      Phlegmatic: 0.88,
    },
    minPreferred: 0.5,
  },

  /**
   * Stim response voice intensity — keyed to measured encounter ranges
   * (plateau/tip A ~45–56, tip edge from minEdge ~22, ♀ afterglow ~40, ♂ ~22).
   * Peak must fire near tip without needing A=80+ or dead E≥70.
   */
  stimResponse: {
    /**
     * intensity01 cutoffs → low / mid / high / peak.
     * Tuned so tip (~A48+edge) → peak/high, ♀ afterglow ~A40 → high/mid,
     * ♂ clarity ~A22 → low, early climb → low/mid.
     */
    intensityBands: {
      lowBelow: 0.34,
      midBelow: 0.44,
      highBelow: 0.56,
    },
    /**
     * intensity01 = arousal×wa + (act×actGate)×wb when not protesting.
     * Act gate keeps cold matched acts from reading as peak moans.
     */
    intensityBlend: {
      arousal: 0.7,
      act: 0.3,
      /** At A=0 act voice share ×floor; at A=1 ×1. */
      actArousalFloor: 0.4,
    },
    /**
     * Edge urgency lift into arousal01 for voice (replaces E≥70 gate).
     * onset≈below minEdge; full≈tip-zone edge so cresting reads peak.
     */
    edgeVoiceLift: {
      onset: 18,
      full: 42,
      maxAdd: 0.14,
    },
  },

  /**
   * Erogenous ranking from catalog sensitivity.
   * Neck ~4.5 → low rank; lips ~6.5 → modest; clit/glans ~9.5+ → near 1.
   */
  erogenous: {
    sensFloor: 1.5,
    sensCeiling: 9.9,
    /** Higher = harsher drop-off for mid-sensitivity parts. */
    curvePower: 2.15,
    /**
     * Even purely psychological / non-erogenous play can raise arousal toward
     * this floor. Kept modest so idle holds plateau below erotic soft-caps;
     * true erogenous zones still climb toward 100 via rank shaping.
     */
    arousalPsychFloor: 30,
    /** Soft-cap shaping: lower = mid zones get a bit more headroom. */
    arousalCapPower: 1.15,
    /** Edge accrual scales with rank^this (neck nearly negligible). */
    edgePhysioPower: 1.85,
    /** Minimum rank before Edge can accrue at all (soft floor). */
    edgeMinRank: 0.18,
  },

  stimulation: {
    a: 2.25,
    b: 0.45,
    c: 0.15,
    perfectBoonDivisor: 5,
    overMaxPenaltyRate: 0.3,
    /**
     * Physio channel scale — raw genital-tier stim should land ~0.4–0.9 attuned,
     * mid zones much lower after erogenous shaping in resolve.
     */
    physioOutputScale: 0.85,
  },

  /**
   * Psychological charge from preference, lust/interest, social bond, intensity match.
   * Can be high for intimate-but-tame acts (neck kiss) without enabling climax.
   * Preference scale: 1–10, **5 = neutral** (see preferenceLexicon.ts).
   * Below 5 → psych debt (signed aversion), not merely a smaller positive.
   */
  psych: {
    /** Scale interest×social×preferenceMatch into 0–1. */
    outputScale: 0.95,
    /** Weight of intensity-match boon inside psych. */
    intensityMatchWeight: 0.35,
    /**
     * Weight of region preference when at/above neutral (like leg).
     * like01 = (pref − 5)/(10 − 5); term = weight × (0.5 + 0.5×like01).
     */
    preferenceWeight: 0.4,
    /** Weight of lust/interest × social. */
    desireContextWeight: 0.45,
    /**
     * Below-neutral aversion. debt01 = (5 − pref)/(5 − 1);
     * term = −debtWeight × debt01 × intimacyScale.
     */
    preferenceDebt: {
      neutral: 5,
      /** Pref at/below this is “deep” band (lexicon 1–2). */
      deepBelow: 2.5,
      debtWeight: 0.55,
      /** intimacyScale = floor + (1−floor)×intimacyPsych. */
      intimacyFloor: 0.55,
      /**
       * Flat psych discomfort for a ~defaultHoldSeconds beat when debt fires
       * (scaled by hold like softUnready fees). × debt01 × intimacyScale.
       */
      discomfortFlat: 12,
      /** Deep dislike (pref ≤ deepBelow) multiplies discomfort. */
      deepDiscomfortMult: 1.35,
      /**
       * Coax forgiveness — softens debt only (not the arousal readiness gate).
       * Heat/edge + concurrent liked stim stack with soft cap.
       */
      forgiveness: {
        /** Encounter A: little relief while warming; strong near tip plateau. */
        arousalOnset: 28,
        arousalFull: 50,
        /** Edge: tip-zone urgency forgives aversion. */
        edgeOnset: 16,
        edgeFull: 36,
        arousalWeight: 0.55,
        edgeWeight: 0.45,
        /** Max debt cut from heat alone (~72%). */
        heatReliefMax: 0.72,
        /**
         * Concurrent liked channel (pref≥5): like01×psych lean × this = relief.
         * Strong oral on clit can cut ~50%+.
         */
        concurrentReliefMax: 0.52,
        /** Stacked soft cap (heat × concurrent multiplicative). */
        reliefCap: 0.88,
      },
      /**
       * Long-term coax trust (first slice: anal domain).
       * Positive episodes raise trust01 → effective preference up to soft cap.
       * Not a grind-to-10 path.
       */
      coaxTrust: {
        /** Default soft ceiling when part omits preferenceCoaxCap. */
        defaultCapByDomain: { anal: 5.5 },
        /** Trust gain on a fully qualified good episode before diminishing. */
        baseTrustGain: 0.12,
        /** Remaining headroom mult: gain × (1 − trust01)^this. */
        diminishExp: 1.15,
        /** Max one anal trust credit per encounter state. */
        maxCreditsPerEncounter: 1,
        /** Bad force/overstep: trust loss + freeze further credits. */
        badTrustLoss: 0.08,
        badFreezeCredits: 2,
        /** Qualify: forgiveness at least this, or effective debt below this. */
        minForgiveness: 0.35,
        maxEffectiveDebt: 0.35,
        minPsychQuality: 0.28,
        /** Intensity may sit this far above preferredNow and still count gentle. */
        intensitySlop: 0.75,
      },
    },
  },

  /**
   * Deep acts require enough arousal (readiness). Derived from action + target intimacy,
   * then clamped to the target’s erogenous soft-cap − softSlack so an act cannot
   * demand more meter than that zone can sustain (e.g. tongue-kiss on mouth).
   */
  arousalGate: {
    /**
     * SoftCap-fraction readiness (not a 100-cap ladder).
     * need ≈ softCap × fraction(depth) × bondEase, then clamp to softCap − softSlack.
     * Tip plateau ~45–56 should clear lover fingerProbe; strangers stay hotter.
     */
    /** Action intimacy at or below this → depth act leg 0. */
    softActIntimacy: 4.0,
    /** Action intimacy at this → depth act leg 1 (thrust / grind). */
    deepActIntimacy: 8.6,
    /** Target intimacy at or below this → depth target leg 0. */
    targetIntimacyBonusStart: 6.0,
    /** Target intimacy at this → depth target leg 1. */
    deepTargetIntimacy: 9.5,
    /** Blend of act vs target into depth01. */
    depthActWeight: 0.55,
    depthTargetWeight: 0.45,
    /** softCap × this at depth01=0 (above soft floors). */
    softCapFractionMin: 0.18,
    /** softCap × this at depth01=1 (deep insert / thrust). */
    softCapFractionMax: 0.83,
    /** depth01^this before mapping to fraction (>1 = late takeoff). */
    depthCurve: 1.05,
    /** Fallback softCap when sensitivity unknown (psych-led estimate). */
    fallbackSoftCap: 55,
    maxRequired: 72,
    /**
     * If arousal is within this many points below required → softUnready;
     * further below → hardUnready.
     */
    softSlack: 10,
    /** Extra softSlack when action.access is orifice (first insert band). */
    orificeSoftSlackExtra: 3,
    /**
     * Bond ease on needA (permission stays on intimacy budget).
     * affinity = loverCoaxAffinity01; mult = 1 − easeSpan×affinity, clamped.
     * Cold ~×0.96; warm ~×0.87; lovers ~×0.79.
     */
    bondEase: {
      easeSpan: 0.24,
      minMult: 0.76,
      maxMult: 1.0,
    },
    /** Psych/physio multiplier when soft-unready. */
    softUnreadyQualityMult: 0.35,
    /**
     * Flat **psych** discomfort fees authored for a full ~defaultHoldSeconds perform.
     * Resolve scales by holdSeconds/defaultHold so 1s steps don’t 8×-stack.
     */
    softUnreadyDiscomfort: 14,
    /** Flat psych discomfort when hard-blocked attempt still “happens” as violation. */
    hardUnreadyDiscomfort: 20,
    /**
     * Post-orgasm gate credit: meter can sit at afterglow while acts stay welcome.
     * Trimmed once softCap-fraction + bond ease clear first insert without +52.
     */
    afterglow: {
      creditFirstClimax: 24,
      creditPerExtraClimax: 8,
      receptivityCreditPerUnit: 14,
      creditCap: 40,
    },
    /**
     * ♀ testosterone slightly lowers required arousal for acts.
     * T snapshots are ~1–2.8 (unlike E which peaks ~20) — linear in (T−1) is fine.
     * required *= clamp(1 - weight*(T-1), min, max)
     */
    testosteroneRequiredMult: {
      weight: 0.07,
      min: 0.88,
      max: 1.0,
    },
  },

  encounter: {
    /** Arousal gain/sec from psych quality at 1.0 (before discomfort / diminish). */
    arousalPsychGainPerSec: 2.4,
    /** Extra arousal gain/sec from physio quality (erogenous help). */
    arousalPhysioGainPerSec: 1.6,
    /**
     * ♀ estrogen → encounter arousal gain (physio and psych equally).
     * E peaks ~20× nadir — use ln(E) vs ref, not (E−1). T does not belong here
     * (T lowers act gates). Prepares equal psych influence for future social heat.
     */
    femaleHormoneArousal: {
      /**
       * gainMult = 1 + logWeight * (ln(E) - ln(estrogenGainRef)), clamped.
       * Ref ~3.5 ≈ mild follicular neutral.
       */
      estrogenLogWeight: 0.18,
      estrogenGainRef: 3.5,
      gainMultMin: 0.78,
      gainMultMax: 1.36,
      /**
       * Extra softCap when psych leads (non-physical / social heat headroom).
       * Scales with ln(E)/ln(estrogenPeakRef). Physical scenes still get the
       * equal E mult on psych+physio gain (intentional double voice).
       */
      psychSoftCapBonusMax: 12,
      /** E≈22 → estrogen01≈1 for softCap. */
      estrogenPeakRef: 22,
    },
    arousalDecayPerSec: 0.7,
    /**
     * Diminishing returns vs soft-cap fill: gain *= (1 - fill)^power.
     * Higher = first touches hit harder; later kisses add less toward the cap.
     */
    arousalDiminishPower: 2.05,
    /**
     * Extra multiplier when arousal is still near zero (novelty / first contact).
     * The *bonus* above 1 is gated by erogenous rank + thirst (see noveltyGate).
     */
    noveltyBoostMax: 1.28,
    noveltyArousalBelow: 14,
    /**
     * Scale novelty *bonus* (not the 1.0 base) by erogenous rank and thirst.
     * Innocent / low-rank touch keeps only `erogenousFloor` of the bonus unless
     * lust / Desire / desireHeat restore it (thirsty × innocent contact).
     */
    noveltyGate: {
      /** Fraction of novelty bonus kept at erogenous rank 0. */
      erogenousFloor: 0.1,
      /** Erogenous rank at which novelty bonus is fully available. */
      erogenousFullRank: 0.32,
      /** How much thirst can restore the missing novelty on low-rank touch (0–1). */
      thirstRestore: 0.88,
      lustWeight: 0.45,
      desireWeight: 0.35,
      desireHeatWeight: 0.4,
      /** Lust below this contributes 0 to thirst01. */
      lustFloor: 35,
      /** Desire / desireHeat below this contribute 0. */
      desireFloor: 18,
    },

    /**
     * ♂ arousal / readiness vs shared rates. Edge uses the shared edgeGainPerSec
     * (no male mult) so firmness + mental heat outrun tip-building.
     */
    male: {
      /** Base encounter arousal gain mult (receiving or giving). */
      arousalGainMult: 1.75,
      /**
       * Extra mult when this beat is proactive giving (stacks with base).
       * Giving is quality-poorer than receiving on soft paths — this closes the gap.
       */
      proactiveArousalGainMult: 1.55,
      /**
       * Scales proactive giver psych/physio quality up (hands/kiss give less
       * raw physio than being touched; ♂ still heats from initiating).
       */
      proactiveQualityMult: 1.35,
      /** Stronger early-touch novelty than the shared ♀-leaning curve. */
      noveltyBoostMax: 1.5,
      noveltyArousalBelow: 26,
      /**
       * Scales proactive pushRequiredArousal down — men get mentally ready
       * to escalate sooner than the shared push curve.
       */
      pushRequiredArousalMult: 0.55,
      /**
       * Extra softCap headroom — giver erogenous is often lower than receiving
       * (hands/kiss vs being touched), so ♂ mental heat would otherwise plateau early.
       */
      softCapBonus: 24,
    },

    edgeArousalFloor: 32,
    /** Edge gain/sec at physioQuality=1 and erogenous=1. */
    edgeGainPerSec: 6.2,
    edgeDecayPerSec: 1.35,

    /**
     * Male post-orgasm refractory (seconds of encounter time).
     * Blocks new edge accrual and further climax; arousal may still rise.
     * Females are unaffected (no refractory write).
     */
    refractory: {
      /** Duration after first climax this encounter. */
      baseSeconds: 28,
      /** Added per prior climax (2nd orgasm harder to chain quickly). */
      perPriorClimaxExtraSeconds: 10,
      maxSeconds: 75,
      /** Edge falls faster while refractory. */
      edgeDecayMult: 1.65,
    },

    /**
     * ♂ encounter-local erection + pre-ejaculate (mirrors ♀ wetness erotic reward).
     * Erection tracks arousal quickly from light stim; precum beads tiny cloth
     * spots (coin-capped) unless he climaxes into under/underneath genital clothes.
     */
    maleErection: {
      /** Arousal below: target firmness ~0 / decay. Light touch starts swell. */
      arousalOnset: 8,
      /** Arousal at/above: approach full erection (ahead of tip-building). */
      arousalFull: 36,
      /** Edge share toward firmness target — keep low so edge stays slow. */
      edgeFirmWeight: 0.08,
      /** Approach rate toward target firmness /sec (brief stim → firm). */
      risePerSec: 0.52,
      /** Fall rate when target drops / idle. */
      fallPerSec: 0.16,
      /** Extra fall mult while refractory. */
      refractoryFallMult: 2.8,
      /** Firmness bands for Lab / prose (erection01 thresholds). */
      bandSwelling: 0.18,
      bandFirm: 0.5,
      bandRigid: 0.8,
      precum: {
        /** Need at least this erection01 to bead. */
        minErection01: 0.32,
        secreteArousalBelow: 38,
        secreteArousalFull: 75,
        baseBeadPerSec: 0.0032,
        genitalBeadMult: 2.1,
        nonGenitalBeadMult: 0.5,
        /**
         * Soft cap on underwear semen-channel wet score from precum this scene.
         * coin band is &lt;28 — stay at/under a small coin.
         */
        clothScoreCap: 22,
        beatQualityWeight: 0.25,
      },
      clothedClimax: {
        /** Own-cloth volume share when climax + genital under/underneath. */
        dumpVolumeShare: 0.92,
        /** Tiny own-cloth leak when climax while exposed / over / displace. */
        exposedLeakShare: 0.15, // increased from 0.6 to 0.15 manually
      },
    },

    /**
     * Dual discomfort (Option A):
     * - Phys: nociception / sting / overstep force
     * - Psych: reluctance, unready push, violation, cold pain
     * Soft-block edge/climax is **mind-primary** (psych soft cap).
     * Ruin if **either** track hits its hard cap.
     */
    discomfortOverstepPerSec: 6.5,
    /**
     * Authored for one defaultHoldSeconds resolve; scaled by dt/defaultHold
     * inside updateEncounterArousal so real-time 1s steps don’t explode.
     * Goes to **psych** (trust/consent bruise), not body sting.
     */
    discomfortViolationFlat: 22,
    /** Phys decays faster at rest than psych. */
    discomfortPhysDecayPerSec: 1.8,
    discomfortPsychDecayPerSec: 1.0,
    /** @deprecated use phys/psych decay — kept as alias for idle paths */
    discomfortDecayPerSec: 1.4,

    /**
     * Edge-tip climax: tip when instantaneous edge *push* clears a requirement
     * that shrinks as arousal + edge rise. High edge after edging → easy tip +
     * high volume; low edge + big spike → surprise small orgasm.
     * (Replaces flat edge ≥ climaxEdgeThreshold.)
     */
    climaxTip: {
      /**
       * Edge must already be at least this *before* this beat's push to tip.
       * Kept well above climaxEdgeReset so post-climax must rebuild (Lab 1s
       * ticks no longer re-tip every second from reset == minEdge).
       * Big tipPush raises effective minEdge (see tipPushSoftRef) so soft
       * genital can coax edge before a firm clit beat clears the tip.
       */
      minEdge: 22,
      /**
       * tipPush at/below this keeps effective minEdge = minEdge (soft hold band).
       * Above: each tipPush point adds minEdgePerTipPushAboveSoft.
       */
      tipPushSoftRef: 1.7,
      /** Extra minEdge required per tipPush above tipPushSoftRef. */
      minEdgePerTipPushAboveSoft: 12.5,
      /** Cap on tipPush-scaled minEdge (firm clit ~push 4 → ~51). */
      minEdgeCap: 56,
      /**
       * Base instantaneous edge-push required at arousal=0, edge=0.
       * Slightly above legacy 4.2 so soft clit (~push 2.2) tips nearer E~50
       * (squirt edge floor) instead of ~E45.
       */
      tipReqBase: 4.75,
      /** Floor on tip requirement (always need a real push on 1s Lab ticks). */
      tipReqFloor: 0.85,
      /** How much arousal (0–1) shrinks tip requirement. */
      arousalWeight: 0.55,
      /** How much edge (0–1) shrinks tip requirement. */
      edgeWeight: 0.72,
      /**
       * Prior climaxes slightly ease tipReq (♂ / default).
       * ♀ uses femaleTipReqHarden* instead — chaining was too easy.
       */
      tipReqEasePerPrior: 0.06,
      tipReqEaseCap: 0.2,
      /**
       * ♀ re-tip chaining: tip blocked while post-orgasm hypersens window
       * is active (orgasmSecondsRemaining), so edge can rebuild without
       * immediate re-tip. ♂ already has refractory.
       */
      femaleTipBlockDuringPostOrgasm: true,
      /** ♀: extra effective minEdge per prior climax this encounter. */
      femaleMinEdgePerPrior: 5,
      femaleMinEdgePerPriorCap: 16,
      /** ♀: tipReq multiply harden per prior (replaces tipReqEase for F). */
      femaleTipReqHardenPerPrior: 0.1,
      femaleTipReqHardenCap: 0.32,
    },
    /**
     * Orgasm intensity01 (Lab-visible) + hybrid wet/squirt gates.
     * B attentive focus → ejaculate; C first-peak + peak band → squirt;
     * A tipPush floors on both. Volumes stay modest in femaleClimaxStreams.
     */
    orgasmIntensity: {
      tipPushRef: 4.0,
      focusSecondsRef: 28,
      wEdge: 0.34,
      wTipPush: 0.22,
      wArousal: 0.12,
      wFocus: 0.14,
      wMatch: 0.1,
      wQuality: 0.08,
      wStrain: 0.22,
      wDebt: 0.12,
      strainFreeBelow: 18,
      strainFullAt: 58,
      bands: {
        full: 0.35,
        peak: 0.6,
        transcendent: 0.8,
      },
      hybrid: {
        tipPushWetMin: 1.15,
        tipPushSquirtMin: 2.0,
        intensityWetMin: 0.35,
        intensitySquirtMin: 0.6,
        focusSecondsWetMin: 8,
        focusSecondsSquirtMin: 18,
        matchWetMin: 0.4,
        qualityWetMin: 0.35,
        debtWetMax: 0.55,
        psychClearBelow: 58,
        /**
         * Hard edge floor for squirt — early genital tips (~E30–39) stay quiet-wet;
         * coaxed peaks (kiss warmup → soft genital, E≥~52) can still squirt.
         */
        edgeSquirtMin: 52,
        /** Squirt only on early peaks (1 = first climax only). */
        squirtMaxClimaxIndex: 1,
      },
    },
    /** @deprecated legacy flat threshold — tip model uses climaxTip */
    climaxEdgeThreshold: 88,
    /** @deprecated */
    climaxEdgeThresholdPerPrior: 4.5,
    /** @deprecated */
    climaxEdgeThresholdFloor: 68,
    /**
     * Psych discomfort continuum (0–100). Arousal/edge can coexist with rising
     * mind strain until overwhelm — then accelerating decay. Tip blocks at overwhelm.
     * Phys hard-cap still ruins; psych hard-cap = break.
     */
    psychContinuum: {
      /** Below: full arousal/edge gain. */
      notice: 18,
      /** notice→strain: mild diminishing returns. */
      strain: 38,
      /** strain→overwhelm: strong diminish; tip still allowed. */
      overwhelm: 58,
      /** At/above: tip blocked; arousal+edge accelerate decay. */
      /** break aliases discomfortPsychHardCap for ruin. */
      gainMultAtStrain: 0.65,
      gainMultAtOverwhelm: 0.18,
      /** Extra arousal/edge decay/sec once past overwhelm (scales up to break). */
      overwhelmDecayPerSec: 2.4,
      overwhelmDecayAccel: 5.5,
      /** Edge decays faster than arousal once overwhelmed. */
      overwhelmEdgeDecayMult: 1.35,
    },
    /**
     * @deprecated tip/edge soft-block now uses psychContinuum.overwhelm.
     * Kept as alias for Lab labels / old readers.
     */
    discomfortPsychSoftCap: 58,
    /** @deprecated alias — soft-block uses psych continuum overwhelm */
    discomfortSoftCap: 58,
    discomfortPhysHardCap: 78,
    discomfortPsychHardCap: 78,
    /** @deprecated alias — ruin if either hard cap hit */
    discomfortHardCap: 78,

    /**
     * Significant body discomfort bleeds into mind strain (pain → fear / flinch).
     * Wanted sting with warm bond still mostly stays on the phys track via painPsychShare;
     * this is the raw “too much body signal” spillover.
     */
    physToPsych: {
      /** Phys above this starts writing psych each second. */
      floor: 34,
      /** At phys=100, psych points added per second. */
      ratePerSecAtFull: 3.8,
      /** Curve on ((phys-floor)/(100-floor)); >1 = late takeoff. */
      curve: 1.35,
    },

    /**
     * Post-orgasm sensitivity window (“orgasm duration” for overstim).
     * High intensity on hypersensitive parts, or a rapid re-climax inside the
     * window, builds phys discomfort — partner-overwhelm self-critique.
     */
    postOrgasm: {
      durationBaseSeconds: 9,
      durationPerPriorSeconds: 3.5,
      durationCapSeconds: 24,
      /** Intensity at or above this on a hypersens target writes overstim phys. */
      overstimIntensityFloor: 4.2,
      /** Phys/sec at intensity 5 on a hypersens target during the window. */
      overstimPhysPerSecAtIntensity5: 5.2,
      /** Flat phys spike when climaxing again while still in the window. */
      rapidClimaxPhysSpike: 16,
    },

    /**
     * Sex-keyed post-climax arousal settling (meter, not gate credit).
     * ♂: sharp drop (“post-ejaculation clarity”) + modest afterglow floor.
     * ♀: mild dip + high afterglow floor — heat stays in the warm–hot band;
     *    hypersens window carries the sensory pause, not an A cliff.
     * Unknown / omitted sex uses male numbers (legacy callers).
     */
    climaxArousalBySex: {
      M: {
        drop: 38,
        dropPerPrior: 6,
        dropFloor: 14,
        afterglowFloor: 22,
        afterglowFloorPerPrior: 6,
        afterglowCap: 55,
      },
      F: {
        drop: 10,
        dropPerPrior: 2,
        dropFloor: 4,
        afterglowFloor: 40,
        afterglowFloorPerPrior: 5,
        afterglowCap: 58,
      },
    },
    /**
     * Post-climax edge floor — must stay well below climaxTip.minEdge so the
     * next tip requires rebuilding edge (prevents every-second Lab re-tips).
     */
    climaxEdgeReset: 5,
    /** Release: mind eases more than body sting. */
    climaxDiscomfortPsychRelief: 12,
    climaxDiscomfortPhysRelief: 5,
    /** @deprecated split relief — prefer phys/psych */
    climaxDiscomfortRelief: 10,

    /**
     * Receptivity compounds with climaxes: multiplies psych/physio gains & edge.
     * Starts at 1; each climax adds receptivityPerClimax (capped).
     */
    receptivityPerClimax: 0.18,
    receptivityCap: 1.85,
    /** Idle slowly cools receptivity back toward 1. */
    receptivityIdleDecayPerSec: 0.012,

    overstepQualityMult: 0.4,
    /**
     * Phys-only damp on arousal/edge gain. Psych uses psychContinuum gainMult
     * (coexistence until overwhelm) instead of a hard mutual exclusion.
     */
    discomfortDampPhysK: 1.1,
    /**
     * @deprecated psych damp replaced by psychContinuum; kept so old readers
     * don’t crash. Prefer psychContinuum.gainMult*.
     */
    discomfortDampPsychK: 0.35,
    /** @deprecated use dampPhys / psychContinuum */
    discomfortDampK: 1.1,

    /**
     * Catalog action.pain → phys rate at intensity 5, tolerance 5.
     * Higher intensity / lower tolerance scales up.
     */
    painPhysPerSecAtRef: 4.2,
    /**
     * Fraction of overstep phys chip that also writes psych when bond is cold
     * / unready (warm bond + appetite suppresses this).
     */
    overstepPsychShare: 0.35,
  },

  /**
   * How bond / arousal / painAppetite turn physical pain into mind strain.
   * psychShare ≈ (1 − appetite) × (1 − bondWarm) × (1 − arousalEase).
   */
  painPsych: {
    appetiteWeight: 0.7,
    bondWarmWeight: 0.85,
    arousalEaseWeight: 0.35,
    /** Floor/ceiling on psych share of a pain chip. */
    shareMin: 0.02,
    shareMax: 1.15,
  },

  /**
   * Simultaneous N-channel synthesis.
   * Lab UI may expose fewer slots than maxChannels.
   */
  channels: {
    maxChannels: 4,
    /** Soft UI default for readable lab editing. */
    labVisibleChannels: 3,
    /** Attention budget: mouth/hand/genitals/feet costs sum ≤ this. */
    attentionBudget: 4,
    /** Quality tax: × 1/(1 + attentionTaxPerExtra×overflow). */
    attentionTaxPerExtra: 0.18,
    /** Soft-OR is implicit; secondary physio add fraction after primary. */
    secondaryPhysioFraction: 0.35,
    /** Each further secondary physio × this decay. */
    secondaryPhysioDecay: 0.5,
    /** Extra discomfort for running many intense channels at once. */
    multiChannelFatiguePerExtra: 0.08,
    /** Compatible channel pairs get this psych multiplier (once). */
    synergyPsychBonus: 1.12,
  },

  /**
   * How recipient→proactive directed relationship colors intimacy gates & psych.
   * Desire is the main deep-intimacy unlock; trust/affection alone should not
   * clear genital play (warm ≠ lovers).
   */
  bond: {
    trustWeight: 0.3,
    affectionWeight: 0.3,
    /** Interest / Desire — large share of intimacy budget. */
    desireWeight: 0.55,
    familiarityWeight: 0.1,
    /** Standing openness (LT intimacy) — soft unlock beside trust. */
    intimacyWeight: 0.28,
    warmthBonus: 10,
    desireHeatBonus: 16,
    hurtPenalty: 22,
    irritationPenalty: 12,
    suspicionPenalty: 18,
    guiltPenalty: 8,
    /** Directed scare residual contracts room for intimacy. */
    threatPenalty: 14,
    /** Added to weighted bond sum before comparing to required intimacy. */
    budgetSlack: 11,
    /** intimacyRequired × this vs budget (higher = stricter). */
    requirementScale: 0.95,
    /**
     * Flat budget demand added when the target is genital/anal.
     * Separates breast/mouth warmup (warm OK) from groin (needs lovers-tier desire).
     */
    genitalBudgetSurcharge: 52,
    /**
     * Encounter-local “melting resolve” / mind-going-blank: temporary intimacy
     * budget credit from climaxCount. Does not write long-term Desire.
     */
    resolveMelt: {
      creditFirstClimax: 18,
      creditPerExtraClimax: 11,
      creditCap: 48,
    },
    /**
     * Body-commit on intimacy objection: mind refuses, but high encounter
     * arousal lets physical contact still drive physio / edge / wetness
     * (“too late — body already answering”). Cold arousal → little/no body reply.
     */
    bodyCommit: {
      /** Below: intimacy-blocked contact writes almost no physio. */
      arousalFloor: 28,
      /** At/above: full body-commit physio scale. */
      arousalFull: 64,
      /** Physio mult while objecting at full commit (tense vs willing). */
      physioMult: 0.88,
    },
    /**
     * Lover-coax (arousal-only): affection+desire (trust soft) keep arousal
     * climbing while psych is high, if phys &lt; physCeiling. Dies at psych
     * hard-cap. Does not unlock acts; does not raise edge/tip or giver coax.
     */
    loverCoax: {
      affectionWeight: 0.45,
      desireWeight: 0.4,
      trustWeight: 0.15,
      desireHeatWeight: 0.08,
      hurtPenalty: 0.22,
      suspicionPenalty: 0.16,
      /** Coax relief only while phys discomfort below this. */
      physCeiling: 50,
      /** Smooth drop starting this many points below physCeiling. */
      physTaperSpan: 8,
      /** Max gain floor at psych≈0 for coaxAffinity=1. */
      coaxFloorAtClear: 0.88,
      /**
       * pow(1 − psych/hardCap, this). Sub-linear (~0.4) so lovers still
       * warm through strain/overwhelm; floor hits 0 at hard-cap.
       */
      coaxPsychTaperPower: 0.4,
      /**
       * Fraction of overwhelm decay suppressed by full coax while below the
       * break-approach band (1 = full suppress at coax=1).
       */
      decaySuppress: 0.92,
      /**
       * Psych points below hard-cap where overwhelm decay ramps back in
       * even for high coax (so max-out still drains).
       */
      breakApproachSpan: 12,
    },
    /** Extra psych when deep act + warm bond. */
    psychWarmDeepBonus: 0.35,
    /** Psych damp when deep act + cold bond (still allowed by budget). */
    psychColdDeepPenalty: 0.4,
    /**
     * F→F without native attraction: psych damp from orientation resistance.
     * 1.0 = full wipe at resistance=1; light skinship still registers some charge.
     */
    orientationResistancePsychPenalty: 0.55,
    /** Extra intimacy-budget tax while orientation-resistant (stranger-to-sapphic feel). */
    orientationResistanceBudgetTax: 22,
    /**
     * F→F skinship: low–mid affection loci (hand/shoulder/neck/lips) drastically
     * reduce orientation resistance so Desire soft-cap does not block the trope.
     * Breast+ (target intimacy above max) still feels the interest gap.
     */
    skinshipActionIntimacyMax: 4.5,
    skinshipTargetIntimacyMax: 6.0,
    /** Multiply orientationResistance for skinship-tier acts (0 = ignore resist). */
    skinshipOrientationResistMult: 0.12,
    /**
     * Recipient intimacy-budget credit from BAC (situational — does not
     * write Desire). Personal onset/gain on LewdStatic × temperament paint.
     */
    alcoholInhibition: {
      /** Budget points at full saturation (before temperament). */
      maxCredit: 26,
      /** Steepness of 1 − exp(−k × excessBac × gain/5). */
      curveK: 22,
      /** Temperament mult on credit (blended primary/secondary). */
      temperament: {
        Sanguine: 1.2,
        Choleric: 1.1,
        Phlegmatic: 0.9,
        Melancholic: 0.82,
      } as Record<string, number>,
    },
    /**
     * Body during the act. Warmth reuses the inhibition curve (onset/gain).
     * Numbness is absolute %BAC: 0 at numbStartBac, 1 at numbFullBac.
     * Does not write Desire or change the budget credit.
     */
    alcoholArousal: {
      numbStartBac: 0.05,
      numbFullBac: 0.15,
      /** Psych gain × (1 + this × warmth). */
      psychGainAtFullWarmth: 0.18,
      /** needA × (1 − this × warmth). */
      needAEaseAtFullWarmth: 0.08,
      /** Incoming act-embarrassment × (1 − this × warmth). */
      embarrassmentEaseAtFullWarmth: 0.25,
      /** Physio quality × (1 − this × numb). */
      physioDampAtFullNumb: 0.45,
      /** Edge accrue × (1 − this × numb). */
      edgeDampAtFullNumb: 0.55,
      /** Erection rise × (1 − this × numb). */
      erectionRiseDampAtFullNumb: 0.65,
      /** Firmness ceiling drops by this at full numb (cap ≈ 0.5). */
      erectionCapDropAtFullNumb: 0.5,
      /** Vaginal secretion rate × (1 − this × numb). */
      secretionDampAtFullNumb: 0.35,
      /** Restraint above 5 damps warmth by this per point (8 → ×0.7). */
      restraintDampPerPoint: 0.1,
      /** Restraint below 5 opens warmth by this per point (2 → ×1.15). */
      restraintOpenPerPoint: 0.05,
    },
    /**
     * SoftCap-aware desireHeat drip from intimacy-allowed lewd beats.
     * Rates are per hold-second; deepest allowed channel tier wins.
     * Heat still clamps to sexualDesireSoftCap on write.
     */
    desireHeatDrip: {
      skinshipPerSec: 0.35,
      chargedPerSec: 1.1,
      genitalPerSec: 3.2,
      /** heat *= 1 − orientEff × this (early F→F resistance damps accrual). */
      orientDamp: 0.7,
      /** intensity 1→~0.7, intensity 5→~1.0, intensity 10→~1.15 */
      intensityRef: 5,
      /** Proactive→recipient mirror when they can accrue (native often). */
      reciprocalMult: 0.55,
      /** Skip drip when softCap at-or-below this (stranger noise floor). */
      minSoftCap: 1,
      /**
       * Perceived physical attraction (0–10) → heat mult toward target.
       * score 5 → ×1; 10 → ×(1+halfSpan).
       */
      allureHeatHalfSpan: 0.32,
    },
    /**
     * Perceived physical attraction → giver push desireCtx mult.
     */
    allurePushHalfSpan: 0.22,
    /**
     * How observers weigh face / hair / body-match / height when scoring
     * a target. F observers emphasize face+hair; body prefs still apply
     * but weaker. M→F puts more weight on body match.
     */
    physicalAttraction: {
      /** Ideal height delta (inches): F wants M this much taller; M wants F this much shorter. */
      idealHeightDeltaIn: 4,
      /** Soft width of height band (inches) around the ideal. */
      heightBandIn: 5,
      /** Max contribution of height term (0–1 before weight). */
      heightMatchFloor: 0.35,
      observerWeights: {
        /** Observer F → any target */
        F: { face: 0.36, hair: 0.28, body: 0.22, height: 0.14 },
        /** Observer M → F (M→M hard-blocked elsewhere) */
        M: { face: 0.26, hair: 0.16, body: 0.42, height: 0.16 },
      },
      /** Within female body match: relative trait weights (renormalized). */
      femaleBodyTraitWeights: {
        breast: 0.28,
        hip: 0.28,
        buttock: 0.22,
        fitness: 0.22,
      },
      /** Within male body match. */
      maleBodyTraitWeights: {
        shoulderChest: 0.55,
        fitness: 0.45,
      },
      /** Hair length match share vs hairAppearance absolute (within hair term). */
      hairLengthShare: 0.4,
    },
    /**
     * Worn clothing → effective allure / charisma (exposure attenuation + spice).
     * Desire heat/push multiply physicalAttraction by presentationHeat/PushMult
     * from effectiveAllure. Charisma is computed for Lab/social; approach wiring later.
     */
    clothingPresentation: {
      /** Soft-cap on total garment spice |Δ| before clamp to 0–10 totals. */
      spiceSoftCap: 2.8,
      /** How strongly sheer×cling recovers body allure through cloth. */
      pierceRecover: 0.85,
      /** Short-hem skimpy coverage → allure impulse (♀) before bias remix. */
      shortHemAllure: 0.55,
      longHemAllure: -0.15,
      /** Plate / hard armor opaque crush. */
      plateOpaque: 0.92,
      /** Presentation mult spans (effectiveAllure 5 → ×1). */
      presentationHeatHalfSpan: 0.18,
      presentationPushHalfSpan: 0.12,
      bias: {
        dancer: { allure: 0.85, charisma: 0.45 },
        military: { allure: 0.2, charisma: 0.75 },
        modest: { allure: -0.45, charisma: 0.2 },
        fine: { allure: 0.4, charisma: 0.4 },
        extravagant: { allure: 0.65, charisma: 0.65 },
        neutral: { allure: 0, charisma: 0 },
      },
      /** Extravagant sex lean: ♀ more allure share, ♂ more charisma share. */
      extravagantFemaleAllureShare: 0.6,
      extravagantMaleCharismaShare: 0.6,
    },
    /**
     * Exclusive interest: intimate Desire accrual with P cools heat toward
     * everyone else; guilt toward high-affection recognized commitments.
     * Skinship-only beats skip both.
     */
    exclusiveInterest: {
      /** Share of accrued heat subtracted from other edges' desireHeat. */
      coolShare: 0.55,
      /**
       * Guilt ST spike at intimacyScale01=1, pairStrength=1, owedStrength=1
       * (before female mitigators). Raised so mid commitments stay audible
       * after owedCommitmentStrength01 (<1 for most bonds).
       */
      baseGuilt: 45,
      /** Minimum LT affection to treat an edge as a guilt-eligible commitment. */
      affectionMin: 55,
      /** Also need Desire ≥ this, or affection ≥ affectionHigh. */
      desireFloor: 20,
      affectionHigh: 70,
      /** Pair-strength weights for cool/guilt scaling (edge → current partner). */
      pairDesireShare: 0.5,
      pairHeatShare: 0.25,
      pairAffectionShare: 0.25,
      /**
       * Owed-commitment strength (edge → person betrayed): Aff/Desire blend.
       * Applied after the binary commitment gate; mild bonds → smaller guilt.
       */
      owedAffectionShare: 0.55,
      owedDesireShare: 0.45,
      /** Floor so a just-passing commitment still registers some guilt. */
      owedStrengthFloor: 0.28,
      /**
       * Scales sapphicSideNorm01 → guilt mult relief when partner or owed
       * other is female (1 = full norm strength).
       */
      sapphicNormWeight: 1,
      /**
       * @deprecated Doctrine applies via doctrineGuiltRelief only; kept so
       * old saves/tuning reads do not break.
       */
      sapphicDoctrineWeight: 0,
      /** Doctrine reduces guilt for non vaginal-M-penetrative acts (× doctrine01). */
      doctrineGuiltRelief: 0.7,
    },
  },

  /**
   * Clothing barriers for lewd contact (over / under / underneath / displace).
   * Soft layers attenuate physio and ease intimacy requirement; hard armor blocks skin/orifice.
   * `underneath` = displace-tier contact without garment displace (cloth soils as worn).
   */
  clothing: {
    /** Physio quality mult loss at softBarrier01 = 1 (through full soft stack). */
    stimPenaltyAtFullSoft: 0.55,
    /** Intimacy-required reduction at softBarrier01 = 1 (over-cloth is less “intimate”). */
    intimacyReliefAtFullSoft: 0.35,
    /** Soft coverage below this counts as clear for that layer. */
    clearEpsilon: 0.08,
    /** Hard armor with effective coverage ≥ this blocks skin/orifice. */
    hardBlockEpsilon: 0.12,
    /** Displace amount when pushing cloth aside (0–1). */
    displaceAmount: 1,
    /** Outer soft slots skipped in `under` access mode. */
    underSkipSlots: ['shirt', 'back', 'leg'] as const,
  },

  /**
   * Ovulation-cycle bodily / fertile-crest gameplay.
   * Combined genital physio peak÷trough target ≈ 1.4–1.8 (grounded revelation).
   */
  cycle: {
    /** Max physio mult from fertile crest alone (genital targets). */
    crestPhysioMax: 1.2,
    /** Milder E/P exponents so crest isn't double-counted into cartoon heat. */
    estrogenExp: 0.055,
    progesteroneExp: 0.055,
    /** Genital sens mult at crest=0 / crest=1. */
    genitalSensFloor: 1.0,
    genitalSensCrest: 1.15,
    /** Encounter receptivity seed mult at crest (separate from climax compounding). */
    encounterRecvFloor: 1.0,
    encounterRecvCrest: 1.16,
    /** Non-genital targets get a muted crest echo. */
    nonGenitalCrestShare: 0.22,
    /**
     * Felt wetness at this value = penetration-ready lubrication (comfort benchmark).
     * Clothes may damp below this; oversat above this escalates drip / seepage.
     */
    readinessWetness: 1.0,
    /** Hard ceiling on felt wetness (readiness + oversat headroom). */
    wetnessCap: 1.75,
    /**
     * Felt / orifice gate for genital flush notes. Secretion is arousal-gated;
     * this only flavors when cloth weep is notable.
     */
    ambientWetnessThreshold: 0.55,
    /**
     * Felt readiness = ambient floor (+ lust nudge) + orifice accumulation.
     * Encounter arousal gates secretion; it does not add felt directly.
     */
    arousalWetness: {
      /** Mild felt floor nudge at standing lust = 100. */
      lustFloorNudgeMax: 0.08,
      /** @deprecated alias — use lustFloorNudgeMax */
      lustBoostMax: 0.08,
      /** @deprecated encounter no longer adds felt directly */
      encounterBoostMax: 0,
      /** Reserved desire / mood floor nudge. */
      desireMoodBoostMax: 0.04,
      /** orificeSlick.vagina wet01 → felt headroom above floor. */
      secretedToFeltMult: 1.0,
    },
    /**
     * Cycle lubrication *rate* mult (not readiness). Moderate fertile advantage.
     */
    lubricationRate: {
      byMucus: {
        bloody: 0.55,
        scarce: 0.45,
        sticky: 0.7,
        eggWhite: 1.15,
        cloudy: 0.75,
        dry: 0.4,
      } as Record<string, number>,
      crestBonus: 0.35,
      estrogenBonusCap: 0.12,
      rateMin: 0.35,
      rateMax: 1.55,
    },
    /**
     * Arousal-gated vaginal secretion → orificeSlick.vagina (fluid truth).
     * Cloth weep is a share of produced volume.
     */
    vaginalSecretion: {
      baseSecretePerSec: 0.012,
      secreteArousalBelow: 22,
      secreteArousalFull: 68,
      genitalSecreteMult: 2.4,
      nonGenitalSecreteMult: 0.55,
      orificeRetainShare: 0.72,
      lustTricklePerHourAtCap: 0.04,
      lustTrickleBelow: 28,
    },
    /**
     * Phase E: social-beat / Pass Time damp pulse.
     * Composes accrueVaginalSecretion + crotch seepage from emotion arousal
     * (+ small lust bias). Does not write encounter meters or lust.
     */
    socialDampness: {
      /**
       * Lust 0–1 × this added onto emotion arousal 0–100 for the secrete gate.
       * Keep below secreteArousalBelow so lust-alone Pass Time does not double
       * the idle lust trickle in advanceFluidSoil.
       */
      lustArousalBias: 8,
      /**
       * Pass Time: effective secretion-seconds per hour at intensity 1.
       * Keeps overworld pulses modest vs Lab 8s genital holds.
       */
      passTimeSecondsPerHour: 42,
      /** Default beat intensity when omitted. */
      intensityDefault: 1,
      /** Min produced01 before applying cloth seepage. */
      minProduced01: 0.002,
    },
    /**
     * Phase F: semen consumed counters (swallow / mucosal data harvest).
     * No absorb gameplay — volume + by-fromId only.
     */
    semenConsumed: {
      /** Share of an oral deposit volume counted as swallowed. */
      oralSwallowShare: 0.85,
    },
    /**
     * ♀ climax fluid — legacy single-volume knobs (reactions / fallback).
     * Prefer femaleClimaxStreams for emission.
     */
    femaleClimaxFluid: {
      volumeBase: 0.22,
      edgeVolumeWeight: 0.85,
      arousalVolumeWeight: 0.35,
      cycleVolumeWeight: 0.4,
      orificeVolumeWeight: 0.2,
      volumeMin: 0.08,
      volumeMax: 1.35,
      orificeShare: 0.45,
      clothShare: 0.7,
      fatiguePerPrior: 0.12,
      fatigueFloor: 0.35,
      surgeModestBelow: 0.35,
      surgeStrongBelow: 0.75,
    },
    /**
     * ♀ climax stream volumes (Skene ejaculate + modest squirt).
     * Emit gates live in encounter.orgasmIntensity.hybrid (B+C+A).
     * Powerful orgasm ≠ more juice; dry / quiet-wet are first-class.
     */
    femaleClimaxStreams: {
      ejaculate: {
        base: 0.07,
        edgeWeight: 0.55,
        arousalWeight: 0.22,
        cycleWeight: 0.15,
        orificeWetWeight: 0.1,
        priorFatigue: 0.15,
        fatigueFloor: 0.5,
        min: 0.02,
        max: 0.22,
        orificeShare: 0.5,
        clothShare: 0.55,
      },
      squirt: {
        base: 0.16,
        edgeWeight: 0.4,
        arousalWeight: 0.15,
        /**
         * @deprecated Bladder fill replaces prior-climax fatigue for squirt volume.
         * Kept for legacy probes; computeFemaleSquirtVolume ignores these.
         */
        priorFatigue: 0.5,
        fatigueFloor: 0.12,
        min: 0.08,
        max: 0.55,
        orificeShare: 0.12,
        clothShare: 0.92,
        /** Surge bands keyed to squirt volume (not ejaculate). */
        surgeModestBelow: 0.2,
        surgeStrongBelow: 0.38,
      },
    },
    /**
     * Urine bladder (bladderFill01). Women squirt from the same tank:
     * volume at tip = f(want, fill). bladderFillMult only speeds refill.
     */
    bladder: {
      /** Seed when LewdDynamic.bladderFill01 omitted. */
      startFill01: 0.7,
      /** Fill01 / hour at bladderFillMult 1 (empty→full ≈ 7h). */
      fillPerHour: 0.14,
    },
    /**
     * Idle weep from orifice pool / felt (consequence of fluid present).
     * Guardrail: peak ready should not fill underwear in under ~8h idle.
     */
    arousalDrip: {
      soilFromWetnessThreshold: 0.42,
      amountPerHourAtCap: 0.12,
    },
    /**
     * Overworld (Pass-Time) discharge streams — not encounter arousal.
     * Leukorrhea / sleep pool / menstrual curve. Sweat deferred (whole-body later).
     * See memory topic whitefeather-overworld-wetness.md.
     */
    overworldDischarge: {
      /**
       * Baseline leukorrhea volume01/h at mucus mult 1.0 and trait mult 1.0.
       * eggWhite (~1.45×) over ~8–12h → toward coin damp without arousal.
       */
      leukorrheaBasePerHour: 0.028,
      /** Share of leukorrhea retained as light orifice film (rest → cloth). */
      leukorrheaOrificeRetainShare: 0.18,
      /** Mucus-band mults on leukorrhea production. */
      leukorrheaByMucus: {
        bloody: 0.15,
        scarce: 0.35,
        sticky: 0.75,
        eggWhite: 1.45,
        cloudy: 0.7,
        dry: 0.25,
      } as Record<string, number>,
      /**
       * Cloth mult while sleeping / recumbent (pooling at introitus).
       * Does not raise menstrual blood rate.
       */
      sleepPoolMult: 1.55,
      /**
       * Peak menstrual fluid volume01/h (day-curve × menstrualFlowMult).
       * Day curve averages ~0.7 over a 5-day bleed → total near prior flat 0.08×120.
       */
      menstrualPeakPerHour: 0.11,
      /**
       * Bleed-day intensity curve keyed by floor(cycle day) while menstrual/bloody.
       * Index 0 = first bleed day; last entry repeats for longer bleeds.
       */
      menstrualDayCurve: [1.15, 1.0, 0.72, 0.42, 0.22, 0.1],
      /**
       * Default period-cloth absorb capacity in soil points (wet-score family).
       * ~40 ≈ several hours of average flow before change-out / bleedthrough.
       * Catalog items will override. Bleedthrough → underwear blood when full.
       */
      periodClothDefaultCapacity: 40,
      /** Underwear blood intensity at/above this reads as visible bleedthrough stain. */
      bleedThroughVisibleAt: 12,
    },
    /**
     * Legacy scene soil flavor gates; primary in-scene cloth damp is secretion weep.
     */
    sceneArousalSoil: {
      soilFromWetnessThreshold: 0.42,
      dripPerSecAtCap: 0.004,
      qualityWeight: 0.25,
      genitalBonusBase: 0.0175,
      genitalBonusCap: 0.0275,
      flavorRate: {
        slick: 0.0006,
        beading: 0.0018,
        dampening: 0.004,
      },
    },
    /**
     * Crotch cloth seepage: inner soak capacity → overflow to outer layers.
     * Kind-open for arousal, semen, discharge, urine (stub), future oil/slime.
     */
    clothSeepage: {
      /**
       * Default wet-point capacity (underwear crotch). Palm blot (~28–54) should
       * fit with headroom; soaked (~55+) approaches overflow. Material mults scale this.
       */
      underwearCapacity: 80,
      /** Default wet-point capacity (leg / hose region pool). */
      legCapacity: 70,
      /**
       * When layer is over capacity, fraction of excess that continues outward.
       * Kept modest — soak-through is a seep, not a dump.
       */
      throughFraction: 0.28,
      /**
       * Cap amount01 that may pass onward while a region still has absorb room
       * (early concurrent seep / partial fill).
       */
      maxThroughPerApply01: 0.08,
      /**
       * When a region is at capacity it absorbs nothing — excess passes downstream
       * up to this higher per-apply cap (surges can move without vanishing).
       */
      maxThroughWhenSaturated01: 0.35,
      /**
       * Legacy early concurrent seep (non-band regions / outer layers).
       * Underwear crotch bands (Phase B) do not early-seep — only saturated bleed.
       */
      earlySeepFromScore: 12,
      /** Minimum concurrent through-share at exactly coin (before material mult). */
      earlySeepShareMin: 0.08,
      /** Skin smear when flow remains after all layers (fraction of remainder). */
      skinSmearFraction: 0.35,
      /**
       * Phase B: underwear crotch fill-order band capacities (wet points).
       * Align pinprick/coin (~28), palm (~55), soaked/panel (rest of underwearCapacity).
       * Bleed-through + contact marks only when a band is saturated (wet ≥ capacity).
       */
      crotchBands: {
        coinCapacity: 28,
        palmCapacity: 27,
        /** Soaked panel; coin+palm+panel ≈ underwearCapacity (80). */
        panelCapacity: 25,
        /**
         * Contact transfer share from saturated band wet when pressing partner /
         * self outer (amount01 scale, before max cap).
         */
        contactTransferShare: 0.32,
        /** Cap amount01 transferred per contact apply. */
        contactMaxPerApply01: 0.14,
        /** Minimum saturated-band wet points before contact can leave a mark. */
        contactMinSaturatedScore: 4,
      },
      /**
       * Material / style soak resilience (capacity↑ absorbs more; through↑ passes faster).
       * Lace/thin cloth saturate & bleed sooner; thick cloth / leather hold longer.
       */
      material: {
        cloth: { capacityMult: 1, throughMult: 1 },
        leather: { capacityMult: 1.25, throughMult: 0.55 },
        wood: { capacityMult: 1, throughMult: 0.3 },
        iron: { capacityMult: 1, throughMult: 0.15 },
        lowGradeSteel: { capacityMult: 1, throughMult: 0.15 },
        highGradeSteel: { capacityMult: 1, throughMult: 0.12 },
        springSteel: { capacityMult: 1, throughMult: 0.12 },
        mithril: { capacityMult: 1, throughMult: 0.2 },
        adamantite: { capacityMult: 1, throughMult: 0.1 },
        unequipped: { capacityMult: 1, throughMult: 1 },
        body: { capacityMult: 1, throughMult: 1 },
      },
      /** Underwear style overlays on top of material (thin/lace vs modest/thick). */
      underwearStyle: {
        risquePanty: { capacityMult: 0.72, throughMult: 1.45 },
        pegasusPanty: { capacityMult: 0.85, throughMult: 1.2 },
        modestPanty: { capacityMult: 1.1, throughMult: 0.85 },
        tribalCloth: { capacityMult: 0.9, throughMult: 1.15 },
        longSlipSkirt: { capacityMult: 1.05, throughMult: 0.9 },
        shortSlipSkirt: { capacityMult: 0.95, throughMult: 1.05 },
        briefs: { capacityMult: 1.05, throughMult: 0.9 },
        loincloth: { capacityMult: 0.8, throughMult: 1.25 },
        shorts: { capacityMult: 1.15, throughMult: 0.8 },
      },
      /**
       * Retained vaginal semen → cloth leak per hour (× cohort volume).
       * Hasty dress without cleaning: semen reaches underwear then may overflow.
       */
      vaginalSemenLeakPerHour: 0.08,
      /**
       * Anal retained semen leak rate when unplugged (× cohort volume / hour).
       * Durable analPlug zeros this; removal uses surge + post-plug trickle.
       */
      analSemenLeakPerHour: 0.12,
      /**
       * Underwear rearGusset capacity as a share of underwearCapacity.
       * Anal adjacency saturates rear panel before overflowing into crotch.
       */
      rearGussetCapacityShare: 0.38,
      /**
       * Anal-origin fluid path shares (after verge dwell).
       * Order: verge → seat skin → rearGusset cloth → crotch overflow → bare perineum.
       */
      analAdjacency: {
        /** Share of deposit captured at anal verge (before cloth). */
        vergeShare: 0.35,
        /** Share of post-verge flow onto seat skin film. */
        seatSkinShare: 0.22,
        /** Of remaining after verge+seat skin, share into rearGusset before crotch. */
        rearGussetBeforeCrotchShare: 0.72,
        /** When bare / overloaded, share of crotch overflow onto perineum (crotch) skin. */
        perineumSkinShareWhenBare: 0.18,
      },
      /**
       * Phase C: cloth/skin sperm traces + rare splash conception into labia /
       * vaginaShallow from panty mix / bare perineum runoff.
       */
      splashConception: {
        /** Motility hours when a cloth/skin trace is written. */
        motilityHoursOnCloth: 18,
        /** Min trace volume01 before splash rolls. */
        minVolume01: 0.06,
        /** Volume that maps chance multipliers to ~1× the per-hour rates. */
        volumeRef: 0.35,
        /** Share of trace volume consumed into a promoted cohort. */
        promoteVolumeShare: 0.28,
        /** Panty rearGusset / crotch-band → labia chance / hour at volumeRef. */
        pantyToLabiaPerHour: 0.045,
        /** Panty → vaginaShallow (rarer). */
        pantyToVaginaShallowPerHour: 0.014,
        /** Bare perineum (crotch skin) → labia. */
        perineumToLabiaPerHour: 0.07,
        /** Bare perineum → vaginaShallow. */
        perineumToVaginaShallowPerHour: 0.022,
        /** Idle fade of cloth/skin trace volume per hour (evaporation proxy). */
        traceFadePerHour: 0.08,
      },
      /**
       * Plug stopper + removal surge / recovery trickle / late wet emission.
       * Late emission = wet semen reminder (do not name as a fart).
       */
      analPlug: {
        /** Residual ≤ this → full expulsion on removal surge. */
        smallLoadVolumeMax: 0.35,
        surgeShareSmall: 1,
        /** Large load: partial surge; remainder → trickle + late emission. */
        surgeShareLarge: 0.42,
        /**
         * handsKnees + chest-down open: gravity retains — negligible surge share.
         */
        hkChestDownSurgeShare: 0.05,
        /** Trickle while dilation still elevated after removal (× residual × dil). */
        recoveryTricklePerHourAtOpen: 0.2,
        /** Dilation fade per hour used for post-plug recovery trickle gate. */
        postRemovalDilationFadePerHour: 0.55,
        lateEmissionMinHours: 0.35,
        lateEmissionMaxHours: 1.15,
        /** × stretchFatigue01 subtracted from due hours (earlier reminder). */
        lateEmissionFatigueBiasHours: 0.28,
        /** Share of residual expelled in the late wet emission. */
        lateEmissionVolumeShare: 0.85,
      },
      /**
       * Bare-skin surface film — does not soak into flesh.
       * Free-running only on uncovered skin; under wet cloth, skin is contact-wicked
       * (tacky smear co-located with soaked regions — does not run further).
       */
      skinDrip: {
        /** Max wet points of surface film per skin region before forced runoff. */
        filmCapacity: 14,
        /** Fraction of a bare deposit that sticks as film vs immediate runoff. */
        filmStickShare: 0.35,
        /** Per-apply runoff cap amount01 along the bare-skin chain. */
        maxRunoffPerApply01: 0.25,
        /** Idle hours: fraction of *running* film wet that migrates down per hour. */
        migratePerHour: 1.8,
        /** Fraction of calf runoff that leaves the body (drip off). */
        dripOffShare: 0.55,
        /**
         * Share of cloth-region stick that wicks onto co-located skin as tacky smear.
         * Skin under pants only damps where the garment is wet.
         */
        clothWickToSkinShare: 0.22,
        /** Share of garment wet transferred to skin as tacky smear on unequip. */
        undressTransferShare: 0.55,
        /** Tacky smear evaporates in place (no downhill migrate). */
        tackyEvaporatePerHour: 0.55,
        /**
         * Anal verge dwell — lasting pool captured from lying/seated seat-trail
         * even when runoff flashes past to cleft/cheek/bed.
         */
        vergeDwellShare: 0.4,
        /** Max wet points held at the anal verge (above seat filmCapacity). */
        vergeCapacity: 24,
        /**
         * Verge pool dry-out — exposed biological film (minutes), not cloth soak.
         * ~4.0 → half-life ~10 min; aligns with orificeSlick vaginalSecretion.
         */
        vergeEvaporatePerHour: 4.0,
        /**
         * @deprecated Prefer viscosityByKind.semen.vergeEvapMult (Phase D).
         * Kept as fallback if a kind row omits vergeEvapMult.
         */
        vergeSemenEvaporateMult: 1.35,
        /**
         * When verge is full, fraction of rejected dwell that bleeds onto seat film
         * (cleft/cheek/bed story) instead of vanishing.
         */
        vergeOverspillToSeatShare: 1,
      },
      /**
       * Phase D: per-kind skin + cloth rheology (wet → tacky → dry preserved).
       * Mults are relative to arousalFluid baseline (=1). Stickier kinds hold more
       * on skin, migrate slower, stay tacky longer, and blot cloth with less early
       * through. oil / mucin are stubs until those FluidSoilKinds exist.
       */
      viscosityByKind: {
        arousalFluid: {
          stickMult: 1,
          migrateMult: 1,
          tackyEvapMult: 1,
          clothThroughMult: 1,
          clothDryMult: 1,
          vergeEvapMult: 1,
        },
        vaginalDischarge: {
          stickMult: 0.95,
          migrateMult: 1.08,
          tackyEvapMult: 1.08,
          clothThroughMult: 1.06,
          clothDryMult: 1.08,
          vergeEvapMult: 1.05,
        },
        semen: {
          stickMult: 1.38,
          migrateMult: 0.52,
          tackyEvapMult: 0.62,
          clothThroughMult: 0.7,
          clothDryMult: 0.72,
          vergeEvapMult: 1.35,
        },
        urine: {
          stickMult: 0.52,
          migrateMult: 1.48,
          tackyEvapMult: 1.42,
          clothThroughMult: 1.28,
          clothDryMult: 1.35,
          vergeEvapMult: 1.25,
        },
        blood: {
          stickMult: 1.22,
          migrateMult: 0.68,
          tackyEvapMult: 0.78,
          clothThroughMult: 0.82,
          clothDryMult: 0.68,
          vergeEvapMult: 0.9,
        },
        sweat: {
          stickMult: 0.72,
          migrateMult: 1.22,
          tackyEvapMult: 1.38,
          clothThroughMult: 1.18,
          clothDryMult: 1.28,
          vergeEvapMult: 1.15,
        },
        /** Stub — anointing oil when oil becomes a soil kind. */
        oil: {
          stickMult: 1.58,
          migrateMult: 0.32,
          tackyEvapMult: 0.32,
          clothThroughMult: 0.52,
          clothDryMult: 0.38,
          vergeEvapMult: 0.5,
        },
        /** Stub — slug mucin highest viscosity (full content later). */
        mucin: {
          stickMult: 1.9,
          migrateMult: 0.15,
          tackyEvapMult: 0.2,
          clothThroughMult: 0.38,
          clothDryMult: 0.22,
          vergeEvapMult: 0.35,
        },
      },
      /**
       * Mounted / cowgirl: share of her overflow reserved for partner crotch cloth.
       * Amount is computed; applying it to the partner unit is Lab/posture-optional
       * (scene tags + full partner soil routing still thin).
       */
      partnerDripShareMounted: 0.55,
    },
  },

  /**
   * Solo masturbation: dampened self-stim + solo psych; fantasy restores mental
   * eroticism from eroticMemory (relationship × act intimacy × freshness).
   * Physio stays self-dampened even with vivid fantasy.
   */
  masturbation: {
    /** Hands-on self-stim vs partnered receiving physio. */
    selfPhysioMult: 0.62,
    /** Blank-mind mental eroticism vs partnered-style psych ref. */
    soloPsychMult: 0.42,
    /** Cap on fantasy-boosted psych (does not invent partner touch). */
    fantasyPsychCeil: 0.95,
    /** Witnessed memories weaker than participated. */
    witnessedWeight: 0.72,
    participatedWeight: 1,
    /** Relationship blend for masturbator → imagined partner (sums ≈ 1). */
    relationship: {
      desire: 0.45,
      desireHeat: 0.2,
      affection: 0.18,
      familiarity: 0.12,
      warmth: 0.05,
    },
    /** actIntimacy / this → intimacy01 before curve. */
    intimacyRef: 9,
    /** >1 = deep acts matter more for fantasy. */
    intimacyCurve: 1.15,
    /** Mild same-sex Desire soft-cap dim on fantasy (not a hard block). */
    orientationFantasyMult: 0.55,
    /** Standing lust drop on climax (diminishes with prior climaxes). */
    lustReliefOnClimax: 6,
    lustReliefPerPriorClimax: 0.65,
    lustReliefFloor: 2.5,
    /** Memory freshness horizon (hours). */
    memoryTtlHours: 60,
    /** Freshness curve (>1 = faster late fade). */
    freshnessCurve: 1.2,
    /** Max stored erotic memories per unit. */
    memoryCap: 8,
  },

  /**
   * Proactive (giver) encounter meters + push-willingness soft gates.
   * Deep acts need the initiator warm/interested — not only the recipient.
   * pushRequiredArousal uses the same softCap-fraction + bondEase path as
   * recipient `requiredArousalForAct` (deepest channel wins), then willingness
   * ease + ♂ pushRequiredArousalMult.
   */
  proactive: {
    willingnessDesireWeight: 0.45,
    willingnessArousalWeight: 0.35,
    willingnessLustWeight: 0.25,
    /**
     * @deprecated absolute act curve — push need now from arousalGate softCap-fraction.
     * Kept so old readers don’t crash.
     */
    pushSoftActIntimacy: 4.2,
    /** @deprecated see pushSoftActIntimacy */
    arousalPerActIntimacy: 9.5,
    pushArousalCap: 72,
    /**
     * After softCap-fraction need: multiply by
     * clamp(1.08 − pushWillingness×this, min, max).
     * High desire/heat still eases “want to push” a little on top of bond ease.
     */
    pushWillingnessEase: 0.28,
    pushWillingnessEaseMin: 0.82,
    pushWillingnessEaseMax: 1.08,
    pushSoftSlack: 10,
    softUnreadyQualityMult: 0.4,
    hardUnreadyQualityMult: 0.12,
    /** Recipient-side quality tax when proactive is forcing a cold push. */
    coldPushRecipientPsychMult: 0.55,
    coldPushRecipientPhysioMult: 0.7,
    /**
     * Physio when the *actor* part is bodily (mouth / breast / genital),
     * so kissing feels as physiological when giving as when receiving.
     * Hands/feet still stay psych-led with a small erogenous residual.
     */
    mouthPhysioMult: 1.0,
    breastPhysioMult: 0.92,
    genitalPhysioMult: 1.0,
    /** Residual erogenous share for non-bodily actor parts (hands, etc.). */
    nonBodilyErogenousMult: 0.28,
    /**
     * Holdback when recipient intimacy budget wouldn't allow this depth.
     * Slack = recipientBudget − need. Soft when below softMargin; hard when
     * ≤ −hardGap. partnerRegard (0–10) shifts both thresholds.
     */
    partnerHold: {
      /** At regard 5: soft hold begins when slack &lt; this. */
      softMarginAtRegard5: 8,
      /** At regard 5: hard hold when slack ≤ −this. */
      hardGapAtRegard5: 22,
      /** Extra softMargin per regard point above 5 (negative below). */
      softMarginPerRegard: 1.6,
      /** Hard gap shrinks as regard rises (holds sooner). */
      hardGapPerRegard: 2.2,
      softMarginMin: 2,
      softMarginMax: 18,
      hardGapMin: 10,
      hardGapMax: 36,
      /**
       * Willingness = self × (selfishBlend + (1−selfishBlend)×receptivity01).
       * Higher regard → lower selfishBlend (more braked by partner mood).
       */
      selfishBlendAtRegard0: 0.55,
      selfishBlendAtRegard10: 0.08,
      /** Temperament paint on effective partnerRegard (±). */
      temperamentRegard: {
        Sanguine: -0.6,
        Choleric: -0.8,
        Phlegmatic: 0.5,
        Melancholic: 0.9,
      } as Record<string, number>,
      /**
       * Liquid courage: proactive BAC erodes effective partnerRegard.
       * Uses the giver's alcoholInhibitionOnsetBac / Gain (same personal curve).
       */
      liquidCourage: {
        /** Max regard points stripped at full courage01. */
        maxRegardErosion: 5.5,
        /** Steepness of 1 − exp(−k × excessBac × gain/5). */
        curveK: 20,
      },
    },
  },

  /**
   * Event-driven reaction overlay (orgasm clench, later NPC hands).
   * Does not steal player attention budget.
   */
  reactions: {
    /** Max concurrent reaction/NPC overlay channels. */
    softCap: 4,
    /**
     * Flat fallbacks when a reaction fragment is missing / opts override.
     * Authored curves live in lewdReactionPreloads (Phase B).
     */
    orgasmClenchSeconds: 6,
    orgasmClenchIntensity: 7,
    /** Underside wrapping grip runs this many intensity ranks cooler. */
    undersideIntensityDelta: 1,
    /**
     * ♀ climax surge band → clench intensity / duration scale.
     * modest = smaller tip; soaking = full surge.
     */
    surge: {
      modest: { intensityDelta: -1, durationMult: 0.75 },
      strong: { intensityDelta: 0, durationMult: 1 },
      soaking: { intensityDelta: 1, durationMult: 1.25 },
    },
  },

  /**
   * Act lubricant deposits into orificeSlick (saliva / oil live).
   * Deferred: partner precum/semen as act deposits on orifice targets
   * (climax → cloth/cohort path already exists; this is rim/oral pre-load).
   */
  /**
   * Act friction spends orificeSlick (kind-weighted burn). Idle evaporate
   * remains separate (advanceOrificeSlick). Vaginal arousal secretion can
   * offset spend on vagina; anus/cleavage rely on prep refresh.
   */
  frictionSpend: {
    intensityDivisor: 10,
    /** intensity01 ^ power → load curve (higher → hard thrusts burn more). */
    intensityPower: 1.15,
    /** Soft caps / floors after tier × intensity. */
    loadMin: 0.08,
    loadMax: 1.35,
    /** Relative friction load by act class. */
    tierMult: {
      tease: 0.12,
      probe: 0.48,
      insert: 1.0,
      mammary: 0.9,
      intercrural: 0.88,
      surfaceFrot: 0.55,
    },
    /** Combat-lewd penetrate beat mult (on top of insert tier). */
    combatPenetrateMult: 1.05,
    /** Combat-lewd mammaryIntercourse touch. */
    combatMammaryMult: 0.95,
    /** Combat-lewd intercrural touch. */
    combatIntercruralMult: 0.92,
    /** Cleavage comfort = wet×quality; below → soft mammary quality crush. */
    cleavageDryThreshold: 0.1,
    cleavageDryQualityMult: 0.55,
    /** Thigh-gap film for intercrural; dry → quality crush. */
    thighGapDryThreshold: 0.1,
    thighGapDryQualityMult: 0.58,
    /**
     * Saturated panties (crotch still covered) wick arousal fluid into thighGap
     * during intercrural — bare thighs + wet gusset, bare penis.
     * Dry cloth contributes nothing; bare crotch can weep from vagina slick.
     */
    pantyWick: {
      /** Underwear crotch soil score (0–100 family) before wick starts (~coin). */
      minArousalScore: 12,
      /** Score at which wick rate reaches full. */
      fullArousalScore: 48,
      /** Max vaginalSecretion amount01 transferred per second at load 1. */
      transferPerSecAtFull: 0.028,
      /** Cap transferred in one beat. */
      perBeatCap01: 0.12,
      /** Fraction of transferred volume removed from panty wet pool (soil pts). */
      clothWetDrainPerAmount: 18,
      /**
       * When underwear empty/aside: share of vagina slick wept into thighGap
       * per second at load 1 (bare crotch drip into the squeeze).
       */
      bareVaginaWeepPerSec: 0.016,
      bareVaginaWeepCap01: 0.08,
    },
  },

  actDeposits: {
    /**
     * Saliva from tongue/lips on orifice targets (rim, lick, tongueProbe, …).
     * amount = base × actionMult × intensity01 × holdScale (capped per beat).
     */
    saliva: {
      /**
       * Comfort uses wet×quality; saliva quality≈0.5 so ~0.24 wet clears
       * analDryThreshold 0.12 — a short rim/probe bout should get there.
       */
      baseAmount01: 0.15,
      /** Scale vs holdSeconds / defaultHoldSeconds (soft). */
      holdScalePower: 0.55,
      intensityDivisor: 10,
      /** Cap total saliva added across all channels in one resolve. */
      perBeatCap01: 0.36,
      actionMult: {
        tongueProbe: 1.35,
        lick: 1.0,
        tongueTrace: 0.95,
        kissTongue: 0.85,
        suckShallow: 0.75,
        suckDeep: 0.9,
        kissLips: 0.45,
      },
    },
    /** Lab / inventory oil apply onto an orifice. */
    oil: {
      refinedAmount01: 0.42,
      improvisedAmount01: 0.32,
    },
  },

  /**
   * ♀ orifice dilation + lubrication comfort (tease → probe → insert).
   * Soft-cap chain: tease → 1 finger → 2 fingers → tip → shaft → full.
   * Jumping the chain dilates faster but spikes recoverable discomfort.
   */
  orificePlay: {
    /**
     * Baseline anal film seeded on ♀ encounter / Lab reset.
     * wet×quality must clear analDryThreshold so soft-cap-prepped tip
     * insert is not dryRefuse on baseline alone (saliva/oil still help).
     */
    analBaselineAmount01: 0.34,
    analBaselineQuality01: 0.42,
    /**
     * Effective comfort wet = wet01 × quality01.
     * Below this, anal insert refuses; probe/tease may continue at verge.
     */
    analDryThreshold: 0.12,
    /** Vaginal dry is softer — felt readiness already helps. */
    vaginalDryThreshold: 0.08,
    /**
     * Soft-cap dilation01 each size class can gently raise toward.
     * Plug map: S≈thumb · M≈tip · L≈average penis. Imposing > any plug.
     */
    dilationSoftCapBySize: {
      fingertip: 0.28, // tease → ready for 1 finger
      finger: 0.45, // 1 finger → ready for 2 / thumb
      tongue: 0.45,
      twoFinger: 0.58, // 2 fingers / thumb / plug S
      thumb: 0.58,
      toyS: 0.58,
      threeFinger: 0.72, // 3 fingers → toward tip / plug M
      penisTip: 0.82, // tip / plug M → ready for average shaft
      toyM: 0.82,
      penis: 1.0, // average shaft / plug L → full
      toyL: 1.0,
      penisLarge: 1.0, // soft imposing (still full soft-cap; higher rank)
      penisImposing: 1.0,
    },
    /**
     * Authored penisSize (0–10) → shaft class thresholds.
     * No cast small-penis band; tip is a play phase only.
     */
    penisSizeBands: {
      defaultSize: 5.5,
      /** ≥ this → penisLarge (soft imposing / M+) */
      largeAt: 6.5,
      /** ≥ this → penisImposing (Dorcas tier) */
      imposingAt: 7.75,
    },
    /**
     * Receiver orifice capacity band → openCapacity rank bonus.
     * Petite needs more dilation for the same insertable; accommodating less.
     */
    capacityBandBonus: {
      petite: -0.65,
      average: 0,
      accommodating: 0.55,
    },
    /** Gentle stretch phys mult while coaxing open (get-used intensity). */
    capacityBandStretchMult: {
      petite: 1.18,
      average: 1,
      accommodating: 0.88,
    },
    /**
     * Lived practice XP (session-primary + soft Lab drip).
     * `encounters` = sessions. Drip fills toward at most 1 session/scene/family;
     * climax can crystallize that session if drip hasn't yet. Global curve is
     * logarithmic via practice01 = 1 − exp(−sessions / halfLife).
     */
    orificePractice: {
      /** Sessions at which practice01 ≈ 0.63 (1 − 1/e). ~16 ≈ “significant.” */
      halfLifeEncounters: 8,
      capacityBonusAtFull: 0.5,
      stretchMultAtFull: 0.72,
      jumpPhysMultAtFull: 0.65,
      minPracticeSizeRank: 3,
      /** Accepting seconds of drip toward one session credit. */
      secondsPerEncounter: 50,
      /** At most one session credit per orifice family per scene. */
      maxSessionsPerScene: 1,
      /** Climax while practiced crystallizes the session if not yet granted. */
      climaxGrantsEncounter: true,
    },
    /**
     * Giver technique from LewdExperience (oral pitch, etc.) → pleasure mult.
     * Same session curve as orifice practice.
     */
    sexualTechnique: {
      halfLifeSessions: 8,
      /** Mult at practice01=0 (novice) and 1 (practiced). */
      multAtZero: 0.82,
      multAtFull: 1.18,
      /** Lab drip seconds toward one technique session (oral, etc.). */
      secondsPerSession: 40,
      maxSessionsPerScene: 1,
      climaxGrantsSession: true,
    },
    /**
     * Approach rate toward soft cap while coaxing / accepting (/sec).
     * Slow on purpose: good-terms anal needs sustained correct prep
     * (tease → finger → two → tip → deep), not a short coax beat.
     */
    softCapApproachPerSec: 0.014,
    /**
     * Jumping the chain: only mildly faster than gentle coax (/sec).
     * Rough play still opens, but is not a shortcut past patient prep —
     * the cost is sharp recoverable phys, not rapid capacity.
     */
    jumpDilationPerSec: 0.02,
    /** Idle close rate when no orifice contact (scaled with slow coax). */
    dilationFadePerSec: 0.0035,
    /**
     * Mild phys while gently stretching toward the soft cap (eases if you stay
     * at/below capacity once opened).
     */
    gentleStretchPhysPerSec: 1.4,
    /** Extra phys decay credit /sec while accepting at/below soft cap. */
    settlePhysReliefPerSec: 2.2,
    /** Stretch fatigue while gently opening (small). */
    gentleStretchFatiguePerSec: 0.03,
    /** Stretch fatigue decay while settled at/below soft cap. */
    settleFatigueDecayPerSec: 0.06,
    /** Idle / forcing fatigue decay (slower). */
    stretchFatigueDecayPerSec: 0.02,
    /** Phys /sec per size-rank jumped past open capacity (surprise finger ≈ 1). */
    jumpPhysPerSecPerRank: 3.2,
    /** Cap on jump phys so surprise stays sharp but not instant ruin. */
    jumpPhysPerSecCap: 11,
    /** Jump quality crush (still allows pleasure to return as distress settles). */
    jumpQualityMult: 0.42,
    /** Fallback plug seed dilation (prefer analPlugSeedBySize). */
    analPlugSeedDilation01: 0.52,
    analPlugSizeClass: 'toyS' as const,
    /** Held plug seed dilation by class (S thumb · M tip · L avg shaft). */
    analPlugSeedBySize: {
      toyS: 0.52,
      toyM: 0.72,
      toyL: 0.9,
    },
    /**
     * openCapacity ≈ dilation01 mapped through these rank breakpoints.
     * Ranks: tip1 · finger2 · thumb/2f/plugS 3 · 3f 4 · tip/plugM 5 ·
     * avg shaft/plugL 7 · soft imposing 8 · imposing 9.
     */
    capacityAtDilation: [
      { dilation01: 0, rank: 1 },
      { dilation01: 0.28, rank: 2 },
      { dilation01: 0.45, rank: 3 },
      { dilation01: 0.58, rank: 4 },
      { dilation01: 0.72, rank: 5 },
      { dilation01: 0.82, rank: 7 },
      { dilation01: 0.92, rank: 8 },
      { dilation01: 1.0, rank: 9 },
    ],
    /** Probe may be this many ranks over capacity before counting as a jump. */
    probeFitSlack: 0.35,
    /** Insert fit slack (tip at exact capacity stays accepting). */
    insertFitSlack: 0.15,
    /** Intensity ≥ this (1–10) counts as sudden when jumping. */
    suddenIntensityFloor: 5,
    /** Phys discomfort /sec when forcing without counting as dry refuse. */
    forcePhysPerSec: 6.5,
    /** Phys /sec when attempting dry anal insert (on top of refuse). */
    dryRefusePhysPerSec: 9,
    /** Psych share of orifice phys chips (threat / reluctance). */
    forcePsychShare: 0.55,
    dryPsychShare: 0.75,
    jumpPsychShare: 0.62,
    /** Quality mult when coaxing / accepting / forcing / dryRefuse. */
    qualityMult: {
      coaxing: 1.08,
      accepting: 1.0,
      forcing: 0.32,
      dryRefuse: 0.05,
    },
    /**
     * Anal rubbed-raw fatigue (encounter-local raw01) → itemizedHealth.anus tear.
     * Dryness is the primary stressor; forced oversize has exponential returns.
     * Well-lubed coaxed play barely accumulates.
     */
    analRaw: {
      /** (1 − lubeComfort01)^power — primary stressor. */
      dryStressPower: 1.7,
      dryStressWeight: 1.15,
      /**
       * Size ranks at/below this (finger = 2) only lightly raw the anus.
       * Finger-scale ignores size/jump stress — dryness × intensity only.
       * Serious fatigue scales above finger probe.
       */
      mildSizeRankMax: 2,
      /** Stress mult on dry×band×intensity while sizeRank ≤ mildSizeRankMax. */
      mildSizeMult: 0.08,
      /**
       * Above mildSizeRankMax: ramp toward full size/jump stress.
       * overMild = sizeRank − mildSizeRankMax; mult = min(1, (overMild / span)^power).
       */
      sizeSeriousSpan: 1.75,
      sizeSeriousPower: 0.95,
      /** Size ranks over open capacity: (base^(over×exp)) − 1. */
      sizeOverBase: 1.22,
      sizeOverExp: 1.55,
      /** Jump steps: (1 + extra)^(jumpSteps×exp) − 1. */
      jumpExtra: 0.42,
      jumpExp: 1.35,
      /**
       * Intensity 1–10 → stress mult.
       * Low intensity stays gentle; high intensity hits hard.
       * mult = floor + (1−floor)×(intensity/10)^power
       */
      intensityFloor: 0.18,
      intensityPower: 1.45,
      /** Band force mult on total stress. */
      bandMult: {
        tease: 0.06,
        coaxing: 0.14,
        accepting: 0.1,
        forcing: 1.0,
        dryRefuse: 1.4,
      },
      /** raw01 gained per second at stress = 1. */
      rawPerSecAtRef: 0.11,
      /** Cap stress before × rate (keeps one beat from insta-max except worst cases). */
      stressCap: 4.5,
      /**
       * When lube ≥ this and fit is in-chain (accepting/coaxing), multiply stress
       * by lubedAcceptingMult so skilled prep barely raws.
       */
      lubeSafeFloor: 0.28,
      lubedAcceptingMult: 0.045,
      /** Decay while accepting/coaxing with decent lube. */
      rawDecayPerSecSoothing: 0.014,
      /** Idle fade (no anal contact). */
      rawDecayPerSecIdle: 0.007,
      /** High raw adds phys discomfort (/sec at raw=1). */
      rawPhysPerSecAtFull: 3.2,
      /** Quality crush from raw (at raw=1). */
      rawQualityTaxAtFull: 0.35,
      /** First tear: raw ≥ threshold on a forcing/dryRefuse beat. */
      tearRawThreshold: 0.88,
      /** Health subtracted from itemizedHealth.anus on first tear. */
      tearHealthLoss: 0.22,
      /** Bleed split on tear (external-heavy tearing). */
      tearBleedExternal: 0.78,
      tearBleedInternal: 0.22,
      /** Extra phys spike on the tear beat. */
      tearPhysSpike: 10,
      /** Further dry-forcing at raw≥aggravateRaw floors more health/sec. */
      aggravateRawFloor: 0.95,
      aggravateHealthPerSec: 0.04,
    },
    /**
     * Vaginal rubbed-raw (more forgiving than anal — designed for penetration).
     * Vaginal secretion is excellent lube; attentive foreplay barely raws.
     * Dry + forced still punished → itemizedHealth.groin tear.
     */
    vaginalRaw: {
      dryStressPower: 2.05,
      dryStressWeight: 0.9,
      /** Tip-scale and below stay mild when not jumping hard. */
      mildSizeRankMax: 5,
      mildSizeMult: 0.06,
      /** Shaft still stresses, but slower ramp than anal. */
      sizeSeriousSpan: 3.2,
      sizeSeriousPower: 1.05,
      sizeOverBase: 1.16,
      sizeOverExp: 1.35,
      jumpExtra: 0.32,
      jumpExp: 1.2,
      intensityFloor: 0.22,
      intensityPower: 1.35,
      bandMult: {
        tease: 0.04,
        coaxing: 0.1,
        accepting: 0.07,
        forcing: 1.0,
        dryRefuse: 1.25,
      },
      rawPerSecAtRef: 0.07,
      stressCap: 3.6,
      lubeSafeFloor: 0.2,
      /** Strong reward for secretion-ready accepting play. */
      lubedAcceptingMult: 0.028,
      /**
       * Extra stress damp when comfort is largely natural secretion / felt wet
       * (body-intended lube). Dry forced play does not get this.
       */
      secretionComfortFloor: 0.28,
      secretionForgivenessMult: 0.42,
      rawDecayPerSecSoothing: 0.02,
      rawDecayPerSecIdle: 0.01,
      rawPhysPerSecAtFull: 2.4,
      rawQualityTaxAtFull: 0.28,
      tearRawThreshold: 0.9,
      tearHealthLoss: 0.16,
      tearBleedExternal: 0.7,
      tearBleedInternal: 0.3,
      tearPhysSpike: 7.5,
      aggravateRawFloor: 0.95,
      aggravateHealthPerSec: 0.028,
    },
  },

  defaultHoldSeconds: 8,
} as const;

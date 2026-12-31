import type { ItemSlot, MaterialId } from '../../types/items';

/**
 * Battlefield gear-pressure tuning.
 *
 * Design (policy B):
 * - Unarmored / soft-kit characters take harsh *wounds* when hit (dodge is their real defense later).
 * - Soft outfits also *wreck* under melee — erotic / presentation stakes on the field.
 * - Steel↔steel still costs gear, but is paced for fight length (enjoyment).
 * - Later: male→female accuracy drop, grapple vs lethal, rescue → social bonds.
 */

/** Soft materials — clothes, underlayers, most “outfit” pieces. */
export const SOFT_MATERIALS: ReadonlySet<MaterialId> = new Set([
  'cloth',
  'leather',
  'body',
  'unequipped',
]);

/** Hard materials — clash wear, real armor. */
export const HARD_MATERIALS: ReadonlySet<MaterialId> = new Set([
  'iron',
  'lowGradeSteel',
  'highGradeSteel',
  'springSteel',
  'mithril',
  'adamantite',
  'wood', // shields / staves: treated as hard for clash purposes
]);

/** Slots that read as “outfit” when soft — wrecking these is the erotic battlefield beat. */
export const OUTFIT_SLOTS: ReadonlySet<ItemSlot> = new Set([
  'shirt',
  'undershirt',
  'underwear',
  'leg',
  'waist',
  'back',
  'head',
  'hand',
  'foot',
]);

export function isSoftMaterial(material: MaterialId): boolean {
  return SOFT_MATERIALS.has(material);
}

export function isHardMaterial(material: MaterialId): boolean {
  return HARD_MATERIALS.has(material);
}

export function isOutfitSlot(slot: ItemSlot): boolean {
  return OUTFIT_SLOTS.has(slot);
}

export const COMBAT_TUNING = {
  /**
   * Global melee attackValue scale (wired in calcMainhandAttackValue).
   * ×2 retune: solid hits deal ~double wound energy; hard armor wear rises ~√2.
   */
  physicalConstant: 2,
  armorEffectiveness: 1,

  /**
   * Glancing blow — multiplies wound energy AFTER log mitigation.
   * Class from outermost template with armorClass (skip cloth / unclassed).
   * Partial coverage: glance applies with probability = coverage.
   */
  glancingBlow: {
    plate: {
      slash: 0.4,
      thrust: 0.4,
      projectile: 0.4,
      /** Blunt + unarmed (treated as blunt). */
      blunt: 0.7,
    },
    chainmail: {
      slash: 0.55,
      /** Non-bodkin arrows only. */
      projectile: 0.55,
    },
    leather: {
      slash: 0.7,
      /** Non-bodkin arrows. */
      projectile: 0.85,
    },
  },

  /**
   * Soft outfit wreck (cloth dress, chemise, etc.).
   * High on purpose: a few solid melee hits should ruin the look.
   */
  softArmorWearScale: 0.085,
  /** Extra multiplier when the outermost hit layer is soft outfit (no plate in the way). */
  softOutermostOutfitBonus: 1.75,
  /** Minimum chip so even glancing hits fray cloth. */
  softArmorMinChip: 0.04,

  /**
   * Hard armor wear (plate, steel).
   * Uses √attackValue so Kent still pressures steel without deleting a breastplate in 3 hits.
   */
  hardArmorWearScale: 0.012,
  /** Extra when weapon hardness ≈ armor hardness (metal clash). */
  metalClashBonus: 1.45,
  /** How close hardness ratio must be to count as “clash”. */
  metalClashRatioMin: 0.55,
  metalClashRatioMax: 1.8,

  /**
   * Weapon wear.
   * High vs hard armor (blade vs plate); low vs soft / flesh (cut goes into the body).
   */
  weaponWearVsHardScale: 0.018,
  weaponWearVsSoftScale: 0.004,
  weaponWearVsFleshScale: 0.002,

  /**
   * Attack-value vs weapon durability (soft until break).
   * Linear intact curve through (referenceRatio, referenceMult) and (1, 1).
   * At/below brokenRatio the swing collapses to unequipped/punch.
   */
  weaponDurabilityAttack: {
    /** durability/max ≤ this → treat as broken (punch fallback). */
    brokenRatio: 0.02,
    /** Anchor: at this wear ratio, attack mult = referenceMult (e.g. 5% → 80%). */
    referenceRatio: 0.05,
    referenceMult: 0.8,
  },

  /** Layer falloff: outer takes full wear, next 1/2, then 1/4… */
  layerFalloffBase: 2,

  /**
   * Bleed over time (Pass time on Battleground).
   * part.health = wound; part.bleed / internalBleed = intensities;
   * bloodLoss = liters lost from synthesized blood volume.
   *
   * Calibration: one fully ruined undressed **arterial** part (neck:
   * rate = maxBleedRate×(tier/10) = 10×1 = 10) loses
   * `10 × 5 × bleedToBloodLossScale` liters in 5 minutes.
   * With scale 0.04 → **2.0 L** ≈ 40% of a ~5 L adult volume (critical /
   * realistically fatal without care).
   */
  bleedToBloodLossScale: 0.04,
  /**
   * Direct stamina point drain per (bleedRate × minute), on top of
   * blood-fraction stamina *effectiveness* penalties.
   */
  bleedToStaminaScale: 0.35,
  /**
   * After a wounding connect that leaves active bleed, advance `tickBleed` by
   * this many minutes so blood volume inches during encounters without Pass.
   * 0 disables. Light glance bleeds still need Pass / many hits to move the bar;
   * serious rates show sooner. Lab help points at Pass 1/5 for volume.
   */
  acuteBleedTickMinutes: 0.5,
  /**
   * Blood loss → stamina effectiveness / collapse / death.
   * Collapse (faint): stamina → 0 at collapseLostFraction (~40%).
   * Death: at deathLostFraction (~50%) — PCs die; enemies later share this gate.
   */
  bloodStamina: {
    /** Faint / unconscious — stamina factor 0 + pool depleted. */
    collapseLostFraction: 0.4,
    /** Character death from exsanguination. */
    deathLostFraction: 0.5,
    /** Curve exponent between full blood and collapse — higher = steeper plummet. */
    plummetExponent: 1.85,
    /** @deprecated use collapseLostFraction */
    fatalLostFraction: 0.4,
  },

  /**
   * Wound-shock HP: pure derived bar from itemized part damage (⊥ blood).
   * shockLoad = Σ shockWeight_i × damage_i^damageExp
   * hpFraction = 1 − shockLoad / incapacityBudget (clamped)
   * HP ≤ 0 → incapacitated (downed, not dead). Blood collapse is a parallel gate.
   */
  woundHp: {
    /** Convex curve: slight damage chips little; ruin chunks hard. */
    damageExp: 1.45,
    /**
     * Weighted damage needed to empty the bar. Tuned so ruined neck or head
     * alone (shockWeight 100) fills the budget.
     */
    incapacityBudget: 100,
    /** Treat healthCurrent at or below this fraction of cap as empty. */
    incapHealthEpsilon: 0.001,
    /**
     * Heart integrity at or below this keeps incapacitated even if wound HP
     * recovers (matches heart-pierce downed until organ care).
     */
    heartIncapIntegrityMax: 0.5,
  },

  /**
   * Hypovolemia: bleed flow slows as blood is lost (no hard stop).
   * Non-arterial slows hard from collapse→death; arterial less so.
   * Slower flow also boosts clotting (hybrid with care clot mults).
   */
  hypovolemia: {
    /** Flow mult at collapse (40% lost) — mild slow for all. */
    flowAtCollapse: 0.72,
    /** Arterial flow mult at death threshold (50% lost). */
    arterialFlowAtDeath: 0.55,
    /** Non-arterial flow mult at 50% lost — significant slow. */
    nonArterialFlowAtDeath: 0.18,
    /** Floor — bleeding never fully capped off by hypovolemia alone. */
    flowFloor: 0.06,
    /** Beyond 50% lost, exponential ease toward floor. */
    postDeathDecay: 4,
    /**
     * Clot bonus from slow effective flow (care × hypo).
     * clot *= 1 + this × (1 − effectiveFlowMult).
     */
    clotBonusFromSlowFlow: 1.1,
  },
  /** Clotting: bleed intensity drop per minute when allowed to clot. */
  clotRatePerMinute: 0.01,
  /** Ruined fountain intensity ceiling (and fresh-ruin target). */
  unclottableRuinedIntensity: 1,
  /**
   * Undressed ruined + no pressure: cannot clot; intensity climbs back toward
   * full spray at this rate per minute (no instant snap to 1 on release).
   */
  ruinedBleedRelapsePerMinute: 0.2,
  /**
   * External bleed rate cuts (lower = slower spray).
   * Bandage and pressure both cut flow hard; bandage is slightly better alone.
   * Pressure-over-bandage compounds but must not trivialize arterial fountains.
   */
  dressedExternalRateMult: 0.22,
  /** External rate × when vulnerary applied. */
  vulneraryExternalRateMult: 0.25,
  /** Hand pressure alone — significant flow control, slightly weaker than bandage. */
  pressureExternalRateMult: 0.3,
  /** When dressed + pressure: further × on top of dressedExternalRateMult. */
  pressureOverBandageRateMult: 0.72,
  /**
   * Internal bleed vs external.
   * - Rate mult: internal still drains volume but less “spray”
   * - Clot mult: slower natural internal clotting
   * - Vulnerary efficiency: salve helps internal at this fraction of full effect
   *   (rate cut + clot boost); dressing never affects internal.
   */
  internalBleedRateMult: 0.85,
  internalClotMult: 0.65,
  vulneraryInternalEfficiency: 0.75,

  /**
   * Bruising — lasting contusion deposited by internal trauma.
   * Active internalBleed: little/no fade (optional settle-up).
   * Cleared bleed: day-scale fade; deeper bruises linger longer.
   * Vulnerary keeps a strong ×4 accelerate (other remedies later).
   */
  bruise: {
    /** damagePercent × internalFrac × this → bruise deposit (max with current). */
    fromInternalMult: 1,
    /**
     * Resolution fade base (per minute) once internalBleed is cleared.
     * Effective rate = resolutionFadePerMinute / (1 + bruise × lingerCurve).
     * Tuned so severe (~1) clears ~7–9 days unassisted; faint ~1 day.
     */
    resolutionFadePerMinute: 0.00021,
    /** Deep bruises linger: divides fade rate by (1 + bruise × this). */
    lingerCurve: 3,
    /** While vulnerary on part — strong care option (other remedies later). */
    vulneraryFadeMult: 4,
    /**
     * While internalBleed above this, skip resolution fade and allow settle.
     */
    activeInternalThreshold: 0.02,
    /**
     * Optional settle while still bleeding: bruise += internalBleed × this × dt.
     * Models blood pooling into tissue; capped at 1.
     */
    settleFromInternalPerMinute: 0.004,
    /** Below this, treat as cleared. */
    minVisible: 0.05,
  },

  /**
   * Sprain / fracture / broken — independent of part.health.
   * Highest flag per part only (broken > fracture > sprain).
   */
  traumaFlags: {
    severity: { sprain: 1, fracture: 2, broken: 3 },
    lowerBody: {
      mobilityPerPoint: 0.06,
      dodgePerPoint: 0.07,
      floor: 0.25,
    },
    arms: {
      attackPerPoint: 0.05,
      parryPerPoint: 0.06,
      blockPerPoint: 0.06,
      floor: 0.3,
    },
    chestBroken: {
      staminaDrainMult: 1.35,
      globalCombatMult: 0.88,
    },
  },

  /**
   * Broken-leg movement caps (trauma flag `broken` on that leg's chain).
   * Mounted units ignore the cap. Cannot-stand when both legs broken (unmounted).
   * Cannot-stand also cuts attack leverage (strength application) and slows cadence.
   */
  brokenLegMovement: {
    oneLegCap: 2,
    twoLegCap: 1,
    /** External+internal bleed intensity above this → "bleeding heavily" prose. */
    heavyBleedIntensity: 0.55,
    /** Attack value mult when cannot stand (no standing leverage). */
    cannotStandAttackMult: 0.55,
    /** Attack/counter period mult when cannot stand (slower rate). */
    cannotStandPeriodMult: 1.45,
  },

  /**
   * Auto trauma on wounding connects (resolveWoundTrauma).
   * severityScore = damagePercent × modeBias; bands → sprain/fracture/broken,
   * then absolute attackValue floors (aligned with shieldBlock) so weak taps
   * cannot snap bone. Glance chips (~3–4%) stay below sprainMinScore.
   */
  traumaOnHit: {
    modeBias: {
      blunt: 1.4,
      unarmed: 1.45,
      slash: 1,
      thrust: 0.9,
      projectile: 1.05,
      magical: 0.75,
    } as Record<string, number>,
    sprainMinScore: 0.12,
    fractureMinScore: 0.28,
    brokenMinScore: 0.5,
    /** Match shieldBlock so overload and wounds share the same force floor. */
    sprainMinAtk: 18,
    fractureMinAtk: 30,
    brokenMinAtk: 42,
    /**
     * Head: concussion already tracks health; require this extra score mult
     * before structural trauma flags apply (keeps chip hits from “breaking” skull).
     */
    headScoreMult: 1.35,
  },

  /**
   * Weapon-arm integrity → attack power; handedness / offhand skill tax.
   * See limbAttack.ts. Ruined shoulder/upper/lower/hand on a side zeros that side.
   */
  limbAttack: {
    /** health^exp per arm part before geo-mean (higher → mild damage gentler? no — higher hurts low health more). */
    partHealthExp: 1.35,
    /**
     * When the worst part on a side falls below this, side integrity is crushed
     * toward 0 (ruined limb ≈ useless).
     */
    ruinedPartCutoff: 0.02,
    /** Worst-part crush: 0 at ruinedPartCutoff → 1 at this health. */
    significantPartHealth: 0.45,
    /** Floor on limb mult before one-hand fallback (never fully NaN). */
    limbMultFloor: 0,
    /**
     * Two-hand grip uses min(left, right). If that drops ≤ this, try one-hand
     * fallback with the healthy arm when STR/CON can carry the weight.
     */
    oneHandFallbackBelow: 0.22,
    /** Power retained when forced to one-hand a two-hander (before STR feasibility). */
    oneHandPowerMult: 0.55,
    /**
     * Feasible when strength + 0.35×CON >= weaponWeight × this.
     * Tuned so knights can one-hand a longsword awkwardly; bows/heavy 2h need more STR.
     */
    oneHandBurdenFactor: 1.15,
    /** Soften feasibility: at exact burden threshold → this mult; above → up to 1. */
    oneHandFeasibilityFloor: 0.35,
    /** Base skill mult for weapons in the non-dominant slot (0.5 = −50%). */
    offhandSkillMult: 0.5,
  },

  /**
   * Eyes / ears → accuracy; head concussion → skill performance (any arena).
   * See sensoryPerformance.ts. Concussion flag syncs when head.health ≤ threshold.
   */
  sensory: {
    /** head.health at or below this → concussed. */
    concussionHealthThreshold: 0.5,
    /** Skill mult exactly at the concussion threshold (immediate fog). */
    concussionSkillAtThreshold: 0.9,
    /**
     * Skill mult at head.health = 0.
     * Scales linearly from concussionSkillAtThreshold → this as head worsens.
     */
    concussionSkillFloor: 0.62,
    /** Per-eye contribution to accuracy degradation (1 − √health) × weight. */
    eyeAccuracyWeight: 0.55,
    /** Per-ear (balance) contribution to accuracy degradation. */
    earAccuracyWeight: 0.35,
    /** Floor on combined eye/ear accuracy mult. */
    accuracyFloor: 0.4,
  },

  /**
   * Natural healing + care (bandage / vulnerary) — see woundCare.ts.
   * Heal advances part.health on tickBleed; clot mult scales clotRatePerMinute.
   */
  woundCare: {
    /**
     * Unassisted health recovery per minute (0–1 scale).
     * Deliberately glacial — not viable for short-term recovery
     * (~50% wound ≈ 3+ weeks). Magic/holy healing will cover acute care.
     */
    naturalHealPerMinute: 0.000015,
    /** Bandage (`dressed`): mild heal accel; clotting is its main job. */
    bandageHealMult: 1.15,
    /**
     * Vulnerary (`vulnerary`): major convalescence boost.
     * Effective ≈ 0.000225/min → light chip (~0.2) overnight (~15 h);
     * full recovery from ruined ≈ 3 days with salve.
     */
    vulneraryHealMult: 15,
    /**
     * Clot mults (on top of low base clotRatePerMinute).
     * Bandage = primary clot accelerator; pressure = minor clot help but strong rate cut.
     */
    bandageClotMult: 5.5,
    /** Vulnerary also clots. */
    vulneraryClotMult: 2.2,
    /** Hand pressure alone — minor clot accel. */
    pressureClotMult: 1.4,
    /** Modest compound when pressure is held over a bandage. */
    pressureOverBandageClotMult: 1.25,
    /** From health 0 once dressed — slow stump recovery. */
    ruinedDressedHealMult: 0.35,
    fractureHealMult: 0.5,
    brokenHealMult: 0.25,
  },

  /**
   * Active bleed → cloth soil (Pass Time / tickBleed).
   * amount01 = bleedRate × minutes × bleedSoilPerRateMinute × coverage × absorb,
   * applied innermost-covering layer first; flow × bleedSoilBleedThrough continues outward.
   */
  bleedSoilPerRateMinute: 0.045,
  /** Fraction of remaining blood flow that continues past a layer after it soaks. */
  bleedSoilBleedThrough: 0.42,
  /** Soft cloth / leather absorb multiplier (vs hard plate surface stain). */
  bleedSoilSoftAbsorb: 1,
  bleedSoilHardAbsorb: 0.32,

  /**
   * Attacker rhythm QTE (Legend of Dragoon–style shrinking square).
   * Used when Battleground “Use attack rhythm” is on; bypass keeps 100% hit.
   */
  rhythm: {
    /** Base time for the outer square to finish its shrink (ms). */
    durationMs: 1100,
    /** Outer square starts at this scale (inner = 1). */
    startScale: 2.75,
    /** Outer continues shrinking past the inner so late presses are possible. */
    endScale: 0.55,
    /** |scale − 1| ≤ this → crit (before competence / luck scaling). */
    critBand: 0.02,
    /** |scale − 1| ≤ this → hit (before competence scaling). */
    hitBand: 0.1,
    /** Base rotation degrees over the full duration (novice / competence 0). */
    rotationDegrees: 270,
    /**
     * QTE spin ease from uncapped rhythm competence:
     * degrees = base / (1 + rawCompetence × spinEase) → 0 as skill → ∞.
     */
    spinEase: 1.85,
    /** Crit multiplies attack value before damage. */
    critAttackMultiplier: 1.4,
    /**
     * How strongly stance windowFactor tightens bands / speeds the QTE.
     * effectiveBand = baseBand * lerp(1, windowFactor, this).
     */
    windowBandInfluence: 0.85,
    /** Miss still costs this fraction of a normal swing stamina. */
    missStaminaFraction: 0.55,

    /**
     * Attacker competence (weapon + strike transfer) → band width & collapse.
     * See rhythmCompetence.ts / weaponFamilies.ts.
     */
    competence: {
      /** Blend weights for final competence (should sum ~1 with baseSkillWeight). */
      weaponWeight: 0.55,
      strikeWeight: 0.35,
      /** Base SKL — hand-eye / aptitude (slightly stronger than the old 0.05). */
      baseSkillWeight: 0.1,
      /** Family avg × this can floor weaponEff when specific is low. */
      weaponFamilyFloor: 0.4,
      /** Top-N general melee avg × this as a weaker floor. */
      weaponGeneralFloor: 0.2,
      /** How many highest weapon ranks feed “general melee.” */
      generalTopN: 3,
      /** Strike-line family floor (mid gets a slightly better bridge). */
      strikeFamilyFloor: 0.45,
      strikeFamilyFloorMid: 0.55,
      /**
       * Band scale from competence: band *= (bandFloor + (1 - bandFloor) * competence).
       * Low competence → much tighter hit/crit windows.
       */
      bandFloor: 0.22,
      /**
       * Untrained haste: duration /= 1 + (1 - competence) * untrainedHaste.
       * Faster collapse = harder (clumsy swing).
       */
      untrainedHaste: 0.55,
      /**
       * High SPD eases collapse: duration *= 1 + speedFactor * speedEase.
       * Slower collapse = easier.
       */
      speedEase: 0.22,
      /**
       * High LCK widens crit band only: crit *= 1 + luckFactor * luckCritBonus.
       */
      luckCritBonus: 0.35,
    },
  },

  /**
   * Magical combat directional timed input (arrow / WASD).
   * Collapsing arrowhead eclipses a center outline of all four directions.
   * Timed beats contribute to base power (missed timing/wrong dir reduce power, do not void cast).
   * Crits stack multiplicatively (see magicCompetence.critPowerMult).
   * SPD does not affect magic QTE rhythm.
   */
  magicDirectionalQte: {
    /** Full collapse duration (ms) — standard cast cadence (not SPD-scaled). */
    durationMs: 1500,
    /** Base hit window centered on perfect eclipse (ms); competence widens. */
    successWindowMs: 200,
    /** Outer arrow starts at this scale (perfect outline = 1). */
    startScale: 2.6,
    /** Continues past 1 so late inputs remain possible. */
    endScale: 0.45,
    /** Flash hold before onResult (ms). */
    resultHoldMs: 700,
    /** New collapsing arrows fade in over this many ms (overlap deconflict). */
    fadeInMs: 220,
    /** Resolved arrows fade out over this many ms (clear clutter / same-dir reuse). */
    resolvedFadeOutMs: 320,
    /**
     * Default stagger between chained spell beats (ms).
     * With duration 1500, 800 leaves ~700 ms of overlap.
     */
    sequenceStaggerMs: 800,
    /** Hold after the last beat resolves before dismissing the sequence overlay. */
    sequenceEndHoldMs: 650,
    /**
     * Undeciphered-direction (spinning) glyphs: total relative rotation across
     * the collapse, zeroed at perfect eclipse so the tip lands on the required
     * dir (melee-style align-at-eclipse). Per-cast speed × this base, sign random.
     */
    spinBaseDegrees: 360,
    /** Random spin speed multiplier floor (× spinBaseDegrees). */
    spinSpeedMin: 0.5,
    /** Random spin speed multiplier ceiling. */
    spinSpeedMax: 1.5,
  },

  /**
   * Magic cast competence (spell skill + school floor) → hit window & crit fraction.
   * No offensive stances; SPD is intentionally unused (defense / movement only).
   */
  magicCompetence: {
    /** Blend: spellEff dominates; small SKL hand-eye term. */
    spellWeight: 0.9,
    baseSkillWeight: 0.1,
    /** School rank × this floors spellEff when specific spell practice is low. */
    schoolFloor: 0.4,
    /**
     * Hit-window scale: successWindow *= (bandFloor + (1 - bandFloor) * competence).
     */
    bandFloor: 0.28,
    /**
     * Untrained haste on collapse: duration /= 1 + (1 - competence) * untrainedHaste.
     * Keeps clumsy casts slightly snappier; SPD does not ease this.
     */
    untrainedHaste: 0.35,
    /**
     * Crit is a fraction of the hit window (not a separate absolute band).
     * critHalf = hitHalf * baseCritFraction * (1 + luckFactor * luckCritBonus), capped ≤ hitHalf.
     */
    baseCritFraction: 0.15, // manually reduced from 0.32
    luckCritBonus: 0.4,
    /**
     * Per crit-beat multiplicative stack after base power from timed hits:
     * power = (timedHits / beats) * critPowerMult ^ critCount
     * (e.g. 5 beats, 2 mistimed, 2 crits → 0.6 * 1.25²).
     */
    critPowerMult: 1.25,
    /**
     * Wild magic: if mistimed/(beats − timeouts) > this, backlash hits the caster.
     * Timeouts are skipped (excluded from the ratio). Damage apply is deferred —
     * result only carries backlashPower01 stub.
     */
    wildMistimeThreshold: 0.5,
    /** Floors after scaling. */
    minSuccessWindowMs: 80,
    minDurationMs: 900,
  },

  /**
   * Intrinsic attacker miss (competence only) — used after failed player
   * dodge/parry so NPC swings can still whiff. Never 0; never above max.
   * competence 0 → missChanceMax; competence 1.25 → missChanceMin.
   */
  attackerMiss: {
    missChanceMin: 0.04,
    missChanceMax: 0.33,
  },

  /**
   * Weapon disarm — stun-drop retention, ground pickup, pry evade/struggle.
   */
  disarm: {
    pickupSeconds: 1.2,
    transferSeconds: 0.6,
    skillPivot: 80,
    conPivot: 10,
    keepBase: 0.35,
    keepFromSkill: 0.35,
    keepFromCon: 0.2,
    damageShockScale: 1.35,
    dropChanceMax: 0.72,
    weaponHandDropFloor: 0.08,
    stunLocusWeight: {
      face: 1.15,
      groin: 1.25,
      gut: 0.95,
      weaponHand: 1.35,
    },
    pry: {
      baseEvadeChance: 0.42,
      agiPivot: 10,
      agiEvadeAdd: 0.12,
      /** Already Caught (non-weapon-hand): evade still possible but much harder. */
      caughtEvadeMult: 0.35,
      evadeChanceMin: 0.04,
      evadeChanceMax: 0.72,
      baseStruggleKeepChance: 0.38,
      struggleFromArm: 0.35,
      struggleFromStr: 0.12,
      strPivot: 12,
      struggleKeepMin: 0.12,
      struggleKeepMax: 0.85,
      struggleBeats: 3,
      struggleBeatGapMs: 380,
      /** Timed-hit ratio for defender to keep the weapon on player arrow QTE. */
      struggleHitRatioToKeep: 0.5,
    },
  },

  /**
   * Subdue / capture holds — wrist, clothing, leg.
   * Instant connect; dodge denies grab; blade parry wounds grabber hand;
   * shaft/bow parry → weapon-wrist catch.
   */
  subdue: {
    initialGrip: 0.42,
    applyStaminaCost: 2.5,
    applyStaminaGripExtra: 1.5,
    struggleStaminaCost: 3.2,
    struggleStaminaGripExtra: 2.4,
    struggleFailGripAdd: 0.12,
    /** Timed-hit ratio on arrow QTE to break free. */
    struggleEscapeRatio: 0.5,
    struggleBeats: 4,
    struggleBeatGapMs: 360,
    pinGripThreshold: 0.85,
    /** Blade parry vs Subdue: fraction of grabber hand health lost. */
    parryHandDamagePercent: 0.14,
    npcEscapeBase: 0.38,
    npcEscapeFromStr: 0.14,
    npcEscapeFromAgi: 0.12,
    npcEscapeFromFlex: 0.1,
    npcEscapeGripPenalty: 0.28,
    npcEscapeMin: 0.08,
    npcEscapeMax: 0.72,
    strPivot: 12,
    agiPivot: 10,
    flexPivot: 10,
  },

  /**
   * Predatory Subdue AI — lust floor + directed desireHeat × phys/presentation.
   * Strict health gate unless berserk. Combat-act lust/heat writers deferred
   * (later catalyst for enemy predation after fights escalate).
   */
  predatory: {
    lustFloor: 0.45,
    preferThreshold: 0.48,
    hpFloor: 0.88,
    bleedMax: 0.15,
    stamFloor: 0.35,
    /** Additive weights (≈1). Heat + lust pick who; phys/presentation how hard. */
    lustWeight: 0.28,
    heatWeight: 0.28,
    desireWeight: 0.08,
    physWeight: 0.22,
    presentationWeight: 0.14,
    berserkMult: 1.2,
    /**
     * When preferring Subdue and prey holds a weapon, chance to aim weapon wrist
     * (disarm synergy) instead of clothing control grab.
     */
    wristWeaponBias: 0.55,
  },

  /**
   * Force posture while holding prey (predatory / berserk) → victim
   * Resist / Influence / Accommodate → CombatLewdSession on the shared clock.
   */
  forcePosture: {
    willBase: 0.42,
    willFromStamina: 0.28,
    willFromCon: 0.16,
    willFromFlex: 0.14,
    willMin: 0.12,
    conPivot: 10,
    flexPivot: 10,
    resistStruggleBeats: 4,
    resistStruggleBeatGapMs: 340,
    resistStruggleStamina: 2.4,
    resistStruggleMissStaminaExtra: 1.2,
    willLossOnStruggleHit: 0.04,
    willLossOnStruggleMiss: 0.11,
    resistStrikeCount: 2,
    resistStrikeStamina: 2.8,
    resistStrikeMissStaminaExtra: 1.0,
    resistStrikeFaceDamage: 0.08,
    resistStrikeCritMult: 1.45,
    willGainOnStrikeLand: 0.06,
    willLossOnStrikeEffort: 0.05,
    willLossOnStrikeMiss: 0.09,
    /** Escape if struggle ratio ≥ this and will still above floor. */
    resistEscapeRatio: 0.55,
    resistEscapeWillFloor: 0.18,
    /**
     * Seated oral: less leverage than kneeling — lower starting will and
     * higher struggle ratio needed to escape.
     */
    seatedOralWillMult: 0.72,
    seatedOralEscapeRatioAdd: 0.12,
    influenceChanceBase: 0.28,
    influenceChanceFromWill: 0.45,
    influenceChanceMin: 0.12,
    influenceChanceMax: 0.78,
    npcResistWillMin: 0.35,
    npcInfluenceWillMin: 0.22,
    npcResistChance: 0.42,
    npcInfluenceChance: 0.28,
  },

  /**
   * Mid-combat predatory lewd session — shares remainingCombatSeconds.
   * Aggressor stage: Hit/Strip/Touch/Penetrate → telegraph → yield → resolve.
   */
  combatLewd: {
    /** Debug Advance beat (clamped by remaining budget). */
    beatCostSeconds: 2.5,
    victimArousalPerBeat: 5,
    aggressorArousalPerBeat: 4,
    /** Will-to-resist decay per full beat while the act continues. */
    willDecayPerBeat: 0.035,
    /** Touch/Penetrate ≤ this → single telegraph; above → mid-act re-check. */
    shortActMaxSeconds: 5,
    /** Fraction of long duration before re-telegraph stub fires. */
    retelegraphFraction: 0.45,
    durationMinSeconds: 1,
    durationMaxSeconds: 12,
    defaultTouchDuration: 5,
    defaultPenetrateDuration: 6,
    defaultIntensity: 4,
    /** Stun when wounding hit lands on disorienting target (lab; defense later). */
    stunOnDisorientSeconds: 2.2,
    stunWoundDamageMin: 0.04,
    touchArousalPerIntensity: 0.9,
    penetrateArousalPerIntensity: 1.2,
    /** Shift victim to another forced pose — cost scales with degrees removed. */
    shiftBaseSeconds: 1.2,
    shiftSecondsPerDegree: 1.1,
    shiftMinSeconds: 1.5,
    /**
     * Aggressor Shift stance (same victim pose, reposition self).
     * Sibling hop cost — flat per allowed stance change in v1.
     */
    shiftStanceBaseSeconds: 1.0,
    shiftStanceSecondsPerHop: 0.8,
    shiftStanceMinSeconds: 1.2,

    /** Ephemeral will-to-resist derivation. */
    willDeriveBase: 0.38,
    willFromHardiness: 0.32,
    willFromStamina: 0.22,
    willFromStress: 0.28,
    willFromFear: 0.22,
    willMin: 0.05,
    willMax: 1,
    conHardinessPivot: 10,
    flexHardinessPivot: 10,
    /** Temperament primary hardiness additives (parsed from "A-B" strings). */
    temperamentHardiness: {
      Choleric: 0.12,
      Phlegmatic: 0.1,
      Sanguine: 0.04,
      Melancholic: -0.1,
    } as Record<string, number>,
    /** Personality keyword soft biases (substring match, lowercased). */
    personalityHardiness: {
      stoic: 0.08,
      dutiful: 0.05,
      timid: -0.1,
      tentative: -0.08,
      quiet: -0.03,
      boisterous: 0.02,
      restless: -0.02,
    } as Record<string, number>,

    /** Fear / bond gates. */
    accommodateFearFloor: 55,
    influenceFearFloor: 48,
    trustedTrustMin: 55,
    trustedAffectionMin: 50,
    trustedWarmthMin: 40,
    trustedBerserkFearMult: 0.42,
    doNothingStaminaFloor: 0.22,
    doNothingWillFloor: 0.18,
    doNothingFearFloor: 62,
    doNothingStaminaRegain: 0.35,

    /**
     * Player-cast → player-cast Hit guilt (ST). Few hits max out;
     * punch/kick climb faster than slap/backhand.
     */
    castHitGuilt: {
      slap: 18,
      backhand: 24,
      scratch: 30,
      punch: 42,
      kick: 52,
    },
    /** ST guilt when victim successfully resists a cast×cast advance. */
    castResistGuiltDelta: 22,

    /**
     * Thin hit weather / directed threat (additive affect package).
     * Shock/triumph write unit emotion; threat writes victim→aggressor ST.
     */
    hitWeather: {
      shockOnFearHit: 8,
      shockOnWound: 12,
      shockOnWoundLight: 5,
      triumphOnLand: 7,
      /** Victim→aggressor ST threat on landed hit. */
      threatOnFearHit: 14,
      threatOnWound: 10,
      threatOnWoundLight: 5,
    },

    /**
     * Touch/prep Respond-to gates (victim menu).
     * Emotion/ST writers still stubbed — see combatLewdRespond.ts proposal.
     */
    touchPrepRespond: {
      strongWillMin: 0.55,
      fearfullyFearMin: 55,
      /** Arousal ≤ this → Reluctantly yield; above → Shamefully yield (cold/enemy). */
      arousalLowMax: 25,
      desireHeatModerateMin: 35,
      desireHeatHighMin: 55,
      ltDesireHighMin: 55,
      fearLowMax: 30,
      /** Weak-resist QTE: slightly harder than legacy resist. */
      weakResistSuccessMult: 0.82,
      /** Strong-resist QTE: easier than legacy resist. */
      strongResistSuccessMult: 1.18,
    },
    /**
     * Victim telegraph response window (wall-clock seconds).
     * Player victim expiry → Do nothing. NPC victim expiry → weighted AI pick.
     */
    victimTelegraphTimeoutBaseSeconds: 4.5,
    victimTelegraphTimeoutMinSeconds: 2.5,
    victimTelegraphTimeoutMaxSeconds: 7,
    /** Higher will → slightly longer window. */
    victimTelegraphTimeoutWillSpan: 0.35,
    /** Higher fear → slightly shorter window. */
    victimTelegraphTimeoutFearCut: 0.2,

    /**
     * NPC victim AI — base weights among gated options, then will/fear/bond
     * soft multipliers. Fallback: Accommodate if available, else Do nothing.
     */
    npcVictimWeightStruggle: 1.15,
    npcVictimWeightDefend: 1.05,
    npcVictimWeightResist: 1.0,
    npcVictimWeightAttack: 0.45,
    npcVictimWeightAccommodate: 0.9,
    npcVictimWeightInfluence: 0.65,
    npcVictimWeightDoNothing: 0.35,
    /**
     * Contest options scale mostly with will:
     * weight *= npcVictimWillFloor + will^npcVictimWillPower * contestMult.
     */
    npcVictimWillFloor: 0.08,
    npcVictimWillPower: 1.25,
    npcVictimWillContestMult: 1.7,
    /** Multiply accommodate / doNothing(afraid) by (npcVictimFearFloor + fear01). */
    npcVictimFearFloor: 0.2,
    npcVictimFearYieldMult: 1.5,
    /** Extra accommodate weight when LT bond is trusted (also rises as will falls). */
    npcVictimTrustedAccommodateMult: 1.6,
    npcVictimTrustedLowWillAccommodateBoost: 1.4,
    /** Struggle QTE sim: expected hits ≈ will * beats * this (± prowess). */
    npcVictimStruggleHitWillScale: 0.85,

    /** Hit defend / attack. */
    willLossOnFailedDefend: 0.07,
    willLossOnHitTaken: 0.05,
    willGainOnAttackLand: 0.04,
    /** Crit attack land — extra will regain. */
    willGainOnAttackCrit: 0.07,
    /** Crit attack face damage multiplier. */
    attackCritFaceDamageMult: 1.35,
    /**
     * Headbutt mutual stun (combat seconds). Rolls independently for
     * aggressor and victim when the headbutt lands.
     */
    headbuttVictimStunChance: 0.55,
    headbuttAggressorStunChance: 0.4,
    headbuttStunMinSeconds: 1.8,
    headbuttStunMaxSeconds: 3.6,
    /**
     * Victim strike lands → aggressor anger (0–100 emotion).
     * NPC Hit act weights scale with anger01.
     */
    aggressorAngerOnVictimAttackLand: 10,
    aggressorAngerOnVictimAttackCrit: 16,
    /**
     * At anger 100, Hit weight × (1 + this) after phase gates.
     * Combined with anger easing Hit-phase suppression.
     */
    npcAggressorAngerHitBonusMult: 5.5,
    /** Landed aggressor Hit — vent anger (negative delta). */
    aggressorAngerVentOnHitLand: -14,
    /** Successful touch / prep / penetrate — wane anger. */
    aggressorAngerWaneOnSexualAct: -8,
    /** Successful climax (finish / selfFinish / bring-over tip) — larger wane. */
    aggressorAngerWaneOnClimax: -20,
    fearOnFailedDefend: 10,
    fearOnHitTaken: 8,
    fearOnFailedAttack: 6,
    counterHitKind: 'slap' as 'slap' | 'backhand' | 'punch',
    /**
     * Missed kick/knee while standing → free uncontested takedown shift.
     * Pinned destinations slam-stun the victim (combat seconds).
     */
    missKickKneeSlamStunMinSeconds: 5,
    missKickKneeSlamStunMaxSeconds: 10,
    /** Strength gap (aggr − victim) at which stun hits max. */
    missKickKneeSlamStunStrGapForMax: 6,
    /**
     * Player Attack collapsing-square QTE (prowess-scaled, combat logic).
     * Higher victim−aggressor prowess → easier window.
     */
    attackQteWindowFactorBase: 0.92,
    attackQteWindowFactorPerProwess: 0.2,
    attackQteWindowFactorMin: 0.5,
    attackQteWindowFactorMax: 1.28,
    attackQteCompetenceBase: 0.62,
    attackQteCompetencePerProwess: 0.26,
    attackQteCompetenceMin: 0.2,
    attackQteCompetenceMax: 1.15,
    attackQteSpeedFactorBase: 0.45,
    attackQteSpeedFactorPerProwess: 0.16,
    attackQteSpeedFactorMin: 0.12,
    attackQteSpeedFactorMax: 1.0,
    /** Brace: multiply will/fear from the landing hit. */
    braceWillLossMult: 0.45,
    braceFearMult: 0.5,
    /**
     * Hit-defend fear / will gates (fear is 0–100 emotion).
     * Ward blocked at high fear; cover/twist/lookBack blocked at will≈0;
     * cower needs high fear + will≈0; plead / desperate by fear alone.
     */
    defendFearBlockWard: 65,
    defendFearPleadMin: 35,
    defendFearDesperateMin: 65,
    defendFearCowerMin: 65,
    /**
     * Plead / desperate: drop aggressor anger when not berserk.
     * While berserk, anger path chips berserk durability instead (stubbed —
     * see combatLewdBerserk.ts). Berserk can also wear off naturally (stub).
     */
    pleadAngerRelief: -12,
    desperateAngerRelief: -18,
    /** Desperate proposition: bump aggressor encounter arousal (works when berserk). */
    desperateArousalBump: 10,
    /**
     * Stub tunables for berserk durability chips (0..1 meter, not wired yet).
     * Desperate chips harder than a plain plea.
     */
    pleadBerserkChip01: 0.12,
    desperateBerserkChip01: 0.2,
    /** Stub: natural berserk wear per combat second while berserk. */
    berserkNaturalWearPerSecond01: 0.015,
    /**
     * Seen-blow shield miss (directional QTE fail / look-back flinch):
     * extra fear when the hit lands (× trusted berserk mult).
     */
    lookBackFlinchFear: 8,
    /** @deprecated Prefer hit-defend QTE — kept for NPC prowess fallback. */
    wardBaseSuccess01: 0.58,
    /** @deprecated Prefer hit-defend QTE. */
    coverBaseSuccess01: 0.55,
    /**
     * Ward (intercept early) — harder directional QTE, stronger soften.
     * Crit arrests momentum further. Hit still lands; hands take remainder.
     */
    wardSuccessDamageMult: 0.28,
    wardSuccessFearMult: 0.32,
    wardSuccessWillLossMult: 0.38,
    wardCritDamageMult: 0.12,
    wardCritFearMult: 0.18,
    wardCritWillLossMult: 0.22,
    /**
     * Cover (shield on landing) — facing uses easy square QTE; blind uses
     * directional. Weaker soften than ward. Crit helps a little.
     */
    coverSuccessDamageMult: 0.55,
    coverSuccessFearMult: 0.58,
    coverSuccessWillLossMult: 0.62,
    coverCritDamageMult: 0.42,
    coverCritFearMult: 0.45,
    coverCritWillLossMult: 0.5,
    /** @deprecated Prefer ward/cover Success* — mapped for old callers. */
    shieldSuccessDamageMult: 0.55,
    shieldSuccessFearMult: 0.58,
    shieldSuccessWillLossMult: 0.62,
    shieldCritDamageMult: 0.42,
    shieldCritFearMult: 0.35,
    shieldCritWillLossMult: 0.5,
    /** Flavor hand chip on each successful shield (fraction of hand health). */
    shieldHandChipBase: 0.035,
    /** Extra hand chip per prior successful shield this session. */
    shieldHandChipPerPrior: 0.012,
    /** After this many shields, lower arms also chip. */
    shieldArmChipAfterBlocks: 3,
    shieldArmChipBase: 0.025,
    /** Log "battered hands" once shield count reaches this. */
    shieldBatteredThreshold: 4,
    /**
     * NPC prowess → simulated shield QTE success (no overlay).
     * Square cover is easier; directional ward/cover tighter.
     */
    shieldNpcSuccess01: 0.55,
    shieldNpcSquareBonus: 0.12,
    shieldNpcDirectionalPenalty: 0.08,
    shieldNpcWardPenalty: 0.1,
    /**
     * Facing Cover collapsing-square window (timing only, easier than resist).
     */
    coverSquareQteWindowFactorBase: 1.08,
    coverSquareQteWindowFactorPerProwess: 0.16,
    coverSquareQteWindowFactorMin: 0.72,
    coverSquareQteWindowFactorMax: 1.35,
    coverSquareQteCompetenceBase: 0.78,
    coverSquareQteCompetencePerProwess: 0.2,
    coverSquareQteCompetenceMin: 0.35,
    coverSquareQteCompetenceMax: 1.2,
    coverSquareQteSpeedFactorBase: 0.55,
    coverSquareQteSpeedFactorPerProwess: 0.14,
    coverSquareQteSpeedFactorMin: 0.2,
    coverSquareQteSpeedFactorMax: 1.05,
    /** Twist-away uses first struggleBeats arrows; avoidance = hits / beats. */
    twistAwayBeats: 4,

    /** Struggle escape meter. */
    escapeStart01: 0.5,
    /**
     * Per struggle arrow: success +this, miss −this (fraction of escape meter).
     * While stripping: +escapeStripBonusSuccesses converts a miss→hit (or adds a
     * hit on a clean sweep) before applying the ±nudge.
     */
    escapeNudgePerBeat: 0.05,
    /**
     * Distract bonus while strip **or** aggressor shiftStance is pending:
     * convert this many misses into hits (or add hits if none).
     * 0/3→1/3 (−5%), 1/3→2/3 (+5%), 2/3→3/3 (+15%), 3/3→4/3 (+20%).
     */
    escapeStripBonusSuccesses: 1,
    /** @deprecated Prefer escapeNudgePerBeat — kept for old callers. */
    escapeSwing: 0.22,
    /** @deprecated Prefer escapeStripBonusSuccesses. */
    escapeStripBenefitMult: 2,
    struggleLockoutSeconds: 4,
    struggleZeroWillHit: 0.22,
    struggleFearOnZero: 12,
    struggleQteCostSeconds: 2.4,
    /** Struggle-free arrow QTE length (odd so a majority is clear). */
    struggleBeats: 3,
    struggleBeatGapMs: 320,
    prowessSpdWeight: 0.28,
    prowessReflexWeight: 0.28,
    prowessStrWeight: 0.14,
    prowessConWeight: 0.1,
    prowessFlexWeight: 0.2,
    prowessGapScale: 12,
    struggleGapMinMs: 240,
    struggleGapMaxMs: 420,

    /** Resist vs strip: HIT ×2 peel time; CRIT ×3. */
    stripResistTimeMult: 2,
    stripResistTimeMultCrit: 3,
    /** Outer+under concurrent strip: multiply outer-layer cost. */
    stripConcurrentTimeMult: 1.5,
    resistTouchWillLossOnFail: 0.06,
    resistTouchFearOnFail: 7,
    resistTouchIntensityCut: 0.55,
    /** Crit resist vs touch — deeper intensity cut. */
    resistTouchIntensityCutCrit: 0.75,
    /** Fraction of intensity removed on successful penetrate resist. */
    resistPenetrateIntensityCut: 0.45,
    resistPenetrateIntensityCutCrit: 0.65,
    resistPenetrateWillLossOnFail: 0.08,
    resistPenetrateFearOnFail: 9,
    /**
     * Crit resist vs prep / bring-over / finish — small will regain after
     * the abort / spill (hit-tier already cancels or redirects).
     */
    resistCritWillRegain: 0.05,
    /**
     * Player Resist collapsing-square QTE (prowess-scaled).
     * Higher victim−aggressor prowess → higher windowFactor / competence
     * (easier eclipse); aggressor advantage tightens the window.
     */
    resistQteWindowFactorBase: 1,
    resistQteWindowFactorPerProwess: 0.22,
    resistQteWindowFactorMin: 0.55,
    resistQteWindowFactorMax: 1.35,
    resistQteCompetenceBase: 0.7,
    resistQteCompetencePerProwess: 0.28,
    resistQteCompetenceMin: 0.22,
    resistQteCompetenceMax: 1.2,
    resistQteSpeedFactorBase: 0.5,
    resistQteSpeedFactorPerProwess: 0.18,
    resistQteSpeedFactorMin: 0.15,
    resistQteSpeedFactorMax: 1.05,
    accommodateTrustedArousal: 8,

    /**
     * Live body-presentation writers.
     * Rates are per combat-second; arousal is 0–1 after /100.
     */
    bodyPresentation: {
      hipRaise: {
        /** δ += seconds × arousalRate × a² */
        arousalRate: 0.014,
        /**
         * δ += seconds × fearWillYieldRate × fear × (1−will).
         * Both fear and depleted will required (product).
         */
        fearWillYieldRate: 0.055,
        /** δ += seconds × coaxRate × coax01 */
        coaxRate: 0.045,
        /** δ += seconds × cross × a × coax */
        arousalCoaxCross: 0.01,
        /** δ += seconds × actHaulRate × actHaul01 */
        actHaulRate: 0.055,
        /**
         * High will damps positive δ (victim braces flat).
         * effectiveδ *= 1 − will × willResistMult
         */
        willResistMult: 0.65,
        /** Soft decay toward flat when arousal low and coax/haul/fear×will weak. */
        decayPerSecond: 0.01,
        decayBelowArousal: 28,
        decayMaxCoax: 0.18,
        /** fear×(1−will) below this counts as weak for decay. */
        decayMaxFearWillYield: 0.12,
      },
      /**
       * handsKneesRear backArch — default hollow (shoulders high) / combative.
       * High = arched down (chest toward ground). Couples thighOpen on HK only.
       * Same driver family as hipRaise (incl. fear×(1−will)).
       */
      backArch: {
        arousalRate: 0.014,
        fearWillYieldRate: 0.055,
        coaxRate: 0.045,
        arousalCoaxCross: 0.01,
        actHaulRate: 0.055,
        willResistMult: 0.65,
        decayPerSecond: 0.01,
        decayBelowArousal: 28,
        decayMaxCoax: 0.18,
        decayMaxFearWillYield: 0.12,
      },
      /**
       * pinSupine thighOpen — default closed / combative.
       * Opens on fear OR worn will (either), arousal, coax, act haul.
       * IC is not gated by thighOpen; clamp boosts IC stim instead.
       */
      thighOpen: {
        arousalRate: 0.012,
        /** δ += seconds × fearRate × fear² */
        fearRate: 0.038,
        /** δ += seconds × willYieldRate × (1−will)² */
        willYieldRate: 0.042,
        coaxRate: 0.04,
        arousalCoaxCross: 0.008,
        actHaulRate: 0.05,
        /**
         * Combative brace: will × (1−fear) damps positive δ.
         * effectiveδ *= 1 − brace × combativeResistMult
         */
        combativeResistMult: 0.78,
        /** Soft decay toward shut when cold, low fear, will still up. */
        decayPerSecond: 0.012,
        decayBelowArousal: 28,
        decayMaxFear: 0.28,
        decayMaxWillYield: 0.35,
        decayMaxCoax: 0.18,
        /** brace01 must be at least this to clamp shut while cold. */
        decayMinBrace: 0.35,
      },
      /**
       * Intercrural clamp squeeze: shut thighs raise stim for both sides
       * (♂ friction, ♀ shaft pressed harder to vulva/labia).
       * mult = 1 + squeeze01 × boost (squeeze01 = 1 − thighOpen01).
       */
      intercruralClampSqueezeBoost: 0.38,
    },

    /**
     * Pre-penetration lube readiness (soft gate). Comfort = wet01×quality01.
     * Aligns with orificePlay dry thresholds; AI prefers prep when below.
     */
    lubeReadyComfortFloorVagina: 0.08,
    lubeReadyComfortFloorAnus: 0.12,
    dryPenetrateDiscomfortPhys: 14,
    dryPenetrateDiscomfortPsych: 10,
    dryPenetrateArousalMult: 0.55,
    /**
     * ♂ penetrator dry-friction (same readiness gate as dryPenetrateTax).
     * Most males find dry penis-insert uncomfortable and prefer to lubricate;
     * cruelDry profile + berserk raise tolerate chance.
     */
    penetratorDryTolerateBase: 0.1,
    /** Added to tolerate01 per point of cruelDry (0–1 profile). */
    penetratorDryToleratePerCruelDry: 0.55,
    /** Flat add while berserk. */
    penetratorDryTolerateBerserk: 0.35,
    penetratorDryDiscomfortPhys: 12,
    penetratorDryDiscomfortPsych: 6,
    penetratorDryArousalMult: 0.62,
    /** NPC prep weight mult when session flagged after uncomfortable dry. */
    npcAggressorPrepAfterDryFrictionMult: 5.5,
    /** NPC dry penis-insert weight when flagged uncomfortable (near refuse). */
    npcAggressorDryPenetrateAfterFrictionMult: 0.04,
    /** Prep deposit amounts / costs (combat-seconds). */
    prepSpitAmount01: 0.2,
    prepLickAmount01: 0.3,
    prepOilAmount01: 0.42,
    prepSmearMinSourceWet: 0.12,
    prepSmearTransferShare: 0.55,
    prepSmearMaxTransfer01: 0.28,
    prepSpitCostSeconds: 1.4,
    prepLickCostSeconds: 2.6,
    prepSmearCostSeconds: 2.2,
    prepOilCostSeconds: 2.0,
    /** NPC aggressor: multiply prep weight when target orifice is dry. */
    npcAggressorPrepWhenDryMult: 3.6,
    /** NPC aggressor: multiply dry penetrate weight (soft refuse). */
    npcAggressorDryPenetrateMult: 0.16,
    /** Rare cruel profiles may skip prep (roll under this). */
    npcAggressorCruelDrySkipChance: 0.08,
    /**
     * Wall-clock pause while NPC aggressor is idle before auto-telegraph.
     * Berserk shortens the window slightly.
     */
    npcAggressorIdleThinkBaseSeconds: 2.2,
    npcAggressorIdleThinkMinSeconds: 1.2,
    npcAggressorIdleThinkMaxSeconds: 3.5,
    npcAggressorIdleThinkBerserkCut: 0.35,

    /** ♂ aggressor finish acts — near-climax gate + strong site bias. */
    finishEdgeFloor: 38,
    finishArousalFloor: 32,
    finishErectionFloor: 0.45,
    finishActCostSeconds: 2.4,
    finishBaseWeight: 0.9,
    /** Multiplies finish candidates when near tip (vs continue penetrate). */
    finishNearTipWeightMult: 3.2,

    /**
     * Bring-over — force victim climax when they are near tip.
     * Resist success denies the climax (pending cleared).
     */
    bringOverEdgeFloor: 36,
    bringOverArousalFloor: 30,
    /** ♂ victim erection floor (♀ ignore). */
    bringOverErectionFloor: 0.4,
    bringOverActCostSeconds: 2.2,
    bringOverBaseWeight: 0.85,
    /** NPC weight mult when victim gate is open. */
    bringOverNearTipWeightMult: 2.8,

    /**
     * ♀ aggressor self-finish — near tip, no site menu.
     * Not resistable (aggressor's own climax).
     */
    selfFinishEdgeFloor: 36,
    selfFinishArousalFloor: 30,
    selfFinishActCostSeconds: 2.2,
    selfFinishBaseWeight: 0.95,
    selfFinishNearTipWeightMult: 3.0,

    /**
     * NPC aggressor escalation pacing (phase gates + soft fillers).
     * Multipliers apply after base/appetite weights.
     */
    npcEscalation: {
      /** Soft/hit filler mult while crotch still blocked (strip phase). */
      stripPhaseSoftMult: 0.12,
      stripPhaseHitMult: 0.1,
      stripPhasePrepMult: 0.15,
      stripPhasePenetrateMult: 0.08,
      /** Soft/hit while orifice dry (prep phase). */
      prepPhaseSoftMult: 0.18,
      prepPhaseHitMult: 0.12,
      prepPhasePenetrateMult: 0.22,
      /** Soft/hit when access+lube ready. */
      readyPhaseSoftMult: 1,
      readyPhaseHitMult: 0.85,
      /** Near finish gate: damp continue-play so finish wins more often. */
      finishPhaseSoftMult: 0.28,
      finishPhaseHitMult: 0.15,
      finishPhasePenetrateMult: 0.55,
      finishPhasePrepMult: 0.2,
      finishPhaseStripMult: 0.12,
      /** Optional (non-necessary) strip when already ready. */
      optionalStripWeight: 0.22,
      /** Continuity boost when repeating last penetrate mode. */
      preferModeContinuityMult: 1.28,
      /**
       * ♂ Free penis once victim orifice cloth is clear and penis still covered.
       * High enough to beat soft/hit fillers and outrank penetrate until freed.
       */
      freePenisWhenReadyWeight: 4.2,
    },
    /** Combat-seconds to shift trousers / crotch cloth aside. */
    freePenisCostSeconds: 1.4,

    /**
     * NPC approach-style weights (named multi-prong acts).
     * Competes with touch/penetrate once stance + cloth gates pass.
     */
    npcApproach: {
      /** Family base before primaryFamily × profile × tags × appetite. */
      familyBaseWeight: 0.95,
      /** Just-used style this session. */
      justUsedMult: 0.32,
      /** Used one beat ago. */
      recentMult: 0.62,
      /** Never used this session — slight explore. */
      unseenNoveltyMult: 1.12,
      /** Repeat last successful approach (continuity). */
      continuityMult: 1.22,
      /** Escalation: approach tracks penetrate-like damp while stripping/prepping. */
      stripPhaseMult: 0.1,
      prepPhaseMult: 0.28,
      readyPhaseMult: 1.15,
      finishPhaseMult: 0.5,
    },
  },


  /**
   * Unarmed punch / kick / knee — flexibility reach, closed-hem taxes.
   * reachMult = base + perFlex × flexibility (clamped).
   * Flex 11 ≈ 0.84 (shoulder), 15 ≈ 1.00 (own head), 17 ≈ 1.08 (above head).
   */
  unarmedMelee: {
    reachMultBase: 0.4,
    reachMultPerFlex: 0.04,
    reachMultMin: 0.55,
    reachMultMax: 1.2,
    /** Closed long/full hem (no slitHem): kick capped to this × attacker height. */
    hemMaxReachHeightFrac: 0.48,
    /** Force while wearing a closed robe/dress. */
    hemKickForceMult: 0.65,
    hemKneeForceMult: 0.75,
    /** Added to attacker miss chance (still clamped to miss min/max). */
    kickMissChanceAdd: 0.06,
    kneeMissChanceAdd: 0.02,
  },

  /**
   * Player defender QTE (Dodge / Parry) — reuses shrinking-square visuals.
   * Battleground: left = player; NPC→Player uses this instead of NPC %.
   */
  defenseRhythm: {
    /** Base collapse time (ms); further scaled by verb + stance. */
    durationMs: 1000,
    startScale: 2.6,
    endScale: 0.55,
    critBand: 0.028,
    hitBand: 0.12,
    /** Base spin for novice defenders; eased by defender rawCompetence × spinEase. */
    rotationDegrees: 240,
    /** Same asymptotic spin ease as attack rhythm (defender skill → less spin). */
    spinEase: 1.85,
    /**
     * Attacker rhythm competence (weapon + strike + SKL) pressures the defender.
     * High competence → tighter bands + faster collapse (harder dodge/parry).
     */
    attackerCompetenceBandFloor: 0.28,
    /** duration /= 1 + competence × this (competence ~0..1.25). */
    attackerCompetenceHaste: 0.42,
    /**
     * Dodge is easier than parry by default (wider bands, slightly slower).
     * Final dodge band *= dodgeBandEase; duration *= dodgeDurationEase.
     */
    dodgeBandEase: 1.25,
    dodgeDurationEase: 1.12,
    /**
     * How strongly parryWindowFactor tightens parry bands / speeds collapse.
     * (Same idea as rhythm.windowBandInfluence.)
     */
    parryWindowInfluence: 0.9,
    /**
     * Dodge: mobility/blood factor (0–1) scales bands.
     * band *= dodgeMobilityFloor + (1 - floor) * mobilityEffective
     */
    dodgeMobilityFloor: 0.35,
    /**
     * AvoidanceDelta > 0 eases dodge (slower collapse / wider band).
     * duration *= 1 + max(0, avoidanceDelta) * avoidanceEase
     * band *= 1 + max(0, avoidanceDelta) * avoidanceBand
     */
    avoidanceEase: 0.45,
    avoidanceBand: 0.35,
    /** Negative avoidance (opposite line) haste / tighten. */
    avoidanceHaste: 0.35,
    avoidanceTighten: 0.25,
  },

  /**
   * Shield block absorb + arm overload (see resolveShieldBlock.ts).
   * Successful block always covers the aimed part (0 wound there).
   * Overload dumps into shield-side lowerArm as bruise / trauma flags.
   *
   * Baseline: pristine steel heater capacity ≈ equal-STR 1h sword attackValue
   * (flat block). Heavy axe / lance should overload a flat heater block.
   * Redirecting block (superior QTE) counts overload at redirectOverloadMult.
   */
  shieldBlock: {
    /** Global multiply on calcBlockStats.value (headroom above equal sword). */
    blockValueScale: 1.05,
    /** Offhand shield → this arm (v1: left; no handedness yet). */
    shieldArmPart: 'lowerArmLeft' as const,
    /**
     * excessRatio = max(0, atk/capacity − 1), then × redirectOverloadMult for redirect.
     * Bands: (0, bruiseMax] bruise only; … sprain; … fracture; above → broken.
     */
    bruiseMax: 0.3,
    sprainMax: 0.65,
    fractureMax: 1.15,
    /** Redirecting block: only this fraction of excess counts toward overload. */
    redirectOverloadMult: 0.5,
    /**
     * Absolute attackValue floors for trauma flags (weak vs weak cannot fracture).
     * Bruise can still apply from comparative overload below these floors.
     */
    sprainMinAtk: 18,
    fractureMinAtk: 30,
    brokenMinAtk: 42,
    /** Arm bruise deposit: min(1, max(current, excessEff × this)). */
    bruiseFromOverloadScale: 0.85,
    bruiseFromOverloadFloor: 0.12,
  },

  /**
   * Player shield-block QTE — fires after dodge/parry fail or cancel when shielded.
   * `calcBlockStats.chance` (after attempt/legs modifiers) scales bands & duration;
   * strike-vs-cover `windowFactor` eases/tightens; shield size only via chance.
   * Master difficulty: raise `playerEase` to widen the window; lower to tighten.
   * Crit band → redirecting block; hit band → flat block (see shieldBlock).
   */
  blockRhythm: {
    /**
     * Master ease on player block QTE (>1 easier, <1 harder).
     * Starts generous: injury / stamina / prior-attempt taxes tighten later.
     */
    playerEase: 1.4,
    durationMs: 1100,
    startScale: 2.6,
    endScale: 0.55,
    critBand: 0.035,
    hitBand: 0.16,
    /** Base spin for novice blockers; eased by defender rawCompetence × spinEase. */
    rotationDegrees: 220,
    spinEase: 1.85,
    /**
     * Maps adjusted block chance → band width.
     * chance 0 → chanceBandFloor × base; chance ~0.95 → full base × playerEase.
     */
    chanceBandFloor: 0.22,
    /** Same idea for collapse duration. */
    chanceDurationFloor: 0.48,
    /** Chance reference that maps to “full” window (matches block clamp). */
    chanceFullAt: 0.95,
    /** Mistimed dodge press before the block QTE. */
    afterDodgeAttemptMult: 0.55,
    /** Mistimed parry press before the block QTE (buckler exempt). */
    afterParryAttemptMult: 0.65,
    /** Attacker aimed legLeft / legRight. */
    legsAimMult: 0.5,
    /** Attacker competence pressures the block window (same shape as defense). */
    attackerCompetenceBandFloor: 0.28,
    attackerCompetenceHaste: 0.42,
    /**
     * Strike vs cover `windowFactor` → block QTE ease.
     * Guarded line (wf &lt; 1): wider/slower block. Opposite (wf &gt; 1): tighter/faster.
     * band/duration *= 1 + (1 − wf) × this.
     */
    stanceWindowInfluence: 0.85,
    /** Floor so opposite-line blocks never collapse to nothing. */
    stanceBandMultFloor: 0.55,
    stanceDurationMultFloor: 0.65,
  },

  /**
   * Attacker weapon-type feel.
   * - dodgeChanceAdd / parryChanceAdd: flat additives on final 0–1 defense chances
   *   (then clamp 0–0.95). Also ease/tighten player dodge/parry QTE bands.
   * - armorWearMult / softArmorWearMult: gear chip only — wound damage unchanged.
   */
  weaponTypeFeel: {
    /**
     * QTE: band *= max(floor, 1 + chanceAdd × this).
     * +0.08 dodge → ~×1.16 bands at 2.0.
     */
    qteBandPerChancePoint: 2,
    qteDurationPerChancePoint: 1.4,
    qteBandMultFloor: 0.55,
    qteDurationMultFloor: 0.65,
    byWeaponType: {
      // Daggers — quick / short: easier to slip.
      dagger: { dodgeChanceAdd: 0.08 },
      throwingKnife: { dodgeChanceAdd: 0.08 },
      // Swords — harder to dodge, cleaner to catch on the blade.
      '1hSword': { dodgeChanceAdd: -0.06, parryChanceAdd: 0.08 },
      '2hSword': { dodgeChanceAdd: -0.06, parryChanceAdd: 0.08 },
      // Axes — chew armor / kit harder.
      '1hAxe': { armorWearMult: 1.4, softArmorWearMult: 1.35 },
      '2hAxe': { armorWearMult: 1.45, softArmorWearMult: 1.4 },
      throwingAxe: { armorWearMult: 1.35, softArmorWearMult: 1.3 },
      // Blunt — impact wounds, light on shredding cloth / pacing plate.
      '1hMace': { armorWearMult: 0.45, softArmorWearMult: 0.18 },
      '2hMace': { armorWearMult: 0.5, softArmorWearMult: 0.2 },
      flail: { armorWearMult: 0.48, softArmorWearMult: 0.2 },
      staff: { armorWearMult: 0.35, softArmorWearMult: 0.12 },
      shield: { armorWearMult: 0.4, softArmorWearMult: 0.15 },
      // Lances — long telegraph, awkward to catch cleanly.
      lance: { dodgeChanceAdd: 0.1, parryChanceAdd: -0.12 },
      ilianLance: { dodgeChanceAdd: 0.1, parryChanceAdd: -0.12 },
      javelin: { dodgeChanceAdd: 0.08, parryChanceAdd: -0.1 },
      unequipped: {},
    } as Record<
      string,
      {
        dodgeChanceAdd?: number;
        parryChanceAdd?: number;
        armorWearMult?: number;
        softArmorWearMult?: number;
      }
    >,
  },

  /**
   * Stance matchup (cover vs strike). Window factor now also sizes the
   * attacker rhythm bands when rhythm mode is on. Body-part remap is live.
   */
  stance: {
    /** Max window shrink when same-line net guard is 1. */
    sameWindowPenalty: 0.45,
    adjacentWindowPenalty: 0.18,
    oppositeWindowBonus: 0.28,
    /** Preview-only avoidance deltas (not rolled while 100% hit). */
    sameAvoidanceAdd: 0.2,
    adjacentAvoidanceAdd: 0.07,
    oppositeAvoidanceAdd: -0.12,
    /** Adjacent uses a fraction of (guard − break). */
    adjacentNetScale: 0.4,
    onLineAffinity: 1,
    adjacentLineAffinity: 0.65,
    oppositeLineAffinity: 0.4,
    rangedSamePenaltyScale: 0.45,
    rangedOppositeBonusScale: 1.15,
    /**
     * Defender parry QTE band width by attacker's strike line.
     * Low swings are slightly harder to catch cleanly (legs/groin angle).
     */
    parryWindowByStrikeLine: {
      high: 1,
      mid: 0.92,
      low: 0.72,
    },
    /**
     * Same/adjacent netGuard multiplier by strike line.
     * Low attacks punch through cover a bit more for parry purposes.
     */
    parryGuardByStrikeLine: {
      high: 1,
      mid: 0.95,
      low: 0.78,
    },
    /**
     * Inherent cover bias on defense performance (chance + player QTE ease).
     * coverHigh favors parry; coverLow favors dodge; coverMid is neutral (1).
     */
    coverHighParryMult: 1.1,
    coverLowDodgeMult: 1.1,
  },

  /**
   * Ranged / bow lab — bands 1–5, meters under the hood.
   * Melee attacks only legal at band 1.
   */
  ranged: {
    bandMeters: {
      1: 8,
      2: 20,
      3: 35,
      4: 55,
      5: 80,
    } as Record<number, number>,
    /** Minimum drawFrac even for weak shooters. */
    drawFracMin: 0.35,
    /** Accuracy clamps. */
    accuracyMin: 0.08,
    accuracyMax: 0.95,
    /** Skill→accuracy: log pivot for weapon rank. */
    accuracySkillPivot: 120,
    /** Soft AGI contribution to accuracy (0–1 weight). */
    accuracyAgiWeight: 0.15,
    /** Distance penalty: at edge of personal max band, × this. */
    accuracyAtMaxRange: 0.55,
    /** Under-draw accuracy soft mult floor. */
    accuracyDrawFloor: 0.7,
    /** Damage falloff: (1 - k × meters/maxMeters)^p */
    falloffK: 0.55,
    falloffP: 1.35,
    /** Heavy arrows fall off slightly more with distance. */
    heavyMassFalloffExtra: 0.12,
    /** Draw energy scale into attack-value units. Matched to physicalConstant ×2 retune. */
    drawEnergyScale: 1.1,
    /** Mass coupling: impact × (massCouplingBias + mass). */
    massCouplingBias: 0.65,
    /** Draw stamina: cost ∝ drawWeight × drawFrac / CON soft. */
    drawStaminaScale: 0.012,
    drawStaminaMin: 0.15,
    /**
     * Extra accuracy tax for non-chest aims.
     * raw = lerp(close, far, bandT) × difficulty; then skill shrinks it.
     */
    aimPrecision: {
      closeMaxPenalty: 0.08,
      farMaxPenalty: 0.55,
      /** How much of the raw tax skill can erase (0–1). */
      skillRelief: 0.85,
      precisionFloor: 0.25,
      difficulty: {
        head: 1,
        stomach: 0.35,
        groin: 0.45,
        armLeft: 0.7,
        armRight: 0.7,
        legLeft: 0.65,
        legRight: 0.65,
      } as Record<string, number>,
    },
    /**
     * Player bow-release QTE (same collapsing square as melee).
     * Multiplies hit/crit band width. Band 1 → ×1. At band 5 an unskilled
     * release falls toward `bandScaleAtMaxRange`; bow rank erases up to
     * `skillRelief` of that squeeze (same log curve as accuracy, pivot
     * `accuracySkillPivot`).
     */
    qte: {
      /** Hit/crit band multiplier at band 5 with no skill relief. */
      bandScaleAtMaxRange: 0.14,
      /** Fraction of the distance squeeze erased at full weapon-skill factor. */
      skillRelief: 0.45,
      /**
       * Shapes band 1→5. Below 1 pulls mid bands (a shortbow's farthest shot)
       * toward the long-range squeeze instead of leaving them near full width.
       */
      distanceExponent: 0.55,
      /** Floors after the distance scale so a far shot stays barely playable. */
      hitBandMin: 0.026,
      critBandMin: 0.011,
    },
    /**
     * Chest center-mass splash: fringe share of hit-ratio mass that can
     * clip extremities (grows with band, shrinks with skill).
     */
    chestSplash: {
      fringeClose: 0.06,
      fringeFar: 0.16,
      groupingRelief: 0.5,
    },
  },

  /**
   * Aim spill: skill discrepancy shifts weight between aim-core parts and
   * spill (arms/shoulders spoiling a chest line, etc.).
   * Attacker: weapon skill + base SKL. Defender: active cover stance rank.
   */
  aimSpill: {
    /** Soft-cap for log weapon-skill factor. */
    weaponSkillSoftCap: 280,
    /** SKL 1–30 contribution weight vs weapon factor (0–1 of combined atk score). */
    sklWeight: 0.35,
    /** Soft-cap for defender cover stance rank. */
    coverSkillSoftCap: 280,
    /**
     * How hard skill delta shifts spill vs base table.
     * spillShare' = baseSpillShare × (1 − delta × this), then × mult clamps.
     * delta = atkScore − defScore in roughly −1…+1.
     */
    spillShiftPerDelta: 0.65,
    /** Relative to base spill share (skilled attacker / spoiling defender). */
    spillShareMinMult: 0.5,
    spillShareMaxMult: 1.35,
    /** Absolute safety clamps on final spill fraction. */
    spillShareAbsMin: 0.05,
    spillShareAbsMax: 0.9,
  },

  /**
   * Heart / lung pierce from thrust that clears hard chest armor.
   * Dagger→heart: opposite stance only; SKL 1–30 linear hard cap;
   * weapon proficiency soft-caps with diminishing returns.
   */
  organPierce: {
    /** SKL scale for hard cap (stat is 1–30). */
    skillMin: 1,
    skillMax: 30,
    /** Max dagger-heart chance at SKL 30 with full proficiency. */
    daggerHeartMaxAtSkill30: 0.48,
    /** Dagger rank soft-cap for proficiency curve (diminishing returns). */
    daggerProfSoftCap: 280,
    /** General thrust lung chance scale × damagePercent × pierceFeel. */
    lungChancePerDamage: 0.22,
    /** Rare general heart chance (non-dagger-special) × damage × pierceFeel. */
    generalHeartChancePerDamage: 0.04,
    /** Integrity removed on a successful organ pierce. */
    organDamageOnPierce: 0.55,
    /** Bleed spikes when heart is pierced (external + internal). */
    heartExternalBleedSpike: 0.85,
    heartInternalBleedSpike: 0.95,
    /** Bleed spikes when a lung is pierced. */
    lungExternalBleedSpike: 0.15,
    lungInternalBleedSpike: 0.55,
    /** Strong stamina drain mult contribution from lung injury (per lung). */
    lungStaminaDrainPerInjury: 1.35,
    /** Floor for lung stamina mult when both lungs ruined. */
    lungStaminaDrainMax: 4,
    /** Weapon pierce feel (thrust weapons). Missing → 0.5. */
    pierceFeel: {
      dagger: 1.15,
      '1hSword': 0.75,
      '2hSword': 0.55,
      lance: 0.9,
      ilianLance: 0.95,
      javelin: 0.7,
      throwingKnife: 0.85,
      shortbow: 0.8,
      recurveBow: 0.85,
      longbow: 0.9,
      unequipped: 0.15,
    } as Record<string, number>,
  },

  /**
   * Flat skill rank gains on a *connected* hit (rhythm miss skips these).
   * Not formulaic / no diminishing returns yet — pure additives so you can
   * retune burn rate during playtest without hunting magic numbers in code.
   */
  training: {
    /** Equipped weapon type rank += this (attacker), × SKL aptitude. */
    weaponSkillBumpOnHit: 0.05,
    /** Attacker's used strike stance rank += this, × SKL aptitude. */
    strikeSkillBumpOnHit: 0.05,
    /** Defender's used cover stance rank += this, × defender SKL aptitude. */
    coverSkillBumpOnHit: 0.05,
    /**
     * Base SKL aptitude for training bumps (reuse rhythm statFactor curve).
     * Pivot SKL → ~1.0×; clamps keep dumps learning and geniuses bounded.
     */
    skillAptitudePivot: 12,
    skillAptitudeMin: 0.65,
    skillAptitudeMax: 1.45,
  },

  /**
   * Stamina costs (points on staminaCurrent / staminaCap scale).
   * Attacker: swinging. Defender (now): absorbing a landed hit.
   * Dodge/parry helpers are stubs for the future QTE layer.
   */
  stamina: {
    /** Base cost to throw a basic attack. */
    attackBasic: 0.22,
    /** Extra burden from carried gear vs body weight. */
    attackGearBurden: 1,
    /** How hard oversized weapons tax stamina (weaponWeight / strength). */
    attackOversizeScale: 0.35,
    /** Two-handing / optional two-hand effort bump. */
    attackTwoHandMult: 1.12,
    /** Floor so a jab still costs something. */
    attackMin: 0.08,

    /** Base shock of being hit. */
    takeHitBasic: 0.35,
    /** Scales with attacker attackValue (normalized softly). */
    takeHitForceScale: 0.045,
    /**
     * Part shock from shockWeight / woundHp.incapacityBudget (neck/head → 1).
     * partShock = clamp(takeHitShockFloor + norm × this, floor, ceil).
     */
    takeHitShockScale: 0.7,
    takeHitShockFloor: 0.55,
    takeHitShockMin: 0.5,
    takeHitShockMax: 1.65,
    /** @deprecated use takeHitShockScale — was vitalityWeight/14 path. */
    takeHitVitalityScale: 0.55,
    /** Soft armor / bare flesh: more kinetic shock than plate. */
    takeHitSoftShockMult: 1.35,
    takeHitHardShockMult: 0.85,
    takeHitMin: 0.12,

    /** Future QTE — precise dodge (“moved just enough”). */
    dodgePrecise: 0.12,
    /** Future QTE — sloppy but successful dodge (big scramble). */
    dodgeSloppy: 0.38,
    /** Future QTE — clean parry. */
    parryClean: 0.14,
    /** Future QTE — edge parry (barely caught). */
    parryEdge: 0.28,
    /** Parry vs much stronger attacker: × sqrt(atkCon/defCon) capped. */
    parryConDiffScale: 1,
    /**
     * Successful shield block — force-scaled (see calcBlockStamina).
     * Legacy flat `blockBasic` kept as a small base under the √atk term.
     */
    blockBasic: 0.08,
    /** × √attackValue on block stam. */
    blockForceScale: 0.045,
    /** Extra stam × effective excessRatio when overloaded. */
    blockOverloadStamBonus: 0.55,
    /** × sqrt(atkCon/defCon) on block stam. */
    blockConDiffScale: 1,
    blockMin: 0.1,
  },

  /** Shield durability loss on successful block (port CalcShieldDurabilityLoss). */
  shieldWearScale: 0.05, // old /20 → 0.05

  /**
   * ≤10s physical encounter cadence (Battleground lab first slice).
   * Logical land times at k·P (first land at P, not t=0). QTE wall-clock
   * is separate — open at land − duration so the square collapses into land.
   * Base periods are ~30% faster than the original FE-feel table (×0.7).
   */
  encounter: {
    remainingSecondsMin: 1,
    remainingSecondsMax: 10,
    remainingSecondsDefault: 10,
    /** Delay victim’s next land(s) after an unresolved wounding connect. */
    pushBackSeconds: 1,
    /**
     * Defender first land = P + max(minSeconds, periodFraction × P), then
     * every P — clock from encounter start (not after attacker’s first land).
     */
    defenderFirstDelay: {
      minSeconds: 1,
      periodFraction: 0.3,
    },
    /**
     * Per-swing timing jitter: each gap is P × (1 + u), u ∈ [−j, +j].
     * Default 0.2 → up to ±20% longer/shorter than nominal P (independent per attack).
     * 0 = metronomic. Preview omits RNG; live Run passes rng into buildEncounterSchedule.
     */
    periodJitter: 0.2,
    /** Pivot for SPD/Reflex → period mult (≈ rhythm competence pivot). */
    statPivot: 12,
    attacker: {
      speedWeight: 0.75,
      reflexWeight: 0.25,
    },
    defender: {
      speedWeight: 0.25,
      reflexWeight: 0.75,
    },
    /** Clamp on 1 / weighted(stat/pivot). */
    statMultMin: 0.55,
    statMultMax: 1.85,
    condition: {
      armExp: 0.85,
      staminaExp: 0.7,
      bloodExp: 0.55,
      /** conditionScore 0 → this; healthy 1 → 1.0 */
      maxSlowdown: 2.15,
      scoreFloor: 0.22,
    },
    /** weightMult = 1 + (sizeFactor − 1) × scale (+ twoHandBonus if 2H). */
    weightScale: 0.22,
    twoHandBonus: 0.08,
    periodMin: 0.8,
    periodMax: 6.0,
    /** Soft floors so light blades keep multi-cut feel when wrecked. */
    periodFloorByWeaponType: {
      dagger: 0.95,
      throwingKnife: 0.98,
      '1hSword': 1.3,
      unequipped: 0.8,
      punch: 0.8,
    } as Record<string, number>,
    /**
     * Healthy baseline seconds between land attempts (before SPD/condition).
     * ~30% faster than the prior table (×0.7). Daggers multi in 10s; spears/axes fewer.
     */
    basePeriodByWeaponType: {
      dagger: 1.4,
      throwingKnife: 1.47,
      '1hSword': 1.96,
      '2hSword': 2.59,
      '1hAxe': 2.31,
      '2hAxe': 3.08,
      throwingAxe: 2.17,
      '1hMace': 2.17,
      '2hMace': 2.8,
      flail: 2.45,
      staff: 2.38,
      lance: 2.8,
      ilianLance: 2.73,
      javelin: 2.45,
      shortbow: 3.5,
      recurveBow: 3.64,
      longbow: 4.06,
      unequipped: 1.09,
      punch: 1.09,
      shield: 2.52,
      anima: 4.2,
      light: 4.2,
      dark: 4.2,
      staffMagic: 4.2,
    } as Record<string, number>,
    basePeriodDefault: 2.1,
    /**
     * Collapsing-square duration from attack period P (seconds).
     * Stance / competence / SPD still scale proportionally around this base;
     * relativeMult* clamps warrior-vs-warrior disparity on similar weapons.
     */
    qteFromPeriod: {
      /** Neutral collapse spans this fraction of P (ms = P×1000×fraction). */
      periodFraction: 0.48,
      minMs: 420,
      maxMs: 2400,
      /** After proportional scalers, clamp vs period base. */
      relativeMultMin: 0.72,
      relativeMultMax: 1.28,
      /** Absolute floor after all scaling (legacy rhythm floor was 350). */
      absoluteFloorMs: 350,
    },
  },

  /**
   * Fighting styles — counter-aim matrix + per-aim miss boons/banes.
   * See fightingStyles.ts / pickCounterAim.ts.
   */
  fightingStyle: {
    /** Scales exposureReact weights when blending opposite-line counters. */
    exposureReactScale: 1,
    /** Minimum weight so every aim remains possible. */
    aimWeightFloor: 0.08,
    /** Clamp additive miss mods from style boons/banes. */
    aimMissModMin: -0.08,
    aimMissModMax: 0.1,
    /**
     * Wisdom only eases discipline when style discipline ≥ this
     * (hopeless / brigand stay haphazard).
     */
    wisdomDisciplineFloor: 0.35,
    wisdomPivot: 12,
  },
} as const;

/**
 * NPC aggressor combat-lewd act picker — profile-lite + lube readiness + appetites.
 * Prefers prep when vagina/anus is dry; strip only when orifice/breasts blocked.
 * Soft/oral/impact menu is expanded so asDominant appetites can steer the scene.
 */
import {
  COMBAT_LEWD_FINISH_SITES,
  COMBAT_LEWD_PENETRATE_MODES,
  COMBAT_LEWD_TOUCH_ACTIONS,
  STRIP_EXTENT_INFO,
  stripCostSeconds,
  touchActionAllowedForIntent,
  type CombatLewdPendingIntent,
  type CombatLewdPenetrateModeId,
  type CombatLewdTouchTool,
} from '../../data/combat/combatLewdActions';
import { formatEquipmentSlotLabel } from '../../types/items';
import type { Sex, SexualAppetiteId } from '../../types/characters';
import {
  canCommitPenetrateMode,
  concurrentStripCostSeconds,
  concurrentUnderLayerForOuterMotion,
  isAggressorPenisFreed,
  listAllowedStripExtents,
  penetrateNeedsAggressorPenis,
  preferredAllowedStripExtent,
  victimClothReadyForMalePenetrate,
} from './combatLewdClothingLayers';
import { COMBAT_TUNING } from './combatTuning';
import {
  findAnointingOilItemId,
  isOrificeLubeReady,
  listCombatLewdPrepOptions,
  necessaryStripTargets,
  penetrateTargetOrifice,
  type CombatLewdPrepOrifice,
} from './combatLewdLube';
import type { CombatLewdSession } from './combatLewdSession';
import type { FighterState } from './resolveBasicAttack';
import {
  aggressorIntentToAppetiteId,
  appetiteApplicable,
  appetiteScore,
  mapDesireToWeight,
  preferPenetrateModeFromAppetites,
} from '../lewd/sexualAppetites';
import { readEmotion } from '../social/emotionState';
import { playerCastMayStrikePlayerCast } from './combatLewdBerserk';
import {
  aggressorCanOfferBringOver,
  buildBringOverIntent,
} from './combatLewdBringOver';
import {
  aggressorCanOfferFinish,
  buildFinishIntent,
  finishSiteAllowed,
  finishSiteToAppetiteId,
} from './combatLewdFinish';
import {
  aggressorCanOfferSelfFinish,
  buildSelfFinishIntent,
} from './combatLewdSelfFinish';
import {
  aggressorStanceInfo,
  penetrateModesAllowedByStance,
  pickNpcFemaleStanceShift,
  shiftStanceCostSeconds,
  stanceAllows,
} from '../../data/combat/combatLewdAggressorStances';
import { buildNpcApproachWeightedIntents } from './combatLewdApproachNpcWeights';
import {
  intercruralTouchBlockedByPresentation,
  penetrateModeBlockedByPresentation,
} from './combatLewdBodyPresentation';

export interface NpcAggressorPickCandidateExplain {
  label: string;
  family: CombatLewdPendingIntent['family'];
  weight: number;
  share01: number;
  appetiteId: SexualAppetiteId | null;
  appetiteScore: number | null;
  appetiteMult: number | null;
}

/** Strip → prep → ready → finish (near tip). Soft fillers stay rare, not banned. */
export type NpcAggressorEscalationPhase =
  | 'strip'
  | 'prep'
  | 'ready'
  | 'finish';

export interface NpcAggressorPickExplain {
  intent: CombatLewdPendingIntent;
  preferMode: CombatLewdPenetrateModeId;
  escalationPhase: NpcAggressorEscalationPhase;
  finishGateOpen: boolean;
  aggressorEdge: number;
  aggressorArousal: number;
  chosen: NpcAggressorPickCandidateExplain;
  /** Top candidates by weight (desc), including the chosen row. */
  top: NpcAggressorPickCandidateExplain[];
  candidateCount: number;
}

export function resolveNpcAggressorEscalationPhase(input: {
  orificeBlocked: boolean;
  focusOrificeDry: boolean;
  finishGateOpen: boolean;
}): NpcAggressorEscalationPhase {
  if (input.finishGateOpen) return 'finish';
  if (input.orificeBlocked) return 'strip';
  if (input.focusOrificeDry) return 'prep';
  return 'ready';
}

function intentDebugKey(intent: CombatLewdPendingIntent): string {
  switch (intent.family) {
    case 'prep':
      return `prep:${intent.prepKind}/${intent.orifice}`;
    case 'penetrate':
      return `penetrate:${intent.mode}`;
    case 'strip':
      return `strip:${intent.slot}:${intent.extent}`;
    case 'touch':
      return `touch:${intent.actionId}`;
    case 'approach':
      return `approach:${intent.styleId}`;
    case 'hit':
      return `hit:${intent.hitKind}:${intent.target}`;
    case 'finish':
      return `finish:${intent.site}`;
    case 'bringOver':
      return 'bringOver';
    case 'selfFinish':
      return 'selfFinish';
    case 'shift':
      return `shift:${intent.toIntent}`;
    case 'shiftStance':
      return `shiftStance:${intent.toStance}`;
    case 'freePenis':
      return 'freePenis';
    default: {
      const _exhaustive: never = intent;
      return `unknown:${(_exhaustive as CombatLewdPendingIntent).family}`;
    }
  }
}

/** Soft + oral-adjacent touch ids offered to NPC aggressors (first pass). */
const NPC_AGGRESSOR_TOUCH_IDS: readonly string[] = [
  'kissLips',
  'kissNeck',
  'caressBreast',
  'lickNipple',
  'rubMons',
  'squeezeButtock',
  'gripThroatSoft',
] as const;

/** Penis frotting — posture-gated via touchActionAllowedForIntent. */
const NPC_AGGRESSOR_PENIS_TOUCH_IDS: readonly string[] = [
  'intercrural',
  'mammaryIntercourse',
] as const;

/** Impact fillers — slap/scratch-focused; punch/kick stay rare via low base weight. */
const NPC_AGGRESSOR_HITS: readonly {
  hitKind: 'slap' | 'backhand' | 'scratch';
  target: 'face' | 'buttock' | 'chest';
  targetLabel: string;
  label: string;
  costSeconds: number;
  dealsWound: boolean;
}[] = [
  {
    hitKind: 'slap',
    target: 'face',
    targetLabel: 'Face',
    label: 'Slap → Face',
    costSeconds: 1.2,
    dealsWound: false,
  },
  {
    hitKind: 'slap',
    target: 'buttock',
    targetLabel: 'Buttock',
    label: 'Slap → Buttock',
    costSeconds: 1.3,
    dealsWound: false,
  },
  {
    hitKind: 'backhand',
    target: 'face',
    targetLabel: 'Face',
    label: 'Backhand → Face',
    costSeconds: 1.25,
    dealsWound: false,
  },
  {
    hitKind: 'scratch',
    target: 'face',
    targetLabel: 'Face',
    label: 'Scratch → Face',
    costSeconds: 1.5,
    dealsWound: true,
  },
  {
    hitKind: 'scratch',
    target: 'chest',
    targetLabel: 'Chest',
    label: 'Scratch → Chest',
    costSeconds: 1.5,
    dealsWound: true,
  },
];

export interface AggressorActProfile {
  /** 0–1 affinities. */
  hit: number;
  stripOptional: number;
  touch: number;
  prep: number;
  vaginal: number;
  anal: number;
  oral: number;
  digital: number;
  /** Willingness to skip lube (cruel). */
  cruelDry: number;
}

export const DEFAULT_AGGRESSOR_ACT_PROFILE: AggressorActProfile = {
  hit: 0.35,
  stripOptional: 0.25,
  touch: 0.55,
  prep: 0.7,
  vaginal: 0.85,
  anal: 0.55,
  oral: 0.45,
  digital: 0.5,
  cruelDry: 0.12,
};

/** Wall-clock seconds before an idle NPC aggressor telegraphs the next act. */
export function npcAggressorIdleThinkSeconds(input: {
  aggressorBerserk?: boolean;
}): number {
  const t = COMBAT_TUNING.combatLewd;
  let raw = t.npcAggressorIdleThinkBaseSeconds;
  if (input.aggressorBerserk) {
    raw *= 1 - t.npcAggressorIdleThinkBerserkCut;
  }
  return Math.max(
    t.npcAggressorIdleThinkMinSeconds,
    Math.min(t.npcAggressorIdleThinkMaxSeconds, raw)
  );
}

type Weighted = { intent: CombatLewdPendingIntent; w: number };

function penetrateWeight(
  mode: CombatLewdPenetrateModeId,
  profile: AggressorActProfile
): number {
  switch (mode) {
    case 'vaginal':
    case 'sheathe':
      return profile.vaginal;
    case 'anal':
      return profile.anal;
    case 'oralGive':
    case 'oralTake':
      return profile.oral;
    case 'digitalVaginal':
    case 'digitalAnal':
      return profile.digital;
    default:
      return 0.4;
  }
}

type WeightedExplained = Weighted & {
  appetiteId: SexualAppetiteId | null;
  desire: number | null;
  appetiteMult: number | null;
};

/**
 * Weighted NPC aggressor pick + Lab explain (appetite / share / finish gate).
 */
export function pickNpcAggressorCombatLewdActDetailed(input: {
  session: CombatLewdSession;
  aggressor: FighterState;
  victim: FighterState;
  profile?: Partial<AggressorActProfile>;
  /** Preferred penetrate mode when escalating (lab / profile peak). */
  preferMode?: CombatLewdPenetrateModeId;
  /**
   * When false, player-cast aggressors never Hit player-cast victims
   * (berserk is the only narrative license for that violence).
   */
  aggressorBerserk?: boolean;
  rng?: () => number;
}): NpcAggressorPickExplain {
  const t = COMBAT_TUNING.combatLewd;
  const rng = input.rng ?? Math.random;
  const profile: AggressorActProfile = {
    ...DEFAULT_AGGRESSOR_ACT_PROFILE,
    ...input.profile,
  };
  const allowCastHit = playerCastMayStrikePlayerCast({
    aggressor: input.aggressor.unit,
    victim: input.victim.unit,
    aggressorBerserk: !!input.aggressorBerserk,
  });
  const aggressorSex: Sex = input.aggressor.unit.sex === 'F' ? 'F' : 'M';
  const victimSex: Sex = input.victim.unit.sex === 'F' ? 'F' : 'M';
  const appetitePrefer = preferPenetrateModeFromAppetites(
    input.aggressor.unit,
    victimSex
  );
  const continuityMode = input.session.npcPreferPenetrateMode;
  const preferMode =
    input.preferMode ??
    (continuityMode && canCommitPenetrateMode(input.victim, continuityMode)
      ? continuityMode
      : appetitePrefer);
  const focusOrifice: CombatLewdPrepOrifice | null =
    penetrateTargetOrifice(preferMode);
  const finishGateOpen = aggressorCanOfferFinish({
    aggressorSex,
    arousal: input.session.aggressorArousal,
  });
  const selfFinishGateOpen = aggressorCanOfferSelfFinish({
    aggressorSex,
    arousal: input.session.aggressorArousal,
  });

  const weighted: Weighted[] = [];

  // Necessary strip for orifice / breast access (outer-first; concurrent when useful).
  // While crotch is still covered, do not spend acts clearing breast layers —
  // that caused re-hikes of an already-raised slip before pants came down.
  const needStripAll = necessaryStripTargets(input.victim);
  const orificeStillBlocked = needStripAll.some((r) => r.reason === 'orifice');
  const needStrip = orificeStillBlocked
    ? needStripAll.filter((r) => r.reason === 'orifice')
    : needStripAll;
  // Clear stale dry-friction flag once the orifice is ready again.
  let prefersLubricateOrifice = input.session.aggressorPrefersLubricateOrifice;
  if (
    prefersLubricateOrifice &&
    isOrificeLubeReady(input.victim.unit, prefersLubricateOrifice)
  ) {
    prefersLubricateOrifice = null;
  }
  const focusOrificeDry = !!(
    focusOrifice && !isOrificeLubeReady(input.victim.unit, focusOrifice)
  );
  const dryFrictionRevert = !!(
    prefersLubricateOrifice &&
    !isOrificeLubeReady(input.victim.unit, prefersLubricateOrifice)
  );
  const escalationPhase = resolveNpcAggressorEscalationPhase({
    orificeBlocked: orificeStillBlocked,
    focusOrificeDry: focusOrificeDry || dryFrictionRevert,
    finishGateOpen: finishGateOpen || selfFinishGateOpen,
  });
  const esc = t.npcEscalation;
  const seenStrip = new Set<string>();
  for (const row of needStrip) {
    if (seenStrip.has(row.itemId)) continue;
    const item = input.victim.itemsById[row.itemId];
    if (!item) continue;
    const stripOpts = {
      bodyPresentation: input.session.bodyPresentation,
    };
    const allowed = listAllowedStripExtents(
      input.victim,
      item,
      row.slot,
      stripOpts
    );
    // Under layer still gated by outer, or soft extents already applied — skip.
    if (allowed.length === 0) continue;

    const extent = preferredAllowedStripExtent(
      input.victim,
      item,
      row.slot,
      stripOpts
    );
    if (!extent) continue;
    const also =
      row.slot === 'shirt' || row.slot === 'leg'
        ? concurrentUnderLayerForOuterMotion(
            input.victim,
            row.slot,
            item,
            extent,
            stripOpts
          )
        : null;
    // Peel stack faster: when stripping for access, take the paired under layer
    // in the same motion (outer cost ×1.5) even if only the outer is listed.
    const useAlso =
      also && (row.reason === 'orifice' || row.reason === 'breasts')
        ? also
        : null;
    if (useAlso) seenStrip.add(useAlso.itemId);
    seenStrip.add(row.itemId);

    const cost = useAlso
      ? concurrentStripCostSeconds(row.slot, extent)
      : stripCostSeconds(row.slot, extent);

    const itemLabel = item.name ?? formatEquipmentSlotLabel(row.slot);
    const label = useAlso
      ? `${STRIP_EXTENT_INFO[extent].label} ${itemLabel} + ${useAlso.itemLabel}`
      : `${STRIP_EXTENT_INFO[extent].label} ${itemLabel}`;

    weighted.push({
      w: 2.4 + (row.reason === 'orifice' ? 1.2 : 0.4) + (useAlso ? 0.35 : 0),
      intent: {
        family: 'strip',
        itemId: row.itemId,
        slot: row.slot,
        itemLabel,
        extent,
        extentLabel: STRIP_EXTENT_INFO[extent].label,
        label,
        costSeconds: cost,
        ...(useAlso ? { also: useAlso } : {}),
      },
    });
  }

  // Optional strip when access already clear (ready/finish) — teasing undress.
  if (
    !orificeStillBlocked &&
    (escalationPhase === 'ready' || escalationPhase === 'finish')
  ) {
    const optionalSlots = ['shirt', 'leg', 'chest'] as const;
    for (const slot of optionalSlots) {
      const itemId = input.victim.unit.equipment?.[slot];
      if (!itemId || seenStrip.has(itemId)) continue;
      const item = input.victim.itemsById[itemId];
      if (!item) continue;
      const stripOpts = {
        bodyPresentation: input.session.bodyPresentation,
      };
      const allowed = listAllowedStripExtents(
        input.victim,
        item,
        slot,
        stripOpts
      );
      if (allowed.length === 0) continue;
      const extent = preferredAllowedStripExtent(
        input.victim,
        item,
        slot,
        stripOpts
      );
      if (!extent) continue;
      seenStrip.add(itemId);
      const itemLabel = item.name ?? formatEquipmentSlotLabel(slot);
      weighted.push({
        w: profile.stripOptional * esc.optionalStripWeight,
        intent: {
          family: 'strip',
          itemId,
          slot,
          itemLabel,
          extent,
          extentLabel: STRIP_EXTENT_INFO[extent].label,
          label: `${STRIP_EXTENT_INFO[extent].label} ${itemLabel}`,
          costSeconds: stripCostSeconds(slot, extent),
        },
      });
    }
  }

  // Prep when focus orifice dry, or after ♂ dry-friction discomfort revert.
  const prepOrifice: CombatLewdPrepOrifice | null =
    dryFrictionRevert && prefersLubricateOrifice
      ? prefersLubricateOrifice
      : focusOrifice && !isOrificeLubeReady(input.victim.unit, focusOrifice)
        ? focusOrifice
        : null;
  if (prepOrifice) {
    const preps = listCombatLewdPrepOptions({
      victim: input.victim,
      aggressor: input.aggressor,
      focusOrifice: prepOrifice,
    });
    for (const prep of preps) {
      if (
        prep.prepKind === 'lick' &&
        !stanceAllows(input.session.aggressorStance, 'prepOral')
      ) {
        continue;
      }
      let w = profile.prep * t.npcAggressorPrepWhenDryMult;
      if (dryFrictionRevert) w *= t.npcAggressorPrepAfterDryFrictionMult;
      if (prep.prepKind === 'anointOil' && findAnointingOilItemId(input.aggressor)) {
        w *= 1.25;
      }
      if (prep.prepKind === 'lick') w *= 1.1;
      if (prep.prepKind === 'smearAnus' && prepOrifice === 'anus') w *= 1.35;
      weighted.push({ intent: prep, w });
    }
  }

  // ♂ Free penis — only once victim penetration cloth is clear; strongly
  // preferred over penis-insert penetrate until the crotch is open.
  const penisFreed = isAggressorPenisFreed(
    input.aggressor,
    input.session.aggressorGenitalExposed
  );
  const victimReadyForInsert = victimClothReadyForMalePenetrate(input.victim);
  const shouldFreePenis =
    aggressorSex === 'M' && !penisFreed && victimReadyForInsert;
  if (shouldFreePenis) {
    weighted.push({
      w: esc.freePenisWhenReadyWeight,
      intent: {
        family: 'freePenis',
        label: 'Free penis',
        costSeconds: t.freePenisCostSeconds,
      },
    });
  }

  // Penetrate candidates (cloth stack gate + soft-downweight when dry).
  for (const mode of COMBAT_LEWD_PENETRATE_MODES) {
    if (mode.aggressorSex !== 'any' && mode.aggressorSex !== aggressorSex) {
      continue;
    }
    // Skip vaginal if victim is male.
    if (
      (mode.id === 'vaginal' || mode.id === 'digitalVaginal') &&
      input.victim.unit.sex !== 'F'
    ) {
      continue;
    }
    if (mode.id === 'sheathe' && input.victim.unit.sex !== 'M') continue;
    if (
      !penetrateModesAllowedByStance(
        input.session.aggressorStance,
        mode.id
      )
    ) {
      continue;
    }
    // Do not attempt genital penetrate through remaining clothing layers.
    if (!canCommitPenetrateMode(input.victim, mode.id)) continue;
    // Face-up shaft / oral need thighs open; HK shaft needs dual open;
    // digital still reaches when clamped. Shallow HK → Approach.
    if (
      penetrateModeBlockedByPresentation(
        input.session.aggressorStance,
        mode.id,
        input.session.bodyPresentation
      )
    ) {
      continue;
    }
    // Hold penis-insert until Free penis has run (or crotch already bare).
    if (
      aggressorSex === 'M' &&
      penetrateNeedsAggressorPenis(mode.id) &&
      !penisFreed
    ) {
      continue;
    }

    const orifice = penetrateTargetOrifice(mode.id);
    let w = penetrateWeight(mode.id, profile);
    if (orifice && !isOrificeLubeReady(input.victim.unit, orifice)) {
      const cruel =
        rng() < profile.cruelDry * t.npcAggressorCruelDrySkipChance;
      w *= cruel ? 0.85 : t.npcAggressorDryPenetrateMult;
      // After uncomfortable dry friction, nearly refuse another dry penis insert
      // unless cruel/berserk still pushes through the soft cruel roll above.
      if (
        dryFrictionRevert &&
        penetrateNeedsAggressorPenis(mode.id) &&
        !cruel
      ) {
        w *= t.npcAggressorDryPenetrateAfterFrictionMult;
      }
    }
    if (continuityMode && mode.id === continuityMode) {
      w *= esc.preferModeContinuityMult;
    } else if (mode.id === preferMode) {
      w *= 1.15;
    }
    const dur = Math.min(
      t.defaultPenetrateDuration,
      Math.max(t.durationMinSeconds, 4)
    );
    weighted.push({
      w,
      intent: {
        family: 'penetrate',
        mode: mode.id,
        label: mode.label,
        intensity: t.defaultIntensity,
        durationSeconds: dur,
        costSeconds: dur,
      },
    });
  }

  // Named approach styles for current stance (cloth / penis gated inside).
  if (input.session.aggressorStance) {
    const approachRows = buildNpcApproachWeightedIntents({
      stanceId: input.session.aggressorStance,
      aggressor: input.aggressor,
      victim: input.victim,
      bodyPresentation: input.session.bodyPresentation,
      aggressorGenitalExposed: input.session.aggressorGenitalExposed,
      profile: {
        vaginal: profile.vaginal,
        anal: profile.anal,
        oral: profile.oral,
        digital: profile.digital,
        touch: profile.touch,
        cruelDry: profile.cruelDry,
      },
      aggressorBerserk: input.aggressorBerserk,
      recentStyleIds: input.session.npcRecentApproachStyleIds,
      lastApproachStyleId: input.session.npcLastApproachStyleId,
    });
    for (const row of approachRows) {
      weighted.push({ w: row.w, intent: row.intent });
    }
  }

  // Soft touch menu — appetites scale each row below.
  const touchById = new Map(
    COMBAT_LEWD_TOUCH_ACTIONS.map((row) => [row.id, row])
  );
  const touchIds =
    aggressorSex === 'M'
      ? [...NPC_AGGRESSOR_TOUCH_IDS, ...NPC_AGGRESSOR_PENIS_TOUCH_IDS]
      : [...NPC_AGGRESSOR_TOUCH_IDS];
  for (const actionId of touchIds) {
    const info = touchById.get(actionId);
    if (!info) continue;
    if (!touchActionAllowedForIntent(info, input.session.intent)) continue;
    if (
      actionId === 'intercrural' &&
      intercruralTouchBlockedByPresentation(
        input.session.intent,
        input.session.bodyPresentation
      )
    ) {
      continue;
    }
    const dur = Math.max(
      t.durationMinSeconds,
      Math.min(t.defaultTouchDuration, info.baseCostSeconds)
    );
    // Intercrural competes with penetrate as a thigh-frot alternative.
    const touchW =
      actionId === 'intercrural'
        ? profile.touch * 0.72
        : actionId === 'mammaryIntercourse'
          ? profile.touch * 0.55
          : profile.touch * 0.5;
    weighted.push({
      w: touchW,
      intent: {
        family: 'touch',
        tool: info.tool as CombatLewdTouchTool,
        actionId: info.id,
        label: info.label,
        intensity: t.defaultIntensity,
        durationSeconds: dur,
        costSeconds: dur,
      },
    });
  }

  // Impact fillers (slap / backhand). Anger scales Hit after phase gates below.
  // Player-cast → player-cast Hits are forbidden once berserk has broken.
  const anger01 = Math.max(
    0,
    Math.min(1, readEmotion(input.aggressor.unit, 'anger') / 100)
  );
  if (allowCastHit) {
    for (const hit of NPC_AGGRESSOR_HITS) {
      weighted.push({
        w: profile.hit * 0.35,
        intent: {
          family: 'hit',
          hitKind: hit.hitKind,
          target: hit.target,
          targetLabel: hit.targetLabel,
          label: hit.label,
          costSeconds: hit.costSeconds,
          disorienting: hit.target === 'face',
          dealsWound: hit.dealsWound,
        },
      });
    }
  }

  // Near-climax finish sites (♂) — strong bias × finish* appetites.
  if (finishGateOpen) {
    const tFinish = COMBAT_TUNING.combatLewd;
    for (const siteRow of COMBAT_LEWD_FINISH_SITES) {
      if (
        !finishSiteAllowed({
          site: siteRow.id,
          aggressorSex,
          victim: input.victim,
        })
      ) {
        continue;
      }
      const appetiteId = finishSiteToAppetiteId(siteRow.id);
      if (
        !appetiteApplicable(
          input.aggressor.unit,
          'asDominant',
          appetiteId,
          victimSex
        )
      ) {
        continue;
      }
      const desire = appetiteScore(
        input.aggressor.unit,
        'asDominant',
        appetiteId
      );
      const w =
        tFinish.finishBaseWeight *
        tFinish.finishNearTipWeightMult *
        mapDesireToWeight(desire);
      weighted.push({ w, intent: buildFinishIntent(siteRow.id) });
    }
  }

  // Victim near tip — bring over (any aggressor sex).
  const bringOverGateOpen = aggressorCanOfferBringOver({
    victimSex,
    victimArousal: input.session.victimArousal,
  });
  if (bringOverGateOpen) {
    const tBring = COMBAT_TUNING.combatLewd;
    weighted.push({
      w: tBring.bringOverBaseWeight * tBring.bringOverNearTipWeightMult,
      intent: buildBringOverIntent(),
    });
  }

  // ♀ aggressor near tip — self-finish (no site menu).
  if (selfFinishGateOpen) {
    const tSelf = COMBAT_TUNING.combatLewd;
    weighted.push({
      w: tSelf.selfFinishBaseWeight * tSelf.selfFinishNearTipWeightMult,
      intent: buildSelfFinishIntent(),
    });
  }

  // ♀ aggressor: Shift stance by motive (berserk → own pleasure; else victim).
  if (aggressorSex === 'F' && input.session.aggressorStance) {
    const toStance = pickNpcFemaleStanceShift({
      victimIntent: input.session.intent,
      victimSex,
      current: input.session.aggressorStance,
      berserk: !!input.aggressorBerserk,
      rng,
    });
    if (toStance && toStance !== input.session.aggressorStance) {
      const from = input.session.aggressorStance;
      const info = aggressorStanceInfo(toStance);
      // Strong bias while still on body-press transit; lighter otherwise.
      const transit = from === 'supineBodyPress';
      weighted.push({
        w: transit ? 2.4 : 0.85,
        intent: {
          family: 'shiftStance',
          fromStance: from,
          toStance,
          toLabel: info.label,
          label: `Shift stance → ${info.label}`,
          costSeconds: shiftStanceCostSeconds(from, toStance),
        },
      });
    }
  }

  // Ideal-encounter asDominant appetites scale NPC aggressor act weights.
  // Track appetite metadata for Lab explain (finish already scaled).
  const explained: WeightedExplained[] = weighted.map((row) => {
    if (row.intent.family === 'finish') {
      const appetiteId = finishSiteToAppetiteId(row.intent.site);
      const desire = appetiteScore(
        input.aggressor.unit,
        'asDominant',
        appetiteId
      );
      return {
        ...row,
        appetiteId,
        desire,
        appetiteMult: mapDesireToWeight(desire),
      };
    }
    // Approach weights already include appetite × tags × novelty.
    if (row.intent.family === 'approach') {
      const appetiteId = aggressorIntentToAppetiteId(
        row.intent,
        aggressorSex,
        victimSex
      );
      if (!appetiteId) {
        return { ...row, appetiteId: null, desire: null, appetiteMult: null };
      }
      const desire = appetiteScore(
        input.aggressor.unit,
        'asDominant',
        appetiteId
      );
      return {
        ...row,
        appetiteId,
        desire,
        appetiteMult: mapDesireToWeight(desire),
      };
    }
    const appetiteId = aggressorIntentToAppetiteId(
      row.intent,
      aggressorSex,
      victimSex
    );
    if (!appetiteId) {
      return { ...row, appetiteId: null, desire: null, appetiteMult: null };
    }
    if (
      !appetiteApplicable(
        input.aggressor.unit,
        'asDominant',
        appetiteId,
        victimSex
      )
    ) {
      return {
        ...row,
        w: row.w * 0.05,
        appetiteId,
        desire: appetiteScore(input.aggressor.unit, 'asDominant', appetiteId),
        appetiteMult: 0.05,
      };
    }
    const desire = appetiteScore(
      input.aggressor.unit,
      'asDominant',
      appetiteId
    );
    const appetiteMult = mapDesireToWeight(desire);
    return {
      ...row,
      w: row.w * appetiteMult,
      appetiteId,
      desire,
      appetiteMult,
    };
  });

  // Escalation phase gates — soft fillers stay possible, not banned.
  // Anger eases Hit-phase suppression (angry aggressors still strike while stripping).
  const angerEaseHitPhase = (phaseHitMult: number) =>
    phaseHitMult + anger01 * (1 - phaseHitMult);
  const approachEsc = t.npcApproach;
  for (const row of explained) {
    const f = row.intent.family;
    if (escalationPhase === 'strip') {
      if (f === 'touch') row.w *= esc.stripPhaseSoftMult;
      else if (f === 'hit') row.w *= angerEaseHitPhase(esc.stripPhaseHitMult);
      else if (f === 'prep') row.w *= esc.stripPhasePrepMult;
      else if (f === 'penetrate') row.w *= esc.stripPhasePenetrateMult;
      else if (f === 'approach') row.w *= approachEsc.stripPhaseMult;
      else if (f === 'bringOver') row.w *= esc.stripPhaseSoftMult;
      else if (f === 'selfFinish') row.w *= esc.stripPhaseSoftMult;
    } else if (escalationPhase === 'prep') {
      if (f === 'touch') row.w *= esc.prepPhaseSoftMult;
      else if (f === 'hit') row.w *= angerEaseHitPhase(esc.prepPhaseHitMult);
      else if (f === 'penetrate') row.w *= esc.prepPhasePenetrateMult;
      else if (f === 'approach') row.w *= approachEsc.prepPhaseMult;
      else if (f === 'bringOver') row.w *= esc.prepPhaseSoftMult;
      else if (f === 'selfFinish') row.w *= esc.prepPhaseSoftMult;
    } else if (escalationPhase === 'ready') {
      if (f === 'touch') row.w *= esc.readyPhaseSoftMult;
      else if (f === 'hit') row.w *= angerEaseHitPhase(esc.readyPhaseHitMult);
      else if (f === 'approach') row.w *= approachEsc.readyPhaseMult;
    } else if (escalationPhase === 'finish') {
      if (f === 'touch') row.w *= esc.finishPhaseSoftMult;
      else if (f === 'hit') row.w *= angerEaseHitPhase(esc.finishPhaseHitMult);
      else if (f === 'penetrate') row.w *= esc.finishPhasePenetrateMult;
      else if (f === 'approach') row.w *= approachEsc.finishPhaseMult;
      else if (f === 'prep') row.w *= esc.finishPhasePrepMult;
      else if (f === 'strip') row.w *= esc.finishPhaseStripMult;
      // bringOver / selfFinish stay competitive when their gates are open.
    }
  }

  // Post-phase: anger multiplies Hit weight (victim strikes provoke retaliation).
  const angerHitMult = 1 + anger01 * t.npcAggressorAngerHitBonusMult;
  if (angerHitMult > 1.001) {
    for (const row of explained) {
      if (row.intent.family === 'hit') row.w *= angerHitMult;
    }
  }

  const fallbackIntent: CombatLewdPendingIntent = {
    family: 'touch',
    tool: 'hands',
    actionId: 'rubMons',
    label: 'Rub mons',
    intensity: t.defaultIntensity,
    durationSeconds: t.defaultTouchDuration,
    costSeconds: t.defaultTouchDuration,
  };

  const positive = explained.filter((row) => row.w > 0.001);
  let chosenRow: WeightedExplained;
  if (positive.length === 0) {
    chosenRow = {
      intent: fallbackIntent,
      w: 1,
      appetiteId: aggressorIntentToAppetiteId(
        fallbackIntent,
        aggressorSex,
        victimSex
      ),
      desire: null,
      appetiteMult: null,
    };
    if (chosenRow.appetiteId) {
      chosenRow.desire = appetiteScore(
        input.aggressor.unit,
        'asDominant',
        chosenRow.appetiteId
      );
      chosenRow.appetiteMult = mapDesireToWeight(chosenRow.desire);
    }
  } else {
    const total = positive.reduce((s, row) => s + row.w, 0);
    let roll = rng() * total;
    chosenRow = positive[positive.length - 1]!;
    for (const row of positive) {
      roll -= row.w;
      if (roll <= 0) {
        chosenRow = row;
        break;
      }
    }
  }

  const totalW = Math.max(
    1e-6,
    positive.reduce((s, row) => s + row.w, 0)
  );
  const toExplain = (row: WeightedExplained): NpcAggressorPickCandidateExplain => ({
    label: `${intentDebugKey(row.intent)} · ${row.intent.label}`,
    family: row.intent.family,
    weight: Math.round(row.w * 1000) / 1000,
    share01: Math.round((row.w / totalW) * 1000) / 1000,
    appetiteId: row.appetiteId,
    appetiteScore: row.desire,
    appetiteMult:
      row.appetiteMult == null
        ? null
        : Math.round(row.appetiteMult * 1000) / 1000,
  });

  const top = [...positive]
    .sort((a, b) => b.w - a.w)
    .slice(0, 5)
    .map(toExplain);

  const chosen = toExplain(chosenRow);

  return {
    intent: chosenRow.intent,
    preferMode,
    escalationPhase,
    finishGateOpen,
    aggressorEdge: input.session.aggressorArousal.edge,
    aggressorArousal: input.session.aggressorArousal.arousal,
    chosen,
    top,
    candidateCount: positive.length,
  };
}

/** Weighted NPC aggressor pick for the next telegraph (intent only). */
export function pickNpcAggressorCombatLewdAct(input: {
  session: CombatLewdSession;
  aggressor: FighterState;
  victim: FighterState;
  profile?: Partial<AggressorActProfile>;
  preferMode?: CombatLewdPenetrateModeId;
  aggressorBerserk?: boolean;
  rng?: () => number;
}): CombatLewdPendingIntent {
  return pickNpcAggressorCombatLewdActDetailed(input).intent;
}

/** One-line Lab log for an aggressor pick explain. */
export function formatNpcAggressorPickExplain(
  explain: NpcAggressorPickExplain
): string {
  const c = explain.chosen;
  const appetiteBit =
    c.appetiteId != null
      ? `appetite ${c.appetiteId}=${c.appetiteScore ?? '?'}×${c.appetiteMult ?? '?'}`
      : 'appetite —';
  const topBit = explain.top
    .map(
      (row) =>
        `${row.family}:${(row.share01 * 100).toFixed(0)}%` +
        (row.appetiteId ? `(${row.appetiteId})` : '')
    )
    .join(' · ');
  return (
    `[combat-lewd:npc-aggr:why] ${intentDebugKey(explain.intent)} → ${explain.intent.label}` +
    ` · share ${(c.share01 * 100).toFixed(0)}% · ${appetiteBit}` +
    ` · phase ${explain.escalationPhase}` +
    ` · prefer ${explain.preferMode}` +
    ` · finishGate ${explain.finishGateOpen ? 'open' : 'closed'}` +
    ` (A${explain.aggressorArousal.toFixed(0)}/E${explain.aggressorEdge.toFixed(0)})` +
    ` · n=${explain.candidateCount}` +
    (topBit ? ` · top ${topBit}` : '')
  );
}

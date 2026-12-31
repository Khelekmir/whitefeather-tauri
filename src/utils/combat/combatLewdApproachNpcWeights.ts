/**
 * NPC aggressor approach-style weights.
 *
 * Legal rows from listCombatApproachStyles (stance / sex / presentation).
 * Weight = base(primaryFamily × profile) × tagBias × appetite × novelty,
 * with cruelDry / berserk lifting cruel / deny / dryRisk / surpriseAnal.
 * Cloth / free-penis gates zero illegal penetrate-primary rows.
 */
import type { Sex } from '../../types/characters';
import {
  approachIntentAsBeatIntent,
  combatApproachStyle,
  listCombatApproachStyles,
  type CombatApproachStyleStub,
  type CombatApproachTag,
} from '../../data/combat/combatLewdApproaches';
import type { CombatLewdPendingIntent } from '../../data/combat/combatLewdActions';
import type { AggressorRelativeStanceId } from '../../data/combat/combatLewdAggressorStances';
import {
  canCommitPenetrateMode,
  isAggressorPenisFreed,
  penetrateNeedsAggressorPenis,
} from './combatLewdClothingLayers';
import { warmthCruelLift } from '../lewd/dispositionLewd';
import type { FighterState } from './resolveBasicAttack';
import type { CombatLewdBodyPresentation } from './combatLewdBodyPresentation';
import { COMBAT_TUNING } from './combatTuning';
import {
  aggressorIntentToAppetiteId,
  appetiteApplicable,
  appetiteScore,
  mapDesireToWeight,
} from '../lewd/sexualAppetites';

export interface ApproachStyleWeightRow {
  style: CombatApproachStyleStub;
  weight: number;
  /** Why the row was gated to ~0 (if any). */
  gateReason?: string;
  appetiteId: ReturnType<typeof aggressorIntentToAppetiteId>;
  appetiteMult: number | null;
  tagMult: number;
  noveltyMult: number;
  cruelMult: number;
}

export interface WeightCombatApproachStylesInput {
  stanceId: AggressorRelativeStanceId;
  aggressor: FighterState;
  victim: FighterState;
  bodyPresentation?: CombatLewdBodyPresentation | null;
  /** Profile-lite slice used by aggressor AI. */
  profile: {
    vaginal: number;
    anal: number;
    oral: number;
    digital: number;
    touch: number;
    /** 0–1 willingness toward cruel / dry / surprise. */
    cruelDry: number;
  };
  /** Optional dedicated approach family base (default from tuning). */
  approachBase?: number;
  aggressorBerserk?: boolean;
  /** Recent style ids this session (newest last) — novelty damp. */
  recentStyleIds?: readonly string[];
  /** Prefer continuity toward last successful approach. */
  lastApproachStyleId?: string | null;
  /** Session flag — ♂ penis already aside. */
  aggressorGenitalExposed?: boolean;
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function primaryFamilyBase(
  style: CombatApproachStyleStub,
  profile: WeightCombatApproachStylesInput['profile']
): number {
  switch (style.primaryFamily) {
    case 'penetrate':
      if (style.penetrateMode === 'anal') return profile.anal;
      if (
        style.penetrateMode === 'oralGive' ||
        style.penetrateMode === 'oralTake'
      ) {
        return profile.oral;
      }
      if (
        style.penetrateMode === 'digitalVaginal' ||
        style.penetrateMode === 'digitalAnal'
      ) {
        return profile.digital;
      }
      if (style.penetrateMode === 'sheathe') {
        return style.tags.includes('rearOnly')
          ? profile.anal
          : profile.vaginal;
      }
      return profile.vaginal;
    case 'oralGive':
    case 'oralTake':
    case 'sixtyNine':
      return profile.oral;
    case 'prep':
      return profile.oral * 0.85;
    case 'intercrural':
      return profile.touch * 0.85;
    case 'touchBundle':
    case 'tribadism':
      return profile.touch * 0.75;
    default:
      return 0.45;
  }
}

/** Tag bias before cruelDry/berserk — cruel tags start soft unless profile lifts them. */
function tagBiasMult(
  tags: readonly CombatApproachTag[],
  cruelLift01: number
): number {
  let m = 1;
  const cruel = tags.includes('cruel');
  const deny = tags.includes('deny') || tags.includes('clitAvoid');
  const surprise = tags.includes('surpriseAnal');
  const dryRisk = tags.includes('dryRisk');
  const teeth = tags.includes('teeth');
  const wrist = tags.includes('wristPin');
  const gentle = tags.includes('gentle');
  const teasing = tags.includes('teasing');
  const hungry = tags.includes('hungry');

  if (gentle) m *= 1.05 - cruelLift01 * 0.25;
  if (teasing) m *= 1.08;
  if (hungry) m *= 1.1;
  if (tags.includes('clitFocus')) m *= 1.06;
  if (tags.includes('thrust') || tags.includes('grind')) m *= 1.05;

  // Cruel pack: low by default, rises with cruelLift (cruelDry + berserk).
  if (cruel) m *= 0.35 + cruelLift01 * 1.45;
  if (deny) m *= 0.5 + cruelLift01 * 1.35;
  if (surprise) m *= 0.4 + cruelLift01 * 1.25;
  if (dryRisk) m *= 0.3 + cruelLift01 * 1.4;
  if (teeth) m *= 0.55 + cruelLift01 * 0.9;
  if (wrist) m *= 0.7 + cruelLift01 * 0.6;

  return Math.max(0.05, m);
}

function noveltyMult(
  styleId: string,
  recent: readonly string[],
  lastId: string | null | undefined
): number {
  const t = COMBAT_TUNING.combatLewd.npcApproach;
  if (lastId && styleId === lastId) {
    return t.continuityMult;
  }
  const idx = recent.lastIndexOf(styleId);
  if (idx < 0) return t.unseenNoveltyMult;
  const age = recent.length - 1 - idx;
  if (age === 0) return t.justUsedMult;
  if (age === 1) return t.recentMult;
  return 1;
}

function approachGateReason(
  style: CombatApproachStyleStub,
  aggressor: FighterState,
  victim: FighterState,
  aggressorGenitalExposed: boolean
): string | undefined {
  const stubIntent: Extract<CombatLewdPendingIntent, { family: 'approach' }> = {
    family: 'approach',
    styleId: style.id,
    label: style.label,
    intensity: COMBAT_TUNING.combatLewd.defaultIntensity,
    durationSeconds: COMBAT_TUNING.combatLewd.defaultTouchDuration,
    costSeconds: COMBAT_TUNING.combatLewd.defaultTouchDuration,
  };
  const beat = approachIntentAsBeatIntent(stubIntent);
  if (beat.family === 'penetrate') {
    if (!canCommitPenetrateMode(victim, beat.mode)) {
      return 'victim cloth blocks';
    }
    if (
      aggressor.unit.sex === 'M' &&
      penetrateNeedsAggressorPenis(beat.mode) &&
      !isAggressorPenisFreed(aggressor, aggressorGenitalExposed)
    ) {
      return 'penis covered';
    }
  }
  return undefined;
}

/**
 * Rank legal approach styles for this stance / pair / presentation.
 * Zero-weight rows stay in the list with gateReason for Lab explain.
 */
export function weightCombatApproachStyles(
  input: WeightCombatApproachStylesInput
): ApproachStyleWeightRow[] {
  const t = COMBAT_TUNING.combatLewd;
  const npc = t.npcApproach;
  const aggressorSex: Sex = input.aggressor.unit.sex === 'F' ? 'F' : 'M';
  const victimSex: Sex = input.victim.unit.sex === 'F' ? 'F' : 'M';
  const styles = listCombatApproachStyles({
    stanceId: input.stanceId,
    aggressorSex,
    victimSex,
    bodyPresentation: input.bodyPresentation,
  });
  const cruelLift = clamp01(
    input.profile.cruelDry * 0.75 +
      (input.aggressorBerserk ? 0.35 : 0) +
      warmthCruelLift(input.aggressor.unit)
  );
  const approachBase = input.approachBase ?? npc.familyBaseWeight;
  const recent = input.recentStyleIds ?? [];
  const exposed = !!input.aggressorGenitalExposed;

  const rows: ApproachStyleWeightRow[] = [];
  for (const style of styles) {
    // Lab develop-a-style customs (and any npcUsable:false rows) stay player-only.
    if (style.npcUsable === false) continue;
    const gate = approachGateReason(
      style,
      input.aggressor,
      input.victim,
      exposed
    );
    const famBase = primaryFamilyBase(style, input.profile);
    const tagMult = tagBiasMult(style.tags, cruelLift);
    const novMult = noveltyMult(
      style.id,
      recent,
      input.lastApproachStyleId
    );
    const cruelMult = 1; // folded into tagBias via cruelLift
    let w = approachBase * famBase * tagMult * novMult;

    const stubIntent: Extract<CombatLewdPendingIntent, { family: 'approach' }> =
      {
        family: 'approach',
        styleId: style.id,
        label: style.label,
        intensity: t.defaultIntensity,
        durationSeconds: t.defaultTouchDuration,
        costSeconds: t.defaultTouchDuration,
      };
    const appetiteId = aggressorIntentToAppetiteId(
      stubIntent,
      aggressorSex,
      victimSex
    );
    let appetiteMult: number | null = null;
    if (appetiteId) {
      if (
        !appetiteApplicable(
          input.aggressor.unit,
          'asDominant',
          appetiteId,
          victimSex
        )
      ) {
        appetiteMult = 0.05;
        w *= 0.05;
      } else {
        const desire = appetiteScore(
          input.aggressor.unit,
          'asDominant',
          appetiteId
        );
        appetiteMult = mapDesireToWeight(desire);
        w *= appetiteMult;
      }
    }

    if (gate) {
      w = 0;
    }

    rows.push({
      style,
      weight: w,
      gateReason: gate,
      appetiteId,
      appetiteMult,
      tagMult,
      noveltyMult: novMult,
      cruelMult,
    });
  }

  rows.sort((a, b) => b.weight - a.weight);
  return rows;
}

/** Build telegraphable approach intents for the aggressor AI weighted pool. */
export function buildNpcApproachWeightedIntents(input: {
  stanceId: AggressorRelativeStanceId;
  aggressor: FighterState;
  victim: FighterState;
  bodyPresentation?: CombatLewdBodyPresentation | null;
  aggressorGenitalExposed?: boolean;
  profile: WeightCombatApproachStylesInput['profile'];
  approachBase?: number;
  aggressorBerserk?: boolean;
  recentStyleIds?: readonly string[];
  lastApproachStyleId?: string | null;
}): { intent: CombatLewdPendingIntent; w: number; styleId: string }[] {
  const t = COMBAT_TUNING.combatLewd;
  const rows = weightCombatApproachStyles(input);
  const out: { intent: CombatLewdPendingIntent; w: number; styleId: string }[] =
    [];
  for (const row of rows) {
    if (row.gateReason) continue;
    if (row.weight <= 0.001) continue;
    const dur = Math.max(
      t.durationMinSeconds,
      Math.min(t.defaultPenetrateDuration, t.defaultTouchDuration + 1)
    );
    out.push({
      styleId: row.style.id,
      w: row.weight,
      intent: {
        family: 'approach',
        styleId: row.style.id,
        label: row.style.label,
        intensity: t.defaultIntensity,
        durationSeconds: dur,
        costSeconds: dur,
      },
    });
  }
  return out;
}

/** Deny-tagged styles for Lab / smoke identity checks. */
export function styleHasDenyTags(styleId: string): boolean {
  const s = combatApproachStyle(styleId);
  if (!s) return false;
  return s.tags.includes('deny') || s.tags.includes('clitAvoid');
}

export function styleHasCruelTag(styleId: string): boolean {
  const s = combatApproachStyle(styleId);
  return !!s?.tags.includes('cruel');
}

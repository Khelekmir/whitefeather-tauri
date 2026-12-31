/**
 * Build progressive TaskEffectPlan for social catalog tasks.
 *
 * Affect (emotions + relationship ST + energy/hazard exceptions) comes from
 * `resolveBeatEffects` (formulaic feel × character). This module attaches
 * logistics: completion flags + mutations. Direct LT / emotional-pressure
 * hand deltas are retired (ST-first — see SOCIAL_ST_FIRST.md).
 */

import type { UnitEmotionId } from '../../data/social/emotionCatalog';
import { getSocialTaskTemplate } from '../../data/social/socialLabScaffold';
import type { Unit as DetailedUnit } from '../../types/characters';
import type { Item } from '../../types/items';
import type { RelationshipGraph } from './relationshipState';
import { evaluateSocialBondGate } from './socialBondGate';
import { resolveBeatEffects } from './resolveBeatEffects';
import {
  emptyEffectPlan,
  snapTaskMinutes,
  type TaskEffectPlan,
  type TaskCompletionMutation,
} from './taskAssignmentClock';

export interface PlanSocialTaskInput {
  taskId: string;
  primary: DetailedUnit;
  partner?: DetailedUnit | null;
  /** Required for LT social gates on partnered talk/leisure/care. */
  relationships?: RelationshipGraph;
  /** Lab preview: build effect plan even when bond gate would block assign. */
  skipBondGate?: boolean;
  /** Optional competence quality overrides (0–1) forwarded to formula. */
  qualityByUnitId?: Record<string, number>;
  /** Waive outclassed self-hit when partners react with pride. */
  prideInPartner?: boolean;
  /** Wardrobes for clothing presentation on desireHeat (optional). */
  primaryItemsById?: Record<string, Item>;
  partnerItemsById?: Record<string, Item>;
  /** Cast map for exclusive interest cool/guilt. */
  unitsById?: Record<string, DetailedUnit>;
}

export interface PlanSocialTaskResult {
  ok: boolean;
  reason?: string;
  label: string;
  totalMinutes: number;
  participantIds: string[];
  plan: TaskEffectPlan;
}

function attachLogistics(
  taskId: string,
  primary: DetailedUnit,
  partner: DetailedUnit | null,
  plan: TaskEffectPlan
): void {
  switch (taskId) {
    case 'gather_firewood':
      plan.completion.flags.push('gathered_firewood');
      break;
    case 'set_up_camp':
      plan.completion.flags.push('camp_set_up');
      break;
    case 'strike_camp':
      plan.completion.flags.push('camp_struck');
      break;
    case 'scout_path':
      plan.completion.flags.push('scouted_path', 'map_intel');
      break;
    case 'share_watch':
      plan.completion.flags.push('shared_watch');
      break;
    case 'cook_meal': {
      plan.completion.flags.push('cooked_meal');
      const unitIds = [primary.id];
      if (partner) unitIds.push(partner.id);
      plan.completion.mutations.push({ type: 'cookSharedMeal', unitIds });
      break;
    }
    case 'start_fire': {
      plan.completion.flags.push('campfire_attempt');
      plan.completion.mutations.push({ type: 'startCampfire', unitId: primary.id });
      break;
    }
    case 'forage_food':
      plan.completion.flags.push('forage_food');
      plan.completion.mutations.push({ type: 'forageSupplies' });
      break;
    case 'hunt_game':
      plan.completion.flags.push('hunt_game');
      plan.completion.mutations.push({ type: 'huntGame' });
      break;
    case 'set_snares':
      plan.completion.flags.push('set_snares');
      plan.completion.mutations.push({ type: 'snareGame' });
      break;
    case 'run_trapline':
      plan.completion.flags.push('run_trapline');
      plan.completion.mutations.push({ type: 'trapGame' });
      break;
    case 'save_portion':
      plan.completion.flags.push('save_portion');
      if (partner) {
        plan.completion.mutations.push({
          type: 'savePortion',
          fromId: primary.id,
          toId: partner.id,
        });
      }
      break;
    case 'buy_provisions':
      plan.completion.flags.push('bought_provisions');
      plan.completion.mutations.push({ type: 'buyProvisions' });
      break;
    case 'tavern_supper':
      plan.completion.flags.push('tavern_supper');
      plan.completion.mutations.push({ type: 'tavernSupper' });
      break;
    case 'house_table':
      plan.completion.flags.push('house_table');
      plan.completion.mutations.push({ type: 'houseTable' });
      break;
    case 'estate_table':
      plan.completion.flags.push('estate_table');
      plan.completion.mutations.push({ type: 'estateTable' });
      break;
    case 'sit_meal': {
      plan.completion.flags.push('sat_meal');
      const unitIds = [primary.id];
      if (partner) unitIds.push(partner.id);
      plan.completion.mutations.push({ type: 'sitMeal', unitIds });
      break;
    }
    case 'share_sweet': {
      plan.completion.flags.push('shared_sweet');
      const unitIds = [primary.id];
      if (partner) unitIds.push(partner.id);
      plan.completion.mutations.push({ type: 'shareSweet', unitIds });
      break;
    }
    case 'offer_favorite':
      plan.completion.flags.push('offered_favorite');
      if (partner) {
        plan.completion.mutations.push({
          type: 'offerFavorite',
          fromId: primary.id,
          toId: partner.id,
        });
      }
      break;
    case 'do_laundry':
      plan.completion.flags.push('laundered');
      plan.completion.mutations.push({
        type: 'launderUnderwear',
        unitId: primary.id,
      });
      break;
    case 'bathe':
      plan.completion.flags.push('bathed');
      plan.completion.mutations.push({
        type: 'batheClearSkin',
        unitId: primary.id,
        peelTorso: true,
      });
      break;
    case 'bathe_together': {
      plan.completion.flags.push('bathed', 'bathed_together');
      const muts: TaskCompletionMutation[] = [
        { type: 'batheClearSkin', unitId: primary.id, peelTorso: true },
      ];
      if (partner) {
        muts.push({
          type: 'batheClearSkin',
          unitId: partner.id,
          peelTorso: true,
        });
      }
      plan.completion.mutations.push(...muts);
      break;
    }
    case 'tend_wounds':
      if (partner) {
        plan.completion.flags.push('tended_wounds');
        plan.completion.mutations.push({
          type: 'tendWounds',
          healerId: primary.id,
          patientId: partner.id,
        });
      }
      break;
    case 'relieve_self':
      plan.completion.flags.push('relieved');
      plan.completion.mutations.push({
        type: 'emptyBladder',
        unitId: primary.id,
      });
      break;
    case 'step_farther_off':
      plan.completion.flags.push('stepped_farther');
      plan.completion.mutations.push({
        type: 'emptyBowel',
        unitId: primary.id,
      });
      break;
    case 'sudden_startle':
      plan.completion.flags.push('startled');
      plan.completion.mutations.push({
        type: 'startleLeak',
        unitId: primary.id,
      });
      break;
    case 'draw_water':
      plan.completion.flags.push('drew_water');
      plan.completion.mutations.push({
        type: 'drinkClean',
        unitId: primary.id,
      });
      if (partner) {
        plan.completion.mutations.push({
          type: 'drinkClean',
          unitId: partner.id,
        });
      }
      break;
    case 'drink_unsafe_water':
      plan.completion.flags.push('drank_unsafe');
      plan.completion.mutations.push({
        type: 'drinkUnsafe',
        unitId: primary.id,
      });
      break;
    case 'rest_through_sickness':
      plan.completion.flags.push('rested_gut');
      plan.completion.mutations.push({
        type: 'easeGut',
        unitId: primary.id,
      });
      break;
    default:
      // Feel-only expansion rows — id flag, no special mutations.
      plan.completion.flags.push(taskId);
      break;
  }
}

/**
 * Classify catalog effects into continuous vs completion budgets.
 * Affect from formula; flags/mutations from logistics switch.
 */
export function planSocialTask(input: PlanSocialTaskInput): PlanSocialTaskResult {
  const template = getSocialTaskTemplate(input.taskId);
  if (!template) {
    return {
      ok: false,
      reason: `Unknown social task: ${input.taskId}`,
      label: input.taskId,
      totalMinutes: snapTaskMinutes(30),
      participantIds: [input.primary.id],
      plan: emptyEffectPlan(),
    };
  }

  const primary = input.primary;
  const partner = input.partner ?? null;

  if (template.requiresPartner && !partner) {
    return {
      ok: false,
      reason: `Needs a partner for “${template.label}”.`,
      label: template.label,
      totalMinutes: snapTaskMinutes(template.timeCostMinutes ?? 30),
      participantIds: [primary.id],
      plan: emptyEffectPlan(),
    };
  }

  if (!input.skipBondGate) {
    const gate = evaluateSocialBondGate({
      taskId: template.id,
      taskLabel: template.label,
      primary,
      partner,
      relationships: input.relationships ?? {},
    });
    if (!gate.ok) {
      return {
        ok: false,
        reason: gate.reason ?? `Bond too cold for “${template.label}”.`,
        label: template.label,
        totalMinutes: snapTaskMinutes(template.timeCostMinutes ?? 30),
        participantIds: partner ? [primary.id, partner.id] : [primary.id],
        plan: emptyEffectPlan(),
      };
    }
  }

  const formula = resolveBeatEffects({
    taskId: template.id,
    primary,
    partner,
    relationships: input.relationships,
    qualityByUnitId: input.qualityByUnitId,
    prideInPartner: input.prideInPartner,
    primaryItemsById: input.primaryItemsById,
    partnerItemsById: input.partnerItemsById,
    unitsById: input.unitsById,
  });

  if (!formula.ok) {
    return {
      ok: false,
      reason: formula.reason,
      label: formula.label,
      totalMinutes: formula.totalMinutes,
      participantIds: formula.participantIds,
      plan: emptyEffectPlan(),
    };
  }

  const plan = formula.plan;

  // Emotion weather drips over the busy window (bias at apply).
  for (const row of formula.emotions) {
    for (const [id, delta] of Object.entries(row.raw) as [
      UnitEmotionId,
      number | undefined,
    ][]) {
      if (delta == null || !delta) continue;
      plan.continuous.emotions.push({
        unitId: row.unitId,
        id,
        delta,
      });
    }
  }

  attachLogistics(template.id, primary, partner, plan);

  return {
    ok: true,
    label: formula.label,
    totalMinutes: formula.totalMinutes,
    participantIds: formula.participantIds,
    plan,
  };
}

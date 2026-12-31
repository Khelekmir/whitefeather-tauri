/**
 * Self-assigned latrine trips.
 * Moderate need waits while someone is marching with the column.
 * Peak need stops that march. One or two people on an errand may go.
 */

import type { Unit as DetailedUnit } from '../../types/characters';
import { bladderFillAny } from '../lewd/bladderFill';
import { roadBlockAt } from '../world/roadDay';
import { bowelFillFor } from './bowelFill';
import { planSocialTask } from './planSocialTask';
import {
  createAssignment,
  type TaskAssignment,
} from './taskAssignmentClock';

export const RELIEF_MODERATE = 0.72;
export const RELIEF_PEAK = 0.9;

/** Leaving the column in a small party. Three or more are a traveling group. */
export const ERRAND_TASK_IDS = new Set([
  'scout_path',
  'hunt_game',
  'run_trapline',
  'gather_firewood',
  'draw_water',
]);

export const LODGING_TASK_IDS = new Set([
  'tavern_supper',
  'house_table',
  'estate_table',
]);

export const RELIEF_TASK_IDS = new Set(['relieve_self', 'step_farther_off']);

export interface PlanSelfReliefInput {
  units: DetailedUnit[];
  board: TaskAssignment[];
  /** Hour at the start of this step. */
  hour: number;
  sleeping?: boolean;
  /** Combat schedules nothing. The battleground does not call this. */
  combat?: boolean;
}

export interface PlanSelfReliefResult {
  assignments: TaskAssignment[];
  lines: string[];
}

function reliefAssignmentFor(
  board: TaskAssignment[],
  unitId: string
): TaskAssignment | null {
  return (
    board.find(
      (assignment) =>
        RELIEF_TASK_IDS.has(assignment.taskId) &&
        assignment.participantIds.includes(unitId)
    ) ?? null
  );
}

/** The assignment that decides the march, ignoring a latrine trip already open. */
function placeAssignment(
  board: TaskAssignment[],
  unitId: string
): TaskAssignment | null {
  return (
    board.find(
      (assignment) =>
        !RELIEF_TASK_IDS.has(assignment.taskId) &&
        assignment.participantIds.includes(unitId)
    ) ?? null
  );
}

/** True when this person would stop the traveling group by stepping away. */
export function heldToTheMarch(input: {
  hour: number;
  sleeping?: boolean;
  assignment: TaskAssignment | null;
}): boolean {
  if (input.sleeping) return false;
  if (roadBlockAt(input.hour) !== 'road') return false;
  const assignment = input.assignment;
  if (!assignment) return true;
  if (LODGING_TASK_IDS.has(assignment.taskId)) return false;
  if (ERRAND_TASK_IDS.has(assignment.taskId) && assignment.participantIds.length >= 3) {
    return true;
  }
  return false;
}

function qualifies(fill: number, bar: number): boolean {
  return fill >= bar;
}

function makeReliefAssignment(
  unit: DetailedUnit,
  bowel: boolean,
  alsoBladder: boolean
): TaskAssignment | null {
  const taskId = bowel ? 'step_farther_off' : 'relieve_self';
  const planned = planSocialTask({
    taskId,
    primary: unit,
    skipBondGate: true,
  });
  if (!planned.ok) return null;
  if (alsoBladder) {
    for (const mut of planned.plan.completion.mutations) {
      if (mut.type === 'emptyBowel') mut.alsoBladder = true;
    }
  }
  return createAssignment({
    taskId,
    label: planned.label,
    participantIds: [unit.id],
    totalMinutes: planned.totalMinutes,
    plan: planned.plan,
    source: 'idleDefault',
  });
}

interface Going {
  unit: DetailedUnit;
  bowel: boolean;
  bladder: boolean;
  fromHalt: boolean;
}

/**
 * Trips to add this step. Does not progress the board.
 * An errand of three or more stays frozen while every member is on a relief trip.
 */
export function planSelfRelief(input: PlanSelfReliefInput): PlanSelfReliefResult {
  if (input.combat) return { assignments: [], lines: [] };

  const seen = new Set<string>();
  const roster: DetailedUnit[] = [];
  for (const unit of input.units) {
    if (seen.has(unit.id)) continue;
    seen.add(unit.id);
    roster.push(unit);
  }

  const going = new Map<string, Going>();

  const consider = (unit: DetailedUnit, fromHalt: boolean) => {
    if (going.has(unit.id)) return;
    if (reliefAssignmentFor(input.board, unit.id)) return;
    const bladderFill = bladderFillAny(unit);
    const bowelFill = bowelFillFor(unit);
    const bladder = qualifies(bladderFill, RELIEF_MODERATE);
    const bowel = qualifies(bowelFill, RELIEF_MODERATE);
    if (!bladder && !bowel) return;
    const peak =
      qualifies(bladderFill, RELIEF_PEAK) || qualifies(bowelFill, RELIEF_PEAK);
    const held = heldToTheMarch({
      hour: input.hour,
      sleeping: input.sleeping,
      assignment: placeAssignment(input.board, unit.id),
    });
    if (held && !peak && !fromHalt) return;
    if (fromHalt && !held) return;
    going.set(unit.id, { unit, bowel, bladder, fromHalt: fromHalt || (held && peak) });
  };

  for (const unit of roster) consider(unit, false);

  const haltCause = [...going.values()].find((row) => row.fromHalt);
  if (haltCause) {
    for (const unit of roster) consider(unit, true);
  }

  const assignments: TaskAssignment[] = [];
  for (const row of going.values()) {
    const made = makeReliefAssignment(row.unit, row.bowel, row.bowel && row.bladder);
    if (made) assignments.push(made);
  }

  const lines: string[] = [];
  if (haltCause) {
    lines.push(`The march stops — ${haltCause.unit.name} cannot wait.`);
    for (const row of going.values()) {
      if (row.unit.id === haltCause.unit.id || !row.fromHalt) continue;
      lines.push(`${row.unit.name} takes the halt.`);
    }
  }

  return { assignments, lines };
}

/**
 * Errands of three or more whose members are all currently stepping away.
 * Those assignments do not progress until the relief trips finish.
 */
export function errandsFrozenByRelief(board: TaskAssignment[]): Set<string> {
  const relieving = new Set<string>();
  for (const assignment of board) {
    if (!RELIEF_TASK_IDS.has(assignment.taskId)) continue;
    for (const id of assignment.participantIds) relieving.add(id);
  }
  const frozen = new Set<string>();
  for (const assignment of board) {
    if (!ERRAND_TASK_IDS.has(assignment.taskId)) continue;
    if (assignment.participantIds.length < 3) continue;
    if (assignment.participantIds.every((id) => relieving.has(id))) {
      frozen.add(assignment.id);
    }
  }
  return frozen;
}

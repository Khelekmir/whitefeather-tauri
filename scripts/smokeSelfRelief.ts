/**
 * Bowel load and self-assigned relief against the road day.
 * Usage: npx tsx scripts/smokeSelfRelief.ts
 */

import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import { setBladderFill01, bladderFillAny } from '../src/utils/lewd/bladderFill.ts';
import {
  BOWEL,
  advanceBowel,
  bowelFillFor,
  bowelUrge01,
  emptyBowel,
  hoursSinceBowel,
  loadBowelFromBite,
} from '../src/utils/social/bowelFill.ts';
import { createStarterPantry, eatServing } from '../src/utils/social/partyPantry.ts';
import { progressTaskBoard } from '../src/utils/social/applyTaskPlan.ts';
import {
  errandsFrozenByRelief,
  planSelfRelief,
} from '../src/utils/social/planSelfRelief.ts';
import {
  createAssignment,
  emptyEffectPlan,
} from '../src/utils/social/taskAssignmentClock.ts';
import { overworldSteps, WORLD_STEP_SECONDS } from '../src/utils/world/worldClock.ts';
import { roadBlockAt, roadBlockLabel } from '../src/utils/world/roadDay.ts';

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}

function clone(id: string): DetailedUnit {
  const unit = getDetailedCharacter(id);
  if (!unit) throw new Error(id);
  return structuredClone(unit) as DetailedUnit;
}

function withNeeds(
  unit: DetailedUnit,
  bladder: number,
  bowel: number
): DetailedUnit {
  const next = setBladderFill01(unit, bladder);
  return {
    ...next,
    socialStats: {
      ...next.socialStats,
      dynamic: {
        ...next.socialStats.dynamic,
        bowelFill01: bowel,
        hoursSinceBowel: 8,
        bowelNoted: bowel >= BOWEL.noteAt,
      },
    },
  };
}

function withBowel(
  unit: DetailedUnit,
  fill: number,
  hours = 8,
  noted = false
): DetailedUnit {
  return {
    ...unit,
    socialStats: {
      ...unit.socialStats,
      dynamic: {
        ...unit.socialStats.dynamic,
        bowelFill01: fill,
        hoursSinceBowel: hours,
        bowelNoted: noted,
      },
    },
  };
}

const plain = clone('unit_amberyl');
assert(Math.abs(bowelFillFor(plain) - 0.35) < 1e-9, 'omitted bowel is 0.35');
assert(hoursSinceBowel(plain) === 8, 'omitted hours are 8');

const dry = loadBowelFromBite(plain, 0.5, 0);
const wet = loadBowelFromBite(plain, 0.5, 0.5);
assert(bowelFillFor(dry) - bowelFillFor(plain) === 0.5, 'a dry bite loads its satiety');
assert(
  Math.abs(bowelFillFor(wet) - bowelFillFor(plain) - 0.25) < 1e-9,
  'a watery bite of the same satiety loads half'
);
assert(
  bowelFillFor(loadBowelFromBite(plain, 0, 0.4)) === bowelFillFor(plain),
  'a bite with no satiety loads nothing'
);

let pantry = createStarterPantry();
pantry = {
  ...pantry,
  servings: { ...pantry.servings, jerky: 1 },
};
const eaten = eatServing(plain, pantry, 'jerky');
assert(eaten != null, 'jerky serving exists');
assert(bowelFillFor(eaten!.unit) > bowelFillFor(plain), 'eating loads the bowel');

const hourLater = advanceBowel(plain, 1);
assert(Math.abs(bowelFillFor(hourLater) - 0.37) < 1e-9, 'basal is 0.02 per hour');
assert(hoursSinceBowel(hourLater) === 9, 'hours advance with the bowel');
const capped = advanceBowel(withBowel(plain, 0.99), 10);
assert(bowelFillFor(capped) === 1, 'bowel caps at 1');

const beforeNote = withBowel(plain, 0.7, 8, false);
const noted = advanceBowel(beforeNote, 2);
assert(bowelFillFor(noted) >= 0.72, 'two hours cross the note line');
assert(noted.socialStats.dynamic.bowelNoted === true, 'the cross is noted once');
assert(
  noted.socialStats.dynamic.stress === beforeNote.socialStats.dynamic.stress + 4,
  'the note costs 4 stress'
);
assert(
  noted.socialStats.dynamic.energy === beforeNote.socialStats.dynamic.energy - 3,
  'the note costs 3 energy'
);
const notedAgain = advanceBowel(noted, 1);
assert(
  notedAgain.socialStats.dynamic.stress === noted.socialStats.dynamic.stress,
  'the note does not repeat'
);

const emptied = emptyBowel(withBowel(plain, 0.8, 4, true));
assert(Math.abs(bowelFillFor(emptied) - 0.06) < 1e-9, 'empty leaves 0.06');
assert(hoursSinceBowel(emptied) === 0, 'empty resets the hours');
assert(emptied.socialStats.dynamic.bowelNoted === false, 'empty clears the note');
const both = emptyBowel(setBladderFill01(withBowel(plain, 0.8), 0.9), {
  alsoBladder: true,
});
assert(bladderFillAny(both) < 0.15, 'alsoBladder leaves the bladder residual');
assert(bowelUrge01(withBowel(plain, 0.55)) === 0, 'urge starts at 0.55');
assert(Math.abs(bowelUrge01(withBowel(plain, 0.95)) - 1) < 1e-9, 'urge is full at 0.95');

assert(roadBlockAt(14) === 'road', 'afternoon is road');
assert(roadBlockAt(9) === 'road', 'morning march is road');
assert(roadBlockAt(12) === 'camp', 'lunch is camp');
assert(roadBlockAt(16.5) === 'camp', 'making camp is camp');
assert(roadBlockAt(8.24) === 'camp', 'the road starts at 8:15');
assert(roadBlockLabel(14) === 'Afternoon road', 'afternoon label');
assert(roadBlockLabel(12) === 'Lunch halt', 'lunch label');
assert(overworldSteps(3600).length === 12, 'an hour is twelve 5-minute steps');
assert(WORLD_STEP_SECONDS === 300, 'ordinary step is 300 seconds');

const roadModerate = planSelfRelief({
  units: [withNeeds(clone('unit_amberyl'), 0.8, 0.2)],
  board: [],
  hour: 14,
});
assert(roadModerate.assignments.length === 0, 'moderate on the road waits');
assert(roadModerate.lines.length === 0, 'a quiet hold has no halt line');

const roadPeak = planSelfRelief({
  units: [withNeeds(clone('unit_amberyl'), 0.93, 0.2)],
  board: [],
  hour: 14,
});
assert(roadPeak.assignments.length === 1, 'peak on the road assigns a trip');
assert(roadPeak.assignments[0].taskId === 'relieve_self', 'peak bladder uses the short trip');
assert(
  roadPeak.lines.some((line) => line.includes('cannot wait')),
  'peak stops the march'
);

const scoutPair = [
  withNeeds(clone('unit_amberyl'), 0.8, 0.2),
  withNeeds(clone('unit_sain'), 0.8, 0.2),
];
const pairScout = createAssignment({
  taskId: 'scout_path',
  label: 'Scout',
  participantIds: scoutPair.map((unit) => unit.id),
  totalMinutes: 40,
  plan: emptyEffectPlan(),
});
const pairRelief = planSelfRelief({
  units: scoutPair,
  board: [pairScout],
  hour: 14,
});
assert(pairRelief.assignments.length === 2, 'two scouts at moderate may go');
assert(pairRelief.lines.length === 0, 'a pair errand does not halt the column');

const scoutTrio = [
  withNeeds(clone('unit_amberyl'), 0.8, 0.2),
  withNeeds(clone('unit_sain'), 0.8, 0.2),
  withNeeds(clone('unit_florina'), 0.8, 0.2),
];
const trioScout = createAssignment({
  taskId: 'scout_path',
  label: 'Scout',
  participantIds: scoutTrio.map((unit) => unit.id),
  totalMinutes: 40,
  plan: emptyEffectPlan(),
});
const trioWait = planSelfRelief({
  units: scoutTrio,
  board: [trioScout],
  hour: 14,
});
assert(trioWait.assignments.length === 0, 'three scouts at moderate stay with the group');

const trioPeakUnits = scoutTrio.map((unit) => withNeeds(unit, 0.4, 0.95));
const trioPeak = planSelfRelief({
  units: trioPeakUnits,
  board: [trioScout],
  hour: 14,
});
assert(trioPeak.assignments.length === 3, 'three scouts at peak all stop');
assert(
  trioPeak.assignments.every((assignment) => assignment.taskId === 'step_farther_off'),
  'peak bowel uses the longer trip'
);
assert(
  trioPeak.lines.filter((line) => line.includes('takes the halt')).length === 2,
  'the other two take the halt'
);
const frozenBoard = [trioScout, ...trioPeak.assignments];
const frozen = errandsFrozenByRelief(frozenBoard);
assert(frozen.has(trioScout.id), 'the halted scout is frozen');
const frozenTick = progressTaskBoard(
  frozenBoard.filter((assignment) => !frozen.has(assignment.id)),
  {
    unitsById: Object.fromEntries(trioPeakUnits.map((unit) => [unit.id, unit])),
    relationships: {},
  },
  5
);
const scoutAfter = [trioScout, ...frozenTick.board].find(
  (assignment) => assignment.id === trioScout.id
);
assert(scoutAfter?.remainingMinutes === 40, 'a halted scout does not gain the 5 minutes');
const reliefAfter = frozenTick.board.find(
  (assignment) => assignment.taskId === 'step_farther_off'
);
assert(reliefAfter?.remainingMinutes === 15, 'five minutes leave 15 on the bowel trip');

const lunch = planSelfRelief({
  units: [withNeeds(clone('unit_amberyl'), 0.8, 0.2)],
  board: [],
  hour: 12,
});
assert(lunch.assignments.length === 1, 'lunch lets a moderate need go');
assert(lunch.lines.length === 0, 'lunch is not a march halt');

const lodger = withNeeds(clone('unit_amberyl'), 0.8, 0.2);
const tavern = createAssignment({
  taskId: 'tavern_supper',
  label: 'Tavern',
  participantIds: [lodger.id],
  totalMinutes: 60,
  plan: emptyEffectPlan(),
});
const lodging = planSelfRelief({
  units: [lodger],
  board: [tavern],
  hour: 14,
});
assert(lodging.assignments.length === 1, 'a tavern table is not the march');

const already = createAssignment({
  taskId: 'relieve_self',
  label: 'Step away',
  participantIds: [lodger.id],
  totalMinutes: 10,
  plan: emptyEffectPlan(),
});
const second = planSelfRelief({
  units: [withNeeds(lodger, 0.95, 0.95)],
  board: [already],
  hour: 12,
});
assert(second.assignments.length === 0, 'an open trip is not queued twice');

const bothNeeds = planSelfRelief({
  units: [withNeeds(clone('unit_amberyl'), 0.8, 0.8)],
  board: [],
  hour: 12,
});
assert(bothNeeds.assignments.length === 1, 'both needs are one trip');
assert(bothNeeds.assignments[0].taskId === 'step_farther_off', 'both needs step farther off');
assert(
  bothNeeds.assignments[0].plan.completion.mutations.some(
    (mut) => mut.type === 'emptyBowel' && mut.alsoBladder === true
  ),
  'the longer trip also empties the bladder'
);

const bladderOnly = planSelfRelief({
  units: [withNeeds(clone('unit_amberyl'), 0.8, 0.2)],
  board: [],
  hour: 17,
});
assert(bladderOnly.assignments[0]?.taskId === 'relieve_self', 'bladder alone is the short trip');
assert(
  bladderOnly.assignments[0]?.totalMinutes === 10,
  'a woman keeps a 10-minute bladder trip'
);
const maleBladder = planSelfRelief({
  units: [withNeeds(clone('unit_sain'), 0.93, 0.2)],
  board: [],
  hour: 12,
});
assert(
  maleBladder.assignments[0]?.totalMinutes === 5,
  'a man finishes bladder relief in 5 minutes'
);
let maleTrip = maleBladder.assignments[0];
let maleUnit = withNeeds(clone('unit_sain'), 0.93, 0.2);
const maleTick = progressTaskBoard(
  [maleTrip],
  { unitsById: { [maleUnit.id]: maleUnit }, relationships: {} },
  5
);
assert(
  maleTick.log.some((line) => line.includes('steps away and relieves themself')),
  'one step finishes a man'
);
assert(
  (maleTick.state.unitsById[maleUnit.id] ? bladderFillAny(maleTick.state.unitsById[maleUnit.id]) : 1) <
    0.15,
  'a man is empty after 5 minutes'
);

const combat = planSelfRelief({
  units: [withNeeds(clone('unit_amberyl'), 0.99, 0.99)],
  board: [],
  hour: 12,
  combat: true,
});
assert(combat.assignments.length === 0, 'combat schedules nothing');

let bladderTrip = planSelfRelief({
  units: [withNeeds(clone('unit_amberyl'), 0.93, 0.2)],
  board: [],
  hour: 12,
}).assignments[0];
let bladderUnit = withNeeds(clone('unit_amberyl'), 0.93, 0.2);
let bladderLog: string[] = [];
for (let step = 0; step < 2; step++) {
  const tick = progressTaskBoard(
    [bladderTrip],
    { unitsById: { [bladderUnit.id]: bladderUnit }, relationships: {} },
    5
  );
  bladderTrip = tick.board[0] ?? bladderTrip;
  bladderUnit = tick.state.unitsById[bladderUnit.id] ?? bladderUnit;
  bladderLog.push(...tick.log);
}
assert(
  bladderLog.some((line) => line.includes('steps away and relieves themself')),
  'the tenth minute finishes the bladder trip'
);
assert(bladderFillAny(bladderUnit) < 0.15, 'the bladder trip empties');

let bowelTrip = planSelfRelief({
  units: [withNeeds(clone('unit_amberyl'), 0.2, 0.93)],
  board: [],
  hour: 12,
}).assignments[0];
let bowelUnit = withNeeds(clone('unit_amberyl'), 0.2, 0.93);
let bowelLog: string[] = [];
for (let step = 0; step < 4; step++) {
  const tick = progressTaskBoard(
    [bowelTrip],
    { unitsById: { [bowelUnit.id]: bowelUnit }, relationships: {} },
    5
  );
  bowelTrip = tick.board[0] ?? bowelTrip;
  bowelUnit = tick.state.unitsById[bowelUnit.id] ?? bowelUnit;
  bowelLog.push(...tick.log);
}
assert(
  bowelLog.some((line) => line.includes('steps farther off')),
  'the twentieth minute finishes the bowel trip'
);
assert(Math.abs(bowelFillFor(bowelUnit) - 0.06) < 1e-9, 'the bowel trip leaves 0.06');

console.log('smokeSelfRelief: ok');

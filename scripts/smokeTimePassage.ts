/**
 * Zoomed scenes settle up to the next 5 minutes.
 * Combat turns still add 30 seconds, once per resolved turn.
 *
 * Usage: npx tsx scripts/smokeTimePassage.ts
 */

import { createDefaultWorldWeather } from '../src/utils/world/advanceWeather.ts';
import {
  beginCombat,
  markRouted,
  resolveCombatTurn,
  spendCombatAction,
} from '../src/utils/world/combatClock.ts';
import {
  closeZoomed,
  openZoomed,
  spendZoomed,
  zoomedSettlementSeconds,
} from '../src/utils/world/zoomedTime.ts';
import { formatNotice, formatSpentSpan } from '../src/utils/world/timeNotice.ts';
import {
  advanceElapsed,
  advanceWorldClock,
  passageSlices,
  worldSecondsFromWeather,
} from '../src/utils/world/worldClock.ts';

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}

const weather = createDefaultWorldWeather();
const start = worldSecondsFromWeather(weather.dayIndex, weather.hour);
assert(start === 50400, `default seconds ${start}`);

assert(zoomedSettlementSeconds(0) === 0, 'nothing spent settles nothing');
assert(zoomedSettlementSeconds(1) === 300, 'one second rounds up to 5 min');
assert(zoomedSettlementSeconds(60) === 300, 'one minute rounds up to 5 min');
assert(zoomedSettlementSeconds(90) === 300, '90 seconds settles 5 min');
assert(zoomedSettlementSeconds(300) === 300, 'an exact 5 min stays 5');
assert(zoomedSettlementSeconds(397) === 600, '6 min 37 s settles 10 min');
assert(formatSpentSpan(397) === '6 min 37 s', `span ${formatSpentSpan(397)}`);
assert(formatSpentSpan(60) === '1 min', 'exact minutes drop the seconds');
assert(formatSpentSpan(300) === '5 min', 'five minutes');

const one = spendZoomed(
  openZoomed({ layer: 'lewd', budgetMinutes: 10, atSeconds: start }),
  1
);
assert(one.session.spentSeconds === 1 && !one.exhausted, 'one second inside a zoom is legal');

let grainThrew = false;
try {
  advanceWorldClock(weather, start, 10);
} catch {
  grainThrew = true;
}
assert(grainThrew, 'a 10 second overworld step is illegal');

const elapsed = advanceElapsed(weather, start, 1, { rng: () => 0 });
assert(elapsed.worldSeconds === start + 1, `elapsed 1s, got ${elapsed.worldSeconds - start}`);
const ten = advanceElapsed(weather, start, 10, { rng: () => 0 });
assert(ten.worldSeconds === start + 10, 'elapsed may be 10 seconds');

assert(passageSlices(90).join(',') === '30,30,30', `slices 90 ${passageSlices(90)}`);
assert(passageSlices(61).join(',') === '30,30,1', `slices 61 ${passageSlices(61)}`);
assert(passageSlices(600).join(',') === '300,300', 'ten minutes is two steps');

const spent90 = spendZoomed(
  openZoomed({ layer: 'social', budgetMinutes: 10, atSeconds: start }),
  90
);
const closed90 = closeZoomed(spent90.session, 'player');
assert(closed90.elapsedSeconds === 90, 'elapsed stays the spent seconds');
assert(closed90.settlementSeconds === 300, '90 seconds of scene settles 300');
assert(
  closed90.notices.at(-1)?.text.includes('1 min 30 s') &&
    closed90.notices.at(-1)?.text.includes('5 min') &&
    closed90.notices.at(-1)?.text.includes('Amberyl steps back.'),
  `close line ${closed90.notices.at(-1)?.text}`
);

const long = openZoomed({ layer: 'social', budgetMinutes: 10, atSeconds: start });
const spentLong = spendZoomed(long, 397);
const closedLong = closeZoomed(spentLong.session, 'player');
assert(closedLong.settlementSeconds === 600, '397 seconds settles 600');
let moved = { weather, worldSeconds: start };
for (const slice of passageSlices(closedLong.settlementSeconds)) {
  moved = advanceWorldClock(moved.weather, moved.worldSeconds, slice, { rng: () => 0 });
}
assert(moved.worldSeconds === start + 600, `catch-up adds 600, got ${moved.worldSeconds - start}`);

const minute = openZoomed({ layer: 'social', budgetMinutes: 1, atSeconds: start });
const filled = spendZoomed(minute, 60);
assert(filled.exhausted, 'a full minute budget is exhausted');
const budgetClose = closeZoomed(filled.session, 'budget');
assert(budgetClose.settlementSeconds === 300, 'a full minute still settles 5');
assert(
  budgetClose.notices.at(-1)?.voice === 'narration' &&
    budgetClose.notices.at(-1)?.text.startsWith('The scene uses its budget.'),
  'budget close names the budget'
);
assert(
  formatNotice({ voice: 'amberyl', text: 'the fire has burned lower' }) ===
    'Amberyl notices: the fire has burned lower',
  'amberyl notices are prefixed'
);

let overspent = false;
try {
  spendZoomed(openZoomed({ layer: 'social', budgetMinutes: 1, atSeconds: start }), 61);
} catch {
  overspent = true;
}
assert(overspent, 'a zoom cannot spend past its budget');

const quiet = closeZoomed(
  openZoomed({ layer: 'social', budgetMinutes: 10, atSeconds: start }),
  'player'
);
assert(quiet.settlementSeconds === 0, 'closing before any spend adds nothing');
assert(quiet.notices.at(-1)?.text.includes('No time has passed.'), 'zero close says so');

let session = beginCombat({ combatantIds: ['unit_a', 'unit_b', 'unit_a'], openedAt: start });
assert(session.combatantIds.length === 2, 'combatants are unique');
assert(session.budgets.unit_a === 30 && session.budgets.unit_b === 30, 'each opens with 30s');
const swing = spendCombatAction(session, 'unit_a', 4);
const cast = spendCombatAction(swing.session, 'unit_b', 11);
assert(swing.ok && cast.ok, 'both actions fit the same turn');
assert(cast.session.budgets.unit_a === 26 && cast.session.budgets.unit_b === 19, 'budgets spend apart');
const refused = spendCombatAction(cast.session, 'unit_a', 27);
assert(!refused.ok && refused.session.budgets.unit_a === 26, 'an action cannot exceed its budget');
const stranger = spendCombatAction(cast.session, 'unit_c', 1);
assert(!stranger.ok, 'a bystander has no action time');

const resolved = resolveCombatTurn(cast.session, weather, start, { rng: () => 0 });
assert(resolved.worldSeconds === start + 30, `one turn adds 30, got ${resolved.worldSeconds - start}`);
assert(resolved.session.turnsResolved === 1, 'one resolve counts one turn');
assert(resolved.session.ended === 'ongoing', 'no limit keeps the battle open');
assert(
  resolved.session.budgets.unit_a === 30 && resolved.session.budgets.unit_b === 30,
  'the next turn refills both budgets'
);

const routed = markRouted(resolved.session);
const afterRout = resolveCombatTurn(
  routed,
  resolved.weather,
  resolved.worldSeconds,
  { rng: () => 0 }
);
assert(afterRout.worldSeconds === resolved.worldSeconds, 'a rout adds no turn');
assert(afterRout.session.turnsResolved === 1 && afterRout.session.ended === 'routed', 'rout sticks');
assert(markRouted(afterRout.session).ended === 'routed', 'a second rout is a no-op');

let limited = beginCombat({
  combatantIds: ['unit_a'],
  openedAt: start,
  limitSeconds: 60,
});
const first = resolveCombatTurn(limited, weather, start, { rng: () => 0 });
assert(first.session.ended === 'ongoing', '30s of a 60s limit is still open');
const second = resolveCombatTurn(first.session, first.weather, first.worldSeconds, {
  rng: () => 0,
});
assert(second.session.ended === 'time', 'the turn that reaches the limit ends the battle');
assert(second.worldSeconds === start + 60, 'two turns are 60 seconds');
assert(second.session.turnsResolved === 2, 'the limit turn still counts');
const third = resolveCombatTurn(second.session, second.weather, second.worldSeconds, {
  rng: () => 0,
});
assert(third.worldSeconds === second.worldSeconds, 'a finished battle does not keep the clock');

const offset = commitOffset(start);
assert(offset % 300 === 30, 'combat leaves the clock off the 5-minute grid');
assert(zoomedSettlementSeconds(60) === 300, 'a later zoom adds a quantum, it does not snap the clock');

let emptyThrew = false;
try {
  beginCombat({ combatantIds: [], openedAt: start });
} catch {
  emptyThrew = true;
}
assert(emptyThrew, 'a battle needs a combatant');

function commitOffset(from: number): number {
  return resolveCombatTurn(
    beginCombat({ combatantIds: ['unit_a'], openedAt: from }),
    weather,
    from,
    { rng: () => 0 }
  ).worldSeconds;
}

console.log('smokeTimePassage: ok');

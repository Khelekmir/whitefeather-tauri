/**
 * Smoke: mid-combat lewd session create → advance → pause → resume → break.
 * Run: npx tsx scripts/smokeCombatLewdSession.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import {
  advanceCombatLewdBeat,
  breakCombatLewdSession,
  createCombatLewdSession,
  formatCombatLewdSessionSummary,
  pauseCombatLewdSession,
  resumeCombatLewdSession,
  sessionMatchesPair,
} from '../src/utils/combat/combatLewdSession.ts';
import {
  beginForcePostureAttempt,
  resolveForcePostureAccommodate,
} from '../src/utils/combat/forcePosture.ts';
import { buildSubdueHold } from '../src/utils/combat/subdueHold.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}

const amb = fighter('unit_amberyl');
const sain = fighter('unit_sain');
const hold = buildSubdueHold(sain, amb, 'chest');
const attempt = beginForcePostureAttempt({
  aggressor: sain,
  victim: amb,
  aggressorSide: 'right',
  victimSide: 'left',
  intent: 'kneelingOral',
  hold,
});
const resolve = resolveForcePostureAccommodate(attempt);
assert(resolve.handoffLewd, 'resolve seeds session');

console.log('— create —');
let session = createCombatLewdSession({ attempt, resolve });
assert(session.phase === 'active', 'active');
assert(session.posture === 'kneeling', 'kneeling posture');
assert(session.victimArousal.posture === 'kneeling', 'victim posture');
assert(sessionMatchesPair(session, 'unit_sain', 'unit_amberyl'), 'pair');
assert(COMBAT_TUNING.combatLewd.beatCostSeconds > 0, 'tuning');

console.log('— advance within budget —');
let remaining = 10;
const a1 = advanceCombatLewdBeat({ session, remainingSeconds: remaining });
session = a1.session;
remaining = a1.remainingSeconds;
assert(session.beatIndex === 1, 'beat 1');
assert(!a1.turnDepleted, 'not depleted yet');
assert(
  Math.abs(remaining - (10 - COMBAT_TUNING.combatLewd.beatCostSeconds)) < 0.02,
  `T ${remaining}`
);
assert(session.victimArousal.arousal > 0, 'victim A up');
assert(session.willToResist < attempt.willToResist, 'will decay');

console.log('— spend down to pause —');
while (session.phase === 'active' && remaining > 0) {
  const step = advanceCombatLewdBeat({ session, remainingSeconds: remaining });
  session = step.session;
  remaining = step.remainingSeconds;
}
assert(session.phase === 'paused', `paused got ${session.phase}`);
assert(remaining <= 0.001, 'T empty');
assert(session.totalSecondsInAct >= 9.9, 'spent ~full turn');

console.log('— resume next turn —');
session = resumeCombatLewdSession(session);
assert(session.phase === 'active', 'resumed active');
assert(session.secondsSpentThisTurn === 0, 'turn spend reset');
const priorBeats = session.beatIndex;
const priorTotal = session.totalSecondsInAct;
const a2 = advanceCombatLewdBeat({
  session,
  remainingSeconds: 5,
});
session = a2.session;
assert(session.beatIndex === priorBeats + 1, 'beat continues');
assert(session.totalSecondsInAct > priorTotal, 'total accumulates');

console.log('— manual pause + break —');
session = pauseCombatLewdSession(session, 'lab end turn');
assert(session.phase === 'paused', 'manual pause');
session = breakCombatLewdSession(session, 'victim escaped');
assert(session.phase === 'broken', 'broken');
const blocked = advanceCombatLewdBeat({
  session,
  remainingSeconds: 5,
});
assert(blocked.secondsCharged === 0, 'no advance when broken');

console.log(formatCombatLewdSessionSummary(session));
console.log('smokeCombatLewdSession OK');

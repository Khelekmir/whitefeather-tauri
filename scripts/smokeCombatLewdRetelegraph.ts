/**
 * Smoke: long Touch/Penetrate splits at retelegraph mark → victim re-check → finish.
 * Run: npx tsx scripts/smokeCombatLewdRetelegraph.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import type { CombatLewdPendingIntent } from '../src/data/combat/combatLewdActions.ts';
import {
  clearCombatLewdPending,
  createCombatLewdSession,
  formatCombatLewdSessionSummary,
  isCombatLewdActContinuation,
  pauseCombatLewdSession,
  resumeCombatLewdSession,
  telegraphCombatLewdIntent,
} from '../src/utils/combat/combatLewdSession.ts';
import { resolveCombatLewdAccommodate } from '../src/utils/combat/combatLewdResolve.ts';
import {
  beginForcePostureAttempt,
  resolveForcePostureAccommodate,
} from '../src/utils/combat/forcePosture.ts';
import { buildSubdueHold } from '../src/utils/combat/subdueHold.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';
import { listVictimOptionAvailability } from '../src/utils/combat/combatLewdVictimResolve.ts';
import type { BondSnapshot } from '../src/utils/lewd/intimacyBond.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}

const bond: BondSnapshot = {
  trust: 70,
  affection: 65,
  desire: 40,
  familiarity: 50,
  respect: 55,
  warmth: 50,
  desireHeat: 20,
  hurt: 0,
  irritation: 0,
  suspicion: 0,
  guilt: 0,
};

const amb = fighter('unit_amberyl');
const sain = fighter('unit_sain');
const hold = buildSubdueHold(sain, amb, 'chest');
const attempt = beginForcePostureAttempt({
  aggressor: sain,
  victim: amb,
  aggressorSide: 'right',
  victimSide: 'left',
  intent: 'standingPinFront',
  hold,
});
const resolve = resolveForcePostureAccommodate(attempt);
assert(resolve.handoffLewd, 'handoff');

const t = COMBAT_TUNING.combatLewd;
assert(t.shortActMaxSeconds < 10, 'short max');
assert(t.retelegraphFraction > 0 && t.retelegraphFraction < 1, 'frac');

const longTouch: CombatLewdPendingIntent = {
  family: 'touch',
  tool: 'hands',
  actionId: 'stroke',
  label: 'Stroke',
  intensity: 5,
  durationSeconds: 10,
  costSeconds: 10,
};

console.log('— telegraph long touch sets re-check mark —');
let session = createCombatLewdSession({ attempt, resolve, victim: amb });
session = telegraphCombatLewdIntent(session, longTouch);
const mark = session.retelegraphAtSeconds!;
assert(mark != null, 'mark set');
assert(
  Math.abs(mark - 10 * t.retelegraphFraction) < 0.02,
  `mark ${mark}`
);
assert(session.actOriginalDurationSeconds === 10, 'original dur');
assert(!session.actContinuation, 'not continuation yet');

console.log('— first accommodate → re-telegraph —');
const first = resolveCombatLewdAccommodate({
  session,
  aggressor: sain,
  victim: amb,
  remainingSeconds: 10,
});
assert(first.retelegraphed, 'retelegraphed');
assert(first.session.beatPhase === 'telegraph', 'still telegraph');
assert(isCombatLewdActContinuation(first.session), 'continuation');
assert(first.session.retelegraphAtSeconds == null, 'mark cleared');
const pending = first.session.pendingIntent;
assert(pending?.family === 'touch', 'touch pending');
assert(
  pending &&
    pending.family === 'touch' &&
    Math.abs(pending.durationSeconds - (10 - mark)) < 0.05,
  `remaining ${pending && pending.family === 'touch' ? pending.durationSeconds : '?'}`
);
assert(first.secondsCharged >= mark - 0.05, `charged ${first.secondsCharged}`);
assert(first.session.victimArousal.arousal > 0, 'partial arousal');
const a1 = first.session.victimArousal.arousal;

const opts = listVictimOptionAvailability({
  session: first.session,
  victim: amb,
  bond,
  aggressorBerserk: false,
});
assert(opts.find((o) => o.id === 'struggle')?.available, 'struggle at re-check');
assert(opts.find((o) => o.id === 'accommodate')?.available, 'accommodate at re-check');
assert(opts.find((o) => o.id === 'resist')?.available, 'resist touch at re-check');

console.log('— pause/resume preserves mid-act —');
let paused = pauseCombatLewdSession(first.session, 'lab end turn');
assert(paused.phase === 'paused', 'paused');
assert(paused.pendingIntent?.family === 'touch', 'pending kept');
assert(paused.actContinuation, 'continuation kept');
const resumed = resumeCombatLewdSession(paused);
assert(resumed.phase === 'active', 'active');
assert(resumed.beatPhase === 'telegraph', 'telegraph again');
assert(isCombatLewdActContinuation(resumed), 'still continuation');

console.log('— second accommodate finishes —');
const second = resolveCombatLewdAccommodate({
  session: resumed,
  aggressor: sain,
  victim: amb,
  remainingSeconds: first.remainingSeconds,
});
assert(!second.retelegraphed, 'no second split');
assert(second.session.beatPhase === 'idle', 'idle');
assert(second.session.pendingIntent === null, 'cleared');
assert(!second.session.actContinuation, 'continuation cleared');
assert(
  second.session.victimArousal.arousal > a1,
  `arousal ${a1} → ${second.session.victimArousal.arousal}`
);
assert(
  second.session.victimArousal.arousal > 5,
  `encounter meters A=${second.session.victimArousal.arousal}`
);

console.log('— short touch does not split —');
session = createCombatLewdSession({ attempt, resolve, victim: amb });
const shortTouch: CombatLewdPendingIntent = {
  family: 'touch',
  tool: 'hands',
  actionId: 'stroke',
  label: 'Stroke',
  intensity: 4,
  durationSeconds: 3,
  costSeconds: 3,
};
session = telegraphCombatLewdIntent(session, shortTouch);
assert(session.retelegraphAtSeconds == null, 'no mark on short');
const short = resolveCombatLewdAccommodate({
  session,
  aggressor: sain,
  victim: amb,
  remainingSeconds: 10,
});
assert(!short.retelegraphed, 'no retelegraph');
assert(short.session.pendingIntent === null, 'done');

console.log('— long penetrate splits —');
session = createCombatLewdSession({ attempt, resolve, victim: amb });
const longPen: CombatLewdPendingIntent = {
  family: 'penetrate',
  mode: 'vaginal',
  label: 'Vaginal',
  intensity: 6,
  durationSeconds: 10,
  costSeconds: 10,
};
session = telegraphCombatLewdIntent(session, longPen);
const pen = resolveCombatLewdAccommodate({
  session,
  aggressor: sain,
  victim: amb,
  remainingSeconds: 10,
});
assert(pen.retelegraphed, 'pen retelegraph');
assert(pen.session.pendingIntent?.family === 'penetrate', 'pen pending');

console.log('— turn budget partial first half surfaces mid-act check ETA —');
session = createCombatLewdSession({ attempt, resolve, victim: amb });
session = telegraphCombatLewdIntent(session, longTouch);
const partialMark = session.retelegraphAtSeconds!;
assert(partialMark > 1.5, `mark ${partialMark}`);
const partial = resolveCombatLewdAccommodate({
  session,
  aggressor: sain,
  victim: amb,
  remainingSeconds: 1.2, // spend before re-check mark
});
assert(partial.session.phase === 'paused', 'paused on partial');
assert(!partial.retelegraphed, 'not full retelegraph');
assert(!partial.session.actContinuation, 'not mid-act check yet');
assert(
  (partial.session.retelegraphAtSeconds ?? 0) > 0,
  'ETA to mid-act check kept'
);
const summary = formatCombatLewdSessionSummary(partial.session);
assert(
  /to mid-act check/.test(summary),
  `summary shows ETA: ${summary}`
);

console.log('— clear pending mid-act discards continuation —');
const abandoned = clearCombatLewdPending(partial.session);
assert(abandoned.pendingIntent === null, 'cleared');
assert(abandoned.retelegraphAtSeconds == null, 'mark cleared');
assert(!abandoned.actContinuation, 'continuation cleared');

console.log('smokeCombatLewdRetelegraph OK');

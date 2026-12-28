/**
 * Smoke: victim telegraph timeout helpers → Do nothing resolve (not Accommodate).
 * Run: npx tsx scripts/smokeCombatLewdTimeout.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import type { CombatLewdPendingIntent } from '../src/data/combat/combatLewdActions.ts';
import {
  createCombatLewdSession,
  telegraphCombatLewdIntent,
} from '../src/utils/combat/combatLewdSession.ts';
import {
  beginForcePostureAttempt,
  resolveForcePostureAccommodate,
} from '../src/utils/combat/forcePosture.ts';
import { buildSubdueHold } from '../src/utils/combat/subdueHold.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';
import {
  pickDoNothingFlavor,
  resolveVictimDoNothing,
  victimTelegraphTimeoutSeconds,
} from '../src/utils/combat/combatLewdVictimResolve.ts';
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

const t = COMBAT_TUNING.combatLewd;
assert(t.victimTelegraphTimeoutBaseSeconds > 0, 'base timeout');
assert(
  t.victimTelegraphTimeoutMinSeconds < t.victimTelegraphTimeoutMaxSeconds,
  'timeout clamp'
);

console.log('— timeout window scales with will / fear —');
let session = createCombatLewdSession({ attempt, resolve, victim: amb });
const baseWin = victimTelegraphTimeoutSeconds({ session, victim: amb });
assert(
  baseWin >= t.victimTelegraphTimeoutMinSeconds &&
    baseWin <= t.victimTelegraphTimeoutMaxSeconds,
  `win ${baseWin}`
);
const highWill = victimTelegraphTimeoutSeconds({
  session: { ...session, willToResist: 1 },
  victim: amb,
});
const lowWill = victimTelegraphTimeoutSeconds({
  session: { ...session, willToResist: 0.05 },
  victim: amb,
});
assert(highWill >= lowWill, `will scale ${lowWill} → ${highWill}`);

console.log('— flavor always picks —');
const flavor = pickDoNothingFlavor({ session, victim: amb });
assert(
  flavor === 'exhausted' || flavor === 'afraid' || flavor === 'lostWill',
  `flavor ${flavor}`
);

console.log('— timeout resolve is Do nothing path —');
const hit: CombatLewdPendingIntent = {
  family: 'hit',
  hitKind: 'slap',
  target: 'face',
  targetLabel: 'Face',
  label: 'Slap → Face',
  costSeconds: 1.2,
  disorienting: true,
  dealsWound: false,
};
session = telegraphCombatLewdIntent(session, hit);
const beforeA = session.victimArousal.arousal;
const result = resolveVictimDoNothing({
  session,
  victim: amb,
  aggressor: sain,
  remainingSeconds: 10,
  flavor: 'afraid',
  timedOut: true,
  bond,
  aggressorBerserk: false,
});
assert(result.session.pendingIntent === null, 'cleared');
assert(result.session.beatPhase === 'idle', 'idle');
assert(
  result.session.narrativeFacts.some((f) =>
    /lets the moment pass/.test(f.text)
  ),
  'timeout prose'
);
assert(
  !result.session.narrativeFacts.some((f) =>
    /Trusted accommodate/.test(f.text)
  ),
  'not trusted accommodate bump'
);
// Hit still lands via do-nothing → accommodate resolve (untrusted)
assert(result.secondsCharged > 0, 'T spent');
assert(
  result.log.some((l) => /resolve|Hit|slap/i.test(l)) ||
    result.session.lastBeatLabel?.includes('Slap'),
  'hit resolved'
);

console.log('— mid-act timeout keeps retelegraph path —');
session = createCombatLewdSession({ attempt, resolve, victim: amb });
const longTouch: CombatLewdPendingIntent = {
  family: 'touch',
  tool: 'hands',
  actionId: 'rubMons',
  label: 'Rub mons',
  intensity: 5,
  durationSeconds: 10,
  costSeconds: 10,
};
session = telegraphCombatLewdIntent(session, longTouch);
const mid = resolveVictimDoNothing({
  session,
  victim: amb,
  aggressor: sain,
  remainingSeconds: 10,
  flavor: 'lostWill',
  timedOut: true,
  bond,
});
assert(mid.retelegraphed, 'timeout on long touch still retelegraphs');
assert(mid.session.actContinuation, 'continuation');
assert(
  mid.session.narrativeFacts.some((f) => /lets the moment pass/.test(f.text)),
  'timeout prose mid'
);
assert(mid.session.victimArousal.arousal > beforeA, 'meters moved');

console.log('smokeCombatLewdTimeout OK');

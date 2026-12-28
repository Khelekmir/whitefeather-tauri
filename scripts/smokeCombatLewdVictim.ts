/**
 * Smoke: combat-lewd victim will/fear options — defend, attack, struggle meter,
 * resist strip×3, accommodate trusted arousal, trusted-berserk soft fear.
 * Run: npx tsx scripts/smokeCombatLewdVictim.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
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
  applyStruggleQteResult,
  listVictimOptionAvailability,
  resolveVictimAccommodate,
  resolveVictimDefend,
  resolveVictimResist,
  struggleEscapeDelta01,
} from '../src/utils/combat/combatLewdVictimResolve.ts';
import {
  deriveWillToResist,
  isTrustedBond,
  trustedBerserkFearMult,
} from '../src/utils/combat/combatLewdWill.ts';
import { readEmotion } from '../src/utils/social/emotionState.ts';
import type { BondSnapshot } from '../src/utils/lewd/intimacyBond.ts';
import type { CombatLewdPendingIntent } from '../src/data/combat/combatLewdActions.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}

const trustedBond: BondSnapshot = {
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

const coldBond: BondSnapshot = {
  trust: 10,
  affection: 5,
  desire: 0,
  familiarity: 5,
  respect: 20,
  warmth: 0,
  desireHeat: 0,
  hurt: 20,
  irritation: 30,
  suspicion: 40,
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

console.log('— will derive + trusted soft fear —');
const will = deriveWillToResist({ victim: amb, intent: 'standingPinFront' });
assert(will > 0.05 && will <= 1, `will ${will}`);
assert(isTrustedBond(trustedBond), 'trusted');
assert(
  trustedBerserkFearMult({ aggressorBerserk: true, bond: trustedBond }) < 1,
  'soft fear'
);
assert(
  trustedBerserkFearMult({ aggressorBerserk: true, bond: coldBond }) === 1,
  'cold full fear'
);

console.log('— session + telegraph hit —');
let session = createCombatLewdSession({
  attempt,
  resolve,
  victim: amb,
});
assert(session.escapeProgress01 === COMBAT_TUNING.combatLewd.escapeStart01, 'escape start');
const hitIntent: CombatLewdPendingIntent = {
  family: 'hit',
  hitKind: 'slap',
  target: 'face',
  targetLabel: 'Face',
  label: 'Slap → Face',
  costSeconds: 1.2,
  disorienting: true,
  dealsWound: false,
};
session = telegraphCombatLewdIntent(session, hitIntent);

console.log('— availability matrix —');
const optsTrusted = listVictimOptionAvailability({
  session,
  victim: amb,
  bond: trustedBond,
  aggressorBerserk: true,
});
assert(optsTrusted.find((o) => o.id === 'defend')?.available, 'defend vs hit');
assert(optsTrusted.find((o) => o.id === 'attack')?.available, 'attack with will');
assert(optsTrusted.find((o) => o.id === 'struggle')?.available, 'struggle');
assert(optsTrusted.find((o) => o.id === 'accommodate')?.available, 'trusted accommodate');
assert(optsTrusted.find((o) => o.id === 'influence')?.available, 'berserk friend influence');
assert(!optsTrusted.find((o) => o.id === 'resist')?.available, 'resist not vs hit');

const optsCold = listVictimOptionAvailability({
  session,
  victim: amb,
  bond: coldBond,
  aggressorBerserk: false,
});
assert(!optsCold.find((o) => o.id === 'accommodate')?.available, 'cold no accommodate yet');

console.log('— ward requests directional shield QTE —');
const defOk = resolveVictimDefend({
  session,
  victim: amb,
  aggressor: sain,
  defendId: 'wardOffBlow',
  bond: trustedBond,
  aggressorBerserk: true,
  remainingSeconds: 10,
  rng: () => 0,
});
assert(defOk.needsHitDefendQte, 'needs shield QTE');
assert(defOk.needsHitDefendQte?.presentation === 'directional', 'ward directional');
assert(defOk.needsHitDefendQte?.mitigationTier === 'ward', 'ward tier');
assert(defOk.needsHitDefendQte?.flinchOnMiss, 'ward flinch');
assert(!defOk.continueHit, 'wait for QTE');
assert(defOk.session.pendingIntent != null, 'pending until QTE resolves');

console.log('— facing cover requests easy square QTE —');
const coverSq = resolveVictimDefend({
  session,
  victim: amb,
  aggressor: sain,
  defendId: 'cover',
  coverZone: 'face',
  bond: trustedBond,
  aggressorBerserk: true,
  remainingSeconds: 10,
  rng: () => 0,
});
assert(coverSq.needsHitDefendQte?.presentation === 'square', 'cover square');
assert(coverSq.needsHitDefendQte?.mitigationTier === 'cover', 'cover tier');
assert(!coverSq.needsHitDefendQte?.flinchOnMiss, 'cover no flinch');

console.log('— brace softens hit mitigation flags —');
session = telegraphCombatLewdIntent(
  { ...session, beatPhase: 'idle', pendingIntent: null },
  hitIntent
);
const braced = resolveVictimDefend({
  session,
  victim: amb,
  aggressor: sain,
  defendId: 'brace',
  bond: trustedBond,
  aggressorBerserk: false,
  remainingSeconds: 10,
});
assert(braced.continueHit, 'brace lets hit land');
assert(
  (braced.hitMitigation?.fearMult ?? 1) < 1 &&
    (braced.hitMitigation?.willLossMult ?? 1) < 1,
  'brace mitigation'
);

console.log('— twist away requests QTE —');
session = telegraphCombatLewdIntent(
  { ...session, beatPhase: 'idle', pendingIntent: null },
  hitIntent
);
const twist = resolveVictimDefend({
  session,
  victim: amb,
  aggressor: sain,
  defendId: 'twistAway',
  bond: trustedBond,
  aggressorBerserk: false,
  remainingSeconds: 10,
});
assert(twist.needsTwistQte, 'needs twist QTE');
assert(!twist.continueHit, 'wait for QTE');

console.log('— struggle meter + lockout —');
session = telegraphCombatLewdIntent(
  {
    ...createCombatLewdSession({ attempt, resolve, victim: amb }),
  },
  hitIntent
);
assert(COMBAT_TUNING.combatLewd.struggleBeats === 3, '3 struggle arrows');
const zero = applyStruggleQteResult({
  session,
  victim: amb,
  aggressor: sain,
  hitCount: 0,
  totalBeats: 3,
  remainingSeconds: 10,
  bond: coldBond,
  aggressorBerserk: false,
});
// 0/3 → −15pp from 50% → 35%
assert(
  Math.abs(zero.session.escapeProgress01 - 0.35) < 0.001,
  `escape dropped to 35% got ${zero.session.escapeProgress01}`
);
// Force to zero with another bad struggle from low progress
let s2 = {
  ...zero.session,
  escapeProgress01: 0.05,
  beatPhase: 'telegraph' as const,
  pendingIntent: hitIntent,
};
const locked = applyStruggleQteResult({
  session: s2,
  victim: amb,
  aggressor: sain,
  hitCount: 0,
  totalBeats: 3,
  remainingSeconds: 8,
  bond: coldBond,
  aggressorBerserk: false,
});
assert(locked.lockedOut || locked.session.escapeProgress01 <= 0, 'lockout path');
assert(locked.session.struggleLockoutSeconds > 0, 'lockout seconds');
assert(
  locked.session.willToResist < s2.willToResist,
  'will hit on zero'
);

const escape = applyStruggleQteResult({
  session: {
    ...createCombatLewdSession({ attempt, resolve, victim: amb }),
    escapeProgress01: 0.9,
    beatPhase: 'telegraph',
    pendingIntent: hitIntent,
  },
  victim: amb,
  aggressor: sain,
  hitCount: 3,
  totalBeats: 3,
  remainingSeconds: 10,
  bond: coldBond,
  aggressorBerserk: false,
});
assert(escape.escaped, 'escaped');
assert(escape.session.phase === 'broken', 'broken session');

console.log('— struggle escape ±5% + strip +1 success —');
{
  const nudge = COMBAT_TUNING.combatLewd.escapeNudgePerBeat;
  assert(nudge === 0.05, '5% nudge');
  assert(
    Math.abs(struggleEscapeDelta01({ hitCount: 0, totalBeats: 3, pendingStrip: false }) + 0.15) < 1e-9,
    '3 miss = −15%'
  );
  assert(
    Math.abs(struggleEscapeDelta01({ hitCount: 0, totalBeats: 3, pendingStrip: true }) + 0.05) < 1e-9,
    '0/3 strip → 1/3 = −5%'
  );
  assert(
    Math.abs(struggleEscapeDelta01({ hitCount: 1, totalBeats: 3, pendingStrip: true }) - 0.05) < 1e-9,
    '1/3 strip → 2/3 = +5%'
  );
  assert(
    Math.abs(struggleEscapeDelta01({ hitCount: 2, totalBeats: 3, pendingStrip: true }) - 0.15) < 1e-9,
    '2/3 strip → 3/3 = +15%'
  );
  assert(
    Math.abs(struggleEscapeDelta01({ hitCount: 3, totalBeats: 3, pendingStrip: true }) - 0.2) < 1e-9,
    '3/3 strip → 4/3 = +20%'
  );
  assert(
    Math.abs(struggleEscapeDelta01({ hitCount: 3, totalBeats: 3, pendingStrip: false }) - 0.15) < 1e-9,
    '3 hit plain = +15%'
  );
}

console.log('— struggle during strip still peels —');
{
  const stripVictim = fighter('unit_amberyl');
  const shirtId = stripVictim.unit.equipment?.shirt;
  assert(shirtId, 'shirt for struggle-strip');
  let stripSess = createCombatLewdSession({
    attempt,
    resolve,
    victim: stripVictim,
  });
  const stripPending: CombatLewdPendingIntent = {
    family: 'strip',
    itemId: shirtId!,
    slot: 'shirt',
    itemLabel: 'Shirt',
    extent: 'aside',
    extentLabel: 'Aside',
    label: 'Aside Shirt',
    costSeconds: 2,
  };
  stripSess = telegraphCombatLewdIntent(stripSess, stripPending);
  const beforeShirt = stripVictim.unit.equipment?.shirt;
  const struggled = applyStruggleQteResult({
    session: stripSess,
    victim: stripVictim,
    aggressor: sain,
    hitCount: 1,
    totalBeats: 3,
    remainingSeconds: 10,
    bond: coldBond,
    aggressorBerserk: false,
  });
  assert(!struggled.escaped, 'did not break free');
  assert(struggled.stripResolved, 'strip still resolved');
  assert(struggled.session.pendingIntent === null, 'pending cleared');
  assert(
    struggled.victim.unit.equipment?.shirt !== beforeShirt ||
      struggled.log.some((l) => /strip|Aside|peel/i.test(l)),
    'strip applied or logged'
  );
  // 1/3 strip → 2/3 → +5% from 50% → 55%
  assert(
    Math.abs(struggled.session.escapeProgress01 - 0.55) < 0.02,
    `escape ~55% got ${struggled.session.escapeProgress01}`
  );
}

console.log('— resist strip ×2 (HIT) then accommodate —');
const stripVictim = fighter('unit_amberyl');
const shirtId = stripVictim.unit.equipment?.shirt;
assert(shirtId, 'amberyl has shirt');
let stripSession = createCombatLewdSession({
  attempt,
  resolve,
  victim: stripVictim,
});
const stripIntent: CombatLewdPendingIntent = {
  family: 'strip',
  itemId: shirtId!,
  slot: 'shirt',
  itemLabel: 'Shirt',
  extent: 'aside',
  extentLabel: 'Aside',
  label: 'Aside Shirt',
  costSeconds: 2,
};
stripSession = telegraphCombatLewdIntent(stripSession, stripIntent);
const resisted = resolveVictimResist({
  session: stripSession,
  victim: stripVictim,
  bond: trustedBond,
  aggressorBerserk: true,
  remainingSeconds: 10,
  success: true,
});
assert(
  resisted.session.stripTimeMult === COMBAT_TUNING.combatLewd.stripResistTimeMult,
  `×${COMBAT_TUNING.combatLewd.stripResistTimeMult} HIT`
);
assert(resisted.continuePending, 'still pending');

console.log('— trusted accommodate arousal bump —');
const acc = resolveVictimAccommodate({
  session: resisted.session,
  victim: resisted.victim,
  aggressor: sain,
  remainingSeconds: resisted.remainingSeconds,
  bond: trustedBond,
  aggressorBerserk: true,
});
assert(
  acc.session.victimArousal.arousal >=
    COMBAT_TUNING.combatLewd.accommodateTrustedArousal,
  'arousal bump'
);
assert(acc.session.stripTimeMult === 1, 'strip mult cleared');
assert(acc.session.pendingIntent === null, 'resolved');

console.log('— resist penetrate success cuts intensity —');
let penSession = createCombatLewdSession({
  attempt,
  resolve,
  victim: amb,
});
const penIntent: CombatLewdPendingIntent = {
  family: 'penetrate',
  mode: 'vaginal',
  label: 'Vaginal',
  intensity: 8,
  durationSeconds: 6,
  costSeconds: 6,
};
penSession = telegraphCombatLewdIntent(penSession, penIntent);
const penOpts = listVictimOptionAvailability({
  session: penSession,
  victim: amb,
  bond: coldBond,
  aggressorBerserk: false,
});
assert(penOpts.find((o) => o.id === 'resist')?.available, 'resist vs penetrate');
const penOk = resolveVictimResist({
  session: penSession,
  victim: amb,
  bond: coldBond,
  aggressorBerserk: false,
  remainingSeconds: 10,
  success: true,
});
assert(penOk.continuePending, 'penetrate still resolves');
const cutExpected = Math.max(
  1,
  Math.round(8 * (1 - COMBAT_TUNING.combatLewd.resistPenetrateIntensityCut))
);
assert(penOk.session.pendingIntent?.intensity === cutExpected, `intensity → ${cutExpected}`);

console.log('— resist penetrate fail → will + fear —');
const fearPenBefore = readEmotion(amb.unit, 'fear');
const penFail = resolveVictimResist({
  session: penSession,
  victim: amb,
  bond: coldBond,
  aggressorBerserk: false,
  remainingSeconds: 10,
  success: false,
});
assert(penFail.continuePending, 'fail still continues');
assert(
  penFail.session.willToResist < penSession.willToResist,
  'will lost on fail'
);
assert(
  readEmotion(penFail.victim.unit, 'fear') >
    fearPenBefore + COMBAT_TUNING.combatLewd.resistPenetrateFearOnFail * 0.5,
  'fear rose on penetrate resist fail'
);

console.log('— Reset T default matches encounter tuner —');
assert(
  COMBAT_TUNING.encounter.remainingSecondsDefault === 10,
  'Reset restores T=10 (Battleground resetPair)'
);

console.log('smokeCombatLewdVictim OK');

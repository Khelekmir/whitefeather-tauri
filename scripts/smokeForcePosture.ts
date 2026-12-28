/**
 * Smoke: forced predatory posture intents, resist/influence/accommodate, handoff shape.
 * Run: npx tsx scripts/smokeForcePosture.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import {
  beginForcePostureAttempt,
  forcedIntentToEncounterPosture,
  forcedPostureInfo,
  FORCED_POSTURE_INTENTS,
  influenceRedirects,
  initialWillToResist,
  pickAiForcedPosture,
  resistEscapeRatioForIntent,
  resolveForcePostureAccommodate,
  resolveForcePostureAfterResist,
  resolveForcePostureInfluence,
  rollInfluenceSuccess,
  rollNpcVictimForceResponse,
} from '../src/utils/combat/forcePosture.ts';
import { buildSubdueHold } from '../src/utils/combat/subdueHold.ts';
import { evaluatePredatoryIntent } from '../src/utils/combat/predatoryAi.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}

console.log('— intents map to postures —');
assert(FORCED_POSTURE_INTENTS.length === 7, '7 intents');
assert(forcedIntentToEncounterPosture('kneelingOral') === 'kneeling', 'knees→kneeling');
assert(forcedIntentToEncounterPosture('seatedOral') === 'seated', 'seated oral→seated');
assert(forcedIntentToEncounterPosture('handsKneesRear') === 'handsKnees', 'hk');
assert(forcedIntentToEncounterPosture('pinSupine') === 'lying', 'supine');
assert(influenceRedirects('standingPinFront').includes('kneelingOral'), 'influence knees');
assert(influenceRedirects('seatedOral').includes('kneelingOral'), 'seated→knees influence');

console.log('— attempt + accommodate —');
const amb = fighter('unit_amberyl');
const sain = fighter('unit_sain');
const hold = buildSubdueHold(sain, amb, 'chest');
const attempt = beginForcePostureAttempt({
  aggressor: sain,
  victim: amb,
  aggressorSide: 'right',
  victimSide: 'left',
  intent: 'handsKneesRear',
  hold,
});
assert(attempt.willToResist > 0.1, 'will');
const acc = resolveForcePostureAccommodate(attempt);
assert(acc.handoffLewd && acc.clearHold && acc.kind === 'accommodated', 'accommodate');

console.log('— seated oral less leverage than kneeling —');
const kneeAttempt = beginForcePostureAttempt({
  aggressor: sain,
  victim: amb,
  aggressorSide: 'right',
  victimSide: 'left',
  intent: 'kneelingOral',
  hold,
});
const seatAttempt = beginForcePostureAttempt({
  aggressor: sain,
  victim: amb,
  aggressorSide: 'right',
  victimSide: 'left',
  intent: 'seatedOral',
  hold,
});
assert(
  seatAttempt.willToResist < kneeAttempt.willToResist,
  `seated will ${seatAttempt.willToResist} < kneeling ${kneeAttempt.willToResist}`
);
assert(
  resistEscapeRatioForIntent('seatedOral') >
    resistEscapeRatioForIntent('kneelingOral'),
  'seated needs harder escape'
);
assert(
  Math.abs(
    initialWillToResist(amb, 'seatedOral') -
      initialWillToResist(amb) * COMBAT_TUNING.forcePosture.seatedOralWillMult
  ) < 0.02,
  'will mult applied'
);

console.log('— resist escape vs forced —');
const esc = resolveForcePostureAfterResist({
  attempt,
  struggleSuccess01: 0.9,
  willToResist: 0.5,
});
assert(esc.kind === 'escaped' && !esc.handoffLewd, 'escape');
const forced = resolveForcePostureAfterResist({
  attempt,
  struggleSuccess01: 0.2,
  willToResist: 0.1,
});
assert(forced.kind === 'forced' && forced.handoffLewd, 'forced');

console.log('— influence —');
const infOk = resolveForcePostureInfluence({
  attempt,
  chosen: 'kneelingOral',
  success: true,
});
assert(infOk.kind === 'influenced' && infOk.intent === 'kneelingOral', 'inf ok');
const infFail = resolveForcePostureInfluence({
  attempt,
  chosen: 'kneelingOral',
  success: false,
});
assert(infFail.intent === 'handsKneesRear', 'inf fail keeps aggressor intent');

const roll = rollInfluenceSuccess(0.8, () => 0);
assert(roll.success, 'high will influence');
assert(
  ['resist', 'influence', 'accommodate'].includes(
    rollNpcVictimForceResponse(0.9, () => 0.1)
  ),
  'npc response'
);

console.log('— predatory AI force posture when holding —');
const intent = evaluatePredatoryIntent(sain, amb, {
  berserk: true,
  holdingPrey: hold,
  lustOverride: 80,
  heatOverride: 80,
  rng: () => 0.1,
});
assert(intent.kind === 'forcePosture', `expected forcePosture got ${intent.kind}`);
assert(!!forcedPostureInfo(intent.intent), 'ai intent valid');
assert(!!pickAiForcedPosture('clothing', () => 0.5), 'pick ai');
assert(COMBAT_TUNING.forcePosture.resistStruggleBeats >= 3, 'tuning');
assert(initialWillToResist(amb) > 0, 'will helper');

console.log('smokeForcePosture OK');

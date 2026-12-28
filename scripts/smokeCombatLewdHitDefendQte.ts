/**
 * Smoke: ward vs cover QTE split —
 * facing ward = hard directional + strong soften + flinch on miss;
 * facing cover = easy square + weaker soften + no flinch;
 * blind cover = directional on guessed zone + cover soften if protects;
 * no ward from rear.
 * Run: npx tsx scripts/smokeCombatLewdHitDefendQte.ts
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
  applyHitDefendQteResult,
  resolveVictimDefend,
} from '../src/utils/combat/combatLewdVictimResolve.ts';
import { listVictimHitDefendChoices } from '../src/utils/combat/combatLewdHitDefend.ts';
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

const bond: BondSnapshot = {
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

const hitFace: CombatLewdPendingIntent = {
  family: 'hit',
  hitKind: 'punch',
  target: 'face',
  targetLabel: 'Face',
  label: 'Punch → Face',
  costSeconds: 1.2,
  disorienting: true,
  dealsWound: true,
};

const hitBack: CombatLewdPendingIntent = {
  family: 'hit',
  hitKind: 'slap',
  target: 'buttock',
  targetLabel: 'Buttock',
  label: 'Slap → Buttock',
  costSeconds: 1.0,
  disorienting: false,
  dealsWound: false,
};

const amb = fighter('unit_amberyl');
const sain = fighter('unit_sain');

console.log('— facing: ward directional / cover square —');
const hold = buildSubdueHold(sain, amb, 'chest');
const attemptFront = beginForcePostureAttempt({
  aggressor: sain,
  victim: amb,
  aggressorSide: 'right',
  victimSide: 'left',
  intent: 'standingPinFront',
  hold,
});
const resolveFront = resolveForcePostureAccommodate(attemptFront);
assert(resolveFront.handoffLewd, 'front handoff');
let session = createCombatLewdSession({
  attempt: attemptFront,
  resolve: resolveFront,
  victim: amb,
});
session = telegraphCombatLewdIntent(session, hitFace);

const choicesFront = listVictimHitDefendChoices({
  session,
  victim: amb.unit,
  pending: hitFace,
});
assert(choicesFront.some((c) => c.id === 'wardOffBlow' && c.available), 'ward offered');
assert(choicesFront.some((c) => c.id === 'cover' && c.available), 'cover offered');

const ward = resolveVictimDefend({
  session,
  victim: amb,
  aggressor: sain,
  defendId: 'wardOffBlow',
  bond,
  aggressorBerserk: false,
  remainingSeconds: 10,
});
assert(ward.needsHitDefendQte?.presentation === 'directional', 'ward directional');
assert(ward.needsHitDefendQte?.mitigationTier === 'ward', 'ward tier');
assert(ward.needsHitDefendQte?.flinchOnMiss, 'ward flinch on miss');
assert(ward.needsHitDefendQte?.required === 'up', 'face → up');

const cover = resolveVictimDefend({
  session,
  victim: amb,
  aggressor: sain,
  defendId: 'cover',
  coverZone: 'face',
  bond,
  aggressorBerserk: false,
  remainingSeconds: 10,
});
assert(cover.needsHitDefendQte?.presentation === 'square', 'cover square');
assert(cover.needsHitDefendQte?.mitigationTier === 'cover', 'cover tier');
assert(!cover.needsHitDefendQte?.flinchOnMiss, 'cover no flinch');
assert(cover.needsHitDefendQte?.rhythmWindow, 'cover has rhythm window');

console.log('— ward success softens harder than cover —');
const wardOk = applyHitDefendQteResult({
  session,
  victim: amb,
  aggressor: sain,
  qte: ward.needsHitDefendQte!,
  success: true,
  grade: 'hit',
  bond,
  aggressorBerserk: false,
  remainingSeconds: 10,
});
const coverOk = applyHitDefendQteResult({
  session,
  victim: amb,
  aggressor: sain,
  qte: cover.needsHitDefendQte!,
  success: true,
  grade: 'hit',
  bond,
  aggressorBerserk: false,
  remainingSeconds: 10,
});
assert(
  (wardOk.hitMitigation?.damageMult ?? 1) <
    (coverOk.hitMitigation?.damageMult ?? 1),
  'ward softens more than cover'
);
assert(
  (wardOk.hitMitigation?.damageMult ?? 1) ===
    COMBAT_TUNING.combatLewd.wardSuccessDamageMult,
  'ward mult'
);
assert(
  (coverOk.hitMitigation?.damageMult ?? 1) ===
    COMBAT_TUNING.combatLewd.coverSuccessDamageMult,
  'cover mult'
);

console.log('— ward miss flinches; cover miss does not —');
const wardMiss = applyHitDefendQteResult({
  session,
  victim: amb,
  aggressor: sain,
  qte: ward.needsHitDefendQte!,
  success: false,
  grade: 'miss',
  bond,
  aggressorBerserk: false,
  remainingSeconds: 10,
});
assert(wardMiss.session.lookBackFlinch, 'ward miss flinch');
const coverMiss = applyHitDefendQteResult({
  session,
  victim: amb,
  aggressor: sain,
  qte: cover.needsHitDefendQte!,
  success: false,
  grade: 'miss',
  bond,
  aggressorBerserk: false,
  remainingSeconds: 10,
});
assert(!coverMiss.session.lookBackFlinch, 'cover miss no flinch');

console.log('— rear: no ward; blind cover directional + zone gate —');
const amb2 = fighter('unit_amberyl');
const sain2 = fighter('unit_sain');
const hold2 = buildSubdueHold(sain2, amb2, 'chest');
const attemptRear = beginForcePostureAttempt({
  aggressor: sain2,
  victim: amb2,
  aggressorSide: 'right',
  victimSide: 'left',
  intent: 'standingPinRear',
  hold: hold2,
});
const resolveRear = resolveForcePostureAccommodate(attemptRear);
assert(resolveRear.handoffLewd, 'rear handoff');
let rearSession = createCombatLewdSession({
  attempt: attemptRear,
  resolve: resolveRear,
  victim: amb2,
});
rearSession = telegraphCombatLewdIntent(rearSession, hitBack);

const choicesRear = listVictimHitDefendChoices({
  session: rearSession,
  victim: amb2.unit,
  pending: hitBack,
});
assert(!choicesRear.some((c) => c.id === 'wardOffBlow'), 'no ward rear');
assert(choicesRear.some((c) => c.id === 'cover'), 'cover rear');

const wardBlocked = resolveVictimDefend({
  session: rearSession,
  victim: amb2,
  aggressor: sain2,
  defendId: 'wardOffBlow',
  bond,
  aggressorBerserk: false,
  remainingSeconds: 10,
});
assert(!wardBlocked.needsHitDefendQte, 'ward rejected rear');
assert(
  wardBlocked.log.some((l) => /cannot ward/i.test(l)),
  'ward blocked log'
);

const blindCover = resolveVictimDefend({
  session: rearSession,
  victim: amb2,
  aggressor: sain2,
  defendId: 'cover',
  coverZone: 'backside',
  bond,
  aggressorBerserk: false,
  remainingSeconds: 10,
});
assert(blindCover.needsHitDefendQte?.presentation === 'directional', 'blind directional');
assert(blindCover.needsHitDefendQte?.requireZoneProtects, 'zone gate');
assert(blindCover.needsHitDefendQte?.required === 'right', 'backside → right');
assert(!blindCover.needsHitDefendQte?.flinchOnMiss, 'blind no flinch');

const wrongZone = applyHitDefendQteResult({
  session: rearSession,
  victim: amb2,
  aggressor: sain2,
  qte: {
    ...blindCover.needsHitDefendQte!,
    coverZone: 'headNeck',
    required: 'up',
  },
  success: true,
  grade: 'hit',
  bond,
  aggressorBerserk: false,
  remainingSeconds: 10,
});
assert(!wrongZone.hitMitigation, 'wrong zone no soften');
assert(wrongZone.continueHit, 'wrong zone hit lands');

const rightZone = applyHitDefendQteResult({
  session: rearSession,
  victim: amb2,
  aggressor: sain2,
  qte: blindCover.needsHitDefendQte!,
  success: true,
  grade: 'crit',
  bond,
  aggressorBerserk: false,
  remainingSeconds: 10,
});
assert(
  (rightZone.hitMitigation?.damageMult ?? 1) ===
    COMBAT_TUNING.combatLewd.coverCritDamageMult,
  'right zone cover crit'
);

console.log('smokeCombatLewdHitDefendQte OK');

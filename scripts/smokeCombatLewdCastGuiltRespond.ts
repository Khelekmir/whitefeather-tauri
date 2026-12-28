/**
 * Smoke: cast×cast Hit guilt by strength; resist guilt; touch/prep Respond gates.
 * Run: npx tsx scripts/smokeCombatLewdCastGuiltRespond.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { buildCastRelationshipGraph } from '../src/data/social/castRelationshipSeeds.ts';
import { listDetailedCharacters } from '../src/data/detailedPlaceholderCharacters.ts';
import {
  applyAggressorGuiltOnVictimResist,
  applyPlayerCastHitGuilt,
  hitGuiltDelta,
} from '../src/utils/combat/combatLewdCastGuilt.ts';
import {
  listTouchPrepRespondOptions,
} from '../src/utils/combat/combatLewdRespond.ts';
import { getEdge } from '../src/utils/social/relationshipState.ts';
import { bondFromEdge } from '../src/utils/lewd/intimacyBond.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const sain = structuredClone(getDetailedCharacter('unit_sain')!);
const amb = structuredClone(getDetailedCharacter('unit_amberyl')!);
let graph = buildCastRelationshipGraph(listDetailedCharacters());

console.log('— hit guilt deltas —');
assert(hitGuiltDelta('kick') > hitGuiltDelta('punch'), 'kick > punch');
assert(hitGuiltDelta('punch') > hitGuiltDelta('backhand'), 'punch > backhand');
assert(hitGuiltDelta('backhand') > hitGuiltDelta('slap'), 'backhand > slap');

console.log('— land hits accrue ST guilt —');
const g0 = getEdge(graph, sain.id, amb.id)?.shortTerm.guilt ?? 0;
const slap = applyPlayerCastHitGuilt({
  aggressor: sain,
  victim: amb,
  hitKind: 'slap',
  graph,
});
graph = slap.graph;
const g1 = getEdge(graph, sain.id, amb.id)?.shortTerm.guilt ?? 0;
assert(g1 === g0 + COMBAT_TUNING.combatLewd.castHitGuilt.slap, 'slap guilt');

const kick = applyPlayerCastHitGuilt({
  aggressor: sain,
  victim: amb,
  hitKind: 'kick',
  graph,
});
graph = kick.graph;
const g2 = getEdge(graph, sain.id, amb.id)?.shortTerm.guilt ?? 0;
assert(
  g2 === g1 + COMBAT_TUNING.combatLewd.castHitGuilt.kick,
  'kick guilt stacks'
);

console.log('— resist → aggressor guilt —');
const resist = applyAggressorGuiltOnVictimResist({
  aggressor: sain,
  victim: amb,
  graph,
  familyLabel: 'touch',
});
graph = resist.graph;
const g3 = getEdge(graph, sain.id, amb.id)?.shortTerm.guilt ?? 0;
assert(
  g3 === g2 + COMBAT_TUNING.combatLewd.castResistGuiltDelta,
  'resist guilt'
);

console.log('— respond gates —');
const warmBond = bondFromEdge(getEdge(graph, amb.id, sain.id));
const coldBond = {
  ...warmBond,
  trust: 10,
  affection: 10,
  warmth: 0,
  desire: 5,
  desireHeat: 0,
};

const highWill = listTouchPrepRespondOptions({
  willToResist: 0.8,
  fear: 10,
  victimArousal: 10,
  bond: warmBond,
});
assert(
  highWill.find((o) => o.id === 'strongResist')?.available,
  'strong resist at high will'
);
assert(
  highWill.find((o) => o.id === 'weakResist')?.available,
  'weak resist at high will'
);

const noWill = listTouchPrepRespondOptions({
  willToResist: 0,
  fear: 10,
  victimArousal: 10,
  bond: warmBond,
});
assert(
  !noWill.find((o) => o.id === 'weakResist')?.available,
  'weak resist blocked at will 0'
);
assert(
  !noWill.find((o) => o.id === 'strongResist')?.available,
  'strong resist blocked at will 0'
);

const fearful = listTouchPrepRespondOptions({
  willToResist: 0.4,
  fear: 70,
  victimArousal: 10,
  bond: warmBond,
});
assert(
  fearful.find((o) => o.id === 'fearfullyYield')?.available,
  'fearfully yield at high fear'
);

const reluctant = listTouchPrepRespondOptions({
  willToResist: 0.4,
  fear: 20,
  victimArousal: 10,
  bond: coldBond,
});
assert(
  reluctant.find((o) => o.id === 'reluctantlyYield')?.available,
  'reluctantly yield cold+low arousal'
);
assert(
  !reluctant.find((o) => o.id === 'shamefullyYield')?.available,
  'shamefully closed at low arousal'
);

const shameful = listTouchPrepRespondOptions({
  willToResist: 0.4,
  fear: 20,
  victimArousal: 40,
  bond: coldBond,
});
assert(
  shameful.find((o) => o.id === 'shamefullyYield')?.available,
  'shamefully yield cold+aroused'
);
assert(
  !shameful.find((o) => o.id === 'reluctantlyYield')?.available,
  'reluctantly closed when aroused'
);

const inviteBond = {
  ...warmBond,
  desireHeat: 40,
  desire: 30,
};
const cautious = listTouchPrepRespondOptions({
  willToResist: 0.5,
  fear: 15,
  victimArousal: 20,
  bond: inviteBond,
});
assert(
  cautious.find((o) => o.id === 'cautiousInvitation')?.available,
  'cautious invitation'
);

const eager = listTouchPrepRespondOptions({
  willToResist: 0.2,
  fear: 40,
  victimArousal: 50,
  bond: { ...warmBond, desireHeat: 60, desire: 20 },
});
assert(
  eager.find((o) => o.id === 'eagerAcceptance')?.available,
  'eager via desireHeat'
);

console.log('smokeCombatLewdCastGuiltRespond OK');

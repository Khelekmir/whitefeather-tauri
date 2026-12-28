/**
 * Smoke: player-cast → player-cast Hits only while berserk; after break,
 * max guilt toward victim; other ST/LT stubbed.
 * Run: npx tsx scripts/smokeCombatLewdPlayerCastBerserk.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import { buildCastRelationshipGraph } from '../src/data/social/castRelationshipSeeds.ts';
import { listDetailedCharacters } from '../src/data/detailedPlaceholderCharacters.ts';
import {
  createCombatLewdSession,
} from '../src/utils/combat/combatLewdSession.ts';
import {
  beginForcePostureAttempt,
  resolveForcePostureAccommodate,
} from '../src/utils/combat/forcePosture.ts';
import { buildSubdueHold } from '../src/utils/combat/subdueHold.ts';
import { pickNpcAggressorCombatLewdActDetailed } from '../src/utils/combat/combatLewdAggressorAi.ts';
import {
  isPlayerCastUnit,
  onPlayerCastBerserkBroken,
  playerCastMayStrikePlayerCast,
} from '../src/utils/combat/combatLewdBerserk.ts';
import { getEdge } from '../src/utils/social/relationshipState.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}

const sain = fighter('unit_sain');
const amb = fighter('unit_amberyl');
const brig = fighter('unit_brigand');

console.log('— allegiance helpers —');
assert(isPlayerCastUnit(sain.unit), 'sain player');
assert(isPlayerCastUnit(amb.unit), 'amberyl player');
assert(!isPlayerCastUnit(brig.unit), 'brigand enemy');
assert(
  !playerCastMayStrikePlayerCast({
    aggressor: sain.unit,
    victim: amb.unit,
    aggressorBerserk: false,
  }),
  'no cast hit without berserk'
);
assert(
  playerCastMayStrikePlayerCast({
    aggressor: sain.unit,
    victim: amb.unit,
    aggressorBerserk: true,
  }),
  'cast hit ok while berserk'
);
assert(
  playerCastMayStrikePlayerCast({
    aggressor: brig.unit,
    victim: amb.unit,
    aggressorBerserk: false,
  }),
  'enemy may hit cast without berserk'
);

console.log('— AI pick: no Hit family when !berserk cast×cast —');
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
const session = createCombatLewdSession({
  attempt,
  resolve,
  victim: amb,
});

const calmPick = pickNpcAggressorCombatLewdActDetailed({
  session,
  aggressor: sain,
  victim: amb,
  aggressorBerserk: false,
  profile: { hit: 99 },
  rng: () => 0.01,
});
assert(calmPick.intent.family !== 'hit', 'calm never picks hit');
assert(
  !calmPick.top.some((c) => c.family === 'hit'),
  'calm has no hit candidates even with huge hit profile'
);

const berserkPick = pickNpcAggressorCombatLewdActDetailed({
  session,
  aggressor: sain,
  victim: amb,
  aggressorBerserk: true,
  profile: { hit: 99 },
  rng: () => 0.01,
});
assert(
  berserkPick.intent.family === 'hit' ||
    berserkPick.top.some((c) => c.family === 'hit'),
  'berserk exposes hit candidates'
);

console.log('— berserk break remembers (no auto-max guilt) —');
let graph = buildCastRelationshipGraph(listDetailedCharacters());
const guiltBefore =
  getEdge(graph, sain.unit.id, amb.unit.id)?.shortTerm.guilt ?? 0;
const aftermath = onPlayerCastBerserkBroken({
  aggressor: sain.unit,
  victim: amb.unit,
  graph,
  rememberedViolence: true,
});
const edge = getEdge(
  aftermath.graph!,
  aftermath.aggressor.id,
  amb.unit.id
);
assert(
  (edge?.shortTerm.guilt ?? 0) === guiltBefore,
  'berserk break does not dump ST guilt'
);
assert(
  aftermath.log.some((l) => /remembers striking/i.test(l)),
  'remember log'
);
assert(
  aftermath.log.some((l) => /stub.*ST\/LT|matrix revision/i.test(l)),
  'other rel stub logged'
);

console.log('smokeCombatLewdPlayerCastBerserk OK');

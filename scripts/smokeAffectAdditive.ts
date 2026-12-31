/**
 * Additive affect package: new weather / ST / LT, crystallize, arousal soft-floor,
 * dampness presentation, hit threat.
 *
 * Usage: npx tsx scripts/smokeAffectAdditive.ts
 */

import { assertPrimaryMultiSink } from '../src/data/social/emotionPressureCrystallization.ts';
import { EMOTION_TO_PRESSURE_ON_CRYSTALLIZE } from '../src/data/social/emotionPressureCrystallization.ts';
import { PRIMARY_EMOTION_IDS } from '../src/data/social/emotionCatalog.ts';
import { ST_TO_LT_CRYSTALLIZATION } from '../src/data/social/relationshipCrystallization.ts';
import { ST_TO_PRESSURE_ON_CRYSTALLIZE } from '../src/data/social/relationshipPressureCrystallization.ts';
import {
  defaultDirectedRelationship,
  normalizeDirectedRelationship,
  SHORT_TERM_RELATIONSHIP_AXES,
  LONG_TERM_RELATIONSHIP_AXES,
} from '../src/data/social/relationships.ts';
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import {
  arousalSoftFloorFromLust,
  driftEmotionsAndApplyPressures,
  nudgeEmotions,
  readEmotion,
} from '../src/utils/social/emotionState.ts';
import { describeDampnessPresentation } from '../src/utils/social/dampnessPresentation.ts';
import {
  driftShortTermRelationships,
  ensureBidirectional,
  getEdge,
  nudgeShortTerm,
  type RelationshipGraph,
} from '../src/utils/social/relationshipState.ts';
import { applyVictimThreatOnHit } from '../src/utils/combat/combatLewdCastGuilt.ts';

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}

function clone(id: string): DetailedUnit {
  const u = getDetailedCharacter(id);
  if (!u) throw new Error(`missing ${id}`);
  return structuredClone(u) as DetailedUnit;
}

assertPrimaryMultiSink();
for (const id of ['shock', 'triumph', 'vulnerability'] as const) {
  assert(
    PRIMARY_EMOTION_IDS.includes(id),
    `primary emotion ${id} registered`
  );
  assert(
    Object.keys(EMOTION_TO_PRESSURE_ON_CRYSTALLIZE[id] ?? {}).length >= 2,
    `${id} multi-sink crystallize`
  );
}

assert(
  LONG_TERM_RELATIONSHIP_AXES.some((a) => a.id === 'intimacy'),
  'intimacy LT axis'
);
assert(
  SHORT_TERM_RELATIONSHIP_AXES.some((a) => a.id === 'threat'),
  'threat ST axis'
);
assert(ST_TO_LT_CRYSTALLIZATION.threat.fear! > 0, 'threat→fear LT');
assert(ST_TO_LT_CRYSTALLIZATION.threat.trust! < 0, 'threat→trust↓');
assert(
  (ST_TO_LT_CRYSTALLIZATION.desireHeat.intimacy ?? 0) > 0,
  'desireHeat→intimacy'
);
assert(
  (ST_TO_PRESSURE_ON_CRYSTALLIZE.threat.stress ?? 0) > 0,
  'threat→stress pressure'
);

// Normalize old edges missing new keys
const raw = defaultDirectedRelationship('a', 'b');
const stripped = {
  ...raw,
  longTerm: { ...raw.longTerm },
  shortTerm: { ...raw.shortTerm },
} as typeof raw;
// @ts-expect-error intentional missing key for migration smoke
delete stripped.longTerm.intimacy;
// @ts-expect-error intentional missing key for migration smoke
delete stripped.shortTerm.threat;
const norm = normalizeDirectedRelationship(stripped);
assert(norm.longTerm.intimacy === 0, 'normalize fills intimacy');
assert(norm.shortTerm.threat === 0, 'normalize fills threat');

// Arousal soft-floor
assert(arousalSoftFloorFromLust(0) === 0, 'lust 0 → floor 0');
assert(arousalSoftFloorFromLust(10) === 0, 'lust below floor → 0');
const floorHigh = arousalSoftFloorFromLust(100);
assert(floorHigh > 10 && floorHigh <= 18.01, `high lust floor got ${floorHigh}`);

let amberyl = clone('unit_amberyl');
amberyl = {
  ...amberyl,
  lewdStats: {
    ...amberyl.lewdStats,
    dynamic: {
      ...amberyl.lewdStats.dynamic,
      lust: 90,
    },
  },
  socialStats: {
    ...amberyl.socialStats,
    dynamic: {
      ...amberyl.socialStats.dynamic,
      emotions: { arousal: 40 },
    },
  },
};
const drifted = driftEmotionsAndApplyPressures(amberyl, 3);
const arousalAfter = readEmotion(drifted.unit, 'arousal');
const floor = arousalSoftFloorFromLust(90);
assert(
  arousalAfter >= floor - 0.05,
  `arousal soft-floor held: ${arousalAfter} >= ${floor}`
);

// New weather crystallize chips something
let shocked = nudgeEmotions(clone('unit_amberyl'), { shock: 50, triumph: 40 });
const crystal = driftEmotionsAndApplyPressures(shocked, 2);
assert(
  crystal.pressureDeltas.some((d) => d.fromEmotion === 'shock'),
  'shock crystallize pressure'
);
assert(
  crystal.pressureDeltas.some((d) => d.fromEmotion === 'triumph'),
  'triumph crystallize pressure'
);

// Threat ST → LT fear on drift
let graph: RelationshipGraph = {};
const a = clone('unit_amberyl');
const b = clone('unit_wil');
graph = ensureBidirectional(graph, a, b);
graph = nudgeShortTerm(graph, a, b, 'threat', 60);
const beforeFear = getEdge(graph, a.id, b.id)!.longTerm.fear;
const driftedRel = driftShortTermRelationships(graph, 2, {
  [a.id]: a,
  [b.id]: b,
});
const afterFear =
  getEdge(driftedRel.graph, a.id, b.id)!.longTerm.fear;
assert(afterFear > beforeFear, `threat crystallize fear ${beforeFear}→${afterFear}`);

// Hit threat helper
const hitThreat = applyVictimThreatOnHit({
  aggressor: b,
  victim: a,
  hitKind: 'slap',
  graph: ensureBidirectional({}, a, b),
});
assert(hitThreat.delta > 0, 'slap threat delta');
assert(
  (getEdge(hitThreat.graph, a.id, b.id)?.shortTerm.threat ?? 0) > 0,
  'threat written V→A'
);

// Dampness presentation (female)
const damp = describeDampnessPresentation(a);
assert(damp.applicable, '♀ dampness applicable');
assert(typeof damp.label === 'string', 'dampness label');
const dampM = describeDampnessPresentation(b);
assert(!dampM.applicable, '♂ dampness n/a');

console.log(
  JSON.stringify(
    {
      ok: true,
      arousalFloorAt100: floorHigh,
      arousalAfter3hLust90: arousalAfter,
      threatFearDelta: afterFear - beforeFear,
      hitThreatDelta: hitThreat.delta,
      dampLabel: damp.label,
      dampLevel: damp.level,
    },
    null,
    2
  )
);

/**
 * SoftCap-fraction arousal gate + bond ease.
 * Tip plateau should clear lover fingerProbe; warm harder; cold hottest need.
 *
 * Usage: npx tsx scripts/smokeArousalGateBond.ts
 */

import {
  getDetailedCharacter,
  listDetailedCharacters,
} from '../src/data/detailedPlaceholderCharacters.ts';
import {
  applyNonHostileBondPreset,
  type NonHostileBondKind,
} from '../src/data/lewd/bondPresets.ts';
import { buildCastRelationshipGraph } from '../src/data/social/castRelationshipSeeds.ts';
import {
  arousalActDepth01,
  bondArousalEaseMult,
  evaluateArousalReadiness,
  requiredArousalForAct,
  arousalSoftSlackForAct,
} from '../src/utils/lewd/arousalGate.ts';
import { createEncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';
import {
  bondFromEdge,
  loverCoaxAffinity01,
} from '../src/utils/lewd/intimacyBond.ts';
import { getLewdAction, getLewdBit } from '../src/utils/lewd/lewdCatalogAccess.ts';
import { resolveLewdChannels } from '../src/utils/lewd/resolveLewdMove.ts';
import { getEdge } from '../src/utils/social/relationshipState.ts';
import type { LewdChannel } from '../src/utils/lewd/lewdChannels.ts';

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

const probe = getLewdAction('fingerProbe')!;
const vag = getLewdBit('F', 'vaginaShallow')!;
const stroke = getLewdAction('fingerStroke')!;
const clit = getLewdBit('F', 'clitoris')!;
const kiss = getLewdAction('kissLips')!;
const lips = getLewdBit('F', 'lips')!;

const depthProbe = arousalActDepth01(probe.intimacy, vag.intimacy);
const needCold = requiredArousalForAct(probe.intimacy, vag.intimacy, vag.sensitivity, {
  bondEase01: 0.15,
});
const needWarm = requiredArousalForAct(probe.intimacy, vag.intimacy, vag.sensitivity, {
  bondEase01: 0.55,
});
const needLovers = requiredArousalForAct(probe.intimacy, vag.intimacy, vag.sensitivity, {
  bondEase01: 0.88,
});
const needClit = requiredArousalForAct(stroke.intimacy, clit.intimacy, clit.sensitivity, {
  bondEase01: 0.88,
});
const needKiss = requiredArousalForAct(kiss.intimacy, lips.intimacy, lips.sensitivity, {
  bondEase01: 0.15,
});

console.log('depth fingerProbe→vagina', depthProbe.toFixed(3));
console.log('needA cold/warm/lovers', needCold.toFixed(1), needWarm.toFixed(1), needLovers.toFixed(1));
console.log('needA clit stroke lovers', needClit.toFixed(1), 'kiss', needKiss.toFixed(1));
console.log(
  'ease mult cold/warm/lovers',
  bondArousalEaseMult(0.15).toFixed(3),
  bondArousalEaseMult(0.55).toFixed(3),
  bondArousalEaseMult(0.88).toFixed(3)
);
console.log('orifice softSlack', arousalSoftSlackForAct(true), 'surface', arousalSoftSlackForAct(false));

assert(needKiss < 1, 'kiss should need ~0 arousal');
assert(needLovers < needWarm && needWarm < needCold, 'lovers < warm < cold needA');
assert(needLovers <= 48, `lovers fingerProbe should clear tip plateau (got ${needLovers.toFixed(1)})`);
assert(needLovers >= 34, `lovers fingerProbe should still need real heat (got ${needLovers.toFixed(1)})`);
assert(
  evaluateArousalReadiness(48, needLovers, {
    softSlack: arousalSoftSlackForAct(true),
  }) === 'ok',
  'A48 should OK lover fingerProbe'
);
assert(
  evaluateArousalReadiness(32, needLovers, {
    softSlack: arousalSoftSlackForAct(true),
  }) !== 'ok',
  'A32 should not fully clear lover fingerProbe (pre-T unit need)'
);
assert(
  evaluateArousalReadiness(48, needCold, {
    softSlack: arousalSoftSlackForAct(true),
  }) !== 'hardUnready' || needCold > 48,
  'cold at A48 may soft/hard — just ensure ladder exists'
);

const tipReadyCold = evaluateArousalReadiness(48, needCold, {
  softSlack: arousalSoftSlackForAct(true),
});
console.log('A48 vs cold need →', tipReadyCold);

// Resolve path: lovers tip A clears; warm may soft; intimacy still blocks cold groin.
const amberyl = getDetailedCharacter('unit_amberyl')!;
const sain = getDetailedCharacter('unit_sain')!;

function fingerProbeCh(): LewdChannel {
  return {
    actorPart: 'handFinger',
    actionId: 'fingerProbe',
    targetPart: 'vaginaShallow',
    intensity: 5,
    clothingAccess: 'displace',
  };
}

function run(bond: NonHostileBondKind, arousal: number) {
  const graph = applyNonHostileBondPreset(
    buildCastRelationshipGraph(listDetailedCharacters()),
    amberyl,
    sain,
    bond
  );
  const enc = createEncounterArousalState();
  enc.arousal = arousal;
  enc.edge = 30;
  const r = resolveLewdChannels({
    proactive: sain,
    recipient: amberyl,
    channels: [fingerProbeCh()],
    holdSeconds: 1,
    encounter: enc,
    relationships: graph,
  });
  const edge = getEdge(graph, amberyl.id, sain.id);
  const aff = loverCoaxAffinity01(bondFromEdge(edge));
  return {
    bond,
    aff,
    needA: r.arousalRequired,
    soft: r.arousalSoftUnready,
    hard: r.arousalHardBlocked,
    intimacy: r.intimacyAllowed,
    readiness: r.resolved[0]?.arousalReadiness,
  };
}

for (const b of ['cold', 'warm', 'lovers'] as NonHostileBondKind[]) {
  const row = run(b, 48);
  console.log(
    `${b.padEnd(7)} A48 aff=${row.aff.toFixed(2)} needA=${row.needA.toFixed(1)} intimacy=${row.intimacy} ready=${row.readiness} soft=${row.soft} hard=${row.hard}`
  );
}

const lovers = run('lovers', 48);
const warm = run('warm', 48);
const cold = run('cold', 48);

assert(lovers.intimacy, 'lovers Desire should allow genital intimacy');
assert(
  lovers.readiness === 'ok',
  `lovers A48 fingerProbe should be ok (got ${lovers.readiness}, need ${lovers.needA.toFixed(1)})`
);
assert(
  warm.needA > lovers.needA + 1,
  `warm needA should exceed lovers (${warm.needA.toFixed(1)} vs ${lovers.needA.toFixed(1)})`
);
// Warm may or may not clear intimacy budget; if it does, readiness should not be harder than soft at A48.
if (warm.intimacy) {
  assert(
    warm.readiness === 'ok' || warm.readiness === 'softUnready',
    `warm+intimacy A48 should be ok/soft (got ${warm.readiness})`
  );
}
assert(!cold.intimacy || cold.hard || cold.soft, 'cold genital should block intimacy or stay unready');

const loversLow = run('lovers', 28);
console.log(
  `lovers A28 ready=${loversLow.readiness} need=${loversLow.needA.toFixed(1)} (expect soft or hard; T may ease need)`
);
assert(
  loversLow.readiness === 'softUnready' || loversLow.readiness === 'hardUnready',
  'lovers A28 should not be fully ok for fingerProbe'
);
const loversMid = run('lovers', 40);
assert(
  loversMid.readiness === 'ok',
  `lovers A40 should clear fingerProbe (got ${loversMid.readiness}, need ${loversMid.needA.toFixed(1)})`
);

console.log('smokeArousalGateBond: ok');

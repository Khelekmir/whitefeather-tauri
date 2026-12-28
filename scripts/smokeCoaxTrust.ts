/**
 * Anal coax trust first slice: positive episodes → effective pref toward soft cap.
 *
 * Usage: npx tsx scripts/smokeCoaxTrust.ts
 */

import {
  getDetailedCharacter,
  listDetailedCharacters,
} from '../src/data/detailedPlaceholderCharacters.ts';
import { applyNonHostileBondPreset } from '../src/data/lewd/bondPresets.ts';
import { buildCastRelationshipGraph } from '../src/data/social/castRelationshipSeeds.ts';
import {
  applyAnalCoaxTrustBeat,
  effectivePreferenceForPart,
  getCoaxTrustLedger,
  isPositiveAnalCoaxEpisode,
} from '../src/utils/lewd/coaxTrust.ts';
import { createEncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';
import { hydrateItemizedLewd } from '../src/utils/lewd/hydrateItemizedLewd.ts';
import { resolveLewdChannels } from '../src/utils/lewd/resolveLewdMove.ts';
import type { LewdChannel } from '../src/utils/lewd/lewdChannels.ts';

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

let amberyl = hydrateItemizedLewd(getDetailedCharacter('unit_amberyl')!);
const sain = getDetailedCharacter('unit_sain')!;
const graph = applyNonHostileBondPreset(
  buildCastRelationshipGraph(listDetailedCharacters()),
  amberyl,
  sain,
  'lovers'
);

assert(amberyl.lewdStats.itemizedLewd.anus!.preference === 3, 'authored anus 3');
assert(
  amberyl.lewdStats.itemizedLewd.anus!.preferenceCoaxCap === 5.5,
  'anus coax cap 5.5'
);
assert(
  effectivePreferenceForPart(amberyl, 'anus') === 3,
  'effective starts at authored'
);

const anusProbe = (): LewdChannel => ({
  actorPart: 'handFinger',
  actionId: 'fingerProbe',
  targetPart: 'anus',
  intensity: 2,
  clothingAccess: 'displace',
});
const clitLick = (): LewdChannel => ({
  actorPart: 'tongue',
  actionId: 'lick',
  targetPart: 'clitoris',
  intensity: 5,
  clothingAccess: 'displace',
});

function tipDual(unit = amberyl) {
  const enc = createEncounterArousalState();
  enc.arousal = 48;
  enc.edge = 34;
  return resolveLewdChannels({
    proactive: sain,
    recipient: unit,
    channels: [anusProbe(), clitLick()],
    holdSeconds: 1,
    encounter: enc,
    relationships: graph,
  });
}

function warmSolo(unit = amberyl) {
  const enc = createEncounterArousalState();
  enc.arousal = 22;
  enc.edge = 5;
  return resolveLewdChannels({
    proactive: sain,
    recipient: unit,
    channels: [anusProbe()],
    holdSeconds: 1,
    encounter: enc,
    relationships: graph,
  });
}

const warm = warmSolo();
const warmAnus = warm.resolved.find((c) => c.channel.targetPart === 'anus')!;
console.log(
  `warm solo: debt=${warmAnus.preferenceDebt01.toFixed(2)} forgive=${warmAnus.preferenceDebtForgiveness01.toFixed(2)} positive? ${isPositiveAnalCoaxEpisode(warmAnus)} note=${warm.coaxTrustNote}`
);
assert(!isPositiveAnalCoaxEpisode(warmAnus), 'warmup solo should not qualify');
assert(
  !warm.coaxTrustNote || warm.coaxTrustNote.includes('freeze') === false,
  'warmup should not credit trust'
);

let enc = createEncounterArousalState();
enc.arousal = 48;
enc.edge = 34;
let r = tipDual();
let anus = r.resolved.find((c) => c.channel.targetPart === 'anus')!;
console.log(
  `tip+oral #1: effPref=${anus.preference.toFixed(2)} debt=${anus.preferenceDebt01.toFixed(2)} forgive=${anus.preferenceDebtForgiveness01.toFixed(2)} positive? ${isPositiveAnalCoaxEpisode(anus)} note=${r.coaxTrustNote}`
);
assert(isPositiveAnalCoaxEpisode(anus), 'tip+oral should qualify');
assert(r.coaxTrustNote?.includes('trust'), `expected trust note, got ${r.coaxTrustNote}`);
amberyl = r.recipientAfterSoil;
const t1 = getCoaxTrustLedger(amberyl, 'anal').trust01;
assert(t1 > 0.05, `trust should rise (got ${t1})`);

// Same encounter: no second credit
enc = { ...r.encounter, arousal: 48, edge: 34 };
r = resolveLewdChannels({
  proactive: sain,
  recipient: amberyl,
  channels: [anusProbe(), clitLick()],
  holdSeconds: 1,
  encounter: enc,
  relationships: graph,
});
console.log(`same encounter #2: note=${r.coaxTrustNote} trust=${getCoaxTrustLedger(r.recipientAfterSoil, 'anal').trust01.toFixed(3)}`);
assert(
  getCoaxTrustLedger(r.recipientAfterSoil, 'anal').trust01 === t1 ||
    Math.abs(getCoaxTrustLedger(r.recipientAfterSoil, 'anal').trust01 - t1) < 0.001,
  'no second credit same encounter'
);

// New encounters accumulate with diminishing returns
for (let i = 0; i < 8; i++) {
  r = tipDual(amberyl);
  amberyl = r.recipientAfterSoil;
}
const tLater = getCoaxTrustLedger(amberyl, 'anal').trust01;
const eff = effectivePreferenceForPart(amberyl, 'anus');
console.log(
  `after more scenes: trust=${tLater.toFixed(3)} effPref anus=${eff.toFixed(2)} (cap 5.5)`
);
assert(eff > 3.3, 'effective pref should climb');
assert(eff <= 5.5 + 0.01, 'must not exceed soft cap');
assert(tLater < 1, 'should not max trust in 9 gentle scenes');

// Bad overstep setback
const badEnc = createEncounterArousalState();
badEnc.arousal = 48;
badEnc.edge = 34;
const beforeBad = getCoaxTrustLedger(amberyl, 'anal').trust01;
const bad = resolveLewdChannels({
  proactive: sain,
  recipient: amberyl,
  channels: [
    {
      actorPart: 'handFinger',
      actionId: 'fingerProbe',
      targetPart: 'anus',
      intensity: 8,
      clothingAccess: 'displace',
    },
  ],
  holdSeconds: 1,
  encounter: badEnc,
  relationships: graph,
});
amberyl = bad.recipientAfterSoil;
const afterBad = getCoaxTrustLedger(amberyl, 'anal');
console.log(
  `overstep: note=${bad.coaxTrustNote} trust ${beforeBad.toFixed(3)}→${afterBad.trust01.toFixed(3)} freeze=${afterBad.freezeCreditsRemaining}`
);
assert(afterBad.trust01 < beforeBad - 0.02, 'bad episode should cut trust');
assert(
  (afterBad.freezeCreditsRemaining ?? 0) >= 1,
  'bad episode should freeze credits'
);

// Helper unit test: applyAnalCoaxTrustBeat idempotent grant flag
const draft = tipDual(hydrateItemizedLewd(getDetailedCharacter('unit_amberyl')!));
const once = applyAnalCoaxTrustBeat(
  hydrateItemizedLewd(getDetailedCharacter('unit_amberyl')!),
  draft.resolved
);
assert(once.credited, 'helper should credit fresh unit');
const twice = applyAnalCoaxTrustBeat(once.unit, draft.resolved, {
  alreadyGrantedThisEncounter: true,
});
assert(!twice.credited, 'alreadyGranted blocks credit');

console.log('smokeCoaxTrust: ok');

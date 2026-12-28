/**
 * Proactive push needA: softCap-fraction + bond ease (+ ♂ mult).
 *
 * Usage: npx tsx scripts/smokeProactivePushGate.ts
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
import { evaluateProactivePush } from '../src/utils/lewd/proactiveGiver.ts';
import type { LewdChannel } from '../src/utils/lewd/lewdChannels.ts';

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

const amberyl = getDetailedCharacter('unit_amberyl')!;
const sain = getDetailedCharacter('unit_sain')!;

const probe: LewdChannel = {
  actorPart: 'handFinger',
  actionId: 'fingerProbe',
  targetPart: 'vaginaShallow',
  intensity: 5,
  clothingAccess: 'displace',
};
const kiss: LewdChannel = {
  actorPart: 'lips',
  actionId: 'kissLips',
  targetPart: 'lips',
  intensity: 3,
};

function run(bond: NonHostileBondKind, giverA: number, channels: LewdChannel[]) {
  const graph = applyNonHostileBondPreset(
    buildCastRelationshipGraph(listDetailedCharacters()),
    amberyl,
    sain,
    bond
  );
  return evaluateProactivePush(sain, amberyl, channels, giverA, graph);
}

console.log('Sain→Amberyl fingerProbe push need / readiness');
for (const b of ['cold', 'warm', 'lovers'] as NonHostileBondKind[]) {
  for (const A of [18, 28, 40]) {
    const r = run(b, A, [probe]);
    console.log(
      `  ${b.padEnd(7)} A${A} need=${r.pushRequiredArousal.toFixed(1)} ready=${r.pushReadiness} hold=${r.partnerHold} will=${r.pushWillingness.toFixed(2)}`
    );
  }
}

const kissCold = run('cold', 10, [kiss]);
const probeLovers = run('lovers', 40, [probe]);
const probeWarm = run('warm', 40, [probe]);
const probeCold = run('cold', 40, [probe]);
const probeLoversLow = run('lovers', 12, [probe]);

console.log(
  `kiss cold A10 need=${kissCold.pushRequiredArousal.toFixed(1)} ready=${kissCold.pushReadiness}`
);

assert(kissCold.pushRequiredArousal < 5, 'kiss push need should be ~0');
assert(
  kissCold.pushReadiness === 'ok' || kissCold.partnerHold !== 'ok',
  'kiss should not hard-block on self arousal alone'
);
assert(
  probeLovers.pushRequiredArousal < probeWarm.pushRequiredArousal,
  `lovers push need < warm (${probeLovers.pushRequiredArousal.toFixed(1)} vs ${probeWarm.pushRequiredArousal.toFixed(1)})`
);
assert(
  probeWarm.pushRequiredArousal < probeCold.pushRequiredArousal ||
    probeCold.partnerHold === 'hard',
  'warm push need ≤ cold (or cold hard-held)'
);
assert(
  probeLovers.pushReadiness === 'ok',
  `lovers A40 fingerProbe push should be ok (got ${probeLovers.pushReadiness}, need ${probeLovers.pushRequiredArousal.toFixed(1)})`
);
assert(
  probeLoversLow.pushReadiness !== 'ok' || probeLoversLow.partnerHold !== 'ok',
  'lovers A12 should not be fully willing push on fingerProbe'
);
// ♂ mult should keep tip-zone push need well below old ~60 absolute curve.
assert(
  probeLovers.pushRequiredArousal <= 32,
  `♂ lovers push need should sit in tip-friendly band (got ${probeLovers.pushRequiredArousal.toFixed(1)})`
);

console.log('smokeProactivePushGate: ok');

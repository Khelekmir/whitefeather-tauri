/**
 * Preference debt coax forgiveness: heat/edge + concurrent liked stim.
 * Distinct from arousal readiness needA.
 *
 * Usage: npx tsx scripts/smokePreferenceDebtForgiveness.ts
 */

import {
  getDetailedCharacter,
  listDetailedCharacters,
} from '../src/data/detailedPlaceholderCharacters.ts';
import { applyNonHostileBondPreset } from '../src/data/lewd/bondPresets.ts';
import { buildCastRelationshipGraph } from '../src/data/social/castRelationshipSeeds.ts';
import { createEncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';
import { hydrateItemizedLewd } from '../src/utils/lewd/hydrateItemizedLewd.ts';
import {
  preferenceDebtConcurrentRelief01,
  preferenceDebtForgiveness01,
  preferenceDebtHeatRelief01,
} from '../src/utils/lewd/preferencePsych.ts';
import { resolveLewdChannels } from '../src/utils/lewd/resolveLewdMove.ts';
import type { LewdChannel } from '../src/utils/lewd/lewdChannels.ts';

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

const warmHeat = preferenceDebtHeatRelief01(22, 5);
const tipHeat = preferenceDebtHeatRelief01(48, 34);
console.log(
  `heat relief warm A22 E5=${warmHeat.toFixed(2)} tip A48 E34=${tipHeat.toFixed(2)}`
);
assert(tipHeat > warmHeat + 0.35, 'tip heat should forgive much more than warmup');
assert(tipHeat >= 0.55, `tip heat relief should be strong (got ${tipHeat.toFixed(2)})`);

const conc = preferenceDebtConcurrentRelief01([
  { preference: 9, psychQuality: 0.9 },
]);
const stacked = preferenceDebtForgiveness01(tipHeat, conc);
console.log(
  `concurrent clit-like relief=${conc.toFixed(2)} stacked w/ tip=${stacked.toFixed(2)}`
);
assert(conc >= 0.35, 'strong liked concurrent should cut debt a lot');
assert(stacked >= 0.8, `stacked tip+oral should near reliefCap (got ${stacked.toFixed(2)})`);

const amberyl = hydrateItemizedLewd(getDetailedCharacter('unit_amberyl')!);
const sain = getDetailedCharacter('unit_sain')!;
const graph = applyNonHostileBondPreset(
  buildCastRelationshipGraph(listDetailedCharacters()),
  amberyl,
  sain,
  'lovers'
);

const anusProbe = (intensity = 2): LewdChannel => ({
  actorPart: 'handFinger',
  actionId: 'fingerProbe',
  targetPart: 'anus',
  intensity,
  clothingAccess: 'displace',
});
const clitLick = (): LewdChannel => ({
  actorPart: 'tongue',
  actionId: 'lick',
  targetPart: 'clitoris',
  intensity: 5,
  clothingAccess: 'displace',
});

function run(arousal: number, edge: number, channels: LewdChannel[]) {
  const enc = createEncounterArousalState();
  enc.arousal = arousal;
  enc.edge = edge;
  const r = resolveLewdChannels({
    proactive: sain,
    recipient: amberyl,
    channels,
    holdSeconds: 1,
    encounter: enc,
    relationships: graph,
  });
  const anus = r.resolved.find((c) => c.channel.targetPart === 'anus')!;
  return anus;
}

const warmSolo = run(22, 5, [anusProbe()]);
const tipSolo = run(48, 34, [anusProbe()]);
const tipDual = run(48, 34, [anusProbe(), clitLick()]);

console.log(
  `warm solo: debt=${warmSolo.preferenceDebt01.toFixed(2)} raw=${warmSolo.preferenceDebtRaw01.toFixed(2)} forgive=${warmSolo.preferenceDebtForgiveness01.toFixed(2)} flat=${warmSolo.preferenceDebtDiscomfortFlat.toFixed(1)} psych=${warmSolo.psychQuality.toFixed(2)}`
);
console.log(
  `tip solo:  debt=${tipSolo.preferenceDebt01.toFixed(2)} forgive=${tipSolo.preferenceDebtForgiveness01.toFixed(2)} flat=${tipSolo.preferenceDebtDiscomfortFlat.toFixed(1)} psych=${tipSolo.psychQuality.toFixed(2)}`
);
console.log(
  `tip+oral:  debt=${tipDual.preferenceDebt01.toFixed(2)} forgive=${tipDual.preferenceDebtForgiveness01.toFixed(2)} flat=${tipDual.preferenceDebtDiscomfortFlat.toFixed(1)} psych=${tipDual.psychQuality.toFixed(2)}`
);

assert(warmSolo.preferenceDebtRaw01 > 0.4, 'anus raw debt stays');
assert(
  tipSolo.preferenceDebt01 < warmSolo.preferenceDebt01 - 0.15,
  'tip edge should cut effective anus debt vs warmup'
);
assert(
  tipDual.preferenceDebt01 < tipSolo.preferenceDebt01 - 0.05,
  'cunnilingus should further forgive anal debt at tip'
);
assert(
  tipDual.preferenceDebtDiscomfortFlat < warmSolo.preferenceDebtDiscomfortFlat * 0.35,
  'tip+oral discomfort flat should be a fraction of warm solo'
);
assert(
  tipDual.preferenceDebtForgiveness01 > tipSolo.preferenceDebtForgiveness01,
  'dual should show higher forgiveness than tip solo'
);

// Readiness gate still independent — tip A may clear needA while debt forgiveness is separate.
assert(
  tipSolo.arousalReadiness === 'ok' || tipSolo.arousalReadiness === 'softUnready',
  'tip solo readiness is gate math, not debt'
);

console.log('smokePreferenceDebtForgiveness: ok');

/**
 * Preference lexicon (5=neutral) + psych debt below neutral.
 *
 * Usage: npx tsx scripts/smokePreferenceDebt.ts
 */

import {
  getDetailedCharacter,
  listDetailedCharacters,
} from '../src/data/detailedPlaceholderCharacters.ts';
import { applyNonHostileBondPreset } from '../src/data/lewd/bondPresets.ts';
import {
  preferenceCaption,
  PREFERENCE_NEUTRAL,
} from '../src/data/lewd/preferenceLexicon.ts';
import { buildCastRelationshipGraph } from '../src/data/social/castRelationshipSeeds.ts';
import { createEncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';
import { hydrateItemizedLewd } from '../src/utils/lewd/hydrateItemizedLewd.ts';
import { preferencePsychContribution } from '../src/utils/lewd/preferencePsych.ts';
import { resolveLewdChannels } from '../src/utils/lewd/resolveLewdMove.ts';
import type { LewdChannel } from '../src/utils/lewd/lewdChannels.ts';

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

assert(PREFERENCE_NEUTRAL === 5, 'neutral must be 5');

const like = preferencePsychContribution(9, 1);
const neutral = preferencePsychContribution(5, 1);
const wary = preferencePsychContribution(4, 1);
const anus = preferencePsychContribution(3, 0.9);
const deep = preferencePsychContribution(1, 1);

console.log('terms:', {
  like9: like.term.toFixed(3),
  neutral5: neutral.term.toFixed(3),
  wary4: wary.term.toFixed(3),
  anus3: anus.term.toFixed(3),
  deep1: deep.term.toFixed(3),
});
console.log('debt01:', {
  like: like.debt01,
  neutral: neutral.debt01,
  wary: wary.debt01.toFixed(2),
  anus: anus.debt01.toFixed(2),
  deep: deep.debt01.toFixed(2),
});
console.log('discomfortFlat:', {
  wary: wary.discomfortFlat.toFixed(1),
  anus: anus.discomfortFlat.toFixed(1),
  deep: deep.discomfortFlat.toFixed(1),
});

assert(like.term > 0 && neutral.term > 0, 'like/neutral terms positive');
assert(wary.term < 0 && anus.term < 0 && deep.term < 0, 'below 5 → negative term');
assert(deep.term < anus.term && anus.term < wary.term, 'deeper dislike → more debt');
assert(like.debt01 === 0 && neutral.debt01 === 0, 'no debt at/above neutral');
assert(deep.discomfortFlat > anus.discomfortFlat, 'deep dislike hurts more');
assert(
  preferenceCaption(3).includes('wariness') ||
    preferenceCaption(3).includes('dislike'),
  `caption for 3: ${preferenceCaption(3)}`
);

const amberyl = hydrateItemizedLewd(getDetailedCharacter('unit_amberyl')!);
const sain = getDetailedCharacter('unit_sain')!;
assert(amberyl.lewdStats.itemizedLewd.anus!.preference === 3, 'Amberyl anus pref 3');
assert(
  (amberyl.lewdStats.itemizedLewd.rectumShallow?.preference ?? 0) === 5,
  'Amberyl rectumShallow pref 5'
);

const graph = applyNonHostileBondPreset(
  buildCastRelationshipGraph(listDetailedCharacters()),
  amberyl,
  sain,
  'lovers'
);

function ch(target: string, intensity = 3): LewdChannel {
  return {
    actorPart: 'handFinger',
    actionId: 'fingerProbe',
    targetPart: target,
    intensity,
    clothingAccess: 'displace',
  };
}

const enc = createEncounterArousalState();
enc.arousal = 50;
enc.edge = 20;

const rAnus = resolveLewdChannels({
  proactive: sain,
  recipient: amberyl,
  channels: [ch('anus', 2)],
  holdSeconds: 1,
  encounter: enc,
  relationships: graph,
});
const rClit = resolveLewdChannels({
  proactive: sain,
  recipient: amberyl,
  channels: [
    {
      actorPart: 'handFinger',
      actionId: 'fingerStroke',
      targetPart: 'clitoris',
      intensity: 5,
      clothingAccess: 'displace',
    },
  ],
  holdSeconds: 1,
  encounter: { ...enc },
  relationships: graph,
});

const anusCh = rAnus.resolved[0]!;
const clitCh = rClit.resolved[0]!;
console.log(
  `anus: pref=${anusCh.preference} band=${anusCh.preferenceBand} debt=${anusCh.preferenceDebt01.toFixed(2)} psych=${anusCh.psychQuality.toFixed(2)} debtFlat=${anusCh.preferenceDebtDiscomfortFlat.toFixed(1)}`
);
console.log(
  `clit: pref=${clitCh.preference} band=${clitCh.preferenceBand} debt=${clitCh.preferenceDebt01.toFixed(2)} psych=${clitCh.psychQuality.toFixed(2)}`
);

assert(anusCh.preferenceDebt01 > 0, 'anus should carry debt');
assert(clitCh.preferenceDebt01 === 0, 'clit should not');
assert(
  anusCh.psychQuality < clitCh.psychQuality,
  `anus psych should be below clit (${anusCh.psychQuality} vs ${clitCh.psychQuality})`
);
assert(
  anusCh.preferenceDebtDiscomfortFlat > 0,
  'anus should write preference debt discomfort'
);
// Merge folds preference debt into readinessDiscomfortFlat → psych seed on resolve.
assert(
  (rAnus.encounter?.discomfortPsych ?? 0) >
    (rClit.encounter?.discomfortPsych ?? 0) + 1,
  `anus beat should seed more psych discomfort than clit (${rAnus.encounter?.discomfortPsych} vs ${rClit.encounter?.discomfortPsych})`
);

console.log('smokePreferenceDebt: ok');

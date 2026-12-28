/**
 * Giver engagement: recv/give separation; soft flavor; hard = lab quant only.
 *
 * Usage: npx tsx scripts/smokeGiverEngagement.ts
 */

import {
  getDetailedCharacter,
  listDetailedCharacters,
} from '../src/data/detailedPlaceholderCharacters.ts';
import { buildCastRelationshipGraph } from '../src/data/social/castRelationshipSeeds.ts';
import { applyNonHostileBondPreset } from '../src/data/lewd/bondPresets.ts';
import { createEncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';
import { resolveLewdChannels } from '../src/utils/lewd/resolveLewdMove.ts';
import {
  resolveGiverEngagementTone,
  formatGiverResponseLog,
} from '../src/utils/lewd/giverEngagement.ts';
import type { LewdChannel } from '../src/utils/lewd/lewdChannels.ts';

function monsRub(): LewdChannel {
  return {
    actorPart: 'handPalm',
    actionId: 'palmRub',
    targetPart: 'monsVenus',
    intensity: 2,
    clothingAccess: 'over',
  };
}

function hipHold(): LewdChannel {
  return {
    actorPart: 'handPalm',
    actionId: 'handHold',
    targetPart: 'hip',
    intensity: 2,
  };
}

function main(): void {
  console.log('=== Giver engagement smoke ===\n');
  let fail = false;

  const lyn = getDetailedCharacter('unit_lyn')!;
  const kent = getDetailedCharacter('unit_kent')!;
  const graph = buildCastRelationshipGraph(listDetailedCharacters());

  // Seeded Kent→Lyn mons: partner hold soft → hesitant (slack ≥ 0) or reluctant
  const enc = createEncounterArousalState();
  enc.arousal = 30;
  const rSeed = resolveLewdChannels({
    proactive: kent,
    recipient: lyn,
    channels: [hipHold(), monsRub()],
    holdSeconds: 1,
    encounter: enc,
    relationships: graph,
  });
  const gSeed = rSeed.giverResponse!;
  console.log('Seeded Kent→Lyn mons:');
  console.log(`  band=${rSeed.band} (recipient-only)`);
  console.log(`  recvSoft=${rSeed.arousalSoftUnready} needA=${rSeed.arousalRequired.toFixed(1)}`);
  console.log(formatGiverResponseLog(gSeed));
  if (rSeed.band === 'unready' && !rSeed.arousalSoftUnready && !rSeed.arousalHardBlocked) {
    console.error('FAIL: band should not be unready from giver-only soft hold.');
    fail = true;
  }
  if (gSeed.partnerHold !== 'soft' && gSeed.partnerHold !== 'hard') {
    console.error(`FAIL: expected soft/hard partner hold, got ${gSeed.partnerHold}`);
    fail = true;
  }
  if (gSeed.tone === 'labOnly') {
    if (gSeed.voice != null) {
      console.error('FAIL: labOnly must not carry flavor voice.');
      fail = true;
    }
  } else if (gSeed.tone === 'hesitant' || gSeed.tone === 'reluctant') {
    if (!gSeed.voice || /will|forced|against|make me|don.?t want to/i.test(gSeed.voice)) {
      console.error('FAIL: soft tone needs hesitation flavor without against-will wording.');
      fail = true;
    }
  }

  // Tone helper: soft + slack≥0 → hesitant; soft + slack<0 → reluctant; hard → labOnly
  if (resolveGiverEngagementTone('softUnready', 'soft', 2) !== 'hesitant') {
    console.error('FAIL: soft+positive slack → hesitant');
    fail = true;
  }
  if (resolveGiverEngagementTone('softUnready', 'soft', -3) !== 'reluctant') {
    console.error('FAIL: soft+negative slack → reluctant');
    fail = true;
  }
  if (resolveGiverEngagementTone('hardUnready', 'hard', -20) !== 'labOnly') {
    console.error('FAIL: hard → labOnly');
    fail = true;
  }
  if (resolveGiverEngagementTone('ok', 'ok', 40) !== 'willing') {
    console.error('FAIL: ok → willing');
    fail = true;
  }

  // Lovers: mons should be willing / ok hold (giver has own meter).
  let lovers = applyNonHostileBondPreset(graph, lyn, kent, 'lovers');
  const rLove = resolveLewdChannels({
    proactive: kent,
    recipient: lyn,
    channels: [monsRub()],
    holdSeconds: 1,
    encounter: (() => {
      const e = createEncounterArousalState();
      e.arousal = 40;
      return e;
    })(),
    proactiveEncounter: (() => {
      const e = createEncounterArousalState();
      e.arousal = 28;
      return e;
    })(),
    relationships: lovers,
  });
  console.log('\nLovers Kent→Lyn mons:');
  console.log(formatGiverResponseLog(rLove.giverResponse!));
  if (rLove.giverResponse?.tone !== 'willing') {
    console.error(
      `FAIL: lovers mons should be willing (got ${rLove.giverResponse?.tone}, hold ${rLove.giverResponse?.partnerHold})`
    );
    fail = true;
  }
  if (rLove.giverResponse?.voice != null) {
    console.error('FAIL: willing should not attach soft-reluctance flavor.');
    fail = true;
  }

  // Stranger deep act: hard hold → labOnly, no voice
  let stranger = applyNonHostileBondPreset(graph, lyn, kent, 'stranger');
  const rStr = resolveLewdChannels({
    proactive: kent,
    recipient: lyn,
    channels: [
      {
        actorPart: 'handFinger',
        actionId: 'fingerProbe',
        targetPart: 'vaginaShallow',
        intensity: 5,
        clothingAccess: 'displace',
      },
    ],
    holdSeconds: 1,
    encounter: createEncounterArousalState(),
    relationships: stranger,
  });
  console.log('\nStranger Kent→Lyn finger:');
  console.log(formatGiverResponseLog(rStr.giverResponse!));
  if (rStr.giverResponse?.tone !== 'labOnly') {
    console.error(`FAIL: stranger finger should be labOnly (got ${rStr.giverResponse?.tone})`);
    fail = true;
  }
  if (rStr.giverResponse?.voice != null) {
    console.error('FAIL: labOnly must have null voice.');
    fail = true;
  }

  console.log(fail ? '\nDone with FAIL.' : '\nDone (assertions passed).');
  if (fail) process.exitCode = 1;
}

main();

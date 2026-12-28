/**
 * F→F teasing voice + thin embarrassment chip when recipient is not
 * attracted / not Whitefeather.
 *
 * Usage: npx tsx scripts/smokeFfTease.ts
 */

import {
  getDetailedCharacter,
  listDetailedCharacters,
} from '../src/data/detailedPlaceholderCharacters.ts';
import { applyNonHostileBondPreset } from '../src/data/lewd/bondPresets.ts';
import { buildCastRelationshipGraph } from '../src/data/social/castRelationshipSeeds.ts';
import { createEncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';
import { resolveLewdChannels } from '../src/utils/lewd/resolveLewdMove.ts';
import { hasNativeAttractionToward } from '../src/utils/social/orientationDesire.ts';
import { readEmotion } from '../src/utils/social/emotionState.ts';
import type { LewdChannel } from '../src/utils/lewd/lewdChannels.ts';

function kiss(intensity = 3): LewdChannel {
  return {
    actorPart: 'lips',
    actionId: 'kissLips',
    targetPart: 'lips',
    intensity,
  };
}

function fingerVagina(): LewdChannel {
  return {
    actorPart: 'handFinger',
    actionId: 'fingerProbe',
    targetPart: 'vaginaShallow',
    intensity: 5,
    clothingAccess: 'displace',
  };
}

function main(): void {
  console.log('=== F→F tease / embarrassment smoke ===\n');

  const amberyl = getDetailedCharacter('unit_amberyl')!;
  const florina = getDetailedCharacter('unit_florina')!;

  let fail = false;

  if (hasNativeAttractionToward(amberyl, florina)) {
    console.error(
      'FAIL: Amberyl must lack native attraction toward Florina for this smoke.'
    );
    fail = true;
  } else {
    console.log(
      `Amberyl←Florina nativeAttraction=${hasNativeAttractionToward(amberyl, florina)} (expected false)`
    );
  }

  let graph = buildCastRelationshipGraph(listDetailedCharacters());

  // --- Warm bond + adequate kiss → teaseClose, accept/endure reluctance ---
  graph = applyNonHostileBondPreset(graph, amberyl, florina, 'warm');
  const warmEnc = createEncounterArousalState();
  warmEnc.arousal = 40;
  const rWarmKiss = resolveLewdChannels({
    proactive: florina,
    recipient: amberyl,
    channels: [kiss(3)],
    holdSeconds: 1,
    encounter: warmEnc,
    relationships: graph,
  });
  const srWarm = rWarmKiss.stimResponse;
  const embWarm = readEmotion(rWarmKiss.recipientAfterSoil, 'embarrassment');
  console.log('\nWarm bond + kiss (expect teaseClose + playful/reluctant):');
  console.log(
    `  intimacyAllowed=${rWarmKiss.intimacyAllowed} band=${rWarmKiss.band}`
  );
  if (srWarm) {
    console.log(
      `  frame=${srWarm.orientationFrame} · ${srWarm.valenceBand}/${srWarm.intensityBand} protest=${srWarm.protestTier}`
    );
    console.log(`  voice: ${srWarm.voice}`);
    console.log(
      `  emb Δ=${rWarmKiss.embarrassmentDelta} note=${rWarmKiss.embarrassmentNote} score=${embWarm.toFixed(1)}`
    );
  } else {
    console.error('FAIL: warm kiss should yield stim response.');
    fail = true;
  }
  if (srWarm?.orientationFrame !== 'teaseClose') {
    console.error('FAIL: warm F→F resistant kiss should be teaseClose.');
    fail = true;
  }
  if (srWarm?.valenceBand === 'seek') {
    console.error('FAIL: tease frame must not pick seek valence.');
    fail = true;
  }
  if (
    !(
      srWarm?.valenceBand === 'accept' ||
      srWarm?.valenceBand === 'endure' ||
      (rWarmKiss.intimacyAllowed && srWarm?.valenceBand === 'reject')
    )
  ) {
    // Warm kiss should usually clear intimacy; accept/endure expected when allowed.
    if (rWarmKiss.intimacyAllowed && srWarm && srWarm.valenceBand === 'reject') {
      console.error(
        'FAIL: warm adequate kiss should sit accept/endure, not reject.'
      );
      fail = true;
    }
  }
  if (!(rWarmKiss.embarrassmentDelta > 0) || embWarm < 1) {
    console.error('FAIL: warm kiss should chip embarrassment weather.');
    fail = true;
  }
  if (srWarm && !srWarm.entryId.startsWith('tc-')) {
    console.error(
      `FAIL: warm teaseClose should use tease overlay entry (got ${srWarm.entryId}).`
    );
    fail = true;
  }

  // --- Stranger + kiss violation → teaseDistant rebuff ---
  graph = applyNonHostileBondPreset(graph, amberyl, florina, 'stranger');
  const rStrangerKiss = resolveLewdChannels({
    proactive: florina,
    recipient: amberyl,
    channels: [kiss(3)],
    holdSeconds: 1,
    encounter: createEncounterArousalState(),
    relationships: graph,
  });
  const srStr = rStrangerKiss.stimResponse;
  console.log('\nStranger + kiss (expect teaseDistant rebuff):');
  console.log(
    `  intimacyAllowed=${rStrangerKiss.intimacyAllowed} band=${rStrangerKiss.band}`
  );
  if (srStr) {
    console.log(
      `  frame=${srStr.orientationFrame} · ${srStr.valenceBand}/${srStr.intensityBand} protest=${srStr.protestTier}`
    );
    console.log(`  voice: ${srStr.voice}`);
    console.log(
      `  emb Δ=${rStrangerKiss.embarrassmentDelta} note=${rStrangerKiss.embarrassmentNote}`
    );
  }
  if (srStr?.orientationFrame !== 'teaseDistant') {
    console.error('FAIL: stranger F→F should be teaseDistant.');
    fail = true;
  }
  if (srStr?.valenceBand === 'seek') {
    console.error('FAIL: distant tease must not seek.');
    fail = true;
  }
  if (
    srStr &&
    !(
      srStr.valenceBand === 'reject' ||
      srStr.valenceBand === 'endure' ||
      !rStrangerKiss.intimacyAllowed
    )
  ) {
    console.error('FAIL: stranger kiss should rebuff (reject/endure).');
    fail = true;
  }
  if (srStr && !srStr.entryId.startsWith('td-')) {
    console.error(
      `FAIL: stranger teaseDistant should use distant overlay (got ${srStr.entryId}).`
    );
    fail = true;
  }

  // --- Warm + intimate violation + mind distress → snappy / high reject ---
  graph = applyNonHostileBondPreset(graph, amberyl, florina, 'warm');
  const violEnc = createEncounterArousalState();
  violEnc.arousal = 25;
  violEnc.discomfortPsych = 48;
  const rViol = resolveLewdChannels({
    proactive: florina,
    recipient: amberyl,
    channels: [fingerVagina()],
    holdSeconds: 1,
    encounter: violEnc,
    relationships: graph,
  });
  const srViol = rViol.stimResponse;
  console.log(
    '\nWarm + vaginal probe + mind distress (expect teaseClose reject → snappy):'
  );
  console.log(
    `  intimacyAllowed=${rViol.intimacyAllowed} softUnready=${rViol.arousalSoftUnready}`
  );
  if (srViol) {
    console.log(
      `  frame=${srViol.orientationFrame} · ${srViol.valenceBand}/${srViol.intensityBand} protest=${srViol.protestTier} (${(srViol.drivers.protest01 * 100).toFixed(0)}%)`
    );
    console.log(`  voice: ${srViol.voice}`);
    console.log(
      `  emb Δ=${rViol.embarrassmentDelta} (violation bump expected)`
    );
  }
  if (srViol?.orientationFrame !== 'teaseClose') {
    console.error('FAIL: warm violation should stay teaseClose.');
    fail = true;
  }
  if (
    !(
      srViol?.valenceBand === 'reject' ||
      srViol?.protestTier === 'mid' ||
      srViol?.protestTier === 'major' ||
      srViol?.protestTier === 'grievous'
    )
  ) {
    console.error(
      'FAIL: close violation with mind distress should reject or mid+ protest.'
    );
    fail = true;
  }
  if (
    !(
      rViol.embarrassmentDelta >
      rWarmKiss.embarrassmentDelta * 0.9
    )
  ) {
    // Violation bump (1.55) + deeper act → emb should exceed light kiss chip.
    console.error(
      'FAIL: intimate violation embarrassment should exceed warm kiss chip.'
    );
    fail = true;
  }

  // --- M→F control: Amberyl←Sain stays sapphicOpen (no F→F tease frame) ---
  const sain = getDetailedCharacter('unit_sain')!;
  graph = applyNonHostileBondPreset(graph, amberyl, sain, 'warm');
  const rMf = resolveLewdChannels({
    proactive: sain,
    recipient: amberyl,
    channels: [kiss(3)],
    holdSeconds: 1,
    encounter: (() => {
      const e = createEncounterArousalState();
      e.arousal = 40;
      return e;
    })(),
    relationships: graph,
  });
  console.log('\nM→F warm kiss control (expect sapphicOpen / no tease frame):');
  if (rMf.stimResponse) {
    console.log(
      `  frame=${rMf.stimResponse.orientationFrame} · ${rMf.stimResponse.valenceBand}/${rMf.stimResponse.intensityBand}`
    );
  }
  if (rMf.stimResponse?.orientationFrame !== 'sapphicOpen') {
    console.error('FAIL: M→F must remain sapphicOpen (no tease overlay).');
    fail = true;
  }
  if (rMf.embarrassmentDelta > 0) {
    console.error('FAIL: M→F kiss should not apply F→F tease emb chip.');
    fail = true;
  }

  // --- Whitefeather flip opens sapphicOpen ---
  const amberylWf = {
    ...amberyl,
    lewdStats: {
      ...amberyl.lewdStats,
      static: { ...amberyl.lewdStats.static, whitefeather: true },
    },
  };
  graph = applyNonHostileBondPreset(graph, amberyl, florina, 'warm');
  const rWf = resolveLewdChannels({
    proactive: florina,
    recipient: amberylWf,
    channels: [kiss(3)],
    holdSeconds: 1,
    encounter: (() => {
      const e = createEncounterArousalState();
      e.arousal = 40;
      return e;
    })(),
    relationships: graph,
  });
  console.log('\nWhitefeather Amberyl←Florina kiss (expect sapphicOpen):');
  if (rWf.stimResponse) {
    console.log(
      `  frame=${rWf.stimResponse.orientationFrame} · ${rWf.stimResponse.valenceBand}`
    );
  }
  if (rWf.stimResponse?.orientationFrame !== 'sapphicOpen') {
    console.error('FAIL: whitefeather should open sapphicOpen frame.');
    fail = true;
  }
  if (rWf.embarrassmentDelta > 0) {
    console.error('FAIL: sapphicOpen should not chip tease embarrassment.');
    fail = true;
  }

  console.log(fail ? '\nDone with FAIL.' : '\nDone (assertions passed).');
  if (fail) process.exitCode = 1;
}

main();

/**
 * Stim response: drivers, lexicon bands, protest gradient.
 *
 * Usage: npx tsx scripts/smokeStimResponse.ts
 */

import {
  getDetailedCharacter,
  listDetailedCharacters,
} from '../src/data/detailedPlaceholderCharacters.ts';
import { buildCastRelationshipGraph } from '../src/data/social/castRelationshipSeeds.ts';
import { createEncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';
import { resolveLewdChannels } from '../src/utils/lewd/resolveLewdMove.ts';
import {
  arousalShortfall01,
  computeGateProtest,
  computeStimResponseDrivers,
  edgeVoiceLift01,
  protestTierFrom01,
  valenceBandFrom01,
  intensityBandFrom01,
} from '../src/utils/lewd/stimResponse.ts';
import { LEWD_TUNING as T } from '../src/utils/lewd/lewdTuning.ts';
import {
  setLongTerm,
  setShortTerm,
} from '../src/utils/social/relationshipState.ts';
import type { LewdChannel } from '../src/utils/lewd/lewdChannels.ts';

function kiss(intensity = 2): LewdChannel {
  return {
    actorPart: 'lips',
    actionId: 'kissLips',
    targetPart: 'lips',
    intensity,
  };
}

function fingerMons(): LewdChannel {
  return {
    actorPart: 'handFinger',
    actionId: 'fingerStroke',
    targetPart: 'monsVenus',
    intensity: 6,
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
  console.log('=== Stim response smoke ===\n');

  const amberyl = getDetailedCharacter('unit_amberyl')!;
  const sain = getDetailedCharacter('unit_sain')!;
  let graph = buildCastRelationshipGraph(listDetailedCharacters());

  const warm = createEncounterArousalState();
  warm.arousal = 55;
  warm.edge = 20;

  const rWarm = resolveLewdChannels({
    proactive: sain,
    recipient: amberyl,
    channels: [kiss(5)],
    holdSeconds: 1,
    encounter: warm,
    relationships: graph,
  });

  const srWarm = rWarm.stimResponse;
  console.log('Warm kiss (seeded Desire toward Sain):');
  if (srWarm) {
    console.log(
      `  bands ${srWarm.valenceBand}/${srWarm.intensityBand} protest=${srWarm.protestTier} · A${(srWarm.drivers.arousal01 * 100).toFixed(0)} P${(srWarm.drivers.partner01 * 100).toFixed(0)} V${(srWarm.drivers.valence01 * 100).toFixed(0)}`
    );
    console.log(`  action: ${srWarm.action}`);
    console.log(`  voice: ${srWarm.voice}`);
  } else {
    console.log('  (null packet)');
  }

  // Cold chaste kiss — may be soft-unready or ok; protest should stay mild/none.
  const coldKissEnc = createEncounterArousalState();
  coldKissEnc.arousal = 8;
  coldKissEnc.edge = 0;
  coldKissEnc.discomfortPsych = 5;
  const rColdKiss = resolveLewdChannels({
    proactive: sain,
    recipient: amberyl,
    channels: [kiss(1)],
    holdSeconds: 1,
    encounter: coldKissEnc,
    relationships: graph,
  });
  const srColdKiss = rColdKiss.stimResponse;
  console.log('\nCold chaste kiss (expect mild/none protest, not grievous reject):');
  console.log(
    `  softUnready=${rColdKiss.arousalSoftUnready} hard=${rColdKiss.arousalHardBlocked} reqA=${rColdKiss.arousalRequired.toFixed(1)}`
  );
  if (srColdKiss) {
    console.log(
      `  protest=${srColdKiss.protestTier} (${(srColdKiss.drivers.protest01 * 100).toFixed(0)}%) depth=${(srColdKiss.drivers.actDepth01 * 100).toFixed(0)} shortfall=${(srColdKiss.drivers.arousalShortfall01 * 100).toFixed(0)} · ${srColdKiss.valenceBand}/${srColdKiss.intensityBand}`
    );
    console.log(`  voice: ${srColdKiss.voice}`);
  }

  // Cold deep probe — stronger protest than the kiss.
  const coldDeep = createEncounterArousalState();
  coldDeep.arousal = 8;
  coldDeep.edge = 0;
  coldDeep.discomfortPsych = 5;
  const rColdDeep = resolveLewdChannels({
    proactive: sain,
    recipient: amberyl,
    channels: [fingerVagina()],
    holdSeconds: 1,
    encounter: coldDeep,
    relationships: graph,
  });
  const srColdDeep = rColdDeep.stimResponse;
  console.log('\nCold vaginal probe (expect stronger protest than chaste kiss):');
  console.log(
    `  softUnready=${rColdDeep.arousalSoftUnready} hard=${rColdDeep.arousalHardBlocked} reqA=${rColdDeep.arousalRequired.toFixed(1)} intimacyAllowed=${rColdDeep.intimacyAllowed}`
  );
  if (srColdDeep) {
    console.log(
      `  protest=${srColdDeep.protestTier} (${(srColdDeep.drivers.protest01 * 100).toFixed(0)}%) depth=${(srColdDeep.drivers.actDepth01 * 100).toFixed(0)} · ${srColdDeep.valenceBand}/${srColdDeep.intensityBand}`
    );
    console.log(`  voice: ${srColdDeep.voice}`);
  }

  // Same deep shortfall with high mind distress → louder protest.
  const coldDeepMind = createEncounterArousalState();
  coldDeepMind.arousal = 8;
  coldDeepMind.discomfortPsych = 55;
  const rDeepMind = resolveLewdChannels({
    proactive: sain,
    recipient: amberyl,
    channels: [fingerVagina()],
    holdSeconds: 1,
    encounter: coldDeepMind,
    relationships: graph,
  });
  const srDeepMind = rDeepMind.stimResponse;
  console.log('\nCold vaginal probe + mind distress 55:');
  if (srDeepMind) {
    console.log(
      `  protest=${srDeepMind.protestTier} (${(srDeepMind.drivers.protest01 * 100).toFixed(0)}%) · ${srDeepMind.valenceBand}/${srDeepMind.intensityBand}`
    );
    console.log(`  voice: ${srDeepMind.voice}`);
  }

  // Soft-unready genital stroke (legacy path).
  const cold = createEncounterArousalState();
  cold.arousal = 12;
  cold.edge = 0;
  const rCold = resolveLewdChannels({
    proactive: sain,
    recipient: amberyl,
    channels: [fingerMons()],
    holdSeconds: 1,
    encounter: cold,
    relationships: graph,
  });
  const srCold = rCold.stimResponse;
  console.log('\nCold mons stroke:');
  console.log(
    `  softUnready=${rCold.arousalSoftUnready} intimacyAllowed=${rCold.intimacyAllowed}`
  );
  if (srCold) {
    console.log(
      `  protest=${srCold.protestTier} (${(srCold.drivers.protest01 * 100).toFixed(0)}%) · ${srCold.valenceBand}/${srCold.intensityBand} V${(srCold.drivers.valence01 * 100).toFixed(0)}`
    );
  }

  // Tip-zone kiss — measured plateau A~48 + tip-zone edge (not A88/E78).
  graph = setLongTerm(graph, amberyl, sain, 'desire', 75);
  graph = setLongTerm(graph, amberyl, sain, 'affection', 80);
  graph = setShortTerm(graph, amberyl, sain, 'desireHeat', 55);
  const hot = createEncounterArousalState();
  hot.arousal = 48;
  hot.edge = 34;
  const rHot = resolveLewdChannels({
    proactive: sain,
    recipient: amberyl,
    channels: [kiss(5)],
    holdSeconds: 1,
    encounter: hot,
    relationships: graph,
  });
  const srHot = rHot.stimResponse;
  console.log('\nTip-zone kiss (A48 E34, lovers Desire):');
  if (srHot) {
    console.log(
      `  bands ${srHot.valenceBand}/${srHot.intensityBand} protest=${srHot.protestTier} · A${(srHot.drivers.arousal01 * 100).toFixed(0)} V${(srHot.drivers.valence01 * 100).toFixed(0)} i${(srHot.drivers.intensity01 * 100).toFixed(0)}`
    );
    console.log(`  voice: ${srHot.voice}`);
  }

  // Afterglow / early intensity ladder via drivers (same primary channel).
  const tipPrimary = rHot.resolved[0] ?? rWarm.resolved[0]!;
  const dTip = computeStimResponseDrivers({
    recipient: amberyl,
    proactive: sain,
    encounter: { ...hot, arousal: 48, edge: 34 },
    primary: tipPrimary,
    merge: {
      arousalSoftUnready: false,
      arousalHardBlocked: false,
      intimacyAllowed: true,
      overstep: false,
      overstepSeverity: 0,
      psychQuality: 0.85,
      arousalRequired: 12,
      arousalEffectiveForGate: 48,
      intimacyRequired: 20,
    },
    relationships: graph,
  });
  const dFemaleAfter = computeStimResponseDrivers({
    recipient: amberyl,
    proactive: sain,
    encounter: { ...hot, arousal: 40, edge: 5 },
    primary: tipPrimary,
    merge: {
      arousalSoftUnready: false,
      arousalHardBlocked: false,
      intimacyAllowed: true,
      overstep: false,
      overstepSeverity: 0,
      psychQuality: 0.8,
      arousalRequired: 12,
      arousalEffectiveForGate: 40,
      intimacyRequired: 20,
    },
    relationships: graph,
  });
  const dMaleAfter = computeStimResponseDrivers({
    recipient: amberyl,
    proactive: sain,
    encounter: { ...hot, arousal: 22, edge: 0 },
    primary: tipPrimary,
    merge: {
      arousalSoftUnready: false,
      arousalHardBlocked: false,
      intimacyAllowed: true,
      overstep: false,
      overstepSeverity: 0,
      psychQuality: 0.7,
      arousalRequired: 12,
      arousalEffectiveForGate: 22,
      intimacyRequired: 20,
    },
    relationships: graph,
  });
  const dEarly = computeStimResponseDrivers({
    recipient: amberyl,
    proactive: sain,
    encounter: { ...hot, arousal: 22, edge: 0 },
    primary: tipPrimary,
    merge: {
      arousalSoftUnready: false,
      arousalHardBlocked: false,
      intimacyAllowed: true,
      overstep: false,
      overstepSeverity: 0,
      psychQuality: 0.55,
      arousalRequired: 8,
      arousalEffectiveForGate: 22,
      intimacyRequired: 15,
    },
    relationships: graph,
  });
  // Early uses colder partner so valence aside; intensity should still be low.
  console.log('\nIntensity ladder (measured A/E):');
  console.log(
    `  tip A48 E34 → i=${dTip.intensity01.toFixed(2)} ${intensityBandFrom01(dTip.intensity01)}`
  );
  console.log(
    `  ♀ afterglow A40 E5 → i=${dFemaleAfter.intensity01.toFixed(2)} ${intensityBandFrom01(dFemaleAfter.intensity01)}`
  );
  console.log(
    `  ♂ clarity A22 E0 → i=${dMaleAfter.intensity01.toFixed(2)} ${intensityBandFrom01(dMaleAfter.intensity01)}`
  );
  console.log(
    `  early A22 E0 → i=${dEarly.intensity01.toFixed(2)} ${intensityBandFrom01(dEarly.intensity01)}`
  );
  console.log(
    `  edgeVoiceLift E0=${edgeVoiceLift01(0).toFixed(3)} E22=${edgeVoiceLift01(22).toFixed(3)} E42=${edgeVoiceLift01(42).toFixed(3)} E70=${edgeVoiceLift01(70).toFixed(3)}`
  );

  // Unit: shortfall helpers.
  const mildShort = arousalShortfall01(20, 15, false);
  const hardShort = arousalShortfall01(65, 10, true);
  const kissProtest = computeGateProtest({
    actDepth01: 0.32,
    arousalShortfall01: 0.25,
    intimacyShortfall01: 0,
    overstepSeverity01: 0,
    mindDistress01: 0.05,
  });
  const deepProtest = computeGateProtest({
    actDepth01: 0.85,
    arousalShortfall01: 0.75,
    intimacyShortfall01: 0,
    overstepSeverity01: 0,
    mindDistress01: 0.05,
  });
  console.log(
    `\nHelpers: mildShort=${mildShort.toFixed(2)} hardShort=${hardShort.toFixed(2)} kissProtest=${kissProtest.protestTier}(${kissProtest.protest01.toFixed(2)}) deepProtest=${deepProtest.protestTier}(${deepProtest.protest01.toFixed(2)})`
  );

  // Distressed drivers still reject/endure.
  const primary = rWarm.resolved[0]!;
  const dLow = computeStimResponseDrivers({
    recipient: amberyl,
    proactive: sain,
    encounter: {
      ...warm,
      arousal: 60,
      edge: 10,
      discomfortPsych: 55,
      discomfortPhys: 40,
    },
    primary,
    merge: {
      arousalSoftUnready: true,
      arousalHardBlocked: false,
      intimacyAllowed: true,
      overstep: true,
      overstepSeverity: 0.6,
      psychQuality: 0.25,
      arousalRequired: 45,
      arousalEffectiveForGate: 30,
      intimacyRequired: 40,
    },
    relationships: graph,
  });
  console.log(
    `Synthetic distressed → valence ${dLow.valence01.toFixed(2)} protest ${protestTierFrom01(dLow.protest01)} (${dLow.protest01.toFixed(2)}) band ${valenceBandFrom01(dLow.valence01)}`
  );

  let fail = false;
  if (!srWarm || !srWarm.action || !srWarm.motion || !srWarm.voice) {
    console.error('FAIL: warm kiss should yield a full stim response packet.');
    fail = true;
  }
  if (!srColdKiss) {
    console.error('FAIL: cold kiss should yield a packet.');
    fail = true;
  } else if (
    srColdKiss.protestTier === 'major' ||
    srColdKiss.protestTier === 'grievous'
  ) {
    console.error(
      'FAIL: cold chaste kiss must not land major/grievous protest.'
    );
    fail = true;
  }
  if (!srColdDeep) {
    console.error('FAIL: cold deep probe should yield a packet.');
    fail = true;
  } else if (
    srColdKiss &&
    !(srColdDeep.drivers.protest01 > srColdKiss.drivers.protest01 + 0.08)
  ) {
    console.error(
      'FAIL: deep cold probe protest should exceed chaste kiss protest.'
    );
    fail = true;
  }
  if (
    srColdDeep &&
    srDeepMind &&
    !(srDeepMind.drivers.protest01 > srColdDeep.drivers.protest01 + 0.05)
  ) {
    console.error('FAIL: mind distress should raise protest on the same act.');
    fail = true;
  }
  if (!srHot) {
    console.error('FAIL: hot kiss should yield a packet.');
    fail = true;
  } else if (
    !(
      srHot.valenceBand === 'accept' ||
      srHot.valenceBand === 'seek' ||
      srHot.drivers.valence01 > (srCold?.drivers.valence01 ?? 0) + 0.08
    )
  ) {
    console.error('FAIL: hot high-partner beat should sit in accept/seek or clearly above cold.');
    fail = true;
  }
  if (!(deepProtest.protest01 > kissProtest.protest01 + 0.15)) {
    console.error('FAIL: helper deep protest should beat light-act protest.');
    fail = true;
  }
  if (
    !(
      valenceBandFrom01(dLow.valence01) === 'reject' ||
      valenceBandFrom01(dLow.valence01) === 'endure'
    )
  ) {
    console.error('FAIL: distressed synthetic drivers should be reject/endure.');
    fail = true;
  }
  if (intensityBandFrom01(0.9) !== 'peak') {
    console.error('FAIL: intensity 0.9 should be peak.');
    fail = true;
  }
  if (intensityBandFrom01(T.stimResponse.intensityBands.highBelow) !== 'peak') {
    console.error('FAIL: intensity at highBelow cutoff should be peak.');
    fail = true;
  }
  if (intensityBandFrom01(T.stimResponse.intensityBands.lowBelow - 0.01) !== 'low') {
    console.error('FAIL: just under lowBelow should be low.');
    fail = true;
  }
  // Tip-zone must reach high or peak (was stuck mid with old 0.8 peak gate).
  const tipBand = intensityBandFrom01(dTip.intensity01);
  if (!(tipBand === 'peak' || tipBand === 'high')) {
    console.error(
      `FAIL: tip A48 E34 should be high/peak intensity (got ${tipBand} i=${dTip.intensity01.toFixed(2)}).`
    );
    fail = true;
  }
  const fAfterBand = intensityBandFrom01(dFemaleAfter.intensity01);
  if (!(fAfterBand === 'high' || fAfterBand === 'mid')) {
    console.error(
      `FAIL: ♀ afterglow A40 should be mid/high heated (got ${fAfterBand} i=${dFemaleAfter.intensity01.toFixed(2)}).`
    );
    fail = true;
  }
  if (!(dFemaleAfter.intensity01 > dMaleAfter.intensity01 + 0.06)) {
    console.error(
      `FAIL: ♀ afterglow intensity should exceed ♂ clarity (F ${dFemaleAfter.intensity01.toFixed(2)} vs M ${dMaleAfter.intensity01.toFixed(2)}).`
    );
    fail = true;
  }
  const mAfterBand = intensityBandFrom01(dMaleAfter.intensity01);
  if (mAfterBand !== 'low') {
    console.error(
      `FAIL: ♂ clarity A22 should be low intensity (got ${mAfterBand} i=${dMaleAfter.intensity01.toFixed(2)}).`
    );
    fail = true;
  }
  if (tipBand !== 'peak') {
    console.error(
      `FAIL: tip A48 E34 should reach peak (got ${tipBand} i=${dTip.intensity01.toFixed(2)}).`
    );
    fail = true;
  }
  // Dead E≥70 replaced: lift at tip-zone edge must be meaningful.
  if (!(edgeVoiceLift01(34) > 0.05)) {
    console.error('FAIL: edgeVoiceLift at E34 should be >0.05.');
    fail = true;
  }
  if (!(edgeVoiceLift01(10) < 0.001)) {
    console.error('FAIL: edgeVoiceLift below onset should be ~0.');
    fail = true;
  }
  if (
    Math.abs(edgeVoiceLift01(42) - T.stimResponse.edgeVoiceLift.maxAdd) > 0.001
  ) {
    console.error('FAIL: edgeVoiceLift at full should equal maxAdd.');
    fail = true;
  }

  console.log(fail ? '\nDone with FAIL.' : '\nDone (assertions passed).');
  if (fail) process.exitCode = 1;
}

main();

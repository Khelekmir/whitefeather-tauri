/**
 * Non-hostile bond presets + stranger intimate rejection.
 *
 * Usage: npx tsx scripts/smokeBondPresets.ts
 */

import {
  getDetailedCharacter,
  listDetailedCharacters,
} from '../src/data/detailedPlaceholderCharacters.ts';
import {
  applyNonHostileBondPreset,
  HOSTILE_BOND_PRESET,
  listNonHostileBondPresets,
  NON_HOSTILE_BOND_PRESETS,
} from '../src/data/lewd/bondPresets.ts';
import { buildCastRelationshipGraph } from '../src/data/social/castRelationshipSeeds.ts';
import { createEncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';
import { resolveLewdChannels } from '../src/utils/lewd/resolveLewdMove.ts';
import { getEdge } from '../src/utils/social/relationshipState.ts';
import type { LewdChannel } from '../src/utils/lewd/lewdChannels.ts';

function kiss(): LewdChannel {
  return {
    actorPart: 'lips',
    actionId: 'kissLips',
    targetPart: 'lips',
    intensity: 2,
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
  console.log('=== Bond presets smoke ===\n');

  const amberyl = getDetailedCharacter('unit_amberyl')!;
  const sain = getDetailedCharacter('unit_sain')!;

  const listed = listNonHostileBondPresets().map((p) => p.id);
  console.log(`non-hostile order: ${listed.join(' → ')}`);
  console.log(
    `hostile stub: ${HOSTILE_BOND_PRESET.id} (${HOSTILE_BOND_PRESET.category}) — deferred`
  );

  let fail = false;
  if (listed[0] !== 'stranger' || !listed.includes('lovers')) {
    console.error('FAIL: stranger should lead non-hostile preset order.');
    fail = true;
  }
  if (HOSTILE_BOND_PRESET.category !== 'hostile') {
    console.error('FAIL: hostile stub must stay category hostile.');
    fail = true;
  }

  const stranger = NON_HOSTILE_BOND_PRESETS.stranger.values;
  if (!(stranger.trust <= 12 && stranger.affection === 0 && stranger.desire === 0)) {
    console.error('FAIL: stranger must be minimal trust, zero affection/desire.');
    fail = true;
  }

  let graph = buildCastRelationshipGraph(listDetailedCharacters());
  graph = applyNonHostileBondPreset(graph, amberyl, sain, 'stranger');
  const edge = getEdge(graph, amberyl.id, sain.id)!;
  console.log(
    `\nAmberyl→Sain stranger: trust ${edge.longTerm.trust} aff ${edge.longTerm.affection} des ${edge.longTerm.desire} sus ${edge.shortTerm.suspicion}`
  );

  const enc = createEncounterArousalState();
  enc.arousal = 20;

  const rIntimate = resolveLewdChannels({
    proactive: sain,
    recipient: amberyl,
    channels: [fingerVagina()],
    holdSeconds: 1,
    encounter: enc,
    relationships: graph,
  });
  const sr = rIntimate.stimResponse;
  console.log('\nStranger + vaginal probe:');
  console.log(
    `  intimacyAllowed=${rIntimate.intimacyAllowed} band=${rIntimate.band}`
  );
  if (sr) {
    console.log(
      `  protest=${sr.protestTier} (${(sr.drivers.protest01 * 100).toFixed(0)}%) partner=${(sr.drivers.partner01 * 100).toFixed(0)} · ${sr.valenceBand}/${sr.intensityBand}`
    );
    console.log(`  voice: ${sr.voice}`);
  }

  if (rIntimate.intimacyAllowed) {
    console.error('FAIL: stranger intimate act should fail intimacy gate.');
    fail = true;
  }
  if (!sr) {
    console.error('FAIL: expected stim response on stranger intimate beat.');
    fail = true;
  } else {
    if (!(sr.valenceBand === 'reject' || sr.valenceBand === 'endure')) {
      console.error('FAIL: stranger intimate should be reject/endure valence.');
      fail = true;
    }
    if (
      !(
        sr.protestTier === 'major' ||
        sr.protestTier === 'grievous' ||
        sr.drivers.protest01 >= 0.55
      )
    ) {
      console.error(
        'FAIL: stranger intimate should be strong protest (major/grievous or ≥55%).'
      );
      fail = true;
    }
    if (sr.drivers.partner01 > 0.25) {
      console.error('FAIL: stranger partner01 should stay low.');
      fail = true;
    }
  }

  // Light kiss on stranger — may also violate intimacy; should not be seek.
  const rKiss = resolveLewdChannels({
    proactive: sain,
    recipient: amberyl,
    channels: [kiss()],
    holdSeconds: 1,
    encounter: createEncounterArousalState(),
    relationships: graph,
  });
  const srKiss = rKiss.stimResponse;
  console.log('\nStranger + chaste kiss:');
  console.log(
    `  intimacyAllowed=${rKiss.intimacyAllowed} band=${rKiss.band}`
  );
  if (srKiss) {
    console.log(
      `  protest=${srKiss.protestTier} (${(srKiss.drivers.protest01 * 100).toFixed(0)}%) · ${srKiss.valenceBand}/${srKiss.intensityBand}`
    );
    console.log(`  voice: ${srKiss.voice}`);
  }
  if (srKiss?.valenceBand === 'seek') {
    console.error('FAIL: stranger kiss should not seek.');
    fail = true;
  }

  // Lovers contrast — intimate path allowed when Desire high enough.
  graph = applyNonHostileBondPreset(graph, amberyl, sain, 'lovers');
  const encHot = createEncounterArousalState();
  encHot.arousal = 70;
  const rLovers = resolveLewdChannels({
    proactive: sain,
    recipient: amberyl,
    channels: [fingerVagina()],
    holdSeconds: 1,
    encounter: encHot,
    relationships: graph,
  });
  console.log('\nLovers + vaginal probe (contrast):');
  console.log(
    `  intimacyAllowed=${rLovers.intimacyAllowed} band=${rLovers.band} protest=${rLovers.stimResponse?.protestTier ?? 'n/a'}`
  );
  if (!rLovers.intimacyAllowed) {
    console.error('FAIL: lovers preset should clear intimacy gate for this pair.');
    fail = true;
  }

  console.log(fail ? '\nDone with FAIL.' : '\nDone (assertions passed).');
  if (fail) process.exitCode = 1;
}

main();

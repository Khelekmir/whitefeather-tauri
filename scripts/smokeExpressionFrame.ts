/**
 * Situational stim expression: private vs discreetAudience at same heat.
 *
 * Usage: npx tsx scripts/smokeExpressionFrame.ts
 */

import {
  getDetailedCharacter,
  listDetailedCharacters,
} from '../src/data/detailedPlaceholderCharacters.ts';
import { applyNonHostileBondPreset } from '../src/data/lewd/bondPresets.ts';
import { buildCastRelationshipGraph } from '../src/data/social/castRelationshipSeeds.ts';
import { createEncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';
import { resolveLewdChannels } from '../src/utils/lewd/resolveLewdMove.ts';
import type { LewdChannel } from '../src/utils/lewd/lewdChannels.ts';

function covertMons(): LewdChannel {
  return {
    actorPart: 'handPalm',
    actionId: 'palmRub',
    targetPart: 'monsVenus',
    intensity: 2,
    clothingAccess: 'over',
  };
}

function holdHip(): LewdChannel {
  return {
    actorPart: 'handPalm',
    actionId: 'handHold',
    targetPart: 'hip',
    intensity: 2,
  };
}

function main(): void {
  console.log('=== Expression frame smoke (private vs discreet) ===\n');

  const amberyl = getDetailedCharacter('unit_amberyl')!;
  const sain = getDetailedCharacter('unit_sain')!;
  let graph = buildCastRelationshipGraph(listDetailedCharacters());
  // Lovers so over-cloth mons clears intimacy; heat is from encounter A.
  graph = applyNonHostileBondPreset(graph, amberyl, sain, 'lovers');

  const enc = createEncounterArousalState();
  enc.arousal = 72;
  enc.edge = 35;
  enc.posture = 'seated';

  const channels = [holdHip(), covertMons()];
  let fail = false;

  const rPrivate = resolveLewdChannels({
    proactive: sain,
    recipient: amberyl,
    channels,
    holdSeconds: 1,
    encounter: { ...enc },
    relationships: graph,
    expressionFrame: 'private',
  });

  const rDiscreet = resolveLewdChannels({
    proactive: sain,
    recipient: amberyl,
    channels,
    holdSeconds: 1,
    encounter: { ...enc },
    relationships: graph,
    expressionFrame: 'discreetAudience',
  });

  const sp = rPrivate.stimResponse;
  const sd = rDiscreet.stimResponse;

  console.log('Lovers Sain→Amberyl · over-cloth mons @ A72 (cradle-like):');
  if (sp) {
    console.log(
      `  private:  frame=${sp.expressionFrame} · ${sp.valenceBand}/${sp.intensityBand} · ${sp.entryId}`
    );
    console.log(`    voice: ${sp.voice}`);
    console.log(`    action: ${sp.action}`);
  }
  if (sd) {
    console.log(
      `  discreet: frame=${sd.expressionFrame} · ${sd.valenceBand}/${sd.intensityBand} · ${sd.entryId}`
    );
    console.log(`    voice: ${sd.voice}`);
    console.log(`    action: ${sd.action}`);
  }

  if (!sp || !sd) {
    console.error('FAIL: both frames should yield stim packets.');
    fail = true;
  } else {
    if (sp.expressionFrame !== 'private') {
      console.error('FAIL: private packet expressionFrame');
      fail = true;
    }
    if (sd.expressionFrame !== 'discreetAudience') {
      console.error('FAIL: discreet packet expressionFrame');
      fail = true;
    }
    // Same felt heat — drivers within a whisker (resolve may nudge arousal slightly).
    const dA = Math.abs(sp.drivers.arousal01 - sd.drivers.arousal01);
    const dV = Math.abs(sp.drivers.valence01 - sd.drivers.valence01);
    if (dA > 0.05 || dV > 0.08) {
      console.error(
        `FAIL: drivers should match across expression (dA=${dA.toFixed(3)} dV=${dV.toFixed(3)})`
      );
      fail = true;
    }
    if (sp.valenceBand !== sd.valenceBand || sp.intensityBand !== sd.intensityBand) {
      console.error(
        `FAIL: bands should match (presentation-only). private=${sp.valenceBand}/${sp.intensityBand} discreet=${sd.valenceBand}/${sd.intensityBand}`
      );
      fail = true;
    }
    if (!sd.entryId.startsWith('da-')) {
      console.error(
        `FAIL: discreet should use da-* lexicon entry (got ${sd.entryId})`
      );
      fail = true;
    }
    if (sd.entryId === sp.entryId) {
      console.error('FAIL: discreet entry should differ from private generic.');
      fail = true;
    }
    // Discreet lines should not sound like open seek moans from generic seek banks.
    if (/yes— yes—|don’t stop—(?!\s*almost)|please—!/i.test(sd.voice) && !/whisper|smother|bitten|soundless|muffled/i.test(sd.voice + sd.action + sd.motion)) {
      // soft check — entry id is the hard assert
    }
  }

  // Default omit → private
  const rDefault = resolveLewdChannels({
    proactive: sain,
    recipient: amberyl,
    channels: [holdHip()],
    holdSeconds: 1,
    encounter: createEncounterArousalState(),
    relationships: graph,
  });
  if (rDefault.stimResponse?.expressionFrame !== 'private') {
    console.error('FAIL: omitted expressionFrame should default to private.');
    fail = true;
  } else {
    console.log('\nOmitted frame defaults to private — ok');
  }

  console.log(fail ? '\nDone with FAIL.' : '\nDone (assertions passed).');
  if (fail) process.exitCode = 1;
}

main();

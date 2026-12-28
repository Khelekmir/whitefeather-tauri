/**
 * Orifice practice → accommodation (fiftieth time milder than first).
 *
 * Usage: npx tsx scripts/smokeOrificePractice.ts
 */

import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import { evaluateOrificeComfort } from '../src/utils/lewd/orificeComfort.ts';
import {
  addOrificeEncounters,
  orificePractice01,
  orificePracticeMods,
  practiceSecondsToEncounters,
} from '../src/utils/lewd/orificePractice.ts';
import { ensureAnalBaselineSlick } from '../src/utils/lewd/orificePlayState.ts';
import type { LewdChannel } from '../src/utils/lewd/lewdChannels.ts';

function clone(id: string): DetailedUnit {
  const u = getDetailedCharacter(id)!;
  return ensureAnalBaselineSlick(structuredClone(u) as DetailedUnit);
}

function shaft(intensity = 5): LewdChannel {
  return {
    actorPart: 'penisShaft',
    actionId: 'thrust',
    targetPart: 'rectumDeep',
    intensity,
  };
}

function main(): void {
  console.log('=== Orifice practice / accommodation smoke ===\n');

  const virgin = clone('unit_amberyl');
  const practiced = addOrificeEncounters(clone('unit_amberyl'), 'anal', 50);
  const natalie = clone('unit_natalie');
  const dorcas = getDetailedCharacter('unit_dorcas')!;
  const sain = getDetailedCharacter('unit_sain')!;

  console.log(
    `Amberyl virgin practice01=${orificePractice01(virgin, 'anal').toFixed(3)}`
  );
  console.log(
    `Amberyl 50× anal practice01=${orificePractice01(practiced, 'anal').toFixed(3)}`
  );
  console.log(
    `Natalie anal encounters=${natalie.lewdStats.static.experience.anal.encounters} practice01=${orificePractice01(natalie, 'anal').toFixed(3)}`
  );

  const dil = 0.85;
  const play = {
    anal: {
      dilation01: dil,
      stretchFatigue01: 0,
      raw01: 0,
      lastSizeRank: 5,
    },
  };

  const v = evaluateOrificeComfort({
    channel: shaft(),
    recipient: virgin,
    giver: sain,
    orificePlay: play,
    holdSeconds: 4,
  })!;
  const p = evaluateOrificeComfort({
    channel: shaft(),
    recipient: practiced,
    giver: sain,
    orificePlay: play,
    holdSeconds: 4,
  })!;

  console.log(`\nAmberyl×Sain shaft @ ${(dil * 100).toFixed(0)}% dil:`);
  console.log(
    `  virgin:    ${v.band} fit=${v.fit.toFixed(2)} jump=${v.jumpSteps} phys=${v.physPerSec.toFixed(2)} · ${v.note.includes('prac=') ? v.note.match(/prac=\d+%/)?.[0] : ''}`
  );
  console.log(
    `  practiced: ${p.band} fit=${p.fit.toFixed(2)} jump=${p.jumpSteps} phys=${p.physPerSec.toFixed(2)} · ${p.note.match(/prac=\d+%/)?.[0] ?? ''}`
  );

  const mods0 = orificePracticeMods(virgin, 'anal');
  const mods50 = orificePracticeMods(practiced, 'anal');
  console.log(
    `\nMods: virgin stretch×${mods0.stretchMult.toFixed(2)} jump×${mods0.jumpPhysMult.toFixed(2)} cap+${mods0.capacityBonus.toFixed(2)}`
  );
  console.log(
    `      50×    stretch×${mods50.stretchMult.toFixed(2)} jump×${mods50.jumpPhysMult.toFixed(2)} cap+${mods50.capacityBonus.toFixed(2)}`
  );

  let fail = false;
  if (!(orificePractice01(practiced, 'anal') > orificePractice01(virgin, 'anal') + 0.5)) {
    console.error('FAIL: 50 encounters should raise practice01 substantially.');
    fail = true;
  }
  if (!(p.physPerSec < v.physPerSec - 0.3 || p.jumpSteps < v.jumpSteps)) {
    console.error('FAIL: practiced Amberyl should take less stress than virgin at same prep.');
    fail = true;
  }
  if (!(natalie.lewdStats.static.experience.anal.encounters >= 6)) {
    console.error('FAIL: Natalie should be authored with anal practice.');
    fail = true;
  }

  // Session-primary: 50s drip → 1 session; scene cap (maxSessionsPerScene=1)
  // is applied in resolveLewdMove, not in this converter.
  const conv = practiceSecondsToEncounters(90);
  console.log(`\n90s accepting → +${conv.grant} session(s), rem ${conv.remainderSeconds}s`);
  if (conv.grant !== 1 || conv.remainderSeconds !== 40) {
    console.error('FAIL: 90s should grant 1 session at 50s/each with 40s remainder.');
    fail = true;
  }
  const convShort = practiceSecondsToEncounters(49);
  if (convShort.grant !== 0) {
    console.error('FAIL: 49s should not yet grant a session.');
    fail = true;
  }

  console.log(fail ? '\nDone with FAIL.' : '\nDone (assertions passed).');
  if (fail) process.exitCode = 1;
}

main();

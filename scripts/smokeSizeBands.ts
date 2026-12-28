/**
 * Insertable bands: plug S/M/L vs penis shaft classes + receiver capacity.
 *
 * Usage: npx tsx scripts/smokeSizeBands.ts
 */

import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import {
  ANAL_PLUG_SIZE_CLASS,
  INSERTABLE_SIZE_RANK,
  penisShaftClassFromSize,
  sizeRank,
} from '../src/utils/lewd/insertableSize.ts';
import {
  evaluateOrificeComfort,
  type OrificeComfortResult,
} from '../src/utils/lewd/orificeComfort.ts';
import {
  ensureAnalBaselineSlick,
  type OrificePlayByFamily,
} from '../src/utils/lewd/orificePlayState.ts';
import type { LewdChannel } from '../src/utils/lewd/lewdChannels.ts';

function clone(id: string): DetailedUnit {
  const u = getDetailedCharacter(id);
  if (!u) throw new Error(`missing ${id}`);
  return ensureAnalBaselineSlick(structuredClone(u) as DetailedUnit);
}

function shaftCh(intensity = 5): LewdChannel {
  return {
    actorPart: 'penisShaft',
    actionId: 'thrust',
    targetPart: 'rectumDeep',
    intensity,
  };
}

function tipCh(intensity = 3): LewdChannel {
  return {
    actorPart: 'penisHead',
    actionId: 'thrust',
    targetPart: 'anus',
    intensity,
  };
}

function evalAt(
  recipient: DetailedUnit,
  giver: DetailedUnit,
  dilation01: number,
  channel: LewdChannel
): OrificeComfortResult {
  const play: OrificePlayByFamily = {
    anal: {
      dilation01,
      stretchFatigue01: 0,
      raw01: 0,
      lastSizeRank: 5,
    },
  };
  const r = evaluateOrificeComfort({
    channel,
    recipient,
    giver,
    orificePlay: play,
    holdSeconds: 4,
  });
  if (!r) throw new Error('null orifice eval');
  return r;
}

function main(): void {
  console.log('=== Size band smoke ===\n');
  console.log('Ranks:');
  for (const [k, v] of Object.entries(INSERTABLE_SIZE_RANK)) {
    console.log(`  ${k.padEnd(16)} ${v}`);
  }
  console.log('\nPlug map:');
  for (const b of ['S', 'M', 'L'] as const) {
    const cls = ANAL_PLUG_SIZE_CLASS[b];
    console.log(`  plug ${b} → ${cls} rank ${sizeRank(cls)}`);
  }

  const amberyl = clone('unit_amberyl');
  const lyn = clone('unit_lyn');
  const florina = clone('unit_florina');
  const natalie = clone('unit_natalie');
  const sain = getDetailedCharacter('unit_sain')!;
  const kent = getDetailedCharacter('unit_kent')!;
  const dorcas = getDetailedCharacter('unit_dorcas')!;
  const wil = getDetailedCharacter('unit_wil')!;

  console.log('\nPenis shaft classes:');
  for (const u of [kent, wil, sain, dorcas]) {
    const sz = u.lewdStats.static.appearance?.penisSize;
    const cls = penisShaftClassFromSize(sz);
    console.log(
      `  ${u.name.padEnd(10)} size=${sz} → ${cls} rank ${sizeRank(cls)}`
    );
  }

  // Plug L parity: Amberyl vs Lyn at same dilation (both average anal)
  const dilForPlugL = 0.92;
  const plugLLike = shaftCh(4); // average penis = plug L rank
  // Use Kent (average) as stand-in for plug L girth
  const aPlug = evalAt(amberyl, kent, dilForPlugL, plugLLike);
  const lPlug = evalAt(lyn, kent, dilForPlugL, plugLLike);
  console.log(`\nPlug-L-equivalent shaft @ ${(dilForPlugL * 100).toFixed(0)}% dil:`);
  console.log(
    `  Amberyl: ${aPlug.band} fit=${aPlug.fit.toFixed(2)} jump=${aPlug.jumpSteps} phys=${aPlug.physPerSec.toFixed(2)}`
  );
  console.log(
    `  Lyn:     ${lPlug.band} fit=${lPlug.fit.toFixed(2)} jump=${lPlug.jumpSteps} phys=${lPlug.physPerSec.toFixed(2)}`
  );

  // Amberyl×Sain vs Lyn×Kent at same prep (soft imposing vs average)
  const dilPrep = 0.88;
  const aSain = evalAt(amberyl, sain, dilPrep, shaftCh(5));
  const lKent = evalAt(lyn, kent, dilPrep, shaftCh(5));
  console.log(`\nShaft @ ${(dilPrep * 100).toFixed(0)}% dil (same prep):`);
  console.log(
    `  Amberyl×Sain (${aSain.sizeClass}): ${aSain.band} fit=${aSain.fit.toFixed(2)} jump=${aSain.jumpSteps} phys=${aSain.physPerSec.toFixed(2)}`
  );
  console.log(
    `  Lyn×Kent (${lKent.sizeClass}):     ${lKent.band} fit=${lKent.fit.toFixed(2)} jump=${lKent.jumpSteps} phys=${lKent.physPerSec.toFixed(2)}`
  );

  // Dorcas imposing vs Natalie accommodating vaginal — use anal for parity with plug story
  const dNat = evalAt(natalie, dorcas, 0.9, shaftCh(5));
  const dFlo = evalAt(florina, dorcas, 0.9, shaftCh(5));
  console.log(`\nDorcas imposing @ 90% dil:`);
  console.log(
    `  Natalie (avg anal):  ${dNat.band} fit=${dNat.fit.toFixed(2)} jump=${dNat.jumpSteps} phys=${dNat.physPerSec.toFixed(2)}`
  );
  console.log(
    `  Florina (petite):    ${dFlo.band} fit=${dFlo.fit.toFixed(2)} jump=${dFlo.jumpSteps} phys=${dFlo.physPerSec.toFixed(2)}`
  );

  // Tip stays tip even for Dorcas
  const tip = evalAt(amberyl, dorcas, 0.7, tipCh(3));
  console.log(
    `\nDorcas gentle tip @ 70%: sizeClass=${tip.sizeClass} (expect penisTip)`
  );

  let fail = false;
  if (Math.abs(aPlug.fit - lPlug.fit) > 0.05) {
    console.error('FAIL: Amberyl/Lyn should match on plug-L-equivalent girth.');
    fail = true;
  }
  if (!(aSain.jumpSteps > lKent.jumpSteps || aSain.physPerSec > lKent.physPerSec)) {
    console.error('FAIL: Amberyl×Sain should stress more than Lyn×Kent at same prep.');
    fail = true;
  }
  if (!(dFlo.jumpSteps > dNat.jumpSteps || dFlo.physPerSec > dNat.physPerSec)) {
    console.error('FAIL: Florina petite should struggle more than Natalie with Dorcas.');
    fail = true;
  }
  if (tip.sizeClass !== 'penisTip') {
    console.error('FAIL: gentle tip should stay penisTip even for imposing giver.');
    fail = true;
  }
  if (sizeRank('toyS') !== sizeRank('thumb')) {
    console.error('FAIL: plug S should match thumb rank.');
    fail = true;
  }
  if (sizeRank('toyM') !== sizeRank('penisTip')) {
    console.error('FAIL: plug M should match penisTip rank.');
    fail = true;
  }
  if (sizeRank('toyL') !== sizeRank('penis')) {
    console.error('FAIL: plug L should match average penis rank.');
    fail = true;
  }
  if (!(sizeRank('penisImposing') > sizeRank('toyL'))) {
    console.error('FAIL: imposing should rank above plug L.');
    fail = true;
  }

  console.log(fail ? '\nDone with FAIL.' : '\nDone (assertions passed).');
  if (fail) process.exitCode = 1;
}

main();

/**
 * Flirt embrace · kiss · squeeze preload + gender lock filter.
 *
 * Usage: npx tsx scripts/smokeFlirtEmbracePreload.ts
 */

import {
  getLewdPreload,
  listLewdPreloads,
  preloadFitsPair,
  preloadGenderLockLabel,
} from '../src/data/lewd/lewdPreloads.ts';
import { expandPreload } from '../src/utils/lewd/expandPreload.ts';
import { getLewdAction } from '../src/utils/lewd/lewdCatalogAccess.ts';

function main(): void {
  console.log('=== Flirt embrace preload smoke ===\n');

  const def = getLewdPreload('flirt_embrace_kiss_squeeze');
  if (!def) {
    console.error('FAIL: missing flirt_embrace_kiss_squeeze');
    process.exitCode = 1;
    return;
  }

  console.log(`label: ${def.label}`);
  console.log(`lock: ${preloadGenderLockLabel(def)}`);
  console.log(`recipientSex: ${def.recipientSex}`);

  const expanded = expandPreload('flirt_embrace_kiss_squeeze', 'chaste');
  if (!expanded) {
    console.error('FAIL: expand returned null');
    process.exitCode = 1;
    return;
  }

  console.log(
    `\nchaste: ${expanded.phases.length} phases · ${expanded.totalSeconds}s`
  );
  for (const p of expanded.phases) {
    const loci = p.channels
      .map((c) => `${c.actionId}→${c.targetPart}@${c.intensity}`)
      .join(' + ');
    console.log(`  [${p.durationSeconds}s] ${p.label}: ${loci}`);
  }

  let fail = false;

  if (def.recipientSex !== 'F') {
    console.error('FAIL: should be recipientSex F');
    fail = true;
  }
  if (!(expanded.totalSeconds >= 10 && expanded.totalSeconds <= 20)) {
    console.error('FAIL: expected short ~12s sequence');
    fail = true;
  }

  for (const p of expanded.phases) {
    for (const c of p.channels) {
      const action = getLewdAction(c.actionId);
      if (!action) {
        console.error(`FAIL: unknown action ${c.actionId}`);
        fail = true;
        continue;
      }
      if (!action.targets.includes(c.targetPart)) {
        console.error(
          `FAIL: ${c.actionId} cannot target ${c.targetPart}`
        );
        fail = true;
      }
    }
  }

  const kissPhase = expanded.phases.find((p) => /kiss/i.test(p.label));
  const squeezePhase = expanded.phases.find((p) => /squeez/i.test(p.label));
  if (!kissPhase?.channels.some((c) => c.actionId === 'kissLips' && c.targetPart === 'lips')) {
    console.error('FAIL: missing chaste lip kiss locus');
    fail = true;
  }
  if (
    !squeezePhase?.channels.some(
      (c) => c.targetPart === 'buttockMain' && c.intensity <= 3
    )
  ) {
    console.error('FAIL: missing light buttock squeeze');
    fail = true;
  }

  if (!preloadFitsPair(def, { giverSex: 'M', recipientSex: 'F' })) {
    console.error('FAIL: M→F should fit');
    fail = true;
  }
  if (!preloadFitsPair(def, { giverSex: 'F', recipientSex: 'F' })) {
    console.error('FAIL: F→F should fit (giver unlocked)');
    fail = true;
  }
  if (preloadFitsPair(def, { giverSex: 'M', recipientSex: 'M' })) {
    console.error('FAIL: M→M should not fit');
    fail = true;
  }

  const onF = listLewdPreloads({ recipientSex: 'F' }).map((p) => p.id);
  const onM = listLewdPreloads({ recipientSex: 'M' }).map((p) => p.id);
  console.log(`\npreloads on F: ${onF.join(', ')}`);
  console.log(`preloads on M: ${onM.join(', ')}`);

  if (!onF.includes('flirt_embrace_kiss_squeeze')) {
    console.error('FAIL: should list for recipient F');
    fail = true;
  }
  if (onM.includes('flirt_embrace_kiss_squeeze')) {
    console.error('FAIL: should hide for recipient M');
    fail = true;
  }
  if (!onM.includes('give_shoulder_rub')) {
    console.error('FAIL: shoulder rub should remain for M recipient');
    fail = true;
  }

  console.log(fail ? '\nDone with FAIL.' : '\nDone (assertions passed).');
  if (fail) process.exitCode = 1;
}

main();

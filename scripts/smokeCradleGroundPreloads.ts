/**
 * Ground cradle preloads: idle rub + covert groin, with position metadata.
 *
 * Usage: npx tsx scripts/smokeCradleGroundPreloads.ts
 */

import {
  CRADLE_GROUND_POSITION,
  formatPreloadPosition,
  getLewdPreload,
  listLewdPreloads,
  preloadFitsPair,
} from '../src/data/lewd/lewdPreloads.ts';
import { expandPreload } from '../src/utils/lewd/expandPreload.ts';
import { getLewdAction } from '../src/utils/lewd/lewdCatalogAccess.ts';

function assertChannels(
  preloadId: string,
  variantId: string,
  fail: { v: boolean }
): void {
  const expanded = expandPreload(preloadId, variantId);
  if (!expanded) {
    console.error(`FAIL: expand ${preloadId}/${variantId} null`);
    fail.v = true;
    return;
  }
  console.log(
    `\n${preloadId}/${variantId}: ${expanded.phases.length} phases · ${expanded.totalSeconds}s` +
      (expanded.position
        ? ` · ${formatPreloadPosition(expanded.position)}`
        : '')
  );
  for (const p of expanded.phases) {
    const loci = p.channels
      .map(
        (c) =>
          `${c.actionId}→${c.targetPart}@${c.intensity}` +
          (c.clothingAccess ? `[${c.clothingAccess}]` : '')
      )
      .join(' + ');
    console.log(`  [${p.durationSeconds}s] ${p.label}: ${loci}`);
    for (const c of p.channels) {
      const action = getLewdAction(c.actionId);
      if (!action) {
        console.error(`FAIL: unknown action ${c.actionId}`);
        fail.v = true;
        continue;
      }
      if (!action.targets.includes(c.targetPart)) {
        console.error(
          `FAIL: ${c.actionId} cannot target ${c.targetPart} (${p.label})`
        );
        fail.v = true;
      }
    }
  }
  if (!(expanded.totalSeconds >= 50 && expanded.totalSeconds <= 80)) {
    console.error(
      `FAIL: ${preloadId} expected ~64s, got ${expanded.totalSeconds}`
    );
    fail.v = true;
  }
  if (
    !expanded.position ||
    expanded.position.posture !== 'seatedGround' ||
    expanded.position.arrangement !== 'cradledFromBehind'
  ) {
    console.error(`FAIL: ${preloadId} missing cradle ground position`);
    fail.v = true;
  }
}

function main(): void {
  console.log('=== Cradle ground preloads smoke ===\n');
  const fail = { v: false };

  const idle = getLewdPreload('cradle_ground_idle_rub');
  const covert = getLewdPreload('cradle_ground_covert_groin');
  if (!idle || !covert) {
    console.error('FAIL: missing cradle preload defs');
    process.exitCode = 1;
    return;
  }

  console.log(`idle: ${idle.label}`);
  console.log(`  ${idle.blurb}`);
  console.log(`  position: ${formatPreloadPosition(idle.position)}`);
  console.log(`covert: ${covert.label}`);
  console.log(`  ${covert.blurb}`);
  console.log(`  position: ${formatPreloadPosition(covert.position)}`);

  if (idle.recipientSex !== 'F' || covert.recipientSex !== 'F') {
    console.error('FAIL: both should lock recipientSex F');
    fail.v = true;
  }
  if (
    JSON.stringify(idle.position) !== JSON.stringify(CRADLE_GROUND_POSITION) ||
    JSON.stringify(covert.position) !== JSON.stringify(CRADLE_GROUND_POSITION)
  ) {
    console.error('FAIL: both should share CRADLE_GROUND_POSITION');
    fail.v = true;
  }

  // M→F and F→F both allowed (giver unlocked).
  if (!preloadFitsPair(idle, { giverSex: 'M', recipientSex: 'F' })) {
    console.error('FAIL: idle should allow M→F');
    fail.v = true;
  }
  if (!preloadFitsPair(idle, { giverSex: 'F', recipientSex: 'F' })) {
    console.error('FAIL: idle should allow F→F');
    fail.v = true;
  }
  if (preloadFitsPair(idle, { giverSex: 'M', recipientSex: 'M' })) {
    console.error('FAIL: idle should reject male recipient');
    fail.v = true;
  }

  assertChannels('cradle_ground_idle_rub', 'idle', fail);
  assertChannels('cradle_ground_idle_rub', 'warm', fail);
  assertChannels('cradle_ground_covert_groin', 'discreet', fail);
  assertChannels('cradle_ground_covert_groin', 'bold', fail);

  const idleExp = expandPreload('cradle_ground_idle_rub', 'idle')!;
  const hasArm = idleExp.phases.some((p) =>
    p.channels.some(
      (c) => c.targetPart === 'armUpper' || c.targetPart === 'armLower'
    )
  );
  const hasThigh = idleExp.phases.some((p) =>
    p.channels.some((c) => c.targetPart === 'thighFront')
  );
  const hasBelly = idleExp.phases.some((p) =>
    p.channels.some((c) => c.targetPart === 'bellyLower')
  );
  if (!hasArm || !hasThigh || !hasBelly) {
    console.error('FAIL: idle rub should touch arm, thigh, and belly');
    fail.v = true;
  }

  const covertExp = expandPreload('cradle_ground_covert_groin', 'discreet')!;
  const iliac = covertExp.phases.filter((p) =>
    p.channels.some((c) => c.targetPart === 'iliacRegion')
  );
  const mons = covertExp.phases.filter((p) =>
    p.channels.some((c) => c.targetPart === 'monsVenus')
  );
  if (iliac.length < 2 || mons.length < 2) {
    console.error('FAIL: covert should revisit iliac and mons');
    fail.v = true;
  }
  for (const p of [...iliac, ...mons]) {
    for (const c of p.channels) {
      if (
        (c.targetPart === 'iliacRegion' || c.targetPart === 'monsVenus') &&
        c.clothingAccess !== 'over'
      ) {
        console.error(
          `FAIL: covert ${c.targetPart} should stay clothingAccess over (${p.label})`
        );
        fail.v = true;
      }
    }
  }
  if (
    covertExp.phases.some((p) =>
      p.channels.some(
        (c) =>
          c.clothingAccess === 'displace' || c.clothingAccess === 'underneath'
      )
    )
  ) {
    console.error('FAIL: covert must not displace / underneath');
    fail.v = true;
  }

  const listed = listLewdPreloads({ recipientSex: 'F' }).map((p) => p.id);
  if (
    !listed.includes('cradle_ground_idle_rub') ||
    !listed.includes('cradle_ground_covert_groin')
  ) {
    console.error('FAIL: cradle preloads missing from F-recipient list');
    fail.v = true;
  }

  console.log(fail.v ? '\nDone with FAIL.' : '\nDone (assertions passed).');
  if (fail.v) process.exitCode = 1;
}

main();

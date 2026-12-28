/**
 * Early arousal rebalance: non-erotic idle hold vs erotic covert;
 * thirsty × innocent novelty restore.
 *
 * Usage: npx tsx scripts/smokeEarlyArousalNerf.ts
 */

import {
  getDetailedCharacter,
  listDetailedCharacters,
} from '../src/data/detailedPlaceholderCharacters.ts';
import { applyNonHostileBondPreset } from '../src/data/lewd/bondPresets.ts';
import { buildCastRelationshipGraph } from '../src/data/social/castRelationshipSeeds.ts';
import {
  createEncounterArousalState,
  noveltyBonusScale01,
  noveltyThirst01,
} from '../src/utils/lewd/encounterArousal.ts';
import { resolveLewdChannels } from '../src/utils/lewd/resolveLewdMove.ts';
import { expandPreload } from '../src/utils/lewd/expandPreload.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';

function withLust(unit: DetailedUnit, lust: number): DetailedUnit {
  return {
    ...unit,
    lewdStats: {
      ...unit.lewdStats,
      dynamic: { ...unit.lewdStats.dynamic, lust },
    },
  };
}

function runPreload(
  recipient: DetailedUnit,
  proactive: DetailedUnit,
  bond: 'cold' | 'warm' | 'lovers',
  preloadId: string,
  variant: string
): { A: number; softCap: number } {
  let graph = applyNonHostileBondPreset(
    buildCastRelationshipGraph(listDetailedCharacters()),
    recipient,
    proactive,
    bond
  );
  const exp = expandPreload(preloadId, variant)!;
  let enc = createEncounterArousalState();
  enc.posture = 'seated';
  let unit = recipient;
  let lastSoft = 0;
  for (const phase of exp.phases) {
    for (let t = 0; t < phase.durationSeconds; t++) {
      const r = resolveLewdChannels({
        proactive,
        recipient: unit,
        channels: phase.channels,
        holdSeconds: 1,
        encounter: enc,
        relationships: graph,
      });
      enc = r.encounter;
      unit = r.recipientAfterSoil;
      lastSoft = r.softCap;
      if (r.relationships) graph = r.relationships;
    }
  }
  return { A: +enc.arousal.toFixed(1), softCap: +lastSoft.toFixed(1) };
}

function main(): void {
  console.log('=== Early arousal nerf smoke ===\n');
  let fail = false;

  const amberyl = getDetailedCharacter('unit_amberyl')!;
  const sain = getDetailedCharacter('unit_sain')!;

  // Helpers
  const coldThirst = noveltyThirst01({ lust: 40, desire: 5, desireHeat: 0 });
  const hotThirst = noveltyThirst01({ lust: 85, desire: 70, desireHeat: 50 });
  const lowEro = noveltyBonusScale01(0.02, 0);
  const lowEroThirsty = noveltyBonusScale01(0.02, 1);
  const highEro = noveltyBonusScale01(0.4, 0);
  console.log(
    `helpers: coldThirst=${coldThirst.toFixed(2)} hotThirst=${hotThirst.toFixed(2)} ` +
      `lowEro=${lowEro.toFixed(2)} lowEroThirsty=${lowEroThirsty.toFixed(2)} highEro=${highEro.toFixed(2)}`
  );
  if (!(lowEro < 0.25 && lowEroThirsty > 0.7 && highEro > 0.9)) {
    console.error('FAIL: novelty scale helpers out of expected ranges.');
    fail = true;
  }
  if (!(hotThirst > coldThirst + 0.25)) {
    console.error('FAIL: hot thirst should clearly exceed cold.');
    fail = true;
  }

  const idleWarm = runPreload(
    amberyl,
    sain,
    'warm',
    'cradle_ground_idle_rub',
    'idle'
  );
  const covertWarm = runPreload(
    amberyl,
    sain,
    'warm',
    'cradle_ground_covert_groin',
    'discreet'
  );
  const delta = covertWarm.A - idleWarm.A;
  console.log(`\nwarm idle A=${idleWarm.A} softCap=${idleWarm.softCap}`);
  console.log(
    `warm covert A=${covertWarm.A} softCap=${covertWarm.softCap} delta=${delta.toFixed(1)}`
  );
  if (!(delta >= 7)) {
    console.error(
      `FAIL: covert should end ≥7 A above idle (got ${delta.toFixed(1)}).`
    );
    fail = true;
  }
  if (!(idleWarm.A < 38)) {
    console.error(
      `FAIL: warm idle should stay modest (A<38); got ${idleWarm.A}.`
    );
    fail = true;
  }

  // Thirsty × innocent: high lust + cold bond idle vs low lust + cold idle
  const idleColdLow = runPreload(
    withLust(amberyl, 25),
    sain,
    'cold',
    'cradle_ground_idle_rub',
    'idle'
  );
  const idleColdHot = runPreload(
    withLust(amberyl, 88),
    sain,
    'cold',
    'cradle_ground_idle_rub',
    'idle'
  );
  console.log(
    `\ncold idle lowLust A=${idleColdLow.A} · highLust A=${idleColdHot.A} delta=${(idleColdHot.A - idleColdLow.A).toFixed(1)}`
  );
  if (!(idleColdHot.A > idleColdLow.A + 2.5)) {
    console.error(
      'FAIL: high lust should raise innocent-hold arousal vs low lust (cold bond).'
    );
    fail = true;
  }
  // Even thirsty innocent should not match warm covert erotic path.
  if (!(idleColdHot.A < covertWarm.A - 2)) {
    console.error(
      'FAIL: thirsty innocent hold should still sit below erotic covert path.'
    );
    fail = true;
  }

  console.log(fail ? '\nDone with FAIL.' : '\nDone (assertions passed).');
  if (fail) process.exitCode = 1;
}

main();

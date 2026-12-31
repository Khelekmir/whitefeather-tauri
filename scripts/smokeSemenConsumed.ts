/**
 * Phase F: semenConsumed counters + oral swallow stub.
 * Run: npx tsx scripts/smokeSemenConsumed.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import {
  applySemenDischargesToReproduction,
  GENERIC_UNTRACKED_FROM_ID,
} from '../src/utils/lewd/conception.ts';
import type { FluidDischargeEvent } from '../src/utils/lewd/fluidDischarge.ts';
import {
  applyDischargesToRecipientSoil,
  getEquippedItem,
  launderCrotchLayers,
  regionSoilScore,
} from '../src/utils/lewd/fluidSoil.ts';
import {
  applySwallowedDischargesToConsumed,
  channelsIncludeOralReceive,
  isOralReceiveTarget,
  readSemenConsumedByFromId,
  readSemenConsumedVolume01,
  recordSemenConsumed,
  swallowSemen,
} from '../src/utils/lewd/semenConsumed.ts';
import { LEWD_TUNING as T } from '../src/utils/lewd/lewdTuning.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function unitOf(id: string): DetailedUnit {
  const base = getDetailedCharacter(id);
  if (!base) throw new Error(`missing ${id}`);
  const kit = getCombatCastInventory(id);
  if (!kit) throw new Error(`missing kit ${id}`);
  const unit = structuredClone(base) as DetailedUnit;
  unit.equipment = { ...kit.equipment };
  return launderCrotchLayers(unit);
}

console.log('=== Phase F: semenConsumed ===');

// 1) Oral target detection.
{
  assert(isOralReceiveTarget('mouth'), 'mouth');
  assert(isOralReceiveTarget('throat'), 'throat');
  assert(channelsIncludeOralReceive(['clitoris', 'mouth']), 'mixed');
  assert(!channelsIncludeOralReceive(['vaginaShallow']), 'vaginal only');
  console.log('oral target detect OK');
}

// 2) record / swallow normalize fromId + accumulate by id.
{
  let u = unitOf('unit_amberyl');
  const a = swallowSemen(u, 0.5, 'unit_wil');
  u = a.unit;
  const share = T.cycle.semenConsumed.oralSwallowShare;
  assert(
    Math.abs(a.consumed01 - 0.5 * share) < 1e-6,
    `swallow share ${a.consumed01} vs ${0.5 * share}`
  );
  assert(a.fromId === 'unit_wil', 'cast fromId');
  const b = recordSemenConsumed(u, 0.2, 'bandit_x', { locus: 'mouth' });
  u = b.unit;
  assert(b.fromId === GENERIC_UNTRACKED_FROM_ID, 'non-cast → generic');
  const by = readSemenConsumedByFromId(u);
  assert(by['unit_wil']! > 0.3, 'wil bucket');
  assert(by[GENERIC_UNTRACKED_FROM_ID]! >= 0.2, 'generic bucket');
  assert(
    readSemenConsumedVolume01(u) ===
      (by['unit_wil'] ?? 0) + (by[GENERIC_UNTRACKED_FROM_ID] ?? 0),
    'total matches buckets'
  );
  console.log(
    `counters: Σ=${readSemenConsumedVolume01(u).toFixed(3)} wil=${by['unit_wil']!.toFixed(3)} generic=${by[GENERIC_UNTRACKED_FROM_ID]!.toFixed(3)}`
  );
}

// 3) Swallowed discharge skips crotch soil + cohorts; increments consumed.
{
  let u = unitOf('unit_amberyl');
  const d: FluidDischargeEvent = {
    fromId: 'unit_sain',
    fromSex: 'M',
    kind: 'semen',
    volume: 0.6,
    climaxIndex: 1,
    note: 'oral',
    swallowed: true,
  };
  const soil = applyDischargesToRecipientSoil(u, [d], true, {
    posture: 'standing',
  });
  u = soil.unit;
  const und = getEquippedItem(u, 'underwear')!;
  assert(regionSoilScore(und, 'crotch') < 1, 'no crotch soil on swallow');
  u = applySwallowedDischargesToConsumed(u, [d]).unit;
  u = applySemenDischargesToReproduction(u, [d], ['mouth']);
  assert(
    (u.lewdStats.dynamic.spermCohorts ?? []).length === 0,
    'no oral cohort'
  );
  assert(readSemenConsumedVolume01(u) > 0.4, 'consumed up');
  assert(
    readSemenConsumedByFromId(u)['unit_sain']! > 0.4,
    'sain identity retained'
  );
  console.log(
    `swallowed discharge: consumed=${readSemenConsumedVolume01(u).toFixed(3)} cohorts=0`
  );
}

// 4) Non-swallowed genital deposit still creates cohort (contrast).
{
  let u = unitOf('unit_amberyl');
  const d: FluidDischargeEvent = {
    fromId: 'unit_wil',
    fromSex: 'M',
    kind: 'semen',
    volume: 0.5,
    climaxIndex: 1,
    note: 'vaginal',
    site: 'vaginaShallow',
  };
  u = applySemenDischargesToReproduction(u, [d], ['vaginaShallow']);
  assert(
    (u.lewdStats.dynamic.spermCohorts ?? []).some((c) => c.fromId === 'unit_wil'),
    'genital cohort kept'
  );
  assert(readSemenConsumedVolume01(u) === 0, 'no consume on genital');
  console.log('genital cohort path unchanged OK');
}

console.log('\nPhase F smoke OK');

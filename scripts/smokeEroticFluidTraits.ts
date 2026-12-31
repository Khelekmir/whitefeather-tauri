/**
 * eroticFluidTraits + thin bladder reservoir.
 * Run: npx tsx scripts/smokeEroticFluidTraits.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import {
  advanceBladderFill,
  bladderFillForUnit,
  drainBladderFromSquirt,
  setBladderFill01,
} from '../src/utils/lewd/bladderFill.ts';
import {
  computeFemaleEjaculateVolume,
  computeFemaleSquirtVolume,
  femaleClimaxVolumeInputFromUnit,
} from '../src/utils/lewd/fluidDischarge.ts';
import { accrueVaginalSecretion } from '../src/utils/lewd/vaginalSecretion.ts';
import { LEWD_TUNING as T } from '../src/utils/lewd/lewdTuning.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const FEMALE_IDS = [
  'unit_amberyl',
  'unit_lyn',
  'unit_serra',
  'unit_florina',
  'unit_sapphira',
  'unit_natalie',
  'unit_lucy',
  'unit_blackfang_shaman_f',
  'unit_merc_deny',
] as const;

console.log('=== eroticFluidTraits + bladder ===\n');

for (const id of FEMALE_IDS) {
  const unit = structuredClone(getDetailedCharacter(id)) as DetailedUnit;
  assert(unit?.sex === 'F', `missing F ${id}`);
  const t = unit.lewdStats.static.eroticFluidTraits;
  assert(t, `${id} missing eroticFluidTraits`);
  assert(
    (t.arousalSecretionMult ?? 1) >= 0.7 &&
      (t.arousalSecretionMult ?? 1) <= 1.4,
    `${id} arousalSecretionMult`
  );
  assert(
    (t.ejaculateVolumeMult ?? 1) >= 0.7 &&
      (t.ejaculateVolumeMult ?? 1) <= 1.35,
    `${id} ejaculateVolumeMult`
  );
  assert(
    (t.bladderFillMult ?? 1) >= 0.75 && (t.bladderFillMult ?? 1) <= 1.35,
    `${id} bladderFillMult`
  );
  console.log(
    `${unit.name.padEnd(22)} sec×${(t.arousalSecretionMult ?? 1).toFixed(2)} ejac×${(t.ejaculateVolumeMult ?? 1).toFixed(2)} bladder×${(t.bladderFillMult ?? 1).toFixed(2)} fill ${bladderFillForUnit(unit).toFixed(2)}`
  );
}

// Secretion mult: Deny > Lucy at same arousal gate.
{
  const deny = structuredClone(getDetailedCharacter('unit_merc_deny'))!;
  const lucy = structuredClone(getDetailedCharacter('unit_lucy'))!;
  const d = accrueVaginalSecretion({
    unit: deny,
    encounterArousal: 70,
    holdSeconds: 8,
    genitalPlay: true,
  });
  const l = accrueVaginalSecretion({
    unit: lucy,
    encounterArousal: 70,
    holdSeconds: 8,
    genitalPlay: true,
  });
  assert(d.produced01 > l.produced01 * 1.2, 'Deny secretes more than Lucy');
  console.log(
    `\nsecretion 8s genital A70: Deny ${d.produced01.toFixed(4)} > Lucy ${l.produced01.toFixed(4)}`
  );
}

// Ejaculate mult from unit helper.
{
  const serra = structuredClone(getDetailedCharacter('unit_serra'))!;
  const lucy = structuredClone(getDetailedCharacter('unit_lucy'))!;
  const tip = { edgeAtClimax: 88, arousalAtClimax: 80, climaxCountAfter: 1 };
  const eS = computeFemaleEjaculateVolume(
    femaleClimaxVolumeInputFromUnit(serra, tip, {
      lubricationRate01: 0.85,
      orificeWet01: 0.4,
    })
  );
  const eL = computeFemaleEjaculateVolume(
    femaleClimaxVolumeInputFromUnit(lucy, tip, {
      lubricationRate01: 0.85,
      orificeWet01: 0.4,
    })
  );
  assert(eS > eL, `Serra Skene ${eS} > Lucy ${eL}`);
  console.log(`ejaculate: Serra ${eS.toFixed(3)} > Lucy ${eL.toFixed(3)}`);
}

// Bladder: drain then refill; Deny fills faster than Natalie.
{
  let deny = setBladderFill01(
    structuredClone(getDetailedCharacter('unit_merc_deny'))!,
    0
  );
  let natalie = setBladderFill01(
    structuredClone(getDetailedCharacter('unit_natalie'))!,
    0
  );
  deny = advanceBladderFill(deny, 4);
  natalie = advanceBladderFill(natalie, 4);
  const dFill = bladderFillForUnit(deny);
  const nFill = bladderFillForUnit(natalie);
  assert(dFill > nFill, `Deny refill ${dFill} > Natalie ${nFill}`);
  const expectedDeny = clampExpected(4, 1.22);
  assert(Math.abs(dFill - expectedDeny) < 1e-9, `Deny fill math ${dFill}`);

  let full = setBladderFill01(deny, 1);
  const vol = computeFemaleSquirtVolume(
    femaleClimaxVolumeInputFromUnit(full, {
      edgeAtClimax: 88,
      arousalAtClimax: 80,
      climaxCountAfter: 1,
    })
  );
  assert(vol > 0, 'full bladder squirts');
  full = drainBladderFromSquirt(full, vol);
  assert(bladderFillForUnit(full) < 1, 'drain lowers fill');
  console.log(
    `bladder 4h: Deny ${dFill.toFixed(3)} > Natalie ${nFill.toFixed(3)}; drain after vol ${vol.toFixed(3)} → ${bladderFillForUnit(full).toFixed(3)}`
  );
}

// Empty → no squirt volume even with tip heat.
{
  const s = computeFemaleSquirtVolume({
    edgeAtClimax: 90,
    arousalAtClimax: 90,
    climaxCountAfter: 1,
    lubricationRate01: 0.9,
    orificeWet01: 0.5,
    bladderFill01: 0,
  });
  assert(s === 0, 'empty bladder volume 0');
  console.log('empty bladder → squirt 0 OK');
}

function clampExpected(hours: number, mult: number): number {
  return Math.min(1, hours * T.cycle.bladder.fillPerHour * mult);
}

console.log('\nOK — eroticFluidTraits + bladder wired.');

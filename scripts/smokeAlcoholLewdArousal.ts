/**
 * BAC warmth and numbness on arousal, edge, erection, wetness, needA.
 * Run: npx tsx scripts/smokeAlcoholLewdArousal.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import {
  alcoholEmbarrassmentMult,
  alcoholLewdShape,
} from '../src/utils/lewd/alcoholLewdArousal.ts';
import { requiredArousalForAct } from '../src/utils/lewd/arousalGate.ts';
import { alcoholInhibitionBudgetCredit } from '../src/utils/lewd/bacLewdInhibition.ts';
import {
  createEncounterArousalState,
  updateEncounterArousal,
} from '../src/utils/lewd/encounterArousal.ts';
import { accrueVaginalSecretion } from '../src/utils/lewd/vaginalSecretion.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function clone(id: string): DetailedUnit {
  const u = getDetailedCharacter(id);
  if (!u) throw new Error(id);
  return structuredClone(u) as DetailedUnit;
}

function withBac(unit: DetailedUnit, bac: number): DetailedUnit {
  return {
    ...unit,
    socialStats: {
      ...unit.socialStats,
      dynamic: { ...unit.socialStats.dynamic, BAC: bac },
    },
  };
}

function tick(unit: DetailedUnit, arousal: number, edge: number, dt: number) {
  const state = createEncounterArousalState();
  state.arousal = arousal;
  state.edge = edge;
  return updateEncounterArousal(state, {
    psychQuality: 0.75,
    physioQuality: 0.35,
    erogenous: 0.72,
    deltaT: dt,
    sex: unit.sex,
    dispositionUnit: unit,
    lust: unit.lewdStats.dynamic.lust,
  });
}

console.log('=== alcohol lewd arousal ===\n');

const sainSober = tick(clone('unit_sain'), 8, 0, 3);
const sainTipsy = tick(withBac(clone('unit_sain'), 0.05), 8, 0, 3);
const sainLift = sainTipsy.arousal - sainSober.arousal;
assert(sainLift > 0.35, `Sain at 0.05 should climb warmer (${sainLift.toFixed(2)})`);
const sainEdgeSober = tick(clone('unit_sain'), 48, 20, 1);
const sainEdgeTipsy = tick(withBac(clone('unit_sain'), 0.05), 48, 20, 1);
assert(
  Math.abs(sainEdgeTipsy.edge - sainEdgeSober.edge) < 0.08,
  `Sain at 0.05 keeps his edge (${sainEdgeSober.edge.toFixed(2)} vs ${sainEdgeTipsy.edge.toFixed(2)})`
);
assert(alcoholLewdShape(withBac(clone('unit_sain'), 0.05)).numb01 === 0, 'numb starts at 0.05');

const floSober = tick(clone('unit_florina'), 8, 0, 3);
const floBuzz = tick(withBac(clone('unit_florina'), 0.06), 8, 0, 3);
const floGap = Math.abs(floBuzz.arousal - floSober.arousal);
assert(
  floGap < sainLift * 0.45,
  `Florina at 0.06 barely moves (${floGap.toFixed(2)} vs Sain lift ${sainLift.toFixed(2)})`
);

const kentSober = withBac(clone('unit_kent'), 0);
const kentDrunk = withBac(clone('unit_kent'), 0.1);
function firmState() {
  const firm = createEncounterArousalState();
  firm.arousal = 70;
  firm.edge = 10;
  return firm;
}
const kentUpSober = updateEncounterArousal(firmState(), {
  psychQuality: 0.2,
  physioQuality: 0.2,
  erogenous: 0.4,
  deltaT: 4,
  sex: 'M',
  dispositionUnit: kentSober,
});
const kentUpDrunk = updateEncounterArousal(firmState(), {
  psychQuality: 0.2,
  physioQuality: 0.2,
  erogenous: 0.4,
  deltaT: 4,
  sex: 'M',
  dispositionUnit: kentDrunk,
});
assert(
  kentUpSober.erection01 > 0.9 && kentUpDrunk.erection01 < 0.8,
  `Kent erection sober ${kentUpSober.erection01.toFixed(2)} drunk ${kentUpDrunk.erection01.toFixed(2)}`
);
assert(
  alcoholInhibitionBudgetCredit(kentDrunk) < 10,
  'Kent at 0.10 is still barely loose'
);

const sainWasted = withBac(clone('unit_sain'), 0.16);
const wasted = tick(sainWasted, 48, 20, 1);
const soberEdge = sainEdgeSober.edge - 20;
const wastedEdge = wasted.edge - 20;
assert(
  wastedEdge < soberEdge * 0.6,
  `wasted edge stalls (${wastedEdge.toFixed(2)} vs ${soberEdge.toFixed(2)})`
);
assert(
  alcoholInhibitionBudgetCredit(sainWasted) > 24,
  'wasted Sain budget credit is already saturated'
);

const needSober = requiredArousalForAct(8, 8.5, 8);
const needWarm = requiredArousalForAct(8, 8.5, 8, { alcoholWarmth01: 1 });
assert(
  needWarm < needSober * 0.94 && needWarm > needSober * 0.9,
  `warmth eases needA ${needSober.toFixed(1)} → ${needWarm.toFixed(1)}`
);

const wetUnit = clone('unit_florina');
const wetSober = accrueVaginalSecretion({
  unit: wetUnit,
  encounterArousal: 70,
  holdSeconds: 6,
  genitalPlay: true,
  beatQuality01: 0.8,
});
const wetDrunk = accrueVaginalSecretion({
  unit: withBac(wetUnit, 0.16),
  encounterArousal: 70,
  holdSeconds: 6,
  genitalPlay: true,
  beatQuality01: 0.8,
});
assert(
  wetDrunk.produced01 < wetSober.produced01 * 0.75 &&
    wetDrunk.produced01 > wetSober.produced01 * 0.55,
  `drunk secretion ${wetDrunk.produced01.toFixed(4)} vs ${wetSober.produced01.toFixed(4)}`
);

const shy = alcoholEmbarrassmentMult(withBac(clone('unit_sain'), 0.05));
const florinaShy = alcoholEmbarrassmentMult(withBac(clone('unit_florina'), 0.06));
assert(shy < 0.95, `tipsy embarrassment eases (${shy.toFixed(2)})`);
assert(florinaShy > 0.98, `Florina below onset stays shy (${florinaShy.toFixed(2)})`);

const shape = alcoholLewdShape(withBac(clone('unit_sain'), 0.05));
console.log(
  `Sain 0.05 warmth ${shape.warmth01.toFixed(2)} lift +${sainLift.toFixed(2)} · Florina gap ${floGap.toFixed(2)}`
);
console.log(
  `Kent erection ${kentUpSober.erection01.toFixed(2)} → ${kentUpDrunk.erection01.toFixed(2)} · wasted edge ${wastedEdge.toFixed(2)} / ${soberEdge.toFixed(2)}`
);
console.log(
  `needA ${needSober.toFixed(1)} → ${needWarm.toFixed(1)} · secretion ${wetSober.produced01.toFixed(4)} → ${wetDrunk.produced01.toFixed(4)}`
);
console.log('\nOK — alcohol lewd arousal');

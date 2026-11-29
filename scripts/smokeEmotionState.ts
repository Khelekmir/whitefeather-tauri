/**
 * Unit emotion state: biased write + fade→pressure crystallize.
 *
 * Usage: npx tsx scripts/smokeEmotionState.ts
 */

import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import {
  driftEmotions,
  driftEmotionsAndApplyPressures,
  listSalientEmotions,
  nudgeEmotionsBiased,
  readEmotion,
} from '../src/utils/social/emotionState.ts';
import { readPersonalizedValue } from '../src/utils/social/durablePressureState.ts';

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}

function clone(id: string): DetailedUnit {
  const u = getDetailedCharacter(id);
  if (!u) throw new Error(`missing ${id}`);
  return structuredClone(u) as DetailedUnit;
}

function withPain(unit: DetailedUnit): DetailedUnit {
  return {
    ...unit,
    combatStats: {
      ...unit.combatStats,
      itemizedHealth: {
        ...unit.combatStats.itemizedHealth,
        chestLeft: {
          ...unit.combatStats.itemizedHealth.chestLeft,
          health: 0.35,
          bleed: 0.4,
        },
      },
    },
  };
}

// --- Biased write: proud + pain → anger > fear ---
let proud = withPain(clone('unit_amberyl'));
proud = {
  ...proud,
  socialStats: {
    ...proud.socialStats,
    dynamic: {
      ...proud.socialStats.dynamic,
      pride: 85,
      agency: 70,
      stress: 40,
    },
  },
};

const proudWrite = nudgeEmotionsBiased(proud, {
  fear: 25,
  anger: 25,
  surprise: 15,
});
proud = proudWrite.unit;
assert(
  (proudWrite.scaled.anger ?? 0) > (proudWrite.scaled.fear ?? 0),
  'proud+pain: biased anger > fear'
);
assert(readEmotion(proud, 'anger') > readEmotion(proud, 'fear'), 'meters match bias');
assert(listSalientEmotions(proud).length >= 2, 'salient emotions listed');

// --- Helpless + pain → fear > anger ---
let helpless = withPain(clone('unit_amberyl'));
helpless = {
  ...helpless,
  socialStats: {
    ...helpless.socialStats,
    dynamic: {
      ...helpless.socialStats.dynamic,
      pride: 25,
      agency: 18,
      stress: 60,
    },
  },
};
const helpWrite = nudgeEmotionsBiased(helpless, {
  fear: 25,
  anger: 25,
  surprise: 15,
});
assert(
  (helpWrite.scaled.fear ?? 0) > (helpWrite.scaled.anger ?? 0),
  'helpless+pain: biased fear > anger'
);

// --- Fade crystallize: fear → stress/agency; embarrassment intensifies + hostile shame ---
let crystal = clone('unit_amberyl');
crystal = {
  ...crystal,
  socialStats: {
    ...crystal.socialStats,
    dynamic: {
      ...crystal.socialStats.dynamic,
      emotions: {
        fear: 40,
        sorrow: 20,
        embarrassment: 50,
      },
      stress: 30,
      agency: 60,
    },
  },
};
const stress0 = readPersonalizedValue(crystal, 'stress');
const agency0 = readPersonalizedValue(crystal, 'agency');

const drifted = driftEmotions(crystal, 1, { embarrassmentContext: 'hostile' });
assert(readEmotion(drifted.unit, 'fear') < 40, 'fear decays in 1h');
assert(drifted.pressureDeltas.length > 0, 'pressure chips emitted');
assert(drifted.embarrassmentMult > 1, 'embarrassment intensifies');
assert(
  drifted.pressureDeltas.some((d) => d.id === 'stress' && d.delta > 0),
  'fear/sorrow → stress↑'
);
assert(
  drifted.pressureDeltas.some((d) => d.id === 'agency' && d.delta < 0),
  'fear → agency↓'
);
assert(
  drifted.pressureDeltas.some(
    (d) => d.fromEmotion === 'embarrassment' && d.id === 'shame'
  ),
  'hostile embarrassment → shame chip'
);

const applied = driftEmotionsAndApplyPressures(crystal, 1, {
  embarrassmentContext: 'hostile',
});
assert(readPersonalizedValue(applied.unit, 'stress') > stress0, 'applied stress rose');
assert(readPersonalizedValue(applied.unit, 'agency') < agency0, 'applied agency fell');
assert(readEmotion(applied.unit, 'fear') < 40, 'emotions faded on apply path');

// Lover embarrassment: no shame stain from thin direct
let loverEmb = clone('unit_amberyl');
loverEmb = {
  ...loverEmb,
  socialStats: {
    ...loverEmb.socialStats,
    dynamic: {
      ...loverEmb.socialStats.dynamic,
      emotions: { embarrassment: 45, joy: 30 },
      shame: 20,
      pride: 40,
    },
  },
};
const shame0 = readPersonalizedValue(loverEmb, 'shame');
const loverDrift = driftEmotions(loverEmb, 1.5, { embarrassmentContext: 'lover' });
assert(
  !loverDrift.pressureDeltas.some(
    (d) => d.fromEmotion === 'embarrassment' && d.id === 'shame'
  ),
  'lover embarrassment does not crystallize shame'
);
assert(
  loverDrift.pressureDeltas.some(
    (d) =>
      d.fromEmotion === 'embarrassment' &&
      (d.id === 'pride' || d.id === 'belonging')
  ),
  'lover embarrassment soft pride/belonging'
);

const loverApplied = driftEmotionsAndApplyPressures(loverEmb, 1.5, {
  embarrassmentContext: 'lover',
});
assert(
  readPersonalizedValue(loverApplied.unit, 'shame') <= shame0 + 0.5,
  'lover apply: shame not stained'
);

console.log('smokeEmotionState: ok', {
  proudAnger: proudWrite.scaled.anger?.toFixed(1),
  proudFear: proudWrite.scaled.fear?.toFixed(1),
  helpFear: helpWrite.scaled.fear?.toFixed(1),
  helpAnger: helpWrite.scaled.anger?.toFixed(1),
  embMult: drifted.embarrassmentMult.toFixed(2),
  chips: drifted.pressureDeltas.length,
});

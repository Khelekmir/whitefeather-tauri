/**
 * Fleeting-swing absorb: emotion weather owns tells, ST overlay, public exposure.
 *
 * Usage: npx tsx scripts/smokeEmotionAbsorb.ts
 */

import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import {
  applyPublicExposureEmotions,
  driftEmotions,
  driftEmotionsAndApplyPressures,
  listSalientEmotions,
  nudgeEmotion,
  readEmbarrassmentCrystalContext,
  readEmotion,
} from '../src/utils/social/emotionState.ts';
import { effectiveShortTermMult } from '../src/utils/social/moodStReceptivity.ts';
import { resolveMood } from '../src/utils/social/resolveMood.ts';

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}

function clone(id: string): DetailedUnit {
  const u = getDetailedCharacter(id);
  if (!u) throw new Error(`missing ${id}`);
  return structuredClone(u) as DetailedUnit;
}

let amberyl = clone('unit_amberyl');
const shame0 = amberyl.socialStats.dynamic.shame ?? 0;
const pride0 = amberyl.socialStats.dynamic.pride ?? 0;
const bond0 = effectiveShortTermMult(amberyl, 'warmth');
const friction0 = effectiveShortTermMult(amberyl, 'irritation');

amberyl = nudgeEmotion(amberyl, 'embarrassment', 55);
assert(readEmotion(amberyl, 'embarrassment') >= 54, 'embarrassment set');
assert(
  listSalientEmotions(amberyl).some((s) => s.id === 'embarrassment'),
  'salient'
);

const mood = resolveMood(amberyl);
assert(/cheeks|seen/i.test(mood.tell), 'tell mentions embarrassment');
assert(
  mood.rationale.some((r) => /embarrassment/i.test(r)) ||
    mood.moodClass === 'withdrawn' ||
    mood.moodClass === 'anxious' ||
    mood.tintClass === 'withdrawn' ||
    mood.tintClass === 'anxious',
  'embarrassment paints mood toward withdrawn/anxious'
);

const frictionEmb = effectiveShortTermMult(amberyl, 'irritation');
const bondEmb = effectiveShortTermMult(amberyl, 'warmth');
assert(frictionEmb > friction0, 'embarrassment raises friction ST mult');
assert(bondEmb < bond0, 'embarrassment damps bond ST mult');

const decayed = driftEmotions(amberyl, 1);
assert(
  readEmotion(decayed.unit, 'embarrassment') <
    readEmotion(amberyl, 'embarrassment'),
  'emotions decay in 1h'
);

let lover = applyPublicExposureEmotions(clone('unit_amberyl'), 'lover', 0.8);
assert(readEmotion(lover, 'embarrassment') > 20, 'lover kiss → embarrassment');
assert(readEmotion(lover, 'love') > 10, 'lover kiss → love');
assert(readEmotion(lover, 'arousal') > 5, 'lover kiss → arousal');
assert((lover.socialStats.dynamic.pride ?? 0) > pride0, 'lover kiss → durable pride');
assert(
  (lover.socialStats.dynamic.shame ?? 0) <= shame0 + 1,
  'lover kiss does not dump shame'
);
assert(readEmbarrassmentCrystalContext(lover) === 'lover', 'lover frame stashed');

const loverFade = driftEmotionsAndApplyPressures(lover, 1.5);
assert(
  !loverFade.pressureDeltas.some(
    (d) => d.fromEmotion === 'embarrassment' && d.id === 'shame'
  ),
  'lover fade: no shame from emb direct'
);

let hostile = applyPublicExposureEmotions(clone('unit_amberyl'), 'hostile', 0.8);
assert(readEmotion(hostile, 'embarrassment') > 20, 'hostile → embarrassment');
assert(
  (hostile.socialStats.dynamic.shame ?? 0) > shame0,
  'hostile kiss → durable shame'
);
assert(
  (hostile.socialStats.dynamic.pride ?? 0) <= pride0 + 1,
  'hostile kiss does not raise pride'
);
assert(readEmbarrassmentCrystalContext(hostile) === 'hostile', 'hostile frame');

const hostileFade = driftEmotions(hostile, 1);
assert(
  hostileFade.pressureDeltas.some(
    (d) => d.fromEmotion === 'embarrassment' && d.id === 'shame'
  ),
  'hostile fade crystallizes shame from emb'
);

console.log('smokeEmotionAbsorb: ok', {
  embTell: /cheeks|seen/i.test(mood.tell),
  friction: frictionEmb.toFixed(2),
  bond: bondEmb.toFixed(2),
  decay:
    `${readEmotion(amberyl, 'embarrassment').toFixed(0)}→` +
    `${readEmotion(decayed.unit, 'embarrassment').toFixed(0)}`,
});

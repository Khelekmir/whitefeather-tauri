/**
 * Condensed Planned-effects blurbs.
 *
 * Usage: npx tsx scripts/smokeDescribeTaskEffects.ts
 */

import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import {
  describeSocialTaskEffects,
  formatParticipantEffectBlurb,
} from '../src/utils/social/describeSocialTaskEffects.ts';
import { planSocialTask } from '../src/utils/social/planSocialTask.ts';
import { ensureBidirectional } from '../src/utils/social/relationshipState.ts';

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}

function clone(id: string): DetailedUnit {
  const u = getDetailedCharacter(id);
  if (!u) throw new Error(`missing ${id}`);
  return structuredClone(u) as DetailedUnit;
}

const amberyl = clone('unit_amberyl');
const sain = clone('unit_sain');
const graph = ensureBidirectional({}, amberyl, sain);

const scout = planSocialTask({
  taskId: 'scout_path',
  primary: amberyl,
  partner: sain,
  relationships: graph,
  skipBondGate: true,
});
assert(scout.ok, 'scout plans');

const blurbs = describeSocialTaskEffects(scout.plan, [amberyl, sain]);
const a = blurbs.find((b) => b.unitId === amberyl.id)!;
const text = formatParticipantEffectBlurb(a);

assert(text.includes('load '), 'has load line');
assert(text.includes('feel '), 'has feel line');
assert(text.includes('→ Sain:'), 'has toward Sain');
assert(text.includes('← Sain:'), 'has from Sain');
assert(!text.includes('emotion fear'), 'no verbose emotion prefix');
assert(!text.includes('while working'), 'no phase spam');
assert(text.split('\n').length <= 6, 'few lines');
assert(text.length < 420, `condensed length (${text.length})`);

console.log('Amberyl scout preview:\n' + text);
console.log('smokeDescribeTaskEffects: ok');

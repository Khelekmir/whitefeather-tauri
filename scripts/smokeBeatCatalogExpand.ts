/**
 * Feel-only catalog expansion — every template plans; formula emits affect.
 *
 * Usage: npx tsx scripts/smokeBeatCatalogExpand.ts
 */

import { SOCIAL_TASK_TEMPLATES_EXPAND } from '../src/data/social/socialBeatCatalogExpand.ts';
import { SOCIAL_TASK_TEMPLATES } from '../src/data/social/socialLabScaffold.ts';
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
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

assert(SOCIAL_TASK_TEMPLATES_EXPAND.length >= 25, 'expand has ≥25 beats');
assert(
  SOCIAL_TASK_TEMPLATES.length >= 35,
  `full catalog ≥35 (got ${SOCIAL_TASK_TEMPLATES.length})`
);

const ids = new Set<string>();
for (const t of SOCIAL_TASK_TEMPLATES) {
  assert(!ids.has(t.id), `duplicate id ${t.id}`);
  ids.add(t.id);
  assert(t.feel != null, `${t.id} has feel`);
  assert(t.roleMap != null, `${t.id} has roleMap`);
  assert(
    t.feel.genderCode >= -1 && t.feel.genderCode <= 1,
    `${t.id} genderCode in range`
  );
}

let planned = 0;
let withEmotion = 0;
let withST = 0;

for (const t of SOCIAL_TASK_TEMPLATES) {
  const partnerForPlan =
    t.requiresPartner || t.minParticipants >= 2 ? sain : null;

  const plannedResult = planSocialTask({
    taskId: t.id,
    primary: amberyl,
    partner: partnerForPlan,
    relationships: graph,
    skipBondGate: true,
  });
  assert(plannedResult.ok, `${t.id} should plan: ${plannedResult.reason}`);
  planned++;

  const emo = plannedResult.plan.continuous.emotions.length;
  const st =
    plannedResult.plan.continuous.shortTerm.length +
    plannedResult.plan.completion.shortTerm.length;
  if (emo > 0) withEmotion++;
  if (st > 0) withST++;

  if (partnerForPlan) {
    assert(st > 0 || emo > 0, `${t.id} paired should emit ST or emotion`);
  } else {
    assert(
      emo > 0 ||
        plannedResult.plan.continuous.pressure.some((p) => p.id === 'energy'),
      `${t.id} solo should emit emotion or energy`
    );
  }
}

for (const id of [
  'dig_latrine',
  'confess_romantic_interest',
  'share_cloak',
  'spar_friendly',
  'thoughtful_gift',
]) {
  assert(ids.has(id), `missing expand id ${id}`);
}

console.log('smokeBeatCatalogExpand: ok', {
  total: SOCIAL_TASK_TEMPLATES.length,
  expand: SOCIAL_TASK_TEMPLATES_EXPAND.length,
  planned,
  withEmotion,
  withST,
});

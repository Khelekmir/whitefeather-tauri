/**
 * Formulaic beat resolver smoke — Amberyl × Sain on scout / laundry / bathe_together.
 *
 * Usage: npx tsx scripts/smokeBeatFormula.ts
 */

import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import { resolveBeatEffects } from '../src/utils/social/resolveBeatEffects.ts';
import { ensureBidirectional } from '../src/utils/social/relationshipState.ts';

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}

function clone(id: string): DetailedUnit {
  const u = getDetailedCharacter(id);
  if (!u) throw new Error(`missing ${id}`);
  return structuredClone(u) as DetailedUnit;
}

function emotion(
  result: ReturnType<typeof resolveBeatEffects>,
  unitId: string,
  id: string
): number {
  const row = result.emotions.find((e) => e.unitId === unitId);
  return row?.biased[id as keyof typeof row.biased] ?? 0;
}

function felt(
  result: ReturnType<typeof resolveBeatEffects>,
  unitId: string,
  axis: string
): number {
  const row = result.debugFelt.find((d) => d.unitId === unitId);
  return (row?.felt as Record<string, number> | undefined)?.[axis] ?? 0;
}

function stToward(
  result: ReturnType<typeof resolveBeatEffects>,
  fromId: string,
  toId: string,
  id: string
): number {
  let s = 0;
  for (const bundle of [result.plan.continuous, result.plan.completion]) {
    for (const d of bundle.shortTerm) {
      if (d.fromId === fromId && d.toId === toId && d.id === id) s += d.delta;
    }
  }
  return s;
}

const amberyl = clone('unit_amberyl');
const sain = clone('unit_sain');
const graph = ensureBidirectional({}, amberyl, sain);

// --- scout_path paired: Amberyl (F, worrier) feels hazard harder than Sain ---
const scout = resolveBeatEffects({
  taskId: 'scout_path',
  primary: amberyl,
  partner: sain,
  relationships: graph,
});
assert(scout.ok, 'scout ok');
assert(
  felt(scout, amberyl.id, 'hazard') > felt(scout, sain.id, 'hazard'),
  'Amberyl feltHazard > Sain'
);
assert(
  emotion(scout, amberyl.id, 'fear') > emotion(scout, sain.id, 'fear'),
  'Amberyl fear > Sain fear on scout'
);
assert(
  scout.debugFelt.find((d) => d.unitId === amberyl.id)!.inLaneExpect <
    scout.debugFelt.find((d) => d.unitId === sain.id)!.inLaneExpect,
  'Amberyl less in-lane on masc-coded scout than Sain'
);
// Cross-success: Amberyl out-of-lane excellence felt higher than Sain in-lane
assert(
  felt(scout, amberyl.id, 'crossSuccess') >
    felt(scout, sain.id, 'crossSuccess'),
  'Amberyl crossSuccess > Sain on scout'
);
console.log('scout_path:', {
  amberylFear: emotion(scout, amberyl.id, 'fear').toFixed(1),
  sainFear: emotion(scout, sain.id, 'fear').toFixed(1),
  amberylCross: felt(scout, amberyl.id, 'crossSuccess').toFixed(2),
  sainAdmiresAmberyl: stToward(scout, sain.id, amberyl.id, 'admiration').toFixed(
    1
  ),
});

// --- do_laundry: Sain (M) on fem-coded beat gets crossSuccess; Amberyl in-lane ---
const laundry = resolveBeatEffects({
  taskId: 'do_laundry',
  primary: sain,
  partner: amberyl,
  relationships: graph,
});
assert(laundry.ok, 'laundry ok');
assert(
  laundry.debugFelt.find((d) => d.unitId === sain.id)!.inLaneExpect <
    laundry.debugFelt.find((d) => d.unitId === amberyl.id)!.inLaneExpect,
  'Sain out-of-lane on laundry vs Amberyl'
);
assert(
  felt(laundry, sain.id, 'crossSuccess') >
    felt(laundry, amberyl.id, 'crossSuccess'),
  'Sain laundry crossSuccess > Amberyl'
);
assert(
  stToward(laundry, amberyl.id, sain.id, 'admiration') >
    stToward(laundry, sain.id, amberyl.id, 'admiration') * 0.5,
  'Amberyl admires Sain laundry competence (observer of cross/mastery)'
);
console.log('do_laundry (Sain primary):', {
  sainCross: felt(laundry, sain.id, 'crossSuccess').toFixed(2),
  amberylAdmiresSain: stToward(
    laundry,
    amberyl.id,
    sain.id,
    'admiration'
  ).toFixed(1),
  sainGratitudeFromAmberyl: stToward(
    laundry,
    amberyl.id,
    sain.id,
    'gratitude'
  ).toFixed(1),
});

// --- Failure tax: force low quality; both San-Cho so similar shrug, but shame mods differ ---
const scoutFail = resolveBeatEffects({
  taskId: 'scout_path',
  primary: amberyl,
  partner: sain,
  relationships: graph,
  qualityByUnitId: { [amberyl.id]: 0.2, [sain.id]: 0.2 },
});
assert(
  felt(scoutFail, amberyl.id, 'masteryFail') > 0,
  'masteryFail lands at low quality'
);
assert(
  emotion(scoutFail, amberyl.id, 'embarrassment') >
    emotion(scout, amberyl.id, 'embarrassment'),
  'failure raises Amberyl embarrassment vs default quality scout'
);
console.log('scout fail quality 0.2:', {
  amberylFail: felt(scoutFail, amberyl.id, 'masteryFail').toFixed(2),
  amberylEmb: emotion(scoutFail, amberyl.id, 'embarrassment').toFixed(1),
});

// --- Outclassed: Amberyl in-lane? On scout she is out-of-lane so outclassed soft;
//     on a masc beat if Sain quality >> Amberyl, lane is low so outclassed small.
//     Use laundry: Amberyl in-lane, Sain outclasses her → Amberyl outclassed hit.
const laundryOutclass = resolveBeatEffects({
  taskId: 'do_laundry',
  primary: amberyl,
  partner: sain,
  relationships: graph,
  qualityByUnitId: { [amberyl.id]: 0.4, [sain.id]: 0.95 },
});
assert(
  felt(laundryOutclass, amberyl.id, 'outclassed') >
    felt(laundryOutclass, sain.id, 'outclassed'),
  'Amberyl outclassed on in-lane laundry when Sain excels'
);
const laundryPride = resolveBeatEffects({
  taskId: 'do_laundry',
  primary: amberyl,
  partner: sain,
  relationships: graph,
  qualityByUnitId: { [amberyl.id]: 0.4, [sain.id]: 0.95 },
  prideInPartner: true,
});
assert(
  felt(laundryPride, amberyl.id, 'outclassed') === 0,
  'prideInPartner waives outclassed'
);
console.log('outclassed laundry:', {
  amberylHit: felt(laundryOutclass, amberyl.id, 'outclassed').toFixed(2),
  waived: felt(laundryPride, amberyl.id, 'outclassed'),
});

// --- bathe_together: intimacy → desireHeat both ways (M↔F allowed) ---
const bathe = resolveBeatEffects({
  taskId: 'bathe_together',
  primary: amberyl,
  partner: sain,
  relationships: graph,
});
assert(bathe.ok, 'bathe_together ok');
assert(
  stToward(bathe, amberyl.id, sain.id, 'desireHeat') > 0,
  'Amberyl→Sain desireHeat'
);
assert(
  stToward(bathe, sain.id, amberyl.id, 'desireHeat') > 0,
  'Sain→Amberyl desireHeat'
);
assert(
  emotion(bathe, amberyl.id, 'embarrassment') > 0 ||
    emotion(bathe, amberyl.id, 'arousal') > 0,
  'exposure/intimacy weather on Amberyl'
);
console.log('bathe_together:', {
  desireAS: stToward(bathe, amberyl.id, sain.id, 'desireHeat').toFixed(1),
  desireSA: stToward(bathe, sain.id, amberyl.id, 'desireHeat').toFixed(1),
  amberylArousal: emotion(bathe, amberyl.id, 'arousal').toFixed(1),
});

// --- Solo gather: labor emotion present; San-Cho restless tax ---
const gather = resolveBeatEffects({
  taskId: 'gather_firewood',
  primary: amberyl,
  partner: null,
});
assert(gather.ok, 'gather solo ok');
assert(felt(gather, amberyl.id, 'laborEmotion') > 0, 'solo laborEmotion > 0');
assert(
  gather.plan.continuous.pressure.some(
    (p) => p.unitId === amberyl.id && p.id === 'energy' && p.delta < 0
  ),
  'energy exception on gather'
);
console.log('gather_firewood solo:', {
  laborEmotion: felt(gather, amberyl.id, 'laborEmotion').toFixed(2),
  energy: gather.plan.continuous.pressure.find((p) => p.id === 'energy')?.delta,
});

console.log('smokeBeatFormula: ok');

/**
 * Smoke: NPC approach style weights — gates, cruel lift, deny identity, novelty.
 * Run: npx tsx scripts/smokeCombatLewdApproachNpcWeights.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import {
  buildNpcApproachWeightedIntents,
  styleHasCruelTag,
  styleHasDenyTags,
  weightCombatApproachStyles,
} from '../src/utils/combat/combatLewdApproachNpcWeights.ts';
import {
  pickNpcAggressorCombatLewdActDetailed,
} from '../src/utils/combat/combatLewdAggressorAi.ts';
import {
  createCombatLewdSession,
} from '../src/utils/combat/combatLewdSession.ts';
import {
  beginForcePostureAttempt,
  resolveForcePostureAccommodate,
} from '../src/utils/combat/forcePosture.ts';
import { buildSubdueHold } from '../src/utils/combat/subdueHold.ts';
import {
  canCommitPenetrateMode,
  isAggressorPenisFreed,
} from '../src/utils/combat/combatLewdClothingLayers.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}

function exposeVictim(f: ReturnType<typeof fighter>) {
  const next = structuredClone(f);
  for (const slot of ['underwear', 'leg', 'shirt', 'undershirt'] as const) {
    const id = next.unit.equipment?.[slot];
    if (!id || !next.itemsById[id]) continue;
    const item = next.itemsById[id];
    item.garmentState = {
      ...(item.garmentState ?? {}),
      macros: {
        ...(item.garmentState?.macros ?? {}),
        crotchAside: true,
        hemRaised: true,
        pulledDown: true,
      },
      displace: {
        ...(item.garmentState?.displace ?? {}),
        groin: 0.9,
        anus: 0.9,
      },
    };
    next.itemsById[id] = item;
  }
  return next;
}

function freeAggressor(f: ReturnType<typeof fighter>) {
  const next = structuredClone(f);
  for (const slot of ['leg', 'underwear'] as const) {
    const id = next.unit.equipment?.[slot];
    if (!id || !next.itemsById[id]) continue;
    const item = next.itemsById[id];
    item.garmentState = {
      ...(item.garmentState ?? {}),
      macros: {
        ...(item.garmentState?.macros ?? {}),
        crotchAside: true,
        pulledDown: true,
      },
      displace: {
        ...(item.garmentState?.displace ?? {}),
        groin: 1,
      },
    };
    next.itemsById[id] = item;
  }
  return next;
}

const softProfile = {
  vaginal: 0.85,
  anal: 0.4,
  oral: 0.55,
  digital: 0.45,
  touch: 0.55,
  cruelDry: 0.08,
};

const cruelProfile = {
  vaginal: 0.8,
  anal: 0.75,
  oral: 0.5,
  digital: 0.7,
  touch: 0.4,
  cruelDry: 0.85,
};

console.log('— cloth gate zeros penetrate approaches —');
{
  const cold = fighter('unit_merc_cold');
  const amb = fighter('unit_amberyl');
  const rows = weightCombatApproachStyles({
    stanceId: 'supineMissionary',
    aggressor: cold,
    victim: amb,
    profile: softProfile,
    aggressorGenitalExposed: false,
  });
  assert(rows.length >= 5, 'missionary styles listed');
  const gated = rows.filter((r) => r.gateReason);
  assert(gated.length >= 3, `expected cloth/penis gates, got ${gated.length}`);
  const live = buildNpcApproachWeightedIntents({
    stanceId: 'supineMissionary',
    aggressor: cold,
    victim: amb,
    profile: softProfile,
    aggressorGenitalExposed: false,
  });
  // Intercrural may remain (touch beat); penetrate-primary styles must be gated.
  assert(
    live.every((r) => r.styleId.includes('ic_') || r.styleId.includes('intercrural')),
    `only IC while clothed, got ${live.map((r) => r.styleId).join(',')}`
  );
}

console.log('— exposed + freed: approaches enter pool —');
{
  const cold = freeAggressor(fighter('unit_merc_cold'));
  const amb = exposeVictim(fighter('unit_amberyl'));
  assert(canCommitPenetrateMode(amb, 'vaginal'), 'victim open');
  assert(isAggressorPenisFreed(cold, true), 'cold freed');
  const live = buildNpcApproachWeightedIntents({
    stanceId: 'supineMissionary',
    aggressor: cold,
    victim: amb,
    profile: softProfile,
    aggressorGenitalExposed: true,
  });
  assert(live.length >= 4, `live approaches ${live.length}`);
  assert(
    live.every((r) => r.intent.family === 'approach'),
    'family approach'
  );
}

console.log('— cruelDry lifts cruel share vs soft —');
{
  const cold = freeAggressor(fighter('unit_merc_cold'));
  const amb = exposeVictim(fighter('unit_amberyl'));
  const soft = weightCombatApproachStyles({
    stanceId: 'supineCunniLower',
    aggressor: cold,
    victim: amb,
    profile: softProfile,
    aggressorGenitalExposed: true,
  }).filter((r) => !r.gateReason && r.weight > 0);
  const cruel = weightCombatApproachStyles({
    stanceId: 'supineCunniLower',
    aggressor: cold,
    victim: amb,
    profile: cruelProfile,
    aggressorBerserk: true,
    aggressorGenitalExposed: true,
  }).filter((r) => !r.gateReason && r.weight > 0);

  const softCruelShare =
    soft.filter((r) => styleHasCruelTag(r.style.id)).reduce((s, r) => s + r.weight, 0) /
    Math.max(1e-6, soft.reduce((s, r) => s + r.weight, 0));
  const cruelCruelShare =
    cruel.filter((r) => styleHasCruelTag(r.style.id)).reduce((s, r) => s + r.weight, 0) /
    Math.max(1e-6, cruel.reduce((s, r) => s + r.weight, 0));
  assert(
    cruelCruelShare > softCruelShare + 0.08,
    `cruel share soft=${softCruelShare.toFixed(2)} cruel=${cruelCruelShare.toFixed(2)}`
  );
  console.log({ softCruelShare, cruelCruelShare });
}

console.log('— deny merc favors deny-tagged cunni —');
{
  const deny = freeAggressor(fighter('unit_merc_deny'));
  const amb = exposeVictim(fighter('unit_amberyl'));
  const rows = weightCombatApproachStyles({
    stanceId: 'supineCunniLower',
    aggressor: deny,
    victim: amb,
    profile: { ...cruelProfile, oral: 0.85, digital: 0.9, cruelDry: 0.7 },
    aggressorGenitalExposed: true,
  }).filter((r) => !r.gateReason && r.weight > 0);
  assert(rows.length >= 3, 'deny cunni rows');
  const top = rows[0]!;
  const denyRows = rows.filter((r) => styleHasDenyTags(r.style.id));
  assert(denyRows.length >= 1, 'deny tags present');
  const denyShare =
    denyRows.reduce((s, r) => s + r.weight, 0) /
    rows.reduce((s, r) => s + r.weight, 0);
  assert(denyShare >= 0.12, `deny share ${denyShare}`);
  // With cruelDry lift, at least one deny style ranks in the top half.
  const half = Math.ceil(rows.length / 2);
  const denyInTopHalf = rows
    .slice(0, half)
    .some((r) => styleHasDenyTags(r.style.id));
  assert(denyInTopHalf, 'deny style in top half');
  console.log({
    top: top.style.id,
    denyShare,
    denyIds: denyRows.map((r) => r.style.id),
  });
}

console.log('— novelty damps just-used style —');
{
  const cold = freeAggressor(fighter('unit_merc_cold'));
  const amb = exposeVictim(fighter('unit_amberyl'));
  const fresh = weightCombatApproachStyles({
    stanceId: 'supineMissionary',
    aggressor: cold,
    victim: amb,
    profile: softProfile,
    aggressorGenitalExposed: true,
  });
  const usedId = fresh.find((r) => !r.gateReason)?.style.id;
  assert(usedId, 'have a style');
  const damped = weightCombatApproachStyles({
    stanceId: 'supineMissionary',
    aggressor: cold,
    victim: amb,
    profile: softProfile,
    aggressorGenitalExposed: true,
    recentStyleIds: [usedId!],
  });
  const a = fresh.find((r) => r.style.id === usedId)!.weight;
  const b = damped.find((r) => r.style.id === usedId)!.weight;
  assert(b < a * 0.55, `novelty ${b} vs ${a}`);
}

console.log('— NPC pick can choose approach when ready/exposed —');
{
  const cold = freeAggressor(fighter('unit_merc_cold'));
  const amb = exposeVictim(fighter('unit_amberyl'));
  const hold = buildSubdueHold(cold, amb, 'chest');
  const attempt = beginForcePostureAttempt({
    aggressor: cold,
    victim: amb,
    aggressorSide: 'left',
    victimSide: 'right',
    intent: 'pinSupine',
    hold,
  });
  const fp = resolveForcePostureAccommodate(attempt);
  let session = createCombatLewdSession({
    attempt,
    resolve: fp,
    aggressorStance: 'supineCunniLower',
    aggressorSex: 'M',
    victimSex: 'F',
    aggressorGenitalExposed: true,
  });
  let approachHits = 0;
  for (let i = 0; i < 40; i++) {
    const explain = pickNpcAggressorCombatLewdActDetailed({
      session,
      aggressor: cold,
      victim: amb,
      profile: { ...cruelProfile, oral: 0.9 },
      aggressorBerserk: true,
      rng: () => (i + 0.5) / 40,
    });
    if (explain.intent.family === 'approach') approachHits += 1;
  }
  assert(approachHits >= 1, `approach picks in sample: ${approachHits}`);
  console.log({ approachHits });
}

console.log(JSON.stringify({ ok: true }));
console.log('smokeCombatLewdApproachNpcWeights OK');

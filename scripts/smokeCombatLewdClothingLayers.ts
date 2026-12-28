/**
 * Multi-layer strip gates: under ≤ outer, skirt panty exception, dress hike,
 * shirt-before-bra, concurrent outer×1.5.
 * Run: npx tsx scripts/smokeCombatLewdClothingLayers.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import {
  STRIP_EXTENT_INFO,
  type CombatLewdPendingIntent,
} from '../src/data/combat/combatLewdActions.ts';
import {
  concurrentStripCostSeconds,
  concurrentUnderLayerForOuterMotion,
  listAllowedStripExtents,
  maxAllowedUnderExtentRank,
  stripExtentAlreadyApplied,
  stripExtentRank,
} from '../src/utils/combat/combatLewdClothingLayers.ts';
import { stripCostSeconds as slotCost } from '../src/data/combat/combatLewdActions.ts';
import {
  areCombatLewdBreastsExposed,
  areCombatLewdOrificesExposed,
  necessaryStripTargets,
} from '../src/utils/combat/combatLewdLube.ts';
import { pickNpcAggressorCombatLewdAct } from '../src/utils/combat/combatLewdAggressorAi.ts';
import {
  createCombatLewdSession,
  telegraphCombatLewdIntent,
} from '../src/utils/combat/combatLewdSession.ts';
import { resolveCombatLewdAccommodate } from '../src/utils/combat/combatLewdResolve.ts';
import {
  listVictimOptionAvailability,
} from '../src/utils/combat/combatLewdVictimResolve.ts';
import { buildSubdueHold } from '../src/utils/combat/subdueHold.ts';
import {
  beginForcePostureAttempt,
  resolveForcePostureAccommodate,
} from '../src/utils/combat/forcePosture.ts';
import type { FighterState } from '../src/utils/combat/resolveBasicAttack.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';
import { bondFromEdge } from '../src/utils/lewd/intimacyBond.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

function fighter(unitId: string): FighterState {
  const unit = structuredClone(getDetailedCharacter(unitId)!);
  const kit = getCombatCastInventory(unitId)!;
  return { unit, itemsById: structuredClone(kit.items) };
}

function sessionFor(agg: FighterState, vic: FighterState) {
  const hold = buildSubdueHold(agg, vic, 'chest');
  const attempt = beginForcePostureAttempt({
    aggressor: agg,
    victim: vic,
    aggressorSide: 'right',
    victimSide: 'left',
    intent: 'standingPinFront',
    hold,
  });
  const resolve = resolveForcePostureAccommodate(attempt);
  assert(resolve.handoffLewd, 'handoff');
  return createCombatLewdSession({ attempt, resolve, victim: vic });
}

console.log('— Amberyl: pants gate panties; tunic+slip concurrent —');
{
  const amb = fighter('unit_amberyl');
  const und = amb.itemsById[amb.unit.equipment!.underwear!]!;
  const leg = amb.itemsById[amb.unit.equipment!.leg!]!;
  const shirt = amb.itemsById[amb.unit.equipment!.shirt!]!;
  const slip = amb.itemsById[amb.unit.equipment!.undershirt!]!;

  assert(
    listAllowedStripExtents(amb, und, 'underwear').length === 0,
    'panties blocked while pants fully up'
  );
  assert(
    maxAllowedUnderExtentRank(amb, 'underwear', und) === 0,
    'panty max rank 0 under pants'
  );
  assert(
    listAllowedStripExtents(amb, slip, 'undershirt').length === 0,
    'slip blocked while tunic fully up'
  );

  const hikeAlso = concurrentUnderLayerForOuterMotion(
    amb,
    'shirt',
    shirt,
    'hikeUp'
  );
  assert(hikeAlso, 'concurrent tunic+slip hike');
  assert(hikeAlso!.itemId === slip.id, 'also is slip');
  assert(hikeAlso!.extent === 'hikeUp', 'slip hike with tunic');
  const outerHike = slotCost('shirt', 'hikeUp');
  const conc = concurrentStripCostSeconds('shirt', 'hikeUp');
  assert(
    Math.abs(conc - outerHike * COMBAT_TUNING.combatLewd.stripConcurrentTimeMult) <
      0.05,
    `concurrent cost ${conc} = outer ${outerHike}×1.5`
  );

  const pullAlso = concurrentUnderLayerForOuterMotion(
    amb,
    'leg',
    leg,
    'pullDown'
  );
  assert(pullAlso, 'concurrent pants+panty');
  assert(pullAlso!.extent === 'pullDown' || pullAlso!.extent === 'aside', 'panty soft');

  assert(!areCombatLewdOrificesExposed(amb), 'amberyl clothed');
  assert(!areCombatLewdBreastsExposed(amb), 'breasts covered');
  const need = necessaryStripTargets(amb);
  assert(
    need.some((n) => n.slot === 'shirt' && n.reason === 'orifice'),
    'tunic is outer groin layer'
  );
  assert(
    need.some((n) => n.slot === 'shirt' && n.reason === 'breasts'),
    'need shirt before breasts'
  );
}

console.log('— Florina: panty aside under short dress; dress hike for crotch; shirt before bra —');
{
  const flo = fighter('unit_florina');
  const und = flo.itemsById[flo.unit.equipment!.underwear!]!;
  const shirt = flo.itemsById[flo.unit.equipment!.shirt!]!;
  const bra = flo.itemsById[flo.unit.equipment!.undershirt!]!;

  const pantyExt = listAllowedStripExtents(flo, und, 'underwear');
  assert(pantyExt.includes('aside'), 'panty aside under open skirt');
  assert(!pantyExt.includes('pullDown'), 'no panty pull while dress down');
  assert(!pantyExt.includes('full'), 'no panty strip while dress down');

  assert(
    listAllowedStripExtents(flo, bra, 'undershirt').length === 0,
    'bra blocked while dress fully up'
  );

  assert(!areCombatLewdOrificesExposed(flo), 'dress blocks crotch access');
  const need = necessaryStripTargets(flo);
  assert(
    need.some((n) => n.slot === 'shirt' && n.reason === 'orifice'),
    'must hike dress for orifice'
  );

  // Hike dress only → crotch still needs panties; bra becomes reachable.
  const sain = fighter('unit_sain');
  let sess = sessionFor(sain, flo);
  const hike: CombatLewdPendingIntent = {
    family: 'strip',
    itemId: shirt.id,
    slot: 'shirt',
    itemLabel: shirt.name ?? 'dress',
    extent: 'hikeUp',
    extentLabel: STRIP_EXTENT_INFO.hikeUp.label,
    label: `Hike up ${shirt.name}`,
    costSeconds: slotCost('shirt', 'hikeUp'),
  };
  sess = telegraphCombatLewdIntent(sess, hike);
  const afterHike = resolveCombatLewdAccommodate({
    session: sess,
    aggressor: sain,
    victim: flo,
    remainingSeconds: 10,
  });
  const hiked = afterHike.victim;
  assert(
    hiked.itemsById[shirt.id]?.garmentState?.macros?.hemRaised,
    'dress hem raised'
  );
  assert(
    (hiked.itemsById[shirt.id]?.garmentState?.displace?.chestLeft ?? 0) >= 0.55,
    'shirt hike clears chest path'
  );
  const braExt = listAllowedStripExtents(hiked, bra, 'undershirt');
  assert(braExt.includes('aside'), 'bra aside after dress hike');
  assert(!areCombatLewdOrificesExposed(hiked), 'panties still block');
  assert(
    listAllowedStripExtents(hiked, und, 'underwear').includes('pullDown') ||
      listAllowedStripExtents(hiked, und, 'underwear').includes('aside'),
    'panties freer after dress hike'
  );
}

console.log('— concurrent resolve applies both layers —');
{
  const amb = fighter('unit_amberyl');
  const sain = fighter('unit_sain');
  const shirt = amb.itemsById[amb.unit.equipment!.shirt!]!;
  const slip = amb.itemsById[amb.unit.equipment!.undershirt!]!;
  const also = concurrentUnderLayerForOuterMotion(
    amb,
    'shirt',
    shirt,
    'hikeUp'
  )!;
  let sess = sessionFor(sain, amb);
  const intent: CombatLewdPendingIntent = {
    family: 'strip',
    itemId: shirt.id,
    slot: 'shirt',
    itemLabel: shirt.name ?? 'tunic',
    extent: 'hikeUp',
    extentLabel: 'Hike up',
    label: `Hike up ${shirt.name} + ${also.itemLabel}`,
    costSeconds: concurrentStripCostSeconds('shirt', 'hikeUp'),
    also,
  };
  sess = telegraphCombatLewdIntent(sess, intent);
  const after = resolveCombatLewdAccommodate({
    session: sess,
    aggressor: sain,
    victim: amb,
    remainingSeconds: 10,
  });
  assert(
    after.victim.itemsById[shirt.id]?.garmentState?.macros?.hemRaised,
    'tunic hiked'
  );
  assert(
    after.victim.itemsById[slip.id]?.garmentState?.macros?.hemRaised,
    'slip hiked concurrently'
  );
  assert(/Short Slip hike up/i.test(after.log.join(' ')), 'slip in resolve log');
  const charged = 10 - after.remainingSeconds;
  const expect = concurrentStripCostSeconds('shirt', 'hikeUp');
  assert(
    Math.abs(charged - expect) < 0.15,
    `charged ~${expect}s got ${charged}`
  );

  // Stack: tunic+slip cleared must NOT expose groin while pants/panties remain.
  assert(
    !areCombatLewdOrificesExposed(after.victim),
    'pants/panties still block after tunic+slip hike'
  );
  const needAfter = necessaryStripTargets(after.victim);
  assert(
    needAfter.some((n) => n.slot === 'leg' || n.slot === 'underwear'),
    'still need pants or panties'
  );

  sess = telegraphCombatLewdIntent(after.session, {
    family: 'penetrate',
    mode: 'oralGive',
    label: 'Oral (give)',
    intensity: 2,
    durationSeconds: 4,
    costSeconds: 4,
  });
  const oral = resolveCombatLewdAccommodate({
    session: sess,
    aggressor: sain,
    victim: after.victim,
    remainingSeconds: after.remainingSeconds,
  });
  assert(/Penetrate blocked|covered/i.test(oral.log.join(' ')), 'oral blocked by stack');
}

console.log('— no re-hike of already raised slip; AI skips breast strip while crotch blocked —');
{
  const amb = fighter('unit_amberyl');
  const sain = fighter('unit_sain');
  const shirt = amb.itemsById[amb.unit.equipment!.shirt!]!;
  const slip = amb.itemsById[amb.unit.equipment!.undershirt!]!;
  const also = concurrentUnderLayerForOuterMotion(
    amb,
    'shirt',
    shirt,
    'hikeUp'
  )!;
  let sess = sessionFor(sain, amb);
  sess = telegraphCombatLewdIntent(sess, {
    family: 'strip',
    itemId: shirt.id,
    slot: 'shirt',
    itemLabel: shirt.name ?? 'tunic',
    extent: 'hikeUp',
    extentLabel: 'Hike up',
    label: `Hike up ${shirt.name}`,
    costSeconds: concurrentStripCostSeconds('shirt', 'hikeUp'),
    also,
  });
  const hiked = resolveCombatLewdAccommodate({
    session: sess,
    aggressor: sain,
    victim: amb,
    remainingSeconds: 12,
  });
  assert(
    stripExtentAlreadyApplied(
      hiked.victim.itemsById[slip.id]!,
      'hikeUp'
    ),
    'slip already hiked'
  );
  const slipExt = listAllowedStripExtents(
    hiked.victim,
    hiked.victim.itemsById[slip.id]!,
    'undershirt'
  );
  assert(!slipExt.includes('hikeUp'), 'hikeUp not offered again');
  // Outer tunic still worn (only hiked) — under≤outer may block full strip too.
  assert(
    !slipExt.includes('hikeUp'),
    'no redundant soft displace on slip'
  );

  // Next AI act should target pants/orifice, not re-hike the slip for breasts.
  let slipHikePicks = 0;
  let legPicks = 0;
  let s = 7;
  const rng = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s >>> 0) / 0xffffffff;
  };
  for (let i = 0; i < 40; i++) {
    const pick = pickNpcAggressorCombatLewdAct({
      session: hiked.session,
      aggressor: sain,
      victim: hiked.victim,
      preferMode: 'oralGive',
      rng,
    });
    if (
      pick.family === 'strip' &&
      pick.slot === 'undershirt' &&
      pick.extent === 'hikeUp'
    ) {
      slipHikePicks += 1;
    }
    if (pick.family === 'strip' && pick.slot === 'leg') legPicks += 1;
  }
  assert(slipHikePicks === 0, `no slip re-hike picks (${slipHikePicks})`);
  assert(legPicks >= 10, `pants strip preferred (${legPicks})`);
}

console.log('— resist available vs prep lick —');
{
  const amb = fighter('unit_amberyl');
  const sain = fighter('unit_sain');
  // Expose crotch so prep is legal.
  for (const slot of ['underwear', 'leg', 'shirt', 'undershirt'] as const) {
    const id = amb.unit.equipment?.[slot];
    if (!id) continue;
    const it = amb.itemsById[id];
    it.garmentState = {
      macros: {
        hemRaised: true,
        pulledDown: true,
        crotchAside: true,
      },
      displace: { groin: 0.9, anus: 0.9, chestLeft: 0.9, chestRight: 0.9 },
    };
  }
  assert(areCombatLewdOrificesExposed(amb), 'exposed for prep');
  let sess = sessionFor(sain, amb);
  sess = telegraphCombatLewdIntent(sess, {
    family: 'prep',
    prepKind: 'lick',
    orifice: 'vagina',
    label: 'Lick vagina',
    costSeconds: COMBAT_TUNING.combatLewd.prepLickCostSeconds,
  });
  const avail = listVictimOptionAvailability({
    session: sess,
    victim: amb,
    bond: bondFromEdge(null),
    aggressorBerserk: false,
  });
  const resist = avail.find((o) => o.id === 'resist');
  assert(resist?.available, 'resist available vs prep');
}

console.log('— extent rank order —');
assert(stripExtentRank('aside') < stripExtentRank('pullDown'), 'aside < pull');
assert(stripExtentRank('hikeUp') === stripExtentRank('pullDown'), 'hike=pull');
assert(stripExtentRank('full') > stripExtentRank('hikeUp'), 'full highest');
void STRIP_EXTENT_INFO;

console.log('smokeCombatLewdClothingLayers OK');

/**
 * Smoke: ♂ aggressor Free penis enters NPC matrix only after victim cloth is
 * clear for penetrate; penis-insert is suppressed until freed.
 * Run: npx tsx scripts/smokeCombatLewdFreePenis.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import {
  createCombatLewdSession,
  telegraphCombatLewdIntent,
} from '../src/utils/combat/combatLewdSession.ts';
import { resolveCombatLewdAccommodate } from '../src/utils/combat/combatLewdResolve.ts';
import {
  beginForcePostureAttempt,
  resolveForcePostureAccommodate,
} from '../src/utils/combat/forcePosture.ts';
import { buildSubdueHold } from '../src/utils/combat/subdueHold.ts';
import {
  canCommitPenetrateMode,
  freeMaleAggressorPenis,
  isAggressorPenisFreed,
  isFighterGroinExposed,
  victimClothReadyForMalePenetrate,
} from '../src/utils/combat/combatLewdClothingLayers.ts';
import {
  pickNpcAggressorCombatLewdActDetailed,
} from '../src/utils/combat/combatLewdAggressorAi.ts';
import type { ItemSlot } from '../src/types/items.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const kit = getCombatCastInventory(id)!;
  const itemsById = structuredClone(kit.items);
  unit.equipment = { ...kit.equipment };
  return { unit, itemsById };
}

function seed(aggressorId: string, victimId: string) {
  const aggressor = fighter(aggressorId);
  const victim = fighter(victimId);
  const hold = buildSubdueHold(aggressor, victim, 'chest');
  const attempt = beginForcePostureAttempt({
    aggressor,
    victim,
    aggressorSide: 'right',
    victimSide: 'left',
    intent: 'standingPinFront',
    hold,
  });
  const resolve = resolveForcePostureAccommodate(attempt);
  assert(resolve.handoffLewd, 'handoff');
  const session = createCombatLewdSession({ attempt, resolve, victim });
  return { aggressor, victim, session };
}

/** Force crotch-aside on every garment that still covers groin/anus. */
function exposeVictimOrifices(victim: ReturnType<typeof fighter>) {
  const unit = structuredClone(victim.unit);
  const itemsById = { ...victim.itemsById };
  const slots: ItemSlot[] = [
    'leg',
    'underwear',
    'shirt',
    'chest',
    'undershirt',
  ];
  for (const slot of slots) {
    const id = unit.equipment?.[slot];
    if (!id) continue;
    const item = itemsById[id];
    if (!item) continue;
    const macros = {
      ...(item.garmentState?.macros ?? {}),
      crotchAside: true,
      hiked: true,
    };
    const displace = {
      ...(item.garmentState?.displace ?? {}),
      groin: 1,
      anus: 1,
      chestLeft: Math.max(item.garmentState?.displace?.chestLeft ?? 0, 0.8),
      chestRight: Math.max(item.garmentState?.displace?.chestRight ?? 0, 0.8),
    };
    itemsById[id] = {
      ...item,
      garmentState: { ...item.garmentState, macros, displace },
    };
  }
  return { unit, itemsById };
}

console.log('— clothed victim: no Free penis in matrix —');
{
  const { aggressor, victim, session } = seed('unit_sain', 'unit_amberyl');
  assert(aggressor.unit.sex === 'M', 'sain male');
  assert(!isFighterGroinExposed(aggressor), 'sain crotch covered');
  assert(!victimClothReadyForMalePenetrate(victim), 'amberyl still blocked');
  const pick = pickNpcAggressorCombatLewdActDetailed({
    session,
    aggressor,
    victim,
    preferMode: 'vaginal',
    rng: () => 0.1,
  });
  let sawFree = pick.intent.family === 'freePenis';
  for (let i = 0; i < 40; i++) {
    const p = pickNpcAggressorCombatLewdActDetailed({
      session,
      aggressor,
      victim,
      preferMode: 'vaginal',
      rng: () => (i + 0.5) / 40,
    });
    if (p.intent.family === 'freePenis') sawFree = true;
    if (p.intent.family === 'penetrate' && p.intent.mode === 'vaginal') {
      throw new Error('vaginal penetrate while victim cloth blocked');
    }
  }
  assert(!sawFree, 'Free penis must not appear while victim barriers remain');
  console.log(`  phase=${pick.escalationPhase} chosen=${pick.intent.family}`);
}

console.log('— victim cloth-ready: Free penis preferred; no vaginal until freed —');
{
  let { aggressor, victim, session } = seed('unit_sain', 'unit_amberyl');
  victim = exposeVictimOrifices(victim);
  assert(victimClothReadyForMalePenetrate(victim), 'victim ready');
  assert(canCommitPenetrateMode(victim, 'vaginal'), 'vaginal cloth ok');
  assert(!isAggressorPenisFreed(aggressor, false), 'penis covered');

  let freeCount = 0;
  let vaginalWhileCovered = 0;
  for (let i = 0; i < 50; i++) {
    const p = pickNpcAggressorCombatLewdActDetailed({
      session,
      aggressor,
      victim,
      preferMode: 'vaginal',
      rng: () => (i + 0.3) / 50,
    });
    if (p.intent.family === 'freePenis') freeCount += 1;
    if (
      p.intent.family === 'penetrate' &&
      (p.intent.mode === 'vaginal' || p.intent.mode === 'anal')
    ) {
      vaginalWhileCovered += 1;
    }
  }
  console.log(`  freePenis picks ${freeCount}/50 · penis-insert ${vaginalWhileCovered}/50`);
  assert(freeCount >= 15, `expected frequent Free penis, got ${freeCount}`);
  assert(vaginalWhileCovered === 0, 'no penis-insert while covered');
}

console.log('— resolve Free penis sets session flag —');
{
  let { aggressor, victim, session } = seed('unit_sain', 'unit_amberyl');
  assert(!isAggressorPenisFreed(aggressor, session.aggressorGenitalExposed), 'start covered');
  session = telegraphCombatLewdIntent(session, {
    family: 'freePenis',
    label: 'Free penis',
    costSeconds: 1.4,
  });
  const out = resolveCombatLewdAccommodate({
    session,
    aggressor,
    victim,
    remainingSeconds: 10,
  });
  assert(out.session.aggressorGenitalExposed, 'flag set');
  assert(
    isAggressorPenisFreed(out.aggressor, out.session.aggressorGenitalExposed),
    'penis freed'
  );
  assert(
    out.log.some((l) => /frees his penis|already free|Free penis/i.test(l)),
    `log: ${out.log.join(' | ')}`
  );

  // After free, expose + mark vagina lube-ready so penetrate can compete.
  victim = exposeVictimOrifices(out.victim);
  victim = {
    ...victim,
    unit: {
      ...victim.unit,
      lewdStats: {
        ...victim.unit.lewdStats,
        dynamic: {
          ...victim.unit.lewdStats.dynamic,
          orificeSlick: {
            ...victim.unit.lewdStats.dynamic.orificeSlick,
            vagina: [
              {
                kind: 'vaginalSecretion',
                amount01: 0.85,
                quality01: 0.9,
              },
            ],
          },
        },
      },
    },
  };
  let vaginalOk = 0;
  let freeAgain = 0;
  for (let i = 0; i < 40; i++) {
    const p = pickNpcAggressorCombatLewdActDetailed({
      session: out.session,
      aggressor: out.aggressor,
      victim,
      preferMode: 'vaginal',
      rng: () => (i + 0.2) / 40,
    });
    if (p.intent.family === 'penetrate' && p.intent.mode === 'vaginal') {
      vaginalOk += 1;
    }
    if (p.intent.family === 'freePenis') freeAgain += 1;
  }
  console.log(`  after free: vaginal picks ${vaginalOk}/40 · free again ${freeAgain}`);
  assert(freeAgain === 0, 'Free penis should not reappear after freed');
  assert(vaginalOk >= 1, 'vaginal should be eligible after free + cloth ready');
}

console.log('— helper freeMaleAggressorPenis is idempotent when bare —');
{
  let { aggressor } = seed('unit_sain', 'unit_amberyl');
  const once = freeMaleAggressorPenis(aggressor);
  assert(once.changed || once.alreadyExposed, 'first free changes or already');
  const twice = freeMaleAggressorPenis(once.aggressor);
  assert(twice.alreadyExposed || !twice.changed, 'second is no-op');
}

console.log('smokeCombatLewdFreePenis OK');

/**
 * Smoke: combat-lewd prep lube (spit/lick/oil/smear), exposure gate,
 * dry penetrate tax, anointing oil on Serra, aggressor AI prefers prep when
 * dry, strip garmentState persists after session break.
 * Run: npx tsx scripts/smokeCombatLewdLube.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import type { CombatLewdPendingIntent } from '../src/data/combat/combatLewdActions.ts';
import {
  breakCombatLewdSession,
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
  areCombatLewdOrificesExposed,
  dryPenetrateTax,
  evaluatePenetratorDryFriction,
  findAnointingOilItemId,
  isOrificeLubeReady,
  listCombatLewdPrepOptions,
  orificeComfort01,
} from '../src/utils/combat/combatLewdLube.ts';
import {
  pickNpcAggressorCombatLewdAct,
  pickNpcAggressorCombatLewdActDetailed,
} from '../src/utils/combat/combatLewdAggressorAi.ts';
import { applyCombatLewdEncounterBeat } from '../src/utils/combat/combatLewdEncounterBeat.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';
import { createEncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';
import type { FighterState } from '../src/utils/combat/resolveBasicAttack.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string): FighterState {
  const unit = structuredClone(getDetailedCharacter(id)!);
  const kit = getCombatCastInventory(id);
  assert(kit, `kit ${id}`);
  const itemsById = structuredClone(kit!.items);
  if (kit!.equipment) {
    unit.equipment = { ...kit!.equipment };
  }
  return { unit, itemsById };
}

/** Aside underwear + leg so prep can reach vagina/anus. */
function clearGroinGarment(item: {
  garmentState?: {
    macros?: Record<string, boolean>;
    displace?: Record<string, number>;
  };
}): void {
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
      hipLeft: 0.8,
      hipRight: 0.8,
    },
  };
}

function exposeCrotch(victim: FighterState): FighterState {
  const next = structuredClone(victim);
  for (const slot of ['underwear', 'leg', 'shirt', 'undershirt'] as const) {
    const id = next.unit.equipment?.[slot];
    if (!id || !next.itemsById[id]) continue;
    const item = next.itemsById[id];
    clearGroinGarment(item);
    next.itemsById[id] = item;
  }
  return next;
}

const amb = fighter('unit_amberyl');
const sain = fighter('unit_sain');
const serra = fighter('unit_serra');

console.log('— Serra carries anointing oil —');
assert(findAnointingOilItemId(serra), 'serra oil');
assert(!findAnointingOilItemId(sain), 'sain no oil');

const hold = buildSubdueHold(sain, amb, 'chest');
const attempt = beginForcePostureAttempt({
  aggressor: sain,
  victim: amb,
  aggressorSide: 'right',
  victimSide: 'left',
  intent: 'standingPinFront',
  hold,
});
const resolve = resolveForcePostureAccommodate(attempt);
assert(resolve.handoffLewd, 'handoff');

console.log('— clothed: no prep options; resolve blocked —');
assert(!areCombatLewdOrificesExposed(amb), 'amberyl starts clothed');
assert(
  listCombatLewdPrepOptions({ victim: amb, aggressor: sain }).length === 0,
  'prep list empty while clothed'
);
{
  let session = createCombatLewdSession({
    attempt,
    resolve,
    victim: amb,
  });
  const spitBlocked: CombatLewdPendingIntent = {
    family: 'prep',
    prepKind: 'spit',
    orifice: 'vagina',
    label: 'Spit on vagina',
    costSeconds: COMBAT_TUNING.combatLewd.prepSpitCostSeconds,
  };
  session = telegraphCombatLewdIntent(session, spitBlocked);
  const blocked = resolveCombatLewdAccommodate({
    session,
    aggressor: sain,
    victim: amb,
    remainingSeconds: 10,
  });
  assert(/Prep blocked|covered/i.test(blocked.log.join(' ')), 'blocked log');
  assert(
    orificeComfort01(blocked.victim.unit, 'vagina').comfort01 ===
      orificeComfort01(amb.unit, 'vagina').comfort01,
    'no slick through cloth'
  );
}

const ambExposed = exposeCrotch(amb);
assert(areCombatLewdOrificesExposed(ambExposed), 'exposed');
assert(
  listCombatLewdPrepOptions({ victim: ambExposed, aggressor: sain }).length >
    0,
  'prep options when exposed'
);

let session = createCombatLewdSession({
  attempt,
  resolve,
  victim: ambExposed,
});

console.log('— dry vaginal tax —');
const dry = dryPenetrateTax({ victim: ambExposed.unit, mode: 'vaginal' });
assert(dry.dry, 'starts dry');
assert(dry.discomfortPhys > 0, 'phys tax');
assert(dry.arousalMult < 1, 'arousal mult');

console.log('— ♂ penetrator dry friction (same gate; trait-gated) —');
{
  const alwaysUncomfortable = evaluatePenetratorDryFriction({
    victim: ambExposed.unit,
    mode: 'vaginal',
    cruelDry: 0,
    berserk: false,
    rng: () => 0.99,
  });
  assert(alwaysUncomfortable.dry, 'pen friction dry gate');
  assert(alwaysUncomfortable.uncomfortable, 'low tolerate → uncomfortable');
  assert(alwaysUncomfortable.discomfortPhys > 0, 'pen friction phys');

  const digitalNoShaft = evaluatePenetratorDryFriction({
    victim: ambExposed.unit,
    mode: 'digitalVaginal',
    rng: () => 0.99,
  });
  assert(digitalNoShaft.dry, 'digital still dry for victim gate');
  assert(!digitalNoShaft.uncomfortable, 'digital has no shaft friction');

  let tolerateHits = 0;
  let sTol = 7;
  const rngTol = () => {
    sTol = (sTol * 1664525 + 1013904223) >>> 0;
    return (sTol >>> 0) / 0xffffffff;
  };
  for (let i = 0; i < 80; i++) {
    const calm = evaluatePenetratorDryFriction({
      victim: ambExposed.unit,
      mode: 'anal',
      cruelDry: 0.12,
      berserk: false,
      rng: rngTol,
    });
    if (!calm.uncomfortable) tolerateHits += 1;
  }
  let berserkTol = 0;
  for (let i = 0; i < 80; i++) {
    const mad = evaluatePenetratorDryFriction({
      victim: ambExposed.unit,
      mode: 'anal',
      cruelDry: 0.22,
      berserk: true,
      rng: rngTol,
    });
    if (!mad.uncomfortable) berserkTol += 1;
  }
  assert(berserkTol > tolerateHits, `berserk+cruel tolerate more (${berserkTol} > ${tolerateHits})`);

  const beat = applyCombatLewdEncounterBeat({
    intent: {
      family: 'penetrate',
      mode: 'vaginal',
      label: 'Vaginal',
      intensity: 5,
      durationSeconds: 4,
      costSeconds: 4,
    },
    segmentSeconds: 4,
    victimUnit: ambExposed.unit,
    aggressorUnit: sain.unit,
    victimArousal: createEncounterArousalState(),
    aggressorArousal: createEncounterArousalState(),
    cruelDry: 0,
    aggressorBerserk: false,
    rng: () => 0.99,
  });
  assert(beat.penetratorFriction?.uncomfortable, 'beat marks uncomfortable');
  assert(
    beat.aggressorArousal.discomfortPhys >
      (createEncounterArousalState().discomfortPhys ?? 0),
    'aggressor phys discomfort rises'
  );
  assert(
    beat.log.some((l) => /penetrator discomfort|prefers prep/i.test(l)),
    `friction log ${beat.log.join(' | ')}`
  );
}

console.log('— spit prep → ready (exposed) —');
const spit: CombatLewdPendingIntent = {
  family: 'prep',
  prepKind: 'spit',
  orifice: 'vagina',
  label: 'Spit on vagina',
  costSeconds: COMBAT_TUNING.combatLewd.prepSpitCostSeconds,
};
session = telegraphCombatLewdIntent(session, spit);
const afterSpit = resolveCombatLewdAccommodate({
  session,
  aggressor: sain,
  victim: ambExposed,
  remainingSeconds: 10,
});
assert(
  isOrificeLubeReady(afterSpit.victim.unit, 'vagina') ||
    orificeComfort01(afterSpit.victim.unit, 'vagina').comfort01 >
      dry.comfort01,
  'spit raised comfort'
);
const spitLog = afterSpit.log.join(' ');
assert(/Spit on vagina|saliva|slick/i.test(spitLog), `spit log ${spitLog}`);

console.log('— lick then anoint with Serra oil (exposed) —');
session = createCombatLewdSession({
  attempt,
  resolve,
  victim: ambExposed,
});
const oilPrep: CombatLewdPendingIntent = {
  family: 'prep',
  prepKind: 'anointOil',
  orifice: 'anus',
  label: 'Anoint anus',
  costSeconds: COMBAT_TUNING.combatLewd.prepOilCostSeconds,
};
session = telegraphCombatLewdIntent(session, oilPrep);
const afterOil = resolveCombatLewdAccommodate({
  session,
  aggressor: serra,
  victim: ambExposed,
  remainingSeconds: 10,
});
assert(isOrificeLubeReady(afterOil.victim.unit, 'anus'), 'oil ready anus');
const oilsLeft = Object.values(afterOil.aggressor.itemsById).filter(
  (i) => i.templateId === 'anointing-oil'
).length;
assert(oilsLeft === 1, `serra oils left ${oilsLeft}`);

console.log('— smear vagina → anus —');
session = createCombatLewdSession({
  attempt,
  resolve,
  victim: afterSpit.victim,
});
session = telegraphCombatLewdIntent(session, {
  family: 'prep',
  prepKind: 'smearAnus',
  orifice: 'anus',
  label: 'Smear wetness to anus',
  costSeconds: COMBAT_TUNING.combatLewd.prepSmearCostSeconds,
});
const afterSmear = resolveCombatLewdAccommodate({
  session,
  aggressor: sain,
  victim: afterSpit.victim,
  remainingSeconds: 10,
});
assert(
  /Smear|anus/i.test(afterSmear.log.join(' ')),
  `smear log ${afterSmear.log.join(' | ')}`
);

console.log('— aggressor AI strips for orifice access when clothed —');
session = createCombatLewdSession({ attempt, resolve, victim: amb });
{
  let s0 = 3;
  const rng0 = () => {
    s0 = (s0 * 1664525 + 1013904223) >>> 0;
    return (s0 >>> 0) / 0xffffffff;
  };
  let stripHits = 0;
  let prepWhileClothed = 0;
  for (let i = 0; i < 30; i++) {
    const pick = pickNpcAggressorCombatLewdAct({
      session,
      aggressor: sain,
      victim: amb,
      preferMode: 'vaginal',
      rng: rng0,
    });
    if (pick.family === 'strip') stripHits += 1;
    if (pick.family === 'prep') prepWhileClothed += 1;
  }
  assert(stripHits >= 15, `strip when clothed ${stripHits}`);
  assert(prepWhileClothed === 0, `no prep through cloth ${prepWhileClothed}`);
}

console.log('— aggressor AI prefers prep when dry (crotch exposed) —');
const exposed = exposeCrotch(amb);
session = createCombatLewdSession({ attempt, resolve, victim: exposed });
let prepCount = 0;
let dryPenCount = 0;
let s = 42;
const rng = () => {
  s = (s * 1664525 + 1013904223) >>> 0;
  return (s >>> 0) / 0xffffffff;
};
for (let i = 0; i < 60; i++) {
  const pick = pickNpcAggressorCombatLewdAct({
    session,
    aggressor: sain,
    victim: exposed,
    preferMode: 'vaginal',
    rng,
  });
  if (pick.family === 'prep') prepCount += 1;
  if (pick.family === 'penetrate' && pick.mode === 'vaginal') dryPenCount += 1;
}
assert(prepCount > dryPenCount, `prep ${prepCount} vs dry pen ${dryPenCount}`);
assert(prepCount >= 20, `prep frequent ${prepCount}`);

console.log('— uncomfortable dry penetrate aborts mid-act + sets prep flag —');
{
  let sess = createCombatLewdSession({
    attempt,
    resolve,
    victim: exposed,
    aggressorGenitalExposed: true,
  });
  sess = telegraphCombatLewdIntent(sess, {
    family: 'penetrate',
    mode: 'vaginal',
    label: 'Vaginal',
    intensity: 5,
    durationSeconds: 10,
    costSeconds: 10,
  });
  const out = resolveCombatLewdAccommodate({
    session: sess,
    aggressor: sain,
    victim: exposed,
    remainingSeconds: 10,
    rng: () => 0.99,
  });
  assert(!out.retelegraphed, 'uncomfortable aborts split');
  assert(
    out.session.aggressorPrefersLubricateOrifice === 'vagina',
    `flag ${out.session.aggressorPrefersLubricateOrifice}`
  );
  assert(
    out.log.some((l) => /uncomfortable|prefers prep|lubricate/i.test(l)),
    `revert log ${out.log.join(' | ')}`
  );
}

console.log('— after dry-friction flag, AI reverts hard to prep —');
{
  const flagged = createCombatLewdSession({
    attempt,
    resolve,
    victim: exposed,
  });
  flagged.aggressorPrefersLubricateOrifice = 'vagina';
  let prepAfter = 0;
  let dryPenAfter = 0;
  let s2 = 11;
  const rng2 = () => {
    s2 = (s2 * 1664525 + 1013904223) >>> 0;
    return (s2 >>> 0) / 0xffffffff;
  };
  for (let i = 0; i < 40; i++) {
    const pick = pickNpcAggressorCombatLewdActDetailed({
      session: flagged,
      aggressor: sain,
      victim: exposed,
      preferMode: 'vaginal',
      profile: { cruelDry: 0.05, prep: 0.7, vaginal: 0.95 },
      rng: rng2,
    });
    if (pick.intent.family === 'prep') prepAfter += 1;
    if (
      pick.intent.family === 'penetrate' &&
      pick.intent.mode === 'vaginal'
    ) {
      dryPenAfter += 1;
    }
    assert(
      pick.escalationPhase === 'prep',
      `flagged dry → prep phase (${pick.escalationPhase})`
    );
  }
  assert(prepAfter >= 25, `revert prep ${prepAfter}`);
  assert(dryPenAfter <= 3, `almost no dry pen after friction ${dryPenAfter}`);
}

console.log('— after oil, AI may penetrate (exposed + ready) —');
const oiledExposed = exposeCrotch(afterOil.victim);
session = createCombatLewdSession({
  attempt,
  resolve,
  victim: oiledExposed,
  aggressorGenitalExposed: true,
});
let penReady = 0;
s = 99;
for (let i = 0; i < 40; i++) {
  const pick = pickNpcAggressorCombatLewdAct({
    session,
    aggressor: sain,
    victim: oiledExposed,
    preferMode: 'anal',
    profile: { anal: 0.95, prep: 0.2 },
    rng,
  });
  if (pick.family === 'penetrate' && pick.mode === 'anal') penReady += 1;
}
assert(penReady >= 6, `ready anal penetrate ${penReady}`);

console.log('— strip aside persists after Break —');
{
  let live = structuredClone(amb);
  let sess = createCombatLewdSession({ attempt, resolve, victim: live });
  const undId = live.unit.equipment?.underwear;
  assert(undId, 'underwear');
  const undItem = live.itemsById[undId!];
  assert(undItem, 'und item');
  const stripIntent: CombatLewdPendingIntent = {
    family: 'strip',
    itemId: undId!,
    slot: 'underwear',
    itemLabel: undItem.name ?? 'underwear',
    extent: 'aside',
    extentLabel: 'Shift aside',
    label: `Shift aside ${undItem.name ?? 'underwear'}`,
    costSeconds: 1.2,
  };
  sess = telegraphCombatLewdIntent(sess, stripIntent);
  const afterStrip = resolveCombatLewdAccommodate({
    session: sess,
    aggressor: sain,
    victim: live,
    remainingSeconds: 10,
  });
  live = afterStrip.victim;
  const gs = live.itemsById[undId!]?.garmentState;
  assert(gs?.macros?.crotchAside, 'crotchAside after strip');
  assert((gs?.displace?.groin ?? 0) >= 0.55, 'groin displace');
  assert((gs?.displace?.anus ?? 0) >= 0.55, 'anus displace');
  const broken = breakCombatLewdSession(afterStrip.session, 'smoke interrupt');
  assert(broken.phase === 'broken', 'broken phase');
  // Fighter truth unchanged by break — same object graph still has garmentState.
  const gsAfter = live.itemsById[undId!]?.garmentState;
  assert(gsAfter?.macros?.crotchAside, 'crotchAside after break');
  assert(
    areCombatLewdOrificesExposed(live) ||
      !!(live.unit.equipment?.leg && live.itemsById[live.unit.equipment.leg!]),
    'underwear aside recorded (leg may still block full expose)'
  );
}

console.log('smokeCombatLewdLube OK');

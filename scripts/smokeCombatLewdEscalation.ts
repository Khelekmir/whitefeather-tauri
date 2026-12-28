/**
 * Smoke: NPC aggressor escalation phases (strip → prep → ready → finish).
 * Run: npx tsx scripts/smokeCombatLewdEscalation.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import { createCombatLewdSession } from '../src/utils/combat/combatLewdSession.ts';
import {
  beginForcePostureAttempt,
  resolveForcePostureAccommodate,
} from '../src/utils/combat/forcePosture.ts';
import { buildSubdueHold } from '../src/utils/combat/subdueHold.ts';
import {
  pickNpcAggressorCombatLewdActDetailed,
  resolveNpcAggressorEscalationPhase,
} from '../src/utils/combat/combatLewdAggressorAi.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';
import { createEncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id)!);
  const kit = getCombatCastInventory(id)!;
  return { unit, itemsById: structuredClone(kit.items) };
}

function bare(id: string) {
  const f = fighter(id);
  f.unit.equipment = {
    ...f.unit.equipment,
    underwear: null,
    leg: null,
    shirt: null,
    undershirt: null,
    chest: null,
  };
  return f;
}

assert(
  resolveNpcAggressorEscalationPhase({
    orificeBlocked: true,
    focusOrificeDry: true,
    finishGateOpen: false,
  }) === 'strip',
  'blocked → strip'
);
assert(
  resolveNpcAggressorEscalationPhase({
    orificeBlocked: false,
    focusOrificeDry: true,
    finishGateOpen: false,
  }) === 'prep',
  'dry → prep'
);
assert(
  resolveNpcAggressorEscalationPhase({
    orificeBlocked: false,
    focusOrificeDry: false,
    finishGateOpen: false,
  }) === 'ready',
  'ready'
);
assert(
  resolveNpcAggressorEscalationPhase({
    orificeBlocked: false,
    focusOrificeDry: false,
    finishGateOpen: true,
  }) === 'finish',
  'finish gate wins'
);

const clothedAmb = fighter('unit_amberyl');
const sain = fighter('unit_sain');
const hold = buildSubdueHold(sain, clothedAmb, 'chest');
const attempt = beginForcePostureAttempt({
  aggressor: sain,
  victim: clothedAmb,
  aggressorSide: 'right',
  victimSide: 'left',
  intent: 'standingPinFront',
  hold,
});
const handoff = resolveForcePostureAccommodate(attempt);
assert(handoff.handoffLewd, 'handoff');
let session = createCombatLewdSession({
  attempt,
  resolve: handoff,
  victim: clothedAmb,
});

console.log('— strip phase (clothed) —');
const stripHist: Record<string, number> = {};
for (let i = 0; i < 40; i++) {
  const pick = pickNpcAggressorCombatLewdActDetailed({
    session,
    aggressor: sain,
    victim: clothedAmb,
    rng: () => (i + 0.2) / 40,
  });
  assert(pick.escalationPhase === 'strip', `phase ${pick.escalationPhase}`);
  stripHist[pick.intent.family] = (stripHist[pick.intent.family] ?? 0) + 1;
}
assert((stripHist.strip ?? 0) >= 28, `strip dominates ${JSON.stringify(stripHist)}`);
assert((stripHist.touch ?? 0) <= 8, `soft rare ${JSON.stringify(stripHist)}`);

console.log('— ready phase (bare + wet enough / no focus dry) —');
const ambBare = bare('unit_amberyl');
// Seed vaginal slick so focus orifice is ready for vaginal prefer.
ambBare.unit = {
  ...ambBare.unit,
  lewdStats: {
    ...ambBare.unit.lewdStats,
    dynamic: {
      ...ambBare.unit.lewdStats.dynamic,
      orificeSlick: {
        vagina: [
          {
            kind: 'vaginalSecretion',
            amount01: 0.85,
            quality01: 0.8,
            depositedAtHours: 0,
          },
        ],
      },
    },
  },
};
session = createCombatLewdSession({
  attempt,
  resolve: handoff,
  victim: ambBare,
});
session = {
  ...session,
  npcPreferPenetrateMode: 'vaginal',
};

const readyHist: Record<string, number> = {};
for (let i = 0; i < 40; i++) {
  const pick = pickNpcAggressorCombatLewdActDetailed({
    session,
    aggressor: sain,
    victim: ambBare,
    rng: () => (i + 0.3) / 40,
  });
  assert(
    pick.escalationPhase === 'ready' || pick.escalationPhase === 'prep',
    `expected ready/prep got ${pick.escalationPhase}`
  );
  readyHist[pick.intent.family] = (readyHist[pick.intent.family] ?? 0) + 1;
}
assert(
  (readyHist.penetrate ?? 0) + (readyHist.touch ?? 0) >= 15,
  `ready play ${JSON.stringify(readyHist)}`
);

console.log('— finish phase —');
session = {
  ...session,
  aggressorArousal: {
    ...createEncounterArousalState(),
    edge: COMBAT_TUNING.combatLewd.finishEdgeFloor + 5,
    arousal: 70,
    erection01: 0.9,
    posture: session.posture,
  },
};
const finishHist: Record<string, number> = {};
for (let i = 0; i < 40; i++) {
  const pick = pickNpcAggressorCombatLewdActDetailed({
    session,
    aggressor: sain,
    victim: ambBare,
    rng: () => (i + 0.11) / 40,
  });
  assert(pick.escalationPhase === 'finish', 'finish phase');
  finishHist[pick.intent.family] = (finishHist[pick.intent.family] ?? 0) + 1;
}
assert(
  (finishHist.finish ?? 0) >= 18,
  `finish dominates near tip ${JSON.stringify(finishHist)}`
);

console.log('— continuity preferMode —');
session = {
  ...session,
  aggressorArousal: createEncounterArousalState(),
  npcPreferPenetrateMode: 'anal',
};
// Anal may need access — bare should allow. Prefer continuity in explain.
const cont = pickNpcAggressorCombatLewdActDetailed({
  session,
  aggressor: sain,
  victim: ambBare,
  rng: () => 0.01,
});
assert(
  cont.preferMode === 'anal' || cont.preferMode === 'vaginal',
  `prefer ${cont.preferMode}`
);

console.log(
  `ok — escalation (strip ${JSON.stringify(stripHist)} · ready ${JSON.stringify(readyHist)} · finish ${JSON.stringify(finishHist)})`
);

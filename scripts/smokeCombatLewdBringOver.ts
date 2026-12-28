/**
 * Smoke: combat-lewd bring-over gate, resolve climax + fluid, resist deny.
 * Run: npx tsx scripts/smokeCombatLewdBringOver.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import {
  createCombatLewdSession,
  telegraphCombatLewdIntent,
} from '../src/utils/combat/combatLewdSession.ts';
import {
  beginForcePostureAttempt,
  resolveForcePostureAccommodate,
} from '../src/utils/combat/forcePosture.ts';
import { buildSubdueHold } from '../src/utils/combat/subdueHold.ts';
import { pickNpcAggressorCombatLewdActDetailed } from '../src/utils/combat/combatLewdAggressorAi.ts';
import {
  aggressorCanOfferBringOver,
  buildBringOverIntent,
  resolveCombatLewdBringOver,
} from '../src/utils/combat/combatLewdBringOver.ts';
import { resolveCombatLewdAccommodate } from '../src/utils/combat/combatLewdResolve.ts';
import {
  listVictimOptionAvailability,
  resolveVictimResist,
} from '../src/utils/combat/combatLewdVictimResolve.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';
import { createEncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';
import type { BondSnapshot } from '../src/utils/lewd/intimacyBond.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id)!);
  const kit = getCombatCastInventory(id)!;
  const itemsById = structuredClone(kit.items);
  unit.equipment = { ...kit.equipment };
  return { unit, itemsById };
}

function bareVictim(id: string) {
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

const coldBond: BondSnapshot = {
  trust: 10,
  affection: 10,
  desire: 0,
  familiarity: 5,
  respect: 20,
  warmth: 0,
  desireHeat: 0,
  hurt: 0,
  irritation: 0,
  suspicion: 0,
  guilt: 0,
};

console.log('— bring-over gate —');
const low = createEncounterArousalState();
low.edge = 10;
low.arousal = 40;
assert(
  !aggressorCanOfferBringOver({ victimSex: 'F', victimArousal: low }),
  'edge 10 closed'
);

const near = createEncounterArousalState();
near.edge = COMBAT_TUNING.combatLewd.bringOverEdgeFloor;
near.arousal = COMBAT_TUNING.combatLewd.bringOverArousalFloor;
assert(
  aggressorCanOfferBringOver({ victimSex: 'F', victimArousal: near }),
  'F at floor open'
);

const nearM = {
  ...near,
  erection01: COMBAT_TUNING.combatLewd.bringOverErectionFloor,
};
assert(
  aggressorCanOfferBringOver({ victimSex: 'M', victimArousal: nearM }),
  'M at floor open'
);
assert(
  !aggressorCanOfferBringOver({
    victimSex: 'M',
    victimArousal: { ...nearM, erection01: 0.1 },
  }),
  'M soft closed'
);
assert(
  !aggressorCanOfferBringOver({
    victimSex: 'M',
    victimArousal: { ...nearM, refractorySecondsRemaining: 8 },
  }),
  'M refractory closed'
);

console.log('— resolve ♀ victim climax + fluid —');
const amb = bareVictim('unit_amberyl');
const sain = fighter('unit_sain');
const hold = buildSubdueHold(sain, amb, 'chest');
const attempt = beginForcePostureAttempt({
  aggressor: sain,
  victim: amb,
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
  victim: amb,
});
session = {
  ...session,
  victimArousal: {
    ...createEncounterArousalState(),
    edge: COMBAT_TUNING.combatLewd.bringOverEdgeFloor + 8,
    arousal: 72,
  },
};

const brought = resolveCombatLewdBringOver({
  victimUnit: amb.unit,
  aggressorUnit: sain.unit,
  victimArousal: session.victimArousal,
  aggressorArousal: session.aggressorArousal,
  posture: session.posture,
});
assert(brought.climaxed, 'victim climaxed');
assert(brought.victimArousal.climaxCount >= 1, 'climaxCount');
assert(
  brought.log.some((l) => /climax|surge|fluid/i.test(l)),
  `log ${brought.log.join(' | ')}`
);

console.log('— accommodate path —');
session = telegraphCombatLewdIntent(session, buildBringOverIntent());
const acc = resolveCombatLewdAccommodate({
  session,
  aggressor: sain,
  victim: amb,
  remainingSeconds: 30,
  bond: coldBond,
});
assert(acc.session.victimArousal.climaxCount >= 1, 'accommodate climax');
assert(
  acc.log.some((l) => /Bring over|climax/i.test(l)),
  `acc log ${acc.log.join(' | ')}`
);

console.log('— resist deny —');
session = createCombatLewdSession({
  attempt,
  resolve: handoff,
  victim: amb,
});
session = {
  ...session,
  victimArousal: {
    ...createEncounterArousalState(),
    edge: COMBAT_TUNING.combatLewd.bringOverEdgeFloor + 10,
    arousal: 80,
  },
};
session = telegraphCombatLewdIntent(session, buildBringOverIntent());
const opts = listVictimOptionAvailability({
  session,
  victim: amb,
  bond: coldBond,
  aggressorBerserk: false,
});
const resistOpt = opts.find((o) => o.id === 'resist');
assert(resistOpt?.available, 'resist available vs bring-over');

const denied = resolveVictimResist({
  session,
  victim: amb,
  bond: coldBond,
  aggressorBerserk: false,
  remainingSeconds: 30,
  success: true,
});
assert(!denied.continuePending, 'pending cleared');
assert(denied.session.pendingIntent == null, 'no pending');
assert(
  denied.session.victimArousal.climaxCount === 0,
  'no climax on deny'
);
assert(
  denied.log.some((l) => /denied|succeeds/i.test(l)),
  `deny log ${denied.log.join(' | ')}`
);

console.log('— NPC picker offers bringOver near tip —');
// Ready-phase slick so prep gates do not starve bring-over samples.
const ambReady = bareVictim('unit_amberyl');
ambReady.unit = {
  ...ambReady.unit,
  lewdStats: {
    ...ambReady.unit.lewdStats,
    dynamic: {
      ...ambReady.unit.lewdStats.dynamic,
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
session = {
  ...session,
  victimArousal: {
    ...createEncounterArousalState(),
    edge: COMBAT_TUNING.combatLewd.bringOverEdgeFloor + 12,
    arousal: 75,
  },
  aggressorArousal: createEncounterArousalState(),
};
const hist: Record<string, number> = {};
for (let i = 0; i < 40; i++) {
  const pick = pickNpcAggressorCombatLewdActDetailed({
    session,
    aggressor: sain,
    victim: ambReady,
    rng: () => (i + 0.17) / 40,
  });
  hist[pick.intent.family] = (hist[pick.intent.family] ?? 0) + 1;
}
assert(
  (hist.bringOver ?? 0) >= 8,
  `bringOver offered often ${JSON.stringify(hist)}`
);

console.log(`ok — bring-over (${JSON.stringify(hist)})`);

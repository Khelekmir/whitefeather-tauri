/**
 * Smoke: ♀ aggressor self-finish gate, resolve climax + wetness, NPC weight.
 * Run: npx tsx scripts/smokeCombatLewdSelfFinish.ts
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
  aggressorCanOfferSelfFinish,
  buildSelfFinishIntent,
  resolveCombatLewdSelfFinish,
} from '../src/utils/combat/combatLewdSelfFinish.ts';
import { aggressorCanOfferFinish } from '../src/utils/combat/combatLewdFinish.ts';
import { resolveCombatLewdAccommodate } from '../src/utils/combat/combatLewdResolve.ts';
import {
  listVictimOptionAvailability,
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

console.log('— self-finish gate —');
const low = createEncounterArousalState();
low.edge = 10;
low.arousal = 40;
assert(
  !aggressorCanOfferSelfFinish({ aggressorSex: 'F', arousal: low }),
  'edge 10 closed'
);

const near = createEncounterArousalState();
near.edge = COMBAT_TUNING.combatLewd.selfFinishEdgeFloor;
near.arousal = COMBAT_TUNING.combatLewd.selfFinishArousalFloor;
assert(
  aggressorCanOfferSelfFinish({ aggressorSex: 'F', arousal: near }),
  'F at floor open'
);
assert(
  !aggressorCanOfferSelfFinish({ aggressorSex: 'M', arousal: near }),
  'M no self-finish'
);
assert(
  !aggressorCanOfferFinish({ aggressorSex: 'F', arousal: near }),
  'F still no semen-site finish'
);

console.log('— resolve Florina climax + wetness —');
const flo = bare('unit_florina');
const sain = bare('unit_sain');
const hold = buildSubdueHold(flo, sain, 'chest');
const attempt = beginForcePostureAttempt({
  aggressor: flo,
  victim: sain,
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
  victim: sain,
});
session = {
  ...session,
  aggressorArousal: {
    ...createEncounterArousalState(),
    edge: COMBAT_TUNING.combatLewd.selfFinishEdgeFloor + 10,
    arousal: 78,
  },
};

const resolved = resolveCombatLewdSelfFinish({
  victimUnit: sain.unit,
  aggressorUnit: flo.unit,
  victimArousal: session.victimArousal,
  aggressorArousal: session.aggressorArousal,
  posture: session.posture,
});
assert(resolved.climaxed, 'aggressor climaxed');
assert(resolved.aggressorArousal.climaxCount >= 1, 'climaxCount');
assert(
  resolved.log.some((l) => /Self-finish|climax|surge|fluid/i.test(l)),
  `log ${resolved.log.join(' | ')}`
);

console.log('— accommodate path —');
session = telegraphCombatLewdIntent(session, buildSelfFinishIntent());
const acc = resolveCombatLewdAccommodate({
  session,
  aggressor: flo,
  victim: sain,
  remainingSeconds: 30,
  bond: coldBond,
});
assert(acc.session.aggressorArousal.climaxCount >= 1, 'accommodate climax');
assert(
  acc.log.some((l) => /Self-finish|climax/i.test(l)),
  `acc log ${acc.log.join(' | ')}`
);

console.log('— resist unavailable —');
session = createCombatLewdSession({
  attempt,
  resolve: handoff,
  victim: sain,
});
session = {
  ...session,
  aggressorArousal: {
    ...createEncounterArousalState(),
    edge: COMBAT_TUNING.combatLewd.selfFinishEdgeFloor + 8,
    arousal: 70,
  },
};
session = telegraphCombatLewdIntent(session, buildSelfFinishIntent());
const opts = listVictimOptionAvailability({
  session,
  victim: sain,
  bond: coldBond,
  aggressorBerserk: false,
});
const resistOpt = opts.find((o) => o.id === 'resist');
assert(!resistOpt?.available, 'resist closed vs self-finish');
assert(
  /self-finish/i.test(resistOpt?.reason ?? ''),
  `reason ${resistOpt?.reason}`
);

console.log('— NPC Florina prefers selfFinish near tip —');
session = {
  ...session,
  aggressorArousal: {
    ...createEncounterArousalState(),
    edge: COMBAT_TUNING.combatLewd.selfFinishEdgeFloor + 14,
    arousal: 82,
  },
  victimArousal: createEncounterArousalState(),
  pendingIntent: null,
  beatPhase: 'idle',
};
const hist: Record<string, number> = {};
let phaseFinish = 0;
for (let i = 0; i < 40; i++) {
  const pick = pickNpcAggressorCombatLewdActDetailed({
    session,
    aggressor: flo,
    victim: sain,
    rng: () => (i + 0.19) / 40,
  });
  hist[pick.intent.family] = (hist[pick.intent.family] ?? 0) + 1;
  if (pick.escalationPhase === 'finish') phaseFinish++;
}
assert(
  (hist.selfFinish ?? 0) >= 10,
  `selfFinish often ${JSON.stringify(hist)}`
);
assert(phaseFinish >= 30, `phase finish ${phaseFinish}`);

console.log(`ok — self-finish (${JSON.stringify(hist)})`);

/**
 * Smoke: combat-lewd finish gate, appetite steer, resolve + resist spill.
 * Run: npx tsx scripts/smokeCombatLewdFinish.ts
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
import { pickNpcAggressorCombatLewdAct } from '../src/utils/combat/combatLewdAggressorAi.ts';
import {
  aggressorCanOfferFinish,
  buildFinishIntent,
  resolveCombatLewdFinish,
} from '../src/utils/combat/combatLewdFinish.ts';
import { resolveCombatLewdAccommodate } from '../src/utils/combat/combatLewdResolve.ts';
import { resolveVictimResist } from '../src/utils/combat/combatLewdVictimResolve.ts';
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
  // Clear clothing so vaginal/anal finish gates pass.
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

console.log('— near-climax gate —');
const low = createEncounterArousalState();
low.edge = 10;
low.arousal = 40;
low.erection01 = 0.8;
assert(
  !aggressorCanOfferFinish({ aggressorSex: 'M', arousal: low }),
  'edge 10 closed'
);

const near = createEncounterArousalState();
near.edge = COMBAT_TUNING.combatLewd.finishEdgeFloor;
near.arousal = COMBAT_TUNING.combatLewd.finishArousalFloor;
near.erection01 = COMBAT_TUNING.combatLewd.finishErectionFloor;
assert(
  aggressorCanOfferFinish({ aggressorSex: 'M', arousal: near }),
  'at floor open'
);
assert(
  !aggressorCanOfferFinish({ aggressorSex: 'F', arousal: near }),
  'F aggressor no finish'
);

const ref = { ...near, refractorySecondsRemaining: 12 };
assert(
  !aggressorCanOfferFinish({ aggressorSex: 'M', arousal: ref }),
  'refractory closed'
);

console.log('— resolve deep vaginal finish —');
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
  aggressorArousal: {
    ...session.aggressorArousal,
    edge: 55,
    arousal: 70,
    erection01: 0.9,
  },
};

const deep = resolveCombatLewdFinish({
  site: 'vaginal',
  victimUnit: amb.unit,
  aggressorUnit: sain.unit,
  victimArousal: session.victimArousal,
  aggressorArousal: session.aggressorArousal,
  posture: session.posture,
  spilled: false,
});
assert(deep.climaxed, 'deep climaxed');
assert(deep.aggressorArousal.climaxCount === 1, 'climaxCount 1');
assert(
  (deep.aggressorArousal.refractorySecondsRemaining ?? 0) > 0,
  'refractory set'
);
assert(
  (deep.victimUnit.lewdStats.dynamic.spermCohorts?.length ?? 0) >= 1,
  'sperm cohort'
);
assert(
  deep.victimUnit.lewdStats.dynamic.orificeSlick?.vagina?.length,
  'vagina semen slick'
);

console.log('— spill redirect (resist vaginal) —');
const spill = resolveCombatLewdFinish({
  site: 'vaginal',
  victimUnit: structuredClone(amb.unit),
  aggressorUnit: sain.unit,
  victimArousal: session.victimArousal,
  aggressorArousal: {
    ...session.aggressorArousal,
    edge: 55,
    arousal: 70,
    erection01: 0.9,
    climaxCount: 0,
    refractorySecondsRemaining: 0,
  },
  spilled: true,
});
assert(spill.climaxed, 'spill still climaxes');
assert(spill.spilled, 'spilled flag');
const spillSite =
  spill.victimUnit.lewdStats.dynamic.spermCohorts?.[0]?.entrySite;
assert(spillSite === 'labia', `spill site labia got ${spillSite}`);

console.log('— NPC picker prefers Sain finish vaginal/breasts near tip —');
session = telegraphCombatLewdIntent(
  {
    ...session,
    aggressorArousal: {
      ...session.aggressorArousal,
      edge: 60,
      arousal: 75,
      erection01: 0.95,
      climaxCount: 0,
      refractorySecondsRemaining: 0,
    },
  },
  buildFinishIntent('body') // seed then re-pick from idle
);
// Clear pending so picker runs as idle choice
session = { ...session, beatPhase: 'idle', pendingIntent: null };

const counts: Record<string, number> = {};
for (let i = 0; i < 60; i++) {
  const intent = pickNpcAggressorCombatLewdAct({
    session,
    aggressor: sain,
    victim: amb,
    rng: () => (i + 0.15) / 60,
  });
  if (intent.family === 'finish') {
    counts[intent.site] = (counts[intent.site] ?? 0) + 1;
  }
}
const finishTotal = Object.values(counts).reduce((a, b) => a + b, 0);
assert(finishTotal >= 20, `finish often chosen near tip (${finishTotal}/60)`);
const preferred =
  (counts.vaginal ?? 0) + (counts.breasts ?? 0) + (counts.finishBreasts ?? 0);
const avoided = (counts.anal ?? 0) + (counts.face ?? 0);
assert(
  preferred >= avoided,
  `Sain finish skew vaginal/breasts ${JSON.stringify(counts)}`
);

console.log('— resist marks spill then accommodate deposits labia —');
session = telegraphCombatLewdIntent(
  {
    ...session,
    aggressorArousal: {
      ...createEncounterArousalState(),
      edge: 55,
      arousal: 70,
      erection01: 0.9,
      posture: session.posture,
    },
    victimArousal: session.victimArousal,
  },
  buildFinishIntent('vaginal')
);
const resisted = resolveVictimResist({
  session,
  victim: amb,
  bond: coldBond,
  aggressorBerserk: false,
  remainingSeconds: 10,
  success: true,
});
assert(resisted.continuePending, 'continue after spill mark');
assert(
  resisted.session.pendingIntent?.family === 'finish' &&
    resisted.session.pendingIntent.spilled,
  'pending spilled'
);
const landed = resolveCombatLewdAccommodate({
  session: resisted.session,
  aggressor: sain,
  victim: { unit: resisted.victim.unit, itemsById: amb.itemsById },
  remainingSeconds: resisted.remainingSeconds,
  bond: coldBond,
});
assert(
  landed.session.aggressorArousal.climaxCount >= 1,
  'accommodate after resist climaxed'
);
assert(landed.session.pendingIntent == null, 'pending cleared');

console.log('ok — combat-lewd finish');

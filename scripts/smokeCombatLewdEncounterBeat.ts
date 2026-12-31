/**
 * Smoke: combat-lewd Touch/Penetrate write encounter arousal meters.
 * Run: npx tsx scripts/smokeCombatLewdEncounterBeat.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import type { CombatLewdPendingIntent } from '../src/data/combat/combatLewdActions.ts';
import {
  createCombatLewdSession,
  telegraphCombatLewdIntent,
} from '../src/utils/combat/combatLewdSession.ts';
import { resolveCombatLewdAccommodate } from '../src/utils/combat/combatLewdResolve.ts';
import {
  applyCombatLewdEncounterBeat,
  stimProfileForCombatLewdIntent,
} from '../src/utils/combat/combatLewdEncounterBeat.ts';
import {
  beginForcePostureAttempt,
  resolveForcePostureAccommodate,
} from '../src/utils/combat/forcePosture.ts';
import { buildSubdueHold } from '../src/utils/combat/subdueHold.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';
import { createEncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';
import type { BondSnapshot } from '../src/utils/lewd/intimacyBond.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}

const trusted: BondSnapshot = {
  trust: 70,
  affection: 65,
  desire: 40,
  familiarity: 50,
  respect: 55,
  warmth: 50,
  desireHeat: 20,
  hurt: 0,
  irritation: 0,
  suspicion: 0,
  guilt: 0,
};

const amb = fighter('unit_amberyl');
const sain = fighter('unit_sain');

console.log('— stim profiles —');
const rub: CombatLewdPendingIntent = {
  family: 'touch',
  tool: 'hands',
  actionId: 'rubMons',
  label: 'Rub mons',
  intensity: 6,
  durationSeconds: 4,
  costSeconds: 4,
};
assert(stimProfileForCombatLewdIntent(rub).erogenous > 0.5, 'mons ergo');
const anal: CombatLewdPendingIntent = {
  family: 'penetrate',
  mode: 'anal',
  label: 'Anal',
  intensity: 7,
  durationSeconds: 6,
  costSeconds: 6,
};
assert(stimProfileForCombatLewdIntent(anal).painPhysPerSec > 1, 'anal pain');

console.log('— forced beat raises A + discomfort —');
const coldBeat = applyCombatLewdEncounterBeat({
  intent: rub,
  segmentSeconds: 4,
  victimUnit: amb.unit,
  aggressorUnit: sain.unit,
  victimArousal: createEncounterArousalState(),
  aggressorArousal: createEncounterArousalState(),
  bond: trusted,
  trustedAccommodate: false,
});
assert(coldBeat.victimArousal.arousal > 5, `A ${coldBeat.victimArousal.arousal}`);
assert(coldBeat.aggressorArousal.arousal > 2, 'aggr A');
assert(
  coldBeat.victimArousal.discomfortPsych > 0 ||
    coldBeat.victimArousal.discomfort > 0,
  'violation psych'
);

console.log('— trusted beat warmer psych, less violation —');
const warmBeat = applyCombatLewdEncounterBeat({
  intent: rub,
  segmentSeconds: 4,
  victimUnit: amb.unit,
  aggressorUnit: sain.unit,
  victimArousal: createEncounterArousalState(),
  aggressorArousal: createEncounterArousalState(),
  bond: trusted,
  trustedAccommodate: true,
});
assert(warmBeat.victimArousal.arousal > coldBeat.victimArousal.arousal * 0.8, 'trusted A');
assert(
  warmBeat.victimArousal.discomfortPsych <=
    coldBeat.victimArousal.discomfortPsych + 0.01,
  'trusted less psych D'
);

console.log('— resolve path: long penetrate split meters accumulate —');
function exposeForPenetrate(f: ReturnType<typeof fighter>) {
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
const ambOpen = exposeForPenetrate(amb);
const hold = buildSubdueHold(sain, ambOpen, 'chest');
const attempt = beginForcePostureAttempt({
  aggressor: sain,
  victim: ambOpen,
  aggressorSide: 'right',
  victimSide: 'left',
  intent: 'standingPinFront',
  hold,
});
const resolve = resolveForcePostureAccommodate(attempt);
let session = createCombatLewdSession({
  attempt,
  resolve,
  victim: ambOpen,
  aggressorGenitalExposed: true,
});
const longPen: CombatLewdPendingIntent = {
  family: 'penetrate',
  mode: 'vaginal',
  label: 'Vaginal',
  intensity: 5,
  durationSeconds: 10,
  costSeconds: 10,
};
session = telegraphCombatLewdIntent(session, longPen);
// rng→0: penetrator tolerates dry so mid-act split is not aborted by friction revert.
const tolerateDry = () => 0;
const first = resolveCombatLewdAccommodate({
  session,
  aggressor: sain,
  victim: ambOpen,
  remainingSeconds: 10,
  bond: trusted,
  trustedAccommodateArousal: true,
  rng: tolerateDry,
});
assert(first.retelegraphed, 'split');
assert(first.session.victimArousal.arousal > 0, 'first A');
const a1 = first.session.victimArousal.arousal;
const e1 = first.session.victimArousal.edge;

const second = resolveCombatLewdAccommodate({
  session: first.session,
  aggressor: sain,
  victim: ambOpen,
  remainingSeconds: first.remainingSeconds,
  bond: trusted,
  trustedAccommodateArousal: true,
  rng: tolerateDry,
});
assert(!second.retelegraphed, 'finished');
assert(
  second.session.victimArousal.arousal >= a1,
  `A ${a1} → ${second.session.victimArousal.arousal}`
);
assert(
  second.session.victimArousal.edge >= e1 - 0.01 ||
    second.session.victimArousal.climaxCount > 0,
  'edge progressed or climax'
);
assert(second.session.aggressorArousal.arousal > 0, 'aggr A final');

// One-shot full 10s should be in the same ballpark as split sum (not exact).
const oneShotSession = telegraphCombatLewdIntent(
  createCombatLewdSession({
    attempt,
    resolve,
    victim: ambOpen,
    aggressorGenitalExposed: true,
  }),
  longPen
);
// Force no-split by clearing mark after telegraph
const noSplit = {
  ...oneShotSession,
  retelegraphAtSeconds: undefined,
  actOriginalDurationSeconds: undefined,
};
const full = resolveCombatLewdAccommodate({
  session: noSplit,
  aggressor: sain,
  victim: ambOpen,
  remainingSeconds: 12,
  bond: trusted,
  trustedAccommodateArousal: true,
  rng: tolerateDry,
});
const splitTotal = second.session.victimArousal.arousal;
const fullA = full.session.victimArousal.arousal;
// Split path Accommodate twice (mid-act + finish) → one extra trusted bump vs one-shot.
const splitComparable =
  splitTotal - COMBAT_TUNING.combatLewd.accommodateTrustedArousal;
assert(
  Math.abs(splitComparable - fullA) / Math.max(8, fullA) < 0.35,
  `split≈full A ${splitTotal.toFixed(1)} (adj ${splitComparable.toFixed(1)}) vs ${fullA.toFixed(1)}`
);

console.log(
  `split A=${splitTotal.toFixed(1)} E=${second.session.victimArousal.edge.toFixed(1)} · full A=${fullA.toFixed(1)}`
);
console.log('smokeCombatLewdEncounterBeat OK');

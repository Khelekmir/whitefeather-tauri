/**
 * Smoke: aggressor climax sets aggressorClimaxed on resolve (Lab clears berserk).
 * Run: npx tsx scripts/smokeCombatLewdOrgasmBreaksBerserk.ts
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
import { buildFinishIntent } from '../src/utils/combat/combatLewdFinish.ts';
import { resolveCombatLewdAccommodate } from '../src/utils/combat/combatLewdResolve.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';
import { freeMaleAggressorPenis } from '../src/utils/combat/combatLewdClothingLayers.ts';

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

const amb = bareVictim('unit_amberyl');
let sain = fighter('unit_sain');
const freed = freeMaleAggressorPenis(sain);
sain = freed.aggressor;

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
  aggressorGenitalExposed: true,
  aggressorArousal: {
    ...session.aggressorArousal,
    edge: COMBAT_TUNING.combatLewd.finishEdgeFloor + 10,
    arousal: COMBAT_TUNING.combatLewd.finishArousalFloor + 20,
    erection01: Math.max(
      COMBAT_TUNING.combatLewd.finishErectionFloor,
      0.9
    ),
    refractorySecondsRemaining: 0,
  },
};

const intent = buildFinishIntent('vaginal');
session = telegraphCombatLewdIntent(session, intent);

const result = resolveCombatLewdAccommodate({
  session,
  aggressor: sain,
  victim: amb,
  remainingSeconds: 30,
});

assert(result.aggressorClimaxed === true, 'finish climax sets aggressorClimaxed');
assert(
  result.log.some((l) => /orgasm breaks berserk/i.test(l)),
  'berserk-break log present'
);

console.log('smokeCombatLewdOrgasmBreaksBerserk OK');

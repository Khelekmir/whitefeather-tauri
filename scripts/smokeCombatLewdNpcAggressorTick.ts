/**
 * Smoke: NPC aggressor idle-think seconds + picker still fires under idle gate.
 * Run: npx tsx scripts/smokeCombatLewdNpcAggressorTick.ts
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
import {
  npcAggressorIdleThinkSeconds,
  pickNpcAggressorCombatLewdAct,
} from '../src/utils/combat/combatLewdAggressorAi.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';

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

const amb = fighter('unit_amberyl');
const sain = fighter('unit_sain');

console.log('— idle think window —');
const base = npcAggressorIdleThinkSeconds({});
const berserk = npcAggressorIdleThinkSeconds({ aggressorBerserk: true });
assert(
  base >= COMBAT_TUNING.combatLewd.npcAggressorIdleThinkMinSeconds,
  `base ${base}`
);
assert(berserk < base, `berserk ${berserk} < ${base}`);
assert(
  berserk >= COMBAT_TUNING.combatLewd.npcAggressorIdleThinkMinSeconds,
  'berserk floor'
);

console.log('— session idle gate: pick yields telegraphable intent —');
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
const session = createCombatLewdSession({
  attempt,
  resolve,
  victim: amb,
});
assert(session.beatPhase === 'idle', 'idle');
assert(session.aggressorSide === 'right', 'NPC aggressor side');

const intent = pickNpcAggressorCombatLewdAct({
  session,
  aggressor: sain,
  victim: amb,
  preferMode: 'vaginal',
});
assert(intent.label.length > 0, 'label');
assert(
  intent.family === 'strip' ||
    intent.family === 'prep' ||
    intent.family === 'touch' ||
    intent.family === 'approach' ||
    intent.family === 'penetrate' ||
    intent.family === 'hit' ||
    intent.family === 'shift' ||
    intent.family === 'freePenis',
  `family ${intent.family}`
);

const tele = telegraphCombatLewdIntent(session, intent);
assert(tele.beatPhase === 'telegraph', 'telegraph');
assert(tele.pendingIntent?.label === intent.label, 'pending');

console.log('smokeCombatLewdNpcAggressorTick OK');

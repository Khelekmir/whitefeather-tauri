/**
 * Smoke: aggressor anger vents on Hit land and wanes on sexual success.
 * Run: npx tsx scripts/smokeCombatLewdAggressorAnger.ts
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
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';
import {
  readEmotion,
  setEmotion,
} from '../src/utils/social/emotionState.ts';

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

function seedSession(aggressorId: string, victimId: string) {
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
  const session = createCombatLewdSession({
    attempt,
    resolve,
    victim,
  });
  return { aggressor, victim, session };
}

const t = COMBAT_TUNING.combatLewd;

console.log('— vent on Hit land —');
{
  let { aggressor, victim, session } = seedSession('unit_sain', 'unit_amberyl');
  aggressor = {
    ...aggressor,
    unit: setEmotion(aggressor.unit, 'anger', 80),
  };
  const before = readEmotion(aggressor.unit, 'anger');
  assert(before >= 79, `seeded anger ${before}`);

  session = telegraphCombatLewdIntent(session, {
    family: 'hit',
    hitKind: 'slap',
    target: 'face',
    targetLabel: 'Face',
    label: 'Slap → Face',
    costSeconds: 1.2,
    disorienting: true,
    dealsWound: false,
  });
  const out = resolveCombatLewdAccommodate({
    session,
    aggressor,
    victim,
    remainingSeconds: 10,
  });
  const after = readEmotion(out.aggressor.unit, 'anger');
  const drop = before - after;
  console.log(`  anger ${before.toFixed(0)}→${after.toFixed(0)} (Δ ${(-drop).toFixed(1)})`);
  assert(after < before, 'hit should vent anger');
  assert(
    drop >= Math.abs(t.aggressorAngerVentOnHitLand) * 0.5,
    `vent drop too small: ${drop}`
  );
  assert(
    /anger .+vented on the blow/i.test(out.log.join(' ')),
    `log should mention vent: ${out.log.join(' | ')}`
  );
}

console.log('— wane on touch —');
{
  let { aggressor, victim, session } = seedSession('unit_sain', 'unit_amberyl');
  aggressor = {
    ...aggressor,
    unit: setEmotion(aggressor.unit, 'anger', 70),
  };
  const before = readEmotion(aggressor.unit, 'anger');

  session = telegraphCombatLewdIntent(session, {
    family: 'touch',
    tool: 'hands',
    actionId: 'caressBreast',
    label: 'Caress breast',
    intensity: 6,
    durationSeconds: 4,
    costSeconds: 4,
  });
  const out = resolveCombatLewdAccommodate({
    session,
    aggressor,
    victim,
    remainingSeconds: 10,
  });
  const after = readEmotion(out.aggressor.unit, 'anger');
  const drop = before - after;
  console.log(`  anger ${before.toFixed(0)}→${after.toFixed(0)} (Δ ${(-drop).toFixed(1)})`);
  assert(after < before, 'touch should wane anger');
  assert(
    drop >= Math.abs(t.aggressorAngerWaneOnSexualAct) * 0.5,
    `wane drop too small: ${drop}`
  );
  assert(
    /anger .+waned in the caress/i.test(out.log.join(' ')),
    `log should mention wane: ${out.log.join(' | ')}`
  );
}

console.log('— calm aggressor: Hit is no-op on anger —');
{
  let { aggressor, victim, session } = seedSession('unit_sain', 'unit_amberyl');
  const before = readEmotion(aggressor.unit, 'anger');
  assert(before <= 0.5, `expected calm, got ${before}`);

  session = telegraphCombatLewdIntent(session, {
    family: 'hit',
    hitKind: 'slap',
    target: 'face',
    targetLabel: 'Face',
    label: 'Slap → Face',
    costSeconds: 1.2,
    disorienting: true,
    dealsWound: false,
  });
  const out = resolveCombatLewdAccommodate({
    session,
    aggressor,
    victim,
    remainingSeconds: 10,
  });
  const after = readEmotion(out.aggressor.unit, 'anger');
  assert(after <= 0.5, 'calm stays calm');
  assert(
    !/anger .+vented/i.test(out.log.join(' ')),
    'no vent log when already calm'
  );
}

console.log('smokeCombatLewdAggressorAnger OK');

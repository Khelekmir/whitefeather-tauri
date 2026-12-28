/**
 * Smoke: combat-lewd strikes use Battleground unarmed damage calc.
 * Run: npx tsx scripts/smokeCombatLewdStrikeDamage.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import { COMBAT_LEWD_HIT_KINDS } from '../src/data/combat/combatLewdActions.ts';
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
  resolveLewdUnarmedStrike,
  unarmedKindForLewdHit,
  unarmedKindForVictimAttack,
} from '../src/utils/combat/combatLewdStrike.ts';
import { resolveVictimAttack } from '../src/utils/combat/combatLewdVictimResolve.ts';
import { bondFromEdge } from '../src/utils/lewd/intimacyBond.ts';
import { getWeaponTypeInfo } from '../src/data/combat/weaponTypes.ts';
import { defaultAttackMode } from '../src/utils/combat/damageTypes.ts';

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

let rngSeq = 0;
const rng = () => {
  rngSeq += 1;
  // Stable-ish sequence in (0,1)
  return ((rngSeq * 17) % 100) / 100;
};

console.log('— catalog: scratch + modes —');
assert(
  COMBAT_LEWD_HIT_KINDS.some((k) => k.id === 'scratch'),
  'scratch hit kind'
);
assert(getWeaponTypeInfo('scratch').damageType === 'slash', 'scratch slash');
assert(defaultAttackMode('scratch') === 'slash', 'scratch mode slash');
assert(defaultAttackMode('slap') === 'unarmed', 'slap unarmed');
assert(defaultAttackMode('bite') === 'slash', 'bite slash');
assert(unarmedKindForLewdHit('scratch') === 'scratch', 'map scratch');
assert(unarmedKindForVictimAttack('muleKick') === 'kick', 'mule→kick');
assert(unarmedKindForVictimAttack('rearElbow') === 'elbow', 'elbow');
assert(unarmedKindForVictimAttack('biteGenital') === 'bite', 'bite');

console.log('— direct strike: punch vs scratch damage —');
{
  const atk = fighter('unit_sain');
  const def = fighter('unit_amberyl');
  // Strip armor so wound % is visible
  atk.unit.equipment = { ...atk.unit.equipment, mainhand: undefined };
  const punch = resolveLewdUnarmedStrike({
    attacker: atk,
    defender: structuredClone(def),
    unarmedKind: 'punch',
    parts: ['face'],
    rng,
  });
  const scratch = resolveLewdUnarmedStrike({
    attacker: atk,
    defender: structuredClone(def),
    unarmedKind: 'scratch',
    parts: ['face'],
    rng,
  });
  console.log(
    `  punch face Δ${(punch.result.damagePercent * 100).toFixed(2)}% AV ${punch.result.attackValue.toFixed(2)}`
  );
  console.log(
    `  scratch face Δ${(scratch.result.damagePercent * 100).toFixed(2)}% AV ${scratch.result.attackValue.toFixed(2)}`
  );
  assert(punch.result.damagePercent > 0, 'punch deals damage');
  assert(scratch.result.damagePercent > 0, 'scratch deals damage');
  assert(
    punch.result.attackValue > scratch.result.attackValue,
    'punch AV > scratch AV'
  );
  const punchFace = punch.defender.unit.combatStats.itemizedHealth.face.health;
  const scratchFace =
    scratch.defender.unit.combatStats.itemizedHealth.face.health;
  assert(punchFace < 1, `punch lowered face (${punchFace})`);
  assert(scratchFace < 1, `scratch lowered face (${scratchFace})`);
}

console.log('— accommodate slap is fear-primary (tiny chip) —');
{
  let { aggressor, victim, session } = seedSession('unit_sain', 'unit_amberyl');
  const before =
    victim.unit.combatStats.itemizedHealth.face?.health ??
    victim.unit.combatStats.itemizedHealth.head.health;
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
    rng,
  });
  const after =
    out.victim.unit.combatStats.itemizedHealth.face?.health ??
    out.victim.unit.combatStats.itemizedHealth.head.health;
  const drop = before - after;
  console.log(`  face ${before.toFixed(3)}→${after.toFixed(3)} (Δ${(drop * 100).toFixed(1)}%)`);
  assert(drop > 0 && drop <= 0.02, `slap tiny chip got ${drop}`);
  assert(
    out.log.some((l) => /fear spikes|stings from a slap/i.test(l)),
    `log mentions sting/fear: ${out.log.join(' | ')}`
  );
  assert(
    !out.log.some((l) => /Attack value/i.test(l)),
    'slap should not use Battleground AV path'
  );
}

console.log('— victim scratch lands calculated wound on aggressor —');
{
  let { aggressor, victim, session } = seedSession('unit_sain', 'unit_amberyl');
  // Bare the struck locus so armor glance cannot zero the wound.
  aggressor.unit.equipment = {
    ...aggressor.unit.equipment,
    head: undefined,
    shirt: undefined,
    chest: undefined,
  };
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
  const beforeFace =
    aggressor.unit.combatStats.itemizedHealth.face?.health ?? 1;
  const out = resolveVictimAttack({
    session,
    victim,
    aggressor,
    attackId: 'scratch',
    target: 'face',
    bond: bondFromEdge(null),
    aggressorBerserk: false,
    remainingSeconds: 10,
    rng: () => 0.15,
    outcome: { success: true, grade: 'hit' },
  });
  const afterFace =
    out.aggressor.unit.combatStats.itemizedHealth.face?.health ?? 1;
  console.log(`  aggressor face ${beforeFace.toFixed(3)}→${afterFace.toFixed(3)}`);
  assert(afterFace < beforeFace - 0.001, 'victim scratch should wound aggressor');
  assert(
    out.log.some((l) => /Scratch|scratch|Δ|Attack value/i.test(l)),
    `log: ${out.log.join(' | ')}`
  );
}

console.log('smokeCombatLewdStrikeDamage OK');

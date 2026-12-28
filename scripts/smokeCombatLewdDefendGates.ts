/**
 * Smoke: hit-defend gates — ward blocked at high fear; cover/twist at will=0;
 * cower / plead / desperate proposition unlocks + resolve side-effects.
 * Run: npx tsx scripts/smokeCombatLewdDefendGates.ts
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
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';
import { listVictimHitDefendChoices } from '../src/utils/combat/combatLewdHitDefend.ts';
import { resolveVictimDefend } from '../src/utils/combat/combatLewdVictimResolve.ts';
import {
  readEmotion,
  setEmotion,
} from '../src/utils/social/emotionState.ts';
import type { BondSnapshot } from '../src/utils/lewd/intimacyBond.ts';
import type { CombatLewdPendingIntent } from '../src/data/combat/combatLewdActions.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}

const bond: BondSnapshot = {
  trust: 10,
  affection: 5,
  desire: 0,
  familiarity: 5,
  respect: 20,
  warmth: 0,
  desireHeat: 0,
  hurt: 20,
  irritation: 30,
  suspicion: 40,
  guilt: 0,
};

const hitFace: CombatLewdPendingIntent = {
  family: 'hit',
  hitKind: 'slap',
  target: 'face',
  targetLabel: 'Face',
  label: 'Slap → Face',
  costSeconds: 1.0,
  disorienting: false,
  dealsWound: false,
};

const t = COMBAT_TUNING.combatLewd;
const amb = fighter('unit_amberyl');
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
const resolve = resolveForcePostureAccommodate(attempt);
assert(resolve.handoffLewd, 'handoff');

let session = createCombatLewdSession({
  attempt,
  resolve,
  victim: amb,
});
session = telegraphCombatLewdIntent(session, hitFace);

console.log('— calm + will: ward/cover/twist open; no plead/cower —');
{
  const choices = listVictimHitDefendChoices({
    session,
    victim: amb.unit,
    pending: hitFace,
  });
  assert(choices.find((c) => c.id === 'wardOffBlow')?.available, 'ward ok');
  assert(choices.find((c) => c.id === 'cover')?.available, 'cover ok');
  assert(choices.find((c) => c.id === 'twistAway')?.available, 'twist ok');
  assert(!choices.some((c) => c.id === 'plead'), 'no plead yet');
  assert(!choices.some((c) => c.id === 'cower'), 'no cower');
  assert(!choices.some((c) => c.id === 'desperateProposition'), 'no desperate');
}

console.log('— moderate fear: plead unlocks —');
{
  const scared = {
    ...amb,
    unit: setEmotion(
      structuredClone(amb.unit) as DetailedUnit,
      'fear',
      t.defendFearPleadMin + 5
    ),
  };
  const fear = readEmotion(scared.unit, 'fear');
  assert(fear >= t.defendFearPleadMin, `fear ${fear}`);
  const choices = listVictimHitDefendChoices({
    session,
    victim: scared.unit,
    pending: hitFace,
  });
  assert(choices.find((c) => c.id === 'plead')?.available, 'plead open');
  assert(choices.find((c) => c.id === 'wardOffBlow')?.available, 'ward still');
  assert(!choices.some((c) => c.id === 'desperateProposition'), 'no desperate yet');
}

console.log('— high fear: ward blocked, desperate open —');
let highFearVictim = {
  ...amb,
  unit: setEmotion(
    structuredClone(amb.unit) as DetailedUnit,
    'fear',
    t.defendFearBlockWard + 5
  ),
};
{
  const choices = listVictimHitDefendChoices({
    session,
    victim: highFearVictim.unit,
    pending: hitFace,
  });
  const ward = choices.find((c) => c.id === 'wardOffBlow');
  assert(ward && !ward.available, 'ward blocked');
  assert(/afraid/i.test(ward?.reason ?? ''), 'ward reason');
  assert(
    choices.find((c) => c.id === 'desperateProposition')?.available,
    'desperate open'
  );
  assert(choices.find((c) => c.id === 'plead')?.available, 'plead still');
  assert(!choices.some((c) => c.id === 'cower'), 'cower needs will=0');
}

console.log('— will=0: cover/twist blocked; high fear → cower —');
{
  const depleted = { ...session, willToResist: 0 };
  const choices = listVictimHitDefendChoices({
    session: depleted,
    victim: highFearVictim.unit,
    pending: hitFace,
  });
  assert(!choices.find((c) => c.id === 'cover')?.available, 'cover blocked');
  assert(!choices.find((c) => c.id === 'twistAway')?.available, 'twist blocked');
  assert(choices.find((c) => c.id === 'cower')?.available, 'cower open');
  assert(choices.find((c) => c.id === 'brace')?.available, 'brace still');
}

console.log('— plead cools anger (not berserk) —');
{
  let angrySain = {
    ...sain,
    unit: setEmotion(structuredClone(sain.unit) as DetailedUnit, 'anger', 40),
  };
  const before = readEmotion(angrySain.unit, 'anger');
  assert(before >= 30, `anger ${before}`);
  const out = resolveVictimDefend({
    session,
    victim: highFearVictim,
    aggressor: angrySain,
    defendId: 'plead',
    bond,
    aggressorBerserk: false,
    remainingSeconds: 10,
  });
  assert(out.continueHit, 'hit continues');
  const after = readEmotion(out.aggressor.unit, 'anger');
  assert(after < before, `anger ${before}→${after}`);
}

console.log('— plead no anger drop when berserk —');
{
  let angrySain = {
    ...sain,
    unit: setEmotion(structuredClone(sain.unit) as DetailedUnit, 'anger', 50),
  };
  const before = readEmotion(angrySain.unit, 'anger');
  const out = resolveVictimDefend({
    session,
    victim: highFearVictim,
    aggressor: angrySain,
    defendId: 'plead',
    bond,
    aggressorBerserk: true,
    remainingSeconds: 10,
  });
  const after = readEmotion(out.aggressor.unit, 'anger');
  assert(Math.abs(after - before) < 0.5, 'berserk anger holds');
  assert(
    out.log.some((l) => /berserk chipped|stub/i.test(l)),
    'berserk chip stub logged'
  );
}

console.log('— desperate: anger + arousal; berserk keeps anger, still arousal —');
{
  let angrySain = {
    ...sain,
    unit: setEmotion(structuredClone(sain.unit) as DetailedUnit, 'anger', 50),
  };
  const a0 = session.aggressorArousal.arousal;
  const out = resolveVictimDefend({
    session,
    victim: highFearVictim,
    aggressor: angrySain,
    defendId: 'desperateProposition',
    bond,
    aggressorBerserk: true,
    remainingSeconds: 10,
  });
  assert(
    out.session.aggressorArousal.arousal >= a0 + t.desperateArousalBump - 0.01,
    'arousal up when berserk'
  );
  const before = readEmotion(angrySain.unit, 'anger');
  const after = readEmotion(out.aggressor.unit, 'anger');
  assert(Math.abs(after - before) < 0.5, 'berserk no anger loss');
  assert(
    out.log.some((l) => /berserk chipped|stub/i.test(l)),
    'desperate berserk chip stub'
  );
}

{
  let angrySain = {
    ...sain,
    unit: setEmotion(structuredClone(sain.unit) as DetailedUnit, 'anger', 50),
  };
  const before = readEmotion(angrySain.unit, 'anger');
  const a0 = session.aggressorArousal.arousal;
  const out = resolveVictimDefend({
    session,
    victim: highFearVictim,
    aggressor: angrySain,
    defendId: 'desperateProposition',
    bond,
    aggressorBerserk: false,
    remainingSeconds: 10,
  });
  assert(readEmotion(out.aggressor.unit, 'anger') < before, 'anger cools');
  assert(
    out.session.aggressorArousal.arousal >= a0 + t.desperateArousalBump - 0.01,
    'arousal up'
  );
}

console.log('— cower does nothing useful —');
{
  const out = resolveVictimDefend({
    session: { ...session, willToResist: 0 },
    victim: highFearVictim,
    aggressor: sain,
    defendId: 'cower',
    bond,
    aggressorBerserk: false,
    remainingSeconds: 10,
  });
  assert(out.continueHit, 'hit lands');
  assert(!out.hitMitigation, 'no mitigation');
  assert(out.log.some((l) => /cower/i.test(l)), 'cower log');
}

console.log('smokeCombatLewdDefendGates OK');

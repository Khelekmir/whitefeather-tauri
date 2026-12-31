/**
 * Smoke: live pinProne hipRaise writers (arousal + coax + act haul + fear×will).
 * Run: npx tsx scripts/smokeCombatLewdHipRaiseLive.ts
 */
import {
  advanceHipRaise,
  coax01FromSessionContext,
  createDefaultBodyPresentation,
  HIP_RAISE_REAR_IC_MIN,
  proneVulvaOralUnlocked,
  rearIcHipUnlocked,
  stubAdvanceHipRaiseFromArousal,
} from '../src/utils/combat/combatLewdBodyPresentation.ts';
import { listCombatApproachStyles } from '../src/data/combat/combatLewdApproaches.ts';
import type { CombatLewdPendingIntent } from '../src/data/combat/combatLewdActions.ts';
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
import type { BondSnapshot } from '../src/utils/lewd/intimacyBond.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

// Pure writer
const flat = createDefaultBodyPresentation();
const cold = advanceHipRaise({
  intent: 'pinProne',
  presentation: flat,
  victimArousal01: 0,
  willToResist01: 0.9,
  coax01: 0,
  actHaul01: 0,
  seconds: 5,
});
assert(cold.delta <= 1e-6, `cold no lift got ${cold.delta}`);

const settling = advanceHipRaise({
  intent: 'pinProne',
  presentation: { ...flat, hipRaise01: 0.3 },
  victimArousal01: 10,
  willToResist01: 0.85,
  coax01: 0,
  actHaul01: 0,
  seconds: 5,
});
assert(settling.delta < 0, `cold settles hips got ${settling.delta}`);

const aroused = advanceHipRaise({
  intent: 'pinProne',
  presentation: flat,
  victimArousal01: 85,
  willToResist01: 0.2,
  coax01: 0.6,
  actHaul01: 0.9,
  seconds: 8,
});
assert(aroused.delta > 0.05, `arousal+coax+haul lifts got ${aroused.delta}`);

// Fear alone (will still high) — product near zero, no meaningful lift
const fearOnly = advanceHipRaise({
  intent: 'pinProne',
  presentation: flat,
  victimArousal01: 5,
  willToResist01: 0.9,
  fear01: 0.95,
  coax01: 0,
  actHaul01: 0,
  seconds: 8,
});
assert(
  fearOnly.delta < 0.02,
  `fear alone (will high) stays flat got ${fearOnly.delta}`
);

// Will worn alone (fear low) — product near zero
const willOnly = advanceHipRaise({
  intent: 'pinProne',
  presentation: flat,
  victimArousal01: 5,
  willToResist01: 0.08,
  fear01: 0.05,
  coax01: 0,
  actHaul01: 0,
  seconds: 8,
});
assert(
  willOnly.delta < 0.02,
  `will alone (fear low) stays flat got ${willOnly.delta}`
);

// Full fear × depleted will presents hips without arousal
const fearWill = advanceHipRaise({
  intent: 'pinProne',
  presentation: flat,
  victimArousal01: 8,
  willToResist01: 0.1,
  fear01: 0.9,
  coax01: 0.1,
  actHaul01: 0,
  seconds: 8,
});
assert(
  fearWill.delta > 0.05,
  `fear×will lifts hips got ${fearWill.delta}`
);

const supineNoop = advanceHipRaise({
  intent: 'pinSupine',
  presentation: flat,
  victimArousal01: 90,
  coax01: 1,
  actHaul01: 1,
  fear01: 1,
  willToResist01: 0,
  seconds: 10,
});
assert(supineNoop.delta === 0, 'supine ignores hipRaise writer');

// Gate cross
let p = flat;
let crossed = false;
for (let i = 0; i < 40 && !crossed; i++) {
  const step = advanceHipRaise({
    intent: 'pinProne',
    presentation: p,
    victimArousal01: 90,
    willToResist01: 0.15,
    coax01: 0.7,
    actHaul01: 0.9,
    seconds: 3,
  });
  p = step.presentation;
  if (step.crossedVulvaOralGate) crossed = true;
}
assert(crossed, 'eventually crosses vulva-oral gate');
assert(proneVulvaOralUnlocked(p), 'unlocked after cross');
assert(rearIcHipUnlocked(p), 'rear IC unlocked after cross');
assert(
  listCombatApproachStyles({
    stanceId: 'proneKneelRearOral',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: p,
  }).some((s) => s.id === 'prone_oral_vulva_hip_raise'),
  'vulva oral style listed when raised'
);

assert(
  !listCombatApproachStyles({
    stanceId: 'pronePress',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: flat,
  }).some((s) => s.id === 'prone_press_ic'),
  'rear IC blocked when hips flat'
);
assert(
  !listCombatApproachStyles({
    stanceId: 'proneBodyPress',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: flat,
  }).some((s) => s.id === 'prone_body_grind'),
  'body grind IC blocked when hips flat'
);
const midHips = { ...flat, hipRaise01: HIP_RAISE_REAR_IC_MIN };
assert(
  listCombatApproachStyles({
    stanceId: 'pronePress',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: midHips,
  }).some((s) => s.id === 'prone_press_ic'),
  'rear IC listed when hips angled'
);
assert(
  !listCombatApproachStyles({
    stanceId: 'proneKneelRearOral',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: midHips,
  }).some((s) => s.id === 'prone_oral_vulva_hip_raise'),
  'vulva oral still locked at rear-IC-only raise'
);

// Stub compat
const stubbed = stubAdvanceHipRaiseFromArousal({
  intent: 'pinProne',
  presentation: flat,
  victimArousal01: 80,
  coax01: 0.5,
  seconds: 8,
});
assert(stubbed.hipRaise01 > 0, 'stub alias still advances');

const coax = coax01FromSessionContext({
  trustedAccommodate: true,
  willToResist01: 0.2,
  bond: {
    trust: 70,
    affection: 65,
    desire: 80,
    familiarity: 50,
    respect: 55,
    warmth: 50,
    desireHeat: 60,
    hurt: 0,
    irritation: 0,
    suspicion: 0,
    guilt: 0,
  },
});
assert(coax > 0.5, `trusted+desire coax got ${coax}`);

// Resolve integration
function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}
function expose(f: ReturnType<typeof fighter>) {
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

const amb = expose(fighter('unit_amberyl'));
const sain = fighter('unit_sain');
const bond: BondSnapshot = {
  trust: 70,
  affection: 65,
  desire: 70,
  familiarity: 50,
  respect: 55,
  warmth: 50,
  desireHeat: 40,
  hurt: 0,
  irritation: 0,
  suspicion: 0,
  guilt: 0,
};
const hold = buildSubdueHold(amb, sain, 'chest');
const attempt = beginForcePostureAttempt({
  aggressor: sain,
  victim: amb,
  aggressorSide: 'left',
  victimSide: 'right',
  intent: 'pinProne',
  hold,
});
const posture = resolveForcePostureAccommodate(attempt);
let session = createCombatLewdSession({
  attempt,
  resolve: posture,
  aggressorStance: 'proneKneelRearOral',
  aggressorSex: 'M',
  victimSex: 'F',
});
session = {
  ...session,
  victimArousal: { ...session.victimArousal, arousal: 88 },
  willToResist: 0.2,
};

const approachIntent: Extract<CombatLewdPendingIntent, { family: 'approach' }> =
  {
    family: 'approach',
    styleId: 'prone_oral_rim_prep',
    label: 'Rim + spit prep',
    intensity: 6,
    durationSeconds: 4,
    costSeconds: 4,
  };
session = telegraphCombatLewdIntent(session, approachIntent);
const before = session.bodyPresentation.hipRaise01;
const resolved = resolveCombatLewdAccommodate({
  session,
  aggressor: sain,
  victim: amb,
  remainingSeconds: 30,
  trustedAccommodateArousal: true,
  bond,
});
assert(
  resolved.session.bodyPresentation.hipRaise01 > before,
  `resolve lifts hips ${before} → ${resolved.session.bodyPresentation.hipRaise01}`
);
assert(
  resolved.log.some((l) => l.startsWith('[hips]')),
  'resolve logs [hips]'
);

// Non-prone: no change
const holdSup = buildSubdueHold(amb, sain, 'chest');
const attemptSup = beginForcePostureAttempt({
  aggressor: sain,
  victim: amb,
  aggressorSide: 'left',
  victimSide: 'right',
  intent: 'pinSupine',
  hold: holdSup,
});
let supine = createCombatLewdSession({
  attempt: attemptSup,
  resolve: resolveForcePostureAccommodate(attemptSup),
  aggressorStance: 'supineCunniLower',
  aggressorSex: 'M',
  victimSex: 'F',
});
supine = {
  ...supine,
  victimArousal: { ...supine.victimArousal, arousal: 90 },
};
supine = telegraphCombatLewdIntent(supine, {
  family: 'approach',
  styleId: 'cunni_intermittent_clit',
  label: 'Intermittent clit',
  intensity: 6,
  durationSeconds: 3,
  costSeconds: 3,
});
const supineBefore = supine.bodyPresentation.hipRaise01;
const supineResolved = resolveCombatLewdAccommodate({
  session: supine,
  aggressor: sain,
  victim: amb,
  remainingSeconds: 30,
  trustedAccommodateArousal: true,
  bond,
});
assert(
  Math.abs(
    supineResolved.session.bodyPresentation.hipRaise01 - supineBefore
  ) < 1e-6,
  'supine resolve leaves hipRaise alone'
);

console.log('smokeCombatLewdHipRaiseLive: ok', {
  arousedDelta: aroused.delta.toFixed(3),
  fearWillDelta: fearWill.delta.toFixed(3),
  afterLoops: (p.hipRaise01 * 100).toFixed(0) + '%',
  resolveHips: (
    resolved.session.bodyPresentation.hipRaise01 * 100
  ).toFixed(0) + '%',
});

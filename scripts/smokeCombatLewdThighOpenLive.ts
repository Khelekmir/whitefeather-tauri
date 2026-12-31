/**
 * Smoke: live pinSupine thighOpen writers + gate pack + clamp strip.
 * Run: npx tsx scripts/smokeCombatLewdThighOpenLive.ts
 */
import {
  advanceThighOpen,
  createDefaultBodyPresentation,
  cunniThighsUnlocked,
  legsClampedForStrip,
  missionaryThighsUnlocked,
  THIGH_OPEN_CLAMP_STRIP_MAX,
  THIGH_OPEN_CUNNI_MIN,
  THIGH_OPEN_MISSIONARY_MIN,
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
import { listAllowedStripExtents } from '../src/utils/combat/combatLewdClothingLayers.ts';
import type { BondSnapshot } from '../src/utils/lewd/intimacyBond.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const flat = createDefaultBodyPresentation();
assert(flat.thighOpen01 === 0, 'default thighs shut');
assert(legsClampedForStrip(flat), 'default clamps strip');

const combative = advanceThighOpen({
  intent: 'pinSupine',
  presentation: flat,
  victimArousal01: 10,
  willToResist01: 0.9,
  fear01: 0.05,
  coax01: 0,
  actHaul01: 0,
  seconds: 5,
});
assert(combative.delta <= 1e-6, `combative no open got ${combative.delta}`);

const settling = advanceThighOpen({
  intent: 'pinSupine',
  presentation: { ...flat, thighOpen01: 0.3 },
  victimArousal01: 10,
  willToResist01: 0.85,
  fear01: 0.1,
  coax01: 0,
  actHaul01: 0,
  seconds: 5,
});
assert(settling.delta < 0, `combative clamps thighs got ${settling.delta}`);

const fearful = advanceThighOpen({
  intent: 'pinSupine',
  presentation: flat,
  victimArousal01: 15,
  willToResist01: 0.75,
  fear01: 0.85,
  coax01: 0.2,
  actHaul01: 0.3,
  seconds: 8,
});
assert(fearful.delta > 0.04, `fear opens got ${fearful.delta}`);

const weary = advanceThighOpen({
  intent: 'pinSupine',
  presentation: flat,
  victimArousal01: 15,
  willToResist01: 0.12,
  fear01: 0.1,
  coax01: 0.25,
  actHaul01: 0.35,
  seconds: 8,
});
assert(weary.delta > 0.04, `will-yield opens got ${weary.delta}`);

const aroused = advanceThighOpen({
  intent: 'pinSupine',
  presentation: flat,
  victimArousal01: 88,
  willToResist01: 0.25,
  fear01: 0.2,
  coax01: 0.65,
  actHaul01: 0.9,
  seconds: 8,
});
assert(aroused.delta > 0.05, `arousal+coax+haul opens got ${aroused.delta}`);

const proneNoop = advanceThighOpen({
  intent: 'pinProne',
  presentation: flat,
  victimArousal01: 90,
  willToResist01: 0.1,
  fear01: 0.9,
  coax01: 1,
  actHaul01: 1,
  seconds: 10,
});
assert(proneNoop.delta === 0, 'prone ignores thighOpen writer');

let p = flat;
let crossedMiss = false;
let crossedCunni = false;
for (let i = 0; i < 40 && !(crossedMiss && crossedCunni); i++) {
  const step = advanceThighOpen({
    intent: 'pinSupine',
    presentation: p,
    victimArousal01: 90,
    willToResist01: 0.15,
    fear01: 0.55,
    coax01: 0.7,
    actHaul01: 0.9,
    seconds: 3,
  });
  p = step.presentation;
  if (step.crossedCunniGate) crossedCunni = true;
  if (step.crossedMissionaryGate) crossedMiss = true;
}
assert(crossedCunni, 'crosses cunni gate');
assert(crossedMiss, 'crosses missionary gate');
assert(cunniThighsUnlocked(p), 'cunni unlocked');
assert(missionaryThighsUnlocked(p), 'missionary unlocked');
assert(!legsClampedForStrip(p), 'open thighs allow full strip');

assert(
  !listCombatApproachStyles({
    stanceId: 'supineMissionary',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: flat,
  }).some((s) => s.id === 'miss_steady_thrust'),
  'missionary blocked when thighs shut'
);
assert(
  listCombatApproachStyles({
    stanceId: 'supineMissionary',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: p,
  }).some((s) => s.id === 'miss_steady_thrust'),
  'missionary listed when open'
);
assert(
  !listCombatApproachStyles({
    stanceId: 'supineCunniLower',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: flat,
  }).some((s) => s.id === 'cunni_intermittent_clit'),
  'cunni blocked when thighs shut'
);
assert(
  listCombatApproachStyles({
    stanceId: 'supineCunniLower',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: p,
  }).some((s) => s.id === 'cunni_intermittent_clit'),
  'cunni listed when open'
);
assert(
  listCombatApproachStyles({
    stanceId: 'supineBodyPress',
    aggressorSex: 'F',
    victimSex: 'F',
    bodyPresentation: flat,
  }).some((s) => s.id === 'press_digital_clit'),
  'digital exempt from thigh gate'
);

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}
const amb = fighter('unit_amberyl');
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
  intent: 'pinSupine',
  hold,
});
const posture = resolveForcePostureAccommodate(attempt);
let session = createCombatLewdSession({
  attempt,
  resolve: posture,
  aggressorStance: 'supineCunniLower',
  aggressorSex: 'M',
  victimSex: 'F',
});
assert(session.bodyPresentation.thighOpen01 === 0, 'session starts shut');

session = {
  ...session,
  victimArousal: { ...session.victimArousal, arousal: 88 },
  willToResist: 0.2,
  bodyPresentation: {
    ...session.bodyPresentation,
    thighOpen01: THIGH_OPEN_CUNNI_MIN - 0.05,
  },
};
// Prep haul — writer still runs on pinSupine (will yield + arousal open).
const prepIntent: Extract<CombatLewdPendingIntent, { family: 'prep' }> = {
  family: 'prep',
  prepKind: 'lick',
  orifice: 'vagina',
  label: 'Lick vagina',
  costSeconds: COMBAT_TUNING.combatLewd.prepLickCostSeconds,
};
session = telegraphCombatLewdIntent(session, prepIntent);
const before = session.bodyPresentation.thighOpen01;
const resolved = resolveCombatLewdAccommodate({
  session,
  aggressor: sain,
  victim: amb,
  remainingSeconds: 30,
  trustedAccommodateArousal: true,
  bond,
});
assert(
  resolved.session.bodyPresentation.thighOpen01 > before,
  `resolve opens thighs ${before} → ${resolved.session.bodyPresentation.thighOpen01}`
);
assert(
  resolved.log.some((l) => l.startsWith('[thighs]')),
  'resolve logs [thighs]'
);

const pantsId = amb.unit.equipment?.leg;
assert(pantsId, 'victim has pants');
const pants = amb.itemsById[pantsId!]!;
const clampedExt = listAllowedStripExtents(amb, pants, 'leg', {
  bodyPresentation: flat,
});
assert(!clampedExt.includes('full'), 'full pants strip blocked when clamped');
assert(
  clampedExt.includes('pullDown'),
  'pullDown pants still allowed when clamped'
);

// With pants still seated, outer-layer gates may empty panty soft opts —
// clamp rule still drops `full` whenever underwear extents are offered.
const pantyId = amb.unit.equipment?.underwear;
assert(pantyId, 'victim has panties');
const panty = amb.itemsById[pantyId!]!;
// Simulate pants already pulled so panty soft extents exist.
const pantsItem = amb.itemsById[pantsId!]!;
pantsItem.garmentState = {
  ...(pantsItem.garmentState ?? {}),
  macros: {
    ...(pantsItem.garmentState?.macros ?? {}),
    pulledDown: true,
  },
};
amb.itemsById[pantsId!] = pantsItem;
const pantyExt = listAllowedStripExtents(amb, panty, 'underwear', {
  bodyPresentation: flat,
});
assert(!pantyExt.includes('full'), 'full panty strip blocked when clamped');
assert(
  pantyExt.includes('aside') || pantyExt.includes('pullDown'),
  `aside/pullDown panty allowed when clamped got ${pantyExt.join(',')}`
);

const openExt = listAllowedStripExtents(amb, pants, 'leg', {
  bodyPresentation: p,
});
assert(openExt.includes('full'), 'full pants strip when thighs open');

console.log('smokeCombatLewdThighOpenLive: ok', {
  fearfulDelta: fearful.delta.toFixed(3),
  wearyDelta: weary.delta.toFixed(3),
  arousedDelta: aroused.delta.toFixed(3),
  afterLoops: (p.thighOpen01 * 100).toFixed(0) + '%',
  resolveThighs:
    (resolved.session.bodyPresentation.thighOpen01 * 100).toFixed(0) + '%',
  clampMax: THIGH_OPEN_CLAMP_STRIP_MAX,
  missMin: THIGH_OPEN_MISSIONARY_MIN,
});

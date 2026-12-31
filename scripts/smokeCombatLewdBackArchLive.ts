/**
 * Smoke: live handsKneesRear backArch (hollow → chest-down) + closed-only IC
 * + deep/vulva behind open + HK thigh couple. Clamp squeeze still boosts IC.
 * Run: npx tsx scripts/smokeCombatLewdBackArchLive.ts
 */
import {
  advanceBackArch,
  createDefaultBodyPresentation,
  hkDeepPenetrateUnlocked,
  hkRearIcUnlocked,
  hkVulvaOralUnlocked,
  intercruralThighSqueeze01,
  intercruralTouchBlockedByPresentation,
  penetrateModeBlockedByPresentation,
  withHkOpen01,
  BACK_ARCH_DEEP_PENETRATE_MIN,
  BACK_ARCH_IC_MAX,
  BACK_ARCH_VULVA_ORAL_MIN,
  THIGH_OPEN_HK_IC_MAX,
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
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';
import { applyCombatLewdEncounterBeat } from '../src/utils/combat/combatLewdEncounterBeat.ts';
import {
  createEncounterArousalState,
} from '../src/utils/lewd/encounterArousal.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const flat = createDefaultBodyPresentation();
assert(flat.backArch01 === 0, 'default hollow');
assert(hkRearIcUnlocked(flat), 'hollow + clamped unlocks HK IC');
assert(intercruralThighSqueeze01(flat) === 1, 'shut thighs = full squeeze');
assert(
  intercruralThighSqueeze01({ ...flat, thighOpen01: 1 }) === 0,
  'open thighs = no squeeze'
);

const cold = advanceBackArch({
  intent: 'handsKneesRear',
  presentation: flat,
  victimArousal01: 0,
  willToResist01: 0.9,
  fear01: 0,
  coax01: 0,
  actHaul01: 0,
  seconds: 5,
});
assert(cold.delta <= 1e-6, `cold no arch got ${cold.delta}`);

const fearWill = advanceBackArch({
  intent: 'handsKneesRear',
  presentation: flat,
  victimArousal01: 8,
  willToResist01: 0.1,
  fear01: 0.9,
  coax01: 0.1,
  actHaul01: 0,
  seconds: 8,
});
assert(fearWill.delta > 0.05, `fear×will arches got ${fearWill.delta}`);
assert(
  fearWill.presentation.thighOpen01 + 1e-6 >= fearWill.presentation.backArch01,
  'HK couple: thighs ≥ arch after advance'
);

const fearOnly = advanceBackArch({
  intent: 'handsKneesRear',
  presentation: flat,
  victimArousal01: 5,
  willToResist01: 0.9,
  fear01: 0.95,
  coax01: 0,
  actHaul01: 0,
  seconds: 8,
});
assert(fearOnly.delta < 0.02, `fear alone stays hollow got ${fearOnly.delta}`);

const proneNoop = advanceBackArch({
  intent: 'pinProne',
  presentation: flat,
  victimArousal01: 90,
  willToResist01: 0.1,
  fear01: 0.9,
  coax01: 1,
  actHaul01: 1,
  seconds: 10,
});
assert(proneNoop.delta === 0, 'pinProne ignores backArch');

let p = flat;
let crossedDeep = false;
let crossedOutIc = false;
for (let i = 0; i < 40 && !(crossedDeep && crossedOutIc); i++) {
  const step = advanceBackArch({
    intent: 'handsKneesRear',
    presentation: p,
    victimArousal01: 90,
    willToResist01: 0.15,
    fear01: 0.55,
    coax01: 0.7,
    actHaul01: 0.9,
    seconds: 3,
  });
  p = step.presentation;
  if (step.crossedOutOfIcBand) crossedOutIc = true;
  if (step.crossedDeepPenetrateGate) crossedDeep = true;
}
assert(crossedOutIc, 'crosses out of closed IC band');
assert(crossedDeep, 'crosses deep-penetrate / open gate');
assert(!hkRearIcUnlocked(p), 'HK IC locked when open');
assert(hkDeepPenetrateUnlocked(p), 'HK deep unlocked when open');
assert(hkVulvaOralUnlocked(p), 'HK vulva oral unlocked when open');
assert(
  p.thighOpen01 + 1e-6 >= p.backArch01,
  'HK couple holds after loops'
);

const hollowList = listCombatApproachStyles({
  stanceId: 'hkMounting',
  aggressorSex: 'M',
  victimSex: 'F',
  bodyPresentation: flat,
});
assert(
  hollowList.some((s) => s.id === 'hk_rear_ic'),
  'HK IC listed when hollow'
);
assert(
  hollowList.some((s) => s.id === 'hk_rear_shallow'),
  'HK shallow listed when hollow'
);
assert(
  !hollowList.some((s) => s.id === 'hk_rear_hard_thrust'),
  'HK hard thrust blocked when hollow'
);
assert(
  !hollowList.some((s) => s.id === 'hk_rear_slow_deep'),
  'HK deep blocked when hollow'
);
assert(
  !listCombatApproachStyles({
    stanceId: 'hkKneelBehindOral',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: flat,
  }).some((s) => s.id === 'hk_oral_vulva_behind'),
  'vulva-behind blocked when hollow'
);
assert(
  listCombatApproachStyles({
    stanceId: 'hkKneelBehindOral',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: flat,
  }).some((s) => s.id === 'hk_oral_rim_prep'),
  'rim prep still listed when hollow'
);

const midOpen = { ...flat, backArch01: BACK_ARCH_IC_MAX + 0.05, thighOpen01: 0.4 };
assert(!hkRearIcUnlocked(midOpen), 'past IC max locks IC');
assert(
  !listCombatApproachStyles({
    stanceId: 'hkMounting',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: midOpen,
  }).some((s) => s.id === 'hk_rear_ic'),
  'HK IC hidden once arch past closed band'
);
assert(
  !listCombatApproachStyles({
    stanceId: 'hkKneelBehindOral',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: midOpen,
  }).some((s) => s.id === 'hk_oral_vulva_behind'),
  'vulva oral still locked mid-open'
);

const thighsOnlyOpen = { ...flat, backArch01: 0, thighOpen01: THIGH_OPEN_HK_IC_MAX + 0.1 };
assert(
  !hkRearIcUnlocked(thighsOnlyOpen),
  'open thighs alone lock HK IC even if hollow'
);

const open = withHkOpen01(flat, BACK_ARCH_DEEP_PENETRATE_MIN);
assert(
  listCombatApproachStyles({
    stanceId: 'hkMounting',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: open,
  }).some((s) => s.id === 'hk_rear_hard_thrust'),
  'HK hard thrust listed when open'
);
assert(
  !listCombatApproachStyles({
    stanceId: 'hkMounting',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: open,
  }).some((s) => s.id === 'hk_rear_ic'),
  'HK IC hidden when open'
);
assert(
  listCombatApproachStyles({
    stanceId: 'hkKneelBehindOral',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: open,
  }).some((s) => s.id === 'hk_oral_vulva_behind'),
  'vulva-behind listed when chest-down open'
);

const archOnlyOpen = {
  ...flat,
  backArch01: BACK_ARCH_DEEP_PENETRATE_MIN,
  thighOpen01: 0,
};
assert(
  !hkDeepPenetrateUnlocked(archOnlyOpen),
  'deep needs thighs as well as arch'
);
assert(
  !hkVulvaOralUnlocked(archOnlyOpen),
  'vulva oral needs thighs as well as arch'
);
assert(
  !listCombatApproachStyles({
    stanceId: 'hkMounting',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: archOnlyOpen,
  }).some((s) => s.id === 'hk_rear_hard_thrust'),
  'approach deep hidden when thighs still shut'
);
assert(
  !listCombatApproachStyles({
    stanceId: 'hkKneelBehindOral',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: archOnlyOpen,
  }).some((s) => s.id === 'hk_oral_vulva_behind'),
  'vulva-behind hidden when thighs still shut'
);

// Thigh ratchet: closing arch pulls thighs shut so IC + mule-kick return
const reclosed = withHkOpen01(open, 0);
assert(reclosed.backArch01 === 0, 'slider-down hollows arch');
assert(
  reclosed.thighOpen01 <= THIGH_OPEN_HK_IC_MAX + 1e-6,
  `closing couples thighs shut got ${reclosed.thighOpen01}`
);
assert(hkRearIcUnlocked(reclosed), 'IC returns after couple-down close');
assert(
  !penetrateModeBlockedByPresentation('hkMounting', 'vaginal', open),
  'free vaginal allowed when dual-open'
);
assert(
  penetrateModeBlockedByPresentation('hkMounting', 'vaginal', flat),
  'free vaginal blocked when hollow (use Approach shallow)'
);
assert(
  penetrateModeBlockedByPresentation('hkMounting', 'anal', reclosed),
  'free anal blocked after reclose'
);
assert(
  !penetrateModeBlockedByPresentation('hkMounting', 'digitalVaginal', flat),
  'digital exempt on HK hollow'
);
assert(
  !intercruralTouchBlockedByPresentation('handsKneesRear', flat),
  'free IC allowed when closed'
);
assert(
  intercruralTouchBlockedByPresentation('handsKneesRear', open),
  'free IC blocked when open'
);
assert(
  !intercruralTouchBlockedByPresentation('handsKneesRear', reclosed),
  'free IC returns after couple-down'
);
assert(
  intercruralTouchBlockedByPresentation('pinProne', flat),
  'prone free IC needs hip raise'
);
assert(
  !intercruralTouchBlockedByPresentation('pinSupine', flat),
  'face-up free IC ungated'
);

// Decay couple-down: open then cold settle restores closed band
let decayP = open;
for (let i = 0; i < 80; i++) {
  const step = advanceBackArch({
    intent: 'handsKneesRear',
    presentation: decayP,
    victimArousal01: 0,
    willToResist01: 0.95,
    fear01: 0,
    coax01: 0,
    actHaul01: 0,
    seconds: 2,
  });
  decayP = step.presentation;
  if (hkRearIcUnlocked(decayP)) break;
}
assert(hkRearIcUnlocked(decayP), 'cold decay couple-down restores HK IC');
assert(
  decayP.thighOpen01 - 1e-6 <= THIGH_OPEN_HK_IC_MAX,
  `decay thighs shut got ${decayP.thighOpen01}`
);

// Face-up IC not gated by thighOpen
assert(
  listCombatApproachStyles({
    stanceId: 'supineMissionary',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: flat,
  }).some((s) => s.id === 'ic_thigh_missionary'),
  'face-up IC listed when thighs shut'
);

// Clamp squeeze boosts IC beat vs open thighs
function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}
const amb = fighter('unit_amberyl');
const sain = fighter('unit_sain');
const arousal0 = createEncounterArousalState();
const icIntent: Extract<CombatLewdPendingIntent, { family: 'touch' }> = {
  family: 'touch',
  actionId: 'intercrural',
  tool: 'penis',
  label: 'Intercrural',
  intensity: 5,
  durationSeconds: 3,
  costSeconds: 3,
};
const shutBeat = applyCombatLewdEncounterBeat({
  intent: icIntent,
  segmentSeconds: 3,
  victimUnit: amb.unit,
  aggressorUnit: sain.unit,
  victimArousal: arousal0,
  aggressorArousal: createEncounterArousalState(),
  bodyPresentation: flat,
});
const openBeat = applyCombatLewdEncounterBeat({
  intent: icIntent,
  segmentSeconds: 3,
  victimUnit: amb.unit,
  aggressorUnit: sain.unit,
  victimArousal: arousal0,
  aggressorArousal: createEncounterArousalState(),
  bodyPresentation: { ...flat, thighOpen01: 1 },
});
assert(
  shutBeat.victimArousal.arousal > openBeat.victimArousal.arousal,
  `clamp IC stim > open (${shutBeat.victimArousal.arousal} vs ${openBeat.victimArousal.arousal})`
);
assert(
  shutBeat.aggressorArousal.arousal > openBeat.aggressorArousal.arousal,
  'clamp IC also boosts aggressor'
);
assert(
  shutBeat.log.some((l) => l.includes('[thighs] IC clamp squeeze')),
  'logs clamp squeeze'
);

// Resolve writer on HK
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
  intent: 'handsKneesRear',
  hold,
});
const posture = resolveForcePostureAccommodate(attempt);
let session = createCombatLewdSession({
  attempt,
  resolve: posture,
  aggressorStance: 'hkKneelBehindOral',
  aggressorSex: 'M',
  victimSex: 'F',
});
assert(session.bodyPresentation.backArch01 === 0, 'session starts hollow');
assert(hkRearIcUnlocked(session.bodyPresentation), 'session starts IC-ready');
session = {
  ...session,
  victimArousal: { ...session.victimArousal, arousal: 88 },
  willToResist: 0.2,
  bodyPresentation: {
    ...session.bodyPresentation,
    backArch01: BACK_ARCH_VULVA_ORAL_MIN - 0.05,
    thighOpen01: BACK_ARCH_VULVA_ORAL_MIN - 0.05,
  },
};
session = telegraphCombatLewdIntent(session, {
  family: 'prep',
  prepKind: 'lick',
  orifice: 'vagina',
  label: 'Lick vagina',
  costSeconds: COMBAT_TUNING.combatLewd.prepLickCostSeconds,
});
const before = session.bodyPresentation.backArch01;
const resolved = resolveCombatLewdAccommodate({
  session,
  aggressor: sain,
  victim: amb,
  remainingSeconds: 30,
  trustedAccommodateArousal: true,
  bond,
});
assert(
  resolved.session.bodyPresentation.backArch01 > before,
  `resolve arches ${before} → ${resolved.session.bodyPresentation.backArch01}`
);
assert(
  resolved.session.bodyPresentation.thighOpen01 + 1e-6 >=
    resolved.session.bodyPresentation.backArch01,
  'resolve couples thighs with arch'
);
assert(
  resolved.log.some((l) => l.startsWith('[arch]')),
  'resolve logs [arch]'
);

console.log('smokeCombatLewdBackArchLive: ok', {
  fearWillDelta: fearWill.delta.toFixed(3),
  afterLoops: (p.backArch01 * 100).toFixed(0) + '%',
  resolveArch:
    (resolved.session.bodyPresentation.backArch01 * 100).toFixed(0) + '%',
  shutA: shutBeat.victimArousal.arousal.toFixed(1),
  openA: openBeat.victimArousal.arousal.toFixed(1),
  icMax: BACK_ARCH_IC_MAX,
  deepMin: BACK_ARCH_DEEP_PENETRATE_MIN,
  vulvaMin: BACK_ARCH_VULVA_ORAL_MIN,
});

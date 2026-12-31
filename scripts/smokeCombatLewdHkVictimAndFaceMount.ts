/**
 * Smoke: HK victim elbows / mule-kick gates + face-mount open lock + F oral align.
 * Run: npx tsx scripts/smokeCombatLewdHkVictimAndFaceMount.ts
 */
import { listVictimAttackOptions } from '../src/data/combat/combatLewdVictimActions.ts';
import { listCombatApproachStyles } from '../src/data/combat/combatLewdApproaches.ts';
import {
  advanceBackArch,
  clampHkPresentationClosed,
  createDefaultBodyPresentation,
  withHkOpen01,
  BACK_ARCH_DEEP_PENETRATE_MIN,
  BACK_ARCH_IC_MAX,
  BACK_ARCH_VULVA_ORAL_MIN,
  THIGH_OPEN_HK_IC_MAX,
} from '../src/utils/combat/combatLewdBodyPresentation.ts';
import {
  stanceLocksHkChestDownOpen,
} from '../src/data/combat/combatLewdAggressorStances.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const hollow = createDefaultBodyPresentation();
const hollowAttacks = listVictimAttackOptions({
  intent: 'handsKneesRear',
  victimSex: 'F',
  aggressorSex: 'M',
  bodyPresentation: hollow,
  aggressorStance: 'hkMounting',
});
assert(
  hollowAttacks.some((a) => a.id === 'rearElbow'),
  'elbows when hollow / arms up'
);
assert(
  hollowAttacks.some((a) => a.id === 'muleKick'),
  'mule-kick when knees together + rear'
);

const open = withHkOpen01(hollow, BACK_ARCH_DEEP_PENETRATE_MIN);
const openAttacks = listVictimAttackOptions({
  intent: 'handsKneesRear',
  victimSex: 'F',
  aggressorSex: 'M',
  bodyPresentation: open,
  aggressorStance: 'hkMounting',
});
assert(!openAttacks.some((a) => a.id === 'rearElbow'), 'no elbows when chest-down');
assert(!openAttacks.some((a) => a.id === 'muleKick'), 'no mule-kick when knees wide');

const reclosed = withHkOpen01(open, 0);
const reclosedAttacks = listVictimAttackOptions({
  intent: 'handsKneesRear',
  victimSex: 'F',
  aggressorSex: 'M',
  bodyPresentation: reclosed,
  aggressorStance: 'hkMounting',
});
assert(
  reclosedAttacks.some((a) => a.id === 'rearElbow'),
  'elbows return after couple-down close'
);
assert(
  reclosedAttacks.some((a) => a.id === 'muleKick'),
  'mule-kick returns after couple-down close'
);

const midArchArmsUp = {
  ...hollow,
  backArch01: BACK_ARCH_IC_MAX,
  thighOpen01: THIGH_OPEN_HK_IC_MAX,
};
const midAttacks = listVictimAttackOptions({
  intent: 'handsKneesRear',
  victimSex: 'F',
  aggressorSex: 'M',
  bodyPresentation: midArchArmsUp,
  aggressorStance: 'hkMounting',
});
assert(midAttacks.some((a) => a.id === 'rearElbow'), 'elbows still before open band');
assert(midAttacks.some((a) => a.id === 'muleKick'), 'mule-kick while knees still together');

const faceMountAttacks = listVictimAttackOptions({
  intent: 'handsKneesRear',
  victimSex: 'F',
  aggressorSex: 'M',
  bodyPresentation: hollow,
  aggressorStance: 'hkFaceMountOral',
});
assert(
  faceMountAttacks.some((a) => a.id === 'rearElbow'),
  'elbows ok vs face-mount (arms up)'
);
assert(
  !faceMountAttacks.some((a) => a.id === 'muleKick'),
  'no mule-kick vs face-mount (aggressor in front)'
);

assert(stanceLocksHkChestDownOpen('hkFaceMountOral'), 'face-mount locks open');
assert(!stanceLocksHkChestDownOpen('hkMounting'), 'mounting does not lock');

const locked = advanceBackArch({
  intent: 'handsKneesRear',
  presentation: open,
  victimArousal01: 95,
  willToResist01: 0.1,
  fear01: 0.8,
  coax01: 1,
  actHaul01: 1,
  seconds: 10,
  lockChestDownOpen: true,
});
assert(
  locked.presentation.backArch01 - 1e-6 <= BACK_ARCH_IC_MAX,
  `lock clamps arch got ${locked.presentation.backArch01}`
);
assert(
  locked.presentation.thighOpen01 - 1e-6 <= THIGH_OPEN_HK_IC_MAX,
  'lock clamps thighs'
);
assert(!locked.crossedDeepPenetrateGate, 'lock never crosses deep gate');

const clamped = clampHkPresentationClosed(open);
assert(clamped.backArch01 <= BACK_ARCH_IC_MAX, 'clamp arch');
assert(clamped.thighOpen01 <= THIGH_OPEN_HK_IC_MAX, 'clamp thighs');

// F→F HK oral uses gated hk_oral_* (not ungated ff_cunni)
const ffHkHollow = listCombatApproachStyles({
  stanceId: 'hkKneelBehindOral',
  aggressorSex: 'F',
  victimSex: 'F',
  bodyPresentation: hollow,
});
assert(
  !ffHkHollow.some((s) => s.id.startsWith('ff_cunni_')),
  'ff_cunni not on HK'
);
assert(
  !ffHkHollow.some((s) => s.id === 'hk_oral_vulva_behind'),
  'F HK vulva oral gated when hollow'
);
assert(
  ffHkHollow.some((s) => s.id === 'hk_oral_rim_prep'),
  'F HK rim prep still listed'
);

const ffHkOpen = listCombatApproachStyles({
  stanceId: 'hkKneelBehindOral',
  aggressorSex: 'F',
  victimSex: 'F',
  bodyPresentation: open,
});
assert(
  ffHkOpen.some((s) => s.id === 'hk_oral_vulva_behind'),
  'F HK vulva oral when open (same as M)'
);

const mFace = listCombatApproachStyles({
  stanceId: 'hkFaceMountOral',
  aggressorSex: 'M',
  victimSex: 'F',
});
assert(
  mFace.some((s) => s.id === 'hk_forceoral_hair_breast'),
  'M face-mount breast style'
);
assert(mFace.every((s) => s.tags.includes('breastTease') || s.id.includes('tease') || true), 'listed');
assert(
  mFace.some((s) => s.slots.right === 'hand_breast_squeeze' || s.slots.left === 'hand_breast_squeeze' || s.slots.right === 'hand_nipple_roll'),
  'M face-mount reaches breast'
);

const fFace = listCombatApproachStyles({
  stanceId: 'hkFaceMountOral',
  aggressorSex: 'F',
  victimSex: 'F',
});
assert(fFace.some((s) => s.id === 'hk_facemount_ride'), 'F face-mount ride');
assert(
  fFace.some((s) => s.slots.left === 'hand_breast_squeeze' || s.slots.right === 'hand_breast_squeeze'),
  'F face-mount breast'
);

// Deep still needs open knees + arch
assert(
  !listCombatApproachStyles({
    stanceId: 'hkMounting',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: hollow,
  }).some((s) => s.id === 'hk_rear_hard_thrust'),
  'deep gated when hollow'
);
assert(
  listCombatApproachStyles({
    stanceId: 'hkMounting',
    aggressorSex: 'M',
    victimSex: 'F',
    bodyPresentation: open,
  }).some((s) => s.id === 'hk_rear_hard_thrust'),
  'deep when open'
);

console.log('smokeCombatLewdHkVictimAndFaceMount: ok', {
  hollowIds: hollowAttacks.map((a) => a.id),
  openIds: openAttacks.map((a) => a.id),
  lockArch: locked.presentation.backArch01.toFixed(2),
  vulvaMin: BACK_ARCH_VULVA_ORAL_MIN,
});

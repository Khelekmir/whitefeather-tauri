/**
 * Smoke: combat-lewd approach style catalog stubs + prone hip-raise gate +
 * approach spine (expand → beat map → telegraph/resolve).
 * Run: npx tsx scripts/smokeCombatLewdApproaches.ts
 */
import {
  COMBAT_APPROACH_STYLES,
  approachIntentAsBeatIntent,
  expandCombatApproachStyle,
  listCombatApproachStyles,
  resolveApproachStyleSlots,
} from '../src/data/combat/combatLewdApproaches.ts';
import type { CombatLewdPendingIntent } from '../src/data/combat/combatLewdActions.ts';
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import {
  HIP_RAISE_VULVA_ORAL_MIN,
  createDefaultBodyPresentation,
  proneVulvaOralUnlocked,
  stubAdvanceHipRaiseFromArousal,
  withHipRaise01,
} from '../src/utils/combat/combatLewdBodyPresentation.ts';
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

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}

assert(COMBAT_APPROACH_STYLES.length >= 30, 'style count');

const cunni = listCombatApproachStyles({
  stanceId: 'supineCunniLower',
  aggressorSex: 'M',
  victimSex: 'F',
});
assert(cunni.some((s) => s.id === 'cunni_intermittent_clit'), 'cunni intermittent');
assert(cunni.some((s) => s.id === 'cunni_mean_deny'), 'cunni cruel deny');
assert(cunni.every((s) => s.stanceIds.includes('supineCunniLower')), 'cunni stance');

const cruelCunni = listCombatApproachStyles({
  stanceId: 'supineCunniLower',
  aggressorSex: 'M',
  victimSex: 'F',
  requireTags: ['cruel'],
});
assert(cruelCunni.length >= 3, 'cruel cunni pack');

const miss = listCombatApproachStyles({
  stanceId: 'supineMissionary',
  aggressorSex: 'M',
  victimSex: 'F',
});
assert(miss.some((s) => s.id === 'miss_cruel_pin_hard'), 'missionary cruel');

const hk = listCombatApproachStyles({
  stanceId: 'hkMounting',
  aggressorSex: 'M',
  victimSex: 'F',
});
assert(hk.some((s) => s.id === 'hk_rear_hard_thrust'), 'HK rear');
assert(hk.some((s) => s.id === 'hk_rear_shallow'), 'HK shallow catalog');
assert(!hk.some((s) => s.id.startsWith('prone_')), 'HK list excludes prone ids');
const hkHollow = listCombatApproachStyles({
  stanceId: 'hkMounting',
  aggressorSex: 'M',
  victimSex: 'F',
  bodyPresentation: createDefaultBodyPresentation(),
});
assert(hkHollow.some((s) => s.id === 'hk_rear_ic'), 'HK IC when hollow');
assert(hkHollow.some((s) => s.id === 'hk_rear_shallow'), 'HK shallow when hollow');
assert(
  !hkHollow.some((s) => s.id === 'hk_rear_hard_thrust'),
  'HK hard gated when hollow'
);

const prone = listCombatApproachStyles({
  stanceId: 'pronePress',
  aggressorSex: 'M',
  victimSex: 'F',
});
assert(prone.some((s) => s.id === 'prone_press_steady'), 'prone press');
assert(prone.every((s) => s.tags.includes('noChest')), 'prone press noChest');
assert(
  !prone.some((s) => s.slots.left === 'hand_breast_squeeze'),
  'prone press no breast slot'
);

const flatPres = createDefaultBodyPresentation();
const proneOralFlat = listCombatApproachStyles({
  stanceId: 'proneKneelRearOral',
  aggressorSex: 'M',
  victimSex: 'F',
  bodyPresentation: flatPres,
});
assert(proneOralFlat.some((s) => s.id === 'prone_oral_rim_prep'), 'prone rim');
assert(
  !proneOralFlat.some((s) => s.id === 'hk_oral_vulva_behind'),
  'flat prone has no HK vulva-from-behind style'
);
assert(
  !proneOralFlat.some((s) => s.id === 'prone_oral_vulva_hip_raise'),
  'flat hips lock prone vulva oral'
);
assert(!proneVulvaOralUnlocked(flatPres), 'flat unlocked false');

const raisedPres = withHipRaise01(flatPres, HIP_RAISE_VULVA_ORAL_MIN);
const proneOralRaised = listCombatApproachStyles({
  stanceId: 'proneKneelRearOral',
  aggressorSex: 'M',
  victimSex: 'F',
  bodyPresentation: raisedPres,
});
assert(
  proneOralRaised.some((s) => s.id === 'prone_oral_vulva_hip_raise'),
  'hips raised unlocks prone vulva oral'
);
assert(proneVulvaOralUnlocked(raisedPres), 'raised unlocked true');

const nudged = stubAdvanceHipRaiseFromArousal({
  intent: 'pinProne',
  presentation: flatPres,
  victimArousal01: 80,
  coax01: 0.5,
  seconds: 8,
});
assert(nudged.hipRaise01 > flatPres.hipRaise01, 'stub arousal advances hipRaise');

const resolved = resolveApproachStyleSlots('cunni_surprise_anal');
assert(resolved && resolved.prongs.length === 3, 'resolve surprise anal slots');

const expanded = expandCombatApproachStyle({
  styleId: 'cunni_intermittent_clit',
  intensity: 6,
});
assert(expanded && expanded.channels.length >= 2, 'expand cunni channels');
assert(expanded!.note.includes('approach cunni_intermittent_clit'), 'expand note');

const approachIntent: Extract<CombatLewdPendingIntent, { family: 'approach' }> =
  {
    family: 'approach',
    styleId: 'cunni_intermittent_clit',
    label: 'Intermittent clit',
    intensity: 6,
    durationSeconds: 4,
    costSeconds: 4,
  };
const beat = approachIntentAsBeatIntent(approachIntent);
assert(beat.family === 'penetrate' && beat.mode === 'oralGive', 'cunni → oralGive');

const missApproach: Extract<CombatLewdPendingIntent, { family: 'approach' }> = {
  family: 'approach',
  styleId: 'miss_steady_thrust',
  label: 'Steady thrust',
  intensity: 7,
  durationSeconds: 5,
  costSeconds: 5,
};
const missBeat = approachIntentAsBeatIntent(missApproach);
assert(
  missBeat.family === 'penetrate' && missBeat.mode === 'vaginal',
  'miss → vaginal'
);

const icApproach: Extract<CombatLewdPendingIntent, { family: 'approach' }> = {
  family: 'approach',
  styleId: 'ic_thigh_missionary',
  label: 'Intercrural (face-up)',
  intensity: 5,
  durationSeconds: 4,
  costSeconds: 4,
};
const icBeat = approachIntentAsBeatIntent(icApproach);
assert(
  icBeat.family === 'touch' && icBeat.actionId === 'intercrural',
  'ic → intercrural touch'
);

console.log('— approach resolve accommodate —');
function exposeForApproach(f: ReturnType<typeof fighter>) {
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
const amb = exposeForApproach(fighter('unit_amberyl'));
const sain = fighter('unit_sain');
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
const hold = buildSubdueHold(amb, sain, 'chest');
const attempt = beginForcePostureAttempt({
  aggressor: sain,
  victim: amb,
  aggressorSide: 'left',
  victimSide: 'right',
  intent: 'pinSupine',
  hold,
});
const fp = resolveForcePostureAccommodate(attempt);
let session = createCombatLewdSession({
  attempt,
  resolve: fp,
  aggressorStance: 'supineCunniLower',
  aggressorSex: 'M',
  victimSex: 'F',
});
assert(session.aggressorStance === 'supineCunniLower', 'session stance');
session = telegraphCombatLewdIntent(session, approachIntent);
assert(session.pendingIntent?.family === 'approach', 'telegraph approach');
const out = resolveCombatLewdAccommodate({
  session,
  aggressor: sain,
  victim: amb,
  remainingSeconds: 10,
  bond: trusted,
  trustedAccommodate: true,
});
assert(
  out.log.some((l) => l.includes('[approach]')),
  `approach log: ${out.log.join(' | ')}`
);
assert(
  !out.log.some((l) => l.includes('Penetrate blocked')),
  `cloth clear: ${out.log.join(' | ')}`
);
assert(out.session.victimArousal.arousal > 0, 'approach raised victim A');

const cold = getDetailedCharacter('unit_merc_cold');
const deny = getDetailedCharacter('unit_merc_deny');
assert(cold?.allegiance === 'enemy' && cold.sex === 'M', 'cold merc');
assert(deny?.allegiance === 'enemy' && deny.sex === 'F', 'deny merc');
assert(cold!.age >= 21 && deny!.age >= 21, 'lewd adult ages');

console.log(
  JSON.stringify({
    ok: true,
    styles: COMBAT_APPROACH_STYLES.length,
    cunni: cunni.length,
    cruelCunni: cruelCunni.length,
    prone: prone.length,
    proneOralFlat: proneOralFlat.length,
    proneOralRaised: proneOralRaised.length,
    hipRaiseNudged: nudged.hipRaise01,
    expandChannels: expanded!.channels.length,
    resolveA: out.session.victimArousal.arousal,
  })
);
console.log('smokeCombatLewdApproaches OK');

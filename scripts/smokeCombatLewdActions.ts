/**
 * Smoke: combat-lewd action catalogs, telegraph → yield → T spend.
 * Run: npx tsx scripts/smokeCombatLewdActions.ts
 */
import {
  COMBAT_LEWD_HIT_KINDS,
  hitTargetsForFacing,
  listStripExtentsForItem,
  penetrateModesForAggressorSex,
  presentationFacingForIntent,
  shiftCostSeconds,
  shiftDegreesRemoved,
  shiftTargetOptions,
  stripCostSeconds,
  touchActionAllowedForIntent,
  touchActionsForTool,
} from '../src/data/combat/combatLewdActions.ts';
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import {
  createCombatLewdSession,
  resumeCombatLewdSession,
  telegraphCombatLewdIntent,
} from '../src/utils/combat/combatLewdSession.ts';
import { resolveCombatLewdAccommodate } from '../src/utils/combat/combatLewdResolve.ts';
import {
  beginForcePostureAttempt,
  resolveForcePostureAccommodate,
} from '../src/utils/combat/forcePosture.ts';
import { buildSubdueHold } from '../src/utils/combat/subdueHold.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';
import { intensityFlavorCaption } from '../src/data/lewd/intensityFlavorLexicon.ts';
import {
  listVictimOptionAvailability,
  resolveVictimAttack,
  resolveVictimNoContest,
} from '../src/utils/combat/combatLewdVictimResolve.ts';
import { bondFromEdge } from '../src/utils/lewd/intimacyBond.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}

console.log('— catalogs —');
assert(COMBAT_LEWD_HIT_KINDS.length === 5, 'hit kinds');
assert(hitTargetsForFacing('front').length >= 5, 'front targets');
assert(hitTargetsForFacing('rear').length >= 5, 'rear targets');
assert(
  presentationFacingForIntent('kneelingOral') === 'front',
  'knees front'
);
assert(
  presentationFacingForIntent('handsKneesRear') === 'rear',
  'hk rear'
);
assert(touchActionsForTool('penis').every((a) => !/oral|vaginal|anal/i.test(a.id)), 'penis touch non-penetrative ids');
assert(
  touchActionsForTool('penis', 'pinSupine').some((a) => a.id === 'intercrural'),
  'intercrural on face-up'
);
assert(
  touchActionsForTool('penis', 'pinProne').some((a) => a.id === 'intercrural'),
  'intercrural on face-down'
);
assert(
  touchActionsForTool('penis', 'handsKneesRear').some(
    (a) => a.id === 'intercrural'
  ),
  'intercrural on hands & knees'
);
assert(
  !touchActionsForTool('penis', 'standingPinFront').some(
    (a) => a.id === 'intercrural'
  ),
  'no intercrural standing front'
);
assert(
  !touchActionsForTool('penis', 'kneelingOral').some(
    (a) => a.id === 'intercrural'
  ),
  'no intercrural kneeling oral'
);
assert(
  touchActionAllowedForIntent('intercrural', 'pinSupine') &&
    touchActionAllowedForIntent('intercrural', 'pinProne') &&
    touchActionAllowedForIntent('intercrural', 'handsKneesRear'),
  'intercrural intent gate'
);
assert(
  penetrateModesForAggressorSex('F').some((m) => m.id === 'sheathe'),
  '♀ sheathe'
);
assert(
  penetrateModesForAggressorSex('F').some((m) => m.id === 'digitalVaginal'),
  'digital'
);
assert(stripCostSeconds('leg', 'full') > stripCostSeconds('leg', 'aside'), 'strip costs');
assert(intensityFlavorCaption(4).includes('4'), 'intensity label');
assert(COMBAT_TUNING.combatLewd.shortActMaxSeconds === 5, 'short act');

console.log('— telegraph hit → yield —');
const amb = fighter('unit_amberyl');
const sain = fighter('unit_sain');
const hold = buildSubdueHold(amb, sain, 'chest');
const attempt = beginForcePostureAttempt({
  aggressor: amb,
  victim: sain,
  aggressorSide: 'left',
  victimSide: 'right',
  intent: 'kneelingOral',
  hold,
});
const resolve = resolveForcePostureAccommodate(attempt);
let session = createCombatLewdSession({ attempt, resolve });
assert(session.beatPhase === 'idle', 'idle');
assert(session.narrativeFacts.length >= 1, 'start fact');

const face = hitTargetsForFacing('front').find((t) => t.id === 'face')!;
const slap = COMBAT_LEWD_HIT_KINDS.find((k) => k.id === 'slap')!;
session = telegraphCombatLewdIntent(session, {
  family: 'hit',
  hitKind: 'slap',
  target: 'face',
  targetLabel: face.label,
  label: `${slap.label} → ${face.label}`,
  costSeconds: slap.costSeconds,
  disorienting: face.disorienting,
  dealsWound: slap.dealsWound,
});
assert(session.beatPhase === 'telegraph', 'telegraph');
assert(session.pendingIntent?.family === 'hit', 'pending hit');

const beforeT = 10;
const out = resolveCombatLewdAccommodate({
  session,
  aggressor: amb,
  victim: sain,
  remainingSeconds: beforeT,
});
assert(out.secondsCharged === slap.costSeconds, `charged ${out.secondsCharged}`);
assert(out.remainingSeconds === beforeT - slap.costSeconds, 'T drop');
assert(out.session.beatPhase === 'idle', 'back to idle');
assert(out.session.pendingIntent === null, 'cleared');
assert(
  out.session.narrativeFacts.some((f) => f.kind === 'resolve'),
  'resolve fact'
);

console.log('— punch face stun —');
session = telegraphCombatLewdIntent(out.session, {
  family: 'hit',
  hitKind: 'punch',
  target: 'face',
  targetLabel: 'Face',
  label: 'Punch → Face',
  costSeconds: 1.8,
  disorienting: true,
  dealsWound: true,
});
const punch = resolveCombatLewdAccommodate({
  session,
  aggressor: amb,
  victim: out.victim,
  remainingSeconds: out.remainingSeconds,
});
assert(punch.session.victimStunnedSeconds > 0, 'stunned');
assert(punch.victim.unit.combatStats.itemizedHealth.face.health < 1, 'face dmg');

console.log('— stunned strip is no-contest; cloak strip pulls hood —');
{
  // Amberyl wears wool-hood + wool cloak — stun her, then strip cloak.
  const amberyl = fighter('unit_amberyl');
  const holdAmb = buildSubdueHold(sain, amberyl, 'chest');
  const attemptAmb = beginForcePostureAttempt({
    aggressor: sain,
    victim: amberyl,
    aggressorSide: 'left',
    victimSide: 'right',
    intent: 'standingPinFront',
    hold: holdAmb,
  });
  const resolveAmb = resolveForcePostureAccommodate(attemptAmb);
  let sessAmb = createCombatLewdSession({
    attempt: attemptAmb,
    resolve: resolveAmb,
    victim: amberyl,
  });
  sessAmb = telegraphCombatLewdIntent(sessAmb, {
    family: 'hit',
    hitKind: 'punch',
    target: 'face',
    targetLabel: 'Face',
    label: 'Punch → Face',
    costSeconds: 1.8,
    disorienting: true,
    dealsWound: true,
  });
  const stunnedAmb = resolveCombatLewdAccommodate({
    session: sessAmb,
    aggressor: sain,
    victim: amberyl,
    remainingSeconds: 10,
  });
  assert(stunnedAmb.session.victimStunnedSeconds > 0, 'amberyl stunned');

  const cloakId = stunnedAmb.victim.unit.equipment?.back;
  assert(cloakId, 'amberyl cloak');
  const hoodId = stunnedAmb.victim.unit.equipment?.head;
  assert(hoodId, 'amberyl hood slot');
  assert(
    /hood/i.test(stunnedAmb.victim.itemsById[hoodId!]?.templateId ?? ''),
    'wool hood equipped'
  );

  sessAmb = telegraphCombatLewdIntent(stunnedAmb.session, {
    family: 'strip',
    itemId: cloakId!,
    slot: 'back',
    itemLabel: stunnedAmb.victim.itemsById[cloakId!]?.name ?? 'cloak',
    extent: 'full',
    extentLabel: 'Strip',
    label: 'Strip cloak',
    costSeconds: 3.5,
  });
  assert(sessAmb.victimStunnedSeconds > 0, 'still stunned at strip telegraph');
  const noContest = resolveVictimNoContest({
    session: sessAmb,
    aggressor: stunnedAmb.aggressor,
    victim: stunnedAmb.victim,
    remainingSeconds: 10,
    reason: 'stunned',
  });
  assert(noContest.session.beatPhase === 'idle', 'no-contest cleared telegraph');
  assert(noContest.session.pendingIntent == null, 'pending cleared');
  assert(
    noContest.victim.unit.equipment?.back == null,
    'cloak stripped while stunned'
  );
  assert(
    noContest.victim.unit.equipment?.head == null,
    'hood removed with cloak'
  );
  assert(/no-contest|stunned/i.test(noContest.log.join(' ')), 'no-contest log');
  assert(/hood/i.test(noContest.log.join(' ')), 'hood noted in strip log');
}

console.log('— strip extents by garment style —');
{
  const panty = listStripExtentsForItem(
    { templateId: 'fine-linen-underwear' },
    'underwear'
  );
  assert(
    panty.includes('aside') &&
      panty.includes('pullDown') &&
      panty.includes('full'),
    'panty extents'
  );
  assert(!panty.includes('hikeUp'), 'panty no hike');
  const pants = listStripExtentsForItem(
    { templateId: 'doeskin-wool-pants' },
    'leg'
  );
  assert(
    pants.length === 2 && pants.includes('pullDown') && pants.includes('full'),
    'pants pull+strip'
  );
  const tunic = listStripExtentsForItem(
    { templateId: 'linen-tunic-sand' },
    'shirt'
  );
  assert(
    tunic.length === 2 && tunic.includes('hikeUp') && tunic.includes('full'),
    'tunic hike+strip'
  );
  const cloak = listStripExtentsForItem(
    { templateId: 'wool-cloak-medium' },
    'back'
  );
  assert(cloak.length === 1 && cloak[0] === 'full', 'cloak strip only');
  const bra = listStripExtentsForItem(
    { templateId: 'linen-breastcloth' },
    'undershirt'
  );
  assert(
    bra.includes('aside') && bra.includes('full') && !bra.includes('hikeUp'),
    'breastcloth aside'
  );
  const boots = listStripExtentsForItem(
    { templateId: 'doeskin-leather-boots' },
    'foot'
  );
  assert(boots.length === 1 && boots[0] === 'full', 'boots strip only');
  const slipSkirt = listStripExtentsForItem(
    { templateId: 'short-slip-skirt' },
    'underwear'
  );
  assert(
    slipSkirt.includes('hikeUp') &&
      slipSkirt.includes('full') &&
      !slipSkirt.includes('aside') &&
      !slipSkirt.includes('pullDown'),
    'slip skirt hike only'
  );
}

console.log('— touch duration / intensity —');
session = telegraphCombatLewdIntent(punch.session, {
  family: 'touch',
  tool: 'hands',
  actionId: 'caressBreast',
  label: 'Caress breast',
  intensity: 6,
  durationSeconds: 10,
  costSeconds: 10,
});
assert(
  (session.retelegraphAtSeconds ?? 0) > 0,
  'long touch schedules retelegraph'
);
const touch = resolveCombatLewdAccommodate({
  session,
  aggressor: punch.aggressor,
  victim: punch.victim,
  remainingSeconds: punch.remainingSeconds,
});
assert(touch.session.victimArousal.arousal > 0, 'touch arousal');

console.log('— shift position degrees / cost —');
assert(shiftDegreesRemoved('kneelingOral', 'kneelingOral') === 0, 'same');
assert(
  shiftDegreesRemoved('kneelingOral', 'seatedOral') === 0.5,
  'knees↔seat sibling'
);
assert(
  shiftDegreesRemoved('kneelingOral', 'handsKneesRear') === 2,
  'knees→hk band+facing'
);
assert(
  shiftCostSeconds('standingPinFront', 'pinProne') >
    shiftCostSeconds('kneelingOral', 'seatedOral'),
  'far shift costs more'
);
const opts = shiftTargetOptions('kneelingOral');
assert(opts.length === 6, '6 alternate poses');
assert(!opts.some((o) => o.intent === 'kneelingOral'), 'exclude current');

session =
  touch.session.phase === 'paused'
    ? resumeCombatLewdSession(touch.session)
    : touch.session;
assert(session.phase === 'active', 'active for shift');
session = telegraphCombatLewdIntent(session, {
  family: 'shift',
  fromIntent: session.intent,
  toIntent: 'handsKneesRear',
  toLabel: 'Hands & knees',
  degrees: shiftDegreesRemoved(session.intent, 'handsKneesRear'),
  label: 'Shift → Hands & knees',
  costSeconds: shiftCostSeconds(session.intent, 'handsKneesRear'),
});
assert(session.beatPhase === 'telegraph', 'shift telegraphed');
const shifted = resolveCombatLewdAccommodate({
  session,
  aggressor: touch.aggressor,
  victim: touch.victim,
  remainingSeconds: 10,
});
assert(shifted.session.intent === 'handsKneesRear', 'intent updated');
assert(shifted.session.posture === 'handsKnees', 'posture updated');

console.log('— shift: Accommodate available without fear; whiffed attack still shifts —');
{
  const coldBond = {
    ...bondFromEdge(null),
    trust: 10,
    affection: 5,
    warmth: 0,
  };
  let sess = createCombatLewdSession({
    attempt,
    resolve,
    victim: touch.victim,
  });
  sess = {
    ...sess,
    intent: 'kneelingOral',
    posture: 'kneeling',
  };
  sess = telegraphCombatLewdIntent(sess, {
    family: 'shift',
    fromIntent: 'kneelingOral',
    toIntent: 'pinSupine',
    toLabel: 'Pin face-up',
    degrees: shiftDegreesRemoved('kneelingOral', 'pinSupine'),
    label: 'Shift → Pin face-up',
    costSeconds: shiftCostSeconds('kneelingOral', 'pinSupine'),
  });
  const avail = listVictimOptionAvailability({
    session: sess,
    victim: touch.victim,
    bond: coldBond,
    aggressorBerserk: false,
  });
  assert(
    avail.find((o) => o.id === 'accommodate')?.available,
    'accommodate available on shift without fear'
  );

  // Force a failed attack (rng always miss) — shift must still land.
  const afterWhiff = resolveVictimAttack({
    session: sess,
    victim: touch.victim,
    aggressor: touch.aggressor,
    attackId: 'punch',
    bond: coldBond,
    aggressorBerserk: false,
    remainingSeconds: 10,
    rng: () => 0.99,
  });
  assert(afterWhiff.session.intent === 'pinSupine', 'whiff → shift lands');
  assert(afterWhiff.session.posture === 'lying', 'whiff → lying posture');
  assert(!afterWhiff.counterPending, 'no counter replaces shift');

  // Landed punch cancels the shift.
  sess = telegraphCombatLewdIntent(
    {
      ...afterWhiff.session,
      intent: 'kneelingOral',
      posture: 'kneeling',
      phase: 'active',
      beatPhase: 'idle',
      pendingIntent: null,
    },
    {
      family: 'shift',
      fromIntent: 'kneelingOral',
      toIntent: 'handsKneesRear',
      toLabel: 'Hands & knees',
      degrees: shiftDegreesRemoved('kneelingOral', 'handsKneesRear'),
      label: 'Shift → Hands & knees',
      costSeconds: shiftCostSeconds('kneelingOral', 'handsKneesRear'),
    }
  );
  const afterLand = resolveVictimAttack({
    session: sess,
    victim: afterWhiff.victim,
    aggressor: afterWhiff.aggressor,
    attackId: 'punch',
    bond: coldBond,
    aggressorBerserk: false,
    remainingSeconds: 10,
    rng: () => 0,
  });
  assert(
    afterLand.session.intent === 'kneelingOral',
    'landed punch cancels shift'
  );
  assert(afterLand.session.pendingIntent == null, 'pending cleared');
}

console.log('smokeCombatLewdActions OK');

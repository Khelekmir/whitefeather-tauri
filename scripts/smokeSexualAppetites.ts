/**
 * Smoke: sexual appetite catalog, cast scores, aggressor weight bias.
 * Run: npx tsx scripts/smokeSexualAppetites.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import {
  CAST_SEXUAL_APPETITES,
  FLORINA_SEXUAL_APPETITES,
  AMBERYL_SEXUAL_APPETITES,
  SAIN_SEXUAL_APPETITES,
} from '../src/data/lewd/castSexualAppetites.ts';
import {
  appetiteAnatomicallyApplicable,
  appetiteScore,
  aggressorIntentToAppetiteId,
  mapDesireToWeight,
  preferPenetrateModeFromAppetites,
  resolveSexualAppetites,
  victimIntentToAppetiteId,
} from '../src/utils/lewd/sexualAppetites.ts';
import {
  formatNpcAggressorPickExplain,
  pickNpcAggressorCombatLewdAct,
  pickNpcAggressorCombatLewdActDetailed,
} from '../src/utils/combat/combatLewdAggressorAi.ts';
import {
  createCombatLewdSession,
} from '../src/utils/combat/combatLewdSession.ts';
import {
  beginForcePostureAttempt,
  resolveForcePostureAccommodate,
} from '../src/utils/combat/forcePosture.ts';
import { buildSubdueHold } from '../src/utils/combat/subdueHold.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  assert(unit, `missing ${id}`);
  const kit = getCombatCastInventory(id)!;
  const itemsById = structuredClone(kit.items);
  unit.equipment = { ...kit.equipment };
  return { unit, itemsById };
}

console.log('— cast table coverage —');
const expectedIds = [
  'unit_sain',
  'unit_kent',
  'unit_wil',
  'unit_matthew',
  'unit_dorcas',
  'unit_brigand',
  'unit_erk',
  'unit_blackfang_shaman_m',
  'unit_amberyl',
  'unit_lyn',
  'unit_serra',
  'unit_florina',
  'unit_sapphira',
  'unit_natalie',
  'unit_lucy',
  'unit_blackfang_shaman_f',
];
for (const id of expectedIds) {
  assert(CAST_SEXUAL_APPETITES[id], `cast appetites for ${id}`);
}

console.log('— score highlights —');
assert(SAIN_SEXUAL_APPETITES.asDominant.vaginal === 9, 'Sain dom vaginal 9');
assert(
  SAIN_SEXUAL_APPETITES.asDominant.cunnilingusGive === 7,
  'Sain cunnilingusGive 7'
);
assert(
  SAIN_SEXUAL_APPETITES.asSubmissive.fellatioReceive === 8,
  'Sain fellatioReceive 8'
);
assert(
  !(SAIN_SEXUAL_APPETITES.asDominant as Record<string, number>).fellatioGive,
  'Sain no fellatioGive authored'
);
assert(
  FLORINA_SEXUAL_APPETITES.asDominant.cunnilingusGive === 8,
  'Florina cunnilingusGive 8'
);
assert(
  AMBERYL_SEXUAL_APPETITES.asSubmissive.cunnilingusReceive === 8,
  'Amberyl cunnilingusReceive 8'
);
assert(
  (AMBERYL_SEXUAL_APPETITES.asDominant.cunnilingusGive ?? 5) <= 3,
  'Amberyl cunnilingusGive aversion'
);

console.log('— resolve via unit id —');
const sain = getDetailedCharacter('unit_sain')!;
const amberyl = getDetailedCharacter('unit_amberyl')!;
assert(resolveSexualAppetites(sain), 'resolve Sain');
assert(appetiteScore(sain, 'asDominant', 'vaginal') === 9, 'score vaginal');
assert(appetiteScore(sain, 'asDominant', 'kiss') === 8, 'score kiss');
assert(
  appetiteScore(sain, 'asDominant', 'intercrural') === 6,
  'score intercrural'
);
assert(
  appetiteScore(amberyl, 'asSubmissive', 'cunnilingusReceive') === 8,
  'amberyl receive'
);
assert(
  appetiteScore(amberyl, 'asDominant', 'manual') === 3,
  'amberyl manual avoid'
);
assert(appetiteScore(sain, 'asDominant', 'mammary') === 6, 'authored');
// Omitted key defaults to 5
assert(
  appetiteScore(sain, 'asSubmissive', 'mammary') === 5,
  'omitted → neutral 5'
);

console.log('— anatomical gates —');
assert(!appetiteAnatomicallyApplicable('M', 'fellatioGive'), 'M no fellatioGive');
assert(
  !appetiteAnatomicallyApplicable('M', 'cunnilingusReceive'),
  'M no cunnilingusReceive'
);
assert(
  !appetiteAnatomicallyApplicable('F', 'fellatioReceive'),
  'F no fellatioReceive'
);
assert(appetiteAnatomicallyApplicable('F', 'fellatioGive'), 'F fellatioGive ok');
assert(
  appetiteAnatomicallyApplicable('M', 'cunnilingusGive'),
  'M cunnilingusGive ok'
);

console.log('— desire → weight —');
assert(mapDesireToWeight(5) === 1, 'neutral ×1');
assert(mapDesireToWeight(9) > 1.5 && mapDesireToWeight(9) < 1.7, '9 ~1.6');
assert(mapDesireToWeight(2) < 0.6, '2 dampens');

console.log('— intent mapping —');
assert(
  aggressorIntentToAppetiteId(
    {
      family: 'penetrate',
      mode: 'oralGive',
      label: 'Oral',
      intensity: 5,
      durationSeconds: 4,
      costSeconds: 4,
    },
    'M',
    'F'
  ) === 'cunnilingusGive',
  'M oralGive on F → cunnilingusGive'
);
assert(
  aggressorIntentToAppetiteId(
    {
      family: 'penetrate',
      mode: 'oralTake',
      label: 'Oral take',
      intensity: 5,
      durationSeconds: 4,
      costSeconds: 4,
    },
    'F',
    'M'
  ) === 'fellatioGive',
  'F oralTake on M → fellatioGive'
);
assert(
  victimIntentToAppetiteId(
    {
      family: 'penetrate',
      mode: 'oralGive',
      label: 'Oral',
      intensity: 5,
      durationSeconds: 4,
      costSeconds: 4,
    },
    'M',
    'F'
  ) === 'cunnilingusReceive',
  'victim of oralGive → cunnilingusReceive'
);
assert(
  victimIntentToAppetiteId(
    {
      family: 'touch',
      tool: 'mouth',
      actionId: 'lickNipple',
      label: 'Lick nipple',
      intensity: 5,
      durationSeconds: 3,
      costSeconds: 3,
    },
    'M',
    'F'
  ) === 'nippleOralReceive',
  'victim lickNipple → nippleOralReceive'
);

console.log('— preferMode from appetites —');
assert(
  preferPenetrateModeFromAppetites(sain, 'F') === 'vaginal',
  'Sain peak → vaginal'
);
assert(
  preferPenetrateModeFromAppetites(
    getDetailedCharacter('unit_florina')!,
    'F'
  ) === 'oralGive' ||
    preferPenetrateModeFromAppetites(
      getDetailedCharacter('unit_florina')!,
      'F'
    ) === 'digitalVaginal',
  'Florina F→F prefers oralGive or digital'
);

console.log('— aggressor richer menu + Sain steer —');
const ambF = fighter('unit_amberyl');
// Bare + slick so strip/prep gates do not starve soft/hit samples.
ambF.unit.equipment = {
  ...ambF.unit.equipment,
  underwear: null,
  leg: null,
  shirt: null,
  undershirt: null,
  chest: null,
};
ambF.unit = {
  ...ambF.unit,
  lewdStats: {
    ...ambF.unit.lewdStats,
    dynamic: {
      ...ambF.unit.lewdStats.dynamic,
      orificeSlick: {
        vagina: [
          {
            kind: 'vaginalSecretion',
            amount01: 0.85,
            quality01: 0.8,
            depositedAtHours: 0,
          },
        ],
      },
    },
  },
};
const sainF = fighter('unit_sain');
const hold = buildSubdueHold(sainF, ambF, 'chest');
const attempt = beginForcePostureAttempt({
  aggressor: sainF,
  victim: ambF,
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
  victim: ambF,
});

const seenTouch = new Set<string>();
const seenHit = new Set<string>();
const seenFamily = new Set<string>();
for (let i = 0; i < 80; i++) {
  const intent = pickNpcAggressorCombatLewdAct({
    session,
    aggressor: sainF,
    victim: ambF,
    rng: () => (i + 0.37) / 80,
  });
  seenFamily.add(intent.family);
  if (intent.family === 'touch') seenTouch.add(intent.actionId);
  if (intent.family === 'hit') seenHit.add(intent.hitKind);
}
assert(seenTouch.size >= 3, `touch diversity ${[...seenTouch].join(',')}`);
assert(
  seenTouch.has('kissLips') ||
    seenTouch.has('caressBreast') ||
    seenTouch.has('lickNipple'),
  'soft touch present'
);
assert(seenHit.has('slap') || seenHit.size >= 1, 'impact present');
assert(
  seenFamily.has('penetrate') || seenFamily.has('touch'),
  'families fire'
);

const one = pickNpcAggressorCombatLewdAct({
  session,
  aggressor: sainF,
  victim: ambF,
  rng: () => 0.01,
});
assert(one.label.length > 0, `picker label: ${one.label}`);

const detailed = pickNpcAggressorCombatLewdActDetailed({
  session,
  aggressor: sainF,
  victim: ambF,
  rng: () => 0.2,
});
assert(detailed.top.length >= 1, 'explain top');
assert(detailed.chosen.share01 > 0, 'chosen share');
assert(
  detailed.escalationPhase === 'ready' || detailed.escalationPhase === 'prep',
  `phase ${detailed.escalationPhase}`
);
const why = formatNpcAggressorPickExplain(detailed);
assert(why.includes('[combat-lewd:npc-aggr:why]'), `why log: ${why}`);
assert(why.includes('finishGate'), 'finishGate in why');
assert(why.includes('phase '), 'phase in why');
console.log(why);

console.log(
  `ok — sexual appetites (touches=${[...seenTouch].join('|')} hits=${[...seenHit].join('|')})`
);

/**
 * Smoke: NPC victim AI weighted picks among gated combat-lewd options.
 * Run: npx tsx scripts/smokeCombatLewdNpcVictim.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import type { CombatLewdPendingIntent } from '../src/data/combat/combatLewdActions.ts';
import {
  createCombatLewdSession,
  telegraphCombatLewdIntent,
} from '../src/utils/combat/combatLewdSession.ts';
import {
  beginForcePostureAttempt,
  resolveForcePostureAccommodate,
} from '../src/utils/combat/forcePosture.ts';
import { buildSubdueHold } from '../src/utils/combat/subdueHold.ts';
import {
  listVictimOptionAvailability,
  pickNpcVictimCombatLewdResponse,
  type NpcVictimCombatLewdPick,
} from '../src/utils/combat/combatLewdVictimResolve.ts';
import type { BondSnapshot } from '../src/utils/lewd/intimacyBond.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}

const trustedBond: BondSnapshot = {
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

const coldBond: BondSnapshot = {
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

const amb = fighter('unit_amberyl');
const sain = fighter('unit_sain');
const hold = buildSubdueHold(amb, sain, 'chest');
const attempt = beginForcePostureAttempt({
  aggressor: amb,
  victim: sain,
  aggressorSide: 'left',
  victimSide: 'right',
  intent: 'standingPinFront',
  hold,
});
const resolve = resolveForcePostureAccommodate(attempt);
assert(resolve.handoffLewd, 'handoff');

function telegraph(
  family: 'hit' | 'touch' | 'penetrate',
  will = 0.8
) {
  let session = createCombatLewdSession({
    attempt,
    resolve,
    victim: sain,
  });
  session = { ...session, willToResist: will };
  let intent: CombatLewdPendingIntent;
  if (family === 'hit') {
    intent = {
      family: 'hit',
      hitKind: 'slap',
      target: 'face',
      targetLabel: 'Face',
      label: 'Slap → Face',
      costSeconds: 1.2,
      disorienting: true,
      dealsWound: false,
    };
  } else if (family === 'touch') {
    intent = {
      family: 'touch',
      tool: 'hands',
      actionId: 'stroke',
      label: 'Stroke',
      intensity: 5,
      durationSeconds: 4,
      costSeconds: 4,
    };
  } else {
    intent = {
      family: 'penetrate',
      mode: 'vaginal',
      label: 'Vaginal',
      intensity: 6,
      durationSeconds: 6,
      costSeconds: 6,
    };
  }
  return telegraphCombatLewdIntent(session, intent);
}

function countKinds(
  session: ReturnType<typeof telegraph>,
  bond: BondSnapshot,
  n: number,
  seed: number
): Record<string, number> {
  const counts: Record<string, number> = {};
  let s = seed;
  const rng = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s >>> 0) / 0xffffffff;
  };
  for (let i = 0; i < n; i++) {
    const pick = pickNpcVictimCombatLewdResponse({
      session,
      victim: sain,
      aggressor: amb,
      bond,
      aggressorBerserk: false,
      rng,
    });
    counts[pick.kind] = (counts[pick.kind] ?? 0) + 1;
  }
  return counts;
}

console.log('— high will vs hit prefers contest —');
const hitHigh = telegraph('hit', 0.85);
const hitAvail = listVictimOptionAvailability({
  session: hitHigh,
  victim: sain,
  bond: coldBond,
  aggressorBerserk: false,
});
assert(hitAvail.find((o) => o.id === 'defend')?.available, 'defend on');
assert(hitAvail.find((o) => o.id === 'struggle')?.available, 'struggle on');
const hitCounts = countKinds(hitHigh, coldBond, 80, 42);
const contest =
  (hitCounts.defend ?? 0) +
  (hitCounts.struggle ?? 0) +
  (hitCounts.attack ?? 0);
assert(contest > (hitCounts.accommodate ?? 0), `contest ${JSON.stringify(hitCounts)}`);
console.log('hit high-will', hitCounts);

console.log('— trusted + low will vs touch leans accommodate —');
const touchLow = telegraph('touch', 0.2);
const touchCounts = countKinds(touchLow, trustedBond, 80, 99);
assert(
  (touchCounts.accommodate ?? 0) >= (touchCounts.struggle ?? 0),
  `trusted yield ${JSON.stringify(touchCounts)}`
);
console.log('touch trusted low-will', touchCounts);

console.log('— penetrate resist is in the pool when will high —');
const pen = telegraph('penetrate', 0.9);
const penAvail = listVictimOptionAvailability({
  session: pen,
  victim: sain,
  bond: coldBond,
  aggressorBerserk: false,
});
assert(penAvail.find((o) => o.id === 'resist')?.available, 'resist vs pen');
const penCounts = countKinds(pen, coldBond, 100, 7);
assert((penCounts.resist ?? 0) > 5, `resist appears ${JSON.stringify(penCounts)}`);
console.log('penetrate high-will', penCounts);

console.log('— struggle pick carries simulated hits —');
let sawStruggle: NpcVictimCombatLewdPick | null = null;
let s = 1234;
const rng = () => {
  s = (s * 1664525 + 1013904223) >>> 0;
  return (s >>> 0) / 0xffffffff;
};
for (let i = 0; i < 40; i++) {
  const pick = pickNpcVictimCombatLewdResponse({
    session: hitHigh,
    victim: sain,
    aggressor: amb,
    bond: coldBond,
    aggressorBerserk: false,
    rng,
  });
  if (pick.kind === 'struggle') {
    sawStruggle = pick;
    break;
  }
}
assert(sawStruggle && sawStruggle.kind === 'struggle', 'got struggle');
if (sawStruggle?.kind === 'struggle') {
  assert(sawStruggle.totalBeats >= 3, 'beats');
  assert(
    sawStruggle.hitCount >= 0 && sawStruggle.hitCount <= sawStruggle.totalBeats,
    'hits in range'
  );
}

console.log('smokeCombatLewdNpcVictim OK');

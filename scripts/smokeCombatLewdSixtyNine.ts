/**
 * Smoke: supine sixty-nine stance + approach packs (M→F, F→F, F→M).
 * Run: npx tsx scripts/smokeCombatLewdSixtyNine.ts
 */
import {
  approachIntentAsBeatIntent,
  expandCombatApproachStyle,
  listCombatApproachStyles,
} from '../src/data/combat/combatLewdApproaches.ts';
import {
  listAggressorStancesForPair,
  stanceAllows,
} from '../src/data/combat/combatLewdAggressorStances.ts';
import type { CombatLewdPendingIntent } from '../src/data/combat/combatLewdActions.ts';
import {
  aggressorIntentToAppetiteId,
  victimIntentToAppetiteId,
} from '../src/utils/lewd/sexualAppetites.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

assert(stanceAllows('supineSixtyNine', 'oralGive'), 'stance oralGive');
assert(stanceAllows('supineSixtyNine', 'oralTake'), 'stance oralTake');

for (const pair of [
  { a: 'M' as const, v: 'F' as const, prefix: 'sn_mf_' },
  { a: 'F' as const, v: 'F' as const, prefix: 'sn_ff_' },
  { a: 'F' as const, v: 'M' as const, prefix: 'sn_fm_' },
]) {
  const stances = listAggressorStancesForPair({
    victimIntent: 'pinSupine',
    aggressorSex: pair.a,
    victimSex: pair.v,
  }).map((s) => s.id);
  assert(
    stances.includes('supineSixtyNine'),
    `${pair.a}→${pair.v} stance listed`
  );

  const styles = listCombatApproachStyles({
    stanceId: 'supineSixtyNine',
    aggressorSex: pair.a,
    victimSex: pair.v,
  });
  assert(styles.length >= 4, `${pair.a}→${pair.v} style pack size`);
  assert(
    styles.every((s) => s.primaryFamily === 'sixtyNine'),
    `${pair.a}→${pair.v} primaryFamily`
  );
  assert(
    styles.every((s) => s.id.startsWith(pair.prefix)),
    `${pair.a}→${pair.v} id prefix`
  );
  assert(
    styles.some((s) => s.tags.includes('cruel')),
    `${pair.a}→${pair.v} cruel variant`
  );
  assert(
    styles.some((s) => s.tags.includes('mutualOral') || s.tags.includes('hungry')),
    `${pair.a}→${pair.v} mutual/hungry`
  );
}

// Cross-sex filter: M→F must not see FF/FM rows
const mf = listCombatApproachStyles({
  stanceId: 'supineSixtyNine',
  aggressorSex: 'M',
  victimSex: 'F',
});
assert(!mf.some((s) => s.id.startsWith('sn_ff_')), 'mf excludes ff');
assert(!mf.some((s) => s.id.startsWith('sn_fm_')), 'mf excludes fm');

const beatIntent: Extract<CombatLewdPendingIntent, { family: 'approach' }> = {
  family: 'approach',
  styleId: 'sn_mf_mutual_eager',
  label: 'Mutual eager',
  intensity: 6,
  durationSeconds: 4,
  costSeconds: 4,
};
const beat = approachIntentAsBeatIntent(beatIntent);
assert(
  beat.family === 'penetrate' && beat.mode === 'oralGive',
  '69 beat → oralGive'
);

const expanded = expandCombatApproachStyle({
  styleId: 'sn_ff_clit_focus',
  intensity: 6,
});
assert(expanded && expanded.channels.length >= 2, 'expand ff 69 channels');

const fmIntent: Extract<CombatLewdPendingIntent, { family: 'approach' }> = {
  family: 'approach',
  styleId: 'sn_fm_mutual_eager',
  label: 'Mutual eager (FM)',
  intensity: 6,
  durationSeconds: 4,
  costSeconds: 4,
};
assert(
  aggressorIntentToAppetiteId(fmIntent, 'F', 'M') === 'fellatioGive',
  'fm aggressor appetite fellatioGive'
);
assert(
  victimIntentToAppetiteId(fmIntent, 'F', 'M') === 'fellatioReceive',
  'fm victim appetite fellatioReceive'
);
assert(
  aggressorIntentToAppetiteId(beatIntent, 'M', 'F') === 'cunnilingusGive',
  'mf aggressor cunnilingusGive'
);
assert(
  victimIntentToAppetiteId(beatIntent, 'M', 'F') === 'cunnilingusReceive',
  'mf victim cunnilingusReceive'
);

console.log('smokeCombatLewdSixtyNine: ok', {
  mf: mf.length,
  ff: listCombatApproachStyles({
    stanceId: 'supineSixtyNine',
    aggressorSex: 'F',
    victimSex: 'F',
  }).length,
  fm: listCombatApproachStyles({
    stanceId: 'supineSixtyNine',
    aggressorSex: 'F',
    victimSex: 'M',
  }).length,
});

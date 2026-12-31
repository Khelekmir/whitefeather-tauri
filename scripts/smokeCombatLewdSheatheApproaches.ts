/**
 * Smoke: F→M sheathe approach pack on supineMountFacing.
 * Run: npx tsx scripts/smokeCombatLewdSheatheApproaches.ts
 */
import {
  approachIntentAsBeatIntent,
  expandCombatApproachStyle,
  listCombatApproachStyles,
} from '../src/data/combat/combatLewdApproaches.ts';
import { defaultAggressorStance } from '../src/data/combat/combatLewdAggressorStances.ts';
import type { CombatLewdPendingIntent } from '../src/data/combat/combatLewdActions.ts';
import {
  aggressorIntentToAppetiteId,
  victimIntentToAppetiteId,
} from '../src/utils/lewd/sexualAppetites.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

assert(
  defaultAggressorStance({
    victimIntent: 'pinSupine',
    aggressorSex: 'F',
    victimSex: 'M',
  }) === 'supineMountFacing',
  'F→M seeds mount facing'
);

const styles = listCombatApproachStyles({
  stanceId: 'supineMountFacing',
  aggressorSex: 'F',
  victimSex: 'M',
});
assert(styles.length >= 8, `sheathe pack size got ${styles.length}`);
assert(
  styles.every((s) => s.aggressorSex === 'F' && s.victimSex === 'M'),
  'F→M gate'
);
assert(
  styles.every((s) => s.penetrateMode === 'sheathe'),
  'all sheathe mode'
);
assert(
  styles.some((s) => s.id === 'sheathe_steady_ride'),
  'steady ride'
);
assert(styles.some((s) => s.id === 'sheathe_grind_kiss'), 'grind kiss');
assert(styles.some((s) => s.id === 'sheathe_cruel_hard'), 'cruel hard');
assert(styles.some((s) => s.id === 'sheathe_anal_ride'), 'anal sheathe');
assert(styles.some((s) => s.id === 'sheathe_anal_cruel'), 'anal cruel');
assert(
  styles.filter((s) => s.tags.includes('rearOnly')).length >= 2,
  'anal variants'
);
assert(styles.some((s) => s.tags.includes('cruel')), 'cruel variant');

// Sex filter: M aggressor must not see sheathe rows on mount facing
const mfWrong = listCombatApproachStyles({
  stanceId: 'supineMountFacing',
  aggressorSex: 'M',
  victimSex: 'F',
});
assert(mfWrong.length === 0, 'M cannot use mount facing sheathe list');

const intent: Extract<CombatLewdPendingIntent, { family: 'approach' }> = {
  family: 'approach',
  styleId: 'sheathe_steady_ride',
  label: 'Steady ride',
  intensity: 7,
  durationSeconds: 5,
  costSeconds: 5,
};
const beat = approachIntentAsBeatIntent(intent);
assert(
  beat.family === 'penetrate' && beat.mode === 'sheathe',
  'beat → sheathe'
);
assert(
  aggressorIntentToAppetiteId(intent, 'F', 'M') === 'sheathe',
  'aggressor sheathe appetite'
);
assert(
  victimIntentToAppetiteId(intent, 'F', 'M') === 'sheathe',
  'victim sheathe appetite'
);

const analIntent: Extract<CombatLewdPendingIntent, { family: 'approach' }> = {
  family: 'approach',
  styleId: 'sheathe_anal_ride',
  label: 'Anal sheathe',
  intensity: 6,
  durationSeconds: 4,
  costSeconds: 4,
};
assert(
  aggressorIntentToAppetiteId(analIntent, 'F', 'M') === 'anal',
  'anal sheathe → anal appetite'
);

const expanded = expandCombatApproachStyle({
  styleId: 'sheathe_grind_kiss',
  intensity: 6,
});
assert(expanded && expanded.channels.length >= 2, 'expand grind+kiss channels');

console.log('smokeCombatLewdSheatheApproaches: ok', {
  count: styles.length,
  ids: styles.map((s) => s.id),
});

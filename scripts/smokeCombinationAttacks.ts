/**
 * Smoke: combination attacks expand into multi-aim QTEs on one clock.
 * Run: npx tsx scripts/smokeCombinationAttacks.ts
 */
import {
  COMBINATION_ATTACKS,
  COMBO_STRIKE_SEPARATION_SECONDS,
  combinationPrimaryAim,
  getCombinationAttack,
  listCombinationAttacksForUnit,
} from '../src/data/combat/combinationAttacks.ts';
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import {
  buildComboLabBeats,
  buildEncounterQteBeats,
} from '../src/utils/combat/buildEncounterQteBeats.ts';
import { buildEncounterSchedule } from '../src/utils/combat/combatEncounterSchedule.ts';
import { fighterAttackPeriod } from '../src/utils/combat/fighterEncounterPeriod.ts';
import { AIM_TARGET_LINE } from '../src/data/combat/fightingStyles.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}

const attackWindow = {
  durationMs: 1200,
  startScale: 2.75,
  endScale: 0.55,
  critBand: 0.04,
  hitBand: 0.12,
  rotationDegrees: 90,
};

console.log('— catalog —');
const sainCombo = COMBINATION_ATTACKS.sainDoubleAttack;
assert(sainCombo.strikes.length === 2, 'Sain double = 2 strikes');
assert(
  sainCombo.strikes.every((s) => s.aim === 'chest'),
  'Sain both chest'
);
assert(
  sainCombo.strikes[1]!.delaySeconds === COMBO_STRIKE_SEPARATION_SECONDS,
  'Sain second at 0.5s'
);
const kentCombo = COMBINATION_ATTACKS.kentWideSlash;
assert(kentCombo.strikes.length === 3, 'Kent wide = 3');
assert(kentCombo.strikes[0]!.aim === 'armLeft', 'Kent first left arm');
assert(kentCombo.strikes[1]!.aim === 'armRight', 'Kent second right arm');
assert(kentCombo.strikes[2]!.aim === 'chest', 'Kent third chest');
assert(
  kentCombo.strikes[1]!.delaySeconds === 0.5 &&
    kentCombo.strikes[2]!.delaySeconds === 1.0,
  'Kent delays 0.5 / 1.0'
);
console.log(
  `  ${sainCombo.label}: ${sainCombo.strikes.map((s) => s.aim).join(' → ')}`
);
console.log(
  `  ${kentCombo.label}: ${kentCombo.strikes.map((s) => `${s.aim}@${s.delaySeconds}`).join(' → ')}`
);

console.log('— unit gating —');
assert(
  listCombinationAttacksForUnit('unit_sain').some(
    (c) => c.id === 'sainDoubleAttack'
  ),
  'Sain gets Double Attack'
);
assert(
  listCombinationAttacksForUnit('unit_kent').some(
    (c) => c.id === 'kentWideSlash'
  ),
  'Kent gets Wide Slash'
);
assert(
  listCombinationAttacksForUnit('unit_amberyl').length === 0,
  'Amberyl has no combos'
);
assert(
  listCombinationAttacksForUnit('unit_sain').every(
    (c) => c.id !== 'kentWideSlash'
  ),
  'Sain cannot select Kent combo'
);

console.log('— lab combo beats (same clock, staggered) —');
const lab = buildComboLabBeats({
  combo: sainCombo,
  attackWindow,
  npcDefenseZones: { dodge: 0.2, parry: 0.1 },
});
assert(lab.length === 2, `lab beats ${lab.length}`);
assert(lab[0]!.startAtMs === 0, 'first opens at 0');
assert(lab[1]!.startAtMs === 500, 'second opens at 500ms');
assert(
  Math.abs(lab[1]!.landTime - lab[0]!.landTime - 0.5) < 1e-9,
  'lands 0.5s apart'
);
assert(lab.every((b) => b.comboId === 'sainDoubleAttack'), 'combo id');
assert(lab[0]!.comboStrikeIndex === 0 && lab[1]!.comboStrikeIndex === 1, 'idx');
assert(lab.every((b) => b.aim === 'chest'), 'lab aims chest');
console.log(
  `  lab Sain: startAtMs [${lab.map((b) => b.startAtMs).join(', ')}] land [${lab
    .map((b) => b.landTime.toFixed(2))
    .join(', ')}]`
);

const labKent = buildComboLabBeats({
  combo: kentCombo,
  attackWindow,
  npcDefenseZones: { dodge: 0.2, parry: 0.1 },
});
assert(labKent.length === 3, 'kent lab 3');
assert(
  labKent.map((b) => b.aim).join(',') === 'armLeft,armRight,chest',
  'kent aims'
);
assert(
  labKent.map((b) => b.startAtMs).join(',') === '0,500,1000',
  'kent starts'
);
console.log(
  `  lab Kent: aims ${labKent.map((b) => b.aim).join(' → ')} · startAtMs [${labKent
    .map((b) => b.startAtMs)
    .join(', ')}]`
);

console.log('— encounter expansion (Sain Player vs Amberyl) —');
const left = fighter('unit_sain');
const right = fighter('unit_amberyl');
const att = fighterAttackPeriod(left, 'attacker');
const def = fighterAttackPeriod(right, 'defender');
console.log(`  Sain P_att=${att.period.toFixed(2)}s`);
const schedule = buildEncounterSchedule({
  remainingSeconds: 10,
  attackerPeriod: att.period,
  defenderPeriod: def.period,
});
const attackerLands = schedule.events.filter((e) => e.side === 'attacker');
const built = buildEncounterQteBeats({
  schedule,
  attacker: left,
  defender: right,
  aim: 'groin', // ignored when combo selected
  attackWindow,
  combinationAttackId: 'sainDoubleAttack',
});
assert(built.combination?.id === 'sainDoubleAttack', 'combo attached');
const attackBeats = built.beats.filter((b) => b.kind === 'attack');
assert(
  attackBeats.length === attackerLands.length * 2,
  `expected ${attackerLands.length * 2} attack beats, got ${attackBeats.length}`
);
assert(
  attackBeats.every((b) => b.aim === 'chest'),
  'encounter combo ignores lab groin'
);
assert(
  combinationPrimaryAim(built.combination!) === 'chest',
  'primary chest'
);
// First swing’s two lands ~0.5 apart
const swing0 = attackBeats.filter((b) => b.swingIndex === 0);
assert(swing0.length === 2, 'swing0 has 2');
assert(
  Math.abs(swing0[1]!.landTime - swing0[0]!.landTime - 0.5) < 1e-6,
  'swing0 separation'
);
console.log(
  `  ${attackerLands.length} parent lands → ${attackBeats.length} combo QTEs; swing0 lands [${swing0
    .map((b) => b.landTime.toFixed(2))
    .join(', ')}]`
);

console.log('— Kent encounter wide slash —');
const kent = fighter('unit_kent');
const npc = fighter('unit_brigand');
const kentP = fighterAttackPeriod(kent, 'attacker');
const npcP = fighterAttackPeriod(npc, 'defender');
const kentSched = buildEncounterSchedule({
  remainingSeconds: 10,
  attackerPeriod: kentP.period,
  defenderPeriod: npcP.period,
});
const kentBuilt = buildEncounterQteBeats({
  schedule: kentSched,
  attacker: kent,
  defender: npc,
  aim: 'head',
  attackWindow,
  combinationAttackId: 'kentWideSlash',
});
const kentAttacks = kentBuilt.beats.filter((b) => b.kind === 'attack');
const kentParents = kentSched.events.filter((e) => e.side === 'attacker').length;
assert(
  kentAttacks.length === kentParents * 3,
  `Kent ${kentParents}*3=${kentParents * 3}, got ${kentAttacks.length}`
);
const k0 = kentAttacks.filter((b) => b.swingIndex === 0);
assert(
  k0.map((b) => b.aim).join(',') === 'armLeft,armRight,chest',
  'kent swing0 aims'
);
void AIM_TARGET_LINE;
void getCombinationAttack;
console.log(
  `  Kent P=${kentP.period.toFixed(2)}s · ${kentParents} lands → ${kentAttacks.length} QTEs · first trio ${k0
    .map((b) => `${b.aim}@${b.landTime.toFixed(2)}`)
    .join(', ')}`
);

console.log('\nOK smokeCombinationAttacks');

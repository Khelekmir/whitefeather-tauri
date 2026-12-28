/**
 * Smoke: structured encounter swings → third-person prose.
 * Run: npx tsx scripts/smokeEncounterNarrative.ts
 */
import {
  beginEncounterNarrativeSession,
  composeEncounterNarrative,
  damageBandFromPercent,
  recordEncounterSwing,
  type EncounterNarrativeSwing,
} from '../src/utils/combat/encounterNarrative.ts';
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById };
}

const player = fighter('unit_amberyl');
const npc = fighter('unit_sain');
const session = beginEncounterNarrativeSession({
  player,
  npc,
  playerAttackMode: 'slash',
  npcAttackMode: 'thrust',
  remainingSeconds: 10,
});

const swings: EncounterNarrativeSwing[] = [
  {
    attackerSide: 'player',
    swingIndex: 0,
    aim: 'armRight',
    attackMode: 'slash',
    weaponName: session.playerWeaponName,
    outcome: 'hit',
    bodypart: 'upperArmRight',
    damagePercent: 0.05,
    damageBand: damageBandFromPercent(0.05),
  },
  {
    attackerSide: 'player',
    swingIndex: 1,
    aim: 'chest',
    attackMode: 'slash',
    weaponName: session.playerWeaponName,
    outcome: 'miss',
  },
  {
    attackerSide: 'player',
    swingIndex: 2,
    aim: 'chest',
    attackMode: 'slash',
    weaponName: session.playerWeaponName,
    outcome: 'dodged',
  },
  {
    attackerSide: 'npc',
    swingIndex: 0,
    aim: 'legLeft',
    attackMode: 'thrust',
    weaponName: session.npcWeaponName,
    outcome: 'hit',
    bodypart: 'thighLeft',
    damagePercent: 0.12,
    damageBand: damageBandFromPercent(0.12),
  },
];

for (const s of swings) recordEncounterSwing(session, s);

const prose = composeEncounterNarrative(session);
console.log(prose);
assert(/Amberyl/.test(prose), 'names Amberyl');
assert(/Sain/.test(prose), 'names Sain');
assert(/slashed/.test(prose), 'slash verb');
assert(/three times|3 times/.test(prose) || /thrice/.test(prose) || /3 times/.test(prose) || /three times/.test(prose), 'player swing count');
assert(/mistimed/.test(prose), 'miss clause');
assert(/dodged/.test(prose), 'dodge clause');
assert(/leg|thigh/i.test(prose), 'counter wound locus');

session.aborted = true;
session.abortReason = 'stopped from lab';
const aborted = composeEncounterNarrative(session);
assert(/cut short/.test(aborted), 'abort note');

console.log('smokeEncounterNarrative OK');

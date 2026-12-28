/**
 * Compare Amberyl vs Lyn attack period + QTE collapse factors.
 * Run: npx tsx scripts/cmpAmberylLynPeriod.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import {
  baseDurationMsFromAttackPeriod,
  scaleRhythmWindowFromCompetence,
} from '../src/utils/combat/attackRhythm.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';
import { encounterStatMult } from '../src/utils/combat/encounterCadence.ts';
import { fighterAttackPeriod } from '../src/utils/combat/fighterEncounterPeriod.ts';
import { calcRhythmCompetence } from '../src/utils/combat/rhythmCompetence.ts';
import { evaluateStanceMatchupFromSkills } from '../src/utils/combat/calcStanceMatchup.ts';

function fighter(id: string) {
  return {
    unit: structuredClone(getDetailedCharacter(id)),
    itemsById: structuredClone(getCombatCastInventory(id).items),
  };
}

for (const id of ['unit_amberyl', 'unit_lyn'] as const) {
  const f = fighter(id);
  const base = f.unit.combatStats.base;
  const pAtt = fighterAttackPeriod(f, 'attacker');
  const mainId = f.unit.equipment.mainhand;
  const main = mainId ? f.itemsById[mainId] : null;
  const wt = main?.weaponType ?? 'unequipped';
  const strike = f.unit.combatStats.currentStance.strike;
  const competence = calcRhythmCompetence(f.unit, wt, strike, {
    itemsById: f.itemsById,
  });
  const m = evaluateStanceMatchupFromSkills(
    strike,
    'coverMid',
    f.unit.combatStats.stanceSkill,
    f.unit.combatStats.stanceSkill,
    wt
  );
  const win = scaleRhythmWindowFromCompetence(m.windowFactor, competence, {
    attackPeriodSeconds: pAtt.period,
  });
  const baseMs = baseDurationMsFromAttackPeriod(pAtt.period);
  const Comp = COMBAT_TUNING.rhythm.competence;
  const wf = m.windowFactor;
  const stanceSpeed = 1 + (1 - Math.min(1, wf)) * 0.35;
  const untrainedHaste =
    1 + (1 - Math.min(1, competence.competence)) * Comp.untrainedHaste;
  const speedEase = 1 + competence.speedFactor * Comp.speedEase;
  const rawStat = encounterStatMult(base.speed, base.reflex, 'attacker');

  console.log(`\n==== ${f.unit.name} (${wt}) ====`);
  console.log(
    `SPD ${base.speed}  REF ${base.reflex}  SKL ${base.skill}  LCK ${base.luck}`
  );
  console.log(
    `Period chain: base ${pAtt.basePeriod} × stat ${pAtt.statMult} × cond ${pAtt.conditionMult} × wt ${pAtt.weightMult} → P=${pAtt.period}s`
  );
  console.log(
    `  (attacker statMult from SPD/REF weights ${COMBAT_TUNING.encounter.attacker.speedWeight}/${COMBAT_TUNING.encounter.attacker.reflexWeight}, pivot ${COMBAT_TUNING.encounter.statPivot}; raw encounterStatMult=${rawStat})`
  );
  console.log(
    `Competence ${competence.competence.toFixed(3)}  speedFactor ${competence.speedFactor.toFixed(3)}  luckFactor ${competence.luckFactor.toFixed(3)}`
  );
  console.log(
    `Matchup wf ${wf.toFixed(3)} → stanceSpeed ${stanceSpeed.toFixed(3)}  untrainedHaste ${untrainedHaste.toFixed(3)}  speedEase ${speedEase.toFixed(3)}`
  );
  console.log(
    `QTE: baseFromP ${baseMs}ms → duration ${win.durationMs}ms (${(((win.durationMs / baseMs) - 1) * 100).toFixed(1)}% vs period base)`
  );
}

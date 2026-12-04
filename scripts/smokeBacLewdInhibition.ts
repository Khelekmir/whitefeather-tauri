/**
 * BAC → recipient intimacy-budget inhibition credit.
 *
 * Usage: npx tsx scripts/smokeBacLewdInhibition.ts
 */

import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import {
  alcoholInhibitionBreakdown,
  alcoholInhibitionBudgetCredit,
} from '../src/utils/lewd/bacLewdInhibition.ts';
import {
  bondFromEdge,
  intimacyAllowedForAct,
  intimacyBudgetFromBond,
  type BondSnapshot,
} from '../src/utils/lewd/intimacyBond.ts';
import { LEWD_TUNING as T } from '../src/utils/lewd/lewdTuning.ts';
import { intoxicationStageFromBac } from '../src/utils/social/bloodAlcohol.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';

function withBac(unit: DetailedUnit, bac: number): DetailedUnit {
  const BAC = Math.max(0, bac);
  return {
    ...unit,
    socialStats: {
      ...unit.socialStats,
      dynamic: {
        ...unit.socialStats.dynamic,
        BAC,
        peakBAC: Math.max(unit.socialStats.dynamic.peakBAC ?? 0, BAC),
        intoxicationStage: intoxicationStageFromBac(BAC),
      },
    },
  };
}

function warmBond(): BondSnapshot {
  return {
    trust: 68,
    affection: 70,
    desire: 28,
    familiarity: 50,
    respect: 62,
    warmth: 35,
    desireHeat: 12,
    hurt: 0,
    irritation: 0,
    suspicion: 0,
    guilt: 0,
  };
}

/** Representative act needs (req × 0.95), from intimacy ladder smoke. */
const ACTS = [
  { id: 'kiss_lips', need: 31 },
  { id: 'palm_breast', need: 28 },
  { id: 'stroke_mons', need: 81 },
] as const;

function row(
  label: string,
  unit: DetailedUnit,
  bond: BondSnapshot,
  bac: number
): void {
  const u = withBac(unit, bac);
  const br = alcoholInhibitionBreakdown(u);
  const budget = intimacyBudgetFromBond(bond, 0, 0, br.credit);
  const gates = ACTS.map((a) => {
    const ok = intimacyAllowedForAct(bond, a.need / T.bond.requirementScale, 0, 0, br.credit);
    return `${ok ? 'OK' : 'NO'} ${a.id}`;
  }).join(' · ');
  console.log(
    `  ${label.padEnd(28)} BAC=${br.bac.toFixed(3)} (${u.socialStats.dynamic.intoxicationStage}) credit=+${br.credit.toFixed(1)} (raw01=${br.raw01.toFixed(2)} temper×${br.temperamentMult.toFixed(2)}) budget=${budget.toFixed(1)} | ${gates}`
  );
}

function main(): void {
  const amberyl = getDetailedCharacter('unit_amberyl')!;
  const florina = getDetailedCharacter('unit_florina')!;
  const sain = getDetailedCharacter('unit_sain')!;
  const kent = getDetailedCharacter('unit_kent')!;
  const bond = warmBond();

  console.log('=== BAC lewd inhibition smoke (warm bond, Desire 28) ===\n');
  console.log(
    `Tuning: maxCredit=${T.bond.alcoholInhibition.maxCredit} curveK=${T.bond.alcoholInhibition.curveK}`
  );
  console.log(
    `Warm sober budget (no BAC): ${intimacyBudgetFromBond(bond, 0, 0, 0).toFixed(1)} — kiss/breast need ~28–31; mons ~81\n`
  );

  for (const [name, unit] of [
    ['Amberyl', amberyl],
    ['Florina', florina],
    ['Sain', sain],
    ['Kent', kent],
  ] as const) {
    const s = unit.lewdStats.static;
    console.log(
      `${name} onset=${s.alcoholInhibitionOnsetBac} gain=${s.alcoholInhibitionGain} temper=${unit.socialStats.static.temperament}`
    );
    for (const bac of [0, 0.03, 0.06, 0.1, 0.18]) {
      row(`  @${bac}`, unit, bond, bac);
    }
    console.log('');
  }

  // Sanity: credit 0 below onset
  const a = withBac(amberyl, 0.04);
  const below = alcoholInhibitionBudgetCredit(a);
  console.log(
    `Amberyl BAC 0.040 (< onset ${amberyl.lewdStats.static.alcoholInhibitionOnsetBac}): credit=${below.toFixed(2)} (expect ~0)`
  );

  // Default edge bondFromEdge null still works
  const empty = bondFromEdge(null);
  console.log(
    `Null-edge budget + drunk Amberyl credit: ${intimacyBudgetFromBond(empty, 0, 0, alcoholInhibitionBudgetCredit(withBac(amberyl, 0.1))).toFixed(1)}`
  );

  console.log('\nDone.');
}

main();

/**
 * Perceived physical attraction: face/hair absolute + preference-matched body
 * + gendered height bands. Clothing `allure` is separate (deferred).
 *
 * Usage: npx tsx scripts/smokePhysicalAttraction.ts
 */

import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import {
  heightMatch01,
  physicalAttractionBreakdown,
  physicalAttractionHeatMult,
  physicalAttractionPushMult,
  preferenceMatch01,
} from '../src/utils/lewd/physicalAttraction.ts';
import { resolveBeatEffects } from '../src/utils/social/resolveBeatEffects.ts';
import {
  ensureBidirectional,
  setLongTerm,
  setShortTerm,
  type RelationshipGraph,
} from '../src/utils/social/relationshipState.ts';

function fmt(n: number, d = 2): string {
  return n.toFixed(d);
}

function printPair(label: string, observerId: string, targetId: string): void {
  const observer = getDetailedCharacter(observerId)!;
  const target = getDetailedCharacter(targetId)!;
  const b = physicalAttractionBreakdown(observer, target);
  const dH = target.height - observer.height;
  console.log(
    `${label.padEnd(28)} score=${fmt(b.score, 1)}  face=${fmt(b.face01 * 10, 1)}  hair=${fmt(b.hair01 * 10, 1)}  body=${fmt(b.body01 * 10, 1)}  ht=${fmt(b.height01 * 10, 1)}  (Δh=${dH >= 0 ? '+' : ''}${dH}")  heat×${fmt(physicalAttractionHeatMult(observer, target), 3)}  push×${fmt(physicalAttractionPushMult(observer, target), 3)}`
  );
}

function main(): void {
  const lyn = getDetailedCharacter('unit_lyn')!;
  const florina = getDetailedCharacter('unit_florina')!;
  const kent = getDetailedCharacter('unit_kent')!;
  const dorcas = getDetailedCharacter('unit_dorcas')!;
  const wil = getDetailedCharacter('unit_wil')!;
  const sain = getDetailedCharacter('unit_sain')!;
  const amberyl = getDetailedCharacter('unit_amberyl')!;
  const serra = getDetailedCharacter('unit_serra')!;

  console.log('=== Physical attraction smoke ===\n');
  console.log('Heights (in):');
  for (const u of [lyn, florina, serra, amberyl, wil, kent, sain, dorcas]) {
    const a = u.lewdStats.static.appearance;
    console.log(
      `  ${u.name.padEnd(10)} ${u.height}"  face=${a?.faceBeauty ?? 5}  hairL=${a?.hairLength ?? 5}  breast=${a?.breastSize ?? 5}  shoulder=${a?.shoulderChestWidth ?? 5}  fit=${a?.fitness ?? 5}`
    );
  }

  console.log('\n--- M observer → F targets (Kent prefers shorter by ~4") ---');
  printPair('Kent → Lyn', 'unit_kent', 'unit_lyn');
  printPair('Kent → Florina', 'unit_kent', 'unit_florina');
  printPair('Kent → Serra', 'unit_kent', 'unit_serra');
  printPair('Kent → Amberyl', 'unit_kent', 'unit_amberyl');
  printPair('Dorcas → Lyn', 'unit_dorcas', 'unit_lyn');
  printPair('Dorcas → Florina', 'unit_dorcas', 'unit_florina');

  console.log('\n--- F observer → M targets (Lyn prefers taller by ~4") ---');
  printPair('Lyn → Wil', 'unit_lyn', 'unit_wil');
  printPair('Lyn → Kent', 'unit_lyn', 'unit_kent');
  printPair('Lyn → Sain', 'unit_lyn', 'unit_sain');
  printPair('Lyn → Dorcas', 'unit_lyn', 'unit_dorcas');
  printPair('Florina → Kent', 'unit_florina', 'unit_kent');
  printPair('Florina → Dorcas', 'unit_florina', 'unit_dorcas');

  console.log('\n--- Height match isolation ---');
  for (const [oId, tId] of [
    ['unit_kent', 'unit_lyn'],
    ['unit_kent', 'unit_florina'],
    ['unit_kent', 'unit_serra'],
    ['unit_lyn', 'unit_wil'],
    ['unit_lyn', 'unit_dorcas'],
    ['unit_florina', 'unit_kent'],
  ] as const) {
    const o = getDetailedCharacter(oId)!;
    const t = getDetailedCharacter(tId)!;
    const d = t.height - o.height;
    console.log(
      `  ${o.name}→${t.name}: Δh=${d >= 0 ? '+' : ''}${d}"  heightMatch=${fmt(heightMatch01(o, t), 3)}`
    );
  }

  console.log('\n--- Preference match samples (Kent prefs vs Lyn / Florina body) ---');
  const kPrefs = kent.lewdStats.static.attractionPrefs!;
  const sharp = kPrefs.preferenceSharpness ?? 2.2;
  for (const u of [lyn, florina]) {
    const a = u.lewdStats.static.appearance!;
    console.log(
      `  ${u.name}: breast=${fmt(preferenceMatch01(a.breastSize, kPrefs.preferredBreastSize, sharp))}  hip=${fmt(preferenceMatch01(a.hipWidth, kPrefs.preferredHipWidth, sharp))}  hairLen=${fmt(preferenceMatch01(a.hairLength, kPrefs.preferredHairLength, sharp))}`
    );
  }

  // Social bathe: Kent→Lyn vs Kent→Florina desireHeat (beauty should lift Lyn)
  let g: RelationshipGraph = {};
  g = ensureBidirectional(g, kent, lyn);
  g = ensureBidirectional(g, kent, florina);
  g = setLongTerm(g, kent, lyn, 'trust', 60);
  g = setLongTerm(g, kent, lyn, 'affection', 55);
  g = setLongTerm(g, kent, lyn, 'familiarity', 40);
  g = setShortTerm(g, kent, lyn, 'warmth', 20);
  g = setLongTerm(g, kent, florina, 'trust', 60);
  g = setLongTerm(g, kent, florina, 'affection', 55);
  g = setLongTerm(g, kent, florina, 'familiarity', 40);
  g = setShortTerm(g, kent, florina, 'warmth', 20);

  const towardLyn = resolveBeatEffects({
    taskId: 'bathe_together',
    primary: kent,
    partner: lyn,
    relationships: g,
  });
  const towardFlorina = resolveBeatEffects({
    taskId: 'bathe_together',
    primary: kent,
    partner: florina,
    relationships: g,
  });

  const heat = (
    beat: typeof towardLyn,
    fromId: string,
    toId: string
  ): number =>
    [...beat.plan.continuous.shortTerm, ...beat.plan.completion.shortTerm]
      .filter((d) => d.id === 'desireHeat' && d.fromId === fromId && d.toId === toId)
      .reduce((s, d) => s + d.delta, 0);

  const kL = heat(towardLyn, kent.id, lyn.id);
  const kF = heat(towardFlorina, kent.id, florina.id);
  const lynScore = physicalAttractionBreakdown(kent, lyn).score;
  const floScore = physicalAttractionBreakdown(kent, florina).score;

  console.log(`\nKent desireHeat from bathe_together:`);
  console.log(
    `  → Lyn (phys ${fmt(lynScore, 1)}):     +${fmt(kL)}`
  );
  console.log(
    `  → Florina (phys ${fmt(floScore, 1)}): +${fmt(kF)}`
  );
  console.log(
    `  ratio Lyn/Florina: ${fmt(kL / Math.max(0.01, kF))} (expect >1 — Lyn face/hair)`
  );

  if (!(lynScore > floScore)) {
    console.error('FAIL: Kent should score Lyn above Florina (legendary face).');
    process.exitCode = 1;
  }
  if (!(kL > kF)) {
    console.error('FAIL: Kent bathe desireHeat toward Lyn should exceed Florina.');
    process.exitCode = 1;
  }
  // Ideal: F wants +4". Lyn→Kent (+3") closer than Lyn→Wil (+2").
  // (Dorcas +6" is equidistant from ideal as Wil +2" — |err|=2 either way.)
  const lynKentHt = heightMatch01(lyn, kent);
  const lynWilHt = heightMatch01(lyn, wil);
  if (!(lynKentHt > lynWilHt)) {
    console.error('FAIL: Lyn should height-match Kent (+3") above Wil (+2").');
    process.exitCode = 1;
  }
  // Kent→Serra (−5") closer to ideal −4" than Kent→Florina (−8").
  const kentSerraHt = heightMatch01(kent, serra);
  const kentFlorinaHt = heightMatch01(kent, florina);
  if (!(kentSerraHt > kentFlorinaHt)) {
    console.error('FAIL: Kent should height-match Serra (−5") above Florina (−8").');
    process.exitCode = 1;
  }
  // Florina→Kent (+8") closer to +4" than Florina→Dorcas (+11").
  const florinaKentHt = heightMatch01(florina, kent);
  const florinaDorcasHt = heightMatch01(florina, dorcas);
  if (!(florinaKentHt > florinaDorcasHt)) {
    console.error('FAIL: Florina should height-match Kent (+8") above Dorcas (+11").');
    process.exitCode = 1;
  }

  console.log(
    process.exitCode ? '\nDone with FAIL.' : '\nDone (assertions passed).'
  );
}

main();

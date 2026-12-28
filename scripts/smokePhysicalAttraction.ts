/**
 * Perceived physical attraction: face/hair absolute + preference-matched body
 * + per-character preferred height (fallback ±4" bands). Clothing allure deferred.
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
  prefsToward,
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
      `  ${u.name.padEnd(10)} ${u.height}"  face=${a?.faceBeauty ?? 5}  hairL=${a?.hairLength ?? 5}  breast=${a?.breastSize ?? 5}  hip=${a?.hipWidth ?? 5}  shoulder=${a?.shoulderChestWidth ?? 5}  fit=${a?.fitness ?? 5}`
    );
  }

  console.log('\n--- Headcanon / archetype pairs ---');
  printPair('Amberyl → Sain', 'unit_amberyl', 'unit_sain');
  printPair('Amberyl → Kent', 'unit_amberyl', 'unit_kent');
  printPair('Lyn → Kent', 'unit_lyn', 'unit_kent');
  printPair('Lyn → Sain', 'unit_lyn', 'unit_sain');
  printPair('Lyn → Florina', 'unit_lyn', 'unit_florina');
  printPair('Florina → Lyn', 'unit_florina', 'unit_lyn');
  printPair('Florina → Dorcas', 'unit_florina', 'unit_dorcas');
  printPair('Florina → Wil', 'unit_florina', 'unit_wil');
  printPair('Serra → Serra-frame*', 'unit_serra', 'unit_serra');

  console.log('\n--- M observer → F targets ---');
  printPair('Kent → Lyn', 'unit_kent', 'unit_lyn');
  printPair('Kent → Florina', 'unit_kent', 'unit_florina');
  printPair('Kent → Serra', 'unit_kent', 'unit_serra');
  printPair('Kent → Amberyl', 'unit_kent', 'unit_amberyl');

  console.log('\n--- Height match (authored preferredHeightIn) ---');
  for (const [oId, tId] of [
    ['unit_amberyl', 'unit_sain'],
    ['unit_lyn', 'unit_kent'],
    ['unit_lyn', 'unit_florina'],
    ['unit_florina', 'unit_lyn'],
    ['unit_florina', 'unit_dorcas'],
    ['unit_kent', 'unit_florina'],
  ] as const) {
    const o = getDetailedCharacter(oId)!;
    const t = getDetailedCharacter(tId)!;
    const pref = prefsToward(o, t.sex).preferredHeightIn;
    const d = t.height - o.height;
    console.log(
      `  ${o.name}→${t.name}: Δh=${d >= 0 ? '+' : ''}${d}"  prefHt=${pref ?? 'Δband'}  heightMatch=${fmt(heightMatch01(o, t), 3)}`
    );
  }

  console.log('\n--- Kent prefs vs Lyn / Florina body ---');
  const kPrefs = prefsToward(kent, 'F');
  const sharp = kPrefs.preferenceSharpness ?? 2.2;
  for (const u of [lyn, florina]) {
    const a = u.lewdStats.static.appearance!;
    console.log(
      `  ${u.name}: breast=${fmt(preferenceMatch01(a.breastSize, kPrefs.preferredBreastSize, sharp))}  hip=${fmt(preferenceMatch01(a.hipWidth, kPrefs.preferredHipWidth, sharp))}  hairLen=${fmt(preferenceMatch01(a.hairLength, kPrefs.preferredHairLength, sharp))}`
    );
  }

  // Social bathe: Kent→Lyn vs Kent→Florina desireHeat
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
  console.log(`  → Lyn (phys ${fmt(lynScore, 1)}):     +${fmt(kL)}`);
  console.log(`  → Florina (phys ${fmt(floScore, 1)}): +${fmt(kF)}`);
  console.log(
    `  ratio Lyn/Florina: ${fmt(kL / Math.max(0.01, kF))} (expect >1 — Lyn face/hair)`
  );

  // Assertions
  const ambSain = physicalAttractionBreakdown(amberyl, sain).score;
  const ambKent = physicalAttractionBreakdown(amberyl, kent).score;
  if (!(ambSain >= ambKent)) {
    console.error('FAIL: Amberyl should score Sain ≥ Kent (Sain-aligned prefs).');
    process.exitCode = 1;
  }

  // Body+height prefs favor Kent; absolute face can still lift Sain overall.
  const lynKentB = physicalAttractionBreakdown(lyn, kent);
  const lynSainB = physicalAttractionBreakdown(lyn, sain);
  if (!(lynKentB.body01 >= lynSainB.body01 && lynKentB.height01 >= lynSainB.height01)) {
    console.error('FAIL: Lyn body/height prefs should favor Kent over Sain.');
    process.exitCode = 1;
  }

  const floLynHt = heightMatch01(florina, lyn);
  if (floLynHt < 0.95) {
    console.error(
      `FAIL: Florina→Lyn height should be near-perfect (pref 67"); got ${floLynHt}`
    );
    process.exitCode = 1;
  }

  const lynFloBody = physicalAttractionBreakdown(lyn, florina);
  if (lynFloBody.body01 < 0.95) {
    console.error(
      `FAIL: Lyn→Florina body match should be near-perfect; got ${lynFloBody.body01}`
    );
    process.exitCode = 1;
  }

  const floLynBody = physicalAttractionBreakdown(florina, lyn);
  if (floLynBody.body01 < 0.95) {
    console.error(
      `FAIL: Florina→Lyn body match should be near-perfect; got ${floLynBody.body01}`
    );
    process.exitCode = 1;
  }

  // Florina prefers imposing: Dorcas (broad/tall) above Wil
  const floDorcas = physicalAttractionBreakdown(florina, dorcas).score;
  const floWil = physicalAttractionBreakdown(florina, wil).score;
  if (!(floDorcas > floWil)) {
    console.error('FAIL: Florina should score Dorcas (imposing) above Wil.');
    process.exitCode = 1;
  }

  if (florina.height > serra.height || florina.height > amberyl.height) {
    console.error('FAIL: Florina should be the shortest authored flyer/cast petite.');
    process.exitCode = 1;
  }

  if (!(lynScore > floScore)) {
    console.error('FAIL: Kent should score Lyn above Florina (legendary face).');
    process.exitCode = 1;
  }
  if (!(kL > kF)) {
    console.error('FAIL: Kent bathe desireHeat toward Lyn should exceed Florina.');
    process.exitCode = 1;
  }

  console.log(
    process.exitCode ? '\nDone with FAIL.' : '\nDone (assertions passed).'
  );
}

main();

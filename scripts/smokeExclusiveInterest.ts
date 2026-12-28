/**
 * Exclusive interest: universal heat cool + female sapphic/doctrine mitigators.
 *
 * Usage: npx tsx scripts/smokeExclusiveInterest.ts
 */

import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { buildCastRelationshipGraph } from '../src/data/social/castRelationshipSeeds.ts';
import { listDetailedCharacters } from '../src/data/detailedPlaceholderCharacters.ts';
import {
  applyExclusiveInterestOnAccrual,
  isRomanticCommitment,
  owedCommitmentStrength01,
} from '../src/utils/social/exclusiveInterest.ts';
import {
  getEdge,
  setLongTerm,
  setShortTerm,
} from '../src/utils/social/relationshipState.ts';
import { ST_TO_LT_CRYSTALLIZATION } from '../src/data/social/relationshipCrystallization.ts';
import type { LewdChannel } from '../src/utils/lewd/lewdChannels.ts';

function unitsMap() {
  const m: Record<string, ReturnType<typeof getDetailedCharacter>> = {};
  for (const u of listDetailedCharacters()) m[u.id] = u;
  return m as Record<string, NonNullable<ReturnType<typeof getDetailedCharacter>>>;
}

function kiss(): LewdChannel {
  return {
    actorPart: 'lips',
    actionId: 'kiss',
    targetPart: 'lips',
    intensity: 6,
  };
}

function shoulder(): LewdChannel {
  return {
    actorPart: 'handPalm',
    actionId: 'palmRub',
    targetPart: 'shoulder',
    intensity: 3,
  };
}

function main(): void {
  console.log('=== Exclusive interest smoke ===\n');

  const amberyl = getDetailedCharacter('unit_amberyl')!;
  const sain = getDetailedCharacter('unit_sain')!;
  const florina = getDetailedCharacter('unit_florina')!;
  const kent = getDetailedCharacter('unit_kent')!;
  const lyn = getDetailedCharacter('unit_lyn')!;
  const serra = getDetailedCharacter('unit_serra')!;
  const unitsById = unitsMap();

  let graph = buildCastRelationshipGraph(listDetailedCharacters());

  // Seed some heat toward Kent / Florina so cool is visible.
  graph = setShortTerm(graph, amberyl, kent, 'desireHeat', 40);
  graph = setShortTerm(graph, amberyl, florina, 'desireHeat', 25);

  const heatKent0 = getEdge(graph, amberyl.id, kent.id)!.shortTerm.desireHeat;
  const heatFlor0 = getEdge(graph, amberyl.id, florina.id)!.shortTerm.desireHeat;
  const trustKent0 = getEdge(graph, amberyl.id, kent.id)!.longTerm.trust;
  const guiltSain0 = getEdge(graph, amberyl.id, sain.id)?.shortTerm.guilt ?? 0;
  const guiltFlor0 = getEdge(graph, amberyl.id, florina.id)?.shortTerm.guilt ?? 0;

  console.log(
    `Commitment Amberyl→Sain: ${isRomanticCommitment(amberyl, sain, graph)}`
  );
  console.log(
    `Commitment Amberyl→Kent: ${isRomanticCommitment(amberyl, kent, graph)} (Desire12 Aff42 — expect false)`
  );
  console.log(
    `Commitment Amberyl→Florina: ${isRomanticCommitment(amberyl, florina, graph)} (no F recognition — expect false)`
  );
  console.log(
    `Commitment Florina→Lyn: ${isRomanticCommitment(florina, lyn, graph)} (Whitewing — expect true)`
  );
  console.log(
    `  stubs Lyn norm/doctrine=${lyn.lewdStats.static.sapphicSideNorm01}/${lyn.lewdStats.static.elimiteSexDoctrine01}`
  );
  console.log(
    `  stubs Serra norm/doctrine=${serra.lewdStats.static.sapphicSideNorm01}/${serra.lewdStats.static.elimiteSexDoctrine01}`
  );
  console.log(
    `  stubs Florina norm/doctrine=${florina.lewdStats.static.sapphicSideNorm01}/${florina.lewdStats.static.elimiteSexDoctrine01}`
  );

  const withSain = applyExclusiveInterestOnAccrual({
    graph,
    feeler: amberyl,
    partner: sain,
    unitsById,
    accruedHeat: 12,
    channels: [kiss()],
    channelTargetSex: 'F',
    skinshipOnly: false,
    intimacyScale01: 0.7,
  });
  graph = withSain.graph;

  const heatKent1 = getEdge(graph, amberyl.id, kent.id)!.shortTerm.desireHeat;
  const heatFlor1 = getEdge(graph, amberyl.id, florina.id)!.shortTerm.desireHeat;
  const trustKent1 = getEdge(graph, amberyl.id, kent.id)!.longTerm.trust;
  const guiltFlor1 = getEdge(graph, amberyl.id, florina.id)?.shortTerm.guilt ?? 0;

  console.log(`\nAmberyl × Sain intimate (accrue 12 heat):`);
  console.log(
    `  cool Kent heat ${heatKent0.toFixed(1)} → ${heatKent1.toFixed(1)} (Δ ${(heatKent1 - heatKent0).toFixed(1)})`
  );
  console.log(
    `  cool Florina heat ${heatFlor0.toFixed(1)} → ${heatFlor1.toFixed(1)}`
  );
  console.log(
    `  guilt→Florina ${guiltFlor0.toFixed(1)} → ${guiltFlor1.toFixed(1)} (expect flat — not a commitment)`
  );
  console.log(`  trust→Kent ${trustKent0} → ${trustKent1} (ST path; LT unchanged this beat)`);
  console.log(
    `  cooled=${withSain.cooledEdgeCount} guiltEdges=${withSain.guiltEdgeCount}`
  );

  // Skinship should no-op.
  const skin = applyExclusiveInterestOnAccrual({
    graph,
    feeler: amberyl,
    partner: sain,
    unitsById,
    accruedHeat: 8,
    channels: [shoulder()],
    channelTargetSex: 'F',
  });
  console.log(
    `\nSkinship-only: cooled=${skin.cooledEdgeCount} guilt=${skin.guiltEdgeCount} (expect 0)`
  );

  // Sapphic intimacy → guilt toward Sain (commitment), mitigated by stubs.
  const heatSainBefore = getEdge(graph, amberyl.id, sain.id)!.shortTerm.desireHeat;
  graph = setShortTerm(graph, amberyl, sain, 'desireHeat', Math.max(heatSainBefore, 20));
  const withFlor = applyExclusiveInterestOnAccrual({
    graph,
    feeler: amberyl,
    partner: florina,
    unitsById,
    accruedHeat: 10,
    channels: [kiss()],
    channelTargetSex: 'F',
    skinshipOnly: false,
    intimacyScale01: 0.75,
  });
  graph = withFlor.graph;
  const guiltSain1 = getEdge(graph, amberyl.id, sain.id)!.shortTerm.guilt;
  const heatSain1 = getEdge(graph, amberyl.id, sain.id)!.shortTerm.desireHeat;

  console.log(`\nAmberyl × Florina intimate:`);
  console.log(
    `  guilt→Sain ${guiltSain0.toFixed(1)} → ${guiltSain1.toFixed(1)} (expect rise; low stubs)`
  );
  console.log(
    `  cool Sain heat → ${heatSain1.toFixed(1)} (universal cool includes him)`
  );
  console.log(
    `  Amberyl sapphicNorm=${amberyl.lewdStats.static.sapphicSideNorm01} doctrine=${amberyl.lewdStats.static.elimiteSexDoctrine01}`
  );

  // High-norm / high-doctrine clone — compare spike magnitude.
  const highNorm = {
    ...amberyl,
    lewdStats: {
      ...amberyl.lewdStats,
      static: {
        ...amberyl.lewdStats.static,
        sapphicSideNorm01: 0.9,
        elimiteSexDoctrine01: 0.8,
      },
    },
  };
  let g2 = buildCastRelationshipGraph(listDetailedCharacters());
  const withFlorHi = applyExclusiveInterestOnAccrual({
    graph: g2,
    feeler: highNorm,
    partner: florina,
    unitsById,
    accruedHeat: 10,
    skinshipOnly: false,
    intimacyScale01: 0.75,
    channels: [kiss()],
    channelTargetSex: 'F',
  });
  const guiltHi =
    getEdge(withFlorHi.graph, amberyl.id, sain.id)?.shortTerm.guilt ?? 0;
  console.log(
    `  same beat with high norm/doctrine → guilt→Sain ${guiltHi.toFixed(1)} (expect ≪ ${guiltSain1.toFixed(1)})`
  );

  // Florina × Kent (Hector stand-in): high sapphicSideNorm softens guilt toward Lyn.
  let gFlor = buildCastRelationshipGraph(listDetailedCharacters());
  gFlor = setShortTerm(gFlor, florina, lyn, 'desireHeat', 30);
  const guiltLyn0 = getEdge(gFlor, florina.id, lyn.id)?.shortTerm.guilt ?? 0;
  const withKent = applyExclusiveInterestOnAccrual({
    graph: gFlor,
    feeler: florina,
    partner: kent,
    unitsById,
    accruedHeat: 12,
    channels: [kiss()],
    channelTargetSex: 'M',
    skinshipOnly: false,
    intimacyScale01: 0.8,
  });
  const guiltLyn1 = getEdge(withKent.graph, florina.id, lyn.id)?.shortTerm.guilt ?? 0;
  const heatLyn1 = getEdge(withKent.graph, florina.id, lyn.id)!.shortTerm.desireHeat;

  const lowNormFlorina = {
    ...florina,
    lewdStats: {
      ...florina.lewdStats,
      static: {
        ...florina.lewdStats.static,
        sapphicSideNorm01: 0.05,
        elimiteSexDoctrine01: 0,
      },
    },
  };
  let gFlorLow = buildCastRelationshipGraph(listDetailedCharacters());
  const withKentLow = applyExclusiveInterestOnAccrual({
    graph: gFlorLow,
    feeler: lowNormFlorina,
    partner: kent,
    unitsById,
    accruedHeat: 12,
    channels: [kiss()],
    channelTargetSex: 'M',
    skinshipOnly: false,
    intimacyScale01: 0.8,
  });
  const guiltLynLow =
    getEdge(withKentLow.graph, florina.id, lyn.id)?.shortTerm.guilt ?? 0;

  console.log(`\nFlorina × Kent intimate (Lyn commitment; Hector-path stand-in):`);
  console.log(
    `  guilt→Lyn ${guiltLyn0.toFixed(1)} → ${guiltLyn1.toFixed(1)} (high norm ${florina.lewdStats.static.sapphicSideNorm01} — expect near-flat)`
  );
  console.log(`  cool Lyn heat → ${heatLyn1.toFixed(1)}`);
  console.log(
    `  same beat with sapphicNorm=0.05 → guilt→Lyn ${guiltLynLow.toFixed(1)} (expect much higher)`
  );

  // Serra × Sain non-PIV: high doctrine → tiny guilt toward… (Serra→Sain is commitment;
  // need another commitment to guilt. Use a synthetic high-aff male via Lyn's Kent edge pattern:
  // Serra only seeds Sain. Raise a fake Kent commitment on a Serra clone graph by LT seed.)
  // Instead: Serra intimate with Florina → guilt toward Sain, doctrine+tiny norm.
  let gSerra = buildCastRelationshipGraph(listDetailedCharacters());
  const guiltSainSerra0 =
    getEdge(gSerra, serra.id, sain.id)?.shortTerm.guilt ?? 0;
  const withSerraFlor = applyExclusiveInterestOnAccrual({
    graph: gSerra,
    feeler: serra,
    partner: florina,
    unitsById,
    accruedHeat: 10,
    channels: [kiss()],
    channelTargetSex: 'F',
    skinshipOnly: false,
    intimacyScale01: 0.75,
  });
  const guiltSainSerra1 =
    getEdge(withSerraFlor.graph, serra.id, sain.id)?.shortTerm.guilt ?? 0;
  const serraNoDoctrine = {
    ...serra,
    lewdStats: {
      ...serra.lewdStats,
      static: {
        ...serra.lewdStats.static,
        elimiteSexDoctrine01: 0,
        sapphicSideNorm01: 0.12,
      },
    },
  };
  let gSerra0 = buildCastRelationshipGraph(listDetailedCharacters());
  const withSerraNoDoc = applyExclusiveInterestOnAccrual({
    graph: gSerra0,
    feeler: serraNoDoctrine,
    partner: florina,
    unitsById,
    accruedHeat: 10,
    channels: [kiss()],
    channelTargetSex: 'F',
    skinshipOnly: false,
    intimacyScale01: 0.75,
  });
  const guiltSainSerraNoDoc =
    getEdge(withSerraNoDoc.graph, serra.id, sain.id)?.shortTerm.guilt ?? 0;

  console.log(`\nSerra × Florina intimate (commitment Sain; doctrine ${serra.lewdStats.static.elimiteSexDoctrine01}):`);
  console.log(
    `  guilt→Sain ${guiltSainSerra0.toFixed(1)} → ${guiltSainSerra1.toFixed(1)} (expect small)`
  );
  console.log(
    `  doctrine=0 control → guilt→Sain ${guiltSainSerraNoDoc.toFixed(1)} (expect larger)`
  );

  // Owed-commitment strength: same feeler/partner, mild vs serious owed LT.
  const neutralAmberyl = {
    ...amberyl,
    lewdStats: {
      ...amberyl.lewdStats,
      static: {
        ...amberyl.lewdStats.static,
        sapphicSideNorm01: 0,
        elimiteSexDoctrine01: 0,
      },
    },
  };
  function graphWithSainBond(aff: number, des: number) {
    let g = buildCastRelationshipGraph(listDetailedCharacters());
    g = setLongTerm(g, amberyl, sain, 'affection', aff);
    g = setLongTerm(g, amberyl, sain, 'desire', des);
    return g;
  }
  const gMild = graphWithSainBond(56, 22);
  const gSerious = graphWithSainBond(92, 60);
  const owedMild = owedCommitmentStrength01(amberyl, sain, gMild);
  const owedSerious = owedCommitmentStrength01(amberyl, sain, gSerious);
  const beatMild = applyExclusiveInterestOnAccrual({
    graph: gMild,
    feeler: neutralAmberyl,
    partner: florina,
    unitsById,
    accruedHeat: 10,
    channels: [kiss()],
    channelTargetSex: 'F',
    skinshipOnly: false,
    intimacyScale01: 0.75,
  });
  const beatSerious = applyExclusiveInterestOnAccrual({
    graph: gSerious,
    feeler: neutralAmberyl,
    partner: florina,
    unitsById,
    accruedHeat: 10,
    channels: [kiss()],
    channelTargetSex: 'F',
    skinshipOnly: false,
    intimacyScale01: 0.75,
  });
  const guiltMild =
    getEdge(beatMild.graph, amberyl.id, sain.id)?.shortTerm.guilt ?? 0;
  const guiltSerious =
    getEdge(beatSerious.graph, amberyl.id, sain.id)?.shortTerm.guilt ?? 0;

  console.log(`\nOwed strength (Amberyl→Sain, mitigators off):`);
  console.log(
    `  mild Aff56/Des22 owed=${owedMild.toFixed(2)} guilt=${guiltMild.toFixed(1)}`
  );
  console.log(
    `  serious Aff92/Des60 owed=${owedSerious.toFixed(2)} guilt=${guiltSerious.toFixed(1)}`
  );

  const guiltLt = ST_TO_LT_CRYSTALLIZATION.guilt;
  console.log('\nGuilt→LT crystallize weights:', guiltLt);

  let fail = false;
  if (!(heatKent1 < heatKent0 - 1)) {
    console.error('FAIL: Kent heat should cool after Amberyl×Sain intimacy.');
    fail = true;
  }
  if (guiltFlor1 > guiltFlor0 + 0.5) {
    console.error('FAIL: should not guilt toward Florina when dallying with Sain.');
    fail = true;
  }
  if (skin.cooledEdgeCount !== 0 || skin.guiltEdgeCount !== 0) {
    console.error('FAIL: skinship must skip exclusive interest.');
    fail = true;
  }
  if (!(guiltSain1 > 2.5)) {
    console.error('FAIL: Amberyl×Florina should guilt toward Sain.');
    fail = true;
  }
  if (!(guiltHi < guiltSain1 - 1)) {
    console.error('FAIL: high sapphic/doctrine stubs should mitigate guilt toward Sain.');
    fail = true;
  }
  if (!(isRomanticCommitment(amberyl, sain, graph))) {
    console.error('FAIL: Sain should be a romantic commitment.');
    fail = true;
  }
  if (isRomanticCommitment(amberyl, kent, graph)) {
    console.error('FAIL: Kent should not be a commitment (low Desire / mid Aff).');
    fail = true;
  }
  if (!isRomanticCommitment(florina, lyn, withKent.graph)) {
    console.error('FAIL: Florina→Lyn should be a romantic commitment.');
    fail = true;
  }
  if (guiltLyn1 > guiltLyn0 + 3) {
    console.error(
      'FAIL: Florina high sapphicSideNorm should nearly zero guilt toward Lyn when with Kent.'
    );
    fail = true;
  }
  if (!(guiltLynLow > 3 && guiltLynLow > guiltLyn1 + 3)) {
    console.error(
      'FAIL: low-norm Florina control should guilt Lyn much more than high-norm stub.'
    );
    fail = true;
  }
  if (!(guiltSainSerraNoDoc > guiltSainSerra1 + 1)) {
    console.error(
      'FAIL: Serra doctrine should materially cut guilt toward Sain vs doctrine=0.'
    );
    fail = true;
  }
  if (!(owedSerious > owedMild + 0.2)) {
    console.error('FAIL: serious owed strength should exceed mild.');
    fail = true;
  }
  if (!(guiltSerious > guiltMild + 3)) {
    console.error('FAIL: serious owed bond should produce more guilt than mild.');
    fail = true;
  }
  if (!(typeof guiltLt.desire === 'number' && guiltLt.desire < 0)) {
    console.error('FAIL: guilt crystallize must chip standing Desire.');
    fail = true;
  }
  if (!(typeof guiltLt.trust === 'number' && guiltLt.trust < 0)) {
    console.error('FAIL: guilt crystallize must chip trust (strong emotion).');
    fail = true;
  }

  console.log(fail ? '\nDone with FAIL.' : '\nDone (assertions passed).');
  if (fail) process.exitCode = 1;
}

main();

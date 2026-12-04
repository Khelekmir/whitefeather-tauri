/**
 * SoftCap-aware desireHeat drip: Amberyl←Florina (erodable F→F) vs Amberyl←Sain.
 *
 * Usage: npx tsx scripts/smokeDesireHeatDrip.ts
 */

import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import type {
  LongTermRelationshipId,
  ShortTermRelationshipId,
} from '../src/data/social/relationships.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import { createEncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';
import type { LewdChannel } from '../src/utils/lewd/lewdChannels.ts';
import { resolveLewdChannels } from '../src/utils/lewd/resolveLewdMove.ts';
import { resolveBeatEffects } from '../src/utils/social/resolveBeatEffects.ts';
import {
  canAccrueSexualDesire,
  driftShortTermRelationships,
  ensureBidirectional,
  getEdge,
  setLongTerm,
  setShortTerm,
  sexualDesireAllowed,
  sexualDesireSoftCap,
  type RelationshipGraph,
} from '../src/utils/social/relationshipState.ts';

function applyBond(
  graph: RelationshipGraph,
  from: DetailedUnit,
  to: DetailedUnit,
  lt: Partial<Record<LongTermRelationshipId, number>>,
  st: Partial<Record<ShortTermRelationshipId, number>> = {}
): RelationshipGraph {
  let g = ensureBidirectional(graph, from, to);
  const desire = lt.desire;
  const heat = st.desireHeat;
  for (const [id, v] of Object.entries(lt) as [
    LongTermRelationshipId,
    number,
  ][]) {
    if (id === 'desire') continue;
    g = setLongTerm(g, from, to, id, v);
  }
  for (const [id, v] of Object.entries(st) as [
    ShortTermRelationshipId,
    number,
  ][]) {
    if (id === 'desireHeat') continue;
    g = setShortTerm(g, from, to, id, v);
  }
  if (desire != null) g = setLongTerm(g, from, to, 'desire', desire);
  if (heat != null) g = setShortTerm(g, from, to, 'desireHeat', heat);
  return g;
}

function snap(
  g: RelationshipGraph,
  from: DetailedUnit,
  to: DetailedUnit
): string {
  const e = getEdge(g, from.id, to.id)!;
  const cap = sexualDesireSoftCap(from, to, e);
  return `desire=${e.longTerm.desire.toFixed(1)} heat=${e.shortTerm.desireHeat.toFixed(1)} cap=${cap} warm=${e.shortTerm.warmth.toFixed(0)}`;
}

function kissChannel(): LewdChannel {
  return {
    actorPart: 'lips',
    actionId: 'kissLips',
    targetPart: 'lips',
    intensity: 2,
    source: 'player',
  };
}

function breastChannel(): LewdChannel {
  return {
    actorPart: 'handPalm',
    actionId: 'palmRub',
    targetPart: 'breast',
    intensity: 3,
    source: 'player',
  };
}

function main(): void {
  const amberyl = getDetailedCharacter('unit_amberyl')!;
  const florina = getDetailedCharacter('unit_florina')!;
  const sain = getDetailedCharacter('unit_sain')!;

  console.log('=== SoftCap-aware Desire drip smoke ===\n');
  console.log(
    `Amberyl native→Florina: ${sexualDesireAllowed(amberyl, florina)} accrue: ${canAccrueSexualDesire(amberyl, florina)}`
  );
  console.log(
    `Amberyl native→Sain: ${sexualDesireAllowed(amberyl, sain)} accrue: ${canAccrueSexualDesire(amberyl, sain)}`
  );

  // --- Social beat intimacy → desireHeat under softCap ---
  {
    let g: RelationshipGraph = {};
    g = applyBond(
      g,
      amberyl,
      florina,
      { trust: 70, affection: 65, desire: 0, familiarity: 55, respect: 60 },
      { warmth: 30 }
    );
    g = applyBond(
      g,
      florina,
      amberyl,
      { trust: 72, affection: 68, desire: 40, familiarity: 55, respect: 60 },
      { warmth: 35, desireHeat: 10 }
    );
    console.log('\nSocial bathe_together (trusted Amberyl↔Florina):');
    console.log('  before', snap(g, amberyl, florina));
    const beat = resolveBeatEffects({
      taskId: 'bathe_together',
      primary: amberyl,
      partner: florina,
      relationships: g,
    });
    const heatRows = [
      ...beat.plan.continuous.shortTerm,
      ...beat.plan.completion.shortTerm,
    ].filter((d) => d.id === 'desireHeat');
    console.log(
      `  beat ok=${beat.ok} desireHeat rows=${heatRows.length}`,
      heatRows
        .map(
          (d) =>
            `${d.fromId.replace('unit_', '')}→${d.toId.replace('unit_', '')} +${d.delta.toFixed(2)}`
        )
        .join(', ') || '(none — gate still closed?)'
    );
  }

  // --- Lewd kiss drip + crystallize ---
  {
    let g: RelationshipGraph = {};
    g = applyBond(
      g,
      amberyl,
      florina,
      { trust: 70, affection: 65, desire: 0, familiarity: 55, respect: 60 },
      { warmth: 30, desireHeat: 0 }
    );
    g = applyBond(
      g,
      florina,
      amberyl,
      { trust: 72, affection: 70, desire: 45, familiarity: 55, respect: 62 },
      { warmth: 35, desireHeat: 12 }
    );

    console.log('\nLewd kiss drip (Florina → Amberyl, trusted, Desire 0):');
    console.log('  before', snap(g, amberyl, florina));

    let enc = createEncounterArousalState();
    let heatSum = 0;
    for (let i = 0; i < 20; i++) {
      const r = resolveLewdChannels({
        proactive: florina,
        recipient: amberyl,
        channels: [kissChannel()],
        holdSeconds: 1,
        encounter: enc,
        relationships: g,
      });
      enc = r.encounter;
      if (r.relationships) g = r.relationships;
      heatSum += r.desireHeatDelta;
      if (i === 0 || i === 9 || i === 19) {
        console.log(
          `  t+${i + 1}s allowed=${r.intimacyAllowed} Δheat=${r.desireHeatDelta.toFixed(2)} note=${r.desireHeatNote ?? '—'} | ${snap(g, amberyl, florina)}`
        );
      }
    }
    console.log(`  total heat accrued ~${heatSum.toFixed(1)}`);

    const unitsById = {
      [amberyl.id]: amberyl,
      [florina.id]: florina,
    };
    const drifted = driftShortTermRelationships(g, 8, unitsById);
    g = drifted.graph;
    console.log('  after 8h crystallize', snap(g, amberyl, florina));
    const desireCrystal = drifted.crystalDeltas.filter(
      (d) =>
        d.id === 'desire' &&
        d.key.startsWith(`${amberyl.id}->${florina.id}`)
    );
    console.log(
      '  Amberyl→Florina Desire crystal:',
      desireCrystal
        .map((d) => `${d.fromSt} ${d.delta >= 0 ? '+' : ''}${d.delta.toFixed(2)}`)
        .join(', ') || '(none)'
    );
  }

  // --- SoftCap clamp near ceiling ---
  {
    let g: RelationshipGraph = {};
    g = applyBond(
      g,
      amberyl,
      florina,
      { trust: 88, affection: 90, desire: 36, familiarity: 85, respect: 75 },
      { warmth: 50, desireHeat: 36 }
    );
    g = applyBond(
      g,
      florina,
      amberyl,
      { trust: 88, affection: 90, desire: 70, familiarity: 85, respect: 75 },
      { warmth: 50, desireHeat: 40 }
    );
    console.log('\nSoftCap clamp near ceiling (charged breast, 8s):');
    console.log('  before', snap(g, amberyl, florina));
    const r = resolveLewdChannels({
      proactive: florina,
      recipient: amberyl,
      channels: [breastChannel()],
      holdSeconds: 8,
      encounter: {
        ...createEncounterArousalState(),
        arousal: 40,
      },
      relationships: g,
    });
    if (r.relationships) g = r.relationships;
    const e = getEdge(g, amberyl.id, florina.id)!;
    const cap = sexualDesireSoftCap(amberyl, florina, e);
    console.log(
      `  after Δ=${r.desireHeatDelta.toFixed(2)} heat=${e.shortTerm.desireHeat.toFixed(1)} cap=${cap} (heat≤cap ${e.shortTerm.desireHeat <= cap + 0.01}) allowed=${r.intimacyAllowed}`
    );
  }

  // --- Sain native still accrues ---
  {
    let g: RelationshipGraph = {};
    g = applyBond(
      g,
      amberyl,
      sain,
      { trust: 58, affection: 62, desire: 48, familiarity: 40, respect: 55 },
      { warmth: 25, desireHeat: 15 }
    );
    g = applyBond(
      g,
      sain,
      amberyl,
      { trust: 52, affection: 70, desire: 65, familiarity: 38, respect: 50 },
      { warmth: 35, desireHeat: 30 }
    );
    console.log('\nSain → Amberyl kiss 8s (native, uncapped):');
    console.log('  before', snap(g, amberyl, sain));
    const r = resolveLewdChannels({
      proactive: sain,
      recipient: amberyl,
      channels: [kissChannel()],
      holdSeconds: 8,
      encounter: createEncounterArousalState(),
      relationships: g,
    });
    if (r.relationships) g = r.relationships;
    console.log(
      `  after Δ=${r.desireHeatDelta.toFixed(2)} allowed=${r.intimacyAllowed} | ${snap(g, amberyl, sain)}`
    );
  }

  console.log('\nDone.');
}

main();

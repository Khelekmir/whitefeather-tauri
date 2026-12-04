/**
 * Proactive holdback from recipient disinclination (partnerRegard × budget slack).
 *
 * Usage: npx tsx scripts/smokePartnerHold.ts
 */

import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import type {
  LongTermRelationshipId,
  ShortTermRelationshipId,
} from '../src/data/social/relationships.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import { intoxicationStageFromBac } from '../src/utils/social/bloodAlcohol.ts';
import {
  effectivePartnerRegard,
  evaluateProactivePush,
  liquidCourage01,
  partnerHoldThresholds,
  type PartnerHoldKind,
} from '../src/utils/lewd/proactiveGiver.ts';
import type { LewdChannel } from '../src/utils/lewd/lewdChannels.ts';
import {
  ensureBidirectional,
  setLongTerm,
  setShortTerm,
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

const ACTS: { id: string; channel: LewdChannel }[] = [
  {
    id: 'kiss_lips',
    channel: {
      actorPart: 'lips',
      actionId: 'kissLips',
      targetPart: 'lips',
      intensity: 2,
      source: 'player',
    },
  },
  {
    id: 'palm_breast',
    channel: {
      actorPart: 'handPalm',
      actionId: 'palmRub',
      targetPart: 'breast',
      intensity: 3,
      source: 'player',
    },
  },
  {
    id: 'stroke_mons',
    channel: {
      actorPart: 'handFinger',
      actionId: 'fingerStroke',
      targetPart: 'monsVenus',
      intensity: 4,
      source: 'player',
    },
  },
  {
    id: 'finger_vagina',
    channel: {
      actorPart: 'handFinger',
      actionId: 'fingerProbe',
      targetPart: 'vaginaShallow',
      intensity: 5,
      source: 'player',
    },
  },
];

function warmRecipientGraph(
  recipient: DetailedUnit,
  proactive: DetailedUnit
): RelationshipGraph {
  let g: RelationshipGraph = {};
  // Recipient → proactive: warm / crush (Desire 28 — kiss OK, genital gated)
  g = applyBond(
    g,
    recipient,
    proactive,
    { trust: 68, affection: 70, desire: 28, familiarity: 50, respect: 62 },
    { warmth: 35, desireHeat: 12 }
  );
  // Proactive → recipient: eager
  g = applyBond(
    g,
    proactive,
    recipient,
    { trust: 70, affection: 75, desire: 72, familiarity: 48, respect: 60 },
    { warmth: 40, desireHeat: 45 }
  );
  return g;
}

function line(
  giverName: string,
  actId: string,
  hold: PartnerHoldKind,
  readiness: string,
  slack: number,
  will: number
): string {
  return `  ${giverName.padEnd(8)} ${actId.padEnd(14)} hold=${hold.padEnd(4)} push=${readiness.padEnd(12)} slack=${(slack >= 0 ? '+' : '') + slack.toFixed(0).padStart(4)} will=${will.toFixed(2)}`;
}

function main(): void {
  const amberyl = getDetailedCharacter('unit_amberyl')!;
  const sain = getDetailedCharacter('unit_sain')!;
  const kent = getDetailedCharacter('unit_kent')!;

  console.log('=== Partner hold smoke (warm Amberyl Desire 28, eager giver) ===\n');

  for (const giver of [sain, kent]) {
    const regard = effectivePartnerRegard(giver);
    const th = partnerHoldThresholds(regard);
    console.log(
      `${giver.name}: partnerRegard raw=${giver.lewdStats.static.partnerRegard} effective=${regard.toFixed(1)} softMargin=${th.softMargin.toFixed(1)} hardGap=${th.hardGap.toFixed(1)} selfishBlend=${th.selfishBlend.toFixed(2)}`
    );
    const g = warmRecipientGraph(amberyl, giver);
    for (const act of ACTS) {
      const r = evaluateProactivePush(
        giver,
        amberyl,
        [act.channel],
        70, // giver is warm enough self-wise
        g,
        { climaxCount: 0 }
      );
      console.log(
        line(giver.name, act.id, r.partnerHold, r.pushReadiness, r.partnerSlack, r.pushWillingness)
      );
    }
    console.log('');
  }

  // Tipsy Amberyl should relax Sain's hold on mons
  {
    const tipsy = withBac(amberyl, 0.06);
    const g = warmRecipientGraph(tipsy, sain);
    console.log('Sain → Tipsy Amberyl (BAC 0.06, warm Desire 28):');
    for (const act of ACTS) {
      const r = evaluateProactivePush(sain, tipsy, [act.channel], 70, g);
      console.log(
        line('Sain', act.id, r.partnerHold, r.pushReadiness, r.partnerSlack, r.pushWillingness)
      );
    }
  }

  // Liquid courage: wasted Kent (high onset/low gain needs more BAC) softens finger hard-hold
  {
    const drunkKent = withBac(kent, 0.18);
    const g = warmRecipientGraph(amberyl, drunkKent);
    console.log(
      `\nWasted Kent (BAC 0.18): courage=${liquidCourage01(drunkKent).toFixed(2)} regard ${effectivePartnerRegard(kent).toFixed(1)}→${effectivePartnerRegard(drunkKent).toFixed(1)}`
    );
    for (const act of ACTS) {
      const sober = evaluateProactivePush(kent, amberyl, [act.channel], 70, g);
      const drunk = evaluateProactivePush(
        drunkKent,
        amberyl,
        [act.channel],
        70,
        g
      );
      if (sober.partnerHold !== drunk.partnerHold || act.id === 'finger_vagina') {
        console.log(
          `  ${act.id.padEnd(14)} sober hold=${sober.partnerHold.padEnd(4)} → drunk hold=${drunk.partnerHold.padEnd(4)} slack=${drunk.partnerSlack.toFixed(0)}`
        );
      }
    }
  }

  console.log('\nDone.');
}

main();

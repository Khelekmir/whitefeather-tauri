/**
 * Sight picture: A/E under warm/lovers intimate stim toward tip.
 * Usage: npx tsx scripts/probeArousalRanges.ts
 */

import {
  getDetailedCharacter,
  listDetailedCharacters,
} from '../src/data/detailedPlaceholderCharacters.ts';
import {
  applyNonHostileBondPreset,
  type NonHostileBondKind,
} from '../src/data/lewd/bondPresets.ts';
import { buildCastRelationshipGraph } from '../src/data/social/castRelationshipSeeds.ts';
import { createEncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';
import { resolveLewdChannels } from '../src/utils/lewd/resolveLewdMove.ts';
import {
  arousalSoftCapForErogenous,
  erogenousRank,
} from '../src/utils/lewd/erogenous.ts';
import { getLewdBit } from '../src/utils/lewd/lewdCatalogAccess.ts';
import type { LewdChannel } from '../src/utils/lewd/lewdChannels.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import type { RelationshipGraph } from '../src/utils/social/relationshipState.ts';
import type { EncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';

const amberyl = getDetailedCharacter('unit_amberyl')!;
const sain = getDetailedCharacter('unit_sain')!;

function ch(
  actorPart: string,
  actionId: string,
  targetPart: string,
  intensity: number,
  clothingAccess?: LewdChannel['clothingAccess']
): LewdChannel {
  return { actorPart, actionId, targetPart, intensity, clothingAccess };
}

function runBeats(
  bond: NonHostileBondKind,
  phases: { label: string; channels: LewdChannel[]; seconds: number }[],
  start?: { enc: EncounterArousalState; unit: DetailedUnit; graph: RelationshipGraph }
) {
  let graph =
    start?.graph ??
    applyNonHostileBondPreset(
      buildCastRelationshipGraph(listDetailedCharacters()),
      amberyl,
      sain,
      bond
    );
  let enc = start?.enc ?? createEncounterArousalState();
  let unit = start?.unit ?? amberyl;
  let firstTip: {
    s: number;
    A: number;
    E: number;
    afterA: number;
    afterE: number;
  } | null = null;
  let tips = 0;
  let sTotal = 0;
  let maxA = 0;
  let maxE = 0;
  const samples: string[] = [];

  for (const phase of phases) {
    for (let t = 0; t < phase.seconds; t++) {
      const r = resolveLewdChannels({
        proactive: sain,
        recipient: unit,
        channels: phase.channels,
        holdSeconds: 1,
        encounter: enc,
        relationships: graph,
      });
      enc = r.encounter;
      unit = r.recipientAfterSoil;
      if (r.relationships) graph = r.relationships;
      sTotal += 1;
      maxA = Math.max(maxA, enc.arousal);
      maxE = Math.max(maxE, enc.edge);
      if (r.climaxed) {
        tips += 1;
        if (!firstTip) {
          firstTip = {
            s: sTotal,
            A: r.arousalAtClimax || enc.arousal,
            E: r.edgeAtClimax || enc.edge,
            afterA: enc.arousal,
            afterE: enc.edge,
          };
        }
      }
      if (
        t === 0 ||
        t === phase.seconds - 1 ||
        r.climaxed ||
        (sTotal % 20 === 0 && !firstTip)
      ) {
        samples.push(
          `  t${sTotal} [${phase.label}] A=${enc.arousal.toFixed(0)} E=${enc.edge.toFixed(0)} band=${r.band} soft=${r.arousalSoftUnready} tip=${r.climaxed}`
        );
      }
      if (tips >= 3) break;
    }
    if (tips >= 3) break;
  }

  return { firstTip, tips, enc, maxA, maxE, samples, softCap: enc.softCap ?? 0 };
}

console.log('=== Soft caps by part ===');
for (const part of [
  'shoulder',
  'lips',
  'breast',
  'monsVenus',
  'clitoris',
  'labiaMinora',
  'vaginaShallow',
]) {
  const b = getLewdBit('F', part)!;
  const rank = erogenousRank(b.sensitivity);
  console.log(
    `${part.padEnd(14)} softCap=${arousalSoftCapForErogenous(rank).toFixed(0)} rank=${rank.toFixed(2)}`
  );
}

type Case = {
  id: string;
  bond: NonHostileBondKind;
  phases: { label: string; channels: LewdChannel[]; seconds: number }[];
};

const cases: Case[] = [
  {
    id: 'warm_kiss_only',
    bond: 'warm',
    phases: [
      {
        label: 'kiss',
        channels: [ch('lips', 'kissLips', 'lips', 3)],
        seconds: 90,
      },
    ],
  },
  {
    id: 'warm_kiss_breast',
    bond: 'warm',
    phases: [
      {
        label: 'kiss+breast',
        channels: [
          ch('lips', 'kissLips', 'lips', 3),
          ch('handPalm', 'palmRub', 'breast', 4),
        ],
        seconds: 120,
      },
    ],
  },
  {
    id: 'lovers_warmup_then_mons',
    bond: 'lovers',
    phases: [
      {
        label: 'warmup kiss+breast',
        channels: [
          ch('lips', 'kissLips', 'lips', 3),
          ch('handPalm', 'palmRub', 'breast', 4),
        ],
        seconds: 35,
      },
      {
        label: 'mons',
        channels: [
          ch('lips', 'kissLips', 'lips', 3),
          ch('handPalm', 'palmRub', 'monsVenus', 5, 'underneath'),
        ],
        seconds: 120,
      },
    ],
  },
  {
    id: 'lovers_warmup_then_clit',
    bond: 'lovers',
    phases: [
      {
        label: 'warmup kiss+breast',
        channels: [
          ch('lips', 'kissLips', 'lips', 3),
          ch('handPalm', 'palmRub', 'breast', 4),
        ],
        seconds: 35,
      },
      {
        label: 'clit',
        channels: [
          ch('lips', 'kissLips', 'lips', 3),
          ch('handFinger', 'fingerStroke', 'clitoris', 6, 'underneath'),
        ],
        seconds: 120,
      },
    ],
  },
  {
    id: 'lovers_warmup_then_finger',
    bond: 'lovers',
    phases: [
      {
        label: 'warmup kiss+breast',
        channels: [
          ch('lips', 'kissLips', 'lips', 3),
          ch('handPalm', 'palmRub', 'breast', 4),
        ],
        seconds: 40,
      },
      {
        label: 'finger',
        channels: [
          ch('lips', 'kissLips', 'lips', 3),
          ch('handFinger', 'fingerProbe', 'vaginaShallow', 5, 'underneath'),
        ],
        seconds: 150,
      },
    ],
  },
];

console.log('\n=== Scenarios ===');
for (const c of cases) {
  const r = runBeats(c.bond, c.phases);
  console.log(`\n${c.id}`);
  if (r.firstTip) {
    console.log(
      `  firstTip @${r.firstTip.s}s  A@tip=${r.firstTip.A.toFixed(0)} E@tip=${r.firstTip.E.toFixed(0)} → post A=${r.firstTip.afterA.toFixed(0)} E=${r.firstTip.afterE.toFixed(0)}`
    );
    console.log(
      `  end A=${r.enc.arousal.toFixed(0)} E=${r.enc.edge.toFixed(0)} tips=${r.tips} maxA=${r.maxA.toFixed(0)} maxE=${r.maxE.toFixed(0)} softCap~${r.softCap.toFixed(0)}`
    );
  } else {
    console.log(
      `  NO TIP  end A=${r.enc.arousal.toFixed(0)} E=${r.enc.edge.toFixed(0)} maxA=${r.maxA.toFixed(0)} maxE=${r.maxE.toFixed(0)} softCap~${r.softCap.toFixed(0)}`
    );
  }
  for (const line of r.samples.slice(0, 8)) console.log(line);
}

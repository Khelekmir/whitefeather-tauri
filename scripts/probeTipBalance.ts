/**
 * Balance probe: tip timing, edge@climax, intensity, squirt vs early climax.
 * Run: npx tsx scripts/probeTipBalance.ts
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
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import type { Item } from '../src/types/items.ts';
import {
  createEncounterArousalState,
  updateEncounterArousal,
} from '../src/utils/lewd/encounterArousal.ts';
import {
  arousalSoftCapForErogenous,
  erogenousRank,
} from '../src/utils/lewd/erogenous.ts';
import { getLewdBit } from '../src/utils/lewd/lewdCatalogAccess.ts';
import type { LewdChannel } from '../src/utils/lewd/lewdChannels.ts';
import { LEWD_TUNING as T } from '../src/utils/lewd/lewdTuning.ts';
import { resolveLewdChannels } from '../src/utils/lewd/resolveLewdMove.ts';
import { resolveHybridClimaxStreams } from '../src/utils/lewd/orgasmIntensity.ts';

function tipReq(arousal: number, edge: number, climaxCount = 0): number {
  const Tip = T.encounter.climaxTip;
  const tipEase = Math.min(
    Tip.tipReqEaseCap,
    climaxCount * Tip.tipReqEasePerPrior
  );
  return Math.max(
    Tip.tipReqFloor,
    Tip.tipReqBase *
      (1 - Tip.arousalWeight * (arousal / 100)) *
      (1 - Tip.edgeWeight * (edge / 100)) *
      (1 - tipEase)
  );
}

function tipPushAt(physioQ: number, erogenous: number): number {
  const Er = T.erogenous;
  const gate =
    erogenous >= Er.edgeMinRank
      ? Math.pow(erogenous, Er.edgePhysioPower)
      : 0;
  if (gate <= 0.02 || physioQ <= 0.06) return 0;
  return T.encounter.edgeGainPerSec * physioQ * gate;
}

function ch(
  actorPart: string,
  actionId: string,
  targetPart: string,
  intensity: number,
  clothingAccess?: LewdChannel['clothingAccess']
): LewdChannel {
  return { actorPart, actionId, targetPart, intensity, clothingAccess };
}

function cloneUnit(id: string): DetailedUnit {
  return structuredClone(getDetailedCharacter(id)!);
}

function cloneItems(id: string): Record<string, Item> {
  return structuredClone(getCombatCastInventory(id as never).items);
}

type TipSnap = {
  t: number;
  A: number;
  E: number;
  tipPush: number;
  intensity?: string;
  stream?: string;
  focus?: number;
  wet: boolean;
  squirt: boolean;
};

function runScenario(
  label: string,
  bond: NonHostileBondKind,
  phases: { label: string; channels: LewdChannel[]; seconds: number }[]
) {
  let recipient = cloneUnit('unit_amberyl');
  let proactive = cloneUnit('unit_sain');
  const itemsById = {
    ...cloneItems('unit_sain'),
    ...cloneItems('unit_amberyl'),
  };
  let graph = applyNonHostileBondPreset(
    buildCastRelationshipGraph(listDetailedCharacters()),
    recipient,
    proactive,
    bond,
    { mirrorLt: 1, mirrorSt: 1 }
  );
  let enc = createEncounterArousalState();
  let proEnc = { ...createEncounterArousalState(), arousal: 50, edge: 12 };

  const tips: TipSnap[] = [];
  let t = 0;
  let maxA = 0;
  let maxE = 0;
  let maxFocus = 0;
  let blocked = 0;
  const ladder: string[] = [];

  for (const phase of phases) {
    for (let i = 0; i < phase.seconds; i++) {
      const r = resolveLewdChannels({
        proactive,
        recipient,
        channels: phase.channels,
        holdSeconds: 1,
        encounter: enc,
        proactiveEncounter: proEnc,
        relationships: graph,
        itemsById,
      });
      enc = r.encounter;
      proEnc = r.proactiveEncounter;
      recipient = r.recipientAfterSoil;
      if (r.proactiveAfterSoil) proactive = r.proactiveAfterSoil;
      if (r.relationships) graph = r.relationships;
      t += 1;
      maxA = Math.max(maxA, enc.arousal);
      maxE = Math.max(maxE, enc.edge);
      maxFocus = Math.max(maxFocus, enc.attentiveFocusSeconds ?? 0);
      if (r.arousalHardBlocked || !r.intimacyAllowed) blocked += 1;

      if (
        i === 0 ||
        i === phase.seconds - 1 ||
        r.climaxed ||
        (t % 12 === 0 && tips.length === 0)
      ) {
        ladder.push(
          `  t${t} [${phase.label}] A=${enc.arousal.toFixed(0)} E=${enc.edge.toFixed(0)} focus=${(enc.attentiveFocusSeconds ?? 0).toFixed(0)} band=${r.band} soft=${r.arousalSoftUnready} tip=${r.climaxed} intOk=${r.intimacyAllowed}`
        );
      }

      if (r.climaxed) {
        const oi = r.orgasmIntensity;
        const note = r.climaxStreamNote ?? '';
        tips.push({
          t,
          A: oi ? oi.arousal01 * 100 : enc.arousal,
          E: oi ? oi.edge01 * 100 : enc.edge,
          tipPush: oi
            ? oi.tipPush01 * T.encounter.orgasmIntensity.tipPushRef
            : 0,
          intensity: oi?.label,
          stream: note,
          focus: enc.attentiveFocusSeconds,
          wet: note.includes('wet') || note.includes('squirt'),
          squirt: note.includes('squirt'),
        });
        if (tips.length >= 5) break;
      }
    }
    if (tips.length >= 5) break;
  }

  return {
    label,
    tips,
    maxA,
    maxE,
    maxFocus,
    blocked,
    finalA: enc.arousal,
    finalE: enc.edge,
    ladder,
  };
}

console.log('=== Soft caps + tipPush@phys0.7 by part ===');
for (const part of [
  'shoulder',
  'lips',
  'breast',
  'nipple',
  'monsVenus',
  'labiaMajora',
  'labiaMinora',
  'clitoris',
  'vaginaShallow',
  'anus',
]) {
  const b = getLewdBit('F', part);
  if (!b) continue;
  const rank = erogenousRank(b.sensitivity);
  console.log(
    `${part.padEnd(14)} softCap=${arousalSoftCapForErogenous(rank).toFixed(0)} rank=${rank.toFixed(2)} tipPush=${tipPushAt(0.7, rank).toFixed(2)}`
  );
}

console.log('\n=== TipReq at A=48 vs edge (need push ≥ this + E≥22) ===');
for (const e of [22, 30, 40, 50, 60, 70, 80]) {
  console.log(`  E=${e} tipReq=${tipReq(48, e).toFixed(2)}`);
}

console.log('\n=== Pure integrator (fixed Q) — can soft genital build high E? ===');
function climb(label: string, psychQ: number, physioQ: number, ero: number) {
  let s = createEncounterArousalState();
  let first: { t: number; A: number; E: number; push: number } | null = null;
  let maxE = 0;
  for (let t = 1; t <= 150; t++) {
    const n = updateEncounterArousal(s, {
      psychQuality: psychQ,
      physioQuality: physioQ,
      erogenous: ero,
      deltaT: 1,
      sex: 'F',
    });
    maxE = Math.max(maxE, n.edge);
    if (n.climaxed && !first) {
      first = {
        t,
        A: n.arousalAtClimax,
        E: n.edgeAtClimax,
        push: n.tipPush,
      };
    }
    s = n;
    if (first) break;
  }
  if (first) {
    console.log(
      `${label.padEnd(16)} TIP@${first.t}s A=${first.A.toFixed(0)} E=${first.E.toFixed(0)} push=${first.push.toFixed(2)}`
    );
  } else {
    console.log(
      `${label.padEnd(16)} NO TIP maxE=${maxE.toFixed(0)} finalA=${s.arousal.toFixed(0)}`
    );
  }
}
climb('neck-ish', 0.7, 0.25, 0.12);
climb('lips-ish', 0.75, 0.4, 0.28);
climb('breast-ish', 0.7, 0.5, 0.45);
climb('mons mid', 0.65, 0.55, 0.36);
climb('clit soft Q.28', 0.45, 0.28, 0.95);
climb('clit soft Q.40', 0.55, 0.4, 0.95);
climb('clit mid Q.55', 0.6, 0.55, 0.95);
climb('clit firm Q.75', 0.7, 0.75, 0.95);
climb('clit hot Q.90', 0.75, 0.9, 0.95);

console.log('\n=== Intensity at tip if E stayed low vs high (same clit push) ===');
const push = tipPushAt(0.75, 0.95);
for (const E of [24, 30, 40, 55, 70, 85]) {
  const g = resolveHybridClimaxStreams({
    tipPush: push,
    edgeAtClimax: E,
    arousalAtClimax: 52,
    attentiveFocusSeconds: 25,
    intensityMatch01: 0.75,
    beatQuality01: 0.7,
    preferenceDebt01: 0.1,
    discomfortPsych: 14,
    climaxCountAfter: 1,
    squirtPeakSpent: false,
    attentiveBeat: true,
  });
  console.log(`  E=${String(E).padStart(2)} → ${g.note}`);
}

console.log('\n=== Resolve (itemsById + lovers) — early tip vs coax ===');
const scenarios: {
  id: string;
  bond: NonHostileBondKind;
  phases: { label: string; channels: LewdChannel[]; seconds: number }[];
}[] = [
  {
    id: 'lovers_kiss_only',
    bond: 'lovers',
    phases: [
      { label: 'kiss', channels: [ch('lips', 'kissLips', 'lips', 4)], seconds: 80 },
    ],
  },
  {
    id: 'lovers_kiss_breast',
    bond: 'lovers',
    phases: [
      {
        label: 'kiss+breast',
        channels: [
          ch('lips', 'kissLips', 'lips', 3),
          ch('handPalm', 'palmRub', 'breast', 4),
        ],
        seconds: 90,
      },
    ],
  },
  {
    id: 'lovers_nipple',
    bond: 'lovers',
    phases: [
      {
        label: 'warmup',
        channels: [
          ch('lips', 'kissLips', 'lips', 3),
          ch('handPalm', 'palmRub', 'breast', 4),
        ],
        seconds: 25,
      },
      {
        label: 'nipple',
        channels: [
          ch('lips', 'kissLips', 'lips', 3),
          ch('handFinger', 'fingerStroke', 'nipple', 5, 'underneath'),
        ],
        seconds: 80,
      },
    ],
  },
  {
    id: 'lovers_mons_I4',
    bond: 'lovers',
    phases: [
      {
        label: 'warmup',
        channels: [
          ch('lips', 'kissLips', 'lips', 3),
          ch('handPalm', 'palmRub', 'breast', 4),
        ],
        seconds: 25,
      },
      {
        label: 'mons',
        channels: [
          ch('handPalm', 'palmRub', 'monsVenus', 4, 'underneath'),
        ],
        seconds: 100,
      },
    ],
  },
  {
    id: 'lovers_clit_I2',
    bond: 'lovers',
    phases: [
      {
        label: 'warmup',
        channels: [
          ch('lips', 'kissLips', 'lips', 3),
          ch('handPalm', 'palmRub', 'breast', 4),
        ],
        seconds: 25,
      },
      {
        label: 'clit I2',
        channels: [
          ch('handFinger', 'fingerStroke', 'clitoris', 2, 'underneath'),
        ],
        seconds: 100,
      },
    ],
  },
  {
    id: 'lovers_clit_I3',
    bond: 'lovers',
    phases: [
      {
        label: 'warmup',
        channels: [
          ch('lips', 'kissLips', 'lips', 3),
          ch('handPalm', 'palmRub', 'breast', 4),
        ],
        seconds: 25,
      },
      {
        label: 'clit I3',
        channels: [
          ch('handFinger', 'fingerStroke', 'clitoris', 3, 'underneath'),
        ],
        seconds: 100,
      },
    ],
  },
  {
    id: 'lovers_clit_I5',
    bond: 'lovers',
    phases: [
      {
        label: 'warmup',
        channels: [
          ch('lips', 'kissLips', 'lips', 3),
          ch('handPalm', 'palmRub', 'breast', 4),
        ],
        seconds: 25,
      },
      {
        label: 'clit I5',
        channels: [
          ch('handFinger', 'fingerStroke', 'clitoris', 5, 'underneath'),
        ],
        seconds: 80,
      },
    ],
  },
  {
    id: 'lovers_clit_I7',
    bond: 'lovers',
    phases: [
      {
        label: 'warmup',
        channels: [
          ch('lips', 'kissLips', 'lips', 3),
          ch('handPalm', 'palmRub', 'breast', 4),
        ],
        seconds: 25,
      },
      {
        label: 'clit I7',
        channels: [
          ch('handFinger', 'fingerStroke', 'clitoris', 7, 'underneath'),
        ],
        seconds: 60,
      },
    ],
  },
  {
    id: 'lovers_coax_mons_soft_then_peak',
    bond: 'lovers',
    phases: [
      {
        label: 'warmup',
        channels: [
          ch('lips', 'kissLips', 'lips', 3),
          ch('handPalm', 'palmRub', 'breast', 4),
        ],
        seconds: 20,
      },
      {
        label: 'mons build',
        channels: [ch('handPalm', 'palmRub', 'monsVenus', 4, 'underneath')],
        seconds: 45,
      },
      {
        label: 'soft clit',
        channels: [
          ch('handFinger', 'fingerStroke', 'clitoris', 2, 'underneath'),
        ],
        seconds: 35,
      },
      {
        label: 'peak lick',
        channels: [ch('tongue', 'lick', 'clitoris', 7, 'underneath')],
        seconds: 30,
      },
    ],
  },
  {
    id: 'lovers_oral_clit_I4',
    bond: 'lovers',
    phases: [
      {
        label: 'warmup',
        channels: [
          ch('lips', 'kissLips', 'lips', 3),
          ch('handPalm', 'palmRub', 'breast', 4),
        ],
        seconds: 25,
      },
      {
        label: 'oral',
        channels: [ch('tongue', 'lick', 'clitoris', 4, 'underneath')],
        seconds: 90,
      },
    ],
  },
];

for (const s of scenarios) {
  const r = runScenario(s.id, s.bond, s.phases);
  console.log(`\n${r.label}`);
  console.log(
    `  blocked=${r.blocked} maxA=${r.maxA.toFixed(0)} maxE=${r.maxE.toFixed(0)} maxFocus=${r.maxFocus.toFixed(0)} tips=${r.tips.length}`
  );
  if (r.tips.length === 0) {
    console.log(
      `  NO TIP final A=${r.finalA.toFixed(0)} E=${r.finalE.toFixed(0)}`
    );
  } else {
    for (let i = 0; i < r.tips.length; i++) {
      const tip = r.tips[i]!;
      console.log(
        `  tip#${i + 1} @${tip.t}s A=${tip.A.toFixed(0)} E=${tip.E.toFixed(0)} push=${tip.tipPush.toFixed(2)} focus=${tip.focus?.toFixed(0)} · ${tip.intensity} · ${tip.stream}`
      );
    }
  }
  for (const line of r.ladder.slice(0, 10)) console.log(line);
}

console.log('\n=== Design tension summary inputs ===');
console.log(
  `minEdge=${T.encounter.climaxTip.minEdge} tipReqBase=${T.encounter.climaxTip.tipReqBase} edgeGain=${T.encounter.edgeGainPerSec}/s`
);
console.log(
  `squirt needs tipPush≥${T.encounter.orgasmIntensity.hybrid.tipPushSquirtMin} focus≥${T.encounter.orgasmIntensity.hybrid.focusSecondsSquirtMin} I≥${T.encounter.orgasmIntensity.hybrid.intensitySquirtMin} (wEdge=${T.encounter.orgasmIntensity.wEdge} wTipPush=${T.encounter.orgasmIntensity.wTipPush})`
);

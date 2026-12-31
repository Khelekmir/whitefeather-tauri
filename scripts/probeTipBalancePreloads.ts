/**
 * Tip balance via authored preloads (same path as simLewdArousalEdgeMatrix).
 * Captures edge@climax + orgasmIntensity + stream note.
 * Run: npx tsx scripts/probeTipBalancePreloads.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import {
  applyNonHostileBondPreset,
  type NonHostileBondKind,
} from '../src/data/lewd/bondPresets.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import type { Item } from '../src/types/items.ts';
import { createEncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';
import { expandPreload } from '../src/utils/lewd/expandPreload.ts';
import { LEWD_TUNING as T } from '../src/utils/lewd/lewdTuning.ts';
import { resolveLewdChannels } from '../src/utils/lewd/resolveLewdMove.ts';
import type { LewdChannel } from '../src/utils/lewd/lewdChannels.ts';

function cloneUnit(id: string): DetailedUnit {
  return structuredClone(getDetailedCharacter(id)!);
}
function cloneItems(id: string): Record<string, Item> {
  return structuredClone(getCombatCastInventory(id as never).items);
}

function runPreload(
  preloadId: string,
  variantId: string,
  bond: NonHostileBondKind,
  opts?: { maxTips?: number; extraPhases?: { label: string; durationSeconds: number; channels: LewdChannel[] }[] }
) {
  const expanded = expandPreload(preloadId, variantId);
  if (!expanded) throw new Error(`missing ${preloadId}/${variantId}`);
  const phases = [
    ...expanded.phases,
    ...(opts?.extraPhases ?? []),
  ];

  let proactive = cloneUnit('unit_sain');
  let recipient = cloneUnit('unit_amberyl');
  const itemsById = {
    ...cloneItems('unit_sain'),
    ...cloneItems('unit_amberyl'),
  };
  let graph = applyNonHostileBondPreset({}, recipient, proactive, bond, {
    mirrorLt: 1,
    mirrorSt: 1,
  });
  let encounter = createEncounterArousalState();
  let proactiveEncounter = createEncounterArousalState();

  const tips: {
    t: number;
    A: number;
    E: number;
    push: number;
    intensity?: string;
    stream?: string;
    focus: number;
  }[] = [];
  let t = 0;
  let maxA = 0;
  let maxE = 0;
  let maxFocus = 0;
  const samples: string[] = [];
  const maxTips = opts?.maxTips ?? 4;

  for (const phase of phases) {
    for (let s = 0; s < phase.durationSeconds; s++) {
      t += 1;
      const channels = phase.channels.map((ch) => ({
        ...ch,
        remainingSeconds: Math.max(
          0,
          (ch.remainingSeconds ?? ch.durationSeconds ?? 1) - s
        ),
      }));
      const r = resolveLewdChannels({
        proactive,
        recipient,
        channels,
        holdSeconds: 1,
        encounter,
        proactiveEncounter,
        relationships: graph,
        itemsById,
      });
      encounter = r.encounter;
      proactiveEncounter = r.proactiveEncounter;
      recipient = r.recipientAfterSoil;
      if (r.proactiveAfterSoil) proactive = r.proactiveAfterSoil;
      if (r.relationships) graph = r.relationships;
      maxA = Math.max(maxA, encounter.arousal);
      maxE = Math.max(maxE, encounter.edge);
      maxFocus = Math.max(maxFocus, encounter.attentiveFocusSeconds ?? 0);

      if (
        s === 0 ||
        s === phase.durationSeconds - 1 ||
        r.climaxed ||
        (t % 15 === 0 && tips.length === 0)
      ) {
        samples.push(
          `  t${t} [${phase.label}] A=${encounter.arousal.toFixed(0)} E=${encounter.edge.toFixed(0)} focus=${(encounter.attentiveFocusSeconds ?? 0).toFixed(0)} band=${r.band} tip=${r.climaxed}`
        );
      }

      if (r.climaxed) {
        const oi = r.orgasmIntensity;
        tips.push({
          t,
          A: oi ? oi.arousal01 * 100 : encounter.arousal,
          E: oi ? oi.edge01 * 100 : encounter.edge,
          push: oi
            ? oi.tipPush01 * T.encounter.orgasmIntensity.tipPushRef
            : 0,
          intensity: oi?.label,
          stream: r.climaxStreamNote ?? undefined,
          focus: encounter.attentiveFocusSeconds ?? 0,
        });
        if (tips.length >= maxTips) break;
      }
    }
    if (tips.length >= maxTips) break;
  }

  return {
    preloadId,
    variantId,
    bond,
    tips,
    maxA,
    maxE,
    maxFocus,
    finalA: encounter.arousal,
    finalE: encounter.edge,
    samples,
    totalSeconds: expanded.totalSeconds,
  };
}

const cases: {
  label: string;
  preloadId: string;
  variantId: string;
  bond: NonHostileBondKind;
}[] = [
  { label: 'shoulder firm', preloadId: 'give_shoulder_rub', variantId: 'firm', bond: 'lovers' },
  { label: 'kiss warm', preloadId: 'light_kiss_fondle', variantId: 'warm', bond: 'lovers' },
  { label: 'kiss warm (warm bond)', preloadId: 'light_kiss_fondle', variantId: 'warm', bond: 'warm' },
  { label: 'groin soft', preloadId: 'groin_fondle_aside', variantId: 'soft', bond: 'lovers' },
  { label: 'groin firm', preloadId: 'groin_fondle_aside', variantId: 'firm', bond: 'lovers' },
  { label: 'groin hungry', preloadId: 'groin_fondle_aside', variantId: 'hungry', bond: 'lovers' },
];

console.log('=== Preload tip capture (Sain→Amberyl) ===');
for (const c of cases) {
  const r = runPreload(c.preloadId, c.variantId, c.bond, { maxTips: 5 });
  console.log(`\n${c.label} [${c.bond}] T~${r.totalSeconds}`);
  console.log(
    `  maxA=${r.maxA.toFixed(0)} maxE=${r.maxE.toFixed(0)} maxFocus=${r.maxFocus.toFixed(0)} tips=${r.tips.length} final A=${r.finalA.toFixed(0)} E=${r.finalE.toFixed(0)}`
  );
  if (r.tips.length === 0) {
    console.log('  NO TIP');
  } else {
    for (let i = 0; i < r.tips.length; i++) {
      const tip = r.tips[i]!;
      console.log(
        `  tip#${i + 1} @${tip.t}s A=${tip.A.toFixed(0)} E=${tip.E.toFixed(0)} push=${tip.push.toFixed(2)} focus=${tip.focus.toFixed(0)} · ${tip.intensity} · ${tip.stream}`
      );
    }
  }
  for (const line of r.samples.slice(0, 8)) console.log(line);
}

// Chain: kiss warmup then groin gentle — can we build edge before tip?
console.log('\n=== Chain: kiss warm → groin soft ===');
{
  const kiss = expandPreload('light_kiss_fondle', 'warm')!;
  const groin = expandPreload('groin_fondle_aside', 'soft')!;
  // Manual chain via runPhases pattern
  let proactive = cloneUnit('unit_sain');
  let recipient = cloneUnit('unit_amberyl');
  const itemsById = {
    ...cloneItems('unit_sain'),
    ...cloneItems('unit_amberyl'),
  };
  let graph = applyNonHostileBondPreset({}, recipient, proactive, 'lovers', {
    mirrorLt: 1,
    mirrorSt: 1,
  });
  let encounter = createEncounterArousalState();
  let proactiveEncounter = createEncounterArousalState();
  const phases = [...kiss.phases, ...groin.phases];
  const tips: string[] = [];
  let t = 0;
  let maxE = 0;
  for (const phase of phases) {
    for (let s = 0; s < phase.durationSeconds; s++) {
      t += 1;
      const channels = phase.channels.map((ch) => ({
        ...ch,
        remainingSeconds: Math.max(
          0,
          (ch.remainingSeconds ?? ch.durationSeconds ?? 1) - s
        ),
      }));
      const r = resolveLewdChannels({
        proactive,
        recipient,
        channels,
        holdSeconds: 1,
        encounter,
        proactiveEncounter,
        relationships: graph,
        itemsById,
      });
      encounter = r.encounter;
      proactiveEncounter = r.proactiveEncounter;
      recipient = r.recipientAfterSoil;
      if (r.proactiveAfterSoil) proactive = r.proactiveAfterSoil;
      if (r.relationships) graph = r.relationships;
      maxE = Math.max(maxE, encounter.edge);
      if (r.climaxed) {
        const oi = r.orgasmIntensity;
        tips.push(
          `tip@${t}s A=${((oi?.arousal01 ?? 0) * 100).toFixed(0)} E=${((oi?.edge01 ?? 0) * 100).toFixed(0)} push=${((oi?.tipPush01 ?? 0) * T.encounter.orgasmIntensity.tipPushRef).toFixed(2)} · ${oi?.label} · ${r.climaxStreamNote}`
        );
        if (tips.length >= 4) break;
      }
      if (t % 20 === 0 && tips.length === 0) {
        console.log(
          `  t${t} [${phase.label}] A=${encounter.arousal.toFixed(0)} E=${encounter.edge.toFixed(0)}`
        );
      }
    }
    if (tips.length >= 4) break;
  }
  console.log(`  maxE=${maxE.toFixed(0)} tips=${tips.length}`);
  for (const line of tips) console.log(' ', line);
}

console.log('\n=== Anchors ===');
console.log(
  `minEdge=${T.encounter.climaxTip.minEdge} tipReq@A48E22=${(
    Math.max(
      T.encounter.climaxTip.tipReqFloor,
      T.encounter.climaxTip.tipReqBase *
        (1 - T.encounter.climaxTip.arousalWeight * 0.48) *
        (1 - T.encounter.climaxTip.edgeWeight * 0.22)
    )
  ).toFixed(2)}`
);
console.log(
  `squirt: tipPush≥${T.encounter.orgasmIntensity.hybrid.tipPushSquirtMin} focus≥${T.encounter.orgasmIntensity.hybrid.focusSecondsSquirtMin} I≥${T.encounter.orgasmIntensity.hybrid.intensitySquirtMin} wEdge=${T.encounter.orgasmIntensity.wEdge} wTipPush=${T.encounter.orgasmIntensity.wTipPush}`
);

/**
 * ♀ climax streams + hybrid B+C+A gates + orgasmIntensity01.
 * Run: npx tsx scripts/smokeFemaleClimaxStreams.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import {
  computeFemaleEjaculateVolume,
  computeFemaleSquirtVolume,
  dischargeFemaleClimaxStreams,
  dischargesOnClimax,
  primaryFemaleSurgeBand,
  type FemaleClimaxVolumeInput,
} from '../src/utils/lewd/fluidDischarge.ts';
import {
  applyDischargesToRecipientSoil,
  getEquippedItem,
  launderCrotchLayers,
  bagIntensity,
  normalizeSoilBag,
} from '../src/utils/lewd/fluidSoil.ts';
import { LEWD_TUNING as T } from '../src/utils/lewd/lewdTuning.ts';
import {
  computeOrgasmIntensity,
  resolveHybridClimaxStreams,
  type HybridStreamGateInput,
} from '../src/utils/lewd/orgasmIntensity.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function unitOf(id: string): DetailedUnit {
  const base = getDetailedCharacter(id);
  if (!base) throw new Error(`missing ${id}`);
  const kit = getCombatCastInventory(id);
  if (!kit) throw new Error(`missing kit ${id}`);
  const unit = structuredClone(base) as DetailedUnit;
  unit.equipment = { ...kit.equipment };
  return launderCrotchLayers(unit);
}

const femaleCtx = (
  prior = 1,
  over: Partial<FemaleClimaxVolumeInput> = {}
): FemaleClimaxVolumeInput => ({
  edgeAtClimax: 88,
  arousalAtClimax: 80,
  climaxCountAfter: prior,
  lubricationRate01: 0.85,
  orificeWet01: 0.4,
  bladderFill01: 1,
  ...over,
});

/** Strong attentive tip — should clear wet + squirt on first peak. */
const peakGate = (over: Partial<HybridStreamGateInput> = {}): HybridStreamGateInput => ({
  tipPush: 3.2,
  edgeAtClimax: 88,
  arousalAtClimax: 80,
  attentiveFocusSeconds: 22,
  intensityMatch01: 0.85,
  beatQuality01: 0.75,
  preferenceDebt01: 0.1,
  discomfortPsych: 12,
  climaxCountAfter: 1,
  squirtPeakSpent: false,
  attentiveBeat: true,
  ...over,
});

/** Quiet tip — dry. */
const weakGate = (): HybridStreamGateInput =>
  peakGate({
    tipPush: 0.4,
    attentiveFocusSeconds: 2,
    intensityMatch01: 0.2,
    beatQuality01: 0.2,
    attentiveBeat: false,
  });

/** Attentive wet without first-peak / care window for squirt. */
const wetOnlyGate = (): HybridStreamGateInput =>
  peakGate({
    tipPush: 1.5,
    attentiveFocusSeconds: 10,
    climaxCountAfter: 2,
    squirtPeakSpent: true,
  });

console.log('=== ♀ climax streams + hybrid ===');

// 1) Volume bands: ejaculate << squirt max; both modest vs old single hose.
{
  const e = computeFemaleEjaculateVolume(femaleCtx(1));
  const s = computeFemaleSquirtVolume(femaleCtx(1));
  assert(e <= T.cycle.femaleClimaxStreams.ejaculate.max + 1e-6, 'ejac max');
  assert(s <= T.cycle.femaleClimaxStreams.squirt.max + 1e-6, 'squirt max');
  assert(e < 0.25, `ejaculate small ${e}`);
  assert(s < 0.6, `squirt modest ${s}`);
  assert(e < s || s === 0, 'typical ejac ≤ squirt when both fire');
  console.log(`volumes tip1: ejac=${e.toFixed(3)} squirt=${s.toFixed(3)}`);
}

// 2) Ejaculate still fatigues on prior climaxes; squirt tracks bladder fill.
{
  const e1 = computeFemaleEjaculateVolume(femaleCtx(1));
  const e3 = computeFemaleEjaculateVolume(femaleCtx(3));
  assert(e3 < e1, 'ejaculate fatigues');
  const sFull = computeFemaleSquirtVolume(femaleCtx(1, { bladderFill01: 1 }));
  const sLow = computeFemaleSquirtVolume(femaleCtx(1, { bladderFill01: 0.2 }));
  const sEmpty = computeFemaleSquirtVolume(femaleCtx(1, { bladderFill01: 0 }));
  assert(sFull > sLow, `squirt full>low (${sFull} vs ${sLow})`);
  assert(sEmpty === 0, `empty bladder → no squirt (${sEmpty})`);
  console.log(
    `ejac fatigue ${e1.toFixed(3)}→${e3.toFixed(3)} · squirt fill 1→0.2→0: ${sFull.toFixed(3)}→${sLow.toFixed(3)}→${sEmpty.toFixed(3)}`
  );
}

// 3) Hybrid gates: dry / wet / both.
{
  const dry = dischargeFemaleClimaxStreams({
    unitId: 'unit_amberyl',
    climaxCountAfter: 1,
    role: 'recipient',
    streams: { female: femaleCtx(1), gate: weakGate() },
  });
  assert(
    dry.length === 1 && dry[0]!.volume === 0 && dry[0]!.note.includes('dry'),
    'dry orgasm marker'
  );

  const wetOnly = dischargeFemaleClimaxStreams({
    unitId: 'unit_amberyl',
    climaxCountAfter: 2,
    role: 'recipient',
    streams: { female: femaleCtx(2), gate: wetOnlyGate() },
  });
  assert(
    wetOnly.some((d) => d.kind === 'femaleEjaculate' && d.volume > 0),
    'ejaculate present'
  );
  assert(
    !wetOnly.some((d) => d.kind === 'femaleSquirt' && d.volume > 0),
    'no squirt after peak spent'
  );

  const both = dischargeFemaleClimaxStreams({
    unitId: 'unit_amberyl',
    climaxCountAfter: 1,
    role: 'recipient',
    streams: { female: femaleCtx(1), gate: peakGate() },
  });
  assert(
    both.some((d) => d.kind === 'femaleEjaculate' && d.volume > 0),
    'both: ejac'
  );
  assert(
    both.some((d) => d.kind === 'femaleSquirt' && d.volume > 0),
    'both: squirt'
  );
  assert(primaryFemaleSurgeBand(both) != null, 'surge from squirt');
  console.log('dry / quiet-wet / both OK');
}

// 4) orgasmIntensity01 Lab score + Amberyl tip mods erased.
{
  const intensity = computeOrgasmIntensity(peakGate());
  assert(intensity.intensity01 >= 0.6, `peak intensity ${intensity.intensity01}`);
  assert(intensity.band === 'peak' || intensity.band === 'transcendent', intensity.band);
  assert(intensity.label.includes('%'), intensity.label);

  const amb = getDetailedCharacter('unit_amberyl')!;
  assert(
    !amb.lewdStats.static.climaxTipMods,
    'Amberyl climaxTipMods erased'
  );

  const g = resolveHybridClimaxStreams(peakGate({ squirtPeakSpent: true }));
  assert(g.emitEjaculate, 'still wet after peak spent');
  assert(!g.emitSquirt, 'squirt blocked after peak spent');

  // Early genital tip (~E36): wet OK, squirt denied by hard edge floor.
  const early = resolveHybridClimaxStreams(
    peakGate({ edgeAtClimax: 36, arousalAtClimax: 57 })
  );
  assert(early.emitEjaculate, 'early tip still wet');
  assert(!early.emitSquirt, 'early tip blocked from squirt by edge floor');
  assert(early.note.includes('edge'), `edge floor note: ${early.note}`);

  const coaxed = resolveHybridClimaxStreams(
    peakGate({ edgeAtClimax: 55, arousalAtClimax: 60 })
  );
  assert(coaxed.emitSquirt, 'coaxed E≥edgeSquirtMin still squirts');

  console.log(
    `intensity ${intensity.label} · Amberyl tip mods cleared · peak-spent OK · edge floor OK (early wet, coaxed squirt)`
  );
}

// 5) Soil: ejaculate → vaginalDischarge; squirt → arousalFluid.
{
  let u = unitOf('unit_amberyl');
  const evts = dischargeFemaleClimaxStreams({
    unitId: u.id,
    climaxCountAfter: 1,
    role: 'recipient',
    streams: { female: femaleCtx(1), gate: peakGate() },
  });
  u = applyDischargesToRecipientSoil(u, evts, true, {
    posture: 'standing',
  }).unit;
  const und = getEquippedItem(u, 'underwear')!;
  const bag = normalizeSoilBag(
    und.lewdStats.soiledByRegion?.crotchCoin ??
      und.lewdStats.soiledByRegion?.crotch ??
      und.lewdStats.soiled
  );
  const hasEjac = evts.some(
    (d) => d.kind === 'femaleEjaculate' && d.volume > 0
  );
  const hasSquirt = evts.some((d) => d.kind === 'femaleSquirt' && d.volume > 0);
  if (hasEjac) {
    assert(bagIntensity(bag, 'vaginalDischarge') > 0.5, 'ejaculate soiled discharge');
  }
  if (hasSquirt) {
    assert(bagIntensity(bag, 'arousalFluid') > 0.5, 'squirt soiled arousalFluid');
  }
  console.log(
    `soil: discharge=${bagIntensity(bag, 'vaginalDischarge').toFixed(1)} arousal=${bagIntensity(bag, 'arousalFluid').toFixed(1)}`
  );
}

// 6) Male path unchanged (single semen).
{
  const m = dischargesOnClimax({
    unitId: 'unit_wil',
    sex: 'M',
    climaxCountAfter: 1,
    role: 'proactive',
    site: 'vaginaShallow',
  });
  assert(m.length === 1 && m[0]!.kind === 'semen', 'male single');
  console.log('male path OK');
}

console.log('\n♀ climax streams + hybrid smoke OK');

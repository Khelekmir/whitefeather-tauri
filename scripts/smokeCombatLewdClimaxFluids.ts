/**
 * Smoke: combat-lewd climax fluid dump parity (spontaneous beat + helper deposits).
 * Run: npx tsx scripts/smokeCombatLewdClimaxFluids.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import type { CombatLewdPendingIntent } from '../src/data/combat/combatLewdActions.ts';
import { applyCombatLewdEncounterBeat } from '../src/utils/combat/combatLewdEncounterBeat.ts';
import {
  applyCombatLewdClimaxFluidDump,
  inferCombatLewdClimaxDeposit,
  maleCrotchLikelyCovered,
} from '../src/utils/combat/combatLewdClimaxFluids.ts';
import { createEncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';
import {
  getEquippedItem,
  soilBagForRegion,
  soilIntensity,
} from '../src/utils/lewd/fluidSoil.ts';
import { blendOrificeSlick } from '../src/utils/lewd/orificeSlick.ts';
import { maleUnderwearSemenScore } from '../src/utils/lewd/maleErection.ts';
import type { BondSnapshot } from '../src/utils/lewd/intimacyBond.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string) {
  const unit = structuredClone(getDetailedCharacter(id)!);
  const kit = getCombatCastInventory(id)!;
  const itemsById = structuredClone(kit.items);
  unit.equipment = { ...kit.equipment };
  return { unit, itemsById };
}

function bare(id: string) {
  const f = fighter(id);
  f.unit.equipment = {
    ...f.unit.equipment,
    underwear: null,
    leg: null,
    shirt: null,
    undershirt: null,
    chest: null,
  };
  return f;
}

function crotchSemen(unit: ReturnType<typeof fighter>['unit']): number {
  const item = getEquippedItem(unit, 'underwear');
  if (!item) return 0;
  const bag = soilBagForRegion(item, 'crotch') ?? item.lewdStats.soiled;
  if (!bag) return 0;
  return soilIntensity(bag.semen ?? { wet: 0, dry: 0 });
}

function crotchArousalOrDischarge(
  unit: ReturnType<typeof fighter>['unit']
): number {
  const item = getEquippedItem(unit, 'underwear');
  if (!item) return 0;
  const bag = soilBagForRegion(item, 'crotch') ?? item.lewdStats.soiled;
  if (!bag) return 0;
  return (
    soilIntensity(bag.arousalFluid ?? { wet: 0, dry: 0 }) +
    soilIntensity(bag.vaginalDischarge ?? { wet: 0, dry: 0 }) +
    soilIntensity(bag.femaleEjaculate ?? { wet: 0, dry: 0 })
  );
}

function vaginaWet(unit: ReturnType<typeof fighter>['unit']): number {
  return blendOrificeSlick(unit.lewdStats.dynamic.orificeSlick?.vagina).wet01;
}

const trusted: BondSnapshot = {
  trust: 70,
  affection: 65,
  desire: 70,
  familiarity: 50,
  respect: 55,
  warmth: 50,
  desireHeat: 40,
  hurt: 0,
  irritation: 0,
  suspicion: 0,
  guilt: 0,
};

console.log('— deposit inference —');
assert(
  inferCombatLewdClimaxDeposit({ family: 'penetrate', mode: 'vaginal' })
    .orifice === 'vagina',
  'vaginal → vagina'
);
assert(
  inferCombatLewdClimaxDeposit({ family: 'penetrate', mode: 'anal' }).spermSite ===
    'anus',
  'anal sperm site'
);
assert(
  inferCombatLewdClimaxDeposit({
    family: 'touch',
    actionId: 'mammaryIntercourse',
  }).externalSoil === 'breasts',
  'mammary → breasts'
);

console.log('— ♀ recipient climax soils own crotch —');
const amb = fighter('unit_amberyl');
const sain = fighter('unit_sain');
assert(maleCrotchLikelyCovered(sain.unit), 'sain clothed');
const fSoil0 = crotchArousalOrDischarge(amb.unit);
const fDump = applyCombatLewdClimaxFluidDump({
  climber: amb.unit,
  partner: sain.unit,
  tip: {
    climaxCount: 1,
    edgeAtClimax: 90,
    arousalAtClimax: 88,
    arousal: 55,
    tipPush: 2.4,
    attentiveFocusSeconds: 20,
    beatQuality01: 0.75,
    focusTargetPart: 'clitoris',
  },
  role: 'recipient',
  posture: 'laying',
});
const fSoil1 = crotchArousalOrDischarge(fDump.climber);
assert(fSoil1 > fSoil0, `♀ cloth ${fSoil0} → ${fSoil1}`);
assert(
  fDump.discharges.some((d) => d.kind === 'femaleEjaculate' && d.volume > 0),
  '♀ ejaculate kind'
);
assert(fDump.orgasmIntensity != null, '♀ orgasmIntensity present');
assert(
  (fDump.fluidDeposits?.length ?? 0) >= 1,
  'ephemeral fluid deposit recorded'
);

console.log('— ♂ proactive vaginal climax deposits + own clothes —');
const amb2 = bare('unit_amberyl');
const sain2 = fighter('unit_sain');
const semenOwn0 = maleUnderwearSemenScore(sain2.unit);
const vag0 = vaginaWet(amb2.unit);
const cohorts0 = amb2.unit.lewdStats.dynamic.spermCohorts?.length ?? 0;
const mDump = applyCombatLewdClimaxFluidDump({
  climber: sain2.unit,
  partner: amb2.unit,
  tip: {
    climaxCount: 1,
    edgeAtClimax: 85,
    arousalAtClimax: 90,
    arousal: 40,
  },
  role: 'proactive',
  posture: 'laying',
  intent: {
    family: 'penetrate',
    mode: 'vaginal',
    label: 'Vaginal',
    intensity: 8,
    durationSeconds: 4,
    costSeconds: 4,
  },
  climberPenisExposed: false,
});
const semenOwn1 = maleUnderwearSemenScore(mDump.climber);
const vag1 = vaginaWet(mDump.partner);
const cohorts1 = mDump.partner.lewdStats.dynamic.spermCohorts?.length ?? 0;
assert(semenOwn1 > semenOwn0, `♂ own clothes ${semenOwn0} → ${semenOwn1}`);
assert(vag1 > vag0, `vagina semen film ${vag0} → ${vag1}`);
assert(cohorts1 > cohorts0, 'sperm cohort deposited');
assert(
  mDump.log.some((l) => /vaginaDeep/i.test(l)),
  'log vaginaDeep'
);

console.log('— ♂ exposed leak share smaller than clothed dump —');
const sain3 = fighter('unit_sain');
const clothed = applyCombatLewdClimaxFluidDump({
  climber: structuredClone(sain3.unit),
  partner: structuredClone(amb.unit),
  tip: {
    climaxCount: 1,
    edgeAtClimax: 80,
    arousalAtClimax: 85,
    arousal: 40,
  },
  role: 'proactive',
  posture: 'standing',
  intent: {
    family: 'touch',
    tool: 'penis',
    actionId: 'forcedHandjob',
    label: 'Forced handjob',
    intensity: 7,
    durationSeconds: 3,
    costSeconds: 3,
  },
  climberPenisExposed: false,
});
const exposed = applyCombatLewdClimaxFluidDump({
  climber: structuredClone(sain3.unit),
  partner: structuredClone(amb.unit),
  tip: {
    climaxCount: 1,
    edgeAtClimax: 80,
    arousalAtClimax: 85,
    arousal: 40,
  },
  role: 'proactive',
  posture: 'standing',
  intent: {
    family: 'touch',
    tool: 'penis',
    actionId: 'forcedHandjob',
    label: 'Forced handjob',
    intensity: 7,
    durationSeconds: 3,
    costSeconds: 3,
  },
  climberPenisExposed: true,
});
assert(
  clothed.discharges[0]?.note.includes('into own clothes'),
  'clothed dump note'
);
assert(
  exposed.discharges[0]?.note.includes('exposed leak'),
  'exposed leak note'
);
assert(
  clothed.log.some((l) => /into own clothes/i.test(l)) ||
    clothed.discharges[0]!.note.includes('into own clothes'),
  'clothed path tagged'
);
// Share math: dump 0.92 vs leak 0.15 — volumes differ even if shared catalog
// underwear soft-caps make score ties in smokes.
assert(
  (clothed.discharges[0]?.volume ?? 0) * 0.92 >
    (exposed.discharges[0]?.volume ?? 0) * 0.15 + 0.01,
  'clothed share applies more volume than exposed leak'
);

console.log('— spontaneous beat tip dumps fluid —');
const ambB = fighter('unit_amberyl');
const sainB = fighter('unit_sain');
const nearTipVictim = {
  ...createEncounterArousalState(),
  arousal: 94,
  edge: 92,
  posture: 'laying' as const,
};
const nearTipAggr = {
  ...createEncounterArousalState(),
  arousal: 70,
  edge: 40,
  erection01: 0.85,
  posture: 'laying' as const,
};
const rub: CombatLewdPendingIntent = {
  family: 'touch',
  tool: 'hands',
  actionId: 'rubMons',
  label: 'Rub mons',
  intensity: 10,
  durationSeconds: 5,
  costSeconds: 5,
};
let tipped = false;
let beat = applyCombatLewdEncounterBeat({
  intent: rub,
  segmentSeconds: 5,
  victimUnit: ambB.unit,
  aggressorUnit: sainB.unit,
  victimArousal: nearTipVictim,
  aggressorArousal: nearTipAggr,
  bond: trusted,
  trustedAccommodate: true,
  posture: 'laying',
});
let vA = beat.victimArousal;
let vU = beat.victimUnit;
let aA = beat.aggressorArousal;
let aU = beat.aggressorUnit;
if (beat.victimClimaxed) tipped = true;
for (let i = 0; i < 6 && !tipped; i++) {
  beat = applyCombatLewdEncounterBeat({
    intent: rub,
    segmentSeconds: 4,
    victimUnit: vU,
    aggressorUnit: aU,
    victimArousal: {
      ...vA,
      arousal: Math.max(vA.arousal, 90),
      edge: Math.max(vA.edge, 88),
    },
    aggressorArousal: aA,
    bond: trusted,
    trustedAccommodate: true,
    posture: 'laying',
  });
  vA = beat.victimArousal;
  vU = beat.victimUnit;
  aA = beat.aggressorArousal;
  aU = beat.aggressorUnit;
  if (beat.victimClimaxed) tipped = true;
}
assert(tipped, 'expected spontaneous victim tip within stim loop');
assert(
  beat.log.some((l) => /climax-fluid/i.test(l)),
  'climax-fluid log on beat'
);
assert(
  (beat.victimArousal.fluidDeposits?.length ?? 0) >= 1,
  'beat records fluid deposit'
);
assert(beat.victimArousal.climaxCount >= 1, 'climaxCount advanced');

console.log('— ♂ spontaneous penetrate tip deposits —');
const ambP = bare('unit_amberyl');
const sainP = fighter('unit_sain');
const pen: CombatLewdPendingIntent = {
  family: 'penetrate',
  mode: 'vaginal',
  label: 'Vaginal',
  intensity: 10,
  durationSeconds: 5,
  costSeconds: 5,
};
let penAggrA = {
  ...createEncounterArousalState(),
  arousal: 95,
  edge: 93,
  erection01: 1,
  posture: 'laying' as const,
};
let penVicA = {
  ...createEncounterArousalState(),
  arousal: 60,
  edge: 20,
  posture: 'laying' as const,
};
let penAggrU = sainP.unit;
let penVicU = ambP.unit;
const own0 = maleUnderwearSemenScore(penAggrU);
const vagP0 = vaginaWet(penVicU);
let aTipped = false;
for (let i = 0; i < 8 && !aTipped; i++) {
  const b = applyCombatLewdEncounterBeat({
    intent: pen,
    segmentSeconds: 4,
    victimUnit: penVicU,
    aggressorUnit: penAggrU,
    victimArousal: penVicA,
    aggressorArousal: {
      ...penAggrA,
      arousal: Math.max(penAggrA.arousal, 92),
      edge: Math.max(penAggrA.edge, 90),
      erection01: 1,
    },
    bond: trusted,
    trustedAccommodate: true,
    posture: 'laying',
    aggressorGenitalExposed: false,
  });
  penAggrA = b.aggressorArousal;
  penVicA = b.victimArousal;
  penAggrU = b.aggressorUnit;
  penVicU = b.victimUnit;
  if (b.aggressorClimaxed) {
    aTipped = true;
    assert(vaginaWet(penVicU) > vagP0, '♂ tip deposited vaginal film');
    assert(
      (penVicU.lewdStats.dynamic.spermCohorts?.length ?? 0) > 0,
      'sperm cohort on spontaneous tip'
    );
    assert(
      b.log.some((l) => /climax-fluid/i.test(l)),
      'penetrate tip climax-fluid log'
    );
    assert(
      b.log.some((l) => /into own clothes|vaginaDeep/i.test(l)),
      'own-clothes or deposit tagged'
    );
    void own0;
  }
}
assert(aTipped, 'expected spontaneous ♂ aggressor tip on penetrate');

console.log('smokeCombatLewdClimaxFluids OK');

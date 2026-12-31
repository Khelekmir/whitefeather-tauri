/**
 * Smoke: combat-lewd Touch/Penetrate accrues ♀ secretion/cloth + ♂ precum.
 * Run: npx tsx scripts/smokeCombatLewdWetness.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import type { CombatLewdPendingIntent } from '../src/data/combat/combatLewdActions.ts';
import {
  applyCombatLewdEncounterBeat,
  combatLewdGenitalFlags,
} from '../src/utils/combat/combatLewdEncounterBeat.ts';
import {
  createCombatLewdSession,
  telegraphCombatLewdIntent,
} from '../src/utils/combat/combatLewdSession.ts';
import { resolveCombatLewdAccommodate } from '../src/utils/combat/combatLewdResolve.ts';
import {
  beginForcePostureAttempt,
  resolveForcePostureAccommodate,
} from '../src/utils/combat/forcePosture.ts';
import { buildSubdueHold } from '../src/utils/combat/subdueHold.ts';
import { createEncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';
import {
  getEquippedItem,
  soilBagForRegion,
  soilIntensity,
} from '../src/utils/lewd/fluidSoil.ts';
import { blendOrificeSlick } from '../src/utils/lewd/orificeSlick.ts';
import { depositLubricantOnOrifice } from '../src/utils/lewd/actLubricantDeposit.ts';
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

/** Clear cloth stack so penetrate can commit (mid-act slick test). */
function bareGroin(f: ReturnType<typeof fighter>): ReturnType<typeof fighter> {
  const next = structuredClone(f);
  next.unit.equipment = {
    ...next.unit.equipment,
    underwear: null,
    leg: null,
    shirt: null,
    undershirt: null,
    chest: null,
    waist: null,
  };
  return next;
}

function vaginaWet01(unit: ReturnType<typeof fighter>['unit']): number {
  return blendOrificeSlick(unit.lewdStats.dynamic.orificeSlick?.vagina).wet01;
}

function crotchArousalSoil(unit: ReturnType<typeof fighter>['unit']): number {
  const item = getEquippedItem(unit, 'underwear');
  if (!item) return 0;
  const bag = soilBagForRegion(item, 'crotch') ?? item.lewdStats.soiled;
  if (!bag) return 0;
  return (
    soilIntensity(bag.arousalFluid ?? { wet: 0, dry: 0 }) +
    soilIntensity(bag.vaginalDischarge ?? { wet: 0, dry: 0 })
  );
}

const trusted: BondSnapshot = {
  trust: 70,
  affection: 65,
  desire: 40,
  familiarity: 50,
  respect: 55,
  warmth: 50,
  desireHeat: 20,
  hurt: 0,
  irritation: 0,
  suspicion: 0,
  guilt: 0,
};

console.log('— genital flags —');
assert(
  combatLewdGenitalFlags({
    family: 'touch',
    tool: 'hands',
    actionId: 'rubMons',
    label: 'Rub mons',
    intensity: 6,
    durationSeconds: 4,
    costSeconds: 4,
  }).victimGenital,
  'rubMons victim'
);
assert(
  combatLewdGenitalFlags({
    family: 'penetrate',
    mode: 'vaginal',
    label: 'Vaginal',
    intensity: 6,
    durationSeconds: 6,
    costSeconds: 6,
  }).aggressorGenital,
  'vaginal both'
);

console.log('— ♀ victim genital touch → orifice / cloth —');
const amb = fighter('unit_amberyl');
const sain = fighter('unit_sain');
const rub: CombatLewdPendingIntent = {
  family: 'touch',
  tool: 'hands',
  actionId: 'rubMons',
  label: 'Rub mons',
  intensity: 8,
  durationSeconds: 6,
  costSeconds: 6,
};
const wet0 = vaginaWet01(amb.unit);
const cloth0 = crotchArousalSoil(amb.unit);
// Seed encounter arousal high enough to pass secrete gate
const seededVictim = {
  ...createEncounterArousalState(),
  arousal: 55,
  posture: 'standing' as const,
};
const seededAggr = {
  ...createEncounterArousalState(),
  arousal: 40,
  posture: 'standing' as const,
};
const beat = applyCombatLewdEncounterBeat({
  intent: rub,
  segmentSeconds: 6,
  victimUnit: amb.unit,
  aggressorUnit: sain.unit,
  victimArousal: seededVictim,
  aggressorArousal: seededAggr,
  bond: trusted,
  trustedAccommodate: true,
  posture: 'standing',
});
const wet1 = vaginaWet01(beat.victimUnit);
const cloth1 = crotchArousalSoil(beat.victimUnit);
assert(wet1 > wet0, `orifice ${wet0} → ${wet1}`);
assert(
  cloth1 > cloth0 || wet1 > wet0 + 0.001,
  `cloth/orifice moved cloth ${cloth0}→${cloth1}`
);
assert(
  beat.log.some((l) => /wet|secretion|slick/i.test(l)),
  'wet log'
);

console.log('— ♂ aggressor penetrate → precum —');
const semen0 = maleUnderwearSemenScore(sain.unit);
const pen: CombatLewdPendingIntent = {
  family: 'penetrate',
  mode: 'vaginal',
  label: 'Vaginal',
  intensity: 8,
  durationSeconds: 8,
  costSeconds: 8,
};
const maleSeed = {
  ...createEncounterArousalState(),
  arousal: 50,
  erection01: 0.7,
  posture: 'standing' as const,
};
const penBeat = applyCombatLewdEncounterBeat({
  intent: pen,
  segmentSeconds: 8,
  victimUnit: amb.unit,
  aggressorUnit: sain.unit,
  victimArousal: { ...seededVictim, arousal: 60 },
  aggressorArousal: maleSeed,
  bond: trusted,
  trustedAccommodate: true,
  posture: 'standing',
});
const semen1 = maleUnderwearSemenScore(penBeat.aggressorUnit);
assert(semen1 > semen0, `precum soil ${semen0} → ${semen1}`);
assert(
  penBeat.log.some((l) => /precum|wet/i.test(l)),
  'precum log'
);

console.log('— resolve path mutates fighters across mid-act —');
const ambExposed = bareGroin({
  ...amb,
  unit: depositLubricantOnOrifice(amb.unit, 'vagina', 'saliva', 0.85).unit,
});
const hold = buildSubdueHold(sain, ambExposed, 'chest');
const attempt = beginForcePostureAttempt({
  aggressor: sain,
  victim: ambExposed,
  aggressorSide: 'right',
  victimSide: 'left',
  intent: 'standingPinFront',
  hold,
});
const resolve = resolveForcePostureAccommodate(attempt);
let session = createCombatLewdSession({
  attempt,
  resolve,
  victim: ambExposed,
});
session = {
  ...session,
  aggressorGenitalExposed: true,
  victimArousal: { ...session.victimArousal, arousal: 50, edge: 10 },
  aggressorArousal: {
    ...session.aggressorArousal,
    arousal: 45,
    edge: 10,
    erection01: 0.65,
  },
};
const longPen: CombatLewdPendingIntent = {
  family: 'penetrate',
  mode: 'vaginal',
  label: 'Vaginal',
  intensity: 7,
  durationSeconds: 10,
  costSeconds: 10,
};
session = telegraphCombatLewdIntent(session, longPen);
const vWetBefore = vaginaWet01(ambExposed.unit);
const first = resolveCombatLewdAccommodate({
  session,
  aggressor: {
    ...sain,
    unit: {
      ...sain.unit,
      lewdStats: structuredClone(sain.unit.lewdStats),
    },
  },
  victim: ambExposed,
  remainingSeconds: 10,
  bond: trusted,
  trustedAccommodateArousal: true,
  rng: () => 0.99,
});
assert(first.retelegraphed, 'split');
const vWetMid = vaginaWet01(first.victim.unit);
const aSemMid = maleUnderwearSemenScore(first.aggressor.unit);
// Friction spend can pull a heavy pre-lube film down; film must remain usable.
assert(vWetMid > 0.2, `victim slick mid still present ${vWetMid}`);
assert(
  first.log.some((l) => /wet|secretion|slick|precum|lube/i.test(l)),
  'mid-act wet/lube log'
);

const second = resolveCombatLewdAccommodate({
  session: first.session,
  aggressor: first.aggressor,
  victim: first.victim,
  remainingSeconds: first.remainingSeconds,
  bond: trusted,
  trustedAccommodateArousal: true,
  rng: () => 0.99,
});
const vWetEnd = vaginaWet01(second.victim.unit);
const aSemEnd = maleUnderwearSemenScore(second.aggressor.unit);
assert(vWetEnd > 0.15, `victim slick end still present ${vWetEnd}`);
assert(aSemEnd >= aSemMid, `aggr precum end ${aSemMid}→${aSemEnd}`);

console.log(
  `♀ orifice ${vWetBefore.toFixed(3)}→${vWetMid.toFixed(3)}→${vWetEnd.toFixed(3)} · ♂ precum score ${aSemEnd.toFixed(1)}`
);
console.log('smokeCombatLewdWetness OK');

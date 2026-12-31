/**
 * Smoke: kind-weighted orificeSlick friction spend (oil lasts; spit burns).
 * Includes intercrural thighGap + panty wick.
 * Run: npx tsx scripts/smokeFrictionSlickSpend.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import {
  addOrificeSlickLayer,
  blendOrificeSlick,
  spendOrificeSlickFriction,
} from '../src/utils/lewd/orificeSlick.ts';
import {
  applyChannelFrictionSpend,
  applyFrictionSpendToUnit,
  applyPartneredFrictionSpend,
  frictionLoad01,
  slickSiteFromTarget,
  transferIntercruralLubeToThighGap,
  underwearCoversCrotch,
} from '../src/utils/lewd/frictionSlickSpend.ts';
import { applyOrificeOil } from '../src/utils/lewd/actLubricantDeposit.ts';
import { clearAnalSlick } from '../src/utils/lewd/orificePlayState.ts';
import { applyCombatLewdEncounterBeat } from '../src/utils/combat/combatLewdEncounterBeat.ts';
import { createEncounterArousalState } from '../src/utils/lewd/encounterArousal.ts';
import type { LewdChannel } from '../src/utils/lewd/lewdChannels.ts';
import { getDetailedItem } from '../src/data/starters/combatCastInventory.ts';
import { applySoilToEquippedCloth } from '../src/utils/lewd/fluidSoil.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

/** Reset shared catalog underwear soil so smokes don't leak across cases. */
function clearUnderwearSoil(unitId: string): void {
  const unit = getDetailedCharacter(unitId);
  const und = getDetailedItem(unit?.equipment?.underwear ?? '');
  if (!und) return;
  const empty = {
    arousalFluid: { wet: 0, dry: 0 },
    vaginalDischarge: { wet: 0, dry: 0 },
    semen: { wet: 0, dry: 0 },
    blood: { wet: 0, dry: 0 },
    sweat: { wet: 0, dry: 0 },
    urine: { wet: 0, dry: 0 },
  };
  und.lewdStats = {
    ...und.lewdStats,
    soiled: empty,
    soiledByRegion: {
      ...(und.lewdStats.soiledByRegion ?? {}),
      crotch: empty,
    },
  };
}

console.log('— catalog burn: oil << saliva —');
const spitLayers = addOrificeSlickLayer(undefined, 'saliva', 0.4);
const oilLayers = addOrificeSlickLayer(undefined, 'oilRefined', 0.4);
const load = frictionLoad01({ intensity: 7, tier: 'insert' });
const spitSpend = spendOrificeSlickFriction(spitLayers, {
  seconds: 12,
  frictionLoad01: load,
});
const oilSpend = spendOrificeSlickFriction(oilLayers, {
  seconds: 12,
  frictionLoad01: load,
});
assert(spitSpend.spent01 > oilSpend.spent01 * 3, 'spit burns much faster than oil');
assert(oilSpend.wetAfter > 0.35, `oil still wet ${oilSpend.wetAfter}`);
assert(spitSpend.wetAfter < spitSpend.wetBefore * 0.85, 'spit thins under insert');

console.log('— proportional mixed film —');
const mixed = addOrificeSlickLayer(
  addOrificeSlickLayer(undefined, 'saliva', 0.25),
  'oilRefined',
  0.25
);
const mixedSpend = spendOrificeSlickFriction(mixed, {
  seconds: 10,
  frictionLoad01: load,
});
const spitLeft = mixedSpend.layers.find((l) => l.kind === 'saliva')?.amount01 ?? 0;
const oilLeft = mixedSpend.layers.find((l) => l.kind === 'oilRefined')?.amount01 ?? 0;
assert(oilLeft > spitLeft, `oil remains above spit (${oilLeft} > ${spitLeft})`);

console.log('— cleavage site + mammary channel spend —');
assert(slickSiteFromTarget('breast') === 'cleavage', 'breast→cleavage');
assert(slickSiteFromTarget('anus') === 'anus', 'anus');
let amb = structuredClone(getDetailedCharacter('unit_amberyl')!);
amb = clearAnalSlick(amb);
const oiledCleavage = applyOrificeOil(amb, 'cleavage', 'oilRefined');
amb = oiledCleavage.unit;
const beforeC = blendOrificeSlick(amb.lewdStats.dynamic.orificeSlick?.cleavage);
const mammaryCh: LewdChannel[] = [
  {
    actorPart: 'penisShaft',
    targetPart: 'breast',
    actionId: 'frotMale',
    intensity: 6,
  },
];
const mam = applyChannelFrictionSpend(amb, mammaryCh, 8);
const afterC = blendOrificeSlick(mam.unit.lewdStats.dynamic.orificeSlick?.cleavage);
assert(afterC.wet01 < beforeC.wet01, 'mammary spends cleavage');
assert(mam.note && /cleavage/i.test(mam.note), `note ${mam.note}`);

console.log('— anal spit goes dry under sustained insert; oil holds —');
let dryAnal = clearAnalSlick(structuredClone(getDetailedCharacter('unit_amberyl')!));
dryAnal = {
  ...dryAnal,
  lewdStats: {
    ...dryAnal.lewdStats,
    dynamic: {
      ...dryAnal.lewdStats.dynamic,
      orificeSlick: {
        ...dryAnal.lewdStats.dynamic.orificeSlick,
        anus: addOrificeSlickLayer(undefined, 'saliva', 0.35),
      },
    },
  },
};
const insertCh: LewdChannel[] = [
  {
    actorPart: 'penisShaft',
    targetPart: 'anus',
    actionId: 'thrust',
    intensity: 7,
  },
];
let spitAnal = dryAnal;
for (let i = 0; i < 4; i++) {
  spitAnal = applyChannelFrictionSpend(spitAnal, insertCh, 6).unit;
}
const spitEnd = blendOrificeSlick(spitAnal.lewdStats.dynamic.orificeSlick?.anus);
assert(spitEnd.wet01 < 0.12, `spit anal nearly dry ${spitEnd.wet01}`);

let oilAnal = applyOrificeOil(clearAnalSlick(structuredClone(getDetailedCharacter('unit_amberyl')!)), 'anus', 'oilRefined').unit;
for (let i = 0; i < 4; i++) {
  oilAnal = applyChannelFrictionSpend(oilAnal, insertCh, 6).unit;
}
const oilEnd = blendOrificeSlick(oilAnal.lewdStats.dynamic.orificeSlick?.anus);
assert(oilEnd.wet01 > 0.25, `oil anal still useful ${oilEnd.wet01}`);

console.log('— combat penetrate beat spends anus film —');
const loads = new Map([['anus' as const, frictionLoad01({ intensity: 6, tier: 'insert', mult: 1.05 })]]);
const combatUnit = applyFrictionSpendToUnit(
  {
    ...clearAnalSlick(structuredClone(getDetailedCharacter('unit_amberyl')!)),
    lewdStats: {
      ...getDetailedCharacter('unit_amberyl')!.lewdStats,
      dynamic: {
        ...getDetailedCharacter('unit_amberyl')!.lewdStats.dynamic,
        orificeSlick: {
          anus: addOrificeSlickLayer(undefined, 'saliva', 0.3),
        },
      },
    },
  },
  loads,
  5
);
assert((combatUnit.spentByOrifice.anus ?? 0) > 0.01, 'combat-style spend');

const sain = structuredClone(getDetailedCharacter('unit_sain')!);
const beatVictim = applyOrificeOil(
  clearAnalSlick(structuredClone(getDetailedCharacter('unit_amberyl')!)),
  'anus',
  'oilImprovised'
).unit;
const beforeBeat = blendOrificeSlick(beatVictim.lewdStats.dynamic.orificeSlick?.anus);
const beat = applyCombatLewdEncounterBeat({
  intent: {
    family: 'penetrate',
    mode: 'anal',
    label: 'Anal',
    intensity: 6,
    durationSeconds: 5,
    costSeconds: 5,
  },
  segmentSeconds: 5,
  victimUnit: beatVictim,
  aggressorUnit: sain,
  victimArousal: createEncounterArousalState(),
  aggressorArousal: createEncounterArousalState(),
  rng: () => 0,
});
const afterBeat = blendOrificeSlick(beat.victimUnit.lewdStats.dynamic.orificeSlick?.anus);
assert(afterBeat.wet01 < beforeBeat.wet01, 'combat anal beat spends lube');
assert(beat.log.some((l) => /friction/i.test(l)), `combat log ${beat.log.join(' | ')}`);

console.log('— intercrural thighGap + panty wick —');
assert(slickSiteFromTarget('thighInner') === 'thighGap', 'thigh→thighGap');
{
  let fem = structuredClone(getDetailedCharacter('unit_amberyl')!);
  assert(underwearCoversCrotch(fem), 'amberyl starts with covering underwear');
  // Saturate gusset with arousal fluid.
  applySoilToEquippedCloth(fem, 'arousalFluid', 0.45);
  const und = getDetailedItem(fem.equipment!.underwear!);
  assert(und, 'underwear item');
  const beforeGap = blendOrificeSlick(fem.lewdStats.dynamic.orificeSlick?.thighGap);
  const wick = transferIntercruralLubeToThighGap({
    thighOwner: fem,
    seconds: 5,
    frictionLoad01: frictionLoad01({ intensity: 6, tier: 'intercrural' }),
  });
  fem = wick.unit;
  assert(wick.source === 'panty', `source ${wick.source}`);
  assert(wick.transferred01 > 0.01, `transferred ${wick.transferred01}`);
  const afterGap = blendOrificeSlick(fem.lewdStats.dynamic.orificeSlick?.thighGap);
  assert(afterGap.wet01 > beforeGap.wet01, 'thighGap gained from panty');

  // Dry panties: no wick.
  clearUnderwearSoil('unit_lucy');
  let dryFem = structuredClone(getDetailedCharacter('unit_lucy')!);
  const dryWick = transferIntercruralLubeToThighGap({
    thighOwner: dryFem,
    seconds: 5,
    frictionLoad01: 0.8,
  });
  assert(dryWick.transferred01 < 0.001, 'dry panty no wick');

  // Partnered intercruralSqueeze spends thighGap when panties are dry
  // (oil burn is tiny; saturated gusset wick would refill and mask it).
  clearUnderwearSoil('unit_amberyl');
  let thighOwner = applyOrificeOil(
    structuredClone(getDetailedCharacter('unit_amberyl')!),
    'thighGap',
    'oilRefined'
  ).unit;
  const beforeOil = blendOrificeSlick(
    thighOwner.lewdStats.dynamic.orificeSlick?.thighGap
  );
  const male = structuredClone(getDetailedCharacter('unit_sain')!);
  const ic: LewdChannel[] = [
    {
      actorPart: 'thighInner',
      targetPart: 'penisShaft',
      actionId: 'intercruralSqueeze',
      intensity: 6,
    },
  ];
  const partnered = applyPartneredFrictionSpend({
    recipient: male,
    proactive: thighOwner,
    channels: ic,
    holdSeconds: 8,
  });
  thighOwner = partnered.proactive;
  const afterOil = blendOrificeSlick(
    thighOwner.lewdStats.dynamic.orificeSlick?.thighGap
  );
  assert(afterOil.wet01 < beforeOil.wet01, 'intercrural spends thighGap');
  assert(
    partnered.note && /friction thighGap/i.test(partnered.note),
    `note ${partnered.note}`
  );

  // Saturated panties: wick can raise net wet while oil layer still thins.
  applySoilToEquippedCloth(thighOwner, 'arousalFluid', 0.5);
  const oilBeforeWick =
    thighOwner.lewdStats.dynamic.orificeSlick?.thighGap?.find(
      (l) => l.kind === 'oilRefined'
    )?.amount01 ?? 0;
  const wickSpend = applyPartneredFrictionSpend({
    recipient: structuredClone(getDetailedCharacter('unit_sain')!),
    proactive: thighOwner,
    channels: ic,
    holdSeconds: 8,
  });
  thighOwner = wickSpend.proactive;
  const oilAfterWick =
    thighOwner.lewdStats.dynamic.orificeSlick?.thighGap?.find(
      (l) => l.kind === 'oilRefined'
    )?.amount01 ?? 0;
  assert(oilAfterWick < oilBeforeWick, 'oil layer thins under wick+spend');
  assert(
    wickSpend.note && /panty wick/i.test(wickSpend.note),
    `wick note ${wickSpend.note}`
  );
  assert(
    wickSpend.note && /friction thighGap/i.test(wickSpend.note),
    `friction note ${wickSpend.note}`
  );

  // Bare crotch: vagina slick weeps into thighGap (no panty barrier).
  clearUnderwearSoil('unit_amberyl');
  let bare = structuredClone(getDetailedCharacter('unit_amberyl')!);
  bare = {
    ...bare,
    equipment: { ...bare.equipment, underwear: undefined },
    lewdStats: {
      ...bare.lewdStats,
      dynamic: {
        ...bare.lewdStats.dynamic,
        orificeSlick: {
          ...bare.lewdStats.dynamic.orificeSlick,
          vagina: addOrificeSlickLayer(
            bare.lewdStats.dynamic.orificeSlick?.vagina,
            'vaginalSecretion',
            0.5
          ),
        },
      },
    },
  };
  const bareBefore = blendOrificeSlick(bare.lewdStats.dynamic.orificeSlick?.thighGap);
  const bareWick = transferIntercruralLubeToThighGap({
    thighOwner: bare,
    seconds: 5,
    frictionLoad01: 0.9,
  });
  assert(bareWick.source === 'bareVagina', `bare source ${bareWick.source}`);
  assert(bareWick.transferred01 > 0.005, `bare weep ${bareWick.transferred01}`);
  const bareAfter = blendOrificeSlick(
    bareWick.unit.lewdStats.dynamic.orificeSlick?.thighGap
  );
  assert(bareAfter.wet01 > bareBefore.wet01, 'bare weep fills thighGap');

  // Combat intercrural beat (dry panties so spend is visible on wet01).
  clearUnderwearSoil('unit_amberyl');
  const icVictim = applyOrificeOil(
    structuredClone(getDetailedCharacter('unit_amberyl')!),
    'thighGap',
    'oilImprovised'
  ).unit;
  const beforeIc = blendOrificeSlick(icVictim.lewdStats.dynamic.orificeSlick?.thighGap);
  const icBeat = applyCombatLewdEncounterBeat({
    intent: {
      family: 'touch',
      tool: 'penis',
      actionId: 'intercrural',
      label: 'Intercrural',
      intensity: 6,
      durationSeconds: 5,
      costSeconds: 5,
    },
    segmentSeconds: 5,
    victimUnit: icVictim,
    aggressorUnit: structuredClone(getDetailedCharacter('unit_sain')!),
    victimArousal: createEncounterArousalState(),
    aggressorArousal: createEncounterArousalState(),
  });
  const afterIc = blendOrificeSlick(
    icBeat.victimUnit.lewdStats.dynamic.orificeSlick?.thighGap
  );
  assert(afterIc.wet01 < beforeIc.wet01, 'combat intercrural spends thighGap');
  clearUnderwearSoil('unit_amberyl');
  clearUnderwearSoil('unit_lucy');
}

console.log('smokeFrictionSlickSpend OK');

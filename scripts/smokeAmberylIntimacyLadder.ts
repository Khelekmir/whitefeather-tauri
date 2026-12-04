/**
 * Amberyl intimacy-gate ladder: how far bonds must climb before she accepts
 * light skinship vs sexual advances from Sain (M, native) and Florina (F, non-native).
 *
 * Usage: npx tsx scripts/smokeAmberylIntimacyLadder.ts
 */

import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { lewdActionList, lewdBits } from '../src/data/lewd/lewdCatalog.ts';
import type {
  LongTermRelationshipId,
  ShortTermRelationshipId,
} from '../src/data/social/relationships.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import {
  bondFromEdge,
  effectiveOrientationResistance,
  intimacyAllowedForAct,
  intimacyBudgetFromBond,
  isSkinshipIntimacyTier,
  type BondSnapshot,
} from '../src/utils/lewd/intimacyBond.ts';
import { LEWD_TUNING as T } from '../src/utils/lewd/lewdTuning.ts';
import {
  hasNativeAttractionToward,
  orientationResistance01,
  sexualDesireSoftCap,
} from '../src/utils/social/orientationDesire.ts';
import {
  ensureBidirectional,
  getEdge,
  setLongTerm,
  setShortTerm,
  sexualDesireAllowed,
  type RelationshipGraph,
} from '../src/utils/social/relationshipState.ts';

const AMBER = 'unit_amberyl';
const SAIN = 'unit_sain';
const FLORINA = 'unit_florina';

type LadderRung = {
  id: string;
  label: string;
  lt: Partial<Record<LongTermRelationshipId, number>>;
  st?: Partial<Record<ShortTermRelationshipId, number>>;
};

/** Amberyl → partner directed rungs (her perception of them). */
const LADDER: LadderRung[] = [
  {
    id: 'stranger',
    label: 'stranger (cold)',
    lt: { trust: 20, affection: 15, desire: 0, familiarity: 5, respect: 40 },
    st: { warmth: 0, desireHeat: 0, suspicion: 10 },
  },
  {
    id: 'acquaint',
    label: 'acquaintance (known)',
    lt: { trust: 45, affection: 40, desire: 5, familiarity: 30, respect: 50 },
    st: { warmth: 10, desireHeat: 0 },
  },
  {
    id: 'trusted',
    label: 'trusted friend (skinship OK)',
    lt: { trust: 70, affection: 65, desire: 12, familiarity: 55, respect: 60 },
    st: { warmth: 30, desireHeat: 5 },
  },
  {
    id: 'warm',
    label: 'warm / crush (seed≈Sain)',
    lt: { trust: 58, affection: 62, desire: 48, familiarity: 40, respect: 55 },
    st: { warmth: 25, desireHeat: 15 },
  },
  {
    id: 'infatuated',
    label: 'infatuated (romance open)',
    lt: { trust: 78, affection: 82, desire: 62, familiarity: 65, respect: 70 },
    st: { warmth: 45, desireHeat: 35 },
  },
  {
    id: 'lovers',
    label: 'lovers (sex open)',
    lt: { trust: 88, affection: 90, desire: 78, familiarity: 80, respect: 78 },
    st: { warmth: 55, desireHeat: 48 },
  },
  {
    id: 'ff_close_capped',
    label: 'F→F close (desire capped ~38)',
    lt: { trust: 88, affection: 85, desire: 38, familiarity: 90, respect: 70 },
    st: { warmth: 40, desireHeat: 20 },
  },
  {
    id: 'ff_whitefeather',
    label: 'F→F after whitefeather flip',
    lt: { trust: 88, affection: 90, desire: 70, familiarity: 85, respect: 75 },
    st: { warmth: 50, desireHeat: 40 },
  },
];

type ActProbe = {
  id: string;
  tier: 'skinship' | 'breast' | 'genital' | 'penetrative';
  actionId: string;
  actorPart: string;
  targetPart: string;
  intensity: number;
  needsPenis?: boolean;
};

/** Advances directed at Amberyl (F recipient). */
const ACTS: ActProbe[] = [
  {
    id: 'hold_shoulder',
    tier: 'skinship',
    actionId: 'handHold',
    actorPart: 'handPalm',
    targetPart: 'shoulder',
    intensity: 2,
  },
  {
    id: 'kiss_lips',
    tier: 'skinship',
    actionId: 'kissLips',
    actorPart: 'lips',
    targetPart: 'lips',
    intensity: 2,
  },
  {
    id: 'kiss_neck',
    tier: 'skinship',
    actionId: 'kissLips',
    actorPart: 'lips',
    targetPart: 'neckSide',
    intensity: 2,
  },
  {
    id: 'palm_breast',
    tier: 'breast',
    actionId: 'palmRub',
    actorPart: 'handPalm',
    targetPart: 'breast',
    intensity: 3,
  },
  {
    id: 'thumb_nipple',
    tier: 'breast',
    actionId: 'thumbRub',
    actorPart: 'handFinger',
    targetPart: 'nipple',
    intensity: 3,
  },
  {
    id: 'stroke_mons',
    tier: 'genital',
    actionId: 'fingerStroke',
    actorPart: 'handFinger',
    targetPart: 'monsVenus',
    intensity: 4,
  },
  {
    id: 'thumb_clit',
    tier: 'genital',
    actionId: 'thumbRub',
    actorPart: 'handFinger',
    targetPart: 'clitoris',
    intensity: 5,
  },
  {
    id: 'finger_vagina',
    tier: 'penetrative',
    actionId: 'fingerProbe',
    actorPart: 'handFinger',
    targetPart: 'vaginaShallow',
    intensity: 5,
  },
  {
    id: 'thrust_vagina',
    tier: 'penetrative',
    actionId: 'thrust',
    actorPart: 'penisShaft',
    targetPart: 'vaginaShallow',
    intensity: 6,
    needsPenis: true,
  },
];

function bodyBit(sex: 'M' | 'F', part: string): { intimacy: number } {
  const table = lewdBits[sex === 'M' ? 'male' : 'female'] as Record<
    string,
    { intimacy: number }
  >;
  const bit = table[part];
  if (!bit) throw new Error(`missing body part ${sex}.${part}`);
  return bit;
}

function intimacyRequired(act: ActProbe, actorSex: 'M' | 'F'): number {
  const action = (lewdActionList as Record<string, { intimacy: number }>)[
    act.actionId
  ];
  if (!action) throw new Error(`missing action ${act.actionId}`);
  const actorBit = bodyBit(actorSex, act.actorPart);
  const targetBit = bodyBit('F', act.targetPart);
  const genitalOrAnal =
    /^(mons|labia|clitoris|urethra|vagina|perinium|anus|rectum)/i.test(
      act.targetPart
    );
  return (
    action.intimacy * 4.8 +
    (actorBit.intimacy + targetBit.intimacy) * 0.9 +
    3.8 * Math.log1p(act.intensity) +
    (genitalOrAnal ? T.bond.genitalBudgetSurcharge : 0)
  );
}

function applyRung(
  graph: RelationshipGraph,
  from: DetailedUnit,
  to: DetailedUnit,
  rung: LadderRung
): RelationshipGraph {
  let g = ensureBidirectional(graph, from, to);
  // Write non-desire axes first so F→F soft-cap sees full closeness
  // (trust/affection/familiarity/warmth) before Desire is clamped.
  const desireLt = rung.lt.desire;
  const desireHeatSt = rung.st?.desireHeat;
  for (const [id, v] of Object.entries(rung.lt) as [
    LongTermRelationshipId,
    number,
  ][]) {
    if (id === 'desire') continue;
    g = setLongTerm(g, from, to, id, v);
  }
  for (const [id, v] of Object.entries(rung.st ?? {}) as [
    ShortTermRelationshipId,
    number,
  ][]) {
    if (id === 'desireHeat') continue;
    g = setShortTerm(g, from, to, id, v);
  }
  if (desireLt != null) g = setLongTerm(g, from, to, 'desire', desireLt);
  if (desireHeatSt != null) {
    g = setShortTerm(g, from, to, 'desireHeat', desireHeatSt);
  }
  return g;
}

function fmt(n: number, d = 1): string {
  return n.toFixed(d);
}

function pad(s: string, n: number): string {
  return s.length >= n ? s.slice(0, n) : s + ' '.repeat(n - s.length);
}

function evaluatePair(
  title: string,
  amberyl: DetailedUnit,
  partner: DetailedUnit,
  partnerIsFemale: boolean,
  rungs: LadderRung[],
  whitefeatherOverride?: boolean
): void {
  const recipient = whitefeatherOverride
    ? {
        ...amberyl,
        lewdStats: {
          ...amberyl.lewdStats,
          static: { ...amberyl.lewdStats.static, whitefeather: true },
        },
      }
    : amberyl;

  console.log('\n' + '='.repeat(88));
  console.log(title);
  console.log('='.repeat(88));
  console.log(
    `nativeAttraction Amberyl→${partner.name}: ${hasNativeAttractionToward(recipient, partner)} | sexualDesireAllowed: ${sexualDesireAllowed(recipient, partner)}`
  );

  const actorSex: 'M' | 'F' = partnerIsFemale ? 'F' : 'M';
  console.log('\nAct intimacyRequired (bare, intensity as authored):');
  for (const act of ACTS) {
    if (act.needsPenis && partnerIsFemale) continue;
    const req = intimacyRequired(act, actorSex);
    const action = (lewdActionList as Record<string, { intimacy: number }>)[
      act.actionId
    ];
    const targetBit = bodyBit('F', act.targetPart);
    const skin = isSkinshipIntimacyTier(action.intimacy, targetBit.intimacy);
    console.log(
      `  ${pad(act.id, 16)} req=${pad(fmt(req, 1), 6)}  actionInt=${action.intimacy} targetInt=${targetBit.intimacy} skinship=${skin ? 'Y' : 'n'} tier=${act.tier}`
    );
  }

  for (const rung of rungs) {
    let graph: RelationshipGraph = {};
    graph = applyRung(graph, recipient, partner, rung);
    // Mild mirror so bidirectional exists; gate uses Amberyl→partner only
    graph = applyRung(graph, partner, recipient, {
      id: 'mirror',
      label: 'mirror',
      lt: {
        trust: 60,
        affection: 60,
        desire: partnerIsFemale ? 40 : 50,
        familiarity: 40,
        respect: 55,
      },
      st: { warmth: 20, desireHeat: 15 },
    });

    const edge = getEdge(graph, recipient.id, partner.id)!;
    const softCap = sexualDesireSoftCap(recipient, partner, edge);
    // setLongTerm already clamps desire; re-read bond
    const bond: BondSnapshot = bondFromEdge(edge);
    const orient = orientationResistance01(recipient, partner, edge);
    const budgetFull = intimacyBudgetFromBond(bond, orient, 0);

    console.log(
      `\n--- ${rung.label} --- desire=${fmt(bond.desire, 0)} (cap ${softCap}) trust=${fmt(bond.trust, 0)} aff=${fmt(bond.affection, 0)} fam=${fmt(bond.familiarity, 0)} warmth=${fmt(bond.warmth, 0)} heat=${fmt(bond.desireHeat, 0)}`
    );
    console.log(
      `    orientResist=${fmt(orient, 2)}  budget@fullOrient=${fmt(budgetFull, 1)}  (need ≥ req×${T.bond.requirementScale})`
    );

    for (const act of ACTS) {
      if (act.needsPenis && partnerIsFemale) continue;
      const action = (lewdActionList as Record<string, { intimacy: number }>)[
        act.actionId
      ];
      const targetBit = bodyBit('F', act.targetPart);
      const req = intimacyRequired(act, actorSex);
      const orientEff = effectiveOrientationResistance(
        orient,
        action.intimacy,
        targetBit.intimacy
      );
      const budget = intimacyBudgetFromBond(bond, orientEff, 0);
      const allowed = intimacyAllowedForAct(bond, req, orientEff, 0);
      const need = req * T.bond.requirementScale;
      const gap = budget - need;
      console.log(
        `    ${allowed ? 'OK' : 'NO'} ${pad(act.id, 14)} bud=${pad(fmt(budget, 0), 4)} need=${pad(fmt(need, 0), 4)} gap=${gap >= 0 ? '+' : ''}${fmt(gap, 0)} orientEff=${fmt(orientEff, 2)}`
      );
    }
  }
}

function main(): void {
  const amberyl = getDetailedCharacter(AMBER);
  const sain = getDetailedCharacter(SAIN);
  const florina = getDetailedCharacter(FLORINA);
  if (!amberyl || !sain || !florina) {
    throw new Error('missing cast units');
  }

  console.log(
    'Amberyl intimacy ladder — Sain (M native) vs Florina (F non-native)'
  );
  console.log(
    `Amberyl flags: attractedToBoys=${amberyl.lewdStats.static.attractedToBoys} attractedToGirls=${amberyl.lewdStats.static.attractedToGirls} whitefeather=${amberyl.lewdStats.static.whitefeather}`
  );
  console.log(
    `Florina flags: whitewing=${florina.lewdStats.static.whitewing} attractedToGirls=${florina.lewdStats.static.attractedToGirls}`
  );
  console.log(
    `Tuning: desireWeight=${T.bond.desireWeight} genitalSurcharge=${T.bond.genitalBudgetSurcharge} orientTax=${T.bond.orientationResistanceBudgetTax} skinshipAct≤${T.bond.skinshipActionIntimacyMax} skinshipTarget≤${T.bond.skinshipTargetIntimacyMax} skinshipResist×${T.bond.skinshipOrientationResistMult}`
  );

  {
    let graph: RelationshipGraph = {};
    graph = applyRung(graph, amberyl, sain, {
      id: 'seed',
      label: 'cast seed Amberyl→Sain',
      lt: {
        trust: 58,
        affection: 62,
        desire: 48,
        familiarity: 40,
        respect: 55,
      },
      st: { warmth: 25, desireHeat: 15 },
    });
    const edge = getEdge(graph, AMBER, SAIN)!;
    const bond = bondFromEdge(edge);
    const orient = orientationResistance01(amberyl, sain, edge);
    console.log('\nCast seed Amberyl→Sain:');
    console.log(
      `  desire=${bond.desire} trust=${bond.trust} aff=${bond.affection} budget=${fmt(intimacyBudgetFromBond(bond, orient), 1)} orient=${fmt(orient, 2)}`
    );
    console.log(
      '  (No Amberyl↔Florina seed — starts at default/cold unless social play builds it.)'
    );
  }

  evaluatePair(
    'Amberyl receives advances FROM SAIN (male, native attraction)',
    amberyl,
    sain,
    false,
    LADDER.filter((r) => !r.id.startsWith('ff_'))
  );

  evaluatePair(
    'Amberyl receives advances FROM FLORINA (female, NO native attraction yet)',
    amberyl,
    florina,
    true,
    LADDER.filter((r) => r.id !== 'warm' && r.id !== 'ff_whitefeather')
  );

  evaluatePair(
    'Amberyl receives advances FROM FLORINA AFTER whitefeather flag flip',
    amberyl,
    florina,
    true,
    LADDER.filter(
      (r) =>
        r.id === 'ff_whitefeather' || r.id === 'lovers' || r.id === 'trusted'
    ),
    true
  );
}

main();

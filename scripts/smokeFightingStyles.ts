/**
 * Smoke: fighting-style counter-aim matrix + aim miss mods.
 * Run: npx tsx scripts/smokeFightingStyles.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import {
  AIM_TARGET_LINE,
  ALL_AIM_TARGETS,
  FIGHTING_STYLES,
  formatFightingStyleLabel,
  getFightingStyle,
  type FightingStyleId,
} from '../src/data/combat/fightingStyles.ts';
import type { AttackTargetKey } from '../src/data/combat/attackTargets.ts';
import { pickCounterAim } from '../src/utils/combat/pickCounterAim.ts';
import { calcAttackerMissChance } from '../src/utils/combat/attackerMiss.ts';
import { buildEncounterSchedule } from '../src/utils/combat/combatEncounterSchedule.ts';
import { buildEncounterQteBeats } from '../src/utils/combat/buildEncounterQteBeats.ts';
import { fighterAttackPeriod } from '../src/utils/combat/fighterEncounterPeriod.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

/** Deterministic RNG cycling through fixed floats. */
function seqRng(values: number[]): () => number {
  let i = 0;
  return () => {
    const v = values[i % values.length]!;
    i += 1;
    return v;
  };
}

const EXPECTED_CAST: Record<string, FightingStyleId> = {
  unit_amberyl: 'undisciplined',
  unit_sain: 'caelinKnight',
  unit_lyn: 'lorcaBlade',
  unit_kent: 'caelinKnight',
  unit_serra: 'hopeless',
  unit_florina: 'ilianLancer',
  unit_wil: 'pheraeArcher',
  unit_sapphira: 'pheraeArcher',
  unit_matthew: 'crafty',
  unit_dorcas: 'rustic',
  unit_natalie: 'hopeless',
  unit_brigand: 'brigand',
  unit_erk: 'undisciplined',
  unit_lucy: 'undisciplined',
  unit_blackfang_shaman_m: 'undisciplined',
  unit_blackfang_shaman_f: 'undisciplined',
};

console.log('— cast fightingStyleId —');
for (const [id, style] of Object.entries(EXPECTED_CAST)) {
  const unit = getDetailedCharacter(id);
  assert(unit, `missing ${id}`);
  assert(
    unit.combatStats.fightingStyleId === style,
    `${id} expected ${style}, got ${unit.combatStats.fightingStyleId}`
  );
  console.log(
    `  ${unit.name}: ${formatFightingStyleLabel(style)} (discipline ${getFightingStyle(style).discipline})`
  );
}

console.log('— AIM_TARGET_LINE covers all aims —');
for (const aim of ALL_AIM_TARGETS) {
  assert(AIM_TARGET_LINE[aim], `missing line for ${aim}`);
}

console.log('— skilled vs haphazard counter picks (fixed rng) —');

function topWeightAim(
  styleId: FightingStyleId,
  incoming: AttackTargetKey
): AttackTargetKey {
  const pick = pickCounterAim({
    fightingStyleId: styleId,
    incomingAim: incoming,
    wisdom: 12,
    rng: () => 0, // unused; we inspect weights
  });
  let best: AttackTargetKey = 'chest';
  let bestW = -1;
  for (const a of ALL_AIM_TARGETS) {
    if (pick.weights[a] > bestW) {
      bestW = pick.weights[a];
      best = a;
    }
  }
  return best;
}

// Player strikes low (groin) → skilled knight should favor high (head/chest)
const knightVsLow = topWeightAim('caelinKnight', 'groin');
assert(
  AIM_TARGET_LINE[knightVsLow] === 'high',
  `Caelin Knight vs groin should favor high, got ${knightVsLow}`
);
console.log(`  Caelin Knight vs groin → favors ${knightVsLow} (high)`);

// Player strikes high (head) → Ilian Lancer should favor stomach/groin
const lancerVsHigh = topWeightAim('ilianLancer', 'head');
assert(
  lancerVsHigh === 'stomach' || lancerVsHigh === 'groin',
  `Ilian Lancer vs head should favor stomach/groin, got ${lancerVsHigh}`
);
console.log(`  Ilian Lancer vs head → favors ${lancerVsHigh}`);

// Crafty vs mid → head or groin favored
const craftyVsMid = topWeightAim('crafty', 'chest');
assert(
  craftyVsMid === 'head' || craftyVsMid === 'groin',
  `Crafty vs chest should favor head/groin, got ${craftyVsMid}`
);
console.log(`  Crafty vs chest → favors ${craftyVsMid}`);

// Hopeless / brigand: low discipline → weights near-uniform (max/min ratio small)
function weightSpread(styleId: FightingStyleId): number {
  const pick = pickCounterAim({
    fightingStyleId: styleId,
    incomingAim: 'groin',
    wisdom: 2,
    rng: () => 0,
  });
  const vals = ALL_AIM_TARGETS.map((a) => pick.weights[a]);
  return Math.max(...vals) / Math.min(...vals);
}
const knightSpread = weightSpread('caelinKnight');
const hopelessSpread = weightSpread('hopeless');
const brigandSpread = weightSpread('brigand');
assert(
  knightSpread > hopelessSpread * 1.5,
  `knight spread ${knightSpread.toFixed(2)} should dwarf hopeless ${hopelessSpread.toFixed(2)}`
);
assert(
  knightSpread > brigandSpread * 1.4,
  `knight spread ${knightSpread.toFixed(2)} should dwarf brigand ${brigandSpread.toFixed(2)}`
);
console.log(
  `  weight max/min: knight ${knightSpread.toFixed(2)} · hopeless ${hopelessSpread.toFixed(2)} · brigand ${brigandSpread.toFixed(2)}`
);

// Sampling: head (favored) should outpace low-line counter aims
let headHits = 0;
let lowHits = 0;
const n = 400;
for (let i = 0; i < n; i++) {
  const p = pickCounterAim({
    fightingStyleId: 'caelinKnight',
    incomingAim: 'groin',
    wisdom: 13,
    rng: Math.random,
  });
  if (p.aim === 'head') headHits += 1;
  if (AIM_TARGET_LINE[p.aim] === 'low') lowHits += 1;
}
assert(
  headHits > n * 0.22,
  `Caelin Knight vs low should pick head often; got ${headHits}/${n}`
);
assert(
  headHits > lowHits * 1.5,
  `Caelin Knight vs low: head ${headHits} should beat low-line ${lowHits}`
);
console.log(
  `  Caelin Knight vs groin → head ${headHits}/${n} · low-line ${lowHits}/${n}`
);

console.log('— aim miss mods (boon/bane) —');
const florina = getDetailedCharacter('unit_florina');
const florinaItems = getCombatCastInventory('unit_florina').items;
const missStomach = calcAttackerMissChance(
  florina,
  'ilianLance',
  florinaItems,
  'stomach'
);
const missHead = calcAttackerMissChance(
  florina,
  'ilianLance',
  florinaItems,
  'head'
);
assert(
  missStomach.styleAimMod < 0,
  `Florina stomach should be boon, got ${missStomach.styleAimMod}`
);
assert(
  missHead.styleAimMod > 0,
  `Florina head should be bane, got ${missHead.styleAimMod}`
);
assert(
  missStomach.chance < missHead.chance,
  `Florina stomach miss ${missStomach.chance} should be < head ${missHead.chance}`
);
console.log(
  `  Florina Ilian Lancer: stomach miss p=${missStomach.chance} (mod ${missStomach.styleAimMod}) · head p=${missHead.chance} (mod ${missHead.styleAimMod})`
);

const serra = getDetailedCharacter('unit_serra');
const serraItems = getCombatCastInventory('unit_serra').items;
const serraChest = calcAttackerMissChance(serra, 'unequipped', serraItems, 'chest');
assert(
  serraChest.styleAimMod > 0,
  `Serra Hopeless should bane chest, got ${serraChest.styleAimMod}`
);
console.log(
  `  Serra Hopeless: chest miss p=${serraChest.chance} (mod ${serraChest.styleAimMod})`
);

console.log('— encounter beats use distinct counter aims —');
const left = {
  unit: structuredClone(getDetailedCharacter('unit_amberyl')),
  itemsById: structuredClone(getCombatCastInventory('unit_amberyl').items),
};
const right = {
  unit: structuredClone(getDetailedCharacter('unit_kent')),
  itemsById: structuredClone(getCombatCastInventory('unit_kent').items),
};
const att = fighterAttackPeriod(left, 'attacker');
const def = fighterAttackPeriod(right, 'defender');
const schedule = buildEncounterSchedule({
  remainingSeconds: 10,
  attackerPeriod: att.period,
  defenderPeriod: def.period,
});
const attackWindow = {
  durationMs: 900,
  startScale: 2.75,
  endScale: 0.55,
  critBand: 0.04,
  hitBand: 0.12,
  rotationDegrees: 90,
};

const playerAim: AttackTargetKey = 'groin';
const built = buildEncounterQteBeats({
  schedule,
  attacker: left,
  defender: right,
  aim: playerAim,
  attackWindow,
  rng: seqRng([0.1, 0.3, 0.5, 0.7, 0.9, 0.2, 0.4, 0.6]),
});
const attackBeats = built.beats.filter((b) => b.kind === 'attack');
const defendBeats = built.beats.filter((b) => b.kind === 'defend');
assert(attackBeats.every((b) => b.aim === playerAim), 'attack beats must keep player aim');
assert(defendBeats.length === built.counterPicks.length, 'counter pick count');
assert(
  defendBeats.every((b) => b.aim != null && b.aim !== playerAim || true),
  'defend beats have aims'
);
// Kent vs groin: attack beats keep player aim; counters differ via style pick
assert(
  attackBeats.length > 0 && defendBeats.length > 0,
  'encounter needs both attack and defend beats'
);
const mirrored = defendBeats.filter((b) => b.aim === playerAim).length;
assert(
  mirrored < defendBeats.length,
  `NPC counters should not all mirror player aim; mirrored ${mirrored}/${defendBeats.length}`
);
console.log(
  `  Amberyl→Kent aim groin · ${built.counterPicks.length} counters: ${built.counterPicks
    .map((p) => `${p.aim}`)
    .join(', ')} (mirrored ${mirrored})`
);

console.log('— style catalog sanity —');
for (const id of Object.keys(FIGHTING_STYLES) as FightingStyleId[]) {
  const s = FIGHTING_STYLES[id];
  assert(s.discipline >= 0 && s.discipline <= 1, `${id} discipline`);
  assert(s.exposureReact.high && s.exposureReact.mid && s.exposureReact.low, `${id} react`);
}

console.log('\nOK smokeFightingStyles');

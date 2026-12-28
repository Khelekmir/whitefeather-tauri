/**
 * Smoke: auto trauma on wounding connects (damage% × mode bias + atk floors).
 * Run: npx tsx scripts/smokeWoundTrauma.ts
 */
import {
  createDefaultItemizedHealth,
  type BodyPartId,
} from '../src/types/characters.ts';
import { COMBAT_TUNING } from '../src/utils/combat/combatTuning.ts';
import {
  resolveWoundTrauma,
  traumaAfterAbsFloor,
} from '../src/utils/combat/resolveWoundTrauma.ts';
import {
  calcTraumaPenalties,
  highestTrauma,
  setTraumaFlag,
} from '../src/utils/combat/traumaFlags.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const T = COMBAT_TUNING.traumaOnHit;

function hit(
  opts: {
    part?: BodyPartId;
    dmg: number;
    atk: number;
    mode: 'blunt' | 'slash' | 'thrust' | 'unarmed' | 'projectile';
    seed?: ReturnType<typeof createDefaultItemizedHealth>;
    apply?: boolean;
  }
) {
  const itemized = opts.seed
    ? structuredClone(opts.seed)
    : createDefaultItemizedHealth();
  const r = resolveWoundTrauma({
    itemized,
    bodypart: opts.part ?? 'upperArmRight',
    damagePercent: opts.dmg,
    attackValue: opts.atk,
    attackMode: opts.mode,
    apply: opts.apply !== false,
  });
  return { itemized, r };
}

console.log('— traumaOnHit thresholds —');
console.log(
  `  scores sprain/fracture/broken ${T.sprainMinScore}/${T.fractureMinScore}/${T.brokenMinScore} · atk floors ${T.sprainMinAtk}/${T.fractureMinAtk}/${T.brokenMinAtk}`
);

// Glance-sized chip stays clean
const chip = hit({ dmg: 0.04, atk: 40, mode: 'slash' });
console.log(
  `  glance chip slash 0.04 → score ${chip.r.severityScore} applied=${chip.r.applied}`
);
assert(chip.r.applied === 'none', 'glance chip must not trauma');
assert(highestTrauma(chip.itemized.upperArmRight) === 'none', 'part clean');

// Blunt mid hit → sprain
const sprain = hit({ dmg: 0.2, atk: 25, mode: 'blunt' });
// 0.2 * 1.4 = 0.28 → exactly fractureMinScore — use 0.15 for sprain band
const sprain2 = hit({ dmg: 0.15, atk: 25, mode: 'blunt' });
console.log(
  `  blunt 0.15×1.4=${sprain2.r.severityScore} → ${sprain2.r.applied}`
);
assert(sprain2.r.severityScore >= T.sprainMinScore, 'sprain score');
assert(sprain2.r.severityScore < T.fractureMinScore, 'below fracture');
assert(sprain2.r.applied === 'sprain', 'blunt mid → sprain');

// Blunt heavier → fracture
const frac = hit({ dmg: 0.25, atk: 35, mode: 'blunt' });
// 0.25*1.4=0.35 → fracture
console.log(`  blunt 0.25 → score ${frac.r.severityScore} applied=${frac.r.applied}`);
assert(frac.r.applied === 'fracture', 'blunt 0.25 → fracture');

// Broken band + enough force
const brk = hit({ dmg: 0.4, atk: 50, mode: 'blunt' });
// 0.4*1.4=0.56 → broken
console.log(`  blunt 0.4 → score ${brk.r.severityScore} applied=${brk.r.applied}`);
assert(brk.r.applied === 'broken', 'blunt 0.4 → broken');

// High damage, weak force → gated off
const weak = hit({ dmg: 0.4, atk: 10, mode: 'blunt' });
console.log(
  `  blunt 0.4 atk10 desired=${weak.r.desired} gated=${weak.r.gated} applied=${weak.r.applied}`
);
assert(weak.r.desired === 'broken', 'score wants broken');
assert(weak.r.gated === 'none', 'atk 10 below sprain floor');
assert(weak.r.applied === 'none', 'no apply under floor');

// Slash needs more raw damage% than blunt for same flag
const slashSprain = hit({ dmg: 0.15, atk: 25, mode: 'slash' });
console.log(
  `  slash 0.15 → score ${slashSprain.r.severityScore} applied=${slashSprain.r.applied}`
);
assert(
  slashSprain.r.severityScore < sprain2.r.severityScore,
  'slash less structural than blunt at same dmg%'
);

// No downgrade
const seeded = createDefaultItemizedHealth();
setTraumaFlag(seeded, 'upperArmRight', 'fracture');
const lighter = hit({
  dmg: 0.15,
  atk: 25,
  mode: 'blunt',
  seed: seeded,
});
console.log(
  `  existing fracture + lighter hit → applied=${lighter.r.applied} now=${highestTrauma(lighter.itemized.upperArmRight)}`
);
assert(lighter.r.upgraded === false, 'no downgrade');
assert(highestTrauma(lighter.itemized.upperArmRight) === 'fracture', 'stays fracture');

// Chest broken → stamina drain
const chest = createDefaultItemizedHealth();
setTraumaFlag(chest, 'chestLeft', 'broken');
const pen = calcTraumaPenalties(chest);
console.log(`  chest broken staminaDrainMult=${pen.staminaDrainMult}`);
assert(
  Math.abs(pen.staminaDrainMult - COMBAT_TUNING.traumaFlags.chestBroken.staminaDrainMult) <
    1e-9,
  'chest broken stamina tax'
);

assert(
  traumaAfterAbsFloor('broken', T.brokenMinAtk) === 'broken',
  'floor at exact brokenMinAtk allows broken'
);
assert(
  traumaAfterAbsFloor('broken', T.brokenMinAtk - 0.01) === 'fracture' ||
    traumaAfterAbsFloor('broken', T.brokenMinAtk - 0.01) === 'sprain' ||
    traumaAfterAbsFloor('broken', T.brokenMinAtk - 0.01) === 'none',
  'just under brokenMinAtk gates down'
);

// Dead code path check: 0 damage
const zero = hit({ dmg: 0, atk: 99, mode: 'blunt' });
assert(zero.r.applied === 'none', '0 damage no trauma');

void sprain;
console.log('\nOK smokeWoundTrauma');

/**
 * Disposition traits inside lewd writers.
 * Run: npx tsx scripts/smokeDispositionLewd.ts
 */
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import type { Unit as DetailedUnit } from '../src/types/characters.ts';
import {
  humiliationPsychMult,
  lewdEmotionDeltaMult,
  lewdProtestReadMult,
  restraintArousalMult,
  warmthCruelLift,
  warmthRegardPaint,
} from '../src/utils/lewd/dispositionLewd.ts';
import { effectivePartnerRegard } from '../src/utils/lewd/proactiveGiver.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function u(id: string): DetailedUnit {
  const unit = getDetailedCharacter(id);
  if (!unit) throw new Error(id);
  return unit;
}

const lyn = u('unit_lyn');
const florina = u('unit_florina');
const kent = u('unit_kent');
const sain = u('unit_sain');
const natalie = u('unit_natalie');
const deny = u('unit_merc_deny');
const amberyl = u('unit_amberyl');
const serra = u('unit_serra');

console.log('=== disposition → lewd ===\n');

const lynFear = lewdEmotionDeltaMult(lyn, 'fear');
const floFear = lewdEmotionDeltaMult(florina, 'fear');
assert(lynFear < 1 && lynFear < floFear, `fear Lyn ${lynFear} < Florina ${floFear}`);

const lynEmb = lewdEmotionDeltaMult(lyn, 'embarrassment');
const floEmb = lewdEmotionDeltaMult(florina, 'embarrassment');
assert(floEmb > lynEmb, `emb Florina ${floEmb} > Lyn ${lynEmb}`);

const lynVuln = lewdEmotionDeltaMult(lyn, 'vulnerability');
const floVuln = lewdEmotionDeltaMult(florina, 'vulnerability');
assert(lynVuln < floVuln, `vuln Lyn ${lynVuln} < Florina ${floVuln}`);

const kentA = restraintArousalMult(kent);
const sainA = restraintArousalMult(sain);
assert(kentA < 1 && kentA < sainA, `arousal Kent ${kentA} < Sain ${sainA}`);

const natPaint = warmthRegardPaint(natalie);
const denyPaint = warmthRegardPaint(deny);
assert(natPaint > 0.5 && denyPaint < -0.4, `regard paint Nat ${natPaint} Deny ${denyPaint}`);
assert(
  effectivePartnerRegard(natalie) > effectivePartnerRegard(deny),
  'Natalie effective regard > Deny'
);

const denyCruel = warmthCruelLift(deny);
const natCruel = warmthCruelLift(natalie);
assert(denyCruel > 0 && natCruel < 0, `cruel lift Deny ${denyCruel} Natalie ${natCruel}`);

const ambRead = lewdProtestReadMult(amberyl);
const serraRead = lewdProtestReadMult(serra);
assert(ambRead < 1 && serraRead > ambRead, `protest read Amberyl ${ambRead} < Serra ${serraRead}`);

const lynHum = humiliationPsychMult(lyn);
const floHum = humiliationPsychMult(florina);
assert(lynHum < floHum, `humiliation psych Lyn ${lynHum} < Florina ${floHum}`);

console.log(
  `fear Lyn ${lynFear.toFixed(2)} / Florina ${floFear.toFixed(2)}`
);
console.log(
  `emb Lyn ${lynEmb.toFixed(2)} / Florina ${floEmb.toFixed(2)} · vuln ${lynVuln.toFixed(2)} / ${floVuln.toFixed(2)}`
);
console.log(
  `arousal climb Kent ${kentA.toFixed(2)} / Sain ${sainA.toFixed(2)}`
);
console.log(
  `regard paint Natalie ${natPaint.toFixed(2)} / Deny ${denyPaint.toFixed(2)} · cruel lift ${natCruel.toFixed(2)} / ${denyCruel.toFixed(2)}`
);
console.log(
  `protest read Amberyl ${ambRead.toFixed(2)} / Serra ${serraRead.toFixed(2)}`
);
console.log(
  `humiliation psych Lyn ${lynHum.toFixed(2)} / Florina ${floHum.toFixed(2)}`
);
console.log('\nOK');

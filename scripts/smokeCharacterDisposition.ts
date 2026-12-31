/**
 * Cast disposition sheet (0–10). Not a gameplay reader.
 * Run: npx tsx scripts/smokeCharacterDisposition.ts
 */
import { DETAILED_PLACEHOLDER_CHARACTERS } from '../src/data/detailedPlaceholderCharacters.ts';
import type { CharacterDisposition } from '../src/types/characters.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const KEYS: (keyof CharacterDisposition)[] = [
  'bravery',
  'composure',
  'warmth',
  'restraint',
  'candor',
  'pride',
];

console.log('=== character disposition ===\n');

for (const unit of DETAILED_PLACEHOLDER_CHARACTERS) {
  const d = unit.socialStats.static.disposition;
  assert(d, `${unit.id} missing disposition`);
  for (const k of KEYS) {
    const v = d[k];
    assert(typeof v === 'number' && v >= 0 && v <= 10, `${unit.id} ${k}=${v}`);
  }
  console.log(
    `${unit.name.padEnd(22)} brav ${d.bravery}  comp ${d.composure}  warm ${d.warmth}  rest ${d.restraint}  cand ${d.candor}  pride ${d.pride}`
  );
}

const lyn = DETAILED_PLACEHOLDER_CHARACTERS.find((u) => u.id === 'unit_lyn')!;
const florina = DETAILED_PLACEHOLDER_CHARACTERS.find(
  (u) => u.id === 'unit_florina'
)!;
assert(lyn.socialStats.static.disposition.bravery > florina.socialStats.static.disposition.bravery, 'Lyn bravery > Florina');
assert(
  lyn.socialStats.static.disposition.composure >
    florina.socialStats.static.disposition.composure,
  'Lyn composure > Florina'
);
assert(
  lyn.socialStats.static.disposition.pride > florina.socialStats.static.disposition.pride,
  'Lyn pride > Florina'
);
assert(
  florina.socialStats.static.disposition.warmth >= 7,
  'Florina warmth stays high'
);

console.log('\nOK — disposition authored on full detailed cast.');

/**
 * Smoke: thin F→F sapphic approach pack + Lab develop-a-style registry.
 * Run: npx tsx scripts/smokeCombatLewdSapphicAndCustomStyles.ts
 */
import {
  approachIntentAsBeatIntent,
  combatApproachStyle,
  expandCombatApproachStyle,
  listCombatApproachStyles,
} from '../src/data/combat/combatLewdApproaches.ts';
import {
  clearLabCustomApproachStyles,
  listLabCustomApproachStyles,
  removeLabCustomApproachStyle,
  slugLabApproachStyleId,
  upsertLabCustomApproachStyle,
} from '../src/data/combat/combatLewdApproachCustomStyles.ts';
import type { CombatLewdPendingIntent } from '../src/data/combat/combatLewdActions.ts';
import { getDetailedCharacter } from '../src/data/detailedPlaceholderCharacters.ts';
import { getCombatCastInventory } from '../src/data/starters/combatCastInventory.ts';
import { weightCombatApproachStyles } from '../src/utils/combat/combatLewdApproachNpcWeights.ts';
import { createDefaultBodyPresentation } from '../src/utils/combat/combatLewdBodyPresentation.ts';
import type { FighterState } from '../src/utils/combat/resolveBasicAttack.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function fighter(id: string): FighterState {
  const unit = structuredClone(getDetailedCharacter(id));
  const itemsById = structuredClone(getCombatCastInventory(id).items);
  return { unit, itemsById } as FighterState;
}

clearLabCustomApproachStyles();

// —— authored sapphic packs ——
const press = listCombatApproachStyles({
  stanceId: 'supineBodyPress',
  aggressorSex: 'F',
  victimSex: 'F',
});
assert(press.some((s) => s.id === 'press_kiss_fondle'), 'press kiss');
assert(press.some((s) => s.id === 'press_digital_clit'), 'press digital');
assert(press.some((s) => s.id === 'press_mean_deny'), 'press cruel');
assert(
  press.every((s) => s.aggressorSex === 'F' && s.victimSex === 'F'),
  'press F→F gate'
);

const triba = listCombatApproachStyles({
  stanceId: 'supineKneelTribadism',
  aggressorSex: 'F',
  victimSex: 'F',
});
assert(triba.some((s) => s.id === 'triba_steady_grind'), 'triba steady');
assert(triba.some((s) => s.id === 'triba_cruel_hard'), 'triba cruel');
assert(triba.every((s) => s.primaryFamily === 'tribadism'), 'triba family');

const face = listCombatApproachStyles({
  stanceId: 'supineFaceMountOral',
  aggressorSex: 'F',
  victimSex: 'F',
});
assert(face.some((s) => s.id === 'facemount_ride_oral'), 'facemount ride');
assert(face.every((s) => s.primaryFamily === 'oralTake'), 'facemount oralTake');

const ffCunni = listCombatApproachStyles({
  stanceId: 'supineCunniLower',
  aggressorSex: 'F',
  victimSex: 'F',
});
assert(ffCunni.some((s) => s.id === 'ff_cunni_broad'), 'ff cunni');
assert(ffCunni.some((s) => s.id === 'cunni_intermittent_clit'), 'shared cunni still lists');

// M aggressor must not see F-gated sapphic rows on body press
const pressM = listCombatApproachStyles({
  stanceId: 'supineBodyPress',
  aggressorSex: 'M',
  victimSex: 'F',
});
assert(!pressM.some((s) => s.id.startsWith('press_')), 'M blocked from press_*');

// —— beat maps ——
const tribaIntent: Extract<CombatLewdPendingIntent, { family: 'approach' }> = {
  family: 'approach',
  styleId: 'triba_steady_grind',
  label: 'Steady grind',
  intensity: 6,
  durationSeconds: 4,
  costSeconds: 4,
};
const tribaBeat = approachIntentAsBeatIntent(tribaIntent);
assert(
  tribaBeat.family === 'touch' &&
    tribaBeat.tool === 'vulva' &&
    tribaBeat.actionId === 'tribadism',
  'triba → vulva/tribadism touch'
);

const pressIntent: Extract<CombatLewdPendingIntent, { family: 'approach' }> = {
  family: 'approach',
  styleId: 'press_kiss_fondle',
  label: 'Kiss + fondle',
  intensity: 5,
  durationSeconds: 3,
  costSeconds: 3,
};
const pressBeat = approachIntentAsBeatIntent(pressIntent);
assert(
  pressBeat.family === 'touch' && pressBeat.actionId === 'kissLips',
  'press → kissLips'
);

const digIntent: Extract<CombatLewdPendingIntent, { family: 'approach' }> = {
  family: 'approach',
  styleId: 'press_digital_clit',
  label: 'Digital + clit',
  intensity: 6,
  durationSeconds: 4,
  costSeconds: 4,
};
const digBeat = approachIntentAsBeatIntent(digIntent);
assert(
  digBeat.family === 'penetrate' && digBeat.mode === 'digitalVaginal',
  'press digital → digitalVaginal'
);

const expanded = expandCombatApproachStyle({
  styleId: 'triba_clit_focus',
  intensity: 6,
});
assert(expanded && expanded.channels.length >= 2, 'expand triba channels');

// —— Lab custom registry ——
const id = slugLabApproachStyleId('Soft press lab');
assert(id === 'lab_soft_press_lab', `slug got ${id}`);

upsertLabCustomApproachStyle({
  id,
  label: 'Soft press lab',
  blurb: 'Custom kiss bundle.',
  stanceIds: ['supineBodyPress'],
  primaryFamily: 'touchBundle',
  touchActionId: 'kissLips',
  aggressorSex: 'F',
  victimSex: 'F',
  tags: ['gentle', 'kiss'],
  slots: { mouth: 'mouth_kiss_lips', left: 'hand_breast_squeeze' },
});

assert(listLabCustomApproachStyles().length === 1, 'one custom');
const looked = combatApproachStyle(id);
assert(looked && looked.npcUsable === false, 'custom npcUsable false');
assert(looked && 'labOwned' in looked && looked.labOwned === true, 'labOwned');

const pressWithCustom = listCombatApproachStyles({
  stanceId: 'supineBodyPress',
  aggressorSex: 'F',
  victimSex: 'F',
});
assert(
  pressWithCustom.some((s) => s.id === id),
  'list merges custom'
);

const pressNoCustom = listCombatApproachStyles({
  stanceId: 'supineBodyPress',
  aggressorSex: 'F',
  victimSex: 'F',
  includeLabCustom: false,
});
assert(!pressNoCustom.some((s) => s.id === id), 'includeLabCustom false');

// NPC weights skip npcUsable:false
const sapphira = fighter('unit_sapphira');
const amberyl = fighter('unit_amberyl');
const weighted = weightCombatApproachStyles({
  stanceId: 'supineBodyPress',
  aggressor: sapphira,
  victim: amberyl,
  bodyPresentation: createDefaultBodyPresentation(),
  profile: {
    vaginal: 0.5,
    anal: 0.3,
    oral: 0.6,
    digital: 0.7,
    touch: 0.8,
    cruelDry: 0.2,
  },
  aggressorBerserk: false,
  aggressorGenitalExposed: true,
});
assert(
  !weighted.some((r) => r.style.id === id),
  'NPC weights skip Lab custom'
);
assert(
  weighted.some((r) => r.style.id === 'press_kiss_fondle'),
  'NPC still sees authored sapphic'
);

removeLabCustomApproachStyle(id);
assert(listLabCustomApproachStyles().length === 0, 'removed');
assert(!combatApproachStyle(id), 'gone from lookup');

clearLabCustomApproachStyles();
console.log('smokeCombatLewdSapphicAndCustomStyles: ok');

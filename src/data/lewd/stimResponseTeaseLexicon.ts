/**
 * F→F teasing overlays when recipient is not yet attracted / not Whitefeather.
 * Falls back to generic stimResponseLexicon when a cell is empty.
 */

import type {
  StimIntensityBand,
  StimResponseLexiconEntry,
  StimValenceBand,
} from './stimResponseLexicon';

export type StimOrientationFrame = 'sapphicOpen' | 'teaseClose' | 'teaseDistant';

type BandKey = `${StimValenceBand}:${StimIntensityBand}`;

const E = (
  id: string,
  action: string,
  motion: string,
  voice: string
): StimResponseLexiconEntry => ({ id, action, motion, voice });

type Overlay = Partial<Record<BandKey, StimResponseLexiconEntry[]>>;

/** High trust/affection, low sapphic attraction — playful reluctance / confused→snappy. */
const TEASE_CLOSE: Overlay = {
  'accept:low': [
    E('tc-ac-l-1', 'swats at them lightly', 'color rises in her cheeks', '“You’re terrible.”'),
    E('tc-ac-l-2', 'leans away with a half-laugh', 'doesn’t quite pull free', '“…don’t tease.”'),
  ],
  'accept:mid': [
    E('tc-ac-m-1', 'pushes at a shoulder without force', 'breath catches; she stays close', '“Stop that—” soft, not meaning it fully'),
    E('tc-ac-m-2', 'hides her face against them a second', 'embarrassed squirm more than flee', 'a flustered little sound'),
  ],
  'accept:high': [
    E('tc-ac-h-1', 'tries to turn the touch into a hug instead', 'body warm, mind scrambling', '“We’re friends—”'),
    E('tc-ac-h-2', 'laughs too quickly', 'hands fuss without settling', '“You can’t just—”'),
  ],
  'endure:low': [
    E('tc-en-l-1', 'lets it happen with a stiff smile', 'shoulders tight under the joke', '“…okay. Funny.”'),
    E('tc-en-l-2', 'holds still for the tease', 'eyes flick away', 'a thin breath'),
  ],
  'endure:mid': [
    E('tc-en-m-1', 'bears it looking flustered', 'fingers curl in cloth', '“That’s enough teasing—”'),
    E('tc-en-m-2', 'doesn’t answer the kiss with a kiss', 'body endures; face burns', 'mmnh— uncertain'),
  ],
  'endure:high': [
    E('tc-en-h-1', 'stays put but won’t meet their eyes', 'tremor of embarrassment', '“Why are you—”'),
    E('tc-en-h-2', 'clutches on through confusion', 'wants the closeness, not the meaning', 'a strained sound'),
  ],
  'reject:low': [
    E('tc-rj-l-1', 'eases back, brow knitting', 'confused more than angry', '“…we’re not like that.”'),
    E('tc-rj-l-2', 'catches a wrist gently', 'searching their face', '“What was that for?”'),
  ],
  'reject:mid': [
    E('tc-rj-m-1', 'pushes them back a step', 'embarrassment tipping into complaint', '“Don’t— I’m not—”'),
    E('tc-rj-m-2', 'turns her face hard aside', 'jaw sets', '“That isn’t funny anymore.”'),
  ],
  'reject:high': [
    E('tc-rj-h-1', 'shoves clear with real heat', 'eyes flash; voice snaps', '“I said stop.”'),
    E('tc-rj-h-2', 'snaps a rejoinder and steps out', 'shoulders sharp', '“Don’t treat me like that.”'),
  ],
  'reject:peak': [
    E('tc-rj-p-1', 'breaks free entirely', 'shaking with indignation', '“Enough!”'),
    E('tc-rj-p-2', 'rebuffs hard, voice cracking', 'no play left in it', '“Get off me—”'),
  ],
};

/** Distant bond — surprise-as-teasing when adequate; firm rebuff on violation. */
const TEASE_DISTANT: Overlay = {
  'accept:low': [
    E('td-ac-l-1', 'blinks, startled into a small laugh', 'takes half a step of surprise', '“What—?”'),
    E('td-ac-l-2', 'touches her own lips after', 'eyes wide', '“…are you teasing me?”'),
  ],
  'accept:mid': [
    E('td-ac-m-1', 'laughs once, unsettled', 'doesn’t know where to put her hands', '“You’re bold—”'),
    E('td-ac-m-2', 'stays for it looking shocked', 'flush climbing her neck', '“I don’t— usually—”'),
  ],
  'accept:high': [
    E('td-ac-h-1', 'freezes then laughs too loud', 'body caught between flee and stay', '“This is a joke, right?”'),
    E('td-ac-h-2', 'lets the touch land in disbelief', 'breath short', '“Why would you—”'),
  ],
  'endure:low': [
    E('td-en-l-1', 'endures with a stunned look', 'rigid politeness', '“…alright.”'),
  ],
  'endure:mid': [
    E('td-en-m-1', 'bears it without answering', 'wary stillness', 'a swallowed sound'),
  ],
  'endure:high': [
    E('td-en-h-1', 'holds still through discomfort', 'wants distance she doesn’t take yet', 'nnh—'),
  ],
  'reject:low': [
    E('td-rj-l-1', 'steps back cleanly', 'hands up, polite wall', '“Don’t.”'),
    E('td-rj-l-2', 'turns aside from the contact', 'voice cool', '“That’s enough.”'),
  ],
  'reject:mid': [
    E('td-rj-m-1', 'pushes them off firmly', 'no confusion — a rebuff', '“Stop.”'),
    E('td-rj-m-2', 'twists free', 'eyes hard', '“Keep your hands to yourself.”'),
  ],
  'reject:high': [
    E('td-rj-h-1', 'shoves back hard', 'whole body refusing', '“Get away from me.”'),
    E('td-rj-h-2', 'snaps and creates space', 'breath angry', '“Don’t touch me like that.”'),
  ],
  'reject:peak': [
    E('td-rj-p-1', 'breaks contact entirely', 'voice sharp with alarm', '“I said no!”'),
    E('td-rj-p-2', 'rebuffs with force', 'shaking, done', '“Leave me alone—”'),
  ],
};

function bandKey(
  valence: StimValenceBand,
  intensity: StimIntensityBand
): BandKey {
  return `${valence}:${intensity}`;
}

function fallbackIntensity(intensity: StimIntensityBand): StimIntensityBand {
  if (intensity === 'peak') return 'high';
  return intensity;
}

export function teaseOverlayEntries(
  frame: 'teaseClose' | 'teaseDistant',
  valence: StimValenceBand,
  intensity: StimIntensityBand
): StimResponseLexiconEntry[] {
  const table = frame === 'teaseClose' ? TEASE_CLOSE : TEASE_DISTANT;
  // Tease frames do not use hungry "seek" — map to accept reluctance.
  const v: StimValenceBand = valence === 'seek' ? 'accept' : valence;
  const direct = table[bandKey(v, intensity)];
  if (direct && direct.length > 0) return direct;
  const fb = table[bandKey(v, fallbackIntensity(intensity))];
  return fb ?? [];
}

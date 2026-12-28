/**
 * Situational expression overlays for stim response.
 * Same drivers / intensity; different presentation (e.g. hide heat vs raw need).
 */

import type {
  StimIntensityBand,
  StimResponseLexiconEntry,
  StimValenceBand,
} from './stimResponseLexicon';

/** Where / who might hear — orthogonal to orientationFrame. */
export type StimExpressionFrame = 'private' | 'discreetAudience';

type BandKey = `${StimValenceBand}:${StimIntensityBand}`;

const E = (
  id: string,
  action: string,
  motion: string,
  voice: string
): StimResponseLexiconEntry => ({ id, action, motion, voice });

type Overlay = Partial<Record<BandKey, StimResponseLexiconEntry[]>>;

/**
 * Others nearby who haven’t noticed — struggle to hide arousal.
 * Seek remapped to stifled accept at pick time; still author seek cells as safety.
 */
const DISCREET_AUDIENCE: Overlay = {
  'accept:low': [
    E(
      'da-ac-l-1',
      'stays very still in the hold',
      'only a faint flush gives her away',
      'a breath held too long'
    ),
    E(
      'da-ac-l-2',
      'lets the touch land without answering it',
      'eyes stay on the fire / the room',
      '“…mm.” barely audible'
    ),
  ],
  'accept:mid': [
    E(
      'da-ac-m-1',
      'shifts once, then locks her posture',
      'thighs press; she pretends it’s the cold',
      'a swallowed hum'
    ),
    E(
      'da-ac-m-2',
      'keeps her hands busy with nothing',
      'breath shortens; she won’t look at them',
      'soft “don’t—” meant for the partner only'
    ),
  ],
  'accept:high': [
    E(
      'da-ac-h-1',
      'bites down on a reaction',
      'body wants to roll; she holds the cradle stiff',
      'nnh— cut off sharp'
    ),
    E(
      'da-ac-h-2',
      'pulls a cloak / cloth tighter over her lap',
      'tremor under forced calm',
      'a whispered “quiet—”'
    ),
  ],
  'accept:peak': [
    E(
      'da-ac-p-1',
      'clutches their wrist under cover and freezes',
      'whole frame shivers while her face stays polite',
      'ahh—! bitten into silence'
    ),
    E(
      'da-ac-p-2',
      'turns her face into their shoulder to hide it',
      'hips twitch once against the hold',
      'a broken gasp smothered in cloth'
    ),
  ],

  'endure:low': [
    E(
      'da-en-l-1',
      'endures without moving',
      'jaw set in a social smile',
      'thin breath through the nose'
    ),
  ],
  'endure:mid': [
    E(
      'da-en-m-1',
      'bears it looking elsewhere',
      'fingers dig into her own sleeve',
      'a stifled sound'
    ),
  ],
  'endure:high': [
    E(
      'da-en-h-1',
      'holds on through the intensity in silence',
      'tremor she can’t quite stop',
      'mmnh— muffled'
    ),
  ],
  'endure:peak': [
    E(
      'da-en-p-1',
      'rides the crest without a cry',
      'body shakes; eyes squeeze shut',
      'nnh—! choked behind teeth'
    ),
  ],

  'seek:low': [
    E(
      'da-sk-l-1',
      'presses back a fraction under cover',
      'stillness that isn’t quite still',
      'a tiny “…more” only they hear'
    ),
  ],
  'seek:mid': [
    E(
      'da-sk-m-1',
      'guides their hand lower where others can’t see',
      'face stays composed toward the circle',
      'breath shakes on “please—” whispered'
    ),
  ],
  'seek:high': [
    E(
      'da-sk-h-1',
      'needs more and hates that it shows',
      'hips ask under the blanket; shoulders stay social',
      '“don’t stop—” almost soundless'
    ),
  ],
  'seek:peak': [
    E(
      'da-sk-p-1',
      'clings under the cover while pretending nothing',
      'raw need fighting a public face',
      'ahh—! smothered into their collar'
    ),
  ],

  'reject:low': [
    E(
      'da-rj-l-1',
      'eases their hand away without making a scene',
      'glance flicks to nearby faces',
      '“…not here.” soft'
    ),
  ],
  'reject:mid': [
    E(
      'da-rj-m-1',
      'catches their wrist hard under cloth',
      'smile tight for the room',
      '“Stop—” hissed'
    ),
  ],
  'reject:high': [
    E(
      'da-rj-h-1',
      'shoves the touch off as discreetly as she can',
      'flush of anger she tries to hide',
      '“Not now—”'
    ),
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
  if (intensity === 'high') return 'mid';
  return intensity;
}

export function expressionOverlayEntries(
  frame: StimExpressionFrame,
  valence: StimValenceBand,
  intensity: StimIntensityBand
): StimResponseLexiconEntry[] {
  if (frame === 'private') return [];
  const table = DISCREET_AUDIENCE;
  const direct = table[bandKey(valence, intensity)];
  if (direct && direct.length > 0) return direct;
  const fb = table[bandKey(valence, fallbackIntensity(intensity))];
  return fb ?? [];
}

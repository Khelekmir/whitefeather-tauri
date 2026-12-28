/**
 * Generic stim-response banks (Phase A).
 * Keyed by valence × intensity. Cast / temperament / act-family later.
 */

export type StimValenceBand = 'reject' | 'endure' | 'accept' | 'seek';
export type StimIntensityBand = 'low' | 'mid' | 'high' | 'peak';

export interface StimResponseLexiconEntry {
  id: string;
  action: string;
  motion: string;
  voice: string;
}

type BandKey = `${StimValenceBand}:${StimIntensityBand}`;

const E = (
  id: string,
  action: string,
  motion: string,
  voice: string
): StimResponseLexiconEntry => ({ id, action, motion, voice });

/** Small matrix — 2–3 lines per cell so Lab rotation is visible. */
export const STIM_RESPONSE_LEXICON: Record<BandKey, StimResponseLexiconEntry[]> = {
  'reject:low': [
    E('rj-l-1', 'eases half a step back', 'shoulders tighten for a moment', '“…mm— not yet.”'),
    E('rj-l-2', 'turns her face aside from the contact', 'breath stays careful', 'a quiet “wait—”'),
    E('rj-l-3', 'catches a wrist gently', 'body goes still rather than soft', '“…easy.”'),
  ],
  'reject:mid': [
    E('rj-m-1', 'pushes the touch aside', 'flinches hard from the contact', '“Stop.”'),
    E('rj-m-2', 'twists free of the hold', 'jaw locks; shoulders climb', 'a sharp “no—”'),
  ],
  'reject:high': [
    E('rj-h-1', 'shoves back with both hands', 'whole body recoils', '“Don’t—”'),
    E('rj-h-2', 'scrambles for space', 'breath tears short and angry', '“Get off—”'),
  ],
  'reject:peak': [
    E('rj-p-1', 'breaks the contact entirely', 'trembling with rejection', '“I said no!”'),
    E('rj-p-2', 'covers up and turns away', 'shakes, refusing the rush', 'a choked refusal'),
  ],

  'endure:low': [
    E('en-l-1', 'lets the touch happen', 'muscles stay guarded', 'a thin breath out'),
    E('en-l-2', 'holds still for it', 'fingers curl against cloth', '“…fine.”'),
  ],
  'endure:mid': [
    E('en-m-1', 'bears it without answering', 'thighs tense; breath hitches once', 'a swallowed sound'),
    E('en-m-2', 'grips whatever is nearest', 'body endures more than it invites', 'mmnh— soft, strained'),
  ],
  'endure:high': [
    E('en-h-1', 'clings on through the intensity', 'tremor runs under forced stillness', 'ah— bitten off short'),
    E('en-h-2', 'presses a face into a shoulder', 'hips twitch, then freeze again', 'a muffled whimper'),
  ],
  'endure:peak': [
    E('en-p-1', 'holds on like survival', 'body shakes while refusing to yield fully', 'nnh—! choked'),
    E('en-p-2', 'grabs hard and endures the crest', 'back arches against will', 'a broken gasp'),
  ],

  'accept:low': [
    E('ac-l-1', 'leans a little into the touch', 'breath softens', 'a quiet hum'),
    E('ac-l-2', 'doesn’t pull away', 'eyelids dip; posture opens a fraction', '“…okay.”'),
  ],
  'accept:mid': [
    E('ac-m-1', 'answers with a small shift closer', 'chest rises quicker', 'mm…'),
    E('ac-m-2', 'guides the contact with a hand', 'skin warms under the motion', 'a low “ah—”'),
  ],
  'accept:high': [
    E('ac-h-1', 'pulls the partner in', 'answers the rhythm with the body', 'ahh— yes—'),
    E('ac-h-2', 'keeps them close with hands or mouth', 'body rolls with the stimulation', 'a clear moan'),
  ],
  'accept:peak': [
    E('ac-p-1', 'clutches tight through the wave', 'whole frame shivers open', 'ahh—! don’t stop—'),
    E('ac-p-2', 'presses flush and keeps them there', 'breath breaks into short cries', 'nnh— ah— ah—'),
  ],

  'seek:low': [
    E('sk-l-1', 'seeks more of the same touch', 'shifts to offer a better angle', '“…more.”'),
    E('sk-l-2', 'catches a hand and keeps it', 'leans after the contact when it eases', 'a needy little sound'),
  ],
  'seek:mid': [
    E('sk-m-1', 'chases the feeling with small motions', 'breath turns hungry', 'please—'),
    E('sk-m-2', 'pulls them back into the act', 'body answers every beat', 'mmnh— there—'),
  ],
  'seek:high': [
    E('sk-h-1', 'moves with open urgency', 'back bows; grip tightens for more', 'yes— yes— right there—'),
    E('sk-h-2', 'drags them closer by cloth or shoulder', 'can’t stay still under it', 'a raw, wanting moan'),
  ],
  'seek:peak': [
    E('sk-p-1', 'loses composure chasing the crest', 'hands scramble; body won’t hold still', 'ahh—! I’m—'),
    E('sk-p-2', 'clings and begs with motion alone', 'shaking, greedy, past words', 'nnh—! ah—! please—!'),
  ],
};

export function stimResponseBandKey(
  valence: StimValenceBand,
  intensity: StimIntensityBand
): BandKey {
  return `${valence}:${intensity}`;
}

export function lexiconEntriesFor(
  valence: StimValenceBand,
  intensity: StimIntensityBand
): StimResponseLexiconEntry[] {
  return STIM_RESPONSE_LEXICON[stimResponseBandKey(valence, intensity)] ?? [];
}

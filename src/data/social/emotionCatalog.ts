/**
 * Unit-local emotion weather (above durable pressures).
 *
 * Primaries crystallize into multiple durable pressures.
 * Embarrassment stays in-layer for vocabulary / tells / gates, but on
 * crystallize it is an intensifier (see emotionPressureCrystallization.ts).
 *
 * Absorbed former fleeting mood swings (embarrassment/fluster/thrill/spooked/smug).
 * Pass Time: `emotionState.driftEmotionsAndApplyPressures`.
 */

export const EMOTION_CRYSTALLIZE_CLASSES = ['primary', 'intensifier'] as const;
export type EmotionCrystallizeClass = (typeof EMOTION_CRYSTALLIZE_CLASSES)[number];

export const UNIT_EMOTIONS = [
  {
    id: 'joy',
    label: 'Joy',
    crystallizeClass: 'primary',
    blurb: 'Bright uplift — celebration, relief, playful high',
  },
  {
    id: 'sorrow',
    label: 'Sorrow',
    crystallizeClass: 'primary',
    blurb: 'Grief, comedown, heavy heart after loss or hurt',
  },
  {
    id: 'anger',
    label: 'Anger',
    crystallizeClass: 'primary',
    blurb: 'Heat to push back — ire, indignation, mobilized fury',
  },
  {
    id: 'fear',
    label: 'Fear',
    crystallizeClass: 'primary',
    blurb: 'Dread or alarm — threat to safety or standing',
  },
  {
    id: 'love',
    label: 'Love',
    crystallizeClass: 'primary',
    blurb: 'Heart-full warmth; often has a target later (dyadic bridge TBD)',
  },
  {
    id: 'surprise',
    label: 'Surprise',
    crystallizeClass: 'primary',
    blurb: 'Startle or sudden update — distinct from settled fear',
  },
  {
    id: 'arousal',
    label: 'Arousal',
    crystallizeClass: 'primary',
    blurb: 'Ephemeral bodily desire weather (overworld → encounter handoff later)',
  },
  {
    id: 'shock',
    label: 'Shock',
    crystallizeClass: 'primary',
    blurb: 'Acute overwhelm from blows or near-death — sharper than standing fear',
  },
  {
    id: 'triumph',
    label: 'Triumph',
    crystallizeClass: 'primary',
    blurb: 'Victory heat / dominance high after landing hits or winning a struggle',
  },
  {
    id: 'vulnerability',
    label: 'Vulnerability',
    crystallizeClass: 'primary',
    blurb: 'Opened, exposed, or needing care — yield, strip, soft respond paths',
  },
  {
    id: 'embarrassment',
    label: 'Embarrassment',
    crystallizeClass: 'intensifier',
    blurb:
      'Flush of being seen — intensifies co-present emotions on crystallize; not moral shame',
  },
] as const;

export type UnitEmotionId = (typeof UNIT_EMOTIONS)[number]['id'];

export type PrimaryEmotionId = Exclude<UnitEmotionId, 'embarrassment'>;

export type UnitEmotionScores = Partial<Record<UnitEmotionId, number>>;

export function emotionMeta(id: UnitEmotionId): (typeof UNIT_EMOTIONS)[number] {
  const row = UNIT_EMOTIONS.find((e) => e.id === id);
  if (!row) throw new Error(`Unknown unit emotion: ${id}`);
  return row;
}

export function isPrimaryEmotion(id: UnitEmotionId): id is PrimaryEmotionId {
  return emotionMeta(id).crystallizeClass === 'primary';
}

export const PRIMARY_EMOTION_IDS: PrimaryEmotionId[] = UNIT_EMOTIONS.filter(
  (e) => e.crystallizeClass === 'primary'
).map((e) => e.id as PrimaryEmotionId);

/** Short lexicon fragments appended to mood tells when an emotion is salient. */
export const EMOTION_TELLS: Record<UnitEmotionId, { F: string; M: string }> = {
  joy: {
    F: 'a bright joy still under her skin',
    M: 'a bright joy still under his skin',
  },
  sorrow: {
    F: 'sorrow sitting heavy behind her eyes',
    M: 'sorrow sitting heavy behind his eyes',
  },
  anger: {
    F: 'anger still hot in her jaw',
    M: 'anger still hot in his jaw',
  },
  fear: {
    F: 'fear not yet shaken off',
    M: 'fear not yet shaken off',
  },
  love: {
    F: 'her heart pulled soft toward someone',
    M: 'his heart pulled soft toward someone',
  },
  surprise: {
    F: 'surprise still written on her face',
    M: 'surprise still written on his face',
  },
  arousal: {
    F: 'a flush of bodily want she has not banked yet',
    M: 'a flush of bodily want he has not banked yet',
  },
  shock: {
    F: 'shock still ringing through her limbs',
    M: 'shock still ringing through his limbs',
  },
  triumph: {
    F: 'triumph hot behind her eyes',
    M: 'triumph hot behind his eyes',
  },
  vulnerability: {
    F: 'something soft and exposed still open in her',
    M: 'something soft and exposed still open in him',
  },
  embarrassment: {
    F: 'color high in her cheeks from being seen',
    M: 'color high in his cheeks from being seen',
  },
};

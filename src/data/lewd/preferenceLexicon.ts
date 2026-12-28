/**
 * Body-part preference (itemizedLewd.preference) flavor — 1–10, **5 = neutral**.
 * Below 5 → psych debt (aversion); at/above 5 → positive preference term.
 */

export type PreferenceBand =
  | 'deepDislike'
  | 'dislike'
  | 'wary'
  | 'neutral'
  | 'mildLike'
  | 'like'
  | 'strongLike'
  | 'love';

export interface PreferenceFlavor {
  rank: number;
  band: PreferenceBand;
  /** Short Lab label. */
  label: string;
  gloss: string;
}

/** Index by rank 1–10. */
export const PREFERENCE_FLAVOR: Record<number, PreferenceFlavor> = {
  1: {
    rank: 1,
    band: 'deepDislike',
    label: 'deep dislike',
    gloss: 'Actively against; contact here is aversive even when the partner is careful.',
  },
  2: {
    rank: 2,
    band: 'dislike',
    label: 'dislike',
    gloss: 'Clear no — tolerates poorly; mind pushes back.',
  },
  3: {
    rank: 3,
    band: 'dislike',
    label: 'strong wariness',
    gloss: 'Reserved / against the idea; coax territory, not enthusiasm.',
  },
  4: {
    rank: 4,
    band: 'wary',
    label: 'mild wariness',
    gloss: 'Below neutral — hesitant, not curious yet.',
  },
  5: {
    rank: 5,
    band: 'neutral',
    label: 'neutral',
    gloss: 'Neither craving nor resisting this locus.',
  },
  6: {
    rank: 6,
    band: 'mildLike',
    label: 'mild interest',
    gloss: 'Open to it; pleasant when done well.',
  },
  7: {
    rank: 7,
    band: 'like',
    label: 'likes',
    gloss: 'Genuinely enjoys attention here.',
  },
  8: {
    rank: 8,
    band: 'strongLike',
    label: 'strongly likes',
    gloss: 'A favored zone; seeks more when safe.',
  },
  9: {
    rank: 9,
    band: 'love',
    label: 'loves / craves',
    gloss: 'Core erogenous liking; hard to stay quiet under good touch.',
  },
  10: {
    rank: 10,
    band: 'love',
    label: 'obsessed',
    gloss: 'Rare peak authorship — near-compulsive appetite for this locus.',
  },
};

export const PREFERENCE_NEUTRAL = 5;

export function preferenceFlavorFor(preference: number): PreferenceFlavor {
  const n = Math.max(1, Math.min(10, Math.round(preference)));
  return PREFERENCE_FLAVOR[n] ?? PREFERENCE_FLAVOR[5]!;
}

export function preferenceCaption(preference: number): string {
  const f = preferenceFlavorFor(preference);
  return `${f.rank} — ${f.label}`;
}

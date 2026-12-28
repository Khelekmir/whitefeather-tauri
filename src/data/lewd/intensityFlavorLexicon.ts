/**
 * Shared 1–10 intensity flavor for Lab / prose.
 * Preferred intensity = sweet spot; maxIntensity = ceiling (already separate).
 */

export interface IntensityFlavor {
  rank: number;
  /** Short label beside Lab slider. */
  label: string;
  /** One-line gloss for tooltips / docs. */
  gloss: string;
}

/** Ranks 1–10. Index 0 unused; use INTENSITY_FLAVOR[rank]. */
export const INTENSITY_FLAVOR: Record<number, IntensityFlavor> = {
  1: {
    rank: 1,
    label: 'ghost / barely there',
    gloss: 'Feather contact; almost questioning whether it happened.',
  },
  2: {
    rank: 2,
    label: 'light / tentative',
    gloss: 'Gentle caress; easy to ignore or shrug off.',
  },
  3: {
    rank: 3,
    label: 'soft / coaxing',
    gloss: 'Warm stroke with intent, still careful.',
  },
  4: {
    rank: 4,
    label: 'steady / attentive',
    gloss: 'Committed touch; paced and deliberate.',
  },
  5: {
    rank: 5,
    label: 'firm / insistent',
    gloss: 'Clear pressure; means to be felt.',
  },
  6: {
    rank: 6,
    label: 'hungry / demanding',
    gloss: 'Greedy working; hard to stay polite under.',
  },
  7: {
    rank: 7,
    label: 'rough / forceful',
    gloss: 'Hard grip or pace; body has to answer.',
  },
  8: {
    rank: 8,
    label: 'harsh / bruising edge',
    gloss: 'Near the edge of comfort; sting or overwhelm possible.',
  },
  9: {
    rank: 9,
    label: 'brutal / overwhelming',
    gloss: 'Little restraint; endurance more than pleasure for many.',
  },
  10: {
    rank: 10,
    label: 'savage / no restraint',
    gloss: 'Full force; past ordinary consent-of-pace.',
  },
};

export function intensityFlavorFor(rank: number): IntensityFlavor {
  const n = Math.max(1, Math.min(10, Math.round(rank)));
  return INTENSITY_FLAVOR[n] ?? INTENSITY_FLAVOR[5]!;
}

/** “5 — firm / insistent” */
export function intensityFlavorCaption(rank: number): string {
  const f = intensityFlavorFor(rank);
  return `${f.rank} — ${f.label}`;
}

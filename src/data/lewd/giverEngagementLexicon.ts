/**
 * Proactive giver engagement voice for soft hesitation / open reluctance.
 * hardUnready / partnerHold hard → Lab metrics only (no flavor; not in-game).
 * Soft tones: hesitation or reluctance — never “against their will.”
 */

export type GiverEngagementTone =
  | 'willing'
  | 'hesitant'
  | 'reluctant'
  /** Hard refusal / would not voluntarily engage — Lab quant only. */
  | 'labOnly';

export interface GiverEngagementLines {
  id: string;
  action: string;
  motion: string;
  voice: string;
}

const E = (
  id: string,
  action: string,
  motion: string,
  voice: string
): GiverEngagementLines => ({ id, action, motion, voice });

/** Mild discomfort / truth-or-dare hesitation — still choosing to go through with it. */
const HESITANT: GiverEngagementLines[] = [
  E(
    'gv-hes-1',
    'goes ahead a little carefully',
    'pauses a breath before committing the touch',
    '“…alright.” soft'
  ),
  E(
    'gv-hes-2',
    'keeps the contact light and tentative',
    'hand doesn’t settle fully at first',
    'a quiet “mm—” of second thoughts'
  ),
  E(
    'gv-hes-3',
    'follows through without rushing',
    'glance flicks away, then back',
    '“…if we’re doing this.”'
  ),
];

/** Open reluctance — performing, but clearly not eager (dare / social pressure). */
const RELUCTANT: GiverEngagementLines[] = [
  E(
    'gv-rel-1',
    'does the act with clear reserve',
    'body angled half-away even as the hand stays',
    '“…fine. Just— this once.”'
  ),
  E(
    'gv-rel-2',
    'goes through with it without warmth',
    'jaw set; motion economical',
    'a flat “there.”'
  ),
  E(
    'gv-rel-3',
    'commits the touch like a task',
    'breath held; no invitation in the posture',
    '“…happy?” dry, not cruel'
  ),
];

function hashPick(salt: number, n: number): number {
  if (n <= 1) return 0;
  const x = Math.imul(salt ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  return x % n;
}

export function pickGiverEngagementLines(
  tone: GiverEngagementTone,
  pickSalt = 0
): GiverEngagementLines | null {
  if (tone === 'labOnly' || tone === 'willing') return null;
  const pool = tone === 'hesitant' ? HESITANT : RELUCTANT;
  return pool[hashPick(pickSalt, pool.length)] ?? null;
}

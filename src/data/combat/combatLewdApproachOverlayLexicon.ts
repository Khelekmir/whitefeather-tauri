/**
 * Combat-lewd approach victim overlay lexicon.
 *
 * One AMV packet per beat — never two opposing verdicts.
 * Forced-context tones (not Lab seek/accept hunger banks).
 */

export type CombatApproachOverlayTone =
  /** Deep fear + hate / cold-enemy: refusal coloring without claiming pleasure. */
  | 'loathing'
  /** High fear, little heat: freeze / flinch / plead. */
  | 'terror'
  /** Default forced: bearing the act. */
  | 'endure'
  /** Half-afraid, half-excited (berserk partner / rising A with fear still high). */
  | 'conflicted'
  /** Forced frame but body answering — still not Lab “seek”. */
  | 'reluctantHeat'
  /** Cruel deny / clitAvoid with low pleasure — protest, not enjoyment. */
  | 'cruelFrustration';

export interface CombatApproachOverlayEntry {
  id: string;
  action: string;
  motion: string;
  voice: string;
  /** Optional hitch clause for pleasure+discomfort (surprise anal / digitalA). */
  hitchMotion?: string;
  hitchVoice?: string;
}

const E = (
  id: string,
  action: string,
  motion: string,
  voice: string,
  hitch?: { motion: string; voice: string }
): CombatApproachOverlayEntry => ({
  id,
  action,
  motion,
  voice,
  ...(hitch
    ? { hitchMotion: hitch.motion, hitchVoice: hitch.voice }
    : {}),
});

/** Banks keyed by tone. Hitch variants live on the same entries when authored. */
export const COMBAT_APPROACH_OVERLAY_LEXICON: Record<
  CombatApproachOverlayTone,
  CombatApproachOverlayEntry[]
> = {
  loathing: [
    E(
      'loath-1',
      'turns her face away from the contact',
      'jaw locks; body goes rigid with dislike',
      'a hissed “don’t—”'
    ),
    E(
      'loath-2',
      'shoves at whatever she can reach',
      'shoulders climb; breath turns sharp and angry',
      '“Get off me—”'
    ),
    E(
      'loath-3',
      'twists as if the touch itself is an insult',
      'eyes hard; no softening in the frame',
      'a choked curse under her breath'
    ),
  ],
  terror: [
    E(
      'terr-1',
      'freezes under the hold',
      'tremor runs through locked limbs',
      'a thin, frightened sound'
    ),
    E(
      'terr-2',
      'tries to make herself small',
      'breath tears short; eyes wide',
      '“Please—” barely voiced'
    ),
    E(
      'terr-3',
      'flinches from every shift of weight',
      'body shakes without finding fight',
      'a broken gasp of fear'
    ),
  ],
  endure: [
    E(
      'end-1',
      'lets it happen without answering',
      'muscles stay guarded under the motion',
      'a swallowed breath',
      {
        motion: 'endures the rhythm until a sharper contact makes her flinch',
        voice: 'nnh—!',
      }
    ),
    E(
      'end-2',
      'holds still through the beat',
      'fingers curl; thighs tense then hold',
      'mmnh— soft, strained',
      {
        motion: 'body stays braced, then jerks at the sudden intrusion',
        voice: 'ah— wait—',
      }
    ),
    E(
      'end-3',
      'bears the contact without inviting more',
      'breath hitches once, then steadies by force',
      '“…fine.” bitten off',
      {
        motion: 'a controlled stillness broken by a gasp of discomfort',
        voice: 'mm—! that—',
      }
    ),
  ],
  conflicted: [
    E(
      'conf-1',
      'tenses and softens in the same breath',
      'fear still in the shoulders; heat climbing under it',
      'a sound caught between protest and want',
      {
        motion: 'hips twitch toward the touch even as she flinches',
        voice: 'ah— no— mm—',
      }
    ),
    E(
      'conf-2',
      'turns her face aside yet doesn’t pull fully away',
      'body answers despite the fear still bright in her eyes',
      '“…this is—” unfinished',
      {
        motion: 'a flinch that melts into a shiver',
        voice: 'nnh— wait— ah—',
      }
    ),
    E(
      'conf-3',
      'grips cloth like she might shove him off — and doesn’t',
      'breath quickens against her will',
      'a whimper that isn’t only fear',
      {
        motion: 'startles at the deeper contact, then gasps',
        voice: 'ah—! that—',
      }
    ),
  ],
  reluctantHeat: [
    E(
      'heat-1',
      'yields a fraction under the rhythm',
      'body warms into the contact despite the forced frame',
      'mm… ah—',
      {
        motion: 'arches into it, then hitch-flinches at the bite of discomfort',
        voice: 'good— wait— ah—',
      }
    ),
    E(
      'heat-2',
      'stops fighting the hold for a beat',
      'breath goes short and heated',
      'a clear, reluctant moan',
      {
        motion: 'pleasure rolls through, broken by a sharp intake',
        voice: 'ahh— that stings—',
      }
    ),
    E(
      'heat-3',
      'answers with a small shift closer',
      'thighs soften; pulse shows at the throat',
      '“…don’t stop—” half-swallowed',
      {
        motion: 'shivers open, then jerks at the sudden finger',
        voice: 'nnh—! oh—',
      }
    ),
  ],
  cruelFrustration: [
    E(
      'deny-1',
      'twists after the denied touch',
      'hips seek what the mouth refuses; anger flashes',
      '“Stop teasing—”'
    ),
    E(
      'deny-2',
      'pushes at his hold in frustration',
      'body wound tight with unmet heat, not pleasure claimed',
      'a sharp, wordless protest'
    ),
    E(
      'deny-3',
      'turns her face into cloth',
      'trembles with withheld climax more than with want answered',
      '“You’re doing that on purpose—”'
    ),
  ],
};

export function combatApproachOverlayEntries(
  tone: CombatApproachOverlayTone
): CombatApproachOverlayEntry[] {
  return COMBAT_APPROACH_OVERLAY_LEXICON[tone] ?? [];
}

/**
 * Social task catalog for the Social lab.
 * Core slice + cheatsheet expansion (`socialBeatCatalogExpand.ts`).
 * Inherent `feel` params feed `resolveBeatEffects` via `planSocialTask`.
 * `stubEffects` remain human blurbs for the UI.
 */

import { SOCIAL_TASK_TEMPLATES_EXPAND } from './socialBeatCatalogExpand';

/** Mood presets for lab interaction (subset of story mood notes). */
export const SOCIAL_LAB_MOODS = [
  'Content',
  'Cheerful',
  'Playful',
  'Relaxed',
  'Confident',
  'Curious',
  'Anxious',
  'Irritable',
  'Melancholy',
  'Tired',
  'Focused',
  'Wary',
] as const;

export type SocialLabMood = (typeof SOCIAL_LAB_MOODS)[number];

export type SocialTaskKind = 'chore' | 'camp' | 'travel' | 'talk' | 'leisure';

/** Participant role for asymmetric care / lead beats. */
export type BeatRole = 'solo' | 'peer' | 'giver' | 'receiver' | 'lead' | 'assist';

export type BeatCompetenceDomain =
  | 'survival'
  | 'campcraft'
  | 'cook'
  | 'medicine'
  | 'domestic'
  | 'social'
  | 'none';

/**
 * Inherent experience vector for a social beat (0–1 unless noted).
 * Resolver (later): feel × character × edge × role → emotions + relationship ST.
 */
export interface BeatFeelParams {
  /** Muscle / stamina drain → energy exception (CON-scaled). */
  physicalEffort: number;
  /** Attention / vigilance / planning — not STR-gated. */
  mentalEffort: number;
  /** Threat / injury exposure. */
  hazard: number;
  /** Dirt, cold, awkward body. */
  discomfort: number;
  /** Warmth, cleanliness, ease. */
  comfort: number;
  /** Obligation / chore feel. */
  duty: number;
  /** Leisure / entertainment feel. */
  play: number;
  /** Competence display opportunity. */
  mastery: number;
  /** Shared presence. */
  togetherness: number;
  /** Asymmetric tending (use with giver/receiver roles). */
  care: number;
  /** Being seen (body, failure, secret). */
  exposure: number;
  /** Soft romantic / sexual charge. */
  intimacy: number;
  /** Emotional risk / confiding. */
  vulnerability: number;
  /** Evaluative heat 0–1 (praise/scrutiny); sign from outcome quality. */
  status: number;
  /**
   * −1 feminine-coded … 0 neutral … +1 masculine-coded.
   * Judgment uses performer sex vs this code (SOCIAL_BEAT_FORMULA.md).
   */
  genderCode: number;
}

export interface BeatRoleMap {
  primary: BeatRole;
  partner?: BeatRole;
}

/** Working catalog: tasks / actions / events characters can share. */
export interface SocialTaskTemplate {
  id: string;
  label: string;
  kind: SocialTaskKind;
  /** Short blurb for the lab UI. */
  blurb: string;
  /** Suggested participant count (lab still allows primary+partner). */
  minParticipants: number;
  maxParticipants: number;
  /** Soft time cost for UI / future Pass Time coupling (not auto-run yet). */
  timeCostMinutes?: number;
  /** Soft-fail in resolver when partner is missing. */
  requiresPartner?: boolean;
  /** Inherent feel for formulaic resolution (see SOCIAL_BEAT_FORMULA.md). */
  feel: BeatFeelParams;
  /** Asymmetry for care / lead; omit partner when solo-only. */
  roleMap: BeatRoleMap;
  /** Soft competence lens for mastery quality later. */
  competenceDomain?: BeatCompetenceDomain;
  /** Human outcome tags — real math is in resolveSocialTask handlers. */
  stubEffects: string[];
}

/** Clamp helper for authoring feel rows. */
function feel(p: BeatFeelParams): BeatFeelParams {
  return p;
}

/** Core lab slice — camp chores, hygiene, watch, cook, tend. */
const SOCIAL_TASK_TEMPLATES_CORE: SocialTaskTemplate[] = [
  {
    id: 'gather_firewood',
    label: 'Gather firewood',
    kind: 'chore',
    blurb: 'Collect deadfall and split kindling for the night’s fire.',
    minParticipants: 1,
    maxParticipants: 3,
    timeCostMinutes: 45,
    feel: feel({
      physicalEffort: 0.55,
      mentalEffort: 0.15,
      hazard: 0.15,
      discomfort: 0.35,
      comfort: 0.15,
      duty: 0.7,
      play: 0.25,
      mastery: 0.35,
      togetherness: 0.5,
      care: 0,
      exposure: 0.05,
      intimacy: 0,
      vulnerability: 0,
      status: 0.2,
      genderCode: 0.55,
    }),
    roleMap: { primary: 'peer', partner: 'peer' },
    competenceDomain: 'survival',
    stubEffects: ['+rapport (shared work)', '−fatigue optional', 'camp readiness'],
  },
  {
    id: 'strike_camp',
    label: 'Strike camp',
    kind: 'camp',
    blurb: 'Pack tents, douse coals, load the caravan.',
    minParticipants: 2,
    maxParticipants: 6,
    timeCostMinutes: 60,
    requiresPartner: true,
    feel: feel({
      physicalEffort: 0.6,
      mentalEffort: 0.25,
      hazard: 0.1,
      discomfort: 0.4,
      comfort: 0.1,
      duty: 0.8,
      play: 0.1,
      mastery: 0.25,
      togetherness: 0.55,
      care: 0,
      exposure: 0.05,
      intimacy: 0,
      vulnerability: 0,
      status: 0.15,
      genderCode: 0.35,
    }),
    roleMap: { primary: 'peer', partner: 'peer' },
    competenceDomain: 'campcraft',
    stubEffects: ['+unit cohesion', 'time cost', 'stress if rushed'],
  },
  {
    id: 'set_up_camp',
    label: 'Set up camp',
    kind: 'camp',
    blurb: 'Choose ground, raise shelters, dig a fire pit.',
    minParticipants: 2,
    maxParticipants: 6,
    timeCostMinutes: 90,
    requiresPartner: true,
    feel: feel({
      physicalEffort: 0.65,
      mentalEffort: 0.4,
      hazard: 0.1,
      discomfort: 0.3,
      comfort: 0.35,
      duty: 0.75,
      play: 0.2,
      mastery: 0.4,
      togetherness: 0.7,
      care: 0.1,
      exposure: 0.1,
      intimacy: 0,
      vulnerability: 0.05,
      status: 0.25,
      genderCode: 0.4,
    }),
    roleMap: { primary: 'peer', partner: 'peer' },
    competenceDomain: 'campcraft',
    stubEffects: ['+safety', '+comfort', 'personality clashes possible'],
  },
  {
    id: 'scout_path',
    label: 'Scout the path ahead',
    kind: 'travel',
    blurb: 'Walk the next stretch and report hazards.',
    minParticipants: 1,
    maxParticipants: 2,
    timeCostMinutes: 40,
    feel: feel({
      physicalEffort: 0.5,
      mentalEffort: 0.55,
      hazard: 0.5,
      discomfort: 0.3,
      comfort: 0.05,
      duty: 0.55,
      play: 0.2,
      mastery: 0.55,
      togetherness: 0.45,
      care: 0,
      exposure: 0.1,
      intimacy: 0,
      vulnerability: 0.1,
      status: 0.45,
      genderCode: 0.7,
    }),
    roleMap: { primary: 'lead', partner: 'assist' },
    competenceDomain: 'survival',
    stubEffects: ['+trust if reliable', 'injury risk stub', 'map intel'],
  },
  {
    id: 'share_watch',
    label: 'Share a night watch',
    kind: 'talk',
    blurb: 'Keep the fire and talk quietly while others sleep.',
    minParticipants: 2,
    maxParticipants: 2,
    timeCostMinutes: 120,
    requiresPartner: true,
    feel: feel({
      physicalEffort: 0.25,
      mentalEffort: 0.45,
      hazard: 0.25,
      discomfort: 0.2,
      comfort: 0.35,
      duty: 0.4,
      play: 0.35,
      mastery: 0.15,
      togetherness: 0.75,
      care: 0.15,
      exposure: 0.2,
      intimacy: 0.25,
      vulnerability: 0.35,
      status: 0.1,
      genderCode: 0.15,
    }),
    roleMap: { primary: 'peer', partner: 'peer' },
    competenceDomain: 'social',
    stubEffects: ['+intimacy (non-erotic)', 'mood sync', 'secret chance'],
  },
  {
    id: 'cook_meal',
    label: 'Cook a shared meal',
    kind: 'leisure',
    blurb: 'Prepare supper from stores and forage.',
    minParticipants: 1,
    maxParticipants: 4,
    timeCostMinutes: 50,
    feel: feel({
      physicalEffort: 0.25,
      mentalEffort: 0.45,
      hazard: 0.05,
      discomfort: 0.15,
      comfort: 0.45,
      duty: 0.55,
      play: 0.4,
      mastery: 0.5,
      togetherness: 0.4,
      care: 0.5,
      exposure: 0.1,
      intimacy: 0.05,
      vulnerability: 0.05,
      status: 0.35,
      genderCode: -0.55,
    }),
    roleMap: { primary: 'giver', partner: 'receiver' },
    competenceDomain: 'cook',
    stubEffects: ['+happiness', '+relationship', 'food quality stub'],
  },
  {
    id: 'tend_wounds',
    label: 'Tend wounds',
    kind: 'chore',
    blurb: 'Clean and dress injuries after a scrap.',
    minParticipants: 2,
    maxParticipants: 2,
    timeCostMinutes: 25,
    requiresPartner: true,
    feel: feel({
      physicalEffort: 0.15,
      mentalEffort: 0.5,
      hazard: 0.15,
      discomfort: 0.35,
      comfort: 0.25,
      duty: 0.5,
      play: 0.05,
      mastery: 0.6,
      togetherness: 0.4,
      care: 0.85,
      exposure: 0.4,
      intimacy: 0.1,
      vulnerability: 0.35,
      status: 0.3,
      genderCode: -0.15,
    }),
    roleMap: { primary: 'giver', partner: 'receiver' },
    competenceDomain: 'medicine',
    stubEffects: ['+gratitude', '−stress (patient)', 'skill check stub'],
  },
  {
    id: 'do_laundry',
    label: 'Do laundry',
    kind: 'chore',
    blurb: 'Wash soiled underthings and cloth — blood, seed, and travel grime.',
    minParticipants: 1,
    maxParticipants: 2,
    timeCostMinutes: 35,
    feel: feel({
      physicalEffort: 0.3,
      mentalEffort: 0.15,
      hazard: 0.02,
      discomfort: 0.4,
      comfort: 0.2,
      duty: 0.85,
      play: 0.05,
      mastery: 0.15,
      togetherness: 0.2,
      care: 0.55,
      exposure: 0.35,
      intimacy: 0.05,
      vulnerability: 0.1,
      status: 0.15,
      genderCode: -0.75,
    }),
    roleMap: { primary: 'giver', partner: 'receiver' },
    competenceDomain: 'domestic',
    stubEffects: [
      'clear underwear soil',
      '+gratitude if washed for another',
      '−shame (owner)',
    ],
  },
  {
    id: 'bathe',
    label: 'Bathe',
    kind: 'chore',
    blurb: 'Wash the body clean; rinse crotch soil and camp dust.',
    minParticipants: 1,
    maxParticipants: 1,
    timeCostMinutes: 20,
    feel: feel({
      physicalEffort: 0.15,
      mentalEffort: 0.05,
      hazard: 0.02,
      discomfort: 0.15,
      comfort: 0.7,
      duty: 0.4,
      play: 0.25,
      mastery: 0,
      togetherness: 0,
      care: 0,
      exposure: 0.3,
      intimacy: 0.05,
      vulnerability: 0.1,
      status: 0,
      genderCode: 0,
    }),
    roleMap: { primary: 'solo' },
    competenceDomain: 'none',
    stubEffects: ['clear skin crotchSoil', '−wantsBath', '−stress soft'],
  },
  {
    id: 'bathe_together',
    label: 'Bathe together',
    kind: 'leisure',
    blurb: 'Share water and wash — practical, intimate, or both.',
    minParticipants: 2,
    maxParticipants: 2,
    timeCostMinutes: 30,
    requiresPartner: true,
    feel: feel({
      physicalEffort: 0.15,
      mentalEffort: 0.1,
      hazard: 0.02,
      discomfort: 0.1,
      comfort: 0.65,
      duty: 0.25,
      play: 0.45,
      mastery: 0,
      togetherness: 0.7,
      care: 0.2,
      exposure: 0.65,
      intimacy: 0.55,
      vulnerability: 0.4,
      status: 0.1,
      genderCode: 0,
    }),
    roleMap: { primary: 'peer', partner: 'peer' },
    competenceDomain: 'none',
    stubEffects: [
      'clear skin soil (both)',
      '+warmth',
      'desireHeat if softCap room (native or erodable F→F)',
    ],
  },
];

/** Full catalog: core handlers + feel-only cheatsheet expansion. */
export const SOCIAL_TASK_TEMPLATES: SocialTaskTemplate[] = [
  ...SOCIAL_TASK_TEMPLATES_CORE,
  ...SOCIAL_TASK_TEMPLATES_EXPAND,
];

export function getSocialTaskTemplate(id: string): SocialTaskTemplate | undefined {
  return SOCIAL_TASK_TEMPLATES.find((t) => t.id === id);
}

export function listSocialTasksByKind(kind: SocialTaskKind): SocialTaskTemplate[] {
  return SOCIAL_TASK_TEMPLATES.filter((t) => t.kind === kind);
}

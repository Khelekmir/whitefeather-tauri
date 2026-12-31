/**
 * Human-readable per-participant blurbs for a planned social task.
 * Lab Planned effects uses a condensed summary (connections over full dumps).
 */

import type { Unit as DetailedUnit } from '../../types/characters';
import type {
  TaskCompletionMutation,
  TaskEffectPlan,
} from './taskAssignmentClock';

function fmtDelta(n: number): string {
  const r = Math.round(n * 10) / 10;
  const sign = r > 0 ? '+' : '';
  return `${sign}${r}`;
}

function mutationBlurb(
  mut: TaskCompletionMutation,
  nameOf: (id: string) => string
): string | null {
  switch (mut.type) {
    case 'launderUnderwear':
      return `${nameOf(mut.unitId)}: laundry clears underwear soil`;
    case 'batheClearSkin':
      return `${nameOf(mut.unitId)}: bathe clears skin soil${
        mut.peelTorso ? ' (peels torso)' : ''
      }`;
    case 'tendWounds':
      return `${nameOf(mut.healerId)} dresses wounds on ${nameOf(mut.patientId)}`;
    case 'emptyBladder':
      return `${nameOf(mut.unitId)}: steps away to relieve themself`;
    case 'emptyBowel':
      return `${nameOf(mut.unitId)}: steps farther off`;
    case 'startleLeak':
      return `${nameOf(mut.unitId)}: a startle may make them leak`;
    case 'drinkClean':
      return `${nameOf(mut.unitId)}: drinks clean water`;
    case 'drinkUnsafe':
      return `${nameOf(mut.unitId)}: drinks unsafe water`;
    case 'easeGut':
      return `${nameOf(mut.unitId)}: rests off the gut sickness`;
    case 'buyProvisions':
      return 'Buys road rations for the pack';
    case 'tavernSupper':
      return 'Stops at a tavern for the company';
    case 'houseTable':
      return 'Takes supper at a private house';
    case 'estateTable':
      return 'Dines at an estate';
    case 'forageSupplies':
      return 'Forages into the larder';
    case 'huntGame':
      return 'Hunts for the larder';
    case 'snareGame':
      return 'Checks the snares';
    case 'trapGame':
      return 'Walks the trap line';
    case 'cookSharedMeal':
      return 'A known recipe from the pack';
    case 'startCampfire':
      return 'Tries to light a fire';
    case 'sitMeal':
      return 'They sit down to eat';
    case 'shareSweet':
      return 'A sweet is passed around';
    case 'offerFavorite':
      return `${nameOf(mut.fromId)} offers a favorite to ${nameOf(mut.toId)}`;
    case 'savePortion':
      return `${nameOf(mut.fromId)} sets a plate aside for ${nameOf(mut.toId)}`;
    default:
      return null;
  }
}

type Phase = 'work' | 'finish';

interface MeterHit {
  id: string;
  delta: number;
  phase: Phase;
}

interface RelHit {
  otherId: string;
  otherName: string;
  axis: string;
  delta: number;
  kind: 'ST' | 'LT';
  phase: Phase;
  /** true = this unit writes toward other; false = other writes toward this unit */
  outbound: boolean;
}

export interface ParticipantEffectBlurb {
  unitId: string;
  name: string;
  pressures: MeterHit[];
  emotions: MeterHit[];
  rel: RelHit[];
  mutations: string[];
  /** Legacy line bags — kept for any callers; prefer formatParticipantEffectBlurb. */
  self: string[];
  towardOthers: string[];
  fromOthers: string[];
  completion: string[];
}

const EMOTION_PREVIEW_MAX = 4;
const REL_AXIS_PREVIEW_MAX = 4;
/** Hide tiny plan noise in condensed preview. */
const PREVIEW_SNAP = 0.45;

function mergeMeter(hits: MeterHit[], id: string, delta: number, phase: Phase): void {
  if (Math.abs(delta) < PREVIEW_SNAP) return;
  const existing = hits.find((h) => h.id === id && h.phase === phase);
  if (existing) existing.delta += delta;
  else hits.push({ id, delta, phase });
}

function mergeRel(
  hits: RelHit[],
  hit: Omit<RelHit, 'delta'> & { delta: number }
): void {
  if (Math.abs(hit.delta) < PREVIEW_SNAP) return;
  const existing = hits.find(
    (h) =>
      h.otherId === hit.otherId &&
      h.axis === hit.axis &&
      h.kind === hit.kind &&
      h.phase === hit.phase &&
      h.outbound === hit.outbound
  );
  if (existing) existing.delta += hit.delta;
  else hits.push({ ...hit });
}

/**
 * Summarize continuous + completion plan lines grouped by participant.
 */
export function describeSocialTaskEffects(
  plan: TaskEffectPlan,
  participants: DetailedUnit[]
): ParticipantEffectBlurb[] {
  const byId = new Map(participants.map((u) => [u.id, u] as const));
  const nameOf = (id: string) => byId.get(id)?.name ?? id;

  const blurbs = new Map<string, ParticipantEffectBlurb>();
  const ensure = (id: string): ParticipantEffectBlurb => {
    let b = blurbs.get(id);
    if (!b) {
      b = {
        unitId: id,
        name: nameOf(id),
        pressures: [],
        emotions: [],
        rel: [],
        mutations: [],
        self: [],
        towardOthers: [],
        fromOthers: [],
        completion: [],
      };
      blurbs.set(id, b);
    }
    return b;
  };

  for (const u of participants) ensure(u.id);

  for (const d of plan.continuous.pressure) {
    mergeMeter(ensure(d.unitId).pressures, d.id, d.delta, 'work');
  }
  for (const d of plan.completion.pressure) {
    mergeMeter(ensure(d.unitId).pressures, d.id, d.delta, 'finish');
  }

  for (const d of plan.continuous.emotions ?? []) {
    mergeMeter(ensure(d.unitId).emotions, d.id, d.delta, 'work');
  }
  for (const d of plan.completion.emotions ?? []) {
    mergeMeter(ensure(d.unitId).emotions, d.id, d.delta, 'finish');
  }

  const addEdge = (
    fromId: string,
    toId: string,
    axis: string,
    delta: number,
    phase: Phase,
    kind: 'ST' | 'LT'
  ) => {
    mergeRel(ensure(fromId).rel, {
      otherId: toId,
      otherName: nameOf(toId),
      axis,
      delta,
      kind,
      phase,
      outbound: true,
    });
    mergeRel(ensure(toId).rel, {
      otherId: fromId,
      otherName: nameOf(fromId),
      axis,
      delta,
      kind,
      phase,
      outbound: false,
    });
  };

  for (const d of plan.continuous.shortTerm) {
    addEdge(d.fromId, d.toId, d.id, d.delta, 'work', 'ST');
  }
  for (const d of plan.completion.shortTerm) {
    addEdge(d.fromId, d.toId, d.id, d.delta, 'finish', 'ST');
  }
  for (const d of plan.continuous.longTerm) {
    addEdge(d.fromId, d.toId, d.id, d.delta, 'work', 'LT');
  }
  for (const d of plan.completion.longTerm) {
    addEdge(d.fromId, d.toId, d.id, d.delta, 'finish', 'LT');
  }

  for (const mut of plan.completion.mutations) {
    const line = mutationBlurb(mut, nameOf);
    if (!line) continue;
    if (
      mut.type === 'launderUnderwear' ||
      mut.type === 'batheClearSkin' ||
      mut.type === 'emptyBladder' ||
      mut.type === 'startleLeak' ||
      mut.type === 'drinkClean' ||
      mut.type === 'drinkUnsafe' ||
      mut.type === 'easeGut'
    ) {
      ensure(mut.unitId).mutations.push(line.replace(/^[^:]+:\s*/, ''));
    } else if (mut.type === 'tendWounds') {
      ensure(mut.healerId).mutations.push(
        `dresses ${nameOf(mut.patientId)}'s wounds`
      );
      ensure(mut.patientId).mutations.push(
        `wounds dressed by ${nameOf(mut.healerId)}`
      );
    } else if (
      mut.type === 'buyProvisions' ||
      mut.type === 'tavernSupper' ||
      mut.type === 'houseTable' ||
      mut.type === 'estateTable' ||
      mut.type === 'forageSupplies' ||
      mut.type === 'huntGame' ||
      mut.type === 'snareGame' ||
      mut.type === 'trapGame'
    ) {
      const short =
        mut.type === 'buyProvisions'
          ? 'buys road rations for the pack'
          : mut.type === 'tavernSupper'
            ? 'stops at a tavern for the company'
            : mut.type === 'houseTable'
              ? 'takes supper at a private house'
              : mut.type === 'estateTable'
                ? 'dines at an estate'
                : mut.type === 'forageSupplies'
                  ? 'forages into the pack'
                  : mut.type === 'huntGame'
                    ? 'hunts for the pack'
                    : mut.type === 'snareGame'
                      ? 'checks the snares'
                      : 'walks the trap line';
      for (const u of participants) ensure(u.id).mutations.push(short);
    } else if (
      mut.type === 'cookSharedMeal' ||
      mut.type === 'sitMeal' ||
      mut.type === 'shareSweet'
    ) {
      const short =
        mut.type === 'cookSharedMeal'
          ? 'cooks and serves the pot'
          : mut.type === 'sitMeal'
            ? 'sits down to eat'
            : 'shares a sweet';
      for (const id of mut.unitIds) ensure(id).mutations.push(short);
    } else if (mut.type === 'startCampfire') {
      ensure(mut.unitId).mutations.push('tries to light a fire');
    } else if (mut.type === 'offerFavorite') {
      ensure(mut.fromId).mutations.push(
        `offers a favorite to ${nameOf(mut.toId)}`
      );
      ensure(mut.toId).mutations.push(
        `a favorite from ${nameOf(mut.fromId)}`
      );
    } else if (mut.type === 'savePortion') {
      ensure(mut.fromId).mutations.push(
        `sets a plate aside for ${nameOf(mut.toId)}`
      );
      ensure(mut.toId).mutations.push(
        `a plate set aside by ${nameOf(mut.fromId)}`
      );
    }
  }

  return participants.map((u) => ensure(u.id));
}

/** Shared completion flags for a plan (shown once in Lab, not per actor). */
export function describeSocialTaskFlags(plan: TaskEffectPlan): string[] {
  return [...plan.completion.flags];
}

function formatMeterGroup(
  label: string,
  hits: MeterHit[],
  maxShow: number
): string | null {
  if (hits.length === 0) return null;
  const work = hits.filter((h) => h.phase === 'work');
  const finish = hits.filter((h) => h.phase === 'finish');
  const fmtList = (list: MeterHit[]) => {
    const sorted = [...list].sort(
      (a, b) => Math.abs(b.delta) - Math.abs(a.delta)
    );
    const top = sorted.slice(0, maxShow);
    const rest = sorted.length - top.length;
    const body = top.map((h) => `${h.id} ${fmtDelta(h.delta)}`).join(' · ');
    return rest > 0 ? `${body} · +${rest} more` : body;
  };
  const parts: string[] = [];
  if (work.length) parts.push(fmtList(work));
  if (finish.length) parts.push(`finish: ${fmtList(finish)}`);
  return `${label} ${parts.join('; ')}`;
}

function formatRelDirection(
  arrow: '→' | '←',
  hits: RelHit[]
): string[] {
  if (hits.length === 0) return [];
  const byOther = new Map<string, RelHit[]>();
  for (const h of hits) {
    const list = byOther.get(h.otherId) ?? [];
    list.push(h);
    byOther.set(h.otherId, list);
  }
  const lines: string[] = [];
  for (const [, list] of byOther) {
    const name = list[0].otherName;
    const work = list.filter((h) => h.phase === 'work');
    const finish = list.filter((h) => h.phase === 'finish');
    const fmtAxes = (axes: RelHit[]) => {
      const sorted = [...axes].sort(
        (a, b) => Math.abs(b.delta) - Math.abs(a.delta)
      );
      const top = sorted.slice(0, REL_AXIS_PREVIEW_MAX);
      const rest = sorted.length - top.length;
      const body = top
        .map((h) => {
          const tag = h.kind === 'LT' ? 'LT ' : '';
          return `${tag}${h.axis} ${fmtDelta(h.delta)}`;
        })
        .join(' · ');
      return rest > 0 ? `${body} · +${rest} more` : body;
    };
    const bits: string[] = [];
    if (work.length) bits.push(fmtAxes(work));
    if (finish.length) bits.push(`finish ${fmtAxes(finish)}`);
    lines.push(`${arrow} ${name}: ${bits.join('; ')}`);
  }
  return lines;
}

/**
 * Condensed multi-line blurb for SocialLab Planned effects.
 * Emphasizes connection shape over every raw delta.
 */
export function formatParticipantEffectBlurb(b: ParticipantEffectBlurb): string {
  const lines: string[] = [];

  const pressureLine = formatMeterGroup('load', b.pressures, 4);
  if (pressureLine) lines.push(pressureLine);

  const emotionLine = formatMeterGroup('feel', b.emotions, EMOTION_PREVIEW_MAX);
  if (emotionLine) lines.push(emotionLine);

  lines.push(
    ...formatRelDirection(
      '→',
      b.rel.filter((h) => h.outbound)
    )
  );
  lines.push(
    ...formatRelDirection(
      '←',
      b.rel.filter((h) => !h.outbound)
    )
  );

  if (b.mutations.length) {
    lines.push([...new Set(b.mutations)].join('; '));
  }

  if (lines.length === 0) return 'No planned meter or bond changes.';
  return lines.join('\n');
}

/**
 * Combat-lewd scene narration — structured facts → third-person prose.
 */
import type { CombatLewdPendingIntent } from '../../data/combat/combatLewdActions';

export type CombatLewdNarrativeKind =
  | 'sessionStart'
  | 'telegraph'
  | 'resolve'
  | 'pause'
  | 'resume'
  | 'break'
  | 'retelegraphDue'
  | 'stun';

export interface CombatLewdNarrativeFact {
  kind: CombatLewdNarrativeKind;
  /** Past or impending prose fragment (already named). */
  text: string;
  at: number;
}

const FACT_CAP = 40;

export function appendCombatLewdFact(
  facts: CombatLewdNarrativeFact[] | undefined,
  fact: Omit<CombatLewdNarrativeFact, 'at'> & { at?: number }
): CombatLewdNarrativeFact[] {
  const next = [
    ...(facts ?? []),
    { ...fact, at: fact.at ?? Date.now() },
  ];
  return next.length > FACT_CAP ? next.slice(next.length - FACT_CAP) : next;
}

export function composeCombatLewdNarrative(
  facts: CombatLewdNarrativeFact[] | undefined
): string {
  if (!facts?.length) return '';
  // Newest first — same reading order as the lab log.
  return [...facts]
    .reverse()
    .map((f) => f.text)
    .join('\n\n');
}

export function telegraphProse(
  aggressorName: string,
  victimName: string,
  intent: CombatLewdPendingIntent
): string {
  switch (intent.family) {
    case 'hit':
      return `${aggressorName} draws back for a ${intent.hitKind} aimed at ${victimName}'s ${intent.targetLabel}…`;
    case 'strip': {
      const also = intent.also
        ? ` (+ ${intent.also.itemLabel} ${intent.also.extentLabel.toLowerCase()})`
        : '';
      return `${aggressorName} reaches for ${victimName}'s ${intent.itemLabel} — ${intent.extentLabel}${also}…`;
    }
    case 'touch':
      return `${aggressorName} moves to ${intent.label.toLowerCase()} (${intent.intensity}/10, ${intent.durationSeconds.toFixed(1)}s)…`;
    case 'approach':
      return `${aggressorName} settles into ${intent.label.toLowerCase()} (${intent.intensity}/10, ${intent.durationSeconds.toFixed(1)}s)…`;
    case 'penetrate':
      return `${aggressorName} prepares to ${intent.label.toLowerCase()} — intensity ${intent.intensity}/10 for ${intent.durationSeconds.toFixed(1)}s…`;
    case 'prep':
      return `${aggressorName} prepares to ${intent.label.toLowerCase()}…`;
    case 'shift':
      return `${aggressorName} hauls ${victimName} toward ${intent.toLabel.toLowerCase()} (${intent.degrees}° removed, ${intent.costSeconds.toFixed(1)}s)…`;
    case 'shiftStance':
      return `${aggressorName} shifts stance toward ${intent.toLabel.toLowerCase()}…`;
    case 'finish':
      return `${aggressorName} is about to finish on ${victimName} — ${intent.label.toLowerCase()}…`;
    case 'bringOver':
      return `${aggressorName} works ${victimName} toward the edge — bring over…`;
    case 'selfFinish':
      return `${aggressorName} is about to finish herself against ${victimName}…`;
    case 'freePenis':
      return `${aggressorName} reaches to free himself — trousers / crotch cloth aside…`;
  }
}

export function resolveProse(
  aggressorName: string,
  victimName: string,
  intent: CombatLewdPendingIntent,
  extra?: string
): string {
  const tail = extra ? ` ${extra}` : '';
  switch (intent.family) {
    case 'hit':
      return `${aggressorName}'s ${intent.hitKind} lands on ${victimName}'s ${intent.targetLabel}.${tail}`;
    case 'strip': {
      const also = intent.also
        ? ` and ${intent.also.itemLabel} (${intent.also.extentLabel})`
        : '';
      return `${aggressorName} works ${victimName}'s ${intent.itemLabel} (${intent.extentLabel})${also}.${tail}`;
    }
    case 'touch':
      return `${aggressorName} ${intent.label.toLowerCase()} — ${intent.durationSeconds.toFixed(1)}s at intensity ${intent.intensity}.${tail}`;
    case 'approach':
      return `${aggressorName} works ${intent.label.toLowerCase()} on ${victimName} (${intent.durationSeconds.toFixed(1)}s, intensity ${intent.intensity}).${tail}`;
    case 'penetrate':
      return `${aggressorName} forces ${intent.label.toLowerCase()} on ${victimName} (${intent.durationSeconds.toFixed(1)}s, intensity ${intent.intensity}).${tail}`;
    case 'prep':
      return `${aggressorName} ${intent.label.toLowerCase()} on ${victimName}.${tail}`;
    case 'shift':
      return `${aggressorName} forces ${victimName} into ${intent.toLabel.toLowerCase()}.${tail}`;
    case 'shiftStance':
      return `${aggressorName} settles into ${intent.toLabel.toLowerCase()}.${tail}`;
    case 'finish':
      return intent.spilled
        ? `${aggressorName} climaxes as ${victimName} twists away — the finish spills.${tail}`
        : `${aggressorName} ${intent.label.toLowerCase()} on ${victimName}.${tail}`;
    case 'bringOver':
      return `${aggressorName} works ${victimName} toward climax — bring over.${tail}`;
    case 'selfFinish':
      return `${aggressorName} finishes herself against ${victimName}.${tail}`;
    case 'freePenis':
      return `${aggressorName} frees his penis for what comes next.${tail}`;
  }
}

/**
 * Proactive giver engagement tone for Lab / resolve.
 * Quant always; flavor only for hesitant / reluctant (not hard labOnly).
 */

import type { Unit as DetailedUnit } from '../../types/characters';
import {
  pickGiverEngagementLines,
  type GiverEngagementTone,
} from '../../data/lewd/giverEngagementLexicon';
import type { PartnerHoldKind } from './proactiveGiver';

export type { GiverEngagementTone };

export interface GiverResponsePacket {
  subjectId: string;
  subjectName: string;
  partnerName: string;
  tone: GiverEngagementTone;
  pushReadiness: 'ok' | 'softUnready' | 'hardUnready';
  pushRequiredArousal: number;
  pushWillingness: number;
  partnerHold: PartnerHoldKind;
  partnerSlack: number;
  partnerBudget: number;
  partnerNeed: number;
  /** Proactive encounter arousal this beat. */
  arousal: number;
  /** Flavor only when tone is hesitant or reluctant. */
  action: string | null;
  motion: string | null;
  voice: string | null;
  entryId: string | null;
}

export function resolveGiverEngagementTone(
  pushReadiness: 'ok' | 'softUnready' | 'hardUnready',
  partnerHold: PartnerHoldKind,
  partnerSlack: number
): GiverEngagementTone {
  if (pushReadiness === 'hardUnready' || partnerHold === 'hard') {
    return 'labOnly';
  }
  if (pushReadiness === 'ok' && partnerHold === 'ok') {
    return 'willing';
  }
  // Soft path: still-positive slack = mild hesitation; negative = open reluctance.
  if (partnerSlack >= 0) return 'hesitant';
  return 'reluctant';
}

export function buildGiverResponse(input: {
  proactive: DetailedUnit;
  recipient: DetailedUnit;
  pushReadiness: 'ok' | 'softUnready' | 'hardUnready';
  pushRequiredArousal: number;
  pushWillingness: number;
  partnerHold: PartnerHoldKind;
  partnerSlack: number;
  partnerBudget: number;
  partnerNeed: number;
  proactiveArousal: number;
  pickSalt?: number;
}): GiverResponsePacket {
  const tone = resolveGiverEngagementTone(
    input.pushReadiness,
    input.partnerHold,
    input.partnerSlack
  );
  const salt =
    (input.pickSalt ?? 0) +
    Math.floor(input.proactiveArousal) * 3 +
    Math.floor(input.partnerSlack * 10) +
    (tone === 'hesitant' ? 1 : tone === 'reluctant' ? 2 : 0);
  const lines = pickGiverEngagementLines(tone, salt);

  return {
    subjectId: input.proactive.id,
    subjectName: input.proactive.name,
    partnerName: input.recipient.name,
    tone,
    pushReadiness: input.pushReadiness,
    pushRequiredArousal: input.pushRequiredArousal,
    pushWillingness: input.pushWillingness,
    partnerHold: input.partnerHold,
    partnerSlack: input.partnerSlack,
    partnerBudget: input.partnerBudget,
    partnerNeed: input.partnerNeed,
    arousal: input.proactiveArousal,
    action: lines?.action ?? null,
    motion: lines?.motion ?? null,
    voice: lines?.voice ?? null,
    entryId: lines?.id ?? null,
  };
}

export function formatGiverResponseLog(p: GiverResponsePacket): string {
  const slackSign = p.partnerSlack >= 0 ? '+' : '';
  const metrics =
    `push ${p.pushReadiness} · hold ${p.partnerHold} · ` +
    `slack ${slackSign}${p.partnerSlack.toFixed(1)} ` +
    `(budget ${p.partnerBudget.toFixed(0)} vs need ${p.partnerNeed.toFixed(0)}) · ` +
    `A${p.arousal.toFixed(0)}/need${p.pushRequiredArousal.toFixed(0)} · ` +
    `will ${p.pushWillingness.toFixed(2)}`;
  const head = `give · ${p.subjectName} [${p.tone}] ${metrics}`;
  if (p.action && p.motion && p.voice) {
    return (
      `${head}\n` +
      `  action: ${p.action}\n` +
      `  motion: ${p.motion}\n` +
      `  voice: ${p.voice}`
    );
  }
  if (p.tone === 'labOnly') {
    return `${head} · (lab quant only — no in-game flavor)`;
  }
  return head;
}

/**
 * What the player hears when time moves.
 * Amberyl is the perception. Narration is third person.
 */

export type TimeVoice = 'amberyl' | 'narration';

export interface TimeNotice {
  voice: TimeVoice;
  text: string;
}

export function formatNotice(notice: TimeNotice): string {
  if (notice.voice === 'amberyl') return `Amberyl notices: ${notice.text}`;
  return notice.text;
}

/** Whole seconds as a short span. 397 → "6 min 37 s". */
export function formatSpentSpan(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  if (minutes <= 0) return `${seconds} s`;
  if (seconds === 0) return `${minutes} min`;
  return `${minutes} min ${seconds} s`;
}

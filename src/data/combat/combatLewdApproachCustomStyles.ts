/**
 * Lab-owned custom approach styles (develop-a-style).
 * Session-scoped in-memory registry — not saved to profile yet.
 * Always npcUsable: false so NPC weights skip these rows.
 */

import type { CombatApproachStyleStub } from './combatLewdApproaches';

export interface CombatApproachLabCustomStyle extends CombatApproachStyleStub {
  /** Lab customs are never NPC-picked. */
  npcUsable: false;
  labOwned: true;
}

let labCustoms: CombatApproachLabCustomStyle[] = [];

export function listLabCustomApproachStyles(): readonly CombatApproachLabCustomStyle[] {
  return labCustoms;
}

export function labCustomApproachStyle(
  id: string
): CombatApproachLabCustomStyle | undefined {
  return labCustoms.find((s) => s.id === id);
}

/** Insert or replace by id. Returns the stored row. */
export function upsertLabCustomApproachStyle(
  style: Omit<CombatApproachLabCustomStyle, 'npcUsable' | 'labOwned'> & {
    npcUsable?: false;
    labOwned?: true;
  }
): CombatApproachLabCustomStyle {
  const row: CombatApproachLabCustomStyle = {
    ...style,
    npcUsable: false,
    labOwned: true,
  };
  const idx = labCustoms.findIndex((s) => s.id === row.id);
  if (idx >= 0) {
    labCustoms = [
      ...labCustoms.slice(0, idx),
      row,
      ...labCustoms.slice(idx + 1),
    ];
  } else {
    labCustoms = [...labCustoms, row];
  }
  return row;
}

export function removeLabCustomApproachStyle(id: string): boolean {
  const before = labCustoms.length;
  labCustoms = labCustoms.filter((s) => s.id !== id);
  return labCustoms.length < before;
}

export function clearLabCustomApproachStyles(): void {
  labCustoms = [];
}

/** Slug for Lab-authored ids — always prefixed `lab_`. */
export function slugLabApproachStyleId(label: string): string {
  const slug = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40);
  const base = slug || 'custom';
  return base.startsWith('lab_') ? base : `lab_${base}`;
}

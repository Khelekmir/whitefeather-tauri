/**
 * Shared combat-log outcome tags so “no HP change” is easy to attribute.
 * Keep vocabulary short; Battleground may still prefix [rhythm:…] / encounter tags.
 */
export const COMBAT_LOG_TAG = {
  wound: '[wound]',
  glance: '[glance]',
  dodge: '[dodge]',
  parry: '[parry]',
  miss: '[miss]',
  block: '[block]',
  blockFail: '[block-fail]',
} as const;

export type CombatLogTag = (typeof COMBAT_LOG_TAG)[keyof typeof COMBAT_LOG_TAG];

/** Prefix a line if it does not already start with a [tag]. */
export function withCombatLogTag(tag: CombatLogTag, line: string): string {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('[')) return line;
  return `${tag} ${line}`;
}

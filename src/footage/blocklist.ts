// Query terms that must never reach the footage search (spec §6: abstract/establishing shots only).
export const BLOCKED_TERMS: string[] = [
  'military', 'soldier', 'soldiers', 'army', 'troops', 'protest', 'protesters', 'riot',
  'explosion', 'bomb', 'police', 'weapon', 'weapons', 'gun', 'guns', 'missile', 'crash',
  'war', 'blood', 'fire', 'attack', 'combat', 'tank', 'rifle', 'terror', 'terrorist',
];

const PATTERN = new RegExp(`\\b(?:${BLOCKED_TERMS.join('|')})\\b`, 'i');

/** Case-insensitive whole-word match against BLOCKED_TERMS. */
export function isBlocked(text: string): boolean {
  return PATTERN.test(text);
}

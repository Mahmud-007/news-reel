import type { WordTiming } from '../types';

export type Phrase = { words: WordTiming[]; startMs: number; endMs: number };

export type PhraseOptions = { maxWords?: number; maxChars?: number; gapMs?: number };

const PHRASE_END = /[।,?!]$/;

/** Groups timed words into short caption phrases, shown one at a time. */
export function groupPhrases(words: WordTiming[], opts: PhraseOptions = {}): Phrase[] {
  const { maxWords = 4, maxChars = 28, gapMs = 350 } = opts;
  const phrases: Phrase[] = [];
  let current: WordTiming[] = [];

  const close = () => {
    if (current.length === 0) return;
    phrases.push({ words: current, startMs: current[0].startMs, endMs: current[current.length - 1].endMs });
    current = [];
  };

  words.forEach((word, i) => {
    current.push(word);
    const next = words[i + 1];
    if (!next) return;
    const chars = current.map((w) => w.text).join(' ').length;
    const breakHere =
      PHRASE_END.test(word.text) ||
      current.length + 1 > maxWords ||
      chars + 1 + next.text.length > maxChars ||
      next.startMs - word.endMs > gapMs;
    if (breakHere) close();
  });
  close();
  return phrases;
}

/** How long a phrase stays up after its last word when the next one is not yet due. */
export const HOLD_MS = 400;

/**
 * The phrase on screen at `ms`, or null. A phrase shows from its first word until the next
 * phrase starts, at most HOLD_MS after its last word, and never at or after `cutoffMs`.
 */
export function visiblePhrase(phrases: Phrase[], ms: number, cutoffMs = Infinity): Phrase | null {
  const found = phrases.find((p, i) => {
    const next = phrases[i + 1];
    const until = Math.min(next ? next.startMs : Infinity, p.endMs + HOLD_MS, cutoffMs);
    return ms >= p.startMs && ms < until;
  });
  return found ?? null;
}

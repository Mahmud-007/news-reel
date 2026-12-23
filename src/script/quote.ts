import type { Story } from '../types';

/** The exact text from `start` to `end` (both included) in an article of `outlet`. */
export function exactQuote(story: Story, outlet: string, start: string, end: string): string {
  const articles = story.articles.filter((a) => a.domain_name === outlet);
  if (articles.length === 0) {
    throw new Error(`No article from "${outlet}". Outlets: ${[...new Set(story.articles.map((a) => a.domain_name))].join(', ')}`);
  }
  for (const text of articles.flatMap((a) => [a.body, a.page_text ?? ''])) {
    const from = text.indexOf(start);
    const to = from === -1 ? -1 : text.indexOf(end, from);
    if (to !== -1) return text.slice(from, to + end.length);
  }
  throw new Error(`"${start}" … "${end}" is not in any article from ${outlet}`);
}

import type { Story } from '../types';

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…',
};
/** Outlet contact blocks, which are not part of the article. */
const CONTACT = /ই-মেইল|\[email/;

const decode = (text: string) =>
  text
    .replace(/&#(\d{1,6});/g, (_all, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&([a-z]+);/gi, (all, name: string) => ENTITIES[name.toLowerCase()] ?? all);
const MIN_PARAGRAPH = 40;

/** Bangla paragraphs of an article page, without markup, scripts or styles. Null when there are none. */
export function extractText(html: string): string | null {
  const clean = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|noscript|nav|footer|aside)\b[\s\S]*?<\/\1>/gi, '');
  const seen = new Set<string>();
  for (const m of clean.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi)) {
    const text = decode(m[1].replace(/<[^>]+>/g, ' '))
      .replace(/\s+/g, ' ')
      .trim();
    if (text.length >= MIN_PARAGRAPH && !CONTACT.test(text) && /[\u0980-\u09ff]/.test(text)) seen.add(text);
  }
  return seen.size > 0 ? [...seen].join('\n') : null;
}

/** Adds `page_text` to every article. An outlet that refuses the request keeps only its excerpt. */
export async function addPageText(story: Story, fetcher: typeof fetch = fetch): Promise<Story> {
  const articles = await Promise.all(
    story.articles.map(async (a) => {
      try {
        const res = await fetcher(a.article_link, { signal: AbortSignal.timeout(20_000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return { ...a, page_text: extractText(await res.text()) };
      } catch (e) {
        console.warn(`Article page skipped (${a.domain_name}): ${(e as Error).message}`);
        return { ...a, page_text: null };
      }
    }),
  );
  return { ...story, articles };
}

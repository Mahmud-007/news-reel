import type { Story } from '../types';

const HOST = 'domkabangla.onrender.com';
const STORY_PATH = /^\/story\/([0-9a-f]+)\/?$/;
const PAYLOAD = /<script[^>]*id="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/;

/** Story id of a Domka Bangla link, or null when the link is for another site. */
export function domkaId(url: string): string | null {
  if (!URL.canParse(url) || new URL(url).hostname !== HOST) return null;
  const id = STORY_PATH.exec(new URL(url).pathname)?.[1];
  if (!id) throw new Error(`Not a Domka Bangla story link: ${url}`);
  return id;
}

/**
 * Reads the data Nuxt embeds in a page: a flat list in which every object field and array item
 * is the index of its value, and wrappers look like ["ShallowReactive", index].
 */
export function readPayload(html: string): unknown {
  const json = PAYLOAD.exec(html)?.[1];
  if (!json) throw new Error('Domka Bangla page has no story data');
  const list = JSON.parse(json) as unknown[];
  const at = (i: number): unknown => {
    if (i < 0) return null;
    const v = list[i];
    if (Array.isArray(v)) {
      if (typeof v[0] === 'string') return typeof v[1] === 'number' ? at(v[1]) : null;
      return v.map(at);
    }
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, n]) => [k, at(n as number)]));
    return v;
  };
  return at(0);
}

type RawStory = {
  id: string;
  title: string;
  summary?: string;
  category?: { label?: string };
  keywords?: string[];
  articles: {
    title: string; url: string; publishedAt: string; excerpt?: string; imageUrl?: string | null;
    publisher: { domain: string };
  }[];
};

export async function fetchDomkaStory(id: string, fetcher: typeof fetch = fetch): Promise<Story> {
  const url = `https://${HOST}/story/${id}`;
  // The site sleeps when idle and can take about a minute to wake.
  const res = await fetcher(url, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`Domka Bangla story not found (HTTP ${res.status}): ${url}`);
  const { data } = readPayload(await res.text()) as { data?: Record<string, { story?: RawStory } | null> };
  const raw = Object.values(data ?? {}).find((d) => d?.story?.id === id)?.story;
  if (!raw) throw new Error(`Domka Bangla page has no story ${id}`);
  return {
    storyKey: `domka-${raw.id}`,
    story_id: raw.id,
    brand: 'domka',
    label: raw.title,
    category: raw.category?.label ?? '',
    keywords: raw.keywords ?? [],
    summary: raw.summary ?? '',
    articles: raw.articles
      .map((a) => ({
        article_link: a.url,
        title: a.title,
        domain_name: a.publisher.domain,
        published_on: a.publishedAt,
        body: a.excerpt ?? '',
        thumbnail: a.imageUrl || null,
      }))
      .sort((a, b) => Date.parse(a.published_on) - Date.parse(b.published_on)),
    videos: [],
    source: { kind: 'domka', runId: '', page: 0, index: 0, url },
  };
}

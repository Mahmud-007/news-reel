import type { Article, Story, Video } from '../types';
import { parseStoryUrl, slugKey } from './parseUrl';

export type Fetcher = (url: string) => Promise<unknown | null>;

const BASE = 'https://embed.footylight.com/banglapapers';
const tickerPageUrl = (run: string, page: number) =>
  `${BASE}/ticker/bp-story-cluster-runs/${run}/pages/${page}.json`;
const archiveIndexUrl = `${BASE}/archive/bp-story-archive-index.json`;
const archivePageUrl = (run: string, page: number) =>
  `${BASE}/archive/bp-story-archive-runs/${run}/pages/${page}.json`;

const defaultFetcher: Fetcher = async (url) => {
  const res = await fetch(url);
  if (!res.ok) return null;
  return res.json();
};

type RawCluster = {
  story_id?: string | null;
  label: string;
  category?: string;
  keywords?: string[];
  summary?: string;
  articles?: Array<Record<string, string>>;
  videos?: Array<Record<string, string>>;
};
type RawPage = { total_pages?: number; clusters?: RawCluster[] };
type Source = Story['source'];

function toStory(c: RawCluster, source: Source): Story {
  const articles: Article[] = (c.articles ?? []).map((a) => ({
    article_link: a.article_link,
    title: a.title,
    domain_name: a.domain_name,
    published_on: a.published_on,
    body: a.body,
    thumbnail: a.thumbnail || null,
  }));
  articles.sort((a, b) => Date.parse(a.published_on) - Date.parse(b.published_on));
  const videos: Video[] = (c.videos ?? []).map((v) => ({
    title: v.title,
    content_url: v.content_url,
    creator: v.creator,
    published_on: v.published_on,
  }));
  const storyId = c.story_id ?? null;
  return {
    storyKey: storyId ?? `${source.runId}-${source.page}-${source.index}`,
    story_id: storyId,
    label: c.label,
    category: c.category ?? '',
    keywords: c.keywords ?? [],
    summary: c.summary ?? '',
    articles,
    videos,
    source,
  };
}

/** Scan `pageUrl(page)` for pages in `order`; first slug match wins. */
async function scanRun(
  kind: Source['kind'],
  runId: string,
  order: number[],
  pageUrl: (run: string, page: number) => string,
  slug: string,
  load: (url: string) => Promise<RawPage | null>,
  prefIndex?: { page: number; index: number },
): Promise<Story | null> {
  for (const page of order) {
    const url = pageUrl(runId, page);
    const data = await load(url);
    const clusters = data?.clusters;
    if (!clusters) continue;
    const matches = (c: RawCluster | undefined) => !!c && slugKey(c.label) === slugKey(slug);
    let index = -1;
    if (prefIndex && prefIndex.page === page && matches(clusters[prefIndex.index])) index = prefIndex.index;
    else index = clusters.findIndex(matches);
    if (index >= 0) return toStory(clusters[index], { kind, runId, page, index, url });
  }
  return null;
}

function pageOrder(total: number, first: number): number[] {
  const rest = Array.from({ length: Math.max(total, 0) }, (_, i) => i).filter((p) => p !== first);
  return [first, ...rest];
}

export async function fetchStory(url: string, fetcher: Fetcher = defaultFetcher): Promise<Story> {
  const ref = parseStoryUrl(url);
  const cache = new Map<string, RawPage | null>();
  const load = async (u: string): Promise<RawPage | null> => {
    if (!cache.has(u)) cache.set(u, ((await fetcher(u)) as RawPage | null) ?? null);
    return cache.get(u)!;
  };

  // No title in the link: only the exact run, page and index can identify the story.
  if (!ref.slug) {
    const pageUrl = tickerPageUrl(ref.runId, ref.page);
    const cluster = (await load(pageUrl))?.clusters?.[ref.index];
    if (cluster) {
      return toStory(cluster, { kind: 'ticker', runId: ref.runId, page: ref.page, index: ref.index, url: pageUrl });
    }
    throw new Error(
      `Story not found at run ${ref.runId}, page ${ref.page}, index ${ref.index}. ` +
        'The run may have expired; use the full link with the story title so the archive can be searched.',
    );
  }

  // Ticker run: the given page first, then the rest ascending.
  const given = await load(tickerPageUrl(ref.runId, ref.page));
  const first0 = given ?? (ref.page === 0 ? null : await load(tickerPageUrl(ref.runId, 0)));
  const totalPages = (given ?? first0)?.total_pages ?? 0;
  if (given || first0) {
    const found = await scanRun(
      'ticker', ref.runId, pageOrder(Math.max(totalPages, ref.page + 1), ref.page),
      tickerPageUrl, ref.slug, load, { page: ref.page, index: ref.index },
    );
    if (found) return found;
  }

  // Archive: scan its latest run.
  const idx = (await load(archiveIndexUrl)) as { run_id?: string; total_pages?: number } | null;
  if (idx?.run_id) {
    const found = await scanRun(
      'archive', idx.run_id, pageOrder(idx.total_pages ?? 0, 0).filter((p) => p < (idx.total_pages ?? 0)),
      archivePageUrl, ref.slug, load,
    );
    if (found) return found;
  }

  throw new Error(`Story not found for slug "${ref.slug}"`);
}

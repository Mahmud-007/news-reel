import type { StoryRef } from '../types';

export function slugOf(label: string): string {
  return label.trim().replace(/\s+/g, '-').normalize('NFC');
}

/** For comparing a link's title with a story's: the site leaves some punctuation, such as commas, out of links. */
export const slugKey = (s: string): string =>
  slugOf(s).replace(/[^\p{L}\p{M}\p{N}-]/gu, '').replace(/-+/g, '-').replace(/^-|-$/g, '');

const STORY_PATH = /^\/([^/]+)\/(\d+)\/(\d+)(?:\/([^/]+))?\/?$/;

export function parseStoryUrl(url: string): StoryRef {
  const fail = () => new Error(`Not a BanglaPapers story link: ${url}`);
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw fail();
  }
  if (u.hostname !== 'banglapapersbd.com' && u.hostname !== 'www.banglapapersbd.com') throw fail();
  const m = STORY_PATH.exec(u.pathname);
  if (!m) throw fail();
  let slug: string;
  try {
    slug = decodeURIComponent(m[4] ?? '');
  } catch {
    throw fail();
  }
  slug = slug.replace(/\/+$/, '').normalize('NFC');
  return { runId: m[1], page: Number(m[2]), index: Number(m[3]), slug };
}

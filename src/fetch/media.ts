import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { outletLabel } from '../render/outlet';
import type { SourceMedia, Story } from '../types';

const IMAGE_EXT: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const YOUTUBE = /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?|shorts\/)|youtu\.be\/)/;

export type VideoDownloader = (url: string, file: string) => Promise<void>;

/**
 * Picture only (narration replaces the sound), at most 1080p, 15 minutes and 200 MB.
 * Needs yt-dlp: `python -m pip install yt-dlp`.
 */
export const ytDlp: VideoDownloader = async (url, file) => {
  await promisify(execFile)(
    'python',
    [
      '-m', 'yt_dlp', '--ignore-config', '--no-playlist', '--no-progress', '--write-description',
      '--match-filters', 'duration<=900', '--max-filesize', '200M',
      '-f', 'bv[height<=1080][vcodec^=avc1][ext=mp4]/b[height<=1080][ext=mp4]',
      '-o', file.replace(/\.mp4$/, '.%(ext)s'), '--', url,
    ],
    { timeout: 300_000, maxBuffer: 16 * 1024 * 1024 },
  );
};

/** Downloads the story's images and videos to {dir}/media. What cannot be fetched is skipped with a warning. */
export async function fetchMedia(
  dir: string,
  story: Story,
  opts: { fetcher?: typeof fetch; download?: VideoDownloader } = {},
): Promise<SourceMedia[]> {
  const fetcher = opts.fetcher ?? fetch;
  const download = opts.download ?? ytDlp;
  const mediaDir = path.join(dir, 'media');
  fs.rmSync(mediaDir, { recursive: true, force: true });
  fs.mkdirSync(mediaDir, { recursive: true });
  const out: SourceMedia[] = [];
  const skip = (what: string, e: unknown) => console.warn(`Media skipped (${what}): ${(e as Error).message}`);

  // Outlets reuse stock pictures under different names, so images are compared by content too.
  const seen = new Set<string>();
  for (const [i, a] of story.articles.entries()) {
    if (!a.thumbnail || seen.has(a.thumbnail)) continue;
    seen.add(a.thumbnail);
    try {
      // Prothom Alo links ask its image service for AVIF, which the renderer's checks do not accept.
      const res = await fetcher(a.thumbnail.replace(/([?&]fmt=)avif\b/, '$1jpg'), { signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const type = (res.headers.get('content-type') ?? '').split(';')[0].trim();
      const ext = IMAGE_EXT[type];
      if (!ext) throw new Error(`unsupported type "${type}"`);
      const data = Buffer.from(await res.arrayBuffer());
      if (data.length > MAX_IMAGE_BYTES) throw new Error('over 20 MB');
      const hash = createHash('sha1').update(data).digest('hex');
      if (seen.has(hash)) continue;
      seen.add(hash);
      const id = `img-${i + 1}`;
      fs.writeFileSync(path.join(mediaDir, id + ext), data);
      out.push({
        id, kind: 'image', file: `media/${id}${ext}`,
        outlet: outletLabel(a.domain_name), title: a.title, link: a.article_link,
      });
    } catch (e) {
      skip(a.thumbnail, e);
    }
  }

  for (const [i, v] of story.videos.entries()) {
    const id = `vid-${i + 1}`;
    const file = path.join(mediaDir, `${id}.mp4`);
    try {
      if (!YOUTUBE.test(v.content_url)) throw new Error('not a YouTube link');
      await download(v.content_url, file);
      if (!fs.existsSync(file)) throw new Error('no video within the size and length limits');
      const desc = path.join(mediaDir, `${id}.description`);
      out.push({
        id, kind: 'video', file: `media/${id}.mp4`, outlet: v.creator, title: v.title, link: v.content_url,
        ...(fs.existsSync(desc) ? { description: fs.readFileSync(desc, 'utf8') } : {}),
      });
    } catch (e) {
      skip(v.content_url, e);
    }
  }
  return out;
}

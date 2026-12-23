import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { FILES } from '../paths';
import type { ClipChoice, Scene, Script, SourceMedia } from '../types';
import { isBlocked } from './blocklist';
import { pickClip, searchPexels } from './pexels';

type CacheMeta = { pexelsUrl: string; width: number; height: number };

export async function defaultDownload(url: string, file: string): Promise<void> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Download failed: HTTP ${res.status} for ${url}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await pipeline(Readable.fromWeb(res.body as never), fs.createWriteStream(file));
}

/** Finds a scene's own media on disk; a scene without any needs stock footage. */
function ownMedia(dir: string) {
  const file = path.join(dir, FILES.media);
  const media: SourceMedia[] = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  return (scene: Scene) =>
    media.find((m) => m.id === scene.source_media?.id && fs.existsSync(path.join(dir, m.file)));
}

export function needsStock(dir: string, script: Script): boolean {
  const sourceOf = ownMedia(dir);
  return script.scenes.some((s) => s.broll_query && !sourceOf(s));
}

export async function runFootage(
  dir: string,
  opts: {
    key: string;
    search?: typeof searchPexels;
    download?: (url: string, file: string) => Promise<void>;
    cacheDir?: string;
  },
): Promise<ClipChoice[]> {
  const search = opts.search ?? searchPexels;
  const download = opts.download ?? defaultDownload;
  const cacheDir = path.resolve(opts.cacheDir ?? path.join('out', '.cache', 'pexels'));
  fs.mkdirSync(cacheDir, { recursive: true });

  const script = JSON.parse(fs.readFileSync(path.join(dir, FILES.script), 'utf8')) as Script;
  const sourceOf = ownMedia(dir);
  if (needsStock(dir, script) && !opts.search && !opts.key) throw new Error('PEXELS_API_KEY not set');
  const clips: ClipChoice[] = [];

  for (const scene of script.scenes) {
    const own = sourceOf(scene);
    if (own) {
      const rel = `clips/${scene.id}${path.extname(own.file)}`;
      fs.mkdirSync(path.join(dir, 'clips'), { recursive: true });
      fs.copyFileSync(path.join(dir, own.file), path.join(dir, rel));
      const startMs = Math.round((scene.source_media?.start_s ?? 0) * 1000);
      const end = scene.source_media?.end_s;
      clips.push({
        sceneId: scene.id, query: scene.broll_query ?? '', file: rel, pexelsUrl: null, width: 0, height: 0,
        source: { kind: own.kind, outlet: own.outlet, link: own.link, startMs, ...(end !== undefined && { endMs: Math.round(end * 1000) }) },
      });
      continue;
    }
    const query = scene.broll_query;
    if (!query) continue;
    const none: ClipChoice = { sceneId: scene.id, query, file: null, pexelsUrl: null, width: 0, height: 0 };
    if (isBlocked(query)) {
      clips.push(none);
      continue;
    }

    try {
      const sha = crypto.createHash('sha1').update(query).digest('hex');
      const cachedMp4 = path.join(cacheDir, `${sha}.mp4`);
      const cachedJson = path.join(cacheDir, `${sha}.json`);
      let meta: CacheMeta | null = null;

      if (fs.existsSync(cachedMp4) && fs.existsSync(cachedJson)) {
        meta = JSON.parse(fs.readFileSync(cachedJson, 'utf8')) as CacheMeta;
      } else {
        const picked = pickClip(await search(query, opts.key));
        if (picked) {
          await download(picked.file.link, cachedMp4);
          meta = { pexelsUrl: picked.video.url, width: picked.file.width, height: picked.file.height };
          fs.writeFileSync(cachedJson, JSON.stringify(meta));
        }
      }

      if (!meta) {
        clips.push(none);
        continue;
      }
      const rel = `clips/${scene.id}.mp4`;
      fs.mkdirSync(path.join(dir, 'clips'), { recursive: true });
      fs.copyFileSync(cachedMp4, path.join(dir, rel));
      clips.push({ sceneId: scene.id, query, file: rel, ...meta });
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 401 || status === 403) throw err;
      console.warn(`Footage for scene "${scene.id}" failed: ${err instanceof Error ? err.message : err}`);
      clips.push(none);
    }
  }

  fs.writeFileSync(path.join(dir, FILES.clips), JSON.stringify(clips, null, 2));
  return clips;
}

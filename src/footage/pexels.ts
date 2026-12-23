import { isBlocked } from './blocklist';

export type PexelsFile = { link: string; width: number; height: number; file_type: string };
export type PexelsVideo = { url: string; duration: number; video_files: PexelsFile[] };

const MIN_DURATION_S = 5;

function slugText(url: string): string {
  const parts = url.split('/').filter(Boolean);
  const slug = parts[parts.length - 1] ?? '';
  return slug.replace(/-/g, ' ');
}

// 0 = portrait >=1920, 1 = portrait >=1280, 2 = landscape >=1080, null = unusable.
function tier(f: PexelsFile): number | null {
  if (f.height > f.width) {
    if (f.height >= 1920) return 0;
    if (f.height >= 1280) return 1;
    return null;
  }
  return f.height >= 1080 ? 2 : null;
}

function distance(f: PexelsFile): number {
  return Math.abs(f.width - 1080) + Math.abs(f.height - 1920);
}

export function pickClip(videos: PexelsVideo[]): { video: PexelsVideo; file: PexelsFile } | null {
  let best: { video: PexelsVideo; file: PexelsFile; t: number; d: number } | null = null;
  for (const video of videos) {
    if (video.duration < MIN_DURATION_S || isBlocked(slugText(video.url))) continue;
    for (const file of video.video_files) {
      if (file.file_type !== 'video/mp4') continue;
      const t = tier(file);
      if (t === null) continue;
      const d = distance(file);
      if (!best || t < best.t || (t === best.t && d < best.d)) best = { video, file, t, d };
    }
  }
  return best ? { video: best.video, file: best.file } : null;
}

export async function searchPexels(
  query: string,
  key: string,
  fetcher: typeof fetch = fetch,
): Promise<PexelsVideo[]> {
  const q = encodeURIComponent(query);
  const base = `https://api.pexels.com/videos/search?query=${q}`;
  const get = async (url: string): Promise<PexelsVideo[]> => {
    const res = await fetcher(url, { headers: { Authorization: key } });
    if (!res.ok) {
      throw Object.assign(new Error(`Pexels search failed: HTTP ${res.status}`), { status: res.status });
    }
    const body = (await res.json()) as { videos?: PexelsVideo[] };
    return body.videos ?? [];
  };
  const portrait = await get(`${base}&orientation=portrait&per_page=15`);
  if (portrait.length > 0) return portrait;
  return get(`${base}&per_page=15`);
}

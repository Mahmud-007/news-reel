import type { SceneTiming } from '../types';

export function sceneTimings(
  bookmarks: { mark: string; ms: number }[],
  durationMs: number,
): SceneTiming[] {
  return bookmarks.map((b, i) => ({
    id: b.mark.replace(/^scene:/, ''),
    startMs: b.ms,
    endMs: i + 1 < bookmarks.length ? bookmarks[i + 1].ms : durationMs,
  }));
}

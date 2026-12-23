import path from 'node:path';
import { getVideoMetadata } from '@remotion/renderer';
import type { ClipChoice } from '../types';

/**
 * getVideoMetadata is deprecated in Remotion 4.0.549 (Mediabunny is the replacement). It is kept
 * because it is the renderer's own Node-side probe and avoids adding a dependency for one number.
 */
export async function readDurationSeconds(file: string): Promise<number | null> {
  return (await getVideoMetadata(file)).durationInSeconds;
}

/**
 * Clip length in ms by sceneId. A clip that cannot be read is left out (with a warning), so it
 * plays without looping instead of aborting the render.
 */
export async function clipDurations(
  publicDir: string,
  clips: ClipChoice[],
  read: (file: string) => Promise<number | null> = readDurationSeconds,
): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const c of clips) {
    if (!c.file || c.source?.kind === 'image') continue;
    try {
      const seconds = await read(path.join(publicDir, c.file));
      if (seconds) out[c.sceneId] = Math.round(seconds * 1000);
    } catch (e) {
      console.warn(`Warning: cannot read duration of ${c.file} (scene ${c.sceneId}), it will not loop: ${(e as Error).message}`);
    }
  }
  return out;
}

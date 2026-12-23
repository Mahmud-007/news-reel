/** Length in frames of one pass of a clip, or null when its duration is unknown. */
export function loopFrames(clipMs: number | undefined, fps: number): number | null {
  if (clipMs === undefined) return null;
  return Math.max(1, Math.floor((clipMs * fps) / 1000));
}

/**
 * The part of a source video to play. The end is limited to the clip's length, and a start at or
 * past that end falls back to the beginning. `lengthMs` is undefined when no end is known.
 */
export function clipWindow(
  source: { startMs: number; endMs?: number },
  clipMs: number | undefined,
): { startMs: number; lengthMs: number | undefined } {
  const ends = [source.endMs, clipMs].filter((n): n is number => n !== undefined);
  if (ends.length === 0) return { startMs: source.startMs, lengthMs: undefined };
  const endMs = Math.min(...ends);
  const startMs = source.startMs < endMs ? source.startMs : 0;
  return { startMs, lengthMs: endMs - startMs };
}

/** Music level at a frame: fades in over the first second and out over the last 1.5. */
export function musicVolume(frame: number, total: number, fps: number, level: number): number {
  const fade = Math.min(frame / fps, (total - 1 - frame) / (1.5 * fps), 1);
  return level * Math.max(0, fade);
}

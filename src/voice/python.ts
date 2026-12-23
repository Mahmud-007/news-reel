import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { WordTiming } from '../types';
import type { Synth } from './azure';

export type Part = { mark: string } | { text: string } | { pause: number };

export const REMOTION_CLI = path.join('node_modules', '@remotion', 'cli', 'remotion-cli.js');
const run = promisify(execFile);

const unescapeXml = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/** Reads the SSML made by buildSsml back into scene marks, sentences and pauses. */
export function ssmlParts(ssml: string): Part[] {
  const parts: Part[] = [];
  for (const [, tag, text] of ssml.matchAll(/(<[^>]+>)|([^<]+)/g)) {
    if (text?.trim()) parts.push({ text: unescapeXml(text.trim()) });
    const mark = /^<bookmark mark="([^"]*)"/.exec(tag ?? '');
    if (mark) parts.push({ mark: unescapeXml(mark[1]) });
    const pause = /^<break time="(\d+)ms"/.exec(tag ?? '');
    if (pause) parts.push({ pause: Number(pause[1]) });
  }
  return parts;
}

type Timing = { words: WordTiming[]; bookmarks: { mark: string; ms: number }[]; durationMs: number };

/** Speed needed to bring a narration down to `fitMs`: 1 when it fits, or when it would exceed `maxSpeed`. */
export function fitSpeed(durationMs: number, fitMs: number, maxSpeed: number): number {
  const speed = durationMs / fitMs;
  return speed > 1 && speed <= maxSpeed ? speed : 1;
}

export function scaleTiming(t: Timing, speed: number): Timing {
  const at = (ms: number) => Math.round(ms / speed);
  return {
    words: t.words.map((w) => ({ ...w, startMs: at(w.startMs), endMs: at(w.endMs) })),
    bookmarks: t.bookmarks.map((b) => ({ ...b, ms: at(b.ms) })),
    durationMs: at(t.durationMs),
  };
}

/**
 * Runs a voice script from this folder on the WAV in `source`.
 * The script writes a WAV, which is returned as MP3 with its timings,
 * sped up without a change of pitch when it is longer than `fit.fitMs`.
 */
export async function runVoiceScript(
  script: string,
  job: Record<string, unknown> & { parts: Part[] },
  source: Buffer,
  fit: { fitMs: number; maxSpeed: number },
): ReturnType<Synth> {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'voice-'));
  try {
    const wav = path.join(tmp, 'voice.wav');
    const mp3 = path.join(tmp, 'voice.mp3');
    const sourceFile = path.join(tmp, 'source.wav');
    fs.writeFileSync(sourceFile, source);
    const proc = run('python', [path.join('src', 'voice', script)], { maxBuffer: 16 * 1024 * 1024 });
    proc.child.stdin!.on('error', () => {}); // An early exit is reported by the process itself.
    proc.child.stdin!.end(JSON.stringify({ ...job, wav, source: sourceFile }));
    const timing = JSON.parse((await proc).stdout) as Timing;
    const speed = fitSpeed(timing.durationMs, fit.fitMs, fit.maxSpeed);
    await run(process.execPath, [REMOTION_CLI, 'ffmpeg', '-v', 'error', '-y', '-i', wav, '-af', `atempo=${speed.toFixed(4)}`, '-ar', '48000', '-b:a', '192k', mp3]);
    return { ...scaleTiming(timing, speed), audio: fs.readFileSync(mp3) };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

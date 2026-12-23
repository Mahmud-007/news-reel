import fs from 'node:fs';
import path from 'node:path';
import { FILES } from '../paths';
import type { Script, VoiceOutput } from '../types';
import type { Synth } from './azure';
import { buildSsml } from './ssml';
import { sceneTimings } from './timings';

const MIN_MS = 45_000;

export async function runVoice(
  dir: string,
  opts: { voice: string; synth: Synth; maxMs?: number },
): Promise<VoiceOutput> {
  const maxMs = opts.maxMs ?? 59_500;
  const script = JSON.parse(fs.readFileSync(path.join(dir, FILES.script), 'utf8')) as Script;
  const res = await opts.synth(buildSsml(script, opts.voice));
  if (res.durationMs > maxMs) {
    throw new Error(
      `Narration is ${(res.durationMs / 1000).toFixed(1)}s; must be ≤ 60s — shorten the script`,
    );
  }
  if (res.durationMs < MIN_MS) {
    console.warn(
      `Warning: narration is ${(res.durationMs / 1000).toFixed(1)}s, under the 45s target`,
    );
  }
  const scenes = sceneTimings(res.bookmarks, res.durationMs);
  const expected = script.scenes.map((s) => s.id);
  const got = scenes.map((s) => s.id);
  if (expected.length !== got.length || expected.some((id, i) => id !== got[i])) {
    throw new Error(
      `Voice timing mismatch: expected [${expected.join(', ')}] got [${got.join(', ')}] — re-run voice`,
    );
  }
  const out: VoiceOutput = {
    durationMs: res.durationMs,
    words: res.words,
    scenes,
    voice: opts.voice,
  };
  fs.writeFileSync(path.join(dir, FILES.voice), res.audio);
  fs.writeFileSync(path.join(dir, FILES.voiceJson), JSON.stringify(out, null, 2));
  return out;
}

export async function voiceSample(voice: string, synth: Synth, outFile: string): Promise<void> {
  const fixture = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'examples', 'drone-script.json'), 'utf8'),
  ) as Script;
  const sample: Script = { ...fixture, scenes: fixture.scenes.slice(0, 2) };
  const res = await synth(buildSsml(sample, voice));
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, res.audio);
}

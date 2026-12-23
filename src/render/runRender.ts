import fs from 'node:fs';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { FILES } from '../paths';
import type { ClipChoice, Script, VoiceOutput } from '../types';
import { clipDurations } from './clipDurations';
import type { ReelProps } from './Reel';

const MUSIC_FILE = 'music/bed.mp3';

function readJson<T>(dir: string, name: string): T {
  const file = path.join(dir, name);
  if (!fs.existsSync(file)) throw new Error(`Missing ${name} in ${dir} — run the earlier steps first`);
  return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
}

/** Rebuilds {dir}/public from scratch; returns the music file it contains, if any. */
export function buildPublicDir(
  dir: string,
  music = path.resolve('assets', MUSIC_FILE),
): { publicDir: string; musicFile: string | null } {
  const publicDir = path.join(dir, 'public');
  fs.rmSync(publicDir, { recursive: true, force: true });
  fs.mkdirSync(publicDir, { recursive: true });
  fs.cpSync(path.resolve('assets', 'fonts'), path.join(publicDir, 'fonts'), { recursive: true });
  fs.copyFileSync(path.join(dir, FILES.voice), path.join(publicDir, FILES.voice));
  const clipsDir = path.join(dir, 'clips');
  if (fs.existsSync(clipsDir)) fs.cpSync(clipsDir, path.join(publicDir, 'clips'), { recursive: true });
  let musicFile: string | null = null;
  if (fs.existsSync(music)) {
    fs.mkdirSync(path.join(publicDir, 'music'), { recursive: true });
    fs.copyFileSync(music, path.join(publicDir, MUSIC_FILE));
    musicFile = MUSIC_FILE;
  } else {
    console.warn('No music bed (assets/music/bed.mp3) — rendering voice only');
  }
  return { publicDir, musicFile };
}

/** Renders {dir}/reel.mp4 from script.json, voice.mp3/voice.json and clips.json; returns its path. */
export async function runRender(dir: string): Promise<string> {
  const script = readJson<Script>(dir, FILES.script);
  const voice = readJson<VoiceOutput>(dir, FILES.voiceJson);
  const clips = readJson<ClipChoice[]>(dir, FILES.clips);
  if (!fs.existsSync(path.join(dir, FILES.voice))) {
    throw new Error(`Missing ${FILES.voice} in ${dir} — run the earlier steps first`);
  }
  const want = script.scenes.map((s) => s.id);
  const have = voice.scenes.map((s) => s.id);
  if (want.length !== have.length || want.some((id, i) => id !== have[i])) {
    throw new Error('voice.json is stale for script.json — re-run voice');
  }

  const { publicDir, musicFile } = buildPublicDir(dir);
  const inputProps: ReelProps = {
    script,
    voice,
    clips,
    audioFile: FILES.voice,
    musicFile,
    clipDurationsMs: await clipDurations(publicDir, clips),
  };

  const serveUrl = await bundle({ entryPoint: path.resolve('src/render/index.ts'), publicDir });
  const composition = await selectComposition({ serveUrl, id: 'Reel', inputProps });
  const outputLocation = path.join(dir, FILES.reel);
  let lastDecile = -1;
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    audioCodec: 'aac',
    outputLocation,
    inputProps,
    onProgress: ({ progress }) => {
      const decile = Math.floor(progress * 10);
      if (decile > lastDecile) {
        lastDecile = decile;
        console.log(`Rendering ${decile * 10}%`);
      }
    },
  });
  return outputLocation;
}

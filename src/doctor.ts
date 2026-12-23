import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ensureBrowser } from '@remotion/renderer';
import { AZURE_KEYS, missingKeys } from './cliArgs';
import { REMOTION_CLI } from './voice/python';

const runs = (file: string, args: string[]) => {
  const res = spawnSync(file, args, { encoding: 'utf8' });
  if (res.status !== 0) throw new Error((res.error?.message ?? res.stderr).trim().split('\n').at(-1) || `exit ${res.status}`);
};

const CHECKS: [string, () => unknown][] = [
  ['Python with numpy', () => runs('python', ['-c', 'import numpy'])],
  ['yt-dlp', () => runs('python', ['-m', 'yt_dlp', '--version'])],
  ['ffmpeg', () => runs(process.execPath, [REMOTION_CLI, 'ffmpeg', '-version'])],
  ['Browser for rendering', () => ensureBrowser()],
  ['Fonts', () => fs.accessSync(path.resolve('assets', 'fonts', 'NotoSerifBengali.ttf'))],
];

/** Prints one line per tool; returns whether all of them work. Missing API keys are only pointed out. */
export async function doctor(): Promise<boolean> {
  let ok = true;
  for (const [name, check] of CHECKS) {
    try {
      await check();
      console.log(`ok       ${name}`);
    } catch (e) {
      ok = false;
      console.log(`FAILED   ${name}: ${(e as Error).message}`);
    }
  }
  const noVoice = missingKeys(process.env, ['GEMINI_API_KEY']).length > 0 && missingKeys(process.env, AZURE_KEYS).length > 0;
  console.log(noVoice ? 'missing  GEMINI_API_KEY (needed for the voice)' : 'ok       Voice key');
  if (missingKeys(process.env, ['PEXELS_API_KEY']).length > 0) console.log('missing  PEXELS_API_KEY (only for stock footage)');
  return ok;
}

import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { AZURE_KEYS, missingKeys, parseArgs, resolveVoice, USAGE, VOICE_ALIASES } from './cliArgs';
import { domkaId, fetchDomkaStory } from './fetch/domka';
import { fetchStory } from './fetch/fetchStory';
import { addPageText } from './fetch/pageText';
import { fetchMedia } from './fetch/media';
import { needsStock, runFootage } from './footage/runFootage';
import { runPackage } from './package/caption';
import { runRender } from './render/runRender';
import { validateScript } from './script/validate';
import { doctor } from './doctor';
import { FILES, outRoot, storyDir } from './paths';
import { exactQuote } from './script/quote';
import { REMOTION_CLI } from './voice/python';
import type { Script, SourceMedia, Story } from './types';
import { azureSynth } from './voice/azure';
import { geminiSynth, isGemini } from './voice/gemini';
import { runVoice, voiceSample } from './voice/runVoice';

const env = (name: string) => process.env[name] ?? '';
const synth = () => azureSynth(env('AZURE_SPEECH_KEY'), env('AZURE_SPEECH_REGION'));
const readJson = <T>(dir: string, name: string): T =>
  JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')) as T;

/** Prints OK or one error per line; returns whether the script is valid. */
function validate(dir: string): boolean {
  const media = fs.existsSync(path.join(dir, FILES.media)) ? readJson<SourceMedia[]>(dir, FILES.media) : [];
  const res = validateScript(readJson<Script>(dir, FILES.script), readJson<Story>(dir, FILES.story), media);
  if (res.ok) console.log('OK');
  else for (const e of res.errors) console.log(e);
  return res.ok;
}

/** Without a chosen voice: Azure if its keys are set, else Gemini. */
const voiceName = (flag: string | undefined) => {
  const has = (keys: string[]) => missingKeys(process.env, keys).length === 0;
  const fallback = has(AZURE_KEYS) ? undefined : 'gemini';
  return resolveVoice(flag, env('REEL_VOICE'), fallback);
};

const voiceKeys = (name: string) => (isGemini(name) ? ['GEMINI_API_KEY'] : AZURE_KEYS);

const synthFor = (name: string) =>
  isGemini(name) ? geminiSynth(name, env('GEMINI_API_KEY')) : synth();

const voice = (dir: string, flag: string | undefined) => {
  const name = voiceName(flag);
  console.log(`Voice: ${name}`);
  return runVoice(dir, { voice: name, synth: synthFor(name) });
};

async function main(): Promise<number> {
  const args = parseArgs(process.argv.slice(2));
  switch (args.cmd) {
    case 'usage':
      console.error(`${args.message}\n${USAGE}`);
      return 1;
    case 'fetch': {
      const domka = domkaId(args.url);
      const story = await addPageText(domka ? await fetchDomkaStory(domka) : await fetchStory(args.url));
      const dir = storyDir(story.storyKey);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, FILES.story), JSON.stringify(story, null, 2), 'utf8');
      const media = await fetchMedia(dir, story);
      fs.writeFileSync(path.join(dir, FILES.media), JSON.stringify(media, null, 2), 'utf8');
      console.log(dir);
      return 0;
    }
    case 'validate':
      return validate(args.dir) ? 0 : 1;
    case 'voice':
      await voice(args.dir, args.voice);
      return 0;
    case 'footage':
      await runFootage(args.dir, { key: env('PEXELS_API_KEY') });
      return 0;
    case 'render':
      console.log(await runRender(args.dir));
      return 0;
    case 'package':
      await runPackage(args.dir);
      return 0;
    case 'finish':
      if (!validate(args.dir)) return 1;
      {
        const missing = missingKeys(process.env, [
          ...voiceKeys(voiceName(args.voice)),
          ...(needsStock(args.dir, readJson<Script>(args.dir, FILES.script)) ? ['PEXELS_API_KEY'] : []),
        ]);
        if (missing.length > 0) {
          console.error(`Missing in .env: ${missing.join(', ')}`);
          return 1;
        }
      }
      await voice(args.dir, args.voice);
      await runFootage(args.dir, { key: env('PEXELS_API_KEY') });
      await runRender(args.dir);
      await runPackage(args.dir);
      for (const f of [FILES.reel, FILES.caption, FILES.sources]) console.log(path.resolve(args.dir, f));
      return 0;
    case 'quote': {
      const text = exactQuote(readJson<Story>(args.dir, FILES.story), args.outlet, args.start, args.end);
      // Some Windows shells garble Bangla output, so the file is the copy to trust.
      fs.writeFileSync(path.join(args.dir, 'quote.txt'), text, 'utf8');
      console.log(text);
      return 0;
    }
    case 'ffmpeg':
      return spawnSync(process.execPath, [REMOTION_CLI, 'ffmpeg', ...args.args], { stdio: 'inherit' }).status ?? 1;
    case 'doctor':
      return (await doctor()) ? 0 : 1;
    case 'voice:sample':
      for (const [alias, full] of Object.entries(VOICE_ALIASES)) {
        const file = path.join(outRoot(), 'voice-samples', `${alias}.mp3`);
        await voiceSample(full, synth(), file);
        console.log(file);
      }
      return 0;
  }
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  },
);

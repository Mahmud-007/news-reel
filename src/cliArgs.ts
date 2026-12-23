export const VOICE_ALIASES: Record<string, string> = {
  nabanita: 'bn-BD-NabanitaNeural',
  pradeep: 'bn-BD-PradeepNeural',
};
export const DEFAULT_VOICE = VOICE_ALIASES.nabanita;

export const USAGE = `Usage: npx tsx src/cli.ts <command>
  fetch <url>                          write story.json, media.json and media/, print the story dir
  validate <dir>                       print OK or one error per line
  voice <dir> [--voice pradeep|nabanita|gemini|gemini-male]
  footage <dir>
  render <dir>
  package <dir>
  finish <dir> [--voice pradeep|nabanita|gemini|gemini-male]  validate, voice, footage, render, package
  quote <dir> <outlet> <start> <end>   print the exact text from <start> to <end> in that outlet's article,
                                       and save it to <dir>/quote.txt
  ffmpeg <args>                        run the bundled ffmpeg
  doctor                               check that everything a reel needs is installed
  voice:sample                         write voice-samples/{nabanita,pradeep}.mp3`;

export type Command =
  | { cmd: 'fetch'; url: string }
  | { cmd: 'validate' | 'footage' | 'render' | 'package'; dir: string }
  | { cmd: 'voice' | 'finish'; dir: string; voice: string | undefined }
  | { cmd: 'quote'; dir: string; outlet: string; start: string; end: string }
  | { cmd: 'ffmpeg'; args: string[] }
  | { cmd: 'voice:sample' | 'doctor' }
  | { cmd: 'usage'; message: string };

const usage = (message: string): Command => ({ cmd: 'usage', message });
const DIR_COMMANDS = ['validate', 'footage', 'render', 'package'] as const;

export function parseArgs(argv: string[]): Command {
  const [cmd, arg, ...rest] = argv;
  if (!cmd) return usage('No command given');
  if (cmd === 'voice:sample' || cmd === 'doctor') return { cmd };
  if (cmd === 'ffmpeg') return { cmd, args: argv.slice(1) };
  if (cmd === 'quote') {
    const [outlet, start, end] = rest;
    return arg && outlet && start && end ? { cmd, dir: arg, outlet, start, end } : usage('quote needs <dir> <outlet> <start> <end>');
  }
  if (cmd === 'fetch') return arg ? { cmd, url: arg } : usage('fetch needs a <url>');
  if ((DIR_COMMANDS as readonly string[]).includes(cmd)) {
    return arg ? { cmd: cmd as (typeof DIR_COMMANDS)[number], dir: arg } : usage(`${cmd} needs a <dir>`);
  }
  if (cmd === 'voice' || cmd === 'finish') {
    if (!arg) return usage(`${cmd} needs a <dir>`);
    const i = rest.indexOf('--voice');
    if (i === -1) return { cmd, dir: arg, voice: undefined };
    const name = rest[i + 1];
    if (!name) return usage('--voice needs a value');
    return { cmd, dir: arg, voice: VOICE_ALIASES[name] ?? name };
  }
  return usage(`Unknown command: ${cmd}`);
}

/** Flag value wins, then REEL_VOICE (alias or full name), then `fallback`. */
export function resolveVoice(flag: string | undefined, envVoice: string | undefined, fallback = DEFAULT_VOICE): string {
  if (flag) return flag;
  if (envVoice) return VOICE_ALIASES[envVoice] ?? envVoice;
  return fallback;
}

export const AZURE_KEYS = ['AZURE_SPEECH_KEY', 'AZURE_SPEECH_REGION'];
export const REQUIRED_KEYS = [...AZURE_KEYS, 'PEXELS_API_KEY'];

/** Names of the `required` API keys that are unset or blank in `env`. */
export function missingKeys(env: Record<string, string | undefined>, required = REQUIRED_KEYS): string[] {
  return required.filter((k) => !env[k]?.trim());
}

import type { Synth } from './azure';
import { runVoiceScript, ssmlParts } from './python';

/** Best first. Each has its own daily free quota, so the next one is used when a quota has run out. */
const MODELS = ['gemini-3.8-flash-tts', 'gemini-3.1-flash-tts-preview', 'gemini-3.8-flash-lite-tts'];
const url = (model: string) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

/**
 * Gemini's pace differs from one take to the next. A long take is sped up locally; one that would need
 * more than MAX_SPEED is asked for again, once, because the free quota is small.
 */
const FIT_MS = 58_500;
const MAX_SPEED = 1.2;
const TAKES = 2;
/**
 * Transcribes a take, to catch speech that is not in the script. The request itself holds only the
 * script: style notes in it were sometimes read aloud, in English, at the start of the reel.
 */
const CHECK_MODELS = ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite'];
const CHECK_PROMPT =
  'Transcribe every spoken word of this audio verbatim, in order, including anything spoken in English. ' +
  'Write Bangla speech in Bangla script and English speech in Latin script. Output only the transcript.';

/** Three Latin-script words in a row are English speech; one or two can be a name or "ATM". */
export const hasEnglishSpeech = (transcript: string) => /[A-Za-z][A-Za-z'-]*(?:[\s,.;:]+[A-Za-z][A-Za-z'-]*){2}/.test(transcript);

const BAD_TAKE = 'Gemini take contains extra speech, or is too long for its script; run the voice step again';

/** Slowest believable news reading. A take below it has extra speech. */
const MIN_WORDS_PER_SECOND = 2.05;

export function soundsComplete(words: number, wav: Buffer): boolean {
  const seconds = (wav.length - 44) / wav.readUInt32LE(28);
  return words / seconds >= MIN_WORDS_PER_SECOND;
}

/** Voice names this file handles: 'gemini' (female), 'gemini-male', or 'gemini:<Google voice name>'. */
const PRESETS: Record<string, string> = { gemini: 'Kore', 'gemini-male': 'Charon' };

export const isGemini = (voice: string) => voice in PRESETS || /^gemini:[A-Za-z]+$/.test(voice);
export const geminiVoice = (voice: string) => PRESETS[voice] ?? voice.slice('gemini:'.length);

type Reply = {
  error?: { message: string };
  candidates?: { content?: { parts?: { text?: string; inlineData?: { mimeType: string; data: string } }[] } }[];
};

/** Some models return raw 16-bit mono samples (audio/L16) instead of a WAV file. */
export function toWav(mimeType: string, data: Buffer): Buffer | null {
  if (mimeType === 'audio/wav') return data;
  const rate = /^audio\/l16\b.*rate=(\d+)/i.exec(mimeType)?.[1];
  if (!rate) return null;
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(Number(rate), 24);
  head.writeUInt32LE(Number(rate) * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

/** The words heard in a take, or null when no model could transcribe it. */
async function transcribe(wav: Buffer, key: string, fetcher: typeof fetch): Promise<string | null> {
  for (const model of CHECK_MODELS) {
    try {
      const res = await fetcher(url(model), {
        method: 'POST',
        headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'audio/wav', data: wav.toString('base64') } }, { text: CHECK_PROMPT }] }],
          generationConfig: { temperature: 0 },
        }),
        signal: AbortSignal.timeout(90_000),
      });
      if (!res.ok) continue;
      const reply = (await res.json()) as Reply;
      const text = reply.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('').trim();
      if (text) return text;
    } catch {
      // Try the next model.
    }
  }
  return null;
}

/** One narration request per reel, then one to check it. Gemini gives no timings, so sentences are found by their pauses afterwards. */
export function geminiSynth(voice: string, key: string, fetcher: typeof fetch = fetch): Synth {
  return async (ssml) => {
    if (!key) throw new Error('GEMINI_API_KEY not set');
    const parts = ssmlParts(ssml);
    const text = parts.flatMap((p) => ('text' in p ? [p.text] : 'mark' in p ? ['\n'] : [])).join(' ').trim();
    const words = text.split(/\s+/).length;
    let model = 0;
    const take = async (): ReturnType<Synth> => {
      const res = await fetcher(url(MODELS[model]), {
        method: 'POST',
        headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: text }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: geminiVoice(voice) } } },
          },
        }),
        signal: AbortSignal.timeout(180_000),
      });
      const reply = (await res.json()) as Reply;
      if (res.status === 429 && model < MODELS.length - 1) {
        console.warn(`${MODELS[model]} quota is used up; trying ${MODELS[model + 1]}`);
        model += 1;
        return take();
      }
      if (!res.ok) throw new Error(`Gemini voice failed: HTTP ${res.status} ${reply.error?.message ?? ''}`.trim());
      const audio = reply.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
      const wav = audio && toWav(audio.mimeType, Buffer.from(audio.data, 'base64'));
      if (!wav) throw new Error(`Gemini returned no WAV audio (${audio?.mimeType ?? 'none'}); try again`);
      if (!soundsComplete(words, wav)) throw new Error(BAD_TAKE);
      const heard = await transcribe(wav, key, fetcher);
      if (heard === null) console.warn('Could not check the narration for extra speech; listen to it before posting');
      else if (hasEnglishSpeech(heard)) throw new Error(BAD_TAKE);
      return runVoiceScript('split_speech.py', { parts }, wav, {
        fitMs: FIT_MS,
        maxSpeed: MAX_SPEED,
      });
    };
    for (let n = 1; ; n++) {
      let result: Awaited<ReturnType<Synth>>;
      try {
        result = await take();
      } catch (e) {
        // Extra speech, or sentences that run together and cannot be timed: another take usually works.
        const { message } = e as Error;
        if (n === TAKES || !(message === BAD_TAKE || /pauses for \d+ sentences/.test(message))) throw e;
        console.warn(`Gemini take ${n} rejected (${message === BAD_TAKE ? 'extra speech' : 'too few pauses'}); trying again`);
        continue;
      }
      if (result.durationMs <= FIT_MS || n === TAKES) return result;
      console.warn(`Gemini take ${n} is ${(result.durationMs / 1000).toFixed(1)}s, too long; trying again`);
    }
  };
}

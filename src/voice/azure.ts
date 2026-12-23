import * as sdk from 'microsoft-cognitiveservices-speech-sdk';
import type { WordTiming } from '../types';

export type Synth = (ssml: string) => Promise<{
  audio: Buffer;
  words: WordTiming[];
  bookmarks: { mark: string; ms: number }[];
  durationMs: number;
}>;

const TICKS_PER_MS = 10_000;

export type Boundary = { kind: string; text: string; startMs: number; endMs: number };

/** Collects a Word boundary as a word; a Punctuation boundary is appended to the previous word. */
export function collectBoundary(words: WordTiming[], b: Boundary): void {
  if (b.kind === 'Word') words.push({ text: b.text, startMs: b.startMs, endMs: b.endMs });
  else if (b.kind === 'Punctuation' && words.length > 0) words[words.length - 1].text += b.text;
}

export function azureSynth(key: string, region: string): Synth {
  return (ssml) =>
    new Promise((resolve, reject) => {
      if (!key || !region) {
        reject(new Error('AZURE_SPEECH_KEY / AZURE_SPEECH_REGION not set'));
        return;
      }
      const config = sdk.SpeechConfig.fromSubscription(key, region);
      config.speechSynthesisOutputFormat =
        sdk.SpeechSynthesisOutputFormat.Audio48Khz192KBitRateMonoMp3;
      const synthesizer = new sdk.SpeechSynthesizer(config, undefined);
      const words: WordTiming[] = [];
      const bookmarks: { mark: string; ms: number }[] = [];

      synthesizer.wordBoundary = (_s, e) => {
        const startMs = e.audioOffset / TICKS_PER_MS;
        collectBoundary(words, {
          kind: e.boundaryType === sdk.SpeechSynthesisBoundaryType.Word ? 'Word'
            : e.boundaryType === sdk.SpeechSynthesisBoundaryType.Punctuation ? 'Punctuation' : 'Other',
          text: e.text,
          startMs,
          endMs: startMs + e.duration / TICKS_PER_MS,
        });
      };
      synthesizer.bookmarkReached = (_s, e) => {
        bookmarks.push({ mark: e.text, ms: e.audioOffset / TICKS_PER_MS });
      };

      synthesizer.speakSsmlAsync(
        ssml,
        (result) => {
          synthesizer.close();
          if (result.reason !== sdk.ResultReason.SynthesizingAudioCompleted) {
            reject(new Error(`Azure synthesis failed: ${result.errorDetails || result.reason}`));
            return;
          }
          resolve({
            audio: Buffer.from(result.audioData),
            words,
            bookmarks,
            durationMs: result.audioDuration / TICKS_PER_MS,
          });
        },
        (err) => {
          synthesizer.close();
          reject(new Error(`Azure synthesis error: ${err}`));
        },
      );
    });
}

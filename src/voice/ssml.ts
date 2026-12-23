import type { Script } from '../types';

export function xmlEscape(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Split on । ? ! keeping the terminal punctuation; drop empties. */
export function splitSentences(text: string): string[] {
  const out: string[] = [];
  let cur = '';
  for (const ch of text) {
    cur += ch;
    if (ch === '।' || ch === '?' || ch === '!') {
      out.push(cur);
      cur = '';
    }
  }
  out.push(cur);
  return out.map((s) => s.trim()).filter((s) => s.length > 0);
}

export function buildSsml(script: Script, voice: string): string {
  const scenes = script.scenes.map((sc) => {
    const sentences = splitSentences(sc.narration).map(xmlEscape).join('<break time="250ms"/>');
    return `<bookmark mark="scene:${xmlEscape(sc.id)}"/>${sentences}`;
  });
  return (
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="bn-BD">` +
    `<voice name="${xmlEscape(voice)}"><prosody rate="+8%">` +
    scenes.join('<break time="400ms"/>') +
    `</prosody></voice></speak>`
  );
}

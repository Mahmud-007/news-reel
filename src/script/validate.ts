import type { Script, SourceMedia, Story } from '../types';
import { brandOf } from '../brand';
import { isBlocked } from '../footage/blocklist';

const STRIP = /[।,?!:;‘’“”"'—-]/g;

export function countWords(text: string): number {
  return text.replace(STRIP, ' ').split(/\s+/).filter(Boolean).length;
}

// Rule 7 comparison: sentences are split on । ? ! and trimmed. Evidence sentences are stored
// WITHOUT terminal punctuation; a trailing । ? ! is stripped from both sides before comparing.
const norm = (s: string) => s.normalize('NFC').replace(/\s+/g, ' ').trim();
const stripEnd = (s: string) => norm(s).replace(/[।?!]+$/, '').trim();
const splitSentences = (text: string) =>
  text.split(/[।?!]/).map((s) => norm(s)).filter(Boolean);

export function validateScript(script: Script, story: Story, media: SourceMedia[] = []): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const links = new Set(story.articles.map((a) => a.article_link));
  const scenes = script.scenes;

  const words = scenes.reduce((n, s) => n + countWords(s.narration), 0);
  if (words < 110 || words > 140) errors.push(`[rule 1 words] narration has ${words} words, need 110-140`);

  if (scenes[0]?.type !== 'headline') errors.push('[rule 2 structure] first scene must be type "headline"');
  if (scenes[scenes.length - 1]?.type !== 'outro') errors.push('[rule 2 structure] last scene must be type "outro"');

  for (const s of scenes) {
    if (s.type === 'outro') continue;
    const q = s.broll_query;
    if (!q || !q.trim()) errors.push(`[rule 3 broll] scene "${s.id}" has no broll_query`);
    else if (!/^[\x20-\x7E]+$/.test(q)) errors.push(`[rule 3 broll] scene "${s.id}" broll_query must be ASCII`);
    else if (isBlocked(q)) errors.push(`[rule 3 broll] scene "${s.id}" broll_query "${q}" is block-listed`);
  }

  for (const s of scenes) {
    if (s.type === 'quote') {
      const q = s.quote;
      if (!q || !q.text?.trim() || !q.speaker?.trim() || !q.role?.trim() || !q.outlet?.trim())
        errors.push(`[rule 4 cards] quote scene "${s.id}" needs non-empty text, speaker, role, outlet`);
    }
    if (s.type === 'timeline') {
      const n = s.timeline?.length ?? 0;
      if (n < 2 || n > 4) errors.push(`[rule 4 cards] timeline scene "${s.id}" has ${n} rows, need 2-4`);
    }
  }

  if (script.sources_used.length === 0) errors.push('[rule 5 sources_used] sources_used is empty');
  for (const l of script.sources_used)
    if (!links.has(l)) errors.push(`[rule 5 sources_used] not a story article link: ${l}`);

  script.evidence.forEach((e, i) => {
    if (e.sources.length === 0) errors.push(`[rule 6 evidence] evidence[${i}] has no sources`);
    for (const l of e.sources)
      if (!links.has(l)) errors.push(`[rule 6 evidence] evidence[${i}] source not a story article link: ${l}`);
  });

  const known = new Set(script.evidence.map((e) => stripEnd(e.sentence)));
  for (const s of scenes) {
    if (s.type === 'outro') continue;
    for (const sent of splitSentences(s.narration))
      if (!known.has(stripEnd(sent))) errors.push(`[rule 7 evidence] scene "${s.id}" sentence has no evidence: ${sent}`);
  }

  // Quote cards: the quoted text must itself be evidence, backed by an article from the named outlet.
  const domainOf = new Map(story.articles.map((a) => [a.article_link, a.domain_name]));
  for (const s of scenes) {
    if (s.type !== 'quote' || !s.quote?.text?.trim()) continue;
    const qt = stripEnd(s.quote.text);
    const ev = script.evidence.filter((e) => stripEnd(e.sentence) === qt);
    if (ev.length === 0) errors.push(`[rule 7 evidence] quote text in scene "${s.id}" has no evidence`);
    else {
      const outlet = s.quote.outlet;
      const cited = ev.flatMap((e) => e.sources).filter((l) => domainOf.get(l) === outlet);
      if (cited.length === 0)
        errors.push(`[rule 7 evidence] quote evidence in scene "${s.id}" cites no article from outlet "${outlet}"`);
      else if (!story.articles.some((a) => cited.includes(a.article_link) && [a.body, a.page_text ?? ''].some((t) => norm(t).includes(qt))))
        errors.push(`[rule 7 evidence] quote text in scene "${s.id}" is not verbatim in any cited article from "${outlet}"`);
    }
  }

  const n = script.hashtags.length;
  if (n < 5 || n > 8) errors.push(`[rule 8 hashtags] ${n} hashtags, need 5-8`);
  const { hashtag } = brandOf(story);
  if (!script.hashtags.includes(hashtag)) errors.push(`[rule 8 hashtags] missing ${hashtag}`);
  if (brandOf(script) !== brandOf(story)) errors.push(`[rule 12 brand] script brand must be "${story.brand ?? 'banglapapers'}"`);

  const seen = new Set<string>();
  for (const s of scenes) {
    if (typeof s.id !== 'string' || !/^[a-z0-9_-]+$/.test(s.id))
      errors.push(`[rule 9 ids] scene id "${s.id}" must match ^[a-z0-9_-]+$`);
    else if (seen.has(s.id)) errors.push(`[rule 9 ids] duplicate scene id "${s.id}"`);
    seen.add(s.id);
  }

  for (const s of scenes)
    if (/[0-9০-৯]/.test(s.narration))
      errors.push(`[rule 10 spoken-numbers] scene "${s.id}" narration contains digits; write numbers as spoken words`);

  const mediaById = new Map(media.map((m) => [m.id, m]));
  for (const s of scenes) {
    if (!s.source_media) continue;
    const { id, start_s, end_s } = s.source_media;
    if (s.type === 'outro') errors.push(`[rule 11 source_media] outro scene "${s.id}" cannot show source media`);
    if (!mediaById.has(id)) errors.push(`[rule 11 source_media] scene "${s.id}" uses unknown media "${id}"`);
    if (start_s !== undefined && !(Number.isFinite(start_s) && start_s >= 0))
      errors.push(`[rule 11 source_media] scene "${s.id}" start_s must be 0 or more`);
    if (mediaById.get(id)?.kind === 'video' && !(Number.isFinite(end_s) && end_s! - (start_s ?? 0) >= 2))
      errors.push(`[rule 11 source_media] scene "${s.id}" needs end_s at least 2 seconds after start_s`);
  }

  return { ok: errors.length === 0, errors };
}

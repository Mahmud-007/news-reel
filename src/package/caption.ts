import fs from 'node:fs';
import path from 'node:path';
import { FILES } from '../paths';
import { outletLabel } from '../render/outlet';
import type { ClipChoice, Script, Story } from '../types';

/** Post caption, hashtags, then the outlets behind it, each named once in order of first use. */
export function buildCaption(script: Script, story: Story): string {
  const domainOf = new Map(story.articles.map((a) => [a.article_link, a.domain_name]));
  const outlets = [
    ...new Set(script.sources_used.map((link) => outletLabel(domainOf.get(link) ?? link))),
  ];
  return `${script.post_caption}\n\n${script.hashtags.join(' ')}\n\nসূত্র: ${outlets.join(', ')}`;
}

export function buildSources(script: Script, clips: ClipChoice[] = []): string {
  const media = clips.flatMap((c) => (c.source ? [c.source.link] : []));
  return [...new Set([...script.sources_used, ...media])].join('\n');
}

export async function runPackage(dir: string): Promise<void> {
  const need = (name: string) => {
    const file = path.join(dir, name);
    if (!fs.existsSync(file)) throw new Error(`Missing ${name} in ${dir} — run the earlier steps first`);
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  };
  const script = need(FILES.script) as Script;
  const story = need(FILES.story) as Story;
  fs.writeFileSync(path.join(dir, FILES.caption), buildCaption(script, story) + '\n', 'utf8');
  const clipsFile = path.join(dir, FILES.clips);
  const clips = fs.existsSync(clipsFile) ? (JSON.parse(fs.readFileSync(clipsFile, 'utf8')) as ClipChoice[]) : [];
  fs.writeFileSync(path.join(dir, FILES.sources), buildSources(script, clips) + '\n', 'utf8');
}

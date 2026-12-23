import path from 'node:path';

export const FILES = {
  story: 'story.json',
  script: 'script.json',
  voice: 'voice.mp3',
  voiceJson: 'voice.json',
  clips: 'clips.json',
  media: 'media.json',
  reel: 'reel.mp4',
  caption: 'caption.txt',
  sources: 'sources.txt',
} as const;

/** Where story folders go: REEL_OUT (set by the launcher of an installed copy), else out/ in the project. */
export const outRoot = () => process.env.REEL_OUT?.trim() || path.join(process.cwd(), 'out');

export function storyDir(storyKey: string): string {
  return path.join(outRoot(), storyKey);
}

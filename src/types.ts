import type { BrandId } from './brand';

/** `slug` is '' when the link carries no title. */
export type StoryRef = { runId: string; page: number; index: number; slug: string };

export type Article = {
  article_link: string;
  title: string;
  domain_name: string;
  published_on: string;
  body: string;
  /** The article's lead image URL, or null. */
  thumbnail?: string | null;
  /** Text read from the article page; null when the outlet refuses or has no readable text. */
  page_text?: string | null;
};

/** An image or video downloaded from the story's own sources, listed in media.json. */
export type SourceMedia = {
  id: string;
  kind: 'image' | 'video';
  /** Relative to the story dir, e.g. 'media/img-1.jpg'. */
  file: string;
  /** Shown on screen as the credit. */
  outlet: string;
  title: string;
  /** Page the media comes from (article or video link). */
  link: string;
  description?: string;
};

export type Video = { title: string; content_url: string; creator: string; published_on: string };

export type Story = {
  storyKey: string;
  story_id: string | null;
  brand?: BrandId;
  label: string;
  category: string;
  keywords: string[];
  summary: string;
  articles: Article[];
  videos: Video[];
  source: { kind: 'ticker' | 'archive' | 'domka'; runId: string; page: number; index: number; url: string };
};

export type SceneType = 'headline' | 'body' | 'quote' | 'timeline' | 'outro';
export type TimelineRow = { time_bn: string; text: string };
export type Quote = { text: string; speaker: string; role: string; outlet: string };

export type Scene = {
  id: string;
  type: SceneType;
  narration: string;
  on_screen: string | null;
  broll_query: string | null;
  timeline: TimelineRow[] | null;
  quote: Quote | null;
  /** Media from media.json to show; `broll_query` is the fallback. `start_s` and `end_s` pick the shot of a video. */
  source_media?: { id: string; start_s?: number; end_s?: number } | null;
};

export type Evidence = { sentence: string; sources: string[] };

export type Script = {
  story_id: string;
  /** Copied from story.json; none means BanglaPapers. */
  brand?: BrandId;
  headline: string;
  category: string;
  date_bn: string;
  scenes: Scene[];
  post_caption: string;
  hashtags: string[];
  sources_used: string[];
  evidence: Evidence[];
};

export type WordTiming = { text: string; startMs: number; endMs: number };
export type SceneTiming = { id: string; startMs: number; endMs: number };
export type VoiceOutput = {
  durationMs: number;
  words: WordTiming[];
  scenes: SceneTiming[];
  voice: string;
};

export type ClipChoice = {
  sceneId: string;
  query: string;
  file: string | null;
  pexelsUrl: string | null;
  width: number;
  height: number;
  /** Set when the clip is the story's own media instead of stock footage. */
  source?: { kind: 'image' | 'video'; outlet: string; link: string; startMs: number; endMs?: number };
};

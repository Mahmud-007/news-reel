// Shared look of the reel: style B "Clean editorial", 1080×1920.
// Values are the approved mockup (270 px wide) scaled 4×.

export const FRAME = { width: 1080, height: 1920, fps: 30 } as const;

/** Frames added after the narration ends. */
export const TAIL_FRAMES = 15;

export const COLORS = {
  navy: '#214380',
  ink: '#171B22',
  accent: '#9fb4ff',
  accentDark: '#6c86b8',
  white: '#ffffff',
} as const;

export const FONTS = {
  headline: "'Noto Serif Bengali', serif",
  caption: "'Hind Siliguri', sans-serif",
  wordmark: "Georgia, 'Times New Roman', serif",
} as const;

/** Files under the public dir, registered with loadFont in Root.tsx. */
export const FONT_FILES = {
  headline: 'fonts/NotoSerifBengali.ttf',
  caption: 'fonts/HindSiliguri-Bold.ttf',
} as const;

/** Platform UI overlays cover the top 220 px and bottom 350 px. */
export const SAFE = { top: 220, bottom: 350 } as const;

/** Left and right margin of text blocks. */
export const SIDE = 80;

/** Bottom edge of the headline, timeline and quote blocks (y = 1920 − 600). */
export const BLOCK_BOTTOM = 600;

export const BACKGROUND = {
  clipFilter: 'brightness(.55) saturate(.7)',
  inkGradient: 'linear-gradient(180deg, rgba(23,27,34,.1) 30%, rgba(23,27,34,.95) 75%)',
} as const;

/** The story's own media in body scenes: sharp frame over a blurred copy of itself. */
export const SOURCE_FRAME = { top: 450, height: 608, zoom: 0.06, blurFilter: 'blur(40px) brightness(.4)' } as const;

/** Header row above the picture: wordmark on the left, small credit on the right. */
export const WORDMARK = { top: 360, size: 48, bar: { width: 8, height: 44, gap: 20 } } as const;

export const LABEL = { text: 'প্রতীকী ভিডিও', image: 'ছবি', video: 'ভিডিও', bottom: 1512, stockSize: 32, creditSize: 24, stockColor: 'rgba(255,255,255,.7)', creditColor: 'rgba(255,255,255,.45)' } as const;

export const HEADLINE = {
  size: 84,
  lineHeight: 1.35,
  weight: 900,
  bar: { width: 144, height: 12, gap: 40 },
  introFrames: 12,
  /** Size and opacity during body scenes. */
  smallScale: 0.6,
  smallOpacity: 0.6,
  shrinkFrames: 12,
} as const;

export const TIMELINE = { size: 44, lineHeight: 1.9, pastOpacity: 0.5, revealFrames: 8, opacity: 0.92 } as const;

export const QUOTE = {
  size: 56,
  lineHeight: 1.45,
  radius: 40,
  padding: 64,
  speakerSize: 40,
  sourceSize: 32,
  introFrames: 10,
} as const;

/** Captions: bottom edge at y = 1920 − 360, just above the bottom safe zone. */
export const CAPTION = { bottom: 360, size: 56, lineHeight: 1.5 } as const;

export const OUTRO = { wordmarkSize: 104, siteSize: 40, sourceSize: 32, sourceTitleSize: 28, introFrames: 12 } as const;

export const MUSIC_VOLUME = 0.1;

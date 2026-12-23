import { Fragment } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { visiblePhrase, type Phrase } from '../phrases';
import { CAPTION, COLORS, FONTS, SIDE } from '../theme';

/**
 * One phrase at a time, synced to word timings; the word being spoken is in the accent colour.
 * Nothing shows at or after `cutoffMs` (the outro start).
 */
export function Captions({ phrases, cutoffMs = Infinity }: { phrases: Phrase[]; cutoffMs?: number }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ms = (frame / fps) * 1000;

  const phrase = visiblePhrase(phrases, ms, cutoffMs);
  if (!phrase) return null;
  const spoken = phrase.words.filter((w) => w.startMs <= ms).length - 1;

  return (
    <div
      style={{
        position: 'absolute',
        left: SIDE,
        right: SIDE,
        bottom: CAPTION.bottom,
        textAlign: 'center',
        fontFamily: FONTS.caption,
        fontWeight: 700,
        fontSize: CAPTION.size,
        lineHeight: CAPTION.lineHeight,
        color: COLORS.white,
        textShadow: '0 4px 16px rgba(0,0,0,.5)',
      }}
    >
      {phrase.words.map((w, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <span style={i === spoken ? { color: COLORS.accent } : undefined}>{w.text}</span>
        </Fragment>
      ))}
    </div>
  );
}

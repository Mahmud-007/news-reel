import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { TimelineRow } from '../../types';
import { BLOCK_BOTTOM, COLORS, FONTS, SIDE, TIMELINE } from '../theme';

/** "time · event" rows revealed one by one across the scene; earlier rows dim. */
export function Timeline({ rows }: { rows: TimelineRow[] }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const step = durationInFrames / rows.length;
  const revealAt = rows.map((_, i) => Math.round(i * step));
  const current = revealAt.filter((at) => frame >= at).length - 1;

  return (
    <div
      style={{
        position: 'absolute',
        left: SIDE,
        right: SIDE,
        bottom: BLOCK_BOTTOM,
        color: COLORS.white,
        fontFamily: FONTS.headline,
        fontSize: TIMELINE.size,
        lineHeight: TIMELINE.lineHeight,
        opacity: TIMELINE.opacity,
      }}
    >
      {rows.map((row, i) => {
        const appear = interpolate(frame, [revealAt[i], revealAt[i] + TIMELINE.revealFrames], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
        const dim = i < current ? TIMELINE.pastOpacity : 1;
        return (
          <div key={i} style={{ opacity: appear * dim, transform: `translateX(${(1 - appear) * -24}px)` }}>
            <b style={{ color: COLORS.accent }}>{row.time_bn}</b>
            {'  '}
            {row.text}
          </div>
        );
      })}
    </div>
  );
}

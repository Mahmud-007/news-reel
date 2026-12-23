import { Easing, interpolate, useCurrentFrame } from 'remotion';
import type { Quote } from '../../types';
import { outletLabel } from '../outlet';
import { BLOCK_BOTTOM, COLORS, FONTS, QUOTE, SIDE } from '../theme';

/** White text-only card: the quote, speaker · role, and the outlet it was reported in. */
export function QuoteCard({ quote }: { quote: Quote }) {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [0, QUOTE.introFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  return (
    <div
      style={{
        position: 'absolute',
        left: SIDE,
        right: SIDE,
        bottom: BLOCK_BOTTOM,
        backgroundColor: COLORS.white,
        color: COLORS.ink,
        borderRadius: QUOTE.radius,
        padding: QUOTE.padding,
        opacity: t,
        transform: `translateY(${(1 - t) * 40}px)`,
      }}
    >
      <div
        style={{
          fontFamily: FONTS.headline,
          fontWeight: 700,
          fontSize: QUOTE.size,
          lineHeight: QUOTE.lineHeight,
        }}
      >
        <span style={{ color: COLORS.navy }}>“</span>
        {quote.text}
        <span style={{ color: COLORS.navy }}>”</span>
      </div>
      <div
        style={{
          marginTop: 36,
          fontFamily: FONTS.caption,
          fontSize: QUOTE.speakerSize,
          lineHeight: 1.4,
          color: COLORS.navy,
        }}
      >
        {quote.speaker} · {quote.role}
      </div>
      <div style={{ marginTop: 12, fontFamily: FONTS.caption, fontSize: QUOTE.sourceSize, opacity: 0.6 }}>
        সূত্র: {outletLabel(quote.outlet)}
      </div>
    </div>
  );
}

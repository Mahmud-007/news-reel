import { Easing, interpolate, useCurrentFrame } from 'remotion';
import { BLOCK_BOTTOM, COLORS, FONTS, HEADLINE, SIDE } from '../theme';

export type HeadlineMode =
  /** Headline scene: slides in, full size. */
  | 'intro'
  /** Body scene: small and dim; `shrink` animates down from full size. */
  | 'small';

const ease = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) } as const;

/** Story headline with the accent bar above it, bottom edge at y = 1920 − 600. */
export function Headline({ text, mode, shrink = false }: { text: string; mode: HeadlineMode; shrink?: boolean }) {
  const frame = useCurrentFrame();

  let translateY = 0;
  let scale = 1;
  let opacity = 1;
  if (mode === 'intro') {
    translateY = interpolate(frame, [0, HEADLINE.introFrames], [60, 0], ease);
    opacity = interpolate(frame, [0, HEADLINE.introFrames], [0, 1], ease);
  } else {
    const range = shrink ? [0, HEADLINE.shrinkFrames] : [-1, 0];
    scale = interpolate(frame, range, [1, HEADLINE.smallScale], ease);
    opacity = interpolate(frame, range, [1, HEADLINE.smallOpacity], ease);
  }

  return (
    <div
      style={{
        position: 'absolute',
        left: SIDE,
        right: SIDE,
        bottom: BLOCK_BOTTOM,
        color: COLORS.white,
        opacity,
        transform: `translateY(${translateY}px) scale(${scale})`,
        transformOrigin: 'bottom left',
      }}
    >
      <div
        style={{
          width: HEADLINE.bar.width,
          height: HEADLINE.bar.height,
          backgroundColor: COLORS.accentDark,
          marginBottom: HEADLINE.bar.gap,
        }}
      />
      <div
        style={{
          fontFamily: FONTS.headline,
          fontWeight: HEADLINE.weight,
          fontSize: HEADLINE.size,
          lineHeight: HEADLINE.lineHeight,
        }}
      >
        {text}
      </div>
    </div>
  );
}

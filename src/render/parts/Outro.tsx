import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import type { Brand } from '../../brand';
import { outletLabel } from '../outlet';
import { COLORS, FONTS, OUTRO, SIDE } from '../theme';

/** Unique outlet labels of the source links, in order of first use. */
export function sourceLabels(sources: string[]): string[] {
  return [...new Set(sources.map(outletLabel).filter(Boolean))];
}

/** Closing card: wordmark, site address and the outlets whose reporting and pictures were used. */
export function Outro({ brand, sources }: { brand: Brand; sources: string[] }) {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [0, OUTRO.introFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  return (
    <AbsoluteFill
      style={{
        justifyContent: 'center',
        alignItems: 'center',
        textAlign: 'center',
        padding: `0 ${SIDE}px`,
        color: COLORS.white,
        opacity: t,
        transform: `scale(${0.96 + 0.04 * t})`,
      }}
    >
      <div style={{ fontFamily: brand.font, fontWeight: 700, fontSize: OUTRO.wordmarkSize, letterSpacing: brand.letterSpacing * 1.5 }}>
        {brand.name}
      </div>
      <div style={{ marginTop: 40, width: 120, height: 6, borderRadius: 3, backgroundColor: COLORS.accent }} />
      <div style={{ marginTop: 40, fontFamily: FONTS.caption, fontSize: OUTRO.siteSize, color: COLORS.accent }}>{brand.site}</div>
      <div style={{ marginTop: 150, fontFamily: FONTS.caption, fontSize: OUTRO.sourceTitleSize, opacity: 0.5 }}>তথ্য ও ছবি</div>
      <div style={{ marginTop: 24, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 16, maxWidth: 760 }}>
        {sourceLabels(sources).map((label) => (
          <div
            key={label}
            style={{
              padding: '10px 28px',
              border: '2px solid rgba(255,255,255,.22)',
              borderRadius: 999,
              fontFamily: FONTS.caption,
              fontSize: OUTRO.sourceSize,
              lineHeight: 1.4,
              color: 'rgba(255,255,255,.8)',
            }}
          >
            {label}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
}

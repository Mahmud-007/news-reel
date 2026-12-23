import type { Brand } from '../../brand';
import { COLORS, SIDE, WORDMARK } from '../theme';

/** Small brand wordmark at the left of the header row, behind an accent bar. */
export function Wordmark({ brand }: { brand: Brand }) {
  const { bar } = WORDMARK;
  return (
    <div style={{ position: 'absolute', top: WORDMARK.top, left: SIDE, display: 'flex', alignItems: 'center', gap: bar.gap, color: COLORS.white }}>
      <div style={{ width: bar.width, height: bar.height, backgroundColor: COLORS.accent }} />
      <div style={{ fontFamily: brand.font, fontWeight: 700, fontSize: WORDMARK.size, letterSpacing: brand.letterSpacing / 2, lineHeight: 1 }}>
        {brand.name}
      </div>
    </div>
  );
}

import type { ClipChoice } from '../../types';
import { FONTS, LABEL, SIDE } from '../theme';

/** "প্রতীকী ভিডিও" for stock clips, or a small outlet credit for the story's own media, at the right of the header row. */
export function SymbolicLabel({ source }: { source?: ClipChoice['source'] }) {
  return (
    <div
      style={{
        position: 'absolute',
        bottom: LABEL.bottom,
        right: SIDE,
        fontFamily: FONTS.caption,
        fontSize: source ? LABEL.creditSize : LABEL.stockSize,
        lineHeight: 1.2,
        color: source ? LABEL.creditColor : LABEL.stockColor,
      }}
    >
      {source ? `${source.kind === 'video' ? LABEL.video : LABEL.image}: ${source.outlet}` : LABEL.text}
    </div>
  );
}

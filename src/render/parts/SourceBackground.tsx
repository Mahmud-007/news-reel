import type { CSSProperties } from 'react';
import { AbsoluteFill, Img, Loop, OffthreadVideo, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import type { ClipChoice } from '../../types';
import { clipWindow, loopFrames } from '../clipLoop';
import { BACKGROUND, COLORS, SOURCE_FRAME } from '../theme';

type Props = {
  file: string;
  source: NonNullable<ClipChoice['source']>;
  clipMs?: number;
  /** Body scenes show the whole picture over a blurred copy; other scenes darken it behind their text. */
  framed: boolean;
  duration: number;
};

/** A scene backed by the story's own image (slow zoom) or muted video. */
export function SourceBackground({ file, source, clipMs, framed, duration }: Props) {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, duration], [1, 1 + SOURCE_FRAME.zoom], { extrapolateRight: 'clamp' });
  const fill: CSSProperties = { width: '100%', height: '100%', objectFit: 'cover' };
  const media = (style: CSSProperties) => <Media file={file} source={source} clipMs={clipMs} style={style} />;
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.ink, overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `scale(${framed ? 1.15 : scale})` }}>
        {media({ ...fill, filter: framed ? SOURCE_FRAME.blurFilter : BACKGROUND.clipFilter })}
      </AbsoluteFill>
      <AbsoluteFill style={{ background: BACKGROUND.inkGradient }} />
      {framed && (
        <div style={{ position: 'absolute', top: SOURCE_FRAME.top, left: 0, right: 0, height: SOURCE_FRAME.height, overflow: 'hidden' }}>
          <div style={{ width: '100%', height: '100%', transform: `scale(${scale})` }}>{media(fill)}</div>
        </div>
      )}
    </AbsoluteFill>
  );
}

function Media({ file, source, clipMs, style }: Pick<Props, 'file' | 'source' | 'clipMs'> & { style: CSSProperties }) {
  const { fps } = useVideoConfig();
  if (source.kind === 'image') return <Img src={staticFile(file)} style={style} />;
  const { startMs, lengthMs } = clipWindow(source, clipMs);
  const loop = loopFrames(lengthMs, fps);
  const video = (
    <OffthreadVideo src={staticFile(file)} muted trimBefore={Math.round((startMs * fps) / 1000)} style={style} />
  );
  return loop ? <Loop durationInFrames={loop}>{video}</Loop> : video;
}

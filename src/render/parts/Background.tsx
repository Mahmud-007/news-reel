import { AbsoluteFill, Loop, OffthreadVideo, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { loopFrames } from '../clipLoop';
import { BACKGROUND, COLORS } from '../theme';

/**
 * A scene's stock clip, darkened, or an animated navy→ink gradient when there is none.
 * OffthreadVideo cannot loop, so when the clip's length is known it is wrapped in a Loop.
 */
export function Background({ file, clipMs }: { file: string | null; clipMs?: number }) {
  const { fps } = useVideoConfig();
  const loop = loopFrames(clipMs, fps);
  const video = file ? (
    <OffthreadVideo
      src={staticFile(file)}
      muted
      style={{ width: '100%', height: '100%', objectFit: 'cover', filter: BACKGROUND.clipFilter }}
    />
  ) : null;
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.ink }}>
      {video ? loop ? <Loop durationInFrames={loop}>{video}</Loop> : video : <GradientFill />}
      <AbsoluteFill style={{ background: BACKGROUND.inkGradient }} />
    </AbsoluteFill>
  );
}

function GradientFill() {
  const frame = useCurrentFrame();
  // Slow drift of the navy band so the frame never looks frozen.
  const angle = 160 + Math.sin(frame / 90) * 12;
  const navyStop = interpolate(Math.sin(frame / 120), [-1, 1], [10, 35]);
  return (
    <AbsoluteFill
      style={{ background: `linear-gradient(${angle}deg, ${COLORS.navy} ${navyStop}%, ${COLORS.ink} 85%)` }}
    />
  );
}

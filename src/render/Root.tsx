import { loadFont } from '@remotion/fonts';
import { Composition, staticFile } from 'remotion';
import { Reel, type ReelProps } from './Reel';
import { FONT_FILES, FRAME, TAIL_FRAMES } from './theme';

// loadFont calls delayRender, so no frame is captured before both fonts are ready.
loadFont({ family: 'Noto Serif Bengali', url: staticFile(FONT_FILES.headline), weight: '100 900' });
loadFont({ family: 'Hind Siliguri', url: staticFile(FONT_FILES.caption), weight: '700' });

/** Placeholder props; real ones arrive as inputProps from the render runner. */
const defaultProps: ReelProps = {
  script: {
    story_id: '',
    headline: '',
    category: '',
    date_bn: '',
    scenes: [],
    post_caption: '',
    hashtags: [],
    sources_used: [],
    evidence: [],
  },
  voice: { durationMs: 0, words: [], scenes: [], voice: '' },
  clips: [],
  audioFile: 'voice.mp3',
  musicFile: null,
};

export function Root() {
  return (
    <Composition
      id="Reel"
      component={Reel}
      width={FRAME.width}
      height={FRAME.height}
      fps={FRAME.fps}
      durationInFrames={TAIL_FRAMES}
      defaultProps={defaultProps}
      calculateMetadata={({ props }) => ({
        durationInFrames: Math.ceil((props.voice.durationMs / 1000) * FRAME.fps) + TAIL_FRAMES,
      })}
    />
  );
}

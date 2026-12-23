import { useMemo } from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useVideoConfig } from 'remotion';
import { brandOf } from '../brand';
import type { ClipChoice, Scene, Script, VoiceOutput } from '../types';
import { musicVolume } from './clipLoop';
import { groupPhrases } from './phrases';
import { Background } from './parts/Background';
import { Captions } from './parts/Captions';
import { Headline } from './parts/Headline';
import { SourceBackground } from './parts/SourceBackground';
import { Outro } from './parts/Outro';
import { QuoteCard } from './parts/QuoteCard';
import { SymbolicLabel } from './parts/SymbolicLabel';
import { Timeline } from './parts/Timeline';
import { Wordmark } from './parts/Wordmark';
import { COLORS, FONTS, MUSIC_VOLUME } from './theme';

export type ReelProps = {
  script: Script;
  voice: VoiceOutput;
  clips: ClipChoice[];
  /** Relative to the public dir, e.g. 'voice.mp3'. */
  audioFile: string;
  /** Relative to the public dir, e.g. 'music/bed.mp3', or null for no music. */
  musicFile: string | null;
  /** Clip length in ms by sceneId; lets a clip shorter than its scene loop instead of freezing. */
  clipDurationsMs?: Record<string, number>;
};

type Placed = { scene: Scene; prev: Scene | null; from: number; duration: number; clip: ClipChoice | null };

/** One Sequence per voiced scene, captions over the whole video, narration and music bed. */
export function Reel({ script, voice, clips, audioFile, musicFile, clipDurationsMs }: ReelProps) {
  const { fps, durationInFrames } = useVideoConfig();

  const placed = useMemo(() => {
    const byId = new Map(script.scenes.map((s) => [s.id, s]));
    const timed = voice.scenes.filter((t) => byId.has(t.id));
    const starts = timed.map((t, i) => (i === 0 ? 0 : Math.round((t.startMs / 1000) * fps)));
    return timed.map((t, i): Placed => {
      const scene = byId.get(t.id)!;
      const end = i + 1 < timed.length ? starts[i + 1] : durationInFrames;
      const clip = scene.type === 'outro' ? null : (clips.find((c) => c.sceneId === t.id && c.file) ?? null);
      return {
        scene,
        prev: i > 0 ? byId.get(timed[i - 1].id)! : null,
        from: starts[i],
        duration: Math.max(1, end - starts[i]),
        clip,
      };
    });
  }, [script, voice, clips, fps, durationInFrames]);

  // Captions stop where the outro Sequence starts (its first frame, in ms).
  const outro = placed.find((p) => p.scene.type === 'outro');
  const cutoffMs = outro ? (outro.from / fps) * 1000 : Infinity;

  const phrases = useMemo(() => {
    const spoken = voice.words.filter((w) => w.startMs < cutoffMs);
    return groupPhrases(spoken);
  }, [voice, cutoffMs]);

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.ink, fontFamily: FONTS.headline }}>
      {placed.map((p) => (
        <Sequence key={p.scene.id} name={p.scene.id} from={p.from} durationInFrames={p.duration}>
          <SceneView placed={p} script={script} clipMs={clipDurationsMs?.[p.scene.id]} />
        </Sequence>
      ))}
      <Captions phrases={phrases} cutoffMs={cutoffMs} />
      <Audio src={staticFile(audioFile)} />
      {musicFile && <Audio src={staticFile(musicFile)} volume={(f) => musicVolume(f, durationInFrames, fps, MUSIC_VOLUME)} loopVolumeCurveBehavior="extend" loop />}
    </AbsoluteFill>
  );
}

function SceneView({
  placed: { scene, prev, clip, duration },
  script,
  clipMs,
}: {
  placed: Placed;
  script: Script;
  clipMs?: number;
}) {
  if (scene.type === 'outro') {
    return (
      <AbsoluteFill>
        <Background file={null} />
        <Outro brand={brandOf(script)} sources={script.sources_used} />
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill>
      {clip?.file && clip.source ? (
        <SourceBackground
          file={clip.file}
          source={clip.source}
          clipMs={clipMs}
          framed={scene.type === 'body'}
          duration={duration}
        />
      ) : (
        <Background file={clip?.file ?? null} clipMs={clipMs} />
      )}
      <Wordmark brand={brandOf(script)} />
      {clip && <SymbolicLabel source={clip.source} />}
      {scene.type === 'headline' && <Headline text={script.headline} mode="intro" />}
      {scene.type === 'body' && <Headline text={script.headline} mode="small" shrink={prev?.type === 'headline'} />}
      {scene.type === 'timeline' && scene.timeline && <Timeline rows={scene.timeline} />}
      {scene.type === 'quote' && scene.quote && <QuoteCard quote={scene.quote} />}
    </AbsoluteFill>
  );
}

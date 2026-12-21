import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView, type VideoPlayer, type VideoSource } from 'expo-video';

export const ResizeMode = {
  COVER: 'cover',
  CONTAIN: 'contain',
  STRETCH: 'fill',
} as const;

type Source = { uri?: string } | string | number | null | undefined;

type Phase = 'loading' | 'ready' | 'buffering' | 'error';

type PlaybackStatus = {
  isLoaded: boolean;
  isPlaying?: boolean;
  isBuffering?: boolean;
  error?: string | null;
};

type Props = {
  source?: Source;
  poster?: string;
  style?: StyleProp<ViewStyle>;
  resizeMode?: (typeof ResizeMode)[keyof typeof ResizeMode];
  shouldPlay?: boolean;
  isLooping?: boolean;
  isMuted?: boolean;
  volume?: number;
  useNativeControls?: boolean;
  onPlaybackStatusUpdate?: (status: PlaybackStatus) => void;
  onVideoSize?: (size: { width: number; height: number }) => void;
};

export type VideoHandle = {
  pauseAsync: () => Promise<void>;
  playAsync: () => Promise<void>;
  reloadAsync: () => Promise<void>;
};

const STALL_LIMIT_MS = 20000;
const STALL_MESSAGE = 'The video stopped loading. Check the connection and try again.';
let playerSerial = 0;

/** Full-resolution poster written by the upload server next to each video: <name>.cover.jpg */
export function posterFor(uri: unknown): string | undefined {
  if (typeof uri !== 'string') return undefined;
  const match = uri.match(/^(.*\/uploads\/posts\/[^/?#]+?)(?:\.play|\.hq)?\.(mp4|mov|webm)(?:[?#].*)?$/i);
  return match ? `${match[1]}.cover.jpg` : undefined;
}

function redact(uri: string): string {
  return uri.replace(/\/\/[^/@]*@/, '//***@').replace(/\?.*$/, '?…');
}

function sourceKey(source: Source): string | number | null {
  if (typeof source === 'number') return source;
  const uri = typeof source === 'string' ? source : source?.uri;
  return uri || null;
}

function label(key: string | number | null): string {
  if (typeof key !== 'string') return `asset:${key}`;
  return key.split('/').pop()?.slice(0, 18) || key;
}

function useDiagnostics(player: VideoPlayer, key: string | number | null, shouldPlay: boolean) {
  const created = useRef(0);
  useEffect(() => {
    if (!__DEV__) return;
    created.current = Date.now();
    playerSerial += 1;
    const id = playerSerial;
    const name = label(key);
    let lastTime = -1;
    let lastAdvance = Date.now();
    let stalled = false;
    console.log('[video] player created', { id, name });

    player.timeUpdateEventInterval = 1;
    const loadSub = player.addListener('sourceLoad', ({ availableVideoTracks, duration }) => {
      const track = availableVideoTracks?.[0];
      console.log('[video] source', {
        id,
        src: typeof key === 'string' ? redact(key) : name,
        width: track?.size?.width,
        height: track?.size?.height,
        kbps: track?.bitrate ? Math.round(track.bitrate / 1000) : null,
        mime: track?.mimeType,
        tracks: availableVideoTracks?.length ?? 0,
        seconds: Number(duration.toFixed(1)),
      });
    });
    const statusSub = player.addListener('statusChange', ({ status, oldStatus, error }) => {
      console.log('[video] status', {
        id,
        name,
        from: oldStatus,
        to: status,
        at: Number(player.currentTime.toFixed(2)),
        buffered: Number(player.bufferedPosition.toFixed(2)),
        sinceCreateMs: Date.now() - created.current,
        error: error?.message,
      });
    });
    const timeSub = player.addListener('timeUpdate', ({ currentTime, bufferedPosition }) => {
      if (!player.playing) return;
      if (currentTime > lastTime + 0.05) {
        if (stalled) console.log('[video] resumed', { id, name, at: Number(currentTime.toFixed(2)), stalledMs: Date.now() - lastAdvance });
        stalled = false;
        lastTime = currentTime;
        lastAdvance = Date.now();
        if (Math.floor(currentTime) % 10 === 0) {
          console.log('[video] progress', { id, name, at: Number(currentTime.toFixed(1)), buffered: Number(bufferedPosition.toFixed(1)) });
        }
      } else if (!stalled && Date.now() - lastAdvance > 1500) {
        stalled = true;
        console.warn('[video] stall', { id, name, at: Number(currentTime.toFixed(2)), buffered: Number(bufferedPosition.toFixed(2)), status: player.status });
      }
    });
    const endSub = player.addListener('playToEnd', () => console.log('[video] reached end', { id, name }));
    return () => {
      loadSub.remove();
      statusSub.remove();
      timeSub.remove();
      endSub.remove();
      console.log('[video] player released', { id, name, livedMs: Date.now() - created.current });
    };
  }, [player, key]);

  useEffect(() => {
    if (__DEV__) player.timeUpdateEventInterval = shouldPlay ? 1 : 0;
  }, [player, shouldPlay]);
}

export const Video = forwardRef<VideoHandle, Props>(function Video({
  source,
  poster,
  style,
  resizeMode = ResizeMode.COVER,
  shouldPlay = false,
  isLooping = false,
  isMuted = true,
  useNativeControls = false,
  onPlaybackStatusUpdate,
  onVideoSize,
}, ref) {
  const key = sourceKey(source);
  const parsed = useMemo<VideoSource | null>(() => {
    if (key == null) return null;
    return typeof key === 'number' ? key : { uri: key };
  }, [key]);

  const player = useVideoPlayer(parsed, (instance) => {
    instance.loop = isLooping;
    instance.muted = isMuted;
  });
  useDiagnostics(player, key, shouldPlay);

  const [phase, setPhase] = useState<Phase>('loading');
  const [hasFrame, setHasFrame] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const shouldPlayRef = useRef(shouldPlay);
  const statusRef = useRef(onPlaybackStatusUpdate);
  const sizeRef = useRef(onVideoSize);
  shouldPlayRef.current = shouldPlay;
  statusRef.current = onPlaybackStatusUpdate;
  sizeRef.current = onVideoSize;

  useEffect(() => {
    const report = (size?: { width: number; height: number } | null) => {
      if (size && size.width > 0 && size.height > 0) sizeRef.current?.(size);
    };
    report(player.videoTrack?.size);
    const loadSub = player.addListener('sourceLoad', ({ availableVideoTracks }) => report(availableVideoTracks?.[0]?.size));
    const trackSub = player.addListener('videoTrackChange', ({ videoTrack }) => report(videoTrack?.size));
    return () => {
      loadSub.remove();
      trackSub.remove();
    };
  }, [player]);

  const reload = async () => {
    if (!parsed) return;
    setErrorMessage(null);
    setPhase('loading');
    setAttempt((value) => value + 1);
    await player.replaceAsync(parsed);
    if (shouldPlayRef.current) player.play();
  };

  useImperativeHandle(ref, () => ({
    pauseAsync: async () => player.pause(),
    playAsync: async () => player.play(),
    reloadAsync: reload,
  }), [player, parsed]);

  useEffect(() => {
    player.loop = isLooping;
  }, [player, isLooping]);

  useEffect(() => {
    player.muted = isMuted;
  }, [player, isMuted]);

  useEffect(() => {
    if (phase === 'error') return;
    if (shouldPlay) player.play();
    else player.pause();
  }, [player, shouldPlay, phase === 'error']);

  useEffect(() => {
    let current: Phase = player.status === 'readyToPlay' ? 'ready' : player.status === 'error' ? 'error' : 'loading';
    let seenFrame = current === 'ready';
    setPhase(current);
    setHasFrame(seenFrame);
    if (current === 'error') setErrorMessage('This video could not be played.');

    const publish = (message: string | null = null) => statusRef.current?.({
      isLoaded: current === 'ready' || current === 'buffering',
      isPlaying: player.playing,
      isBuffering: current === 'loading' || current === 'buffering',
      error: message,
    });
    const move = (next: Phase, message: string | null = null) => {
      if (next === current && !message) return;
      current = next;
      setPhase(next);
      if (next === 'ready' && !seenFrame) {
        seenFrame = true;
        setHasFrame(true);
      }
      setErrorMessage(next === 'error' ? message : null);
      publish(next === 'error' ? message : null);
    };
    publish();

    const statusSub = player.addListener('statusChange', ({ status, error }) => {
      if (status === 'readyToPlay') move('ready');
      else if (status === 'loading') move(seenFrame ? 'buffering' : 'loading');
      else if (status === 'error') move('error', error?.message || 'This video could not be played.');
    });
    const playingSub = player.addListener('playingChange', ({ isPlaying }) => {
      if (isPlaying && current !== 'error') move('ready');
      else publish();
    });
    return () => {
      statusSub.remove();
      playingSub.remove();
    };
  }, [player, attempt]);

  const waiting = phase === 'loading' || phase === 'buffering';
  useEffect(() => {
    if (!waiting || !shouldPlay) return;
    const timer = setTimeout(() => {
      if (player.status === 'readyToPlay' || player.playing) return;
      if (__DEV__) console.warn('[video] gave up waiting', { name: label(key), phase, at: player.currentTime, buffered: player.bufferedPosition });
      player.pause();
      setPhase('error');
      setErrorMessage(STALL_MESSAGE);
      statusRef.current?.({ isLoaded: false, isPlaying: false, isBuffering: false, error: STALL_MESSAGE });
    }, STALL_LIMIT_MS);
    return () => clearTimeout(timer);
  }, [waiting, shouldPlay, player, phase, key]);

  if (!parsed) return null;

  return (
    <View style={style}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit={resizeMode}
        nativeControls={useNativeControls}
        surfaceType="textureView"
      />
      {poster && !hasFrame ? (
        <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} contentFit={resizeMode} pointerEvents="none" />
      ) : null}
      {shouldPlay && waiting ? (
        <ActivityIndicator color="#FFF" size="large" style={styles.center} pointerEvents="none" />
      ) : null}
      {phase === 'error' ? (
        <View style={styles.fallback}>
          <Text style={styles.fallbackTitle}>Video unavailable</Text>
          <Text style={styles.fallbackBody}>{errorMessage || 'This video could not be played.'}</Text>
          <Pressable style={styles.retry} onPress={() => { reload().catch(() => setErrorMessage(STALL_MESSAGE)); }}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  center: { position: 'absolute', alignSelf: 'center', top: '45%' },
  fallback: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  fallbackTitle: { color: '#FFF', fontWeight: '700', fontSize: 16 },
  fallbackBody: { color: '#E5E7EB', marginTop: 6, textAlign: 'center' },
  retry: {
    marginTop: 14,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#FFF',
  },
  retryText: { color: '#111', fontWeight: '700' },
});

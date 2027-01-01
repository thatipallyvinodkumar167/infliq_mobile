import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { createVideoPlayer, VideoView, type VideoPlayer, type VideoSource } from 'expo-video';
import { claimPlayback, isAppInForeground, onPauseAllPlayback, releasePlayback } from '../../services/media/playbackManager';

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
  didJustFinish?: boolean;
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
  onTimeUpdate?: (info: { currentTime: number; duration: number }) => void;
};

export type VideoHandle = {
  pauseAsync: () => Promise<void>;
  playAsync: () => Promise<void>;
  replayAsync: () => Promise<void>;
  reloadAsync: () => Promise<void>;
  seekAsync: (seconds: number) => Promise<void>;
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

function useDiagnostics(player: VideoPlayer | null, key: string | number | null, shouldPlay: boolean) {
  const created = useRef(0);
  useEffect(() => {
    if (!__DEV__ || !player) return;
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
    if (!__DEV__ || !player) return;
    try {
      player.timeUpdateEventInterval = shouldPlay ? 1 : 0;
    } catch {
      // ignore if already released
    }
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
  onTimeUpdate,
}, ref) {
  const key = sourceKey(source);
  const parsed = useMemo<VideoSource | null>(() => {
    if (key == null) return null;
    return typeof key === 'number' ? key : { uri: key };
  }, [key]);

  const [player, setPlayer] = useState<VideoPlayer | null>(null);
  const [phase, setPhase] = useState<Phase>('loading');
  const [hasFrame, setHasFrame] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const shouldPlayRef = useRef(shouldPlay);
  const statusRef = useRef(onPlaybackStatusUpdate);
  const sizeRef = useRef(onVideoSize);
  const timeUpdateRef = useRef(onTimeUpdate);
  const mountedRef = useRef(true);
  const isLoopingRef = useRef(isLooping);
  const isMutedRef = useRef(isMuted);
  const playerIdRef = useRef(`expo-video-${++playerSerial}`);
  shouldPlayRef.current = shouldPlay;
  statusRef.current = onPlaybackStatusUpdate;
  sizeRef.current = onVideoSize;
  timeUpdateRef.current = onTimeUpdate;
  isLoopingRef.current = isLooping;
  isMutedRef.current = isMuted;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Own the VideoPlayer lifecycle explicitly and defer native release() until after Fabric detaches TextureVideoView
  useEffect(() => {
    if (!parsed) {
      setPlayer(null);
      return;
    }
    const instance = createVideoPlayer(parsed);
    try {
      instance.loop = isLoopingRef.current;
      instance.muted = isMutedRef.current;
    } catch {
      // ignore
    }
    setPlayer(instance);
    const id = playerIdRef.current;
    const offPauseAll = onPauseAllPlayback(() => {
      try {
        instance.muted = true;
        instance.pause();
      } catch {
        // ignore
      }
    });
    return () => {
      offPauseAll();
      releasePlayback(id);
      try {
        instance.muted = true;
        instance.pause();
      } catch {
        // ignore
      }
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          try {
            instance.release();
          } catch {
            // ignore if already released
          }
        });
      });
    };
  }, [parsed]);

  useDiagnostics(player, key, shouldPlay);

  useEffect(() => {
    if (!player) return;
    const report = (size?: { width: number; height: number } | null) => {
      if (size && size.width > 0 && size.height > 0) sizeRef.current?.(size);
    };
    try {
      report(player.videoTrack?.size);
    } catch {
      // ignore
    }
    const loadSub = player.addListener('sourceLoad', ({ availableVideoTracks }) => report(availableVideoTracks?.[0]?.size));
    const trackSub = player.addListener('videoTrackChange', ({ videoTrack }) => report(videoTrack?.size));
    let timeSub: { remove: () => void } | null = null;
    if (timeUpdateRef.current) {
      try {
        player.timeUpdateEventInterval = 0.25;
        timeSub = player.addListener('timeUpdate', ({ currentTime }) => {
          timeUpdateRef.current?.({
            currentTime: Number.isFinite(currentTime) ? currentTime : 0,
            duration: Number.isFinite(player.duration) ? player.duration : 0,
          });
        });
      } catch {
        // ignore
      }
    }
    return () => {
      loadSub.remove();
      trackSub.remove();
      timeSub?.remove();
    };
  }, [player]);

  const reload = async () => {
    if (!parsed || !player) return;
    setErrorMessage(null);
    setPhase('loading');
    setAttempt((value) => value + 1);
    await player.replaceAsync(parsed);
    if (mountedRef.current && shouldPlayRef.current && isAppInForeground()) {
      claimPlayback(playerIdRef.current, () => {
        try {
          player.pause();
        } catch {
          // ignore
        }
      });
      player.play();
    }
  };

  useImperativeHandle(ref, () => ({
    pauseAsync: async () => {
      releasePlayback(playerIdRef.current);
      try {
        player?.pause();
      } catch {
        // ignore
      }
    },
    playAsync: async () => {
      if (!isAppInForeground() || !player) return;
      claimPlayback(playerIdRef.current, () => {
        try {
          player.pause();
        } catch {
          // ignore
        }
      });
      try {
        player.play();
      } catch {
        // ignore
      }
    },
    replayAsync: async () => {
      if (!isAppInForeground() || !player) return;
      try {
        player.currentTime = 0;
        claimPlayback(playerIdRef.current, () => {
          try {
            player.pause();
          } catch {
            // ignore
          }
        });
        player.play();
      } catch {
        // ignore
      }
    },
    reloadAsync: reload,
    seekAsync: async (seconds: number) => {
      if (!player) return;
      try {
        player.currentTime = Math.max(0, seconds);
      } catch {
        // ignore
      }
    },
  }), [player, parsed]);

  useEffect(() => {
    if (!player) return;
    try {
      player.loop = isLooping;
    } catch {
      // ignore if native player already released
    }
  }, [player, isLooping]);

  useEffect(() => {
    if (!player) return;
    try {
      player.muted = isMuted;
    } catch {
      // ignore if native player already released
    }
  }, [player, isMuted]);

  useEffect(() => {
    if (!player) return;
    if (phase === 'error') {
      releasePlayback(playerIdRef.current);
      try {
        player.muted = true;
        player.pause();
      } catch {
        // ignore
      }
      return;
    }
    try {
      if (shouldPlay && isAppInForeground()) {
        player.muted = isMuted;
        claimPlayback(playerIdRef.current, () => {
          try {
            player.pause();
          } catch {
            // ignore
          }
        });
        player.play();
      } else {
        releasePlayback(playerIdRef.current);
        player.pause();
      }
    } catch {
      // ignore if native player already released
    }
  }, [player, shouldPlay, phase === 'error', isMuted]);

  useEffect(() => {
    if (!player) return;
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
      else if (status === 'error') {
        const rawMsg = error?.message || '';
        const friendly = /None of the available extractors|Source error/i.test(rawMsg)
          ? 'This video file could not be played. Try re-uploading it.'
          : rawMsg || 'This video could not be played.';
        move('error', friendly);
      }
    });
    const playingSub = player.addListener('playingChange', ({ isPlaying }) => {
      if (isPlaying && current !== 'error') move('ready');
      else publish();
    });
    const endSub = player.addListener('playToEnd', () => {
      releasePlayback(playerIdRef.current);
      statusRef.current?.({
        isLoaded: current === 'ready' || current === 'buffering',
        isPlaying: false,
        isBuffering: false,
        didJustFinish: true,
        error: null,
      });
    });
    return () => {
      statusSub.remove();
      playingSub.remove();
      endSub.remove();
    };
  }, [player, attempt]);

  const waiting = phase === 'loading' || phase === 'buffering';
  useEffect(() => {
    if (!waiting || !shouldPlay || !player) return;
    const timer = setTimeout(() => {
      try {
        if (player.status === 'readyToPlay' || player.playing) return;
        if (__DEV__) console.warn('[video] gave up waiting', { name: label(key), phase, at: player.currentTime, buffered: player.bufferedPosition });
        player.pause();
      } catch {
        // ignore if already released
      }
      setPhase('error');
      setErrorMessage(STALL_MESSAGE);
      statusRef.current?.({ isLoaded: false, isPlaying: false, isBuffering: false, error: STALL_MESSAGE });
    }, STALL_LIMIT_MS);
    return () => clearTimeout(timer);
  }, [waiting, shouldPlay, player, phase, key]);

  if (!parsed) return null;

  return (
    <View style={style}>
      {player ? (
        <VideoView
          key={String(key ?? 'none')}
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit={resizeMode}
          nativeControls={useNativeControls}
          surfaceType="textureView"
        />
      ) : null}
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

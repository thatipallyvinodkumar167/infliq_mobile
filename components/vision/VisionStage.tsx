import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useVideoPlayer, VideoView, type ContentType, type SubtitleTrack } from 'expo-video';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Maximize2, Minimize2, Pause, Play, RotateCcw, RotateCw, Settings } from 'lucide-react-native';
import { ChevronLeft } from '../ui/arrows';
import { mediaUrl, type VisionVideo } from '../../services/vision';
import { claimPlayback, isAppInForeground, onPauseAllPlayback, releasePlayback } from '../../services/media/playbackManager';
import { ratioToTime, seekTarget, selectableQualities } from './playbackMath';

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const PROGRESS_KEY = 'vision_progress';
const HIDE_AFTER_MS = 4000;

function clock(seconds: number) {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function landscape(orientation: ScreenOrientation.Orientation) {
  return orientation === ScreenOrientation.Orientation.LANDSCAPE_LEFT
    || orientation === ScreenOrientation.Orientation.LANDSCAPE_RIGHT;
}

type Props = {
  videoId: string;
  video: VisionVideo | null;
  sourceUri: string;
  sourceKind: ContentType;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  onBack: () => void;
};

export default function VisionStage({
  videoId,
  video,
  sourceUri,
  sourceKind,
  expanded,
  onExpandedChange,
  onBack,
}: Props) {
  const insets = useSafeAreaInsets();
  const player = useVideoPlayer(null, (instance) => {
    instance.timeUpdateEventInterval = 0.25;
    instance.preservesPitch = true;
  });
  const playerRef = useRef(player);
  playerRef.current = player;
  const stageIdRef = useRef(`vision-stage-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const focusedRef = useRef(true);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState(player.status);
  const [speed, setSpeed] = useState(1);
  const [quality, setQuality] = useState('Auto');
  const [tracks, setTracks] = useState<SubtitleTrack[]>([]);
  const [captionLabel, setCaptionLabel] = useState('');
  const [chrome, setChrome] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [playbackError, setPlaybackError] = useState('');
  const [dragTime, setDragTime] = useState<number | null>(null);
  const [pulse, setPulse] = useState(0);
  const lastSaved = useRef(0);
  const pendingResume = useRef(0);
  const positionRef = useRef(0);
  const durationRef = useRef(0);
  const seekWidthRef = useRef(1);
  const dragging = useRef(false);
  const activeUri = useRef('');
  const pinned = useRef(false);
  const suppress = useRef(false);
  const expandedRef = useRef(expanded);
  const onExpandedChangeRef = useRef(onExpandedChange);
  expandedRef.current = expanded;
  onExpandedChangeRef.current = onExpandedChange;
  const knownDuration = duration > 0 ? duration : video?.duration || 0;
  durationRef.current = knownDuration;
  const shownTime = dragTime ?? position;
  const qualities = selectableQualities(video?.qualities, video?.renditions);
  const progress = knownDuration > 0 ? Math.min(1, shownTime / knownDuration) : 0;
  const bufferedRatio = knownDuration > 0 ? Math.min(1, buffered / knownDuration) : 0;

  const persist = (seconds: number) => {
    if (!videoId || seconds < 1) return;
    AsyncStorage.getItem(PROGRESS_KEY).then((raw) => {
      const saved = raw ? JSON.parse(raw) : {};
      saved[videoId] = { seconds, at: Date.now() };
      return AsyncStorage.setItem(PROGRESS_KEY, JSON.stringify(saved));
    }).catch(() => undefined);
  };

  useEffect(() => {
    const id = stageIdRef.current;
    return () => {
      releasePlayback(id);
      try {
        player.muted = true;
        player.pause();
      } catch {
        // ignore if already released
      }
      persist(positionRef.current);
    };
  }, [videoId, player]);

  useEffect(() => {
    if (!sourceUri || !videoId) return undefined;
    let cancelled = false;
    const resumeFrom = player.currentTime > 1 ? player.currentTime : 0;
    (async () => {
      let resume = resumeFrom;
      if (resume < 1) {
        try {
          const raw = await AsyncStorage.getItem(PROGRESS_KEY);
          const saved = raw ? JSON.parse(raw)[videoId] : null;
          if (saved?.seconds > 1) resume = saved.seconds;
        } catch {
          resume = 0;
        }
      }
      const rate = player.playbackRate || 1;
      await player.replaceAsync({ uri: sourceUri, contentType: sourceKind });
      if (cancelled) return;
      activeUri.current = sourceUri;
      player.preservesPitch = true;
      player.playbackRate = rate;
      pendingResume.current = resume > 1 ? resume : 0;
      if (resume > 1) {
        player.currentTime = resume;
        positionRef.current = resume;
        setPosition(resume);
      }
      if (focusedRef.current && isAppInForeground()) {
        claimPlayback(stageIdRef.current, () => {
          try {
            player.pause();
          } catch {
            // ignore
          }
        });
        player.play();
      }
      setPlaybackError('');
    })().catch((error: unknown) => {
      if (!cancelled) setPlaybackError(error instanceof Error ? error.message : 'This video could not be played.');
    });
    return () => {
      cancelled = true;
    };
  }, [player, sourceKind, sourceUri, videoId]);

  useEffect(() => {
    const time = player.addListener('timeUpdate', ({ currentTime, bufferedPosition }) => {
      positionRef.current = currentTime;
      if (!dragging.current) setPosition(currentTime);
      if (Number.isFinite(bufferedPosition)) setBuffered(bufferedPosition);
      const total = player.duration;
      if (Number.isFinite(total) && total > 0) setDuration(total);
      if (currentTime > 1 && Date.now() - lastSaved.current > 5000) {
        lastSaved.current = Date.now();
        persist(currentTime);
      }
    });
    const play = player.addListener('playingChange', ({ isPlaying }) => {
      setPlaying(isPlaying);
      if (isPlaying) {
        claimPlayback(stageIdRef.current, () => {
          try {
            player.pause();
          } catch {
            // ignore
          }
        });
      } else {
        releasePlayback(stageIdRef.current);
      }
    });
    const playback = player.addListener('statusChange', ({ status: next, error }) => {
      setStatus(next);
      if (error?.message) setPlaybackError(error.message);
      if (next === 'readyToPlay') setPlaybackError('');
    });
    const subtitles = player.addListener('availableSubtitleTracksChange', ({ availableSubtitleTracks }) => {
      setTracks(availableSubtitleTracks);
    });
    const loaded = player.addListener('sourceLoad', () => {
      const resume = pendingResume.current;
      if (resume > 1) {
        player.currentTime = resume;
        positionRef.current = resume;
        setPosition(resume);
      }
    });
    return () => {
      time.remove();
      play.remove();
      playback.remove();
      subtitles.remove();
      loaded.remove();
    };
  }, [player, videoId]);

  useEffect(() => {
    if (!playing || settingsOpen) {
      setChrome(true);
      return undefined;
    }
    if (!chrome) return undefined;
    const timer = setTimeout(() => {
      if (!dragging.current) setChrome(false);
    }, HIDE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [chrome, playing, pulse, settingsOpen]);

  useEffect(() => {
    const offPause = onPauseAllPlayback(() => {
      try {
        playerRef.current.pause();
      } catch {
        // ignore
      }
    });
    const id = stageIdRef.current;
    return () => {
      offPause();
      releasePlayback(id);
      try {
        playerRef.current.pause();
        playerRef.current.replaceAsync(null as any).catch(() => {});
      } catch {
        // ignore
      }
    };
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      focusedRef.current = true;
      let subscription: ScreenOrientation.Subscription | undefined;
      let alive = true;
      ScreenOrientation.unlockAsync()
        .then(() => ScreenOrientation.getOrientationAsync())
        .then((orientation) => {
          if (alive && landscape(orientation) && !suppress.current) onExpandedChangeRef.current(true);
        })
        .catch(() => undefined);
      subscription = ScreenOrientation.addOrientationChangeListener((event) => {
        const turned = landscape(event.orientationInfo.orientation);
        if (turned) {
          if (!suppress.current) onExpandedChangeRef.current(true);
          return;
        }
        suppress.current = false;
        if (!pinned.current) onExpandedChangeRef.current(false);
      });
      return () => {
        alive = false;
        focusedRef.current = false;
        releasePlayback(stageIdRef.current);
        try {
          playerRef.current.pause();
        } catch {
          // ignore
        }
        subscription?.remove();
        ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => undefined);
      };
    }, []),
  );

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (settingsOpen) {
        setSettingsOpen(false);
        return true;
      }
      if (expandedRef.current) {
        pinned.current = false;
        suppress.current = true;
        onExpandedChangeRef.current(false);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [settingsOpen]);

  const previewRef = useRef<(x: number) => void>(() => undefined);
  const commitRef = useRef<(x: number) => void>(() => undefined);
  previewRef.current = (x: number) => {
    dragging.current = true;
    setDragTime(ratioToTime(x / (seekWidthRef.current || 1), durationRef.current));
  };
  commitRef.current = (x: number) => {
    const time = ratioToTime(x / (seekWidthRef.current || 1), durationRef.current);
    playerRef.current.currentTime = time;
    positionRef.current = time;
    setPosition(time);
    setDragTime(null);
    dragging.current = false;
    setPulse((value) => value + 1);
    persist(time);
  };
  const seekPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => previewRef.current(event.nativeEvent.locationX),
      onPanResponderMove: (event) => previewRef.current(event.nativeEvent.locationX),
      onPanResponderRelease: (event) => commitRef.current(event.nativeEvent.locationX),
      onPanResponderTerminate: () => {
        dragging.current = false;
        setDragTime(null);
      },
    }),
  ).current;

  const nudge = (delta: number) => {
    const time = seekTarget(player.currentTime, delta, knownDuration);
    player.currentTime = time;
    positionRef.current = time;
    setPosition(time);
    setPulse((value) => value + 1);
    persist(time);
  };

  const togglePlay = () => {
    if (player.playing) player.pause();
    else player.play();
    setPulse((value) => value + 1);
  };

  const chooseSpeed = (value: number) => {
    player.playbackRate = value;
    setSpeed(value);
    setPulse((valuePulse) => valuePulse + 1);
  };

  const chooseQuality = async (name: string) => {
    setQuality(name);
    const at = player.currentTime;
    const rate = player.playbackRate || speed;
    const wasPlaying = player.playing;
    const rendition = name === 'Auto' ? '' : mediaUrl(video?.renditions?.[name]) || '';
    const nextUri = rendition || sourceUri;
    if (nextUri && nextUri !== activeUri.current) {
      try {
        await player.replaceAsync({ uri: nextUri, contentType: nextUri.includes('.m3u8') ? 'hls' : 'auto' });
        activeUri.current = nextUri;
        player.preservesPitch = true;
        player.playbackRate = rate;
        if (at > 0.5) player.currentTime = at;
        if (wasPlaying) player.play();
        setPlaybackError('');
      } catch (error) {
        setPlaybackError(error instanceof Error ? error.message : 'This quality could not be played.');
      }
    }
    if (name === 'Auto' || rendition) {
      player.maxResolution = null;
    } else {
      const height = Number(name.replace('p', ''));
      player.maxResolution = height > 0 ? { width: Math.round(height * (16 / 9)), height } : null;
    }
    setSettingsOpen(false);
  };

  const chooseCaption = (track: SubtitleTrack | null) => {
    player.subtitleTrack = track;
    setCaptionLabel(track ? track.label || track.language : '');
    setSettingsOpen(false);
  };

  const retry = () => {
    const uri = activeUri.current || sourceUri;
    if (!uri) return;
    setPlaybackError('');
    player.replaceAsync({ uri, contentType: uri.includes('.m3u8') ? 'hls' : 'auto' })
      .then(() => player.play())
      .catch((error: unknown) => setPlaybackError(error instanceof Error ? error.message : 'This video could not be played.'));
  };

  const openFullscreen = () => {
    suppress.current = false;
    pinned.current = true;
    onExpandedChange(true);
  };

  const leaveFullscreen = () => {
    pinned.current = false;
    suppress.current = true;
    onExpandedChange(false);
  };

  const goBack = () => {
    persist(positionRef.current);
    onBack();
  };

  const edge = expanded
    ? {
        paddingTop: Math.max(insets.top, 8),
        paddingLeft: Math.max(insets.left, 12),
        paddingRight: Math.max(insets.right, 12),
        paddingBottom: Math.max(insets.bottom, 10),
      }
    : { paddingTop: 8, paddingLeft: 8, paddingRight: 8, paddingBottom: 4 };

  return (
    <View style={[styles.stage, expanded ? styles.stageExpanded : styles.stageInline]}>
      <StatusBar hidden={expanded} style="light" />
      {sourceUri ? (
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          nativeControls={false}
          surfaceType="textureView"
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.empty]} />
      )}
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => {
          if (settingsOpen) {
            setSettingsOpen(false);
            return;
          }
          if (!playing) {
            setChrome(true);
            return;
          }
          setChrome((visible) => !visible);
          setPulse((value) => value + 1);
        }}
        accessibilityLabel="Show or hide player controls"
      />
      {status === 'loading' && !playbackError ? <ActivityIndicator color="#FFFFFF" style={styles.spinner} pointerEvents="none" /> : null}
      {video?.status === 'processing' ? <Text style={styles.processing} pointerEvents="none">Preparing adaptive playback</Text> : null}
      {playbackError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{playbackError}</Text>
          <Pressable style={styles.retry} onPress={retry}><Text style={styles.retryText}>Try again</Text></Pressable>
        </View>
      ) : null}
      {chrome ? (
        <View style={[StyleSheet.absoluteFill, edge]} pointerEvents="box-none">
          <View style={styles.top} pointerEvents="box-none">
            <Pressable style={styles.round} onPress={goBack} accessibilityLabel="Back to Vision">
              <ChevronLeft color="#FFFFFF" size={26} />
            </Pressable>
            <Text style={styles.videoTitle} numberOfLines={1}>{video?.title || 'Vision'}</Text>
            <Pressable style={styles.round} onPress={() => setSettingsOpen(true)} accessibilityLabel="Playback settings">
              <Settings color="#FFFFFF" size={20} />
            </Pressable>
          </View>
          <View style={styles.center} pointerEvents="box-none">
            <Pressable style={styles.skip} onPress={() => nudge(-10)} accessibilityLabel="Rewind 10 seconds">
              <RotateCcw color="#FFFFFF" size={28} />
              <Text style={styles.skipLabel}>10</Text>
            </Pressable>
            <Pressable style={styles.play} onPress={togglePlay} accessibilityLabel={playing ? 'Pause' : 'Play'}>
              {playing ? <Pause color="#FFFFFF" size={34} /> : <Play color="#FFFFFF" size={34} />}
            </Pressable>
            <Pressable style={styles.skip} onPress={() => nudge(10)} accessibilityLabel="Forward 10 seconds">
              <RotateCw color="#FFFFFF" size={28} />
              <Text style={styles.skipLabel}>10</Text>
            </Pressable>
          </View>
          <View style={styles.bottom} pointerEvents="box-none">
            <Text style={styles.time}>{clock(shownTime)}</Text>
            <View
              style={styles.seekHit}
              onLayout={(event) => { seekWidthRef.current = event.nativeEvent.layout.width || 1; }}
              {...seekPan.panHandlers}
              accessibilityLabel="Seek"
            >
              <View style={styles.seekTrack}>
                <View style={[styles.seekBuffered, { width: `${bufferedRatio * 100}%` }]} />
                <View style={[styles.seekFill, { width: `${progress * 100}%` }]} />
              </View>
              <View style={[styles.thumb, { left: `${progress * 100}%` }]} />
            </View>
            <Text style={styles.time}>{clock(knownDuration)}</Text>
            <Pressable
              style={styles.round}
              onPress={expanded ? leaveFullscreen : openFullscreen}
              accessibilityLabel={expanded ? 'Exit full screen' : 'Full screen'}
            >
              {expanded ? <Minimize2 color="#FFFFFF" size={18} /> : <Maximize2 color="#FFFFFF" size={18} />}
            </Pressable>
          </View>
        </View>
      ) : null}
      {settingsOpen ? (
        <View style={[styles.settings, { marginBottom: Math.max(insets.bottom, 12), marginRight: Math.max(insets.right, 12) }]}>
          <Text style={styles.settingsTitle}>Quality</Text>
          <SettingRow label="Auto" detail="Adapts when several streams are available" selected={quality === 'Auto'} onPress={() => chooseQuality('Auto')} />
          {qualities.map((name) => (
            <SettingRow key={name} label={name} selected={quality === name} onPress={() => chooseQuality(name)} />
          ))}
          <Text style={styles.settingsTitle}>Speed</Text>
          <View style={styles.speedRow}>
            {SPEEDS.map((value) => (
              <Pressable key={value} style={[styles.speed, speed === value && styles.speedOn]} onPress={() => chooseSpeed(value)}>
                <Text style={[styles.speedText, speed === value && styles.speedTextOn]}>{value}x</Text>
              </Pressable>
            ))}
          </View>
          {tracks.length ? (
            <>
              <Text style={styles.settingsTitle}>Captions</Text>
              <SettingRow label="Off" selected={!captionLabel} onPress={() => chooseCaption(null)} />
              {tracks.map((track) => {
                const label = track.label || track.language || 'Captions';
                return <SettingRow key={label} label={label} selected={captionLabel === label} onPress={() => chooseCaption(track)} />;
              })}
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function SettingRow({ label, detail, selected, onPress }: { label: string; detail?: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable style={styles.row} onPress={onPress}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowLabel, selected && styles.rowLabelOn]}>{label}</Text>
        {detail ? <Text style={styles.rowDetail}>{detail}</Text> : null}
      </View>
      {selected ? <View style={styles.dot} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stage: { backgroundColor: '#000', overflow: 'hidden' },
  stageInline: { width: '100%', aspectRatio: 16 / 9 },
  stageExpanded: { flex: 1 },
  empty: { backgroundColor: '#000' },
  spinner: { position: 'absolute', alignSelf: 'center', top: '46%' },
  processing: { position: 'absolute', left: 16, bottom: 54, color: '#FFFFFF', fontWeight: '700' },
  errorBox: { position: 'absolute', left: 24, right: 24, top: '40%', alignItems: 'center' },
  errorText: { color: '#FFFFFF', textAlign: 'center', fontWeight: '700' },
  retry: { marginTop: 10, backgroundColor: '#2563EB', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  retryText: { color: '#FFFFFF', fontWeight: '800' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  videoTitle: { flex: 1, color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  center: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 28 },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  play: { width: 68, height: 68, borderRadius: 34, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  skip: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  skipLabel: { position: 'absolute', color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  time: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', minWidth: 42, textAlign: 'center' },
  seekHit: { flex: 1, height: 32, justifyContent: 'center' },
  seekTrack: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.28)', overflow: 'hidden' },
  seekBuffered: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.45)' },
  seekFill: { height: '100%', backgroundColor: '#2563EB' },
  thumb: { position: 'absolute', top: 9, width: 14, height: 14, borderRadius: 7, backgroundColor: '#2563EB', marginLeft: -7 },
  settings: { position: 'absolute', right: 12, bottom: 64, width: 280, maxWidth: '86%', backgroundColor: 'rgba(17,24,39,0.96)', borderRadius: 16, padding: 14 },
  settingsTitle: { color: '#9CA3AF', fontSize: 12, fontWeight: '800', marginTop: 8, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  rowLabel: { color: '#FFFFFF', fontWeight: '700' },
  rowLabelOn: { color: '#93C5FD' },
  rowDetail: { color: '#9CA3AF', fontSize: 12, marginTop: 2 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#2563EB' },
  speedRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  speed: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: 'rgba(255,255,255,0.08)' },
  speedOn: { backgroundColor: '#2563EB' },
  speedText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  speedTextOn: { color: '#FFFFFF' },
});

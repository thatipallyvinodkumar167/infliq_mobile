import React, { useRef, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, StyleSheet, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react-native';
import type { PostMusic } from '../../data/feedPosts';
import { fx } from '../../theme';
import { Video as ExpoVideo, posterFor } from '../media/ExpoVideo';
import { FingerHeartBurst } from '../ui/FingerHeartBurst';
import { ImagePositionIndicator } from './ImagePositionIndicator';
import { PostMusicControl } from './PostMusicControl';

interface Props {
  images: ImageSource[];
  /** Video of the first item. */
  videoUrl?: string;
  /** Video of each item, for posts with several; empty for photos. */
  videoUrls?: (string | undefined)[];
  isActive?: boolean;
  music: PostMusic | null;
  muted: boolean;
  onToggleMute: () => void;
  onTogglePlay?: () => void;
  onDoubleTapLike?: () => void;
  width: number;
  height: number;
}

export function PostMediaCarousel({
  images,
  videoUrl: firstVideoUrl,
  videoUrls,
  isActive = false,
  music,
  muted,
  onToggleMute,
  onTogglePlay,
  onDoubleTapLike,
  width,
  height,
}: Props) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const videoAt = (i: number) => (videoUrls ? videoUrls[i] : i === 0 ? firstVideoUrl : undefined);
  // Play, pause and sound belong to the item on screen.
  const videoUrl = videoAt(activeIndex);
  const lastTapRef = useRef(0);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleImagePress = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      lastTapRef.current = 0;
      if (tapTimerRef.current) {
        clearTimeout(tapTimerRef.current);
        tapTimerRef.current = null;
      }
      setBurstKey((k) => k + 1);
      onDoubleTapLike?.();
    } else {
      lastTapRef.current = now;
      if (videoUrl && onTogglePlay) {
        if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
        tapTimerRef.current = setTimeout(() => {
          tapTimerRef.current = null;
          onTogglePlay();
        }, 290);
      }
    }
  };

  const handleScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const idx = Math.round(offsetX / width);
    if (idx >= 0 && idx < images.length && idx !== activeIndex) {
      setActiveIndex(idx);
    }
  };

  return (
    <View style={[styles.container, { width, height }]}>
      <ScrollView
        horizontal
        pagingEnabled
        nestedScrollEnabled
        scrollEnabled={images.length > 1}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScrollEnd}
        onScrollEndDrag={handleScrollEnd}
        scrollEventThrottle={16}
        style={{ width, height, flexGrow: 0 }}
        contentContainerStyle={{ height }}
      >
        {images.map((src, i) => {
          const rawUri = typeof src === 'object' && src && 'uri' in src ? String((src as any).uri || '') : '';
          const isVid =
            Boolean(videoAt(i)) ||
            /\.(mp4|mov|m4v|webm|mkv)(\?|$)/i.test(rawUri);
          const vUri = videoAt(i) || rawUri;
          const posterUri = rawUri && rawUri !== vUri ? rawUri : posterFor(vUri);
          return (
            <Pressable key={i} onPress={handleImagePress} style={{ width, height, overflow: 'hidden', backgroundColor: isVid ? '#0D1117' : undefined }}>
              {isVid && vUri && isActive && activeIndex === i ? (
                <ExpoVideo
                  key={vUri}
                  source={{ uri: vUri }}
                  poster={posterUri}
                  style={{ width, height }}
                  resizeMode="contain"
                  shouldPlay
                  isLooping
                  isMuted={muted}
                />
              ) : isVid && posterUri ? (
                <Image source={{ uri: posterUri }} cachePolicy="memory-disk" style={{ width, height }} contentFit="contain" />
              ) : isVid ? (
                <View style={{ width, height, backgroundColor: '#0D1117' }} />
              ) : (
                <Image source={src} cachePolicy="memory-disk" style={{ width, height }} contentFit="cover" />
              )}
            </Pressable>
          );
        })}
      </ScrollView>

      <FingerHeartBurst triggerKey={burstKey} width={width} height={height} />

      {videoUrl && !isActive && onTogglePlay ? (
        <Pressable
          onPress={onTogglePlay}
          hitSlop={12}
          accessibilityLabel="Resume video"
          style={{
            position: 'absolute',
            alignSelf: 'center',
            top: Math.max(0, height / 2 - fx(28)),
            width: fx(56),
            height: fx(56),
            borderRadius: fx(28),
            backgroundColor: 'rgba(0,0,0,0.58)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Play size={fx(24)} color="#FFFFFF" fill="#FFFFFF" />
        </Pressable>
      ) : null}

      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0.57)', 'rgba(0,0,0,0.57)', 'rgba(102,102,102,0)']}
        locations={[0, 0.1128, 0.9459]}
        style={styles.topShade}
      />

      <ImagePositionIndicator total={images.length} activeIndex={activeIndex} />
      <PostMusicControl music={music} muted={muted} onToggleMute={onToggleMute} />
      {videoUrl && !music ? (
        <View
          style={{
            position: 'absolute',
            right: fx(12),
            bottom: fx(12),
            flexDirection: 'row',
            alignItems: 'center',
            gap: fx(8),
          }}
        >
          {onTogglePlay ? (
            <Pressable
              onPress={onTogglePlay}
              hitSlop={10}
              accessibilityLabel={isActive ? 'Pause video' : 'Play video'}
              style={{
                width: fx(32),
                height: fx(32),
                borderRadius: fx(16),
                backgroundColor: 'rgba(0,0,0,0.6)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {isActive ? <Pause size={fx(15)} color="#FFFFFF" /> : <Play size={fx(15)} color="#FFFFFF" fill="#FFFFFF" />}
            </Pressable>
          ) : null}
          <Pressable
            onPress={onToggleMute}
            hitSlop={10}
            style={{
              width: fx(32),
              height: fx(32),
              borderRadius: fx(16),
              backgroundColor: 'rgba(0,0,0,0.6)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {muted ? <VolumeX size={fx(16)} color="#FFFFFF" /> : <Volume2 size={fx(16)} color="#FFFFFF" />}
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#D9D9D9',
    overflow: 'hidden',
  },
  topShade: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    height: fx(94.33),
  },
});

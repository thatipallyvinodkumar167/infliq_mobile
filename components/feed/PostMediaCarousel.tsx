import React, { useRef, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, StyleSheet, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { PostMusic } from '../../data/feedPosts';
import { fx } from '../../theme';
import { FingerHeartBurst } from '../ui/FingerHeartBurst';
import { ImagePositionIndicator } from './ImagePositionIndicator';
import { PostMusicControl } from './PostMusicControl';

interface Props {
  images: ImageSource[];
  music: PostMusic | null;
  muted: boolean;
  onToggleMute: () => void;
  onDoubleTapLike?: () => void;
  width: number;
  height: number;
}

export function PostMediaCarousel({
  images,
  music,
  muted,
  onToggleMute,
  onDoubleTapLike,
  width,
  height,
}: Props) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const lastTapRef = useRef(0);

  const handleImagePress = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      lastTapRef.current = 0;
      setBurstKey((k) => k + 1);
      onDoubleTapLike?.();
    } else {
      lastTapRef.current = now;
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
        {images.map((src, i) => (
          <Pressable key={i} onPress={handleImagePress} style={{ width, height, overflow: 'hidden' }}>
            <Image source={src} style={{ width, height }} contentFit="cover" />
          </Pressable>
        ))}
      </ScrollView>

      <FingerHeartBurst triggerKey={burstKey} width={width} height={height} />

      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0.57)', 'rgba(0,0,0,0.57)', 'rgba(102,102,102,0)']}
        locations={[0, 0.1128, 0.9459]}
        style={styles.topShade}
      />

      <ImagePositionIndicator total={images.length} activeIndex={activeIndex} />
      <PostMusicControl music={music} muted={muted} onToggleMute={onToggleMute} />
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

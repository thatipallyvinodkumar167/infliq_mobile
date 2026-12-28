import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';
import { Music2, VolumeX } from 'lucide-react-native';
import type { PostMusic } from '../../data/feedPosts';
import { fx } from '../../theme';

interface Props {
  music: PostMusic | null;
  muted: boolean;
  onToggleMute: () => void;
}

/**
 * Conditional music control in the bottom-right corner of the post image.
 * Renders ONLY when `music` is present and `music.enabled` is true.
 */
export function PostMusicControl({ music, muted, onToggleMute }: Props) {
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.85, duration: 80, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }),
    ]).start();
  }, [muted, scale]);

  if (!music || !music.enabled) return null;

  return (
    <Animated.View style={[styles.wrap, { transform: [{ scale }] }]}>
      <Pressable
        onPress={onToggleMute}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={muted ? 'Unmute post music' : 'Mute post music'}
        style={({ pressed }) => [styles.btn, pressed && { opacity: 0.78 }]}
      >
        {muted ? (
          <VolumeX size={fx(16)} color="#FFFFFF" strokeWidth={2.2} />
        ) : (
          <Music2 size={fx(16)} color="#FFFFFF" strokeWidth={2.2} />
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    right: fx(14),
    bottom: fx(12),
    zIndex: 10,
  },
  btn: {
    width: fx(34),
    height: fx(34),
    borderRadius: fx(17),
    backgroundColor: 'rgba(16, 24, 40, 0.74)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },
});

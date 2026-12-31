import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Heart } from 'lucide-react-native';

interface Props {
  active: boolean;
  storyId: string;
}

const STREAM_HEARTS = [
  { offsetX: -18, delay: 0, size: 32, color: '#FF3B5C', drift: -14 },
  { offsetX: 16, delay: 220, size: 22, color: '#FF6B2C', drift: 18 },
  { offsetX: -28, delay: 440, size: 20, color: '#EC4899', drift: -10 },
  { offsetX: 8, delay: 660, size: 26, color: '#5F03FF', drift: 12 },
  { offsetX: -10, delay: 880, size: 24, color: '#FF3B5C', drift: 15 },
];

export function StoryLoveBurst({ active, storyId }: Props) {
  const streamAnims = useRef(STREAM_HEARTS.map(() => new Animated.Value(0))).current;
  const loopAnimsRef = useRef<Animated.CompositeAnimation[]>([]);

  useEffect(() => {
    loopAnimsRef.current.forEach((a) => a.stop());
    loopAnimsRef.current = [];
    streamAnims.forEach((a) => a.setValue(0));

    if (!active) return;

    const loops = streamAnims.map((animVal, idx) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(STREAM_HEARTS[idx].delay),
          Animated.timing(animVal, {
            toValue: 1,
            duration: 1250,
            useNativeDriver: true,
          }),
          Animated.timing(animVal, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ]),
      ),
    );
    loopAnimsRef.current = loops;
    loops.forEach((l) => l.start());

    return () => {
      loops.forEach((l) => l.stop());
      streamAnims.forEach((a) => a.setValue(0));
    };
  }, [active, storyId, streamAnims]);

  if (!active) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {STREAM_HEARTS.map((cfg, idx) => {
        const anim = streamAnims[idx];
        const translateY = anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -280],
        });
        const translateX = anim.interpolate({
          inputRange: [0, 0.5, 1],
          outputRange: [cfg.offsetX, cfg.offsetX + cfg.drift, cfg.offsetX - cfg.drift * 0.35],
        });
        const opacity = anim.interpolate({
          inputRange: [0, 0.14, 0.72, 1],
          outputRange: [0, 1, 0.92, 0],
        });
        const scale = anim.interpolate({
          inputRange: [0, 0.25, 1],
          outputRange: [0.45, 1.12, 0.85],
        });
        return (
          <Animated.View
            key={idx}
            style={[
              styles.streamHeart,
              {
                opacity,
                transform: [{ translateX }, { translateY }, { scale }],
              },
            ]}
          >
            <Heart size={cfg.size} color={cfg.color} fill={cfg.color} />
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  streamHeart: {
    position: 'absolute',
    right: 64,
    bottom: 28,
  },
});

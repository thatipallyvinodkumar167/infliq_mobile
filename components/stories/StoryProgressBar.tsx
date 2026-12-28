import React from 'react';
import { Animated, StyleSheet, View } from 'react-native';

interface Props {
  count: number;
  currentIndex: number;
  progress: Animated.Value;
}

export function StoryProgressBar({ count, currentIndex, progress }: Props) {
  return (
    <View style={styles.row}>
      {Array.from({ length: count }).map((_, i) => {
        if (i < currentIndex) {
          return (
            <View key={i} style={styles.track}>
              <View style={[styles.fill, { width: '100%' }]} />
            </View>
          );
        }
        if (i > currentIndex) {
          return <View key={i} style={styles.track} />;
        }
        const widthInterpolated = progress.interpolate({
          inputRange: [0, 1],
          outputRange: ['0%', '100%'],
        });
        return (
          <View key={i} style={styles.track}>
            <Animated.View style={[styles.fill, { width: widthInterpolated }]} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 12,
  },
  track: {
    flex: 1,
    height: 2.8,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.32)',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 2,
  },
});

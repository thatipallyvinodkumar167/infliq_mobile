import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { UserAvatar } from '../ui/UserAvatar';

interface Props {
  source?: ImageSource | null;
  viewed: boolean;
  size?: number;
}

/**
 * Instagram-style circular story avatar:
 * - Unviewed / partially viewed: Infliq brand gradient ring (#001487 -> #5F03FF -> #00B2FF) with white gap.
 * - Fully viewed: no border (clean circular avatar).
 */
export function StoryAvatar({ source, viewed, size = 38 }: Props) {
  const ringSize = size;
  const gapSize = size - 5;
  const imgSize = size - 8;

  if (viewed) {
    return (
      <View style={{ width: ringSize, height: ringSize, alignItems: 'center', justifyContent: 'center' }}>
        {source ? (
          <Image
            source={source}
            style={{ width: size - 4, height: size - 4, borderRadius: (size - 4) / 2 }}
            contentFit="cover"
          />
        ) : (
          <UserAvatar uri={null} size={size - 4} />
        )}
      </View>
    );
  }

  return (
    <LinearGradient
      colors={['#001487', '#5F03FF', '#7040BD', '#00B2FF']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.gradientRing,
        { width: ringSize, height: ringSize, borderRadius: ringSize / 2 },
      ]}
    >
      <View style={[styles.gap, { width: gapSize, height: gapSize, borderRadius: gapSize / 2 }]}>
        {source ? (
          <Image
            source={source}
            style={{ width: imgSize, height: imgSize, borderRadius: imgSize / 2 }}
            contentFit="cover"
          />
        ) : (
          <UserAvatar uri={null} size={imgSize} />
        )}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradientRing: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  greyRing: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#C4C9D4',
  },
  gap: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

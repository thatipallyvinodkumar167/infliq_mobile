import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { StoryItem } from '../../data/stories';
import { Video as ExpoVideo } from '../media/ExpoVideo';
import { infliqFonts } from '../../theme';

interface Props {
  item: StoryItem;
  paused: boolean;
  muted: boolean;
}

export function StoryMedia({ item, paused, muted }: Props) {
  return (
    <View style={styles.box}>
      {item.type === 'video' ? (
        <ExpoVideo
          source={item.media as number | string}
          style={StyleSheet.absoluteFill}
          shouldPlay={!paused}
          isMuted={muted}
          isLooping={false}
          resizeMode="cover"
        />
      ) : (
        <Image source={item.media} style={StyleSheet.absoluteFill} contentFit="cover" />
      )}

      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0.52)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.62)']}
        locations={[0, 0.22, 0.72, 1]}
        style={StyleSheet.absoluteFill}
      />

      {item.caption ? (
        <View style={styles.captionWrap} pointerEvents="none">
          <Text style={styles.caption}>{item.caption}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flex: 1,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#111526',
  },
  captionWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 20,
  },
  caption: {
    fontFamily: infliqFonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
});

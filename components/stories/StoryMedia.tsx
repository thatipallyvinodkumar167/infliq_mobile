import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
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
  const [loading, setLoading] = useState(item.type === 'image');

  useEffect(() => {
    setLoading(item.type === 'image');
  }, [item.id, item.type]);

  return (
    <View style={styles.box}>
      {item.type === 'video' ? (
        <ExpoVideo
          key={item.id}
          source={item.media as number | string}
          poster={item.thumbnailUrl}
          style={StyleSheet.absoluteFill}
          shouldPlay={!paused}
          isMuted={muted}
          isLooping={false}
          resizeMode="cover"
        />
      ) : (
        <Image
          source={item.media}
          placeholder={item.thumbnailUrl ? { uri: item.thumbnailUrl } : undefined}
          placeholderContentFit="cover"
          cachePolicy="memory-disk"
          transition={100}
          onLoadEnd={() => setLoading(false)}
          onError={() => setLoading(false)}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
        />
      )}

      {loading ? (
        <View style={styles.loaderWrap} pointerEvents="none">
          <ActivityIndicator size="small" color="#FFFFFF" />
        </View>
      ) : null}

      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0.52)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.62)']}
        locations={[0, 0.22, 0.72, 1]}
        style={StyleSheet.absoluteFill}
      />

      {item.caption && !/^Shared a new (story|post|short|video) on INFLIQ\.?$/i.test(item.caption.trim()) ? (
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
  loaderWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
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

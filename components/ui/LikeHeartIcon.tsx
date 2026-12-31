import React, { useEffect, useRef } from 'react';
import { Animated } from 'react-native';
import { Heart } from 'lucide-react-native';

interface Props {
  liked: boolean;
  size?: number;
  unlikedColor?: string;
  likedColor?: string;
}

export function LikeHeartIcon({
  liked,
  size = 21,
  unlikedColor = '#101828',
  likedColor = '#FF3B5C',
}: Props) {
  const scale = useRef(new Animated.Value(1)).current;
  const prevLiked = useRef(liked);

  useEffect(() => {
    if (liked && !prevLiked.current) {
      scale.setValue(0.72);
      Animated.spring(scale, {
        toValue: 1,
        friction: 4,
        tension: 140,
        useNativeDriver: true,
      }).start();
    }
    prevLiked.current = liked;
  }, [liked, scale]);

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Heart
        size={size}
        color={liked ? likedColor : unlikedColor}
        fill={liked ? likedColor : 'none'}
        strokeWidth={2.1}
      />
    </Animated.View>
  );
}

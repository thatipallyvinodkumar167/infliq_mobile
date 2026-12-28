import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Heart } from 'lucide-react-native';
import { fx } from '../../theme';

const HAND_HEART_ICON = require('../../assets/figma/feed/like.svg');

interface FingerHeartBurstProps {
  /** Increment each time a double-tap occurs to trigger the animation. */
  triggerKey: number;
  /** Icon size in design px (defaults to 68). */
  size?: number;
  /** Optional explicit container width/height to guarantee centering over media. */
  width?: number;
  height?: number;
}

export function FingerHeartBurst({ triggerKey, size = 68, width, height }: FingerHeartBurstProps) {
  const handScale = useRef(new Animated.Value(0)).current;
  const handRotate = useRef(new Animated.Value(0)).current;
  const handOpacity = useRef(new Animated.Value(0)).current;

  const h1Y = useRef(new Animated.Value(0)).current;
  const h1X = useRef(new Animated.Value(0)).current;
  const h1Scale = useRef(new Animated.Value(0)).current;
  const h1Opacity = useRef(new Animated.Value(0)).current;

  const h2Y = useRef(new Animated.Value(0)).current;
  const h2Scale = useRef(new Animated.Value(0)).current;
  const h2Opacity = useRef(new Animated.Value(0)).current;

  const h3Y = useRef(new Animated.Value(0)).current;
  const h3X = useRef(new Animated.Value(0)).current;
  const h3Scale = useRef(new Animated.Value(0)).current;
  const h3Opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (triggerKey <= 0) return;

    handScale.setValue(0.35);
    handRotate.setValue(-1);
    handOpacity.setValue(1);

    h1Y.setValue(0);
    h1X.setValue(0);
    h1Scale.setValue(0.2);
    h1Opacity.setValue(0);

    h2Y.setValue(0);
    h2Scale.setValue(0.2);
    h2Opacity.setValue(0);

    h3Y.setValue(0);
    h3X.setValue(0);
    h3Scale.setValue(0.2);
    h3Opacity.setValue(0);

    Animated.parallel([
      // Hand symbol pop + tilt + fade out
      Animated.sequence([
        Animated.parallel([
          Animated.spring(handScale, { toValue: 1.15, friction: 4, tension: 130, useNativeDriver: true }),
          Animated.timing(handRotate, { toValue: 0.4, duration: 180, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.spring(handScale, { toValue: 1.0, friction: 6, tension: 120, useNativeDriver: true }),
          Animated.timing(handRotate, { toValue: 0, duration: 140, useNativeDriver: true }),
        ]),
        Animated.delay(240),
        Animated.parallel([
          Animated.timing(handScale, { toValue: 0.88, duration: 220, useNativeDriver: true }),
          Animated.timing(handOpacity, { toValue: 0, duration: 220, useNativeDriver: true }),
        ]),
      ]),

      // Left floating heart above the hand
      Animated.sequence([
        Animated.delay(60),
        Animated.parallel([
          Animated.timing(h1Opacity, { toValue: 1, duration: 120, useNativeDriver: true }),
          Animated.spring(h1Scale, { toValue: 1, friction: 5, useNativeDriver: true }),
          Animated.timing(h1Y, { toValue: -fx(56), duration: 520, useNativeDriver: true }),
          Animated.timing(h1X, { toValue: -fx(26), duration: 520, useNativeDriver: true }),
        ]),
        Animated.timing(h1Opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
      ]),

      // Center floating heart above the fingertips
      Animated.sequence([
        Animated.delay(30),
        Animated.parallel([
          Animated.timing(h2Opacity, { toValue: 1, duration: 110, useNativeDriver: true }),
          Animated.spring(h2Scale, { toValue: 1.2, friction: 4, useNativeDriver: true }),
          Animated.timing(h2Y, { toValue: -fx(74), duration: 580, useNativeDriver: true }),
        ]),
        Animated.timing(h2Opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
      ]),

      // Right floating heart above the hand
      Animated.sequence([
        Animated.delay(90),
        Animated.parallel([
          Animated.timing(h3Opacity, { toValue: 1, duration: 120, useNativeDriver: true }),
          Animated.spring(h3Scale, { toValue: 0.95, friction: 5, useNativeDriver: true }),
          Animated.timing(h3Y, { toValue: -fx(52), duration: 520, useNativeDriver: true }),
          Animated.timing(h3X, { toValue: fx(28), duration: 520, useNativeDriver: true }),
        ]),
        Animated.timing(h3Opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
      ]),
    ]).start();
  }, [
    triggerKey,
    handOpacity,
    handRotate,
    handScale,
    h1Opacity,
    h1Scale,
    h1X,
    h1Y,
    h2Opacity,
    h2Scale,
    h2Y,
    h3Opacity,
    h3Scale,
    h3X,
    h3Y,
  ]);

  const spin = handRotate.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-14deg', '0deg', '14deg'],
  });

  const iconSize = fx(size);

  return (
    <View
      pointerEvents="none"
      style={[
        styles.overlay,
        width != null && height != null ? { width, height, top: 0, left: 0 } : StyleSheet.absoluteFillObject,
      ]}
    >
      {/* Floating love hearts above the hand */}
      <Animated.View
        style={[
          styles.floatingHeart,
          {
            opacity: h1Opacity,
            transform: [{ translateX: h1X }, { translateY: h1Y }, { scale: h1Scale }],
          },
        ]}
      >
        <Heart size={fx(22)} color="#FF6B93" fill="#FF6B93" />
      </Animated.View>

      <Animated.View
        style={[
          styles.floatingHeart,
          {
            opacity: h2Opacity,
            transform: [{ translateY: h2Y }, { scale: h2Scale }],
          },
        ]}
      >
        <Heart size={fx(28)} color="#FF3B5C" fill="#FF3B5C" />
      </Animated.View>

      <Animated.View
        style={[
          styles.floatingHeart,
          {
            opacity: h3Opacity,
            transform: [{ translateX: h3X }, { translateY: h3Y }, { scale: h3Scale }],
          },
        ]}
      >
        <Heart size={fx(20)} color="#FF3B5C" fill="#FF3B5C" />
      </Animated.View>

      {/* Finger-heart hand symbol (no white background) */}
      <Animated.View
        style={[
          styles.handWrap,
          {
            opacity: handOpacity,
            transform: [{ scale: handScale }, { rotate: spin }],
          },
        ]}
      >
        <Image
          source={HAND_HEART_ICON}
          style={{ width: iconSize, height: iconSize, tintColor: '#FF3B5C' }}
          contentFit="contain"
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 40,
  },
  floatingHeart: {
    position: 'absolute',
    marginTop: -fx(22),
  },
  handWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
});

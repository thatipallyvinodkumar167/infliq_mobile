import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { infliqFonts } from '../../theme';

export function BookingSuccessAnimation({ visible }: { visible: boolean }) {
  const scale = useRef(new Animated.Value(0.4)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const ringScale = useRef(new Animated.Value(0.6)).current;
  const ringOpacity = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    if (!visible) {
      scale.setValue(0.4);
      opacity.setValue(0);
      ringScale.setValue(0.6);
      ringOpacity.setValue(0.8);
      return;
    }
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.timing(ringScale, { toValue: 1.75, duration: 650, useNativeDriver: true }),
      Animated.timing(ringOpacity, { toValue: 0, duration: 650, useNativeDriver: true }),
    ]).start();
  }, [visible, scale, opacity, ringScale, ringOpacity]);

  if (!visible) return null;

  return (
    <Animated.View style={[styles.wrap, { opacity }]} pointerEvents="none">
      <Animated.View
        style={[
          styles.pulseRing,
          { transform: [{ scale: ringScale }], opacity: ringOpacity },
        ]}
      />
      <Animated.View style={[styles.circle, { transform: [{ scale }] }]}>
        <Check size={28} color="#FFFFFF" strokeWidth={3} />
      </Animated.View>
      <Text style={styles.label}>Booking Confirmed!</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  pulseRing: {
    position: 'absolute',
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(18, 183, 106, 0.32)',
  },
  circle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#12B76A',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#12B76A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  label: {
    marginTop: 8,
    fontFamily: infliqFonts.bold,
    fontSize: 13,
    color: '#12B76A',
  },
});

import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEventsBooking } from '../../hooks/useEventsBooking';
import { infliqFonts } from '../../theme';

export function BookingToast() {
  const insets = useSafeAreaInsets();
  const { latestToast, dismissToast } = useEventsBooking();
  const translateY = useRef(new Animated.Value(-90)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!latestToast) return;
    translateY.setValue(-90);
    opacity.setValue(0);
    Animated.parallel([
      Animated.spring(translateY, { toValue: 0, friction: 7, tension: 85, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
    ]).start();

    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(translateY, { toValue: -90, duration: 220, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start(() => dismissToast());
    }, 3400);

    return () => clearTimeout(timer);
  }, [latestToast, translateY, opacity, dismissToast]);

  if (!latestToast) return null;

  return (
    <Animated.View
      style={[
        styles.toast,
        {
          top: insets.top + 10,
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      <View style={styles.iconBox}>
        <CheckCircle2 size={20} color="#12B76A" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.headline} numberOfLines={1}>
          {latestToast.headline}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {latestToast.message}
        </Text>
      </View>
      <Pressable onPress={dismissToast} hitSlop={8}>
        <X size={16} color="#98A2B3" />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 100,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#101828',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 18,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(18, 183, 106, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headline: {
    fontFamily: infliqFonts.bold,
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  sub: {
    fontFamily: infliqFonts.medium,
    fontSize: 12,
    color: '#32D583',
    marginTop: 1,
  },
});

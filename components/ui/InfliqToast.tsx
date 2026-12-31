import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AlertCircle, BookmarkCheck, CheckCircle2, Sparkles } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fx, infliqFonts, useTheme } from '../../theme';

export type InfliqToastKind = 'published' | 'saved' | 'info' | 'error';

export interface InfliqToastPayload {
  title: string;
  message: string;
  kind?: InfliqToastKind;
}

type Listener = (payload: InfliqToastPayload) => void;
const listeners = new Set<Listener>();

export function showInfliqToast(payload: InfliqToastPayload) {
  listeners.forEach((fn) => fn(payload));
}

export function InfliqToastHost() {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const [toast, setToast] = useState<(InfliqToastPayload & { key: number }) | null>(null);
  const slide = useRef(new Animated.Value(-110)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    Animated.parallel([
      Animated.timing(slide, { toValue: -110, duration: 180, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
    ]).start(() => setToast(null));
  };

  useEffect(() => {
    const onShow: Listener = (payload) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setToast({ ...payload, key: Date.now() });
      slide.setValue(-110);
      opacity.setValue(0);
      shake.setValue(0);
      Animated.parallel([
        Animated.spring(slide, { toValue: 0, friction: 7, tension: 70, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      ]).start(() => {
        if (payload.kind === 'error') {
          Animated.sequence([
            Animated.timing(shake, { toValue: -7, duration: 55, useNativeDriver: true }),
            Animated.timing(shake, { toValue: 7, duration: 55, useNativeDriver: true }),
            Animated.timing(shake, { toValue: -5, duration: 50, useNativeDriver: true }),
            Animated.timing(shake, { toValue: 0, duration: 50, useNativeDriver: true }),
          ]).start();
        }
      });
      timerRef.current = setTimeout(dismiss, 2700);
    };
    listeners.add(onShow);
    return () => {
      listeners.delete(onShow);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!toast) return null;

  const isError = toast.kind === 'error';
  const Icon = isError
    ? AlertCircle
    : toast.kind === 'saved'
      ? BookmarkCheck
      : toast.kind === 'published'
        ? Sparkles
        : CheckCircle2;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        {
          top: Math.max(insets.top, fx(12)) + fx(6),
          transform: [{ translateY: slide }, { translateX: shake }],
          opacity,
        },
      ]}
    >
      <Pressable
        onPress={dismiss}
        style={[
          styles.card,
          {
            backgroundColor: theme.isDark ? 'rgba(20, 24, 38, 0.96)' : 'rgba(255, 255, 255, 0.97)',
            borderColor: isError
              ? 'rgba(255, 59, 92, 0.45)'
              : theme.isDark
                ? 'rgba(139, 92, 246, 0.45)'
                : 'rgba(95, 3, 255, 0.18)',
          },
        ]}
      >
        <LinearGradient
          colors={isError ? ['#FF3B5C', '#E11D48'] : ['#5F03FF', '#A855F7']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.iconBadge}
        >
          <Icon size={fx(18)} color="#FFFFFF" />
        </LinearGradient>
        <View style={styles.textCol}>
          <Text
            style={[styles.title, { color: theme.isDark ? '#FFFFFF' : '#101828' }]}
            numberOfLines={1}
          >
            {toast.title}
          </Text>
          <Text
            style={[styles.message, { color: theme.isDark ? '#CBD5E1' : '#475467' }]}
            numberOfLines={2}
          >
            {toast.message}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: fx(16),
    right: fx(16),
    zIndex: 9999,
    elevation: 20,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(12),
    paddingHorizontal: fx(14),
    paddingVertical: fx(12),
    borderRadius: fx(18),
    borderWidth: 1,
    shadowColor: '#5F03FF',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 10,
  },
  iconBadge: {
    width: fx(38),
    height: fx(38),
    borderRadius: fx(12),
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: fx(2),
  },
  title: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(14),
  },
  message: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(12.5),
    lineHeight: fx(17),
  },
});

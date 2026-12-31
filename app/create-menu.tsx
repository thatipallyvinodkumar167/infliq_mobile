import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fx, infliqFonts } from '../theme';

/* Create menu — Figma "Onlclick Post / Post Granted Access" 4:21321. Numbers are Figma px.
   The sheet is 466 tall and sits on the frame bottom (y 466). */

const A = {
  handle: require('../assets/figma/access/handle.svg'),
  post: require('../assets/figma/access/i-post.svg'),
  short: require('../assets/figma/access/i-short.svg'),
  story: require('../assets/figma/access/i-story.svg'),
  live: require('../assets/figma/access/i-live.svg'),
  verified: require('../assets/figma/access/i-verified.svg'),
};

const SHEET_TOP = 406;

type Item = {
  label: string;
  route: string;
  ty: number; // text top
  tx: number; // text left
  locked?: boolean;
  icon: { src: number; x: number; y: number; w: number; h: number };
};

const ITEMS: Item[] = [
  { label: 'Create a post', route: '/(tabs)/create?mode=post', ty: 472, tx: 106, icon: { src: A.post, x: 59, y: 471, w: 25.83, h: 25.83 } },
  { label: 'Create a short', route: '/(tabs)/create?mode=short', ty: 534, tx: 104, icon: { src: A.short, x: 59, y: 536, w: 25.83, h: 19.38 } },
  { label: 'Create a vision', route: '/(tabs)/create?mode=video', ty: 596.83, tx: 104, icon: { src: A.short, x: 59, y: 598.81, w: 25.83, h: 19.38 } },
  { label: 'Create a story', route: '/(tabs)/create?mode=story', ty: 659.83, tx: 106, icon: { src: A.story, x: 59, y: 658.83, w: 25.85, h: 25.85 } },
  { label: 'Go live', route: '/live-studio?mode=broadcast', ty: 722.69, tx: 105, icon: { src: A.live, x: 59, y: 722.67, w: 25.79, h: 25.66 } },
  { label: 'Verified voice', route: '/(tabs)/create?mode=verified', ty: 786.34, tx: 105, locked: true, icon: { src: A.verified, x: 59, y: 786.31, w: 21.95, h: 25.82 } },
];

export default function CreateMenu() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const extra = Math.max(0, insets.bottom - fx(20)); // keep the last row clear of the home indicator
  const sheetH = fx(868 - SHEET_TOP) + extra;
  const slide = useRef(new Animated.Value(sheetH)).current;

  useEffect(() => {
    Animated.timing(slide, { toValue: 0, duration: 180, useNativeDriver: true }).start();
  }, [slide]);

  const close = (then?: () => void) =>
    Animated.timing(slide, { toValue: sheetH, duration: 180, useNativeDriver: true }).start(() => {
      router.back();
      if (then) setTimeout(then, 0);
    });

  const ly = (fy: number) => fx(fy - SHEET_TOP);

  return (
    <View style={styles.root}>
      {/* Backdrop: rgba(0,0,0,0.43) with a 2px blur */}
      <Pressable style={StyleSheet.absoluteFill} onPress={() => close()}>
        <BlurView intensity={8} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.43)' }]} />
      </Pressable>

      <Animated.View style={[styles.sheet, { height: sheetH, transform: [{ translateY: slide }] }]}>
        <Image source={A.handle} style={{ position: 'absolute', left: fx(182), top: fx(18), width: fx(72), height: fx(4) }} />
        {ITEMS.map((it) => (
          <Pressable
            key={it.label}
            onPress={() => close(() => router.push(it.route as never))}
            style={({ pressed }) => [{ position: 'absolute', left: 0, right: 0, top: ly(it.ty - 16), height: fx(56), opacity: pressed ? 0.6 : 1 }]}
          >
            <Image source={it.icon.src} style={{ position: 'absolute', left: fx(it.icon.x), top: fx(it.icon.y - it.ty + 16), width: fx(it.icon.w), height: fx(it.icon.h) }} />
            <View style={{ position: 'absolute', left: fx(it.tx), top: fx(16), flexDirection: 'row', alignItems: 'center', gap: fx(10) }}>
              <Text style={styles.label}>{it.label}</Text>
              {it.locked && <Ionicons name="lock-closed" size={fx(18)} color="#7D3CF8" />}
            </View>
          </Pressable>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent' },
  // White sheet, 42 top radius, shadow 0 −10 24 rgba(0,0,0,.16)
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: fx(42),
    borderTopRightRadius: fx(42),
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 16,
    zIndex: 10,
  },
  label: { fontFamily: infliqFonts.medium, fontSize: fx(20), lineHeight: fx(24), color: '#3E3E3E' },
});

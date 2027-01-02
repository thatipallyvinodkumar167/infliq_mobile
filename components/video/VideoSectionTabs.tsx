import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { rtl } from '../ui/arrows';

export type VideoSection = 'shorts' | 'vision';

export function VideoSectionTabs({
  value,
  onChange,
  tone,
}: {
  value: VideoSection;
  onChange: (next: VideoSection) => void;
  tone: 'dark' | 'light';
}) {
  const insets = useSafeAreaInsets();
  const slide = useRef(new Animated.Value(value === 'shorts' ? 0 : 1)).current;
  useEffect(() => {
    Animated.spring(slide, { toValue: value === 'shorts' ? 0 : 1, useNativeDriver: true, bounciness: 0, speed: 18 }).start();
  }, [slide, value]);

  const color = tone === 'dark' ? '#FFFFFF' : '#111111';
  const muted = tone === 'dark' ? 'rgba(255,255,255,0.62)' : '#6B7280';

  return (
    <View style={[styles.bar, { paddingTop: insets.top + 8 }, tone === 'light' && styles.lightBar]} pointerEvents="box-none">
      <View style={styles.row}>
        {(['shorts', 'vision'] as const).map((tab) => (
          <Pressable key={tab} onPress={() => onChange(tab)} style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected: value === tab }}>
            <Text style={[styles.label, { color: value === tab ? color : muted }]}>{tab === 'shorts' ? 'Shorts' : 'Vision'}</Text>
          </Pressable>
        ))}
        <Animated.View
          style={[
            styles.indicator,
            {
              backgroundColor: tone === 'dark' ? '#FFFFFF' : '#2563EB',
              transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: rtl ? [-28, -118] : [28, 118] }) }],
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingBottom: 8, alignItems: 'center' },
  lightBar: { backgroundColor: '#FFFFFF', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E5E7EB' },
  row: { width: 210, height: 36, flexDirection: 'row', position: 'relative' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 17, fontWeight: '800', letterSpacing: -0.2 },
  indicator: { position: 'absolute', bottom: 0, width: 54, height: 3, borderRadius: 2 },
});

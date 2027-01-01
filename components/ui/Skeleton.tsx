import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, type ViewStyle } from 'react-native';
import { fx, useTheme } from '../../theme';

export function SkeletonBox({
  width,
  height,
  borderRadius = fx(8),
  style,
}: {
  width: number | `${number}%`;
  height: number;
  borderRadius?: number;
  style?: ViewStyle;
}) {
  const { theme } = useTheme();
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    // isInteraction: false, because on web a list waits for running interactions before it draws more rows.
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.9, duration: 750, useNativeDriver: true, isInteraction: false }),
        Animated.timing(pulse, { toValue: 0.45, duration: 750, useNativeDriver: true, isInteraction: false }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: theme.isDark ? '#1E2438' : '#E5E7EB',
          opacity: pulse,
        },
        style,
      ]}
    />
  );
}

export function FeedSkeleton() {
  return (
    <View style={{ paddingHorizontal: fx(16), paddingTop: fx(12), gap: fx(22) }}>
      {[0, 1].map((idx) => (
        <View key={idx} style={{ gap: fx(12) }}>
          <View style={styles.row}>
            <SkeletonBox width={fx(42)} height={fx(42)} borderRadius={fx(21)} />
            <View style={{ flex: 1, gap: fx(6) }}>
              <SkeletonBox width={fx(130)} height={fx(13)} />
              <SkeletonBox width={fx(80)} height={fx(10)} />
            </View>
          </View>
          <SkeletonBox width="100%" height={fx(360)} borderRadius={fx(20)} />
          <View style={[styles.row, { justifyContent: 'space-between' }]}>
            <View style={styles.row}>
              <SkeletonBox width={fx(56)} height={fx(24)} borderRadius={fx(12)} />
              <SkeletonBox width={fx(56)} height={fx(24)} borderRadius={fx(12)} />
              <SkeletonBox width={fx(44)} height={fx(24)} borderRadius={fx(12)} />
            </View>
            <SkeletonBox width={fx(28)} height={fx(28)} borderRadius={fx(14)} />
          </View>
          <SkeletonBox width="72%" height={fx(12)} />
        </View>
      ))}
    </View>
  );
}

export function ProfileGridSkeleton() {
  return (
    <View style={styles.gridWrap}>
      {[0, 1, 2, 3, 4, 5].map((idx) => (
        <SkeletonBox key={idx} width="48.5%" height={fx(185)} borderRadius={fx(20)} />
      ))}
    </View>
  );
}

export function NotificationsSkeleton() {
  return (
    <View style={{ paddingHorizontal: fx(16), paddingTop: fx(14), gap: fx(16) }}>
      <SkeletonBox width={fx(70)} height={fx(14)} />
      {[0, 1, 2, 3, 4, 5].map((idx) => (
        <View key={idx} style={styles.row}>
          <SkeletonBox width={fx(46)} height={fx(46)} borderRadius={fx(23)} />
          <View style={{ flex: 1, gap: fx(7) }}>
            <SkeletonBox width="78%" height={fx(13)} />
            <SkeletonBox width="45%" height={fx(10)} />
          </View>
          <SkeletonBox width={fx(46)} height={fx(46)} borderRadius={fx(10)} />
        </View>
      ))}
    </View>
  );
}

export function CommentsSkeleton() {
  return (
    <View style={{ paddingTop: fx(12), gap: fx(18) }}>
      {[0, 1, 2, 3].map((idx) => (
        <View key={idx} style={styles.row}>
          <SkeletonBox width={fx(44)} height={fx(44)} borderRadius={fx(22)} />
          <View style={{ flex: 1, gap: fx(7) }}>
            <SkeletonBox width={fx(110)} height={fx(12)} />
            <SkeletonBox width="82%" height={fx(11)} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function ShortsSkeleton() {
  return (
    <View style={{ flex: 1, backgroundColor: '#0B0D18', justifyContent: 'flex-end', padding: fx(20), paddingBottom: fx(100) }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View style={{ flex: 1, gap: fx(10) }}>
          <View style={styles.row}>
            <SkeletonBox width={fx(40)} height={fx(40)} borderRadius={fx(20)} />
            <SkeletonBox width={fx(130)} height={fx(14)} />
          </View>
          <SkeletonBox width="75%" height={fx(12)} />
          <SkeletonBox width="50%" height={fx(12)} />
        </View>
        <View style={{ gap: fx(16), alignItems: 'center' }}>
          <SkeletonBox width={fx(36)} height={fx(36)} borderRadius={fx(18)} />
          <SkeletonBox width={fx(36)} height={fx(36)} borderRadius={fx(18)} />
          <SkeletonBox width={fx(36)} height={fx(36)} borderRadius={fx(18)} />
        </View>
      </View>
    </View>
  );
}

export function StoryTraySkeleton({ count = 3 }: { count?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: fx(8) }}>
      {Array.from({ length: count }).map((_, idx) => (
        <SkeletonBox key={idx} width={fx(99)} height={fx(128)} borderRadius={fx(25)} />
      ))}
    </View>
  );
}

export function PeopleListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <View style={{ paddingHorizontal: fx(22), paddingTop: fx(14), gap: fx(18) }}>
      {Array.from({ length: rows }).map((_, idx) => (
        <View key={idx} style={styles.row}>
          <SkeletonBox width={fx(48)} height={fx(48)} borderRadius={fx(24)} />
          <View style={{ flex: 1, gap: fx(7) }}>
            <SkeletonBox width={fx(125)} height={fx(13)} />
            <SkeletonBox width="68%" height={fx(11)} />
          </View>
          <SkeletonBox width={fx(82)} height={fx(32)} borderRadius={fx(16)} />
        </View>
      ))}
    </View>
  );
}

export function SettingsListSkeleton() {
  return (
    <View style={{ paddingHorizontal: fx(22), paddingTop: fx(56), gap: fx(22) }}>
      <View style={[styles.row, { justifyContent: 'center', gap: fx(12) }]}>
        <SkeletonBox width={fx(57)} height={fx(57)} borderRadius={fx(28.5)} />
        <SkeletonBox width={fx(140)} height={fx(16)} />
      </View>
      {[0, 1, 2].map((group) => (
        <View key={group} style={{ gap: fx(14) }}>
          <SkeletonBox width={fx(130)} height={fx(13)} />
          {[0, 1, 2, 3].map((row) => (
            <View key={row} style={styles.row}>
              <SkeletonBox width={fx(22)} height={fx(22)} borderRadius={fx(6)} />
              <SkeletonBox width="65%" height={fx(14)} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(12),
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: fx(10),
    paddingTop: fx(4),
  },
});

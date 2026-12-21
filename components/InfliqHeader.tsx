import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MessageCircle, Search } from 'lucide-react-native';

export const INFLIQ_HEADER_HEIGHT = 56;

const INK = '#111827';

type Props = {
  tone?: 'light' | 'dark';
};

export function InfliqHeader({ tone = 'light' }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const dark = tone === 'dark';
  const iconColor = dark ? '#F8FAFC' : INK;

  return (
    <View style={[styles.wrap, dark ? styles.wrapDark : styles.wrapLight, { paddingTop: insets.top }]}>
      <View style={styles.row}>
        <Pressable
          style={styles.iconButton}
          onPress={() => router.push('/chat')}
          accessibilityLabel="Messages"
        >
          <MessageCircle size={24} color={iconColor} />
        </Pressable>
        <Pressable
          style={styles.iconButton}
          onPress={() => router.push('/search')}
          accessibilityLabel="Search"
        >
          <Search size={22} color={iconColor} />
        </Pressable>
        <View pointerEvents="none" style={styles.titleWrap}>
          <Text style={[styles.title, dark && styles.titleDark]}>Infliq</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    zIndex: 20,
  },
  wrapLight: {
    backgroundColor: '#FFFFFF',
  },
  wrapDark: {
    backgroundColor: 'rgba(2, 6, 23, 0.92)',
  },
  row: {
    height: INFLIQ_HEADER_HEIGHT,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: INK,
    letterSpacing: 0.2,
  },
  titleDark: {
    color: '#F8FAFC',
  },
});

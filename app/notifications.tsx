import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { socialV2Api } from '../services/infliqApi';
import { authFonts, fx, infliqFonts } from '../theme';

/* Notifications — Figma 4:21797. Numbers are Figma px (430 × 932 frame). */

const A = {
  back: require('../assets/figma/notifications/back.svg'),
  filter: require('../assets/figma/notifications/filter.svg'),
  headerLine: require('../assets/figma/notifications/header-line.svg'),
  divider: require('../assets/figma/notifications/divider.svg'),
  on: require('../assets/figma/notifications/circle-on.svg'),
  off: require('../assets/figma/notifications/circle-off.svg'),
  tick: require('../assets/figma/notifications/tick.svg'),
};

type Item = { id: string; name: string; time: string; avatar: number; y: number };

const ITEMS: Item[] = [
  { id: 'n1', name: 'Milky', time: '1h', y: 191, avatar: require('../assets/figma/notifications/avatar-1.png') },
  { id: 'n2', name: 'Seth', time: '1h', y: 276, avatar: require('../assets/figma/notifications/avatar-2.png') },
  { id: 'n3', name: 'Yame', time: '1h', y: 361, avatar: require('../assets/figma/notifications/avatar-3.png') },
  { id: 'n4', name: 'Rosy', time: '1h', y: 446, avatar: require('../assets/figma/notifications/avatar-4.png') },
  { id: 'n5', name: 'Arak', time: '1h', y: 581, avatar: require('../assets/figma/notifications/avatar-5.png') },
  { id: 'n6', name: 'Jobin', time: '1h', y: 666, avatar: require('../assets/figma/notifications/avatar-6.png') },
  { id: 'n7', name: 'Vicky', time: '1h', y: 751, avatar: require('../assets/figma/notifications/avatar-7.png') },
  { id: 'n8', name: 'Sima', time: '1h', y: 836, avatar: require('../assets/figma/notifications/avatar-8.png') },
];

const DIVIDERS = [176, 263, 345, 432, 512, 572, 652, 735, 818];
const PILLS = [
  { label: 'Today', y: 127, textX: 180 },
  { label: 'Yesterday', y: 525, textX: 169 },
];

const HEADER_Y = 35; // top of the back button in Figma
const LIST_TOP = 119; // header divider

export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [accepted, setAccepted] = useState<Record<string, boolean>>({ n1: true });
  const [items, setItems] = useState<Item[]>(ITEMS);

  useEffect(() => {
    socialV2Api
      .getIncomingRequests()
      .then((res: any) => {
        const list = res?.requests || res?.data || (Array.isArray(res) ? res : []);
        if (Array.isArray(list) && list.length > 0) {
          setItems(
            list.slice(0, ITEMS.length).map((r: any, idx: number) => ({
              id: r.id || ITEMS[idx].id,
              name: r.fromUser?.name || r.fromUser?.username || ITEMS[idx].name,
              time: r.createdAt ? 'now' : ITEMS[idx].time,
              y: ITEMS[idx].y,
              avatar: ITEMS[idx].avatar,
            })),
          );
        }
      })
      .catch(() => {});
  }, []);
  const shift = Math.max(insets.top, fx(HEADER_Y)) - fx(HEADER_Y);
  const y = (fy: number) => shift + fx(fy);
  const ly = (fy: number) => fx(fy - LIST_TOP); // y inside the list

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      {/* Grey header fade */}
      <LinearGradient
        colors={['#E4E4E4', 'rgba(255,255,255,0)']}
        locations={[0.30978, 0.93857]}
        style={[styles.fade, { top: y(-66), height: fx(329) }]}
      />

      <ScrollView
        style={{ position: 'absolute', left: 0, right: 0, top: y(LIST_TOP), bottom: 0 }}
        contentContainerStyle={{ height: fx(893 - LIST_TOP) + insets.bottom + fx(24) }}
        showsVerticalScrollIndicator={false}
      >
        {PILLS.map((p) => (
          <View key={p.label} style={[styles.pillWrap, { top: ly(p.y) }]}>
            <View style={styles.pill}>
              <Text style={styles.pillText}>{p.label}</Text>
            </View>
          </View>
        ))}

        {DIVIDERS.map((d) => (
          <Image key={d} source={A.divider} style={[styles.divider, { top: ly(d) - 1 }]} />
        ))}

        {items.map((it) => {
          const on = !!accepted[it.id];
          return (
            <View key={it.id} style={{ position: 'absolute', left: 0, right: 0, top: ly(it.y), height: fx(57) }}>
              <Image source={it.avatar} style={styles.avatar} contentFit="cover" />
              <Text style={[styles.name, { top: fx(1) }]}>{it.name}</Text>
              <Text style={[styles.time, { top: fx(1) }]}>{it.time}</Text>
              <Text style={[styles.desc, { top: fx(25) }]} numberOfLines={1}>
                has requested to follow you
              </Text>
              <Pressable
                onPress={() => {
                  const next = !on;
                  setAccepted((m) => ({ ...m, [it.id]: next }));
                  if (next) socialV2Api.acceptRequest(it.id).catch(() => {});
                  else socialV2Api.rejectRequest(it.id).catch(() => {});
                }}
                hitSlop={8}
                accessibilityLabel={on ? `Undo accept ${it.name}` : `Accept ${it.name}`}
                style={styles.check}
              >
                <Image source={on ? A.on : A.off} style={{ width: fx(36), height: fx(36) }} />
                <Image source={A.tick} style={styles.tick} />
              </Pressable>
            </View>
          );
        })}
      </ScrollView>

      {/* Header */}
      <Text style={[styles.title, { top: y(47) }]}>Notifications</Text>
      <Pressable onPress={() => router.back()} style={{ position: 'absolute', left: fx(24), top: y(35) }} accessibilityLabel="Back">
        <Image source={A.back} style={{ width: fx(48), height: fx(48) }} />
      </Pressable>
      <Pressable style={{ position: 'absolute', left: fx(341.67), top: y(17) }} accessibilityLabel="Filter">
        <Image source={A.filter} style={{ width: fx(84), height: fx(84) }} />
      </Pressable>
      <Image source={A.headerLine} style={{ position: 'absolute', left: 0, top: y(LIST_TOP) - 1, width: fx(430), height: 1 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  fade: {
    position: 'absolute',
    left: fx(-17),
    width: fx(462),
    opacity: 0.9,
  },
  title: {
    position: 'absolute',
    left: 0,
    width: fx(424),
    textAlign: 'center',
    fontFamily: infliqFonts.bold,
    fontSize: fx(20),
    lineHeight: fx(24),
    color: '#000000',
  },
  pillWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  pill: {
    minWidth: fx(83),
    height: fx(34),
    paddingHorizontal: fx(16),
    borderRadius: fx(30),
    backgroundColor: '#EFEFEF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: { fontFamily: authFonts.regular, fontSize: fx(15), color: '#000000' },
  divider: { position: 'absolute', left: fx(23), width: fx(384), height: 1 },
  avatar: { position: 'absolute', left: fx(24), top: 0, width: fx(57), height: fx(57), borderRadius: fx(28.5) },
  name: {
    position: 'absolute',
    left: fx(100),
    fontFamily: infliqFonts.medium,
    fontSize: fx(18),
    lineHeight: fx(24),
    color: '#000000',
  },
  time: {
    position: 'absolute',
    left: fx(167),
    width: fx(40),
    textAlign: 'center',
    fontFamily: infliqFonts.regular,
    fontSize: fx(17),
    lineHeight: fx(24),
    color: '#000000',
    opacity: 0.3,
  },
  desc: {
    position: 'absolute',
    left: fx(100),
    width: fx(307),
    fontFamily: infliqFonts.regular,
    fontSize: fx(17),
    lineHeight: fx(24),
    color: '#000000',
    opacity: 0.6,
  },
  check: { position: 'absolute', left: fx(371), top: fx(13), width: fx(36), height: fx(36) },
  tick: { position: 'absolute', left: fx(8), top: fx(7), width: fx(19), height: fx(19) },
});

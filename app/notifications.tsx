import React, { useState } from 'react';
import {
  Image,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Check, ChevronLeft, ListFilter } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme';

const TODAY_ITEMS = [
  { id: 'n1', name: 'Milky', time: '1h', accepted: true, avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=120&q=80' },
  { id: 'n2', name: 'Seth', time: '1h', accepted: false, avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=120&q=80' },
  { id: 'n3', name: 'Yame', time: '1h', accepted: false, avatar: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=120&q=80' },
  { id: 'n4', name: 'Rosy', time: '1h', accepted: false, avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&q=80' },
];

const YESTERDAY_ITEMS = [
  { id: 'n5', name: 'Arak', time: '1h', accepted: false, avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120&q=80' },
  { id: 'n6', name: 'Jobin', time: '1h', accepted: false, avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&q=80' },
  { id: 'n7', name: 'Vicky', time: '1h', accepted: false, avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=120&q=80' },
  { id: 'n8', name: 'Sima', time: '1h', accepted: false, avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=120&q=80' },
];

// Exact match for Figma 4:21797 / 3:22090 (Notifications)
export default function NotificationsScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const [acceptedMap, setAcceptedMap] = useState<Record<string, boolean>>({ n1: true });

  const toggleAccept = (id: string) => {
    setAcceptedMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderRow = (item: { id: string; name: string; time: string; avatar: string }) => {
    const accepted = Boolean(acceptedMap[item.id]);
    return (
      <View
        key={item.id}
        style={[styles.row, { borderBottomColor: theme.colors.borderSubtle }]}
      >
        <Image source={{ uri: item.avatar }} style={styles.avatar} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Text style={[styles.name, { color: theme.colors.textPrimary }]}>{item.name}</Text>
            <Text style={{ color: theme.colors.textMuted, fontSize: 13 }}>{item.time}</Text>
          </View>
          <Text style={[styles.sub, { color: theme.colors.textSecondary }]}>
            has requested to follow you
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => toggleAccept(item.id)}
          style={[
            styles.checkCircle,
            { backgroundColor: accepted ? '#5F03FF' : theme.isDark ? '#374151' : '#C4C4C4' },
          ]}
        >
          <Check size={16} color="#FFFFFF" strokeWidth={2.8} />
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.surfaceDefault }]} edges={['top']}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      {/* Exact Figma Header */}
      <View style={[styles.header, { borderBottomColor: theme.colors.borderSubtle }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.circleBtn, { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.12)' : '#E5E7EB' }]}
        >
          <ChevronLeft size={20} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.colors.textPrimary }]}>Notifications</Text>
        <TouchableOpacity
          style={[styles.circleBtn, { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.12)' : '#E5E7EB' }]}
        >
          <ListFilter size={19} color={theme.colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.pillWrap}>
          <View style={[styles.datePill, { backgroundColor: theme.colors.surfaceElevated }]}>
            <Text style={[styles.datePillText, { color: theme.colors.textPrimary }]}>Today</Text>
          </View>
        </View>
        {TODAY_ITEMS.map(renderRow)}

        <View style={[styles.pillWrap, { marginTop: 18 }]}>
          <View style={[styles.datePill, { backgroundColor: theme.colors.surfaceElevated }]}>
            <Text style={[styles.datePillText, { color: theme.colors.textPrimary }]}>Yesterday</Text>
          </View>
        </View>
        {YESTERDAY_ITEMS.map(renderRow)}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 18, fontWeight: '700' },
  body: { paddingHorizontal: 18, paddingBottom: 32 },
  pillWrap: { alignItems: 'center', paddingVertical: 14 },
  datePill: { paddingHorizontal: 18, paddingVertical: 7, borderRadius: 999 },
  datePillText: { fontSize: 13, fontWeight: '600' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  avatar: { width: 48, height: 48, borderRadius: 24 },
  name: { fontSize: 15, fontWeight: '700' },
  sub: { fontSize: 13, marginTop: 2 },
  checkCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

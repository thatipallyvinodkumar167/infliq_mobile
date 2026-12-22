import React, { useState } from 'react';
import {
  Alert,
  Dimensions,
  Image,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Bell,
  Bookmark,
  ChevronDown,
  Heart,
  LayoutGrid,
  Menu,
  PlayCircle,
  Tag,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../theme';

const { width: SCREEN_W } = Dimensions.get('window');
const COL_W = (SCREEN_W - 44) / 2;

const LEFT_MASONRY = [
  { id: 'm1', h: 170, uri: 'https://images.unsplash.com/photo-1541701494587-cb58502866ab?w=500&q=80' },
  { id: 'm2', h: 175, uri: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=500&q=80' },
  { id: 'm3', h: 150, uri: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=500&q=80' },
];

const RIGHT_MASONRY = [
  { id: 'm4', h: 356, uri: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=600&q=80' },
  { id: 'm5', h: 150, uri: 'https://images.unsplash.com/photo-1557672172-298e090bd0f1?w=500&q=80' },
];

type ProfileIconTab = 'grid' | 'shorts' | 'saved' | 'liked' | 'tagged';

// Exact match for Figma 4:20824 / 3:21113 (Profile)
export default function ProfileScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const [activeTab, setActiveTab] = useState<ProfileIconTab>('grid');

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.surfaceDefault }]} edges={['top']}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      {/* Exact Figma Header: Bell Circle (left) | John Doe ⌄ (center) | Hamburger Menu Circle (right) */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.push('/notifications' as never)}
          style={[styles.circleBtn, { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.12)' : '#E5E7EB' }]}
        >
          <Bell size={19} color={theme.colors.textPrimary} fill={theme.colors.textPrimary} />
          <View style={styles.redDot} />
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.push('/login' as never)} style={styles.nameDrop}>
          <Text style={[styles.headerName, { color: theme.colors.textPrimary }]}>John Doe</Text>
          <ChevronDown size={18} color={theme.colors.textPrimary} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.push('/account-settings' as never)}
          style={[styles.circleBtn, { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.12)' : '#E5E7EB' }]}
        >
          <Menu size={20} color={theme.colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
        {/* Avatar with Lime-Purple Gradient Ring + 4 Inline Stats */}
        <View style={styles.profileTop}>
          <LinearGradient
            colors={['#B4F000', '#5F03FF']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.avatarRing}
          >
            <View style={[styles.avatarGap, { backgroundColor: theme.colors.surfaceDefault }]}>
              <Image
                source={{ uri: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=240&q=80' }}
                style={styles.avatarImg}
              />
            </View>
          </LinearGradient>

          <View style={styles.statsRow}>
            <TouchableOpacity onPress={() => router.push('/following-list' as never)} style={styles.statCol}>
              <Text style={[styles.statNum, { color: theme.colors.textPrimary }]}>364</Text>
              <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Following</Text>
            </TouchableOpacity>
            <View style={styles.statCol}>
              <Text style={[styles.statNum, { color: theme.colors.textPrimary }]}>20.5k</Text>
              <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Followers</Text>
            </View>
            <View style={styles.statCol}>
              <Text style={[styles.statNum, { color: theme.colors.textPrimary }]}>189</Text>
              <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Posts</Text>
            </View>
            <View style={styles.statCol}>
              <Text style={[styles.statNum, { color: theme.colors.textPrimary }]}>45</Text>
              <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Shorts</Text>
            </View>
          </View>
        </View>

        {/* Bio Block */}
        <View style={styles.bioBlock}>
          <Text style={[styles.bioTitle, { color: theme.colors.textPrimary }]}>
            John Doe | Designer
          </Text>
          <Text style={[styles.bioText, { color: theme.colors.textSecondary }]}>
            UI designer | Product designer | Product Manager{'\n'}
            Available For New projects, Let's Chat
          </Text>
          <Text style={[styles.bioEmail, { color: theme.isDark ? '#A78BFA' : theme.colors.primary }]}>
            Johndesign@gmail.com
          </Text>
        </View>

        {/* Exact Figma Action Pills: Light (Grey + Charcoal), Dark (Navy bordered + Vibrant Purple #5F03FF) */}
        <View style={styles.btnRow}>
          <TouchableOpacity
            onPress={() => router.push('/account-settings?section=personal' as never)}
            style={[
              styles.editPill,
              theme.isDark
                ? { backgroundColor: '#161B2E', borderWidth: 1, borderColor: '#2D354C' }
                : { backgroundColor: '#EFEFEF' },
            ]}
          >
            <Text style={[styles.editPillText, { color: theme.colors.textPrimary }]}>
              Edit Profile
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => Alert.alert('Contact', 'Johndesign@gmail.com')}
            style={[
              styles.contactPill,
              { backgroundColor: theme.isDark ? '#5F03FF' : '#262626' },
            ]}
          >
            <Text style={[styles.contactPillText, { color: '#FFFFFF' }]}>
              Contact
            </Text>
          </TouchableOpacity>
        </View>

        {/* 5 Icon Tabs: Grid | Play | Bookmark | Heart | Tag */}
        <View style={[styles.iconTabsRow, { borderBottomColor: theme.colors.borderSubtle }]}>
          {(
            [
              { key: 'grid', Icon: LayoutGrid },
              { key: 'shorts', Icon: PlayCircle },
              { key: 'saved', Icon: Bookmark },
              { key: 'liked', Icon: Heart },
              { key: 'tagged', Icon: Tag },
            ] as const
          ).map(({ key, Icon }) => {
            const active = activeTab === key;
            return (
              <TouchableOpacity
                key={key}
                onPress={() => setActiveTab(key)}
                style={styles.iconTabBtn}
              >
                <Icon
                  size={22}
                  color={active ? '#5F03FF' : theme.colors.textSecondary}
                  fill={active && key === 'grid' ? '#5F03FF' : 'transparent'}
                />
                {active ? <View style={styles.activeIndicator} /> : null}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Exact Figma 2-Column Masonry Photo Grid (borderRadius: 20) */}
        <View style={styles.masonryRow}>
          <View style={styles.masonryCol}>
            {LEFT_MASONRY.map((item) => (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.9}
                onPress={() => router.push('/(tabs)/explore-screen' as never)}
              >
                <Image
                  source={{ uri: item.uri }}
                  style={[styles.masonryImg, { height: item.h }]}
                  resizeMode="cover"
                />
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.masonryCol}>
            {RIGHT_MASONRY.map((item) => (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.9}
                onPress={() => router.push('/(tabs)/shorts' as never)}
              >
                <Image
                  source={{ uri: item.uri }}
                  style={[styles.masonryImg, { height: item.h }]}
                  resizeMode="cover"
                />
              </TouchableOpacity>
            ))}
          </View>
        </View>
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
    paddingVertical: 10,
  },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  redDot: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#F04438',
  },
  nameDrop: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  headerName: { fontSize: 17, fontWeight: '700' },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 12,
    gap: 14,
  },
  avatarRing: {
    width: 82,
    height: 82,
    borderRadius: 41,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarGap: {
    width: 76,
    height: 76,
    borderRadius: 38,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: { width: 72, height: 72, borderRadius: 36 },
  statsRow: { flex: 1, flexDirection: 'row', justifyContent: 'space-between' },
  statCol: { alignItems: 'center' },
  statNum: { fontSize: 17, fontWeight: '800' },
  statLabel: { fontSize: 11, marginTop: 2 },
  bioBlock: { paddingHorizontal: 18, paddingTop: 14, gap: 4 },
  bioTitle: { fontSize: 16, fontWeight: '800' },
  bioText: { fontSize: 13, lineHeight: 19 },
  bioEmail: { fontSize: 13, fontWeight: '600', marginTop: 2 },
  btnRow: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 16,
  },
  editPill: {
    flex: 1,
    height: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editPillText: { fontSize: 14, fontWeight: '700' },
  contactPill: {
    flex: 1,
    height: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactPillText: { fontSize: 14, fontWeight: '700' },
  iconTabsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 18,
    borderBottomWidth: 1,
  },
  iconTabBtn: {
    alignItems: 'center',
    paddingVertical: 12,
    width: 48,
    position: 'relative',
  },
  activeIndicator: {
    position: 'absolute',
    bottom: 0,
    width: 32,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#5F03FF',
  },
  masonryRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 12,
  },
  masonryCol: { width: COL_W, gap: 12 },
  masonryImg: { width: '100%', borderRadius: 20 },
});

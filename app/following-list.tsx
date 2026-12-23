import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fx, infliqFonts } from '../theme';
import { authApi, socialApi, type UserSummary } from '../services/api';

/* Following List — Figma 4:24786. Numbers are Figma px (430 × 932 frame). */

const A = {
  back: require('../assets/figma/following/back.svg'),
  search: require('../assets/figma/following/search.svg'),
  chevron: require('../assets/figma/following/chevron-right.svg'),
  john: require('../assets/figma/following/john.png'),
  divider: require('../assets/figma/following/divider.png'),
  headerDivider: require('../assets/figma/following/header-divider.svg'),
  avatarBg: require('../assets/figma/following/avatar-bg.svg'),
};

type Row = { id: string; name: string; handle: string; about: string; avatar?: string | null };

/** Shown until the signed-in user's real following list loads (and as the design reference). */
const SAMPLE: Row[] = [
  { id: 'f1', name: 'Maya Chen', handle: 'mayachen', about: 'Design & everyday life' },
  { id: 'f2', name: 'Alex Rivera', handle: 'alexrivera', about: 'Photography' },
  { id: 'f3', name: 'Sofia Patel', handle: 'sofiapatel', about: 'Art & culture' },
  { id: 'f4', name: 'Noah Williams', handle: 'noahw', about: 'Creative direction' },
  { id: 'f5', name: 'Emma Wilson', handle: 'emmawilson', about: 'Travel stories' },
  { id: 'f6', name: 'Liam Park', handle: 'liampark', about: 'Music & more' },
];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');

const Divider = () => <Image source={A.divider} style={styles.divider} contentFit="fill" />;

export default function FollowingListScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [rows, setRows] = useState<Row[]>(SAMPLE);
  const [total, setTotal] = useState(246);
  const [me, setMe] = useState<{ name: string; avatar?: string | null }>({ name: 'John Doe' });
  const [unfollowed, setUnfollowed] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'Default' | 'Name'>('Default');

  const load = useCallback(async () => {
    try {
      const res = await authApi.getMe();
      setMe({ name: res.user.name || 'John Doe', avatar: res.user.avatar });
      const list = await socialApi.getFollowing(res.user.id, 100, 0);
      const raw: unknown[] = list.followingUsers?.length ? list.followingUsers : list.following || [];
      const users = raw.filter((u): u is UserSummary => !!u && typeof u === 'object' && 'id' in u);
      if (users.length) {
        setRows(users.map((u) => ({ id: u.id, name: u.name || u.username, handle: u.username, about: '', avatar: u.avatar })));
        setTotal(users.length);
      }
    } catch {
      /* keep the sample list */
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (row: Row) => {
    const next = !unfollowed[row.id];
    setUnfollowed((m) => ({ ...m, [row.id]: next }));
    try {
      if (!row.id.startsWith('f')) await (next ? socialApi.unfollow(row.id) : socialApi.follow(row.id));
    } catch {
      setUnfollowed((m) => ({ ...m, [row.id]: !next }));
    }
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? rows.filter((r) => `${r.name} ${r.handle} ${r.about}`.toLowerCase().includes(q)) : rows;
    return sort === 'Name' ? [...list].sort((a, b) => a.name.localeCompare(b.name)) : list;
  }, [rows, query, sort]);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between' }} showsVerticalScrollIndicator={false}>
        <View>
          {/* Navigation: gradient #E4E4E4 → white, pt 40, row 88 tall */}
          <LinearGradient colors={['#E4E4E4', '#FFFFFF']} style={{ paddingTop: Math.max(insets.top, fx(40)) }}>
            <View style={styles.nav}>
              <Pressable onPress={() => router.back()} accessibilityLabel="Back">
                <Image source={A.back} style={{ width: fx(48), height: fx(48) }} />
              </Pressable>
              <Text style={styles.navTitle}>Following List</Text>
              <View style={{ width: fx(48), height: fx(48) }} />
            </View>
          </LinearGradient>
          <Image source={A.headerDivider} style={{ width: '100%', height: 1 }} contentFit="fill" />

          <View style={styles.content}>
            <View style={styles.contextRow}>
              <Text style={styles.small2}>Community Settings</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(8) }}>
                <Image source={me.avatar ? { uri: me.avatar } : A.john} style={styles.meAvatar} contentFit="cover" />
                <Text style={[styles.small2, { color: '#000000' }]}>{me.name}</Text>
              </View>
            </View>

            <View style={{ gap: fx(6) }}>
              <Text style={styles.h1}>Following · {total}</Text>
              <Text style={styles.body2}>The people and creators who make your feed yours.</Text>
            </View>

            <View style={styles.search}>
              <Image source={A.search} style={{ width: fx(20), height: fx(20) }} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search people you follow"
                placeholderTextColor="#667085"
                style={styles.searchInput}
              />
            </View>

            <Pressable onPress={() => setSort((s) => (s === 'Default' ? 'Name' : 'Default'))} style={styles.setting}>
              <Text style={[styles.body, { flex: 1 }]}>Sort by</Text>
              <View style={styles.value}>
                <Text style={styles.small2}>{sort}</Text>
                <Image source={A.chevron} style={{ width: fx(18), height: fx(18) }} />
              </View>
            </Pressable>

            <Divider />

            <View style={{ gap: fx(8) }}>
              {shown.map((r) => {
                const off = !!unfollowed[r.id];
                return (
                  <View key={r.id} style={styles.account}>
                    <View style={{ width: fx(48), height: fx(48) }}>
                      {r.avatar ? (
                        <Image source={{ uri: r.avatar }} style={{ width: fx(48), height: fx(48), borderRadius: fx(24) }} contentFit="cover" />
                      ) : (
                        <>
                          <Image source={A.avatarBg} style={StyleSheet.absoluteFill} />
                          <Text style={styles.initials}>{initials(r.name)}</Text>
                        </>
                      )}
                    </View>
                    <View style={{ flex: 1, gap: fx(2) }}>
                      <Text style={styles.name} numberOfLines={1}>{r.name}</Text>
                      <Text style={styles.small2} numberOfLines={1}>
                        @{r.handle}
                        {r.about ? ` · ${r.about}` : ''}
                      </Text>
                    </View>
                    <Pressable onPress={() => toggle(r)} style={[styles.followBtn, off && styles.followBtnOff]}>
                      <Text style={[styles.followText, off && { color: '#FFFFFF' }]}>{off ? 'Follow' : 'Following'}</Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>

            <Divider />

            <Pressable style={styles.setting}>
              <View style={{ flex: 1, gap: fx(2) }}>
                <Text style={styles.body}>Muted accounts</Text>
                <Text style={styles.small2}>Manage accounts you've muted</Text>
              </View>
              <View style={styles.value}>
                <Text style={styles.small2}>4</Text>
                <Image source={A.chevron} style={{ width: fx(18), height: fx(18) }} />
              </View>
            </Pressable>
          </View>
        </View>

        {/* Page note */}
        <View style={[styles.note, { paddingBottom: fx(28) + insets.bottom }]}>
          <Divider />
          <Text style={styles.noteText}>Only you can see how you sort your following list.</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  nav: { height: fx(88), flexDirection: 'row', alignItems: 'center', gap: fx(16), paddingHorizontal: fx(24) },
  navTitle: { flex: 1, textAlign: 'center', fontFamily: infliqFonts.bold, fontSize: fx(18), color: '#000000' },
  content: { paddingTop: fx(20), paddingBottom: fx(24), paddingHorizontal: fx(24), gap: fx(20) },
  contextRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  meAvatar: { width: fx(24), height: fx(24), borderRadius: fx(12) },
  small2: { fontFamily: infliqFonts.medium, fontSize: fx(12), lineHeight: fx(16), color: '#595959' },
  h1: { fontFamily: infliqFonts.bold, fontSize: fx(18), lineHeight: fx(24), color: '#000000' },
  body: { fontFamily: infliqFonts.regular, fontSize: fx(14), lineHeight: fx(24), color: '#000000' },
  body2: { fontFamily: infliqFonts.regular, fontSize: fx(14), lineHeight: fx(24), color: '#595959' },
  search: {
    height: fx(48),
    borderRadius: fx(15),
    backgroundColor: '#EFEFEF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(10),
    paddingHorizontal: fx(14),
  },
  searchInput: { flex: 1, padding: 0, fontFamily: infliqFonts.regular, fontSize: fx(14), lineHeight: fx(24), color: '#000000' },
  setting: { minHeight: fx(64), paddingVertical: fx(10), flexDirection: 'row', alignItems: 'center', gap: fx(12) },
  value: { flexDirection: 'row', alignItems: 'center', gap: fx(4) },
  divider: { width: '100%', height: 1 },
  account: { minHeight: fx(70), flexDirection: 'row', alignItems: 'center', gap: fx(12) },
  initials: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: fx(10),
    textAlign: 'center',
    fontFamily: infliqFonts.medium,
    fontSize: fx(20),
    lineHeight: fx(28),
    color: '#200E32',
  },
  name: { fontFamily: infliqFonts.bold, fontSize: fx(14), lineHeight: fx(24), color: '#000000' },
  followBtn: {
    width: fx(90),
    height: fx(36),
    borderRadius: fx(30),
    backgroundColor: '#F2EEFD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  followBtnOff: { backgroundColor: '#5F03FF' },
  followText: { fontFamily: infliqFonts.medium, fontSize: fx(16), lineHeight: fx(24), color: '#5F03FF' },
  note: { paddingTop: fx(16), paddingHorizontal: fx(24), gap: fx(14) },
  noteText: { textAlign: 'center', fontFamily: infliqFonts.regular, fontSize: fx(12), lineHeight: fx(24), color: '#595959' },
});

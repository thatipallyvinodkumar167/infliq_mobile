import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fx, infliqFonts } from '../theme';
import { PeopleListSkeleton } from '../components/ui/Skeleton';
import { UserAvatar } from '../components/ui/UserAvatar';
import { useAuth } from '../hooks/useAuth';
import { useFollowing } from '../hooks/useFollowing';
import { socialV2Api, usersV2Api } from '../services/infliqApi';

const A = {
  back: require('../assets/figma/following/back.svg'),
  search: require('../assets/figma/following/search.svg'),
  chevron: require('../assets/figma/following/chevron-right.svg'),
  john: require('../assets/figma/following/john.png'),
  divider: require('../assets/figma/following/divider.png'),
  headerDivider: require('../assets/figma/following/header-divider.svg'),
  avatarBg: require('../assets/figma/following/avatar-bg.svg'),
};

type FollowerRow = {
  id: string;
  name: string;
  handle: string;
  about: string;
  avatar?: string | null;
};

const FOLLOWERS: FollowerRow[] = [
  { id: 'user-rizwana', name: 'Rizwana', handle: 'rizwana', about: 'Visual Storyteller | Nature & Color' },
  { id: 'user-marcus', name: 'Marcus', handle: 'marcus', about: 'Audio & Motion Director' },
  { id: 'user-nadia', name: 'Nadia', handle: 'nadia', about: 'Botanical Artist & Photographer' },
  { id: 'user-liam', name: 'Liam', handle: 'liampark', about: 'Adventure Filmmaker' },
  { id: 'fl-maya', name: 'Maya Chen', handle: 'mayachen', about: 'Design & everyday life' },
  { id: 'fl-alex', name: 'Alex Rivera', handle: 'alexrivera', about: 'Street & architecture photography' },
  { id: 'fl-sofia', name: 'Sofia Patel', handle: 'sofiapatel', about: 'Art, culture & exhibitions' },
  { id: 'fl-noah', name: 'Noah Williams', handle: 'noahw', about: 'Creative direction & branding' },
];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');

const Divider = () => <Image source={A.divider} style={styles.divider} contentFit="fill" />;

export default function FollowersListScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ userId?: string; name?: string }>();
  const targetUserId = typeof params.userId === 'string' ? params.userId : '';
  const targetName = typeof params.name === 'string' ? params.name : '';
  const { user } = useAuth();
  const effectiveUserId = targetUserId || user?.id || '';
  const { isFollowing, toggleFollow } = useFollowing();
  const [me, setMe] = useState<{ name: string; avatar?: string | null }>({
    name: targetUserId ? targetName || 'User' : user?.name || user?.username || 'User',
    avatar: targetUserId ? null : user?.avatar || null,
  });
  const [remoteFollowers, setRemoteFollowers] = useState<FollowerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'Default' | 'Name'>('Default');

  useEffect(() => {
    let mounted = true;
    if (!targetUserId) {
      usersV2Api
        .getMe()
        .then((res: any) => {
          if (!mounted) return;
          const u = res?.user ?? res;
          if (u) setMe({ name: u.name || u.username || 'User', avatar: u.avatar || null });
        })
        .catch(() => {});
    } else {
      usersV2Api
        .getUserById(targetUserId)
        .then((res: any) => {
          if (!mounted) return;
          const u = res?.user ?? res;
          if (u && (u.name || u.username || u.avatar)) {
            setMe({ name: u.name || u.username || targetName || 'User', avatar: u.avatar || null });
          }
        })
        .catch(() => {});
    }

    if (!effectiveUserId) {
      setRemoteFollowers([]);
      setLoading(false);
      return () => {
        mounted = false;
      };
    }

    setLoading(true);
    socialV2Api
      .getFollowers(effectiveUserId)
      .then((res: any) => {
        if (!mounted) return;
        const rows = Array.isArray(res?.followers)
          ? res.followers
          : Array.isArray(res?.users)
            ? res.users
            : Array.isArray(res?.data)
              ? res.data
              : Array.isArray(res)
                ? res
                : [];
        setRemoteFollowers(
          rows
            .map((raw: any) => {
              const u = raw?.follower ?? raw?.user ?? raw;
              return {
                id: String(u?.id || u?.userId || ''),
                name: String(u?.name || u?.username || 'User'),
                handle: String(u?.username || u?.handle || 'user'),
                about: String(u?.bio || u?.about || ''),
                avatar: u?.avatar ? String(u.avatar) : null,
              };
            })
            .filter((u: FollowerRow) => !!u.id),
        );
      })
      .catch(() => {
        if (mounted) setRemoteFollowers([]);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [targetUserId, effectiveUserId, targetName]);

  const activeList = remoteFollowers;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? activeList.filter((r) => `${r.name} ${r.handle} ${r.about}`.toLowerCase().includes(q))
      : activeList;
    return sort === 'Name' ? [...list].sort((a, b) => a.name.localeCompare(b.name)) : list;
  }, [activeList, query, sort]);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between' }} showsVerticalScrollIndicator={false}>
        <View>
          <LinearGradient colors={['#E4E4E4', '#FFFFFF']} style={{ paddingTop: Math.max(insets.top, fx(40)) }}>
            <View style={styles.nav}>
              <Pressable onPress={() => router.back()} accessibilityLabel="Back">
                <Image source={A.back} style={{ width: fx(48), height: fx(48) }} />
              </Pressable>
              <Text style={styles.navTitle}>Followers</Text>
              <View style={{ width: fx(48), height: fx(48) }} />
            </View>
            <Image source={A.headerDivider} style={styles.headerDivider} contentFit="fill" />

            <View style={styles.profileRow}>
              <UserAvatar uri={me.avatar} size={fx(52)} />
              <View style={styles.meText}>
                <Text style={styles.meName}>{me.name}</Text>
                <Text style={styles.meSub}>{targetUserId ? `${activeList.length} Followers` : `${activeList.length} Followers`}</Text>
              </View>
            </View>

            <View style={styles.searchWrap}>
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search Followers"
                placeholderTextColor="#7B7B7B"
                style={styles.searchInput}
              />
              <Image source={A.search} style={styles.searchIcon} />
            </View>
            <Divider />

            <View style={styles.sortRow}>
              <Text style={styles.sortLabel}>Sort by {sort}</Text>
              <Pressable
                onPress={() => setSort((s) => (s === 'Default' ? 'Name' : 'Default'))}
                style={styles.sortBtn}
              >
                <Text style={styles.sortBtnText}>{sort === 'Default' ? 'A-Z' : 'Default'}</Text>
                <Image source={A.chevron} style={{ width: fx(6), height: fx(10) }} />
              </Pressable>
            </View>
          </LinearGradient>

          <Divider />

          <View style={styles.list}>
            {loading && shown.length === 0 ? (
              <PeopleListSkeleton />
            ) : shown.map((item) => {
              const following = isFollowing(item.id);
              return (
                <View key={item.id} style={styles.row}>
                  <Pressable
                    onPress={() =>
                      router.push(`/user/${encodeURIComponent(item.id)}?name=${encodeURIComponent(item.name)}` as never)
                    }
                    style={styles.rowLeft}
                  >
                    <View style={styles.avatar}>
                      {item.avatar ? (
                        <UserAvatar uri={item.avatar} size={fx(48)} />
                      ) : (
                        <>
                          <Image source={A.avatarBg} style={StyleSheet.absoluteFill} />
                          <Text style={styles.avatarText}>{initials(item.name)}</Text>
                        </>
                      )}
                    </View>
                    <View style={styles.meta}>
                      <Text style={styles.name}>{item.name}</Text>
                      <Text style={styles.about} numberOfLines={1}>
                        {item.about}
                      </Text>
                    </View>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      toggleFollow({
                        id: item.id,
                        name: item.name,
                        handle: item.handle,
                        about: item.about,
                      })
                    }
                    style={[styles.followBtn, following && styles.followingBtn]}
                  >
                    <Text style={[styles.followText, following && styles.followingText]}>
                      {following ? 'Following' : 'Follow Back'}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  nav: {
    height: fx(68),
    paddingHorizontal: fx(22),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(18),
    color: '#000000',
  },
  headerDivider: { width: '100%', height: fx(1) },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: fx(22),
    paddingTop: fx(16),
    paddingBottom: fx(18),
    gap: fx(14),
  },
  meAvatar: { width: fx(56), height: fx(56), borderRadius: fx(28) },
  meText: { gap: fx(2) },
  meName: { fontFamily: infliqFonts.bold, fontSize: fx(18), color: '#000000' },
  meSub: { fontFamily: infliqFonts.medium, fontSize: fx(13), color: '#7B7B7B' },
  searchWrap: {
    marginHorizontal: fx(22),
    marginBottom: fx(16),
    height: fx(46),
    borderRadius: fx(23),
    backgroundColor: '#F3F3F3',
    justifyContent: 'center',
    paddingLeft: fx(44),
    paddingRight: fx(16),
  },
  searchInput: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(14),
    color: '#000000',
  },
  searchIcon: {
    position: 'absolute',
    left: fx(16),
    width: fx(18),
    height: fx(18),
  },
  divider: { width: '100%', height: fx(1) },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: fx(22),
    paddingVertical: fx(12),
  },
  sortLabel: { fontFamily: infliqFonts.medium, fontSize: fx(13), color: '#7B7B7B' },
  sortBtn: { flexDirection: 'row', alignItems: 'center', gap: fx(6) },
  sortBtnText: { fontFamily: infliqFonts.semiBold, fontSize: fx(13), color: '#000000' },
  list: { paddingHorizontal: fx(22), paddingVertical: fx(12), gap: fx(16) },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: fx(12) },
  rowLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: fx(12) },
  avatar: {
    width: fx(48),
    height: fx(48),
    borderRadius: fx(24),
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarText: { fontFamily: infliqFonts.bold, fontSize: fx(15), color: '#5F03FF' },
  meta: { flex: 1, gap: fx(2) },
  name: { fontFamily: infliqFonts.semiBold, fontSize: fx(15), color: '#000000' },
  about: { fontFamily: infliqFonts.regular, fontSize: fx(13), color: '#7B7B7B' },
  followBtn: {
    paddingHorizontal: fx(16),
    paddingVertical: fx(8),
    borderRadius: fx(20),
    backgroundColor: '#5F03FF',
  },
  followingBtn: { backgroundColor: '#EFEFEF' },
  followText: { fontFamily: infliqFonts.semiBold, fontSize: fx(13), color: '#FFFFFF' },
  followingText: { color: '#000000' },
});

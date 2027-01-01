import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LoadError } from '../components/ui/LoadError';
import { UserAvatar } from '../components/ui/UserAvatar';
import { useAuth } from '../hooks/useAuth';
import { feedV2Api, postsV2Api, searchV2Api, socialV2Api, usersV2Api } from '../services/infliqApi';
import { trackFailures } from '../services/http';
import { authFonts, fx } from '../theme';

/* Search — Figma 4:23979 ("While_Search"). */

const A = {
  search: require('../assets/figma/search/search.svg'),
  close: require('../assets/figma/search/close.svg'),
};

type SearchTab = 'all' | 'users' | 'posts' | 'communities';
type SearchPerson = { id: string; name: string; username: string; avatar: string | null };
type SearchPost = { id: string; caption: string; authorName: string; thumb: string | null };
type SearchCommunity = { id: string; name: string; membersCount?: number };

const TOP = 25;

export default function SearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<SearchTab>('all');
  const [defaultPeople, setDefaultPeople] = useState<SearchPerson[]>([]);
  const [users, setUsers] = useState<SearchPerson[]>([]);
  const [posts, setPosts] = useState<SearchPost[]>([]);
  const [communities, setCommunities] = useState<SearchCommunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [peopleError, setPeopleError] = useState<unknown>(null);
  const [searchError, setSearchError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const shift = Math.max(insets.top, fx(TOP)) - fx(TOP);

  useEffect(() => {
    let mounted = true;
    const { soft, throwIfEmpty } = trackFailures();
    setLoading(true);
    setPeopleError(null);
    Promise.all([
      soft(feedV2Api.home()),
      soft(postsV2Api.list()),
      user?.id ? soft(socialV2Api.getFollowing(user.id)) : Promise.resolve(null),
      user?.id ? soft(socialV2Api.getFollowers(user.id)) : Promise.resolve(null),
    ])
      .then(([homeRes, postsRes, followingRes, followersRes]: any[]) => {
        if (!mounted) return;
        const map = new Map<string, SearchPerson>();
        const addUser = (u: any) => {
          if (!u) return;
          const uid = String(u.id || u.userId || '');
          if (!uid || map.has(uid)) return;
          const uname = String(u.username || u.handle || '').trim();
          const name = String(u.name || uname || 'User').trim();
          map.set(uid, {
            id: uid,
            name,
            username: uname || name.toLowerCase().replace(/\s+/g, ''),
            avatar: u.avatar ? String(u.avatar) : null,
          });
        };
        const extract = (res: any, key: string) =>
          Array.isArray(res?.[key]) ? res[key] : Array.isArray(res?.posts) ? res.posts : Array.isArray(res?.data) ? res.data : [];
        for (const p of [...extract(homeRes, 'posts'), ...extract(postsRes, 'posts')]) {
          addUser(p?.author || p?.user);
        }
        for (const u of [...extract(followingRes, 'following'), ...extract(followersRes, 'followers')]) {
          addUser(u?.user ?? u);
        }
        const list = Array.from(map.values());
        setDefaultPeople(list);
        setUsers(list);
        throwIfEmpty(list.length === 0);
      })
      .catch((error: unknown) => {
        if (mounted) setPeopleError(error);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [user?.id, reloadKey]);

  useEffect(() => {
    const q = query.trim().replace(/^@/, '');
    setSearchError(null);
    if (!q) {
      setUsers(defaultPeople);
      setPosts([]);
      setCommunities([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const mapUser = (u: any): SearchPerson | null => {
          const uid = String(u?.id || u?.userId || '');
          if (!uid) return null;
          const uname = String(u?.username || u?.handle || '').trim();
          const name = String(u?.name || uname || 'User').trim();
          return {
            id: uid,
            name,
            username: uname || name.toLowerCase().replace(/\s+/g, ''),
            avatar: u?.avatar ? String(u.avatar) : null,
          };
        };
        const mapPost = (p: any): SearchPost | null => {
          const pid = String(p?.id || '');
          if (!pid) return null;
          const med = Array.isArray(p?.media) ? p.media[0] : null;
          return {
            id: pid,
            caption: String(p?.caption || p?.title || 'Post'),
            authorName: String(p?.author?.name || p?.author?.username || 'Creator'),
            thumb: med?.thumbnail_url || med?.cdn_url || med?.url || null,
          };
        };

        if (tab === 'users') {
          const res: any = await usersV2Api.search(q);
          if (cancelled) return;
          const raw: any[] = Array.isArray(res?.users) ? res.users : Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
          setUsers(raw.map(mapUser).filter(Boolean) as SearchPerson[]);
          setPosts([]);
          setCommunities([]);
        } else if (tab === 'posts') {
          const res: any = await postsV2Api.search(q);
          if (cancelled) return;
          const raw: any[] = Array.isArray(res?.posts) ? res.posts : Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
          setUsers([]);
          setPosts(raw.map(mapPost).filter(Boolean) as SearchPost[]);
          setCommunities([]);
        } else {
          const res: any = await searchV2Api.global(q, tab);
          if (cancelled) return;
          const rawUsers: any[] = Array.isArray(res?.users) ? res.users : Array.isArray(res?.results?.users) ? res.results.users : [];
          const rawPosts: any[] = Array.isArray(res?.posts) ? res.posts : Array.isArray(res?.results?.posts) ? res.results.posts : [];
          const rawComms: any[] = Array.isArray(res?.communities) ? res.communities : Array.isArray(res?.results?.communities) ? res.results.communities : [];
          setUsers(tab === 'all' ? (rawUsers.map(mapUser).filter(Boolean) as SearchPerson[]) : []);
          setPosts(tab === 'all' ? (rawPosts.map(mapPost).filter(Boolean) as SearchPost[]) : []);
          setCommunities(
            rawComms
              .filter((c: any) => c?.id && c?.name)
              .map((c: any) => ({
                id: String(c.id),
                name: String(c.name),
                membersCount: typeof c.membersCount === 'number' ? c.membersCount : undefined,
              })),
          );
        }
      } catch (error: unknown) {
        if (!cancelled) {
          setSearchError(error);
          setUsers([]);
          setPosts([]);
          setCommunities([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, tab, defaultPeople, reloadKey]);

  const submit = () => {
    const q = query.trim();
    if (q.startsWith('#') && q.length > 1) router.push(`/hashtag/${encodeURIComponent(q.slice(1))}` as never);
  };

  const openPerson = (p: SearchPerson) => {
    if (user?.id && p.id === user.id) {
      router.push('/(tabs)/profile' as never);
    } else {
      router.push(`/user/${encodeURIComponent(p.id)}?name=${encodeURIComponent(p.name)}&username=${encodeURIComponent(p.username)}` as never);
    }
  };

  const loadError = query.trim() ? searchError : peopleError;
  const hasResults = users.length > 0 || posts.length > 0 || communities.length > 0;

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <StatusBar barStyle="dark-content" />

      {/* Tabs */}
      <View style={[styles.tabRow, { marginTop: shift + fx(TOP) }]}>
        {(['all', 'users', 'posts', 'communities'] as SearchTab[]).map((t) => {
          const active = tab === t;
          return (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              style={[styles.tabPill, active && styles.tabPillActive]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Results list */}
      <ScrollView
        style={{ flex: 1, marginHorizontal: fx(15), marginTop: fx(10), marginBottom: fx(12) }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={{ paddingTop: fx(24), alignItems: 'center' }}>
            <ActivityIndicator size="small" color="#5F03FF" />
          </View>
        ) : !hasResults && loadError ? (
          <LoadError error={loadError} onRetry={() => setReloadKey((k) => k + 1)} />
        ) : !hasResults ? (
          <Text style={[styles.emptyText]}>
            {query.trim() ? 'No matching results found.' : 'User not found'}
          </Text>
        ) : (
          <View style={{ gap: fx(10) }}>
            {users.map((p) => (
              <Pressable key={`u-${p.id}`} onPress={() => openPerson(p)} style={styles.row}>
                <UserAvatar uri={p.avatar} size={fx(52)} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>{p.name}</Text>
                  <Text style={styles.rowSub} numberOfLines={1}>@{p.username}</Text>
                </View>
              </Pressable>
            ))}
            {posts.map((post) => (
              <Pressable
                key={`p-${post.id}`}
                onPress={() => router.push(`/comments?postId=${encodeURIComponent(post.id)}` as never)}
                style={styles.row}
              >
                {post.thumb ? (
                  <Image source={{ uri: post.thumb }} style={styles.postThumb} contentFit="cover" />
                ) : (
                  <View style={[styles.postThumb, { backgroundColor: '#F3F4F6' }]} />
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>{post.caption}</Text>
                  <Text style={styles.rowSub} numberOfLines={1}>by {post.authorName}</Text>
                </View>
              </Pressable>
            ))}
            {communities.map((c) => (
              <Pressable
                key={`c-${c.id}`}
                onPress={() => router.push('/communities' as never)}
                style={styles.row}
              >
                <View style={[styles.postThumb, { backgroundColor: '#F4EBFF', alignItems: 'center', justifyContent: 'center' }]}>
                  <Text style={{ fontFamily: authFonts.bold, fontSize: fx(16), color: '#5F03FF' }}>#</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>{c.name}</Text>
                  <Text style={styles.rowSub}>
                    {typeof c.membersCount === 'number' ? `${c.membersCount} members` : 'Community'}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Close */}
      <Pressable
        onPress={() => router.back()}
        accessibilityLabel="Close search"
        style={{ position: 'absolute', left: fx(348.67), top: shift + fx(7) }}
      >
        <Image source={A.close} style={{ width: fx(84), height: fx(84) }} />
      </Pressable>

      {/* Search input */}
      <View style={[styles.input, { marginBottom: Math.max(insets.bottom, fx(16)) }]}>
        <Image source={A.search} style={{ width: fx(24), height: fx(24) }} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={submit}
          placeholder="Search users, posts, or communities"
          placeholderTextColor="#667085"
          autoFocus
          returnKeyType="search"
          style={styles.inputText}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  tabRow: {
    flexDirection: 'row',
    gap: fx(8),
    marginLeft: fx(15),
    marginRight: fx(76),
    flexWrap: 'wrap',
  },
  tabPill: {
    paddingHorizontal: fx(12),
    paddingVertical: fx(6),
    borderRadius: fx(16),
    backgroundColor: '#F3F4F6',
  },
  tabPillActive: {
    backgroundColor: '#5F03FF',
  },
  tabText: {
    fontFamily: authFonts.medium,
    fontSize: fx(12.5),
    color: '#475467',
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  emptyText: {
    fontFamily: authFonts.medium,
    fontSize: fx(14),
    color: '#A1A1A1',
    paddingTop: fx(16),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(12),
    paddingVertical: fx(4),
  },
  postThumb: {
    width: fx(52),
    height: fx(52),
    borderRadius: fx(10),
  },
  rowTitle: {
    fontFamily: authFonts.bold,
    fontSize: fx(14),
    color: '#1D1D1D',
  },
  rowSub: {
    fontFamily: authFonts.medium,
    fontSize: fx(13),
    color: '#A1A1A1',
  },
  input: {
    marginLeft: fx(15),
    width: fx(399),
    height: fx(55),
    borderRadius: fx(15),
    borderWidth: 1,
    borderColor: '#D0D5DD',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: fx(14),
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(8),
    shadowColor: '#101828',
    shadowOpacity: 0.05,
    shadowRadius: fx(2),
    shadowOffset: { width: 0, height: fx(1) },
    elevation: 1,
  },
  inputText: {
    flex: 1,
    padding: 0,
    fontFamily: authFonts.regular,
    fontSize: fx(16),
    lineHeight: fx(24),
    color: '#101828',
  },
});

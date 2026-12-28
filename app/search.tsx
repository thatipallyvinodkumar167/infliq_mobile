import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UserAvatar } from '../components/ui/UserAvatar';
import { useAuth } from '../hooks/useAuth';
import { feedV2Api, postsV2Api, socialV2Api } from '../services/infliqApi';
import { authFonts, fx } from '../theme';

/* Search — Figma 4:23979 ("While_Search"). Numbers are Figma px (430 × 932 frame). */

const A = {
  search: require('../assets/figma/search/search.svg'),
  close: require('../assets/figma/search/close.svg'),
};

type SearchPerson = {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
};

const TOP = 25; // Figma y of the list and close button

export default function SearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [people, setPeople] = useState<SearchPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const shift = Math.max(insets.top, fx(TOP)) - fx(TOP);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    Promise.all([
      feedV2Api.home().catch(() => null),
      postsV2Api.list().catch(() => null),
      postsV2Api.listStories().catch(() => null),
      feedV2Api.explore('all').catch(() => null),
      feedV2Api.shorts().catch(() => null),
      user?.id ? socialV2Api.getFollowing(user.id).catch(() => null) : Promise.resolve(null),
      user?.id ? socialV2Api.getFollowers(user.id).catch(() => null) : Promise.resolve(null),
    ])
      .then(([homeRes, postsRes, storiesRes, exploreRes, shortsRes, followingRes, followersRes]: any[]) => {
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

        const extractRows = (res: any, key: string) =>
          Array.isArray(res?.[key])
            ? res[key]
            : Array.isArray(res?.posts)
              ? res.posts
              : Array.isArray(res?.data)
                ? res.data
                : Array.isArray(res)
                  ? res
                  : [];

        for (const p of [
          ...extractRows(homeRes, 'posts'),
          ...extractRows(postsRes, 'posts'),
          ...extractRows(storiesRes, 'stories'),
          ...extractRows(exploreRes, 'posts'),
          ...extractRows(shortsRes, 'shorts'),
        ]) {
          addUser(p?.author || p?.user);
        }

        for (const u of [
          ...extractRows(followingRes, 'following'),
          ...extractRows(followersRes, 'followers'),
        ]) {
          addUser(u?.user ?? u);
        }

        setPeople(Array.from(map.values()));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [user?.id]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^@/, '');
    if (!q) return people;
    return people.filter(
      (p) => p.name.toLowerCase().includes(q) || p.username.toLowerCase().includes(q),
    );
  }, [people, query]);

  const submit = () => {
    const q = query.trim();
    if (q.startsWith('#') && q.length > 1) router.push(`/hashtag/${encodeURIComponent(q.slice(1))}` as never);
  };

  const openPerson = (p: SearchPerson) => {
    if (user?.id && p.id === user.id) {
      router.push('/(tabs)/profile' as never);
    } else {
      router.push(`/user/${encodeURIComponent(p.id)}?name=${encodeURIComponent(p.name)}` as never);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <StatusBar barStyle="dark-content" />

      {/* People list: x15 y25, 300 wide; rows every 68 */}
      <ScrollView
        style={{ flex: 1, marginLeft: fx(15), width: fx(300), marginTop: shift + fx(TOP), marginBottom: fx(12) }}
        contentContainerStyle={{ minHeight: fx(68 * Math.max(1, results.length)) }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={{ paddingTop: fx(24), alignItems: 'flex-start' }}>
            <ActivityIndicator size="small" color="#5F03FF" />
          </View>
        ) : results.length === 0 ? (
          <Text style={[styles.city, { position: 'relative', left: 0 }]}>User not found</Text>
        ) : (
          results.map((p, i) => (
            <Pressable
              key={p.id}
              onPress={() => openPerson(p)}
              style={{ position: 'absolute', left: 0, right: 0, top: fx(68 * i), height: fx(60) }}
            >
              <View style={styles.avatar}>
                <UserAvatar uri={p.avatar} size={fx(60)} />
              </View>
              <Text style={[styles.name, { top: fx(7.5) }]} numberOfLines={1}>
                {p.name}
              </Text>
              <Text style={[styles.city, { top: fx(23.5) }]} numberOfLines={1}>
                @{p.username}
              </Text>
            </Pressable>
          ))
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

      {/* Search input: x15, 399 × 55, sits on top of the keyboard */}
      <View style={[styles.input, { marginBottom: Math.max(insets.bottom, fx(16)) }]}>
        <Image source={A.search} style={{ width: fx(24), height: fx(24) }} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={submit}
          placeholder="Search people or #hashtags"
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
  avatar: { position: 'absolute', left: 0, top: 0, width: fx(60), height: fx(60), borderRadius: fx(30) },
  name: {
    position: 'absolute',
    left: fx(73),
    width: fx(200),
    fontFamily: authFonts.bold,
    fontSize: fx(14),
    lineHeight: fx(24),
    color: '#1D1D1D',
  },
  city: {
    position: 'absolute',
    left: fx(73),
    width: fx(200),
    fontFamily: authFonts.medium,
    fontSize: fx(14),
    lineHeight: fx(24),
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

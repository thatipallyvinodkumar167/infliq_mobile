import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { authFonts, fx } from '../theme';

/* Search — Figma 4:23979 ("While_Search"). The keyboard in the frame is the system keyboard.
 * Numbers are Figma px (430 × 932 frame). */

const A = {
  search: require('../assets/figma/search/search.svg'),
  close: require('../assets/figma/search/close.svg'),
};

const PEOPLE = [
  ['Alex', 'Melbourne'],
  ['Michael', 'Brisbane'],
  ['David', 'Perth'],
  ['Ethan', 'Adelaide'],
  ['Liam', 'Hobart'],
  ['Noah', 'Canberra'],
  ['Oliver', 'Darwin'],
  ['Lucas', 'Gold Coast'],
  ['Mason', 'Newcastle'],
  ['James', 'Cairns'],
  ['Benjamin', 'Wollongong'],
  ['Henry', 'Geelong'],
  ['Daniel', 'Townsville'],
  ['Sebastian', 'Launceston'],
].map(([name, city], i) => ({ id: `p${i + 1}`, name, city, avatar: AVATAR(i) }));

function AVATAR(i: number) {
  return [
    require('../assets/figma/search/avatar-1.png'),
    require('../assets/figma/search/avatar-2.png'),
    require('../assets/figma/search/avatar-3.png'),
    require('../assets/figma/search/avatar-4.png'),
    require('../assets/figma/search/avatar-5.png'),
    require('../assets/figma/search/avatar-6.png'),
    require('../assets/figma/search/avatar-7.png'),
    require('../assets/figma/search/avatar-8.png'),
    require('../assets/figma/search/avatar-9.png'),
    require('../assets/figma/search/avatar-10.png'),
    require('../assets/figma/search/avatar-11.png'),
    require('../assets/figma/search/avatar-12.png'),
    require('../assets/figma/search/avatar-13.png'),
    require('../assets/figma/search/avatar-14.png'),
  ][i] as number;
}

const TOP = 25; // Figma y of the list and close button

export default function SearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const shift = Math.max(insets.top, fx(TOP)) - fx(TOP);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^@/, '');
    return q ? PEOPLE.filter((p) => p.name.toLowerCase().includes(q) || p.city.toLowerCase().includes(q)) : PEOPLE;
  }, [query]);

  const submit = () => {
    const q = query.trim();
    if (q.startsWith('#') && q.length > 1) router.push(`/hashtag/${encodeURIComponent(q.slice(1))}` as never);
  };

  const openPerson = (p: (typeof PEOPLE)[number]) =>
    router.push(`/chat/${p.id}?name=${encodeURIComponent(p.name)}&username=${p.name.toLowerCase()}` as never);

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <StatusBar barStyle="dark-content" />

      {/* People list: x15 y25, 243 wide; rows every 68 */}
      <ScrollView
        style={{ flex: 1, marginLeft: fx(15), width: fx(300), marginTop: shift + fx(TOP), marginBottom: fx(12) }}
        contentContainerStyle={{ height: fx(68 * results.length) }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {results.map((p, i) => (
          <Pressable key={p.id} onPress={() => openPerson(p)} style={{ position: 'absolute', left: 0, right: 0, top: fx(68 * i), height: fx(60) }}>
            <Image source={p.avatar} style={styles.avatar} contentFit="cover" />
            <Text style={[styles.name, { top: fx(7.5) }]} numberOfLines={1}>{p.name}</Text>
            <Text style={[styles.city, { top: fx(23.5) }]} numberOfLines={1}>{p.city}</Text>
          </Pressable>
        ))}
        {results.length === 0 && <Text style={[styles.city, { position: 'relative', left: 0 }]}>No people found</Text>}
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
          placeholder="Search"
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

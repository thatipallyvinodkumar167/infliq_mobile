import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { CalendarDays, MapPin, Minus, Pause, Play, Plus, RotateCcw, Search, X } from 'lucide-react-native';
import { searchable, type PulsePlace } from '../../data/pulseEvents';
import { usePulseEvents } from '../../hooks/usePulseEvents';
import { fx, infliqFonts, useTheme } from '../../theme';
import { EventStack, type StackTarget } from './EventStack';
import { Globe, type GlobeHandle } from './Globe';

/** Global Pulse tab: the website's globe with photo cards. Tapping a card opens the event stack. */
export function GlobalPulse({ top, bottom }: { top: number; bottom: number }) {
  const router = useRouter();
  const { theme } = useTheme();
  const { places, bookedIds, refresh } = usePulseEvents();
  const globe = useRef<GlobeHandle>(null);
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [paused, setPaused] = useState(false);
  const [focused, setFocused] = useState(true);
  const [target, setTarget] = useState<StackTarget | null>(null);
  const [query, setQuery] = useState('');

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      void refresh();
      return () => {
        setFocused(false);
        if (wait.current) clearTimeout(wait.current);
      };
    }, [refresh]),
  );
  useEffect(() => () => {
    if (wait.current) clearTimeout(wait.current);
  }, []);

  /** Turns the globe to the place, then opens its cards. */
  const open = (place: PulsePlace | undefined, next: StackTarget, ms: number) => {
    Keyboard.dismiss();
    setQuery('');
    if (place) globe.current?.fly(place.lat, place.lng, 1.9);
    if (wait.current) clearTimeout(wait.current);
    wait.current = setTimeout(() => setTarget(next), ms);
  };

  const results = useMemo(() => {
    const q = searchable(query);
    if (q.length < 2) return [];
    const byPlace = places
      .filter((p) => searchable(p.name).includes(q) || searchable(p.events[0].country).startsWith(q))
      .map((p) => ({ id: p.key, title: p.name, note: countText(p), event: false, run: () => open(p, { keys: [p.key] }, 1000) }));
    const byEvent = places.flatMap((p) =>
      p.events
        .filter((e) => searchable(e.title).includes(q))
        .map((e) => ({ id: e.id, title: e.title, note: `${p.name} · ${e.dateLabel}`, event: true, run: () => open(p, { keys: [p.key], eventId: e.id }, 1000) })),
    );
    return [...byPlace, ...byEvent].slice(0, 7);
  }, [query, places]); // eslint-disable-line react-hooks/exhaustive-deps

  const accent = theme.isDark ? '#A98BFF' : '#5F03FF';
  const ink = theme.isDark ? theme.colors.textPrimary : '#101828';
  const soft = theme.isDark ? theme.colors.textSecondary : '#667085';
  const card = theme.isDark ? theme.colors.surfaceCard : '#FFFFFF';
  const line = theme.isDark ? theme.colors.borderDefault : '#EAECF0';
  const control = [styles.control, { backgroundColor: card, borderColor: line }];

  return (
    <View style={[styles.root, { top, bottom, backgroundColor: theme.colors.surfaceDefault }]}>
      <Text style={[styles.heading, { color: ink }]}>
        Discover events around the <Text style={{ color: accent }}>world</Text>
      </Text>
      <View style={{ zIndex: 10, paddingHorizontal: fx(20) }}>
        <View style={[styles.search, { backgroundColor: theme.isDark ? theme.colors.surfaceElevated : '#F3F4F6' }]}>
          <Search size={fx(19)} color={soft} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search a country, city or event"
            placeholderTextColor={soft}
            style={[styles.input, { color: ink }]}
            returnKeyType="search"
            autoCorrect={false}
            onSubmitEditing={() => results[0]?.run()}
            accessibilityLabel="Search a country, city or event"
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Clear search">
              <X size={fx(18)} color={soft} />
            </Pressable>
          ) : null}
        </View>
        {searchable(query).length > 1 ? (
          <View style={[styles.results, { backgroundColor: card, borderColor: line }]}>
            {results.length ? (
              <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: fx(300) }}>
                {results.map((r) => (
                  <Pressable key={r.id} onPress={r.run} style={styles.result} accessibilityRole="button">
                    {r.event ? <CalendarDays size={fx(18)} color={accent} /> : <MapPin size={fx(18)} color={accent} />}
                    <Text style={[styles.resultTitle, { color: ink }]} numberOfLines={1}>
                      {r.title}
                    </Text>
                    <Text style={[styles.resultNote, { color: soft }]} numberOfLines={1}>
                      {r.note}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : (
              <Text style={[styles.resultNote, { color: soft, padding: fx(14) }]}>No place or event matches “{query.trim()}”.</Text>
            )}
          </View>
        ) : null}
      </View>

      <View style={{ flex: 1 }}>
        <Globe
          ref={globe}
          places={places}
          paused={paused}
          running={focused && !target}
          onPress={(keys) => open(places.find((p) => p.key === keys[0]), { keys }, 420)}
        />
        <View style={styles.controls}>
          <Pressable style={control} onPress={() => setPaused((v) => !v)} accessibilityLabel={paused ? 'Resume rotation' : 'Pause rotation'}>
            {paused ? <Play size={fx(17)} color={accent} /> : <Pause size={fx(17)} color={accent} />}
          </Pressable>
          <Pressable style={control} onPress={() => globe.current?.reset()} accessibilityLabel="Show the full globe">
            <RotateCcw size={fx(17)} color={ink} />
          </Pressable>
          <Pressable style={control} onPress={() => globe.current?.zoom(1.5)} accessibilityLabel="Zoom in">
            <Plus size={fx(18)} color={ink} />
          </Pressable>
          <Pressable style={control} onPress={() => globe.current?.zoom(1 / 1.5)} accessibilityLabel="Zoom out">
            <Minus size={fx(18)} color={ink} />
          </Pressable>
        </View>
      </View>

      <FlatList
        horizontal
        data={places}
        keyExtractor={(p) => p.key}
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={styles.rail}
        initialNumToRender={5}
        windowSize={5}
        renderItem={({ item: p }) => {
          const e = p.events[0];
          const booked = p.events.some((x) => bookedIds[x.id]);
          return (
            <Pressable
              onPress={() => open(p, { keys: [p.key] }, 1000)}
              style={[styles.place, { backgroundColor: card, borderColor: line }]}
              accessibilityRole="button"
              accessibilityLabel={`${p.name}, ${countText(p)}`}
            >
              {e.image ? (
                <Image source={e.image} style={styles.placePhoto} contentFit="cover" />
              ) : (
                <View style={[styles.placePhoto, { backgroundColor: '#5F03FF', alignItems: 'center', justifyContent: 'center' }]}>
                  <CalendarDays size={fx(20)} color="#FFFFFF" />
                </View>
              )}
              <View>
                <Text style={[styles.placeName, { color: ink }]}>{p.name}</Text>
                <Text style={[styles.placeNote, { color: booked ? '#12B76A' : soft }]}>{booked ? 'Booked' : countText(p)}</Text>
              </View>
            </Pressable>
          );
        }}
      />

      <EventStack
        target={target}
        onClose={() => setTarget(null)}
        onOpenNotifications={() => {
          setTarget(null);
          router.push('/notifications' as never);
        }}
      />
    </View>
  );
}

const countText = (p: PulsePlace) => (p.events.length === 1 ? '1 event' : `${p.events.length} events`);

const styles = StyleSheet.create({
  root: { position: 'absolute', left: 0, right: 0, zIndex: 5 },
  heading: { fontFamily: infliqFonts.bold, fontSize: fx(21), lineHeight: fx(28), paddingHorizontal: fx(22), marginTop: fx(8), marginBottom: fx(12) },
  search: { height: fx(48), borderRadius: fx(24), flexDirection: 'row', alignItems: 'center', gap: fx(10), paddingHorizontal: fx(17) },
  input: { flex: 1, height: '100%', padding: 0, fontFamily: infliqFonts.medium, fontSize: fx(15) },
  results: { position: 'absolute', top: fx(54), left: fx(20), right: fx(20), borderRadius: fx(18), borderWidth: 1, elevation: 10, shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
  result: { flexDirection: 'row', alignItems: 'center', gap: fx(10), minHeight: fx(48), paddingHorizontal: fx(14) },
  resultTitle: { flexShrink: 1, fontFamily: infliqFonts.semiBold, fontSize: fx(15) },
  resultNote: { flex: 1, fontFamily: infliqFonts.regular, fontSize: fx(13), textAlign: 'right' },
  controls: { position: 'absolute', right: fx(14), bottom: fx(8), gap: fx(8) },
  control: { width: fx(42), height: fx(42), borderRadius: fx(21), borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  rail: { paddingHorizontal: fx(20), paddingVertical: fx(10), gap: fx(10) },
  place: { flexDirection: 'row', alignItems: 'center', gap: fx(10), borderWidth: 1, borderRadius: fx(18), padding: fx(7), paddingRight: fx(16) },
  placePhoto: { width: fx(44), height: fx(44), borderRadius: fx(12) },
  placeName: { fontFamily: infliqFonts.semiBold, fontSize: fx(14.5) },
  placeNote: { fontFamily: infliqFonts.regular, fontSize: fx(12.5) },
});

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { CalendarDays, Check, ChevronUp, Clock, MapPin, Ticket, User, X } from 'lucide-react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { deckFrom, type PulseEvent } from '../../data/pulseEvents';
import { usePulseEvents } from '../../hooks/usePulseEvents';
import { fx, infliqFonts, useTheme } from '../../theme';

const MAP = require('../../assets/figma/home/pulse/map.jpg');
const COUNT = require('../../assets/figma/home/pulse/count-bubble.svg');

/** The fan from Figma 4:19571, enlarged. Front card first; the fifth slot is where the next card waits unseen. */
const K = 2.1;
const CARD_W = fx(87.5 * K);
const CARD_H = fx(96.1 * K);
const SLOTS = [
  { x: 24.4, y: 19, r: 28.09 },
  { x: 13.1, y: 2.4, r: 12.83 },
  { x: -12.8, y: -19.7, r: -15.58 },
  { x: -24.8, y: -1.7, r: -27.68 },
  { x: -24.8, y: -1.7, r: -27.68 },
].map((s) => ({ x: fx(s.x * K), y: fx(s.y * K), r: s.r }));

export interface StackTarget {
  /** Places that were tapped on the globe. */
  keys?: string[];
  /** Event to show in front. */
  eventId?: string;
}

interface Props {
  target: StackTarget | null;
  onClose: () => void;
  /** Left out when the stack was opened from Notifications itself. */
  onOpenNotifications?: () => void;
}

export function EventStack({ target, onClose, onOpenNotifications }: Props) {
  const { events, places } = usePulseEvents();
  const [deck, setDeck] = useState<string[]>([]);
  const [start, setStart] = useState(0);

  // The order is fixed when the cards open, so nothing moves under the finger.
  useEffect(() => {
    if (!target) return;
    const event = target.eventId ? events.find((e) => e.id === target.eventId) : undefined;
    const keys = target.keys ?? places.filter((p) => event && p.events.includes(event)).map((p) => p.key);
    const ids = deckFrom(places, keys).map((e) => e.id);
    setDeck(ids);
    setStart(event ? Math.max(0, ids.indexOf(event.id)) : 0);
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Modal visible={!!target} animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      {target && deck.length ? (
        <Stack key={`${deck[0]}-${start}`} deck={deck} start={start} onClose={onClose} onOpenNotifications={onOpenNotifications} />
      ) : null}
    </Modal>
  );
}

function Stack({ deck, start, onClose, onOpenNotifications }: { deck: string[]; start: number } & Omit<Props, 'target'>) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { theme } = useTheme();
  const { events, bookedIds, book } = usePulseEvents();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [index, setIndex] = useState(start);
  const [gone, setGone] = useState<{ event: PulseEvent; n: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const byId = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);
  const list = useMemo(() => deck.map((id) => byId.get(id)).filter((e): e is PulseEvent => !!e), [deck, byId]);
  const shown = [0, 1, 2, 3, 4].slice(0, list.length).map((k) => list[(index + k) % list.length]);
  const event = shown[0];
  if (!event) return null;
  const booked = !!bookedIds[event.id];
  const full = event.seatsLeft === 0 && !booked;

  const next = () => {
    if (list.length < 2) return;
    setGone({ event, n: index });
    setIndex((i) => i + 1);
    setProblem(null);
  };
  const onBook = async () => {
    if (busy || booked || full) return;
    setBusy(true);
    setProblem(null);
    const message = await book(event);
    setBusy(false);
    setProblem(message);
    // The button row grows by one line; bring it into view.
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 80);
  };

  const dark = theme.isDark;
  const sheet = dark ? theme.colors.surfaceDefault : '#FFFFFF';
  const ink = dark ? theme.colors.textPrimary : '#101828';
  const soft = dark ? theme.colors.textSecondary : '#667085';
  const line = dark ? theme.colors.borderDefault : '#EAECF0';
  const accent = dark ? '#A98BFF' : '#5F03FF';
  const tile = dark ? theme.colors.surfaceElevated : '#F4F1FF';
  const peek = fx(136) + insets.bottom;
  const hero = height - peek;

  const rows = [
    { icon: CalendarDays, title: event.dateLabel, sub: null },
    { icon: Clock, title: event.timeLabel, sub: null },
    { icon: MapPin, title: event.venue, sub: [event.city, event.country].filter((x, i, a) => x && a.indexOf(x) === i).join(', ') },
    ...(event.host ? [{ icon: User, title: event.host, sub: 'Host' }] : []),
  ];

  return (
    <View style={{ flex: 1, backgroundColor: '#DDE9DC' }}>
      <Image source={MAP} style={StyleSheet.absoluteFill} contentFit="cover" />
      <ScrollView ref={scroll} showsVerticalScrollIndicator={false} bounces={false} overScrollMode="never">
        <Pressable
          onPress={next}
          style={{ height: hero, alignItems: 'center', justifyContent: 'center' }}
          accessibilityRole="button"
          accessibilityLabel={`${event.title}, ${event.dateLabel}, ${event.city}. Show next event`}
        >
          <View style={{ width: CARD_W, height: CARD_H, marginTop: insets.top }}>
            {shown
              .map((e, k) => <FanCard key={e.id} event={e} slot={k} order={shown.length - k} />)
              .reverse()}
            {gone ? <LeavingCard key={`gone-${gone.n}`} event={gone.event} onDone={() => setGone((g) => (g?.n === gone.n ? null : g))} /> : null}
            <People event={event} />
          </View>
        </Pressable>

        <View style={[styles.sheet, { backgroundColor: sheet, paddingBottom: insets.bottom + fx(20) }]}>
          <View style={[styles.grabber, { backgroundColor: line }]} />
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: ink }]} numberOfLines={2}>
                {event.title}
              </Text>
              <Text style={[styles.meta, { color: soft }]} numberOfLines={1}>
                {event.city} · {event.category}
                {event.sample ? <Text style={[styles.sample, { color: accent }]}> · Sample event</Text> : null}
              </Text>
            </View>
            <Pressable
              onPress={() => scroll.current?.scrollToEnd({ animated: true })}
              style={[styles.up, { backgroundColor: tile }]}
              accessibilityRole="button"
              accessibilityLabel="Show event details"
            >
              <ChevronUp size={fx(22)} color={accent} />
            </Pressable>
          </View>

          <View style={{ gap: fx(14), marginTop: fx(26) }}>
            {rows.map((r) => (
              <View key={r.title + r.sub} style={styles.row}>
                <View style={[styles.rowIcon, { backgroundColor: tile }]}>
                  <r.icon size={fx(20)} color={accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowTitle, { color: ink }]}>{r.title}</Text>
                  {r.sub ? <Text style={[styles.rowSub, { color: soft }]}>{r.sub}</Text> : null}
                </View>
              </View>
            ))}
          </View>

          {event.about ? (
            <>
              <Text style={[styles.section, { color: ink }]}>About</Text>
              <Text style={[styles.body, { color: soft }]}>{event.about}</Text>
            </>
          ) : null}
          {event.schedule.length ? (
            <>
              <Text style={[styles.section, { color: ink }]}>Schedule</Text>
              {event.schedule.map((s) => (
                <View key={s.time + s.title} style={styles.slot}>
                  <Text style={[styles.slotTime, { color: accent }]}>{s.time}</Text>
                  <Text style={[styles.slotTitle, { color: ink }]}>{s.title}</Text>
                </View>
              ))}
            </>
          ) : null}

          <View style={[styles.footer, { borderTopColor: line }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.price, { color: ink }]}>{event.price}</Text>
              {event.seatsLeft !== null ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(5) }}>
                  <Ticket size={fx(14)} color={soft} />
                  <Text style={[styles.rowSub, { color: soft }]}>{event.seatsLeft === 1 ? '1 seat left' : `${event.seatsLeft} seats left`}</Text>
                </View>
              ) : null}
            </View>
            <Pressable
              onPress={onBook}
              disabled={busy || booked || full}
              accessibilityRole="button"
              accessibilityLabel={booked ? 'Booked' : full ? 'Event full' : 'Book now'}
              accessibilityState={{ disabled: booked || full, busy }}
              style={({ pressed }) => [
                styles.book,
                { backgroundColor: booked ? '#12B76A' : full ? '#98A2B3' : '#5F03FF', opacity: pressed ? 0.85 : 1 },
              ]}
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : booked ? (
                <Booked />
              ) : (
                <Text style={styles.bookText}>{full ? 'Event full' : 'Book now'}</Text>
              )}
            </Pressable>
          </View>
          {problem ? (
            <Text style={styles.problem} accessibilityLiveRegion="polite">
              {problem}
            </Text>
          ) : null}
          {booked && onOpenNotifications ? (
            <Pressable onPress={onOpenNotifications} hitSlop={8} style={{ alignSelf: 'center', marginTop: fx(14) }} accessibilityRole="button">
              <Text style={[styles.link, { color: accent }]}>See it in Notifications</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>

      <Pressable onPress={onClose} style={[styles.close, { top: insets.top + fx(10) }]} accessibilityRole="button" accessibilityLabel="Close">
        <X size={fx(22)} color="#101828" />
      </Pressable>
    </View>
  );
}

function Photo({ event }: { event: PulseEvent }) {
  return event.image ? (
    <Image source={event.image} style={styles.photo} contentFit="cover" transition={120} />
  ) : (
    <LinearGradient colors={['#5F03FF', '#8D57FF']} style={[styles.photo, { alignItems: 'center', justifyContent: 'center' }]}>
      <CalendarDays size={fx(56)} color="#FFFFFF" />
    </LinearGradient>
  );
}

function DateBadge({ event }: { event: PulseEvent }) {
  return (
    <View style={styles.badge}>
      <View style={styles.badgeTop}>
        <Text style={styles.badgeMonth}>{event.month}</Text>
      </View>
      <Text style={styles.badgeDay}>{event.day}</Text>
    </View>
  );
}

const SPRING = { damping: 17, stiffness: 170, mass: 0.9 };

function FanCard({ event, slot, order }: { event: PulseEvent; slot: number; order: number }) {
  const s = SLOTS[slot];
  const x = useSharedValue(slot === 4 ? s.x : 0);
  const y = useSharedValue(slot === 4 ? s.y : 0);
  const r = useSharedValue(slot === 4 ? s.r : 0);
  const shown = useSharedValue(slot === 4 ? 0 : 1);
  const badge = useSharedValue(0);
  useEffect(() => {
    x.value = withSpring(s.x, SPRING);
    y.value = withSpring(s.y, SPRING);
    r.value = withSpring(s.r, SPRING);
    shown.value = withTiming(slot === 4 ? 0 : 1, { duration: 200 });
    badge.value = slot === 0 ? withDelay(140, withSpring(1, { damping: 12, stiffness: 220 })) : 0;
  }, [slot]); // eslint-disable-line react-hooks/exhaustive-deps
  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateX: x.value }, { translateY: y.value }, { rotate: `${r.value}deg` }],
  }));
  const badgeStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, badge.value), transform: [{ scale: badge.value }] }));
  return (
    <Animated.View style={[styles.cardSlot, { zIndex: order }, style]} pointerEvents="none">
      <View style={styles.card}>
        <Photo event={event} />
      </View>
      <Animated.View style={[styles.badgeSpot, badgeStyle]}>
        <DateBadge event={event} />
      </Animated.View>
    </Animated.View>
  );
}

// Worked out here because animation styles run on the UI thread, where fx() cannot be called.
const LEAVE_X = fx(260);
const LEAVE_Y = fx(50);

/** The front card swings off to the right and the one behind it takes its place. */
function LeavingCard({ event, onDone }: { event: PulseEvent; onDone: () => void }) {
  const p = useSharedValue(0);
  const s = SLOTS[0];
  useEffect(() => {
    p.value = withTiming(1, { duration: 340, easing: Easing.in(Easing.quad) });
    const t = setTimeout(onDone, 360);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const style = useAnimatedStyle(() => ({
    opacity: 1 - p.value * p.value,
    transform: [{ translateX: s.x + p.value * LEAVE_X }, { translateY: s.y + p.value * LEAVE_Y }, { rotate: `${s.r + p.value * 30}deg` }],
  }));
  return (
    <Animated.View style={[styles.cardSlot, { zIndex: 20 }, style]} pointerEvents="none">
      <View style={styles.card}>
        <Photo event={event} />
      </View>
      <View style={styles.badgeSpot}>
        <DateBadge event={event} />
      </View>
    </Animated.View>
  );
}

function People({ event }: { event: PulseEvent }) {
  if (!event.going) return null;
  return (
    <>
      <View style={styles.faces} pointerEvents="none">
        {event.avatars.map((a, i) => (
          <Image key={i} source={a} style={[styles.face, i ? { marginLeft: -fx(30) } : null]} />
        ))}
      </View>
      <View style={styles.count} pointerEvents="none" accessibilityLabel={`${event.going} people going`}>
        <Image source={COUNT} style={StyleSheet.absoluteFill} contentFit="contain" />
        <Text style={styles.countText}>{event.going > 999 ? '999+' : event.going}</Text>
      </View>
    </>
  );
}

function Booked() {
  const pop = useSharedValue(0.6);
  useEffect(() => {
    pop.value = withSpring(1, { damping: 9, stiffness: 220 });
  }, [pop]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Animated.View style={[{ flexDirection: 'row', alignItems: 'center', gap: fx(7) }, style]}>
      <Check size={fx(19)} color="#FFFFFF" strokeWidth={3} />
      <Text style={styles.bookText}>Booked</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cardSlot: { position: 'absolute', left: 0, top: 0, width: CARD_W, height: CARD_H },
  card: {
    flex: 1,
    borderRadius: fx(24),
    backgroundColor: '#FFFFFF',
    padding: fx(8),
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  photo: { flex: 1, borderRadius: fx(17), overflow: 'hidden' },
  badgeSpot: { position: 'absolute', right: -fx(18), top: -fx(18), elevation: 10 },
  badge: {
    width: fx(54),
    height: fx(56),
    borderRadius: fx(13),
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    alignItems: 'center',
    borderWidth: fx(2),
    borderColor: '#FFFFFF',
  },
  badgeTop: { alignSelf: 'stretch', height: fx(23), backgroundColor: '#FF2D2D', alignItems: 'center', justifyContent: 'center' },
  badgeMonth: { fontFamily: infliqFonts.bold, fontSize: fx(13), lineHeight: fx(17), color: '#FFFFFF' },
  badgeDay: { fontFamily: infliqFonts.bold, fontSize: fx(20), lineHeight: fx(28), color: '#101828' },
  faces: { position: 'absolute', left: -fx(74), top: CARD_H * 0.84, flexDirection: 'row', zIndex: 30, elevation: 12 },
  face: { width: fx(68), height: fx(68) },
  count: { position: 'absolute', left: CARD_W * 0.72, top: CARD_H * 1.1, width: fx(62), height: fx(62), zIndex: 30, elevation: 12, alignItems: 'center', justifyContent: 'center' },
  countText: { fontFamily: infliqFonts.bold, fontSize: fx(17), color: '#101828', marginTop: -fx(8) },
  sheet: {
    borderTopLeftRadius: fx(30),
    borderTopRightRadius: fx(30),
    paddingHorizontal: fx(22),
    paddingTop: fx(10),
  },
  grabber: { width: fx(44), height: fx(5), borderRadius: 9, alignSelf: 'center', marginBottom: fx(14) },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: fx(12), minHeight: fx(84) },
  title: { fontFamily: infliqFonts.bold, fontSize: fx(21), lineHeight: fx(27) },
  meta: { fontFamily: infliqFonts.medium, fontSize: fx(14.5), marginTop: fx(4) },
  up: { width: fx(42), height: fx(42), borderRadius: fx(21), alignItems: 'center', justifyContent: 'center' },
  sample: { fontFamily: infliqFonts.semiBold, color: '#5F03FF' },
  row: { flexDirection: 'row', alignItems: 'center', gap: fx(13) },
  rowIcon: { width: fx(44), height: fx(44), borderRadius: fx(14), alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontFamily: infliqFonts.semiBold, fontSize: fx(15.5), lineHeight: fx(21) },
  rowSub: { fontFamily: infliqFonts.regular, fontSize: fx(13.5), lineHeight: fx(19) },
  section: { fontFamily: infliqFonts.bold, fontSize: fx(17), marginTop: fx(24), marginBottom: fx(8) },
  body: { fontFamily: infliqFonts.regular, fontSize: fx(15), lineHeight: fx(23) },
  slot: { flexDirection: 'row', gap: fx(12), paddingVertical: fx(6) },
  slotTime: { width: fx(76), fontFamily: infliqFonts.semiBold, fontSize: fx(13.5), lineHeight: fx(20), color: '#5F03FF' },
  slotTitle: { flex: 1, fontFamily: infliqFonts.medium, fontSize: fx(14), lineHeight: fx(20) },
  footer: { flexDirection: 'row', alignItems: 'center', gap: fx(14), marginTop: fx(24), paddingTop: fx(18), borderTopWidth: 1 },
  price: { fontFamily: infliqFonts.bold, fontSize: fx(23) },
  book: { height: fx(54), minWidth: fx(178), borderRadius: fx(27), alignItems: 'center', justifyContent: 'center', paddingHorizontal: fx(24) },
  bookText: { fontFamily: infliqFonts.bold, fontSize: fx(17), color: '#FFFFFF' },
  problem: { fontFamily: infliqFonts.medium, fontSize: fx(14), color: '#D92D20', textAlign: 'center', marginTop: fx(12) },
  link: { fontFamily: infliqFonts.semiBold, fontSize: fx(15), color: '#5F03FF' },
  close: {
    position: 'absolute',
    left: fx(20),
    width: fx(46),
    height: fx(46),
    borderRadius: fx(23),
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
});

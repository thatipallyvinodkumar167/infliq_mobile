import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronDown, Clock, DoorOpen, Globe, Info, MapPin, PawPrint, Smile, Ticket, Users, X } from 'lucide-react-native';
import { ChevronRight } from '../ui/arrows';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEventsBooking } from '../../hooks/useEventsBooking';
import { infliqFonts, useTheme } from '../../theme';
import { BookingSuccessAnimation } from './BookingSuccessAnimation';
import { BookingToast } from './BookingToast';
import { EventBookingButton } from './EventBookingButton';
import { EventCard } from './EventCard';
import { HeaderNotification } from './HeaderNotification';

const MAP_BG = require('../../assets/figma/home/pulse/map.jpg');
const USER_AVATAR = require('../../assets/figma/nav/avatar.png');

interface Props {
  visible: boolean;
  initialEventId?: string;
  onClose: () => void;
}

export function EventDiscoveryModal({ visible, initialEventId, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { events, bookedIds, bookEvent } = useEventsBooking();

  const [activeIndex, setActiveIndex] = useState(0);
  const [readMore, setReadMore] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [justBookedId, setJustBookedId] = useState<string | null>(null);

  const entranceAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    if (initialEventId) {
      const idx = events.findIndex((e) => e.id === initialEventId);
      if (idx >= 0) setActiveIndex(idx);
    }
    setReadMore(false);
    setTermsOpen(false);
    setScheduleOpen(false);
    setJustBookedId(null);

    entranceAnim.setValue(0);
    Animated.spring(entranceAnim, {
      toValue: 1,
      friction: 8,
      tension: 65,
      useNativeDriver: true,
    }).start();
  }, [visible, initialEventId, events, entranceAnim]);

  const activeEvent = events[activeIndex] ?? events[0];
  if (!activeEvent) return null;
  const isBooked = !!bookedIds[activeEvent.id];

  const handleCycleNext = () => {
    setActiveIndex((prev) => (prev + 1) % events.length);
    setReadMore(false);
    setTermsOpen(false);
    setScheduleOpen(false);
    setJustBookedId(null);
  };

  const handleBook = () => {
    const res = bookEvent(activeEvent.id);
    if (res) {
      setJustBookedId(activeEvent.id);
    }
  };

  const bg = theme.isDark ? theme.colors.surfaceDefault : '#FFFFFF';
  const cardBg = theme.isDark ? theme.colors.surfaceCard : '#FFFFFF';
  const textPrimary = theme.isDark ? theme.colors.textPrimary : '#101828';
  const textSecondary = theme.isDark ? theme.colors.textSecondary : '#475467';
  const borderCol = theme.isDark ? theme.colors.borderDefault : '#EAECF0';
  const iconBoxBg = theme.isDark ? theme.colors.surfaceElevated : '#F9FAFB';

  const cardTranslateY = entranceAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [28, 0],
  });

  const thingsRows = [
    { icon: Clock, label: activeEvent.thingsToKnow.duration },
    { icon: Globe, label: activeEvent.thingsToKnow.languages },
    { icon: Ticket, label: activeEvent.thingsToKnow.ticketAge },
    { icon: Info, label: activeEvent.thingsToKnow.entryAge },
    { icon: MapPin, label: activeEvent.thingsToKnow.layout },
    { icon: Users, label: activeEvent.thingsToKnow.seating },
    { icon: Smile, label: activeEvent.thingsToKnow.kidFriendly ? 'Kid Friendly' : 'Adults Only (18+)' },
    { icon: PawPrint, label: activeEvent.thingsToKnow.petsAllowed ? 'Pets allowed' : 'Pets not allowed' },
  ];

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={[styles.root, { backgroundColor: bg }]}>
        <ScrollView
          contentContainerStyle={{ paddingBottom: insets.bottom + 36 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Top Map Hero + Stacked 3D Flip Event Card */}
          <View style={[styles.heroArea, { paddingTop: insets.top + 12 }]}>
            <Image source={MAP_BG} style={[StyleSheet.absoluteFill, { opacity: theme.isDark ? 0.14 : 0.25 }]} contentFit="cover" />
            <LinearGradient
              colors={
                theme.isDark
                  ? ['rgba(11,13,24,0.2)', 'rgba(11,13,24,0.9)', bg]
                  : ['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.85)', '#FFFFFF']
              }
              locations={[0, 0.72, 1]}
              style={StyleSheet.absoluteFill}
            />

            {/* Header Bar: Close X + Notification Bell + Avatar */}
            <View style={styles.headerRow}>
              <Pressable
                onPress={onClose}
                accessibilityLabel="Close events"
                style={({ pressed }) => [
                  styles.circleBtn,
                  {
                    backgroundColor: theme.isDark ? 'rgba(28,34,55,0.92)' : '#FFFFFF',
                    borderColor: borderCol,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <X size={20} color={textPrimary} />
              </Pressable>

              <View style={styles.headerRight}>
                <HeaderNotification size={42} />
                <Image source={USER_AVATAR} style={styles.userAvatar} contentFit="cover" />
              </View>
            </View>

            {/* Stacked 3D Flip Event Card */}
            <Animated.View
              style={[
                styles.cardCenter,
                { opacity: entranceAnim, transform: [{ translateY: cardTranslateY }] },
              ]}
            >
              <EventCard
                event={activeEvent}
                backEvents={[
                  events[(activeIndex + 1) % events.length],
                  events[(activeIndex + 2) % events.length],
                ]}
                booked={isBooked}
                onBook={handleBook}
                onCycleNext={handleCycleNext}
              />
            </Animated.View>

            {/* Event Switcher Pills (side cards quick-select) */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.switcherRow}
            >
              {events.map((ev, idx) => {
                const active = idx === activeIndex;
                const evBooked = !!bookedIds[ev.id];
                return (
                  <Pressable
                    key={ev.id}
                    onPress={() => {
                      setActiveIndex(idx);
                      setJustBookedId(null);
                    }}
                    style={[
                      styles.switcherPill,
                      {
                        backgroundColor: active
                          ? '#5F03FF'
                          : theme.isDark
                            ? theme.colors.surfaceElevated
                            : '#F3F4F6',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.switcherText,
                        { color: active ? '#FFFFFF' : textPrimary },
                      ]}
                      numberOfLines={1}
                    >
                      {ev.month} {ev.day} · {ev.title.split(' ')[0]}
                      {evBooked ? ' ✓' : ''}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* Details Content */}
          <View style={styles.body}>
            <BookingSuccessAnimation visible={justBookedId === activeEvent.id} />

            {/* About Event */}
            <View style={styles.aboutBlock}>
              <Image source={activeEvent.image} style={styles.aboutThumb} contentFit="cover" />
              <Text style={[styles.sectionTitle, { color: textPrimary }]}>About Event</Text>
              <Text style={[styles.aboutText, { color: textSecondary }]} numberOfLines={readMore ? undefined : 3}>
                {activeEvent.about}
              </Text>
              <Pressable onPress={() => setReadMore((v) => !v)} hitSlop={8}>
                <Text style={[styles.readMore, { color: textPrimary }]}>
                  {readMore ? 'Show Less' : 'Read More'}
                </Text>
              </Pressable>
            </View>

            {/* Things to Know */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, { color: textPrimary }]}>Things to Know</Text>
              <View style={styles.thingsList}>
                {thingsRows.map((row) => {
                  const Icon = row.icon;
                  return (
                    <View key={row.label} style={styles.thingRow}>
                      <Icon size={17} color={textSecondary} />
                      <Text style={[styles.thingText, { color: textSecondary }]}>{row.label}</Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* More -> Terms and conditions */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, { color: textPrimary }]}>More</Text>
              <Pressable
                onPress={() => setTermsOpen((v) => !v)}
                style={[styles.termsCard, { backgroundColor: cardBg, borderColor: borderCol }]}
              >
                <View style={styles.termsHeader}>
                  <Text style={[styles.termsTitle, { color: textPrimary }]}>Terms and conditions</Text>
                  {termsOpen ? <ChevronDown size={18} color={textSecondary} /> : <ChevronRight size={18} color={textSecondary} />}
                </View>
                {termsOpen && (
                  <View style={styles.termsBody}>
                    {activeEvent.terms.map((t) => (
                      <Text key={t} style={[styles.termItem, { color: textSecondary }]}>
                        • {t}
                      </Text>
                    ))}
                  </View>
                )}
              </Pressable>
            </View>

            {/* Venue, Gates & Book Event Card */}
            <View style={[styles.bookingCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
              <View style={styles.venueRow}>
                <View style={[styles.venueIconBox, { backgroundColor: iconBoxBg, borderColor: borderCol }]}>
                  <MapPin size={18} color={textPrimary} />
                </View>
                <Text style={[styles.venueAddress, { color: textPrimary }]}>
                  {activeEvent.venueAddress}
                </Text>
              </View>

              <Pressable onPress={() => setScheduleOpen((v) => !v)} style={styles.venueRow}>
                <View style={[styles.venueIconBox, { backgroundColor: iconBoxBg, borderColor: borderCol }]}>
                  <DoorOpen size={18} color={textPrimary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.gatesText, { color: textPrimary }]}>{activeEvent.gatesOpen}</Text>
                  <Text style={[styles.scheduleHint, { color: textSecondary }]}>
                    {scheduleOpen ? 'Hide schedule & timeline' : 'View full schedule & timeline'}
                  </Text>
                </View>
              </Pressable>

              {scheduleOpen && (
                <View style={[styles.scheduleBox, { borderColor: borderCol }]}>
                  {activeEvent.schedule.map((item) => (
                    <View key={item.time} style={styles.scheduleItem}>
                      <Text style={styles.scheduleTime}>{item.time}</Text>
                      <Text style={[styles.scheduleTitle, { color: textPrimary }]}>{item.title}</Text>
                    </View>
                  ))}
                </View>
              )}

              <View style={[styles.bookingFooter, { borderTopColor: borderCol }]}>
                <View>
                  <View style={styles.priceRow}>
                    <Text style={[styles.priceValue, { color: textPrimary }]}>{activeEvent.priceLabel}</Text>
                    <Text style={[styles.priceSub, { color: textSecondary }]}> onwards</Text>
                  </View>
                  <Text style={[styles.ticketsLeft, { color: textSecondary }]}>
                    {activeEvent.availableTickets} tickets available
                  </Text>
                </View>
                <EventBookingButton booked={isBooked} onPress={handleBook} />
              </View>
            </View>
          </View>
        </ScrollView>

        <BookingToast />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  heroArea: {
    paddingHorizontal: 18,
    paddingBottom: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  userAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  cardCenter: {
    alignItems: 'center',
    marginTop: 4,
  },
  switcherRow: {
    gap: 8,
    paddingTop: 10,
    paddingHorizontal: 4,
  },
  switcherPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  switcherText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: 12,
  },
  body: {
    paddingHorizontal: 18,
    gap: 22,
    paddingTop: 8,
  },
  aboutBlock: {
    gap: 8,
  },
  aboutThumb: {
    width: 42,
    height: 42,
    borderRadius: 21,
    marginBottom: 2,
  },
  sectionBlock: {
    gap: 12,
  },
  sectionTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: 17,
  },
  aboutText: {
    fontFamily: infliqFonts.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  readMore: {
    fontFamily: infliqFonts.bold,
    fontSize: 14,
  },
  thingsList: {
    gap: 12,
  },
  thingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thingText: {
    fontFamily: infliqFonts.regular,
    fontSize: 14,
  },
  termsCard: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  termsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  termsTitle: {
    fontFamily: infliqFonts.semiBold,
    fontSize: 14.5,
  },
  termsBody: {
    marginTop: 10,
    gap: 6,
  },
  termItem: {
    fontFamily: infliqFonts.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  bookingCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  venueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  venueIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  venueAddress: {
    flex: 1,
    fontFamily: infliqFonts.semiBold,
    fontSize: 13.5,
    lineHeight: 19,
  },
  gatesText: {
    fontFamily: infliqFonts.bold,
    fontSize: 14,
  },
  scheduleHint: {
    fontFamily: infliqFonts.regular,
    fontSize: 12,
    marginTop: 2,
  },
  scheduleBox: {
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 10,
  },
  scheduleItem: {
    flexDirection: 'row',
    gap: 10,
  },
  scheduleTime: {
    width: 72,
    fontFamily: infliqFonts.bold,
    fontSize: 12,
    color: '#5F03FF',
  },
  scheduleTitle: {
    flex: 1,
    fontFamily: infliqFonts.medium,
    fontSize: 12.5,
  },
  bookingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 14,
    borderTopWidth: 1,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  priceValue: {
    fontFamily: infliqFonts.bold,
    fontSize: 22,
  },
  priceSub: {
    fontFamily: infliqFonts.regular,
    fontSize: 13,
  },
  ticketsLeft: {
    fontFamily: infliqFonts.medium,
    fontSize: 11.5,
    marginTop: 2,
  },
});

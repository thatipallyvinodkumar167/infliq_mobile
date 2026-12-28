import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Check, MapPin, X } from 'lucide-react-native';
import type { GeoCity } from '../../data/geoHierarchy';
import { useEventsBooking } from '../../hooks/useEventsBooking';
import { fx, infliqFonts, useTheme } from '../../theme';

interface Props {
  city: GeoCity;
  highlightedEventId?: string | null;
  onClose: () => void;
}

export function CityEventBottomSheet({ city, highlightedEventId, onClose }: Props) {
  const { theme } = useTheme();
  const { bookedIds, bookEvent } = useEventsBooking();
  const [expanded, setExpanded] = useState(false);
  const [justBookedId, setJustBookedId] = useState<string | null>(null);

  const cardBg = theme.isDark ? theme.colors.surfaceCard : '#FFFFFF';
  const textPrimary = theme.isDark ? theme.colors.textPrimary : '#101828';
  const textSecondary = theme.isDark ? theme.colors.textSecondary : '#667085';
  const borderCol = theme.isDark ? theme.colors.borderDefault : '#EAECF0';

  const handleBook = (eventId: string, rowId: string) => {
    const notif = bookEvent(eventId);
    if (notif) {
      setJustBookedId(rowId);
      setTimeout(() => setJustBookedId(null), 1600);
    }
  };

  const list = expanded ? city.events : city.events.slice(0, 3);

  return (
    <View style={[styles.sheet, { backgroundColor: cardBg, borderColor: borderCol }]}>
      <View style={styles.handle} />

      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <MapPin size={16} color="#5F03FF" />
          <Text style={[styles.cityTitle, { color: textPrimary }]}>
            {city.name}
          </Text>
        </View>
        <View style={styles.headerRight}>
          {city.events.length > 3 && (
            <Pressable onPress={() => setExpanded((v) => !v)}>
              <Text style={styles.seeAll}>{expanded ? 'Collapse' : 'See All'}</Text>
            </Pressable>
          )}
          <Pressable onPress={onClose} hitSlop={8}>
            <X size={18} color={textSecondary} />
          </Pressable>
        </View>
      </View>

      <Image source={city.banner} style={styles.banner} contentFit="cover" />

      <Text style={[styles.sectionTitle, { color: textPrimary }]}>
        Events in {city.name}
      </Text>

      {list.map((ev) => {
        const booked = !!bookedIds[ev.eventId];
        const justBooked = justBookedId === ev.id;
        const isHighlighted = highlightedEventId === ev.id;
        return (
          <View
            key={ev.id}
            style={[
              styles.eventRow,
              {
                borderColor: isHighlighted ? '#5F03FF' : borderCol,
                backgroundColor: isHighlighted
                  ? theme.isDark
                    ? 'rgba(95,3,255,0.16)'
                    : 'rgba(95,3,255,0.05)'
                  : 'transparent',
              },
            ]}
          >
            <Image source={ev.image} style={styles.thumb} contentFit="cover" />
            <View style={{ flex: 1 }}>
              <View style={styles.titleRow}>
                <Text style={[styles.evTitle, { color: textPrimary }]} numberOfLines={1}>
                  {ev.title}
                </Text>
              </View>
              <Text style={styles.evCat}>
                {ev.category} · {ev.price}
              </Text>
              <Text style={[styles.evMeta, { color: textSecondary }]} numberOfLines={1}>
                {ev.date} · {ev.time}
              </Text>
              <Text style={[styles.evMeta, { color: textSecondary }]} numberOfLines={1}>
                {ev.venue}
              </Text>
            </View>
            <TouchableOpacity
              disabled={booked}
              onPress={() => handleBook(ev.eventId, ev.id)}
              style={[styles.bookBtn, booked && { backgroundColor: '#12B76A' }]}
            >
              {booked && <Check size={13} color="#FFFFFF" strokeWidth={3} />}
              <Text style={styles.bookText}>
                {justBooked ? 'Booked!' : booked ? 'Booked' : 'Book Event'}
              </Text>
            </TouchableOpacity>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    marginHorizontal: fx(16),
    marginTop: fx(12),
    borderRadius: fx(22),
    borderWidth: 1,
    padding: fx(14),
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 4,
  },
  handle: {
    alignSelf: 'center',
    width: fx(38),
    height: fx(4),
    borderRadius: fx(2),
    backgroundColor: '#D0D5DD',
    marginBottom: fx(10),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: fx(10),
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: fx(6) },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: fx(12) },
  cityTitle: { fontFamily: infliqFonts.bold, fontSize: fx(16) },
  seeAll: { fontFamily: infliqFonts.semiBold, fontSize: fx(12.5), color: '#5F03FF' },
  banner: { width: '100%', height: fx(96), borderRadius: fx(14), marginBottom: fx(12) },
  sectionTitle: { fontFamily: infliqFonts.bold, fontSize: fx(14), marginBottom: fx(8) },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(10),
    paddingVertical: fx(8),
    paddingHorizontal: fx(6),
    borderRadius: fx(12),
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  thumb: { width: fx(56), height: fx(52), borderRadius: fx(10) },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: fx(6) },
  evTitle: { fontFamily: infliqFonts.bold, fontSize: fx(13), flex: 1 },
  evCat: { fontFamily: infliqFonts.semiBold, fontSize: fx(11), color: '#5F03FF', marginTop: fx(1) },
  evMeta: { fontFamily: infliqFonts.regular, fontSize: fx(10.5), marginTop: fx(1) },
  bookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(4),
    backgroundColor: '#5F03FF',
    paddingHorizontal: fx(12),
    paddingVertical: fx(8),
    borderRadius: fx(18),
  },
  bookText: { fontFamily: infliqFonts.semiBold, fontSize: fx(11.5), color: '#FFFFFF' },
});

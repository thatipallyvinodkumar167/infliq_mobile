import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Calendar, MapPin } from 'lucide-react-native';
import { ChevronRight } from '../ui/arrows';
import type { EventItem } from '../../data/events';
import { infliqFonts } from '../../theme';

interface Props {
  event: EventItem;
  onFlip: () => void;
}

export function EventCardFront({ event, onFlip }: Props) {
  return (
    <Pressable onPress={onFlip} style={styles.card}>
      <Image source={event.image} style={StyleSheet.absoluteFill} contentFit="cover" />
      <LinearGradient
        colors={['rgba(0,0,0,0.08)', 'rgba(0,0,0,0.18)', 'rgba(0,0,0,0.78)']}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* Top Row: Tilted Date Badge + Category Pill */}
      <View style={styles.topRow}>
        <View style={styles.dateBadge}>
          <View style={styles.dateMonthBar}>
            <Text style={styles.dateMonth}>{event.month}</Text>
          </View>
          <Text style={styles.dateDay}>{event.day}</Text>
        </View>

        <View style={styles.topRightPills}>
          <View style={styles.categoryPill}>
            <Text style={styles.categoryText}>{event.category}</Text>
          </View>
          <View style={styles.pricePill}>
            <Text style={styles.priceText}>{event.priceLabel}</Text>
          </View>
        </View>
      </View>

      {/* Bottom Info */}
      <View style={styles.bottomInfo}>
        <Text style={styles.title} numberOfLines={2}>
          {event.title}
        </Text>
        <View style={styles.metaRow}>
          <Calendar size={13} color="rgba(255,255,255,0.9)" />
          <Text style={styles.metaText} numberOfLines={1}>
            {event.dateLabel} · {event.timeLabel}
          </Text>
        </View>
        <View style={styles.footerRow}>
          <View style={[styles.metaRow, { flex: 1 }]}>
            <MapPin size={13} color="rgba(255,255,255,0.9)" />
            <Text style={styles.metaText} numberOfLines={1}>
              {event.location}
            </Text>
          </View>
          <Pressable onPress={onFlip} style={styles.flipPill} hitSlop={8}>
            <Text style={styles.flipText}>Next</Text>
            <ChevronRight size={12} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    backgroundColor: '#111526',
    justifyContent: 'space-between',
    padding: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  dateBadge: {
    width: 44,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    alignItems: 'center',
    paddingBottom: 4,
    transform: [{ rotate: '-6deg' }],
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },
  dateMonthBar: {
    width: '100%',
    backgroundColor: '#EF4444',
    paddingVertical: 2,
    alignItems: 'center',
  },
  dateMonth: {
    fontFamily: infliqFonts.bold,
    fontSize: 9,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  dateDay: {
    fontFamily: infliqFonts.bold,
    fontSize: 16,
    color: '#101828',
    marginTop: 1,
  },
  topRightPills: {
    alignItems: 'flex-end',
    gap: 6,
  },
  categoryPill: {
    backgroundColor: 'rgba(17, 21, 38, 0.72)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  categoryText: {
    fontFamily: infliqFonts.medium,
    fontSize: 11,
    color: '#FFFFFF',
  },
  pricePill: {
    backgroundColor: '#5F03FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  priceText: {
    fontFamily: infliqFonts.bold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  bottomInfo: {
    gap: 5,
    paddingBottom: 14,
  },
  title: {
    fontFamily: infliqFonts.bold,
    fontSize: 19,
    lineHeight: 24,
    color: '#FFFFFF',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontFamily: infliqFonts.medium,
    fontSize: 12,
    color: 'rgba(255,255,255,0.92)',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  flipPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  flipText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: 11,
    color: '#FFFFFF',
  },
});

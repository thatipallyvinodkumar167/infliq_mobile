import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BadgeCheck, MapPin, RotateCcw, Sparkles, Ticket } from 'lucide-react-native';
import type { EventItem } from '../../data/events';
import { infliqFonts, useTheme } from '../../theme';
import { EventBookingButton } from './EventBookingButton';

interface Props {
  event: EventItem;
  booked: boolean;
  onBook: () => void;
  onFlipBack: () => void;
}

export function EventCardBack({ event, booked, onBook, onFlipBack }: Props) {
  const { theme } = useTheme();
  const cardBg = theme.isDark ? theme.colors.surfaceCard : '#FFFFFF';
  const titleColor = theme.isDark ? theme.colors.textPrimary : '#101828';
  const subColor = theme.isDark ? theme.colors.textSecondary : '#475467';
  const pillBg = theme.isDark ? theme.colors.surfaceElevated : '#F4F3FF';

  return (
    <View style={[styles.card, { backgroundColor: cardBg, borderColor: theme.isDark ? theme.colors.borderDefault : '#EAECF0' }]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: titleColor }]} numberOfLines={1}>
            {event.title}
          </Text>
          <View style={styles.orgRow}>
            <Text style={[styles.orgText, { color: subColor }]} numberOfLines={1}>
              Hosted by {event.organizer.name}
            </Text>
            {event.organizer.verified && <BadgeCheck size={14} color="#5F03FF" />}
          </View>
        </View>
        <Pressable onPress={onFlipBack} style={[styles.backBtn, { backgroundColor: pillBg }]} hitSlop={8}>
          <RotateCcw size={13} color="#5F03FF" />
          <Text style={styles.backBtnText}>Front</Text>
        </Pressable>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={[styles.desc, { color: subColor }]}>{event.about}</Text>

        <View style={styles.infoGrid}>
          <View style={[styles.infoChip, { backgroundColor: pillBg }]}>
            <Ticket size={13} color="#5F03FF" />
            <Text style={[styles.infoChipText, { color: titleColor }]}>
              {event.availableTickets} tickets left
            </Text>
          </View>
          <View style={[styles.infoChip, { backgroundColor: pillBg }]}>
            <MapPin size={13} color="#5F03FF" />
            <Text style={[styles.infoChipText, { color: titleColor }]} numberOfLines={1}>
              {event.location}
            </Text>
          </View>
        </View>

        <Text style={[styles.sectionLabel, { color: titleColor }]}>Highlights</Text>
        {event.highlights.slice(0, 3).map((h) => (
          <View key={h} style={styles.bulletRow}>
            <Sparkles size={12} color="#5F03FF" />
            <Text style={[styles.bulletText, { color: subColor }]}>{h}</Text>
          </View>
        ))}

        <Text style={[styles.sectionLabel, { color: titleColor, marginTop: 6 }]}>Terms</Text>
        <Text style={[styles.termsText, { color: subColor }]} numberOfLines={2}>
          {event.terms[0]}
        </Text>
      </ScrollView>

      <View style={styles.footer}>
        <View>
          <Text style={[styles.price, { color: titleColor }]}>{event.priceLabel}</Text>
          <Text style={[styles.onwards, { color: subColor }]}>per pass</Text>
        </View>
        <EventBookingButton booked={booked} onPress={onBook} compact />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1.5,
    padding: 16,
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  title: {
    fontFamily: infliqFonts.bold,
    fontSize: 16,
  },
  orgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  orgText: {
    fontFamily: infliqFonts.medium,
    fontSize: 12,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  backBtnText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: 11,
    color: '#5F03FF',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    gap: 8,
    paddingBottom: 8,
  },
  desc: {
    fontFamily: infliqFonts.regular,
    fontSize: 12.5,
    lineHeight: 18,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  infoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  infoChipText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: 11.5,
  },
  sectionLabel: {
    fontFamily: infliqFonts.bold,
    fontSize: 12.5,
    marginTop: 2,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bulletText: {
    flex: 1,
    fontFamily: infliqFonts.regular,
    fontSize: 12,
  },
  termsText: {
    fontFamily: infliqFonts.regular,
    fontSize: 11.5,
    lineHeight: 16,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(152,162,179,0.3)',
  },
  price: {
    fontFamily: infliqFonts.bold,
    fontSize: 17,
  },
  onwards: {
    fontFamily: infliqFonts.regular,
    fontSize: 11,
  },
});

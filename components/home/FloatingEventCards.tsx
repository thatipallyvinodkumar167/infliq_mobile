import React from 'react';
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { Check, MapPin } from 'lucide-react-native';
import { fx, infliqFonts, useTheme } from '../../theme';

export interface FloatingGlobeCardItem {
  id: string;
  title: string;
  subtitle: string;
  location: string;
  image: ImageSource;
  x: number;
  y: number;
  /** Optional eventId if this card can be booked directly */
  bookableEventId?: string;
  booked?: boolean;
  onPress: () => void;
  onBook?: () => void;
}

interface Props {
  items: FloatingGlobeCardItem[];
  containerWidth: number;
  containerHeight: number;
}

const CARD_W = fx(168);
const CARD_H = fx(66);

export function FloatingEventCards({ items, containerWidth, containerHeight }: Props) {
  const { theme } = useTheme();
  const cardBg = theme.isDark ? 'rgba(22, 27, 46, 0.94)' : 'rgba(255, 255, 255, 0.95)';
  const textPrimary = theme.isDark ? theme.colors.textPrimary : '#101828';
  const textSecondary = theme.isDark ? theme.colors.textSecondary : '#667085';
  const borderCol = theme.isDark ? 'rgba(139, 92, 246, 0.45)' : 'rgba(95, 3, 255, 0.28)';

  // Stagger and clamp cards inside screen bounds so they never overlap each other or controls
  const placed: { item: FloatingGlobeCardItem; left: number; top: number }[] = [];
  const maxRight = Math.max(fx(12), containerWidth - CARD_W - fx(58)); // leave room for right zoom controls
  const maxBottom = Math.max(fx(12), containerHeight - CARD_H - fx(8));

  for (const item of items.slice(0, 3)) {
    let left = Math.max(fx(10), Math.min(maxRight, item.x - CARD_W / 2));
    let top = Math.max(fx(8), Math.min(maxBottom, item.y - CARD_H - fx(14)));

    // De-overlap against already placed cards
    for (const prev of placed) {
      const overlapX = Math.abs(left - prev.left) < CARD_W - fx(10);
      const overlapY = Math.abs(top - prev.top) < CARD_H + fx(8);
      if (overlapX && overlapY) {
        top = prev.top + CARD_H + fx(10);
        if (top > maxBottom) {
          top = Math.max(fx(8), prev.top - CARD_H - fx(10));
        }
      }
    }

    placed.push({ item, left, top });
  }

  return (
    <>
      {placed.map(({ item, left, top }) => (
        <Pressable
          key={item.id}
          onPress={item.onPress}
          style={[
            styles.card,
            {
              left,
              top,
              width: CARD_W,
              backgroundColor: cardBg,
              borderColor: borderCol,
            },
          ]}
        >
          <Image source={item.image} style={styles.thumb} contentFit="cover" />
          <View style={styles.info}>
            <Text style={[styles.title, { color: textPrimary }]} numberOfLines={1}>
              {item.title}
            </Text>
            <View style={styles.locRow}>
              <MapPin size={10} color="#5F03FF" />
              <Text style={[styles.loc, { color: textSecondary }]} numberOfLines={1}>
                {item.location}
              </Text>
            </View>
            <View style={styles.bottomRow}>
              <Text style={styles.sub} numberOfLines={1}>
                {item.subtitle}
              </Text>
              {item.bookableEventId && item.onBook && (
                <TouchableOpacity
                  disabled={item.booked}
                  onPress={item.onBook}
                  style={[styles.miniBookBtn, item.booked && { backgroundColor: '#12B76A' }]}
                >
                  {item.booked && <Check size={9} color="#FFFFFF" strokeWidth={3} />}
                  <Text style={styles.miniBookText}>{item.booked ? 'Booked' : 'Book'}</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    zIndex: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(8),
    padding: fx(7),
    borderRadius: fx(14),
    borderWidth: 1,
    shadowColor: '#5F03FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 22,
  },
  thumb: {
    width: fx(42),
    height: fx(48),
    borderRadius: fx(10),
  },
  info: {
    flex: 1,
    gap: fx(2),
  },
  title: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(11),
  },
  locRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(3),
  },
  loc: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(9.5),
    flex: 1,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: fx(4),
    marginTop: fx(1),
  },
  sub: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(9.5),
    color: '#5F03FF',
    flex: 1,
  },
  miniBookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(2),
    backgroundColor: '#5F03FF',
    paddingHorizontal: fx(7),
    paddingVertical: fx(3),
    borderRadius: fx(10),
  },
  miniBookText: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(9),
    color: '#FFFFFF',
  },
});

import React, { useEffect, useRef } from 'react';
import { Animated, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, Sparkles, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEventsBooking } from '../../hooks/useEventsBooking';
import { infliqFonts, useTheme } from '../../theme';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function NotificationDropdown({ visible, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useEventsBooking();
  const slideY = useRef(new Animated.Value(-18)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    slideY.setValue(-18);
    opacity.setValue(0);
    Animated.parallel([
      Animated.spring(slideY, { toValue: 0, friction: 8, tension: 80, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
    ]).start();
  }, [visible, slideY, opacity]);

  const cardBg = theme.isDark ? theme.colors.surfaceCard : '#FFFFFF';
  const textPrimary = theme.isDark ? theme.colors.textPrimary : '#101828';
  const textSecondary = theme.isDark ? theme.colors.textSecondary : '#475467';
  const borderCol = theme.isDark ? theme.colors.borderDefault : '#EAECF0';

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Animated.View
          style={[
            styles.dropdown,
            {
              top: insets.top + 62,
              backgroundColor: cardBg,
              borderColor: borderCol,
              opacity,
              transform: [{ translateY: slideY }],
            },
          ]}
        >
          <Pressable onPress={(e) => e.stopPropagation()}>
            <View style={[styles.header, { borderBottomColor: borderCol }]}>
              <View style={styles.headerLeft}>
                <Text style={[styles.headerTitle, { color: textPrimary }]}>Booking Notifications</Text>
                {unreadCount > 0 && (
                  <View style={styles.countPill}>
                    <Text style={styles.countPillText}>{unreadCount} new</Text>
                  </View>
                )}
              </View>
              <View style={styles.headerActions}>
                {unreadCount > 0 && (
                  <Pressable onPress={markAllAsRead} hitSlop={8}>
                    <Text style={styles.markAllText}>Mark all read</Text>
                  </Pressable>
                )}
                <Pressable onPress={onClose} hitSlop={8}>
                  <X size={18} color={textSecondary} />
                </Pressable>
              </View>
            </View>

            <ScrollView style={styles.list} contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
              {notifications.length === 0 ? (
                <View style={styles.empty}>
                  <Sparkles size={24} color="#5F03FF" />
                  <Text style={[styles.emptyTitle, { color: textPrimary }]}>No bookings yet</Text>
                  <Text style={[styles.emptySub, { color: textSecondary }]}>
                    Book an event in Global Pulse to receive instant confirmation notifications here.
                  </Text>
                </View>
              ) : (
                notifications.map((n) => (
                  <Pressable
                    key={n.id}
                    onPress={() => markAsRead(n.id)}
                    style={[
                      styles.item,
                      {
                        borderColor: borderCol,
                        backgroundColor: n.read
                          ? 'transparent'
                          : theme.isDark
                            ? 'rgba(95, 3, 255, 0.14)'
                            : '#F5F3FF',
                      },
                    ]}
                  >
                    <View style={styles.iconWrap}>
                      <CheckCircle2 size={20} color="#12B76A" />
                    </View>
                    <View style={styles.itemBody}>
                      <View style={styles.itemTop}>
                        <Text style={[styles.itemHeadline, { color: textPrimary }]} numberOfLines={2}>
                          {n.headline}
                        </Text>
                        {!n.read && <View style={styles.unreadDot} />}
                      </View>
                      <Text style={styles.itemMessage}>{n.message}</Text>
                      <View style={styles.itemMetaRow}>
                        <Text style={[styles.itemMeta, { color: textSecondary }]}>
                          {n.eventDate} · {n.timestamp}
                        </Text>
                        {!n.read && (
                          <Text style={styles.markReadHint}>Tap to mark read</Text>
                        )}
                      </View>
                    </View>
                  </Pressable>
                ))
              )}
            </ScrollView>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.28)',
    paddingHorizontal: 16,
  },
  dropdown: {
    position: 'absolute',
    left: 16,
    right: 16,
    maxHeight: 420,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 16,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: 15,
  },
  countPill: {
    backgroundColor: '#5F03FF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  countPillText: {
    fontFamily: infliqFonts.bold,
    fontSize: 11,
    color: '#FFFFFF',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  markAllText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: 12,
    color: '#5F03FF',
  },
  list: {
    maxHeight: 340,
  },
  listContent: {
    padding: 12,
    gap: 8,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 20,
    gap: 8,
  },
  emptyTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: 15,
  },
  emptySub: {
    fontFamily: infliqFonts.regular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  item: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(18, 183, 106, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  itemBody: {
    flex: 1,
    gap: 3,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemHeadline: {
    flex: 1,
    fontFamily: infliqFonts.semiBold,
    fontSize: 13,
    lineHeight: 18,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#5F03FF',
    marginTop: 4,
  },
  itemMessage: {
    fontFamily: infliqFonts.bold,
    fontSize: 13,
    color: '#5F03FF',
  },
  itemMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  itemMeta: {
    fontFamily: infliqFonts.regular,
    fontSize: 11.5,
  },
  markReadHint: {
    fontFamily: infliqFonts.medium,
    fontSize: 11,
    color: '#5F03FF',
  },
});

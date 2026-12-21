import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { BadgeCheck, Heart, MessageCircle, Share2, X } from 'lucide-react-native';

export type MapSheet = {
  title: string;
  subtitle: string;
  body: string;
  meta: string;
  image?: string;
  avatar?: string;
  verified?: boolean;
  actionLabel: string;
  onAction: () => void;
};

type Props = {
  sheet: MapSheet | null;
  onClose: () => void;
  onLike?: () => void;
  liked?: boolean;
  onShare?: () => void;
};

export function MapDetailBottomSheet({ sheet, onClose, onLike, liked, onShare }: Props) {
  if (!sheet) return null;
  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.card}>
        <View style={styles.handle} />
        <Pressable style={styles.close} onPress={onClose} accessibilityLabel="Close details">
          <X size={18} color="#E2E8F0" />
        </Pressable>
        <View style={styles.header}>
          {sheet.avatar ? <Image source={{ uri: sheet.avatar }} style={styles.avatar} /> : null}
          <View style={styles.headerText}>
            <View style={styles.titleRow}>
              <Text style={styles.title} numberOfLines={2}>{sheet.title}</Text>
              {sheet.verified ? <BadgeCheck size={16} color="#38BDF8" /> : null}
            </View>
            <Text style={styles.subtitle}>{sheet.subtitle}</Text>
          </View>
        </View>
        {sheet.image ? <Image source={{ uri: sheet.image }} style={styles.preview} /> : null}
        <Text style={styles.body}>{sheet.body}</Text>
        <Text style={styles.meta}>{sheet.meta}</Text>
        <View style={styles.actions}>
          <Pressable style={styles.iconAction} onPress={onLike}>
            <Heart size={18} color={liked ? '#FB7185' : '#E2E8F0'} fill={liked ? '#FB7185' : 'transparent'} />
          </Pressable>
          <View style={styles.iconAction}>
            <MessageCircle size={18} color="#E2E8F0" />
          </View>
          <Pressable style={styles.iconAction} onPress={onShare}>
            <Share2 size={18} color="#E2E8F0" />
          </Pressable>
          <Pressable style={styles.primary} onPress={sheet.onAction}>
            <Text style={styles.primaryText}>{sheet.actionLabel}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  card: {
    marginHorizontal: 12,
    marginBottom: 96,
    padding: 16,
    borderRadius: 22,
    backgroundColor: 'rgba(15, 23, 42, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  handle: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.28)',
    marginBottom: 12,
  },
  close: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 28,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
    backgroundColor: '#1E293B',
  },
  headerText: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { color: '#F8FAFC', fontSize: 17, fontWeight: '700', flexShrink: 1 },
  subtitle: { color: '#94A3B8', marginTop: 2, fontSize: 13 },
  preview: {
    width: '100%',
    height: 160,
    borderRadius: 14,
    marginTop: 12,
    backgroundColor: '#1E293B',
  },
  body: { color: '#E2E8F0', marginTop: 12, fontSize: 15, lineHeight: 22 },
  meta: { color: '#94A3B8', marginTop: 8, fontSize: 12 },
  actions: { flexDirection: 'row', alignItems: 'center', marginTop: 14, gap: 8 },
  iconAction: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  primary: {
    marginLeft: 'auto',
    backgroundColor: '#F8FAFC',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  primaryText: { color: '#0F172A', fontWeight: '700', fontSize: 13 },
});

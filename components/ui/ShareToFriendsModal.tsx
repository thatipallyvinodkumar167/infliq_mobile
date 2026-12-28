import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { Check, Search, Send, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { infliqFonts, useTheme } from '../../theme';

export interface ShareTargetItem {
  id: string;
  title: string;
  author: string;
  thumbnail?: ImageSource;
}

const SHARE_FRIENDS = [
  { id: 'f1', name: 'Sofia Lin', city: 'Austin, TX, US', avatar: require('../../assets/figma/home/pulse/avatar-429.png') },
  { id: 'f2', name: 'Ravi Patel', city: 'Seattle, WA, US', avatar: require('../../assets/figma/home/pulse/avatar-428.png') },
  { id: 'f3', name: 'Carlos Mendez', city: 'Orlando, FL, US', avatar: require('../../assets/figma/home/pulse/avatar-431.png') },
  { id: 'f4', name: 'Lila Johnson', city: 'Denver, CO, US', avatar: require('../../assets/figma/home/pulse/avatar-430.png') },
  { id: 'f5', name: 'Emma Wang', city: 'San Diego, CA, US', avatar: require('../../assets/figma/home/pulse/avatar-432.png') },
  { id: 'f6', name: 'Leo Zhang', city: 'Portland, OR, US', avatar: require('../../assets/figma/home/pulse/avatar-434.png') },
  { id: 'f7', name: 'Nina Schmidt', city: 'Chicago, IL, US', avatar: require('../../assets/figma/home/pulse/avatar-435.png') },
  { id: 'f8', name: 'Jamal Ali', city: 'Miami, FL, US', avatar: require('../../assets/figma/home/pulse/avatar-436.png') },
  { id: 'f9', name: 'John Kennedy', city: 'Boston, MA, US', avatar: require('../../assets/figma/home/pulse/avatar-437.png') },
];

const USER_AVATAR = require('../../assets/figma/nav/avatar.png');

interface Props {
  visible: boolean;
  item: ShareTargetItem | null;
  onClose: () => void;
}

export function ShareToFriendsModal({ visible, item, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({ f1: true });
  const [query, setQuery] = useState('');
  const [comment, setComment] = useState('');
  const [sentBanner, setSentBanner] = useState<string | null>(null);

  const filteredFriends = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SHARE_FRIENDS;
    return SHARE_FRIENDS.filter((f) => f.name.toLowerCase().includes(q) || f.city.toLowerCase().includes(q));
  }, [query]);

  const toggleFriend = (id: string) => {
    setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSend = () => {
    const count = Object.values(selectedIds).filter(Boolean).length;
    if (count === 0 && !comment.trim()) return;
    setSentBanner(
      count > 0 ? `Shared with ${count} friend${count > 1 ? 's' : ''}!` : 'Sent!',
    );
    setComment('');
    setTimeout(() => {
      setSentBanner(null);
      onClose();
    }, 950);
  };

  const bg = theme.isDark ? theme.colors.surfaceDefault : '#FFFFFF';
  const cardBg = theme.isDark ? theme.colors.surfaceCard : '#FFFFFF';
  const textPrimary = theme.isDark ? theme.colors.textPrimary : '#101828';
  const textSecondary = theme.isDark ? theme.colors.textSecondary : '#667085';
  const borderCol = theme.isDark ? theme.colors.borderDefault : '#EAECF0';
  const inputBg = theme.isDark ? '#161B2E' : '#F2F4F7';

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.root, { backgroundColor: bg }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={[styles.header, { paddingTop: Math.max(insets.top, 14), borderBottomColor: borderCol }]}>
          <Text style={[styles.title, { color: textPrimary }]}>Share to friends</Text>
          <Pressable onPress={onClose} accessibilityLabel="Close" style={[styles.closeBtn, { backgroundColor: inputBg }]}>
            <X size={20} color={textPrimary} />
          </Pressable>
        </View>

        {/* Shared post/short preview */}
        {item && (
          <View style={[styles.previewRow, { borderBottomColor: borderCol }]}>
            {item.thumbnail && <Image source={item.thumbnail} style={styles.previewThumb} contentFit="cover" />}
            <View style={{ flex: 1 }}>
              <Text style={[styles.previewAuthor, { color: textPrimary }]} numberOfLines={1}>
                {item.author}
              </Text>
              <Text style={[styles.previewTitle, { color: textSecondary }]} numberOfLines={1}>
                {item.title}
              </Text>
            </View>
          </View>
        )}

        {/* Search friends */}
        <View style={[styles.searchBox, { backgroundColor: inputBg }]}>
          <Search size={17} color={textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search friends"
            placeholderTextColor={textSecondary}
            style={[styles.searchInput, { color: textPrimary }]}
          />
        </View>

        {sentBanner && (
          <View style={styles.sentBanner}>
            <Text style={styles.sentBannerText}>{sentBanner}</Text>
          </View>
        )}

        {/* Friends list */}
        <ScrollView
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {filteredFriends.map((f) => {
            const selected = !!selectedIds[f.id];
            return (
              <Pressable
                key={f.id}
                onPress={() => toggleFriend(f.id)}
                style={[
                  styles.friendRow,
                  {
                    backgroundColor: cardBg,
                    borderColor: selected ? '#5F03FF' : borderCol,
                  },
                ]}
              >
                <Image source={f.avatar} style={styles.friendAvatar} contentFit="cover" />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.friendName, { color: textPrimary }]}>{f.name}</Text>
                  <Text style={[styles.friendCity, { color: textSecondary }]}>{f.city}</Text>
                </View>
                <View style={[styles.checkCircle, selected ? styles.checkSelected : { borderColor: borderCol }]}>
                  {selected && <Check size={14} color="#FFFFFF" strokeWidth={3} />}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Bottom Comment + Send bar */}
        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 14), borderTopColor: borderCol, backgroundColor: bg }]}>
          <Image source={USER_AVATAR} style={styles.userAvatar} contentFit="cover" />
          <TextInput
            value={comment}
            onChangeText={setComment}
            placeholder="Type Comment"
            placeholderTextColor={textSecondary}
            style={[styles.commentInput, { backgroundColor: inputBg, color: textPrimary }]}
          />
          <Pressable onPress={handleSend} style={styles.sendBtn}>
            <Send size={15} color="#FFFFFF" />
            <Text style={styles.sendText}>Send</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontFamily: infliqFonts.bold,
    fontSize: 18,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  previewThumb: {
    width: 44,
    height: 44,
    borderRadius: 10,
  },
  previewAuthor: {
    fontFamily: infliqFonts.semiBold,
    fontSize: 14,
  },
  previewTitle: {
    fontFamily: infliqFonts.regular,
    fontSize: 12.5,
    marginTop: 2,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginTop: 14,
    marginBottom: 8,
    paddingHorizontal: 14,
    height: 42,
    borderRadius: 21,
  },
  searchInput: {
    flex: 1,
    fontFamily: infliqFonts.regular,
    fontSize: 14,
  },
  sentBanner: {
    marginHorizontal: 20,
    marginBottom: 8,
    backgroundColor: '#ECFDF3',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  sentBannerText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: 13,
    color: '#027A48',
    textAlign: 'center',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    gap: 10,
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  friendAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  friendName: {
    fontFamily: infliqFonts.semiBold,
    fontSize: 14.5,
  },
  friendCity: {
    fontFamily: infliqFonts.regular,
    fontSize: 12,
    marginTop: 2,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSelected: {
    backgroundColor: '#5F03FF',
    borderColor: '#5F03FF',
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  userAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  commentInput: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    paddingHorizontal: 14,
    fontFamily: infliqFonts.regular,
    fontSize: 13.5,
  },
  sendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#5F03FF',
    paddingHorizontal: 16,
    height: 40,
    borderRadius: 20,
  },
  sendText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
});

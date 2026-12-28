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
import { useRouter } from 'expo-router';
import { BadgeCheck, Check, Search, Send, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { infliqFonts, useTheme } from '../../theme';

export interface VerifiedPinData {
  id: string;
  image: ImageSource;
  author: string;
  caption: string;
  hashtags: string[];
}

const FRIENDS = [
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

const AUTHOR_AVATAR = require('../../assets/figma/profile/avatar.png');
const USER_AVATAR = require('../../assets/figma/nav/avatar.png');

interface Props {
  visible: boolean;
  pin: VerifiedPinData | null;
  onClose: () => void;
}

export function VerifiedPostModal({ visible, pin, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { theme } = useTheme();

  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({ f1: true });
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [comment, setComment] = useState('');
  const [sentBanner, setSentBanner] = useState<string | null>(null);

  const filteredFriends = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return FRIENDS;
    return FRIENDS.filter((f) => f.name.toLowerCase().includes(q) || f.city.toLowerCase().includes(q));
  }, [query]);

  const toggleFriend = (id: string) => {
    setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSend = () => {
    const count = Object.values(selectedIds).filter(Boolean).length;
    if (count === 0 && !comment.trim()) return;
    setSentBanner(
      count > 0
        ? `Shared with ${count} friend${count > 1 ? 's' : ''}!`
        : 'Comment sent!',
    );
    setComment('');
    setTimeout(() => {
      setSentBanner(null);
      onClose();
    }, 1100);
  };

  if (!pin) return null;

  const bg = theme.isDark ? theme.colors.surfaceDefault : '#FFFFFF';
  const cardBg = theme.isDark ? theme.colors.surfaceCard : '#FFFFFF';
  const textPrimary = theme.isDark ? theme.colors.textPrimary : '#101828';
  const textSecondary = theme.isDark ? theme.colors.textSecondary : '#667085';
  const borderCol = theme.isDark ? theme.colors.borderDefault : '#EAECF0';

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.root, { backgroundColor: bg }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Media Card */}
          <View style={styles.mediaWrap}>
            <View style={[styles.mediaCard, { borderColor: borderCol }]}>
              <Image source={pin.image} style={StyleSheet.absoluteFill} contentFit="cover" />
              <Pressable
                onPress={onClose}
                accessibilityLabel="Close"
                style={({ pressed }) => [
                  styles.closeBtn,
                  { opacity: pressed ? 0.75 : 1 },
                ]}
              >
                <X size={20} color="#101828" />
              </Pressable>
            </View>
          </View>

          {/* Post Author + Caption */}
          <View style={styles.postSection}>
            <View style={styles.authorRow}>
              <Image source={AUTHOR_AVATAR} style={styles.authorAvatar} contentFit="cover" />
              <Text style={[styles.authorName, { color: textPrimary }]}>{pin.author}</Text>
              <BadgeCheck size={18} color="#5F03FF" />
            </View>

            <Text style={[styles.caption, { color: textPrimary }]}>{pin.caption}</Text>

            <View style={styles.tagsRow}>
              {pin.hashtags.map((tag) => (
                <Pressable
                  key={tag}
                  onPress={() => {
                    onClose();
                    router.push(`/hashtag/${tag.replace('#', '')}` as never);
                  }}
                >
                  <Text style={styles.tagText}>{tag}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Share to friends */}
          <View style={styles.friendsSection}>
            <View style={styles.friendsHeader}>
              <Text style={[styles.friendsTitle, { color: textPrimary }]}>Share to friends</Text>
              <Pressable
                onPress={() => setSearchOpen((v) => !v)}
                accessibilityLabel="Search friends"
                style={[styles.searchBtn, { borderColor: borderCol, backgroundColor: cardBg }]}
              >
                <Search size={17} color={textPrimary} />
              </Pressable>
            </View>

            {searchOpen && (
              <View style={[styles.searchInputWrap, { borderColor: borderCol, backgroundColor: cardBg }]}>
                <Search size={15} color={textSecondary} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search friends..."
                  placeholderTextColor={textSecondary}
                  style={[styles.searchInput, { color: textPrimary }]}
                />
              </View>
            )}

            <View style={styles.friendsList}>
              {filteredFriends.map((f) => {
                const selected = !!selectedIds[f.id];
                return (
                  <Pressable
                    key={f.id}
                    onPress={() => toggleFriend(f.id)}
                    style={({ pressed }) => [
                      styles.friendRow,
                      {
                        backgroundColor: cardBg,
                        borderColor: selected ? '#5F03FF' : borderCol,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    <Image source={f.avatar} style={styles.friendAvatar} contentFit="cover" />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.friendName, { color: textPrimary }]}>{f.name}</Text>
                      <Text style={[styles.friendCity, { color: textSecondary }]}>{f.city}</Text>
                    </View>
                    {selected && (
                      <View style={styles.checkCircle}>
                        <Check size={14} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </View>
        </ScrollView>

        {sentBanner && (
          <View style={[styles.sentBanner, { bottom: insets.bottom + 78 }]}>
            <Check size={16} color="#FFFFFF" strokeWidth={3} />
            <Text style={styles.sentBannerText}>{sentBanner}</Text>
          </View>
        )}

        {/* Bottom Comment + Send Bar */}
        <View
          style={[
            styles.bottomBar,
            {
              backgroundColor: bg,
              borderTopColor: borderCol,
              paddingBottom: Math.max(12, insets.bottom + 8),
            },
          ]}
        >
          <Image source={USER_AVATAR} style={styles.meAvatar} contentFit="cover" />
          <TextInput
            value={comment}
            onChangeText={setComment}
            placeholder="Type Comment"
            placeholderTextColor={textSecondary}
            style={[styles.commentInput, { color: textPrimary }]}
            onSubmitEditing={handleSend}
          />
          <Pressable
            onPress={handleSend}
            style={({ pressed }) => [styles.sendBtn, pressed && { opacity: 0.88 }]}
          >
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
  mediaWrap: {
    paddingHorizontal: 18,
  },
  mediaCard: {
    height: 260,
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1,
    backgroundColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 6,
  },
  closeBtn: {
    position: 'absolute',
    top: 12,
    left: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  postSection: {
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 12,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  authorAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  authorName: {
    fontFamily: infliqFonts.bold,
    fontSize: 16,
  },
  caption: {
    fontFamily: infliqFonts.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  tagText: {
    fontFamily: infliqFonts.medium,
    fontSize: 13.5,
    color: '#5F03FF',
  },
  friendsSection: {
    paddingHorizontal: 20,
    paddingTop: 22,
    gap: 12,
  },
  friendsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  friendsTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: 15.5,
  },
  searchBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 42,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontFamily: infliqFonts.regular,
    fontSize: 14,
    paddingVertical: 0,
  },
  friendsList: {
    gap: 10,
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  friendAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  friendName: {
    fontFamily: infliqFonts.bold,
    fontSize: 14,
  },
  friendCity: {
    fontFamily: infliqFonts.regular,
    fontSize: 12,
    marginTop: 1,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#5F03FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sentBanner: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#12B76A',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  sentBannerText: {
    fontFamily: infliqFonts.bold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  meAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  commentInput: {
    flex: 1,
    height: 40,
    fontFamily: infliqFonts.regular,
    fontSize: 14,
  },
  sendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#5F03FF',
    paddingHorizontal: 16,
    height: 40,
    borderRadius: 10,
  },
  sendText: {
    fontFamily: infliqFonts.bold,
    fontSize: 14,
    color: '#FFFFFF',
  },
});

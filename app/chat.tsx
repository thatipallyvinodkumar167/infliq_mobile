import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '../theme';
import { authApi, socialApi, type UserSummary } from '../services/api';

type ChatFilter = 'all' | 'unread' | 'requests';

interface ConversationItem {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  isVerified: boolean;
  online: boolean;
  lastMessage: string;
  time: string;
  unreadCount: number;
  isRequest?: boolean;
}

const STARTER_CONVERSATIONS: ConversationItem[] = [
  {
    id: 'conv-infliq-team',
    name: 'INFLIQ Creators',
    username: 'infliq_official',
    avatar: null,
    isVerified: true,
    online: true,
    lastMessage: 'Welcome to INFLIQ Messages! Start a chat or call anytime.',
    time: 'Just now',
    unreadCount: 1,
  },
  {
    id: 'conv-aarav',
    name: 'Aarav Sharma',
    username: 'aarav_creates',
    avatar: null,
    isVerified: true,
    online: true,
    lastMessage: 'Loved your new Vision upload — collab this week?',
    time: '12m',
    unreadCount: 2,
  },
  {
    id: 'conv-maya',
    name: 'Maya Lin',
    username: 'mayalin.studio',
    avatar: null,
    isVerified: false,
    online: false,
    lastMessage: 'Sent you the raw reel clips on cloud.',
    time: '2h',
    unreadCount: 0,
  },
  {
    id: 'conv-req-1',
    name: 'Rohan Verma',
    username: 'rohan_beats',
    avatar: null,
    isVerified: false,
    online: false,
    lastMessage: 'Hey! Would love to share an audio track for your next Short.',
    time: '1d',
    unreadCount: 1,
    isRequest: true,
  },
];

export default function ChatInboxScreen() {
  const { theme } = useTheme();
  const router = useRouter();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ChatFilter>('all');
  const [conversations, setConversations] = useState<ConversationItem[]>(STARTER_CONVERSATIONS);
  const [following, setFollowing] = useState<UserSummary[]>([]);
  const [composeVisible, setComposeVisible] = useState(false);

  const loadFollowing = useCallback(async () => {
    try {
      const me = await authApi.getMe();
      const res = await socialApi.getFollowing(me.user.id, 30, 0);
      setFollowing(res.following || []);
    } catch {
      setFollowing([]);
    }
  }, []);

  useEffect(() => {
    loadFollowing();
  }, [loadFollowing]);

  const filtered = useMemo(() => {
    return conversations.filter((c) => {
      if (filter === 'unread' && c.unreadCount === 0) return false;
      if (filter === 'requests' && !c.isRequest) return false;
      if (filter === 'all' && c.isRequest) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          c.username.toLowerCase().includes(q) ||
          c.lastMessage.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [conversations, filter, query]);

  const openChat = (item: { id: string; name: string; username: string; online?: boolean }) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === item.id ? { ...c, unreadCount: 0, isRequest: false } : c))
    );
    router.push(
      `/chat/${encodeURIComponent(item.id)}?name=${encodeURIComponent(item.name)}&username=${encodeURIComponent(item.username)}&online=${item.online ? '1' : '0'}` as never
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.surfaceDefault }]}>
      {/* Top Bar */}
      <View style={[styles.header, { borderBottomColor: theme.colors.borderSubtle }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.colors.textPrimary }]}>Messages</Text>
        <View style={styles.headerRight}>
          <TouchableOpacity onPress={() => router.push('/calls' as never)} style={styles.iconBtn}>
            <Ionicons name="videocam-outline" size={22} color={theme.colors.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setComposeVisible(true)} style={styles.iconBtn}>
            <Ionicons name="create-outline" size={22} color={theme.colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <View
          style={[
            styles.searchBar,
            { backgroundColor: theme.colors.surfaceSubtle, borderColor: theme.colors.borderDefault },
          ]}
        >
          <Ionicons name="search-outline" size={18} color={theme.colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search messages or people..."
            placeholderTextColor={theme.colors.textMuted}
            style={[styles.searchInput, { color: theme.colors.textPrimary }]}
          />
          {query.length > 0 ? (
            <TouchableOpacity onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Active Now Strip */}
      <View style={styles.activeStrip}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.activeRow}>
          {(following.length > 0
            ? following.map((u) => ({
                id: u.id,
                name: u.name || u.username,
                username: u.username,
                avatar: u.avatar,
                online: true,
              }))
            : STARTER_CONVERSATIONS.slice(0, 3)
          ).map((person) => (
            <TouchableOpacity
              key={person.id}
              style={styles.activeItem}
              onPress={() => openChat(person)}
            >
              <View style={styles.activeAvatarWrap}>
                {person.avatar ? (
                  <Image source={{ uri: person.avatar }} style={styles.activeAvatar} />
                ) : (
                  <View style={[styles.activeAvatar, { backgroundColor: theme.colors.primary }]}>
                    <Text style={styles.initial}>{person.name.charAt(0).toUpperCase()}</Text>
                  </View>
                )}
                <View style={[styles.onlineDot, { borderColor: theme.colors.surfaceDefault }]} />
              </View>
              <Text style={[styles.activeName, { color: theme.colors.textSecondary }]} numberOfLines={1}>
                {person.name.split(' ')[0]}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Filter Pills */}
      <View style={styles.filterRow}>
        {(
          [
            { key: 'all', label: 'Primary' },
            { key: 'unread', label: 'Unread' },
            { key: 'requests', label: 'Requests' },
          ] as const
        ).map((tab) => {
          const active = filter === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              onPress={() => setFilter(tab.key)}
              style={[
                styles.filterPill,
                {
                  backgroundColor: active ? theme.colors.primary : theme.colors.surfaceSubtle,
                  borderColor: active ? theme.colors.primary : theme.colors.borderDefault,
                },
              ]}
            >
              <Text
                style={{
                  color: active ? '#FFFFFF' : theme.colors.textSecondary,
                  fontSize: 13,
                  fontWeight: '600',
                }}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Conversation List */}
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 28, gap: 8 }}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => openChat(item)}
            style={[
              styles.convCard,
              { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle },
            ]}
          >
            <View style={styles.activeAvatarWrap}>
              {item.avatar ? (
                <Image source={{ uri: item.avatar }} style={styles.convAvatar} />
              ) : (
                <View style={[styles.convAvatar, { backgroundColor: theme.colors.primary }]}>
                  <Text style={styles.initial}>{item.name.charAt(0).toUpperCase()}</Text>
                </View>
              )}
              {item.online ? (
                <View style={[styles.onlineDot, { borderColor: theme.colors.surfaceCard }]} />
              ) : null}
            </View>

            <View style={{ flex: 1 }}>
              <View style={styles.convTopRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1 }}>
                  <Text style={[styles.convName, { color: theme.colors.textPrimary }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  {item.isVerified ? (
                    <Ionicons name="checkmark-circle" size={14} color={theme.colors.accentCyan} />
                  ) : null}
                </View>
                <Text style={[styles.convTime, { color: theme.colors.textMuted }]}>{item.time}</Text>
              </View>
              <View style={styles.convBottomRow}>
                <Text
                  style={[
                    styles.convPreview,
                    {
                      color: item.unreadCount > 0 ? theme.colors.textPrimary : theme.colors.textSecondary,
                      fontWeight: item.unreadCount > 0 ? '600' : '400',
                    },
                  ]}
                  numberOfLines={1}
                >
                  {item.lastMessage}
                </Text>
                {item.unreadCount > 0 ? (
                  <View style={[styles.unreadBadge, { backgroundColor: theme.colors.primary }]}>
                    <Text style={styles.unreadText}>{item.unreadCount}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="chatbubble-ellipses-outline" size={38} color={theme.colors.textMuted} />
            <Text style={[styles.convName, { color: theme.colors.textPrimary }]}>No messages here</Text>
            <Text style={{ color: theme.colors.textSecondary, fontSize: 13, textAlign: 'center' }}>
              Tap the compose icon in the top-right to start a new conversation.
            </Text>
          </View>
        }
      />

      {/* New Message Modal */}
      <Modal visible={composeVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.colors.surfaceCard }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.title, { color: theme.colors.textPrimary }]}>New Message</Text>
              <TouchableOpacity onPress={() => setComposeVisible(false)}>
                <Ionicons name="close" size={24} color={theme.colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 320 }}>
              {(following.length > 0
                ? following.map((u) => ({ id: u.id, name: u.name || u.username, username: u.username }))
                : STARTER_CONVERSATIONS.map((c) => ({ id: c.id, name: c.name, username: c.username }))
              ).map((u) => (
                <TouchableOpacity
                  key={u.id}
                  style={[styles.composeRow, { borderBottomColor: theme.colors.borderSubtle }]}
                  onPress={() => {
                    setComposeVisible(false);
                    openChat({ ...u, online: true });
                  }}
                >
                  <View style={[styles.convAvatar, { width: 40, height: 40, borderRadius: 20, backgroundColor: theme.colors.primary }]}>
                    <Text style={styles.initial}>{u.name.charAt(0).toUpperCase()}</Text>
                  </View>
                  <View>
                    <Text style={[styles.convName, { color: theme.colors.textPrimary }]}>{u.name}</Text>
                    <Text style={{ color: theme.colors.textSecondary, fontSize: 12 }}>@{u.username}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  iconBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '700' },
  searchWrap: { paddingHorizontal: 14, paddingTop: 12 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, fontSize: 14 },
  activeStrip: { paddingTop: 12 },
  activeRow: { paddingHorizontal: 14, gap: 14 },
  activeItem: { alignItems: 'center', width: 60 },
  activeAvatarWrap: { position: 'relative' },
  activeAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  onlineDot: {
    position: 'absolute',
    right: 1,
    bottom: 1,
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: '#12B76A',
    borderWidth: 2,
  },
  activeName: { fontSize: 11, marginTop: 4 },
  filterRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingVertical: 12 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  convCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  convAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  convTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  convName: { fontSize: 15, fontWeight: '700' },
  convTime: { fontSize: 11 },
  convBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 3,
  },
  convPreview: { flex: 1, fontSize: 13 },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  unreadText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  empty: { alignItems: 'center', paddingVertical: 60, gap: 8, paddingHorizontal: 28 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    paddingBottom: 32,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  composeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
});

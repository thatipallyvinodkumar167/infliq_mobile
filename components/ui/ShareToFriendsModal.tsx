import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { Check, Copy, ExternalLink, RefreshCw, Search, Send, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../hooks/useAuth';
import { socialApi } from '../../services/api/socialApi';
import { apiRequest } from '../../services/api/client';
import { engagementV2Api, searchV2Api, socialV2Api } from '../../services/infliqApi';
import { messagingAPI, newClientMessageId, realtime } from '../../services/realtimeClient';
import { UserAvatar } from './UserAvatar';
import { showInfliqToast } from './InfliqToast';
import { infliqFonts, useTheme } from '../../theme';

export type ShareContentType = 'post' | 'reel' | 'story' | 'short' | 'vision' | 'profile';

export interface ShareTargetItem {
  id: string;
  title: string;
  author: string;
  thumbnail?: ImageSource;
  contentType?: ShareContentType;
  shareUrl?: string;
}

interface ShareRecipient {
  id: string;
  username: string;
  name: string;
  avatar: string | null;
  relation?: 'Mutual' | 'Following' | 'Follower' | 'Recent' | 'User';
}

interface Props {
  visible: boolean;
  item: ShareTargetItem | null;
  onClose: () => void;
}

const PAGE_SIZE = 50;

function normalizeUser(raw: any, relation: ShareRecipient['relation'] = 'User'): ShareRecipient | null {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id ?? raw.userId ?? raw.user_id ?? '');
  if (!id) return null;
  const username = String(raw.username ?? raw.handle ?? '').replace(/^@/, '');
  const name = String(raw.name ?? raw.fullName ?? raw.full_name ?? username ?? 'INFLIQ User');
  const avatar = raw.avatar ?? raw.avatarUrl ?? raw.avatar_url ?? null;
  return {
    id,
    username: username || name.toLowerCase().replace(/\s+/g, ''),
    name,
    avatar: avatar ? String(avatar) : null,
    relation,
  };
}

function buildShareLink(item: ShareTargetItem | null): string {
  if (!item) return 'https://infliq.in';
  if (item.shareUrl) return item.shareUrl;
  const id = encodeURIComponent(item.id);
  switch (item.contentType) {
    case 'vision':
      return `https://infliq.in/vision/${id}`;
    case 'short':
    case 'reel':
      return `https://infliq.in/shorts/${id}`;
    case 'story':
      return `https://infliq.in/story/${id}`;
    case 'profile':
      return `https://infliq.in/user/${id}`;
    default:
      return `https://infliq.in/post/${id}`;
  }
}

export function ShareToFriendsModal({ visible, item, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { user: currentUser } = useAuth();
  const myId = currentUser?.id ? String(currentUser.id) : '';

  const [selectedMap, setSelectedMap] = useState<Record<string, ShareRecipient>>({});
  const [query, setQuery] = useState('');
  const [comment, setComment] = useState('');

  // Network lists
  const [connections, setConnections] = useState<ShareRecipient[]>([]);
  const [blockedIds, setBlockedIds] = useState<Record<string, boolean>>({});
  const [loadingList, setLoadingList] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);
  const [listError, setListError] = useState<string | null>(null);

  // Search state
  const [searchResults, setSearchResults] = useState<ShareRecipient[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Send state
  const [sending, setSending] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const sendingRef = useRef(false);

  const shareUrl = useMemo(() => buildShareLink(item), [item]);
  const selectedList = useMemo(() => Object.values(selectedMap), [selectedMap]);

  const loadConnections = useCallback(
    async (nextOffset = 0, append = false) => {
      if (!myId) return;
      if (append) setLoadingMore(true);
      else {
        setLoadingList(true);
        setListError(null);
      }
      try {
        const [followersRes, followingRes, blockedRes, convsRes] = await Promise.all([
          socialApi.getFollowers(myId, PAGE_SIZE, nextOffset).catch(() => null),
          socialApi.getFollowing(myId, PAGE_SIZE, nextOffset).catch(() => null),
          nextOffset === 0 ? socialV2Api.getBlocked().catch(() => null) : Promise.resolve(null),
          nextOffset === 0 ? messagingAPI.conversations().catch(() => null) : Promise.resolve(null),
        ]);

        let currentBlocked = blockedIds;
        if (nextOffset === 0 && blockedRes) {
          const bArr = (blockedRes as any)?.users ?? (blockedRes as any)?.blocked ?? (Array.isArray(blockedRes) ? blockedRes : []);
          const nextBlocked: Record<string, boolean> = {};
          if (Array.isArray(bArr)) {
            for (const u of bArr) {
              const uid = String(u?.id ?? u?.userId ?? u?.blockedUserId ?? '');
              if (uid) nextBlocked[uid] = true;
            }
          }
          currentBlocked = nextBlocked;
          setBlockedIds(nextBlocked);
        }

        const rawFollowers: any[] = Array.isArray((followersRes as any)?.followers)
          ? (followersRes as any).followers
          : Array.isArray((followersRes as any)?.data)
            ? (followersRes as any).data
            : [];
        const rawFollowing: any[] = Array.isArray((followingRes as any)?.following)
          ? (followingRes as any).following
          : Array.isArray((followingRes as any)?.data)
            ? (followingRes as any).data
            : [];

        const followerIdSet = new Set(rawFollowers.map((u) => String(u?.id ?? u?.userId ?? '')).filter(Boolean));
        const followingIdSet = new Set(rawFollowing.map((u) => String(u?.id ?? u?.userId ?? '')).filter(Boolean));

        const merged = new Map<string, ShareRecipient>();
        if (append) {
          for (const existing of connections) {
            merged.set(existing.id, existing);
          }
        }

        // Surface recent conversation peers first on initial load
        if (nextOffset === 0 && convsRes && Array.isArray((convsRes as any)?.items)) {
          for (const conv of (convsRes as any).items) {
            const peer = normalizeUser(conv?.peer, 'Recent');
            if (peer && peer.id !== myId && !currentBlocked[peer.id] && !merged.has(peer.id)) {
              merged.set(peer.id, peer);
            }
          }
        }

        for (const raw of rawFollowing) {
          const u = normalizeUser(raw, followerIdSet.has(String(raw?.id ?? raw?.userId ?? '')) ? 'Mutual' : 'Following');
          if (!u || u.id === myId || currentBlocked[u.id]) continue;
          const prev = merged.get(u.id);
          merged.set(u.id, prev?.relation === 'Recent' ? { ...u, relation: 'Mutual' } : u);
        }

        for (const raw of rawFollowers) {
          const u = normalizeUser(raw, followingIdSet.has(String(raw?.id ?? raw?.userId ?? '')) ? 'Mutual' : 'Follower');
          if (!u || u.id === myId || currentBlocked[u.id]) continue;
          if (!merged.has(u.id)) merged.set(u.id, u);
        }

        setConnections(Array.from(merged.values()));
        setOffset(nextOffset + PAGE_SIZE);
        setHasMore(rawFollowers.length >= PAGE_SIZE || rawFollowing.length >= PAGE_SIZE);
      } catch (e: any) {
        setListError(e?.message || 'Unable to load followers and following.');
      } finally {
        setLoadingList(false);
        setLoadingMore(false);
      }
    },
    [myId, blockedIds, connections],
  );

  // Reset transient state & fetch fresh relationships when sheet opens
  useEffect(() => {
    if (!visible) return;
    setSelectedMap({});
    setQuery('');
    setComment('');
    setSearchResults([]);
    setSearchError(null);
    setSendFeedback(null);
    setOffset(0);
    setHasMore(true);
    loadConnections(0, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, myId]);

  const runSearch = useCallback(
    async (text: string) => {
      const q = text.trim();
      if (!q) {
        setSearchResults([]);
        setSearchError(null);
        setSearching(false);
        return;
      }
      setSearching(true);
      setSearchError(null);
      try {
        const [usersRes, globalRes]: [any, any] = await Promise.all([
          apiRequest<any>(`/users/search?q=${encodeURIComponent(q)}`).catch(() => null),
          searchV2Api.global(q, 'users').catch(() => null),
        ]);
        if (!usersRes && !globalRes) {
          throw new Error('Search request failed.');
        }
        const listA: any[] = Array.isArray(usersRes?.users)
          ? usersRes.users
          : Array.isArray(usersRes?.data)
            ? usersRes.data
            : Array.isArray(usersRes)
              ? usersRes
              : [];
        const listB: any[] = Array.isArray(globalRes?.users)
          ? globalRes.users
          : Array.isArray(globalRes?.results?.users)
            ? globalRes.results.users
            : [];

        const dedup = new Map<string, ShareRecipient>();
        for (const raw of [...listA, ...listB]) {
          const u = normalizeUser(raw, 'User');
          if (!u || u.id === myId || blockedIds[u.id]) continue;
          const existing = connections.find((c) => c.id === u.id);
          dedup.set(u.id, existing ? { ...u, relation: existing.relation } : u);
        }

        // Also include matching local connections if backend returned partial results
        const lower = q.toLowerCase();
        for (const c of connections) {
          if (!dedup.has(c.id) && (c.username.toLowerCase().includes(lower) || c.name.toLowerCase().includes(lower))) {
            dedup.set(c.id, c);
          }
        }
        setSearchResults(Array.from(dedup.values()));
      } catch (e: any) {
        setSearchError(e?.message || 'Unable to search users. Please try again.');
      } finally {
        setSearching(false);
      }
    },
    [myId, blockedIds, connections],
  );

  // Debounced search
  useEffect(() => {
    if (!visible) return;
    const q = query.trim();
    if (!q) {
      setSearchResults([]);
      setSearchError(null);
      setSearching(false);
      return;
    }
    const timer = setTimeout(() => {
      runSearch(q);
    }, 300);
    return () => clearTimeout(timer);
  }, [query, visible, runSearch]);

  const toggleRecipient = useCallback((user: ShareRecipient) => {
    setSelectedMap((prev) => {
      if (prev[user.id]) {
        const next = { ...prev };
        delete next[user.id];
        return next;
      }
      return { ...prev, [user.id]: user };
    });
  }, []);

  const handleSend = async () => {
    if (sendingRef.current || !item || selectedList.length === 0) return;
    sendingRef.current = true;
    setSending(true);
    setSendFeedback(null);

    const typeLabel = item.contentType ? item.contentType.toUpperCase() : 'POST';
    const messageBody = [
      `Shared ${typeLabel} by ${item.author}${item.title ? `: "${item.title}"` : ''}`,
      shareUrl,
      comment.trim() ? comment.trim() : null,
    ]
      .filter(Boolean)
      .join('\n');

    // Record share metric on backend when sharing a post/reel/short/vision
    if (item.id && item.contentType !== 'story' && item.contentType !== 'profile') {
      engagementV2Api.sharePost(item.id, 'in_app').catch(() => {});
    }

    let delivered = 0;
    const failedNames: string[] = [];
    for (const recipient of selectedList) {
      try {
        const conv = await messagingAPI.open(recipient.id);
        await realtime.send({
          clientMessageId: newClientMessageId(),
          conversationId: conv.id,
          kind: 'text',
          body: messageBody,
        });
        delivered += 1;
      } catch {
        failedNames.push(recipient.name);
      }
    }

    sendingRef.current = false;
    setSending(false);

    if (delivered === selectedList.length) {
      setSendFeedback({
        kind: 'success',
        text: `Sent to ${delivered} ${delivered === 1 ? 'person' : 'people'}!`,
      });
      showInfliqToast({
        title: 'Shared',
        message: `Sent to ${delivered} ${delivered === 1 ? 'recipient' : 'recipients'}.`,
        kind: 'info',
      });
      setTimeout(() => {
        setSendFeedback(null);
        onClose();
      }, 800);
    } else if (delivered > 0) {
      setSendFeedback({
        kind: 'error',
        text: `Sent to ${delivered}, but failed for ${failedNames.join(', ')}.`,
      });
    } else {
      setSendFeedback({
        kind: 'error',
        text: 'Direct message delivery is unavailable right now. Use Copy Link or Share Externally below.',
      });
    }
  };

  const handleCopyLink = async () => {
    if (item?.id && item.contentType !== 'story' && item.contentType !== 'profile') {
      engagementV2Api.sharePost(item.id, 'copy_link').catch(() => {});
    }
    const nav = (globalThis as any)?.navigator;
    if (Platform.OS === 'web' && nav?.clipboard?.writeText) {
      await nav.clipboard.writeText(shareUrl).catch(() => {});
      showInfliqToast({ title: 'Link Copied', message: shareUrl, kind: 'info' });
      return;
    }
    await Share.share({ message: shareUrl }).catch(() => {});
  };

  const handleExternalShare = async () => {
    if (item?.id && item.contentType !== 'story' && item.contentType !== 'profile') {
      engagementV2Api.sharePost(item.id, 'external').catch(() => {});
    }
    const text = item?.title ? `${item.title} — ${shareUrl}` : shareUrl;
    await Share.share({ message: text }).catch(() => {});
  };

  const displayedUsers = query.trim().length > 0 ? searchResults : connections;
  const suggestedUsers = useMemo(() => connections.slice(0, 12), [connections]);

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
          <Text style={[styles.title, { color: textPrimary }]}>Share</Text>
          <Pressable onPress={onClose} accessibilityLabel="Close share sheet" style={[styles.closeBtn, { backgroundColor: inputBg }]}>
            <X size={20} color={textPrimary} />
          </Pressable>
        </View>

        {/* Shared Content Preview */}
        {item && (
          <View style={[styles.previewRow, { borderBottomColor: borderCol }]}>
            {item.thumbnail ? <Image source={item.thumbnail} style={styles.previewThumb} contentFit="cover" /> : null}
            <View style={{ flex: 1 }}>
              <Text style={[styles.previewAuthor, { color: textPrimary }]} numberOfLines={1}>
                {item.author}
                {item.contentType ? ` · ${item.contentType.toUpperCase()}` : ''}
              </Text>
              <Text style={[styles.previewTitle, { color: textSecondary }]} numberOfLines={1}>
                {item.title || shareUrl}
              </Text>
            </View>
          </View>
        )}

        {/* Search Input */}
        <View style={[styles.searchBox, { backgroundColor: inputBg }]}>
          <Search size={17} color={textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search followers, following, or users"
            placeholderTextColor={textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            style={[styles.searchInput, { color: textPrimary }]}
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel="Clear search">
              <X size={16} color={textSecondary} />
            </Pressable>
          ) : null}
        </View>

        {/* Horizontal Suggested Users (when not searching) */}
        {!query.trim() && suggestedUsers.length > 0 ? (
          <View style={{ paddingVertical: 8 }}>
            <FlatList
              horizontal
              data={suggestedUsers}
              keyExtractor={(u) => `sug-${u.id}`}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 20, gap: 14 }}
              renderItem={({ item: u }) => {
                const isSelected = !!selectedMap[u.id];
                return (
                  <Pressable onPress={() => toggleRecipient(u)} style={styles.suggestedItem}>
                    <View style={[styles.suggestedAvatarWrap, isSelected && styles.suggestedAvatarSelected]}>
                      <UserAvatar uri={u.avatar} size={50} />
                      {isSelected ? (
                        <View style={styles.suggestedBadge}>
                          <Check size={11} color="#FFFFFF" strokeWidth={3} />
                        </View>
                      ) : null}
                    </View>
                    <Text style={[styles.suggestedName, { color: textPrimary }]} numberOfLines={1}>
                      {u.name}
                    </Text>
                  </Pressable>
                );
              }}
            />
          </View>
        ) : null}

        {sendFeedback ? (
          <View style={[styles.feedbackBanner, sendFeedback.kind === 'error' ? styles.errorBanner : styles.sentBanner]}>
            <Text style={sendFeedback.kind === 'error' ? styles.errorBannerText : styles.sentBannerText}>
              {sendFeedback.text}
            </Text>
          </View>
        ) : null}

        {/* Virtualized Followers / Following / Search Results List */}
        {(loadingList && !query.trim()) || (searching && query.trim().length > 0) ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="small" color="#5F03FF" />
            <Text style={[styles.stateText, { color: textSecondary }]}>
              {query.trim() ? 'Searching users...' : 'Loading followers & following...'}
            </Text>
          </View>
        ) : (query.trim() ? searchError : listError) ? (
          <View style={styles.centerState}>
            <Text style={[styles.stateText, { color: '#B42318', textAlign: 'center' }]}>
              {query.trim() ? searchError : listError}
            </Text>
            <Pressable
              onPress={() => (query.trim() ? runSearch(query) : loadConnections(0, false))}
              style={styles.retryBtn}
            >
              <RefreshCw size={14} color="#FFFFFF" />
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={displayedUsers}
            keyExtractor={(u) => u.id}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            onEndReached={() => {
              if (!query.trim() && hasMore && !loadingMore && !loadingList) {
                loadConnections(offset, true);
              }
            }}
            onEndReachedThreshold={0.4}
            ListEmptyComponent={
              <View style={styles.centerState}>
                <Text style={[styles.stateText, { color: textSecondary }]}>
                  {query.trim() ? 'No users found' : 'No followers or following yet'}
                </Text>
              </View>
            }
            ListFooterComponent={
              loadingMore ? (
                <View style={{ paddingVertical: 12, alignItems: 'center' }}>
                  <ActivityIndicator size="small" color="#5F03FF" />
                </View>
              ) : undefined
            }
            renderItem={({ item: u }) => {
              const selected = !!selectedMap[u.id];
              return (
                <Pressable
                  onPress={() => toggleRecipient(u)}
                  style={[
                    styles.friendRow,
                    {
                      backgroundColor: cardBg,
                      borderColor: selected ? '#5F03FF' : borderCol,
                    },
                  ]}
                >
                  <UserAvatar uri={u.avatar} size={44} />
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={[styles.friendName, { color: textPrimary }]} numberOfLines={1}>
                        {u.name}
                      </Text>
                      {u.relation && u.relation !== 'User' ? (
                        <View style={[styles.relationPill, { backgroundColor: inputBg }]}>
                          <Text style={[styles.relationText, { color: textSecondary }]}>{u.relation}</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={[styles.friendHandle, { color: textSecondary }]} numberOfLines={1}>
                      @{u.username}
                    </Text>
                  </View>
                  <View style={[styles.checkCircle, selected ? styles.checkSelected : { borderColor: borderCol }]}>
                    {selected && <Check size={14} color="#FFFFFF" strokeWidth={3} />}
                  </View>
                </Pressable>
              );
            }}
          />
        )}

        {/* Bottom Bar: External Share / Copy Link + Message + Send */}
        <View style={[styles.bottomWrap, { paddingBottom: Math.max(insets.bottom, 14), borderTopColor: borderCol, backgroundColor: bg }]}>
          <View style={styles.quickActionsRow}>
            <Pressable onPress={handleCopyLink} style={[styles.quickActionBtn, { backgroundColor: inputBg }]}>
              <Copy size={15} color={textPrimary} />
              <Text style={[styles.quickActionText, { color: textPrimary }]}>Copy link</Text>
            </Pressable>
            <Pressable onPress={handleExternalShare} style={[styles.quickActionBtn, { backgroundColor: inputBg }]}>
              <ExternalLink size={15} color={textPrimary} />
              <Text style={[styles.quickActionText, { color: textPrimary }]}>Share via...</Text>
            </Pressable>
          </View>

          {selectedList.length > 0 ? (
            <View style={styles.bottomBar}>
              <TextInput
                value={comment}
                onChangeText={setComment}
                placeholder="Write a message..."
                placeholderTextColor={textSecondary}
                style={[styles.commentInput, { backgroundColor: inputBg, color: textPrimary }]}
              />
              <Pressable
                onPress={handleSend}
                disabled={sending}
                style={[styles.sendBtn, sending && { opacity: 0.65 }]}
              >
                {sending ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Send size={15} color="#FFFFFF" />
                    <Text style={styles.sendText}>Send ({selectedList.length})</Text>
                  </>
                )}
              </Pressable>
            </View>
          ) : null}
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
  title: { fontFamily: infliqFonts.bold, fontSize: 18 },
  closeBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  previewThumb: { width: 44, height: 44, borderRadius: 10 },
  previewAuthor: { fontFamily: infliqFonts.semiBold, fontSize: 14 },
  previewTitle: { fontFamily: infliqFonts.regular, fontSize: 12.5, marginTop: 2 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginTop: 12,
    marginBottom: 4,
    paddingHorizontal: 14,
    height: 42,
    borderRadius: 21,
  },
  searchInput: { flex: 1, fontFamily: infliqFonts.regular, fontSize: 14 },
  suggestedItem: { width: 64, alignItems: 'center', gap: 5 },
  suggestedAvatarWrap: { padding: 2, borderRadius: 28, borderWidth: 2, borderColor: 'transparent' },
  suggestedAvatarSelected: { borderColor: '#5F03FF' },
  suggestedBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#5F03FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  suggestedName: { fontFamily: infliqFonts.medium, fontSize: 11.5, textAlign: 'center' },
  feedbackBanner: { marginHorizontal: 20, marginBottom: 8, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12 },
  sentBanner: { backgroundColor: '#ECFDF3' },
  sentBannerText: { fontFamily: infliqFonts.semiBold, fontSize: 13, color: '#027A48', textAlign: 'center' },
  errorBanner: { backgroundColor: '#FEF3F2' },
  errorBannerText: { fontFamily: infliqFonts.semiBold, fontSize: 12.5, color: '#B42318', textAlign: 'center' },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  stateText: { fontFamily: infliqFonts.medium, fontSize: 14 },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#5F03FF',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 18,
  },
  retryText: { fontFamily: infliqFonts.semiBold, fontSize: 13, color: '#FFFFFF' },
  listContent: { paddingHorizontal: 20, paddingVertical: 8, gap: 10 },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  friendName: { fontFamily: infliqFonts.semiBold, fontSize: 14.5, flexShrink: 1 },
  relationPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  relationText: { fontFamily: infliqFonts.medium, fontSize: 10.5 },
  friendHandle: { fontFamily: infliqFonts.regular, fontSize: 12.5, marginTop: 2 },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSelected: { backgroundColor: '#5F03FF', borderColor: '#5F03FF' },
  bottomWrap: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  quickActionsRow: { flexDirection: 'row', gap: 10 },
  quickActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    borderRadius: 19,
  },
  quickActionText: { fontFamily: infliqFonts.semiBold, fontSize: 13 },
  bottomBar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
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
  sendText: { fontFamily: infliqFonts.bold, fontSize: 13.5, color: '#FFFFFF' },
});

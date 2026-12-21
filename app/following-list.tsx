import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, ChevronLeft, ChevronRight, Search, VolumeX, X } from 'lucide-react-native';
import { useAuth } from '../hooks/useAuth';
import { userAPI } from '../services/api';
import { messagingAPI } from '../services/realtimeClient';

interface FollowedAccount {
  id: string;
  username: string;
  name: string;
  avatar: string | null;
  bio?: string;
  followedAt?: string;
  isFollowing?: boolean;
}

interface MutedAccount {
  id: string;
  conversationId?: string;
  name: string;
  username?: string;
  avatar: string | null;
  mutedUntil?: string | null;
}

type SortKey = 'default' | 'name_asc' | 'username_asc' | 'recent';

const SORT_LABELS: Record<SortKey, string> = {
  default: 'Default',
  name_asc: 'Name (A–Z)',
  username_asc: 'Username (A–Z)',
  recent: 'Recently followed',
};

function getInitials(name: string, username?: string): string {
  const source = (name || username || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function FollowingListScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [following, setFollowing] = useState<FollowedAccount[]>([]);
  const [mutedAccounts, setMutedAccounts] = useState<MutedAccount[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('default');
  const [showSortModal, setShowSortModal] = useState(false);
  const [showMutedModal, setShowMutedModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());

  const mutedStorageKey = user?.id ? `infliq_muted_accounts_${user.id}` : 'infliq_muted_accounts_guest';

  const loadData = useCallback(async (isRefresh = false) => {
    if (!user?.id) {
      setFollowing([]);
      setLoading(false);
      return;
    }

    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorText(null);

    try {
      const res = await userAPI.getFollowing(user.id);
      const rawUsers = Array.isArray(res?.followingUsers)
        ? res.followingUsers
        : Array.isArray(res?.following)
          ? res.following
          : Array.isArray(res)
            ? res
            : [];

      const normalized: FollowedAccount[] = rawUsers.map((item: any) => ({
        id: String(item.id || item.userId || item._id || ''),
        username: item.username || 'user',
        name: item.name || item.displayName || item.username || 'Infliq User',
        avatar: item.avatar || item.avatarUrl || item.profilePicture || null,
        bio: item.bio || item.headline || item.description || '',
        followedAt: item.followedAt || item.createdAt || undefined,
        isFollowing: true,
      })).filter((u: FollowedAccount) => Boolean(u.id));

      setFollowing(normalized);
    } catch (error: any) {
      setErrorText(error?.message || 'Unable to load following list.');
      setFollowing([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }

    // Load muted accounts from realtime conversations (if available) + local persisted list
    try {
      const storedRaw = await AsyncStorage.getItem(mutedStorageKey);
      const localMuted: MutedAccount[] = storedRaw ? JSON.parse(storedRaw) : [];

      let serverMuted: MutedAccount[] = [];
      try {
        const convRes = await messagingAPI.conversations();
        serverMuted = (convRes?.items || [])
          .filter((c) => Boolean(c.mutedUntil) && new Date(c.mutedUntil!).getTime() > Date.now() && c.peer)
          .map((c) => ({
            id: c.peer!.id,
            conversationId: c.id,
            name: c.peer!.name || c.peer!.username,
            username: c.peer!.username,
            avatar: c.peer!.avatar,
            mutedUntil: c.mutedUntil,
          }));
      } catch {
        // Realtime service may not be deployed in all environments
      }

      const mergedMap = new Map<string, MutedAccount>();
      [...localMuted, ...serverMuted].forEach((m) => {
        if (m?.id) mergedMap.set(m.id, m);
      });
      setMutedAccounts(Array.from(mergedMap.values()));
    } catch {
      setMutedAccounts([]);
    }
  }, [mutedStorageKey, user?.id]);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? following.filter(
          (item) =>
            item.name.toLowerCase().includes(q) ||
            item.username.toLowerCase().includes(q) ||
            (item.bio || '').toLowerCase().includes(q)
        )
      : [...following];

    if (sortKey === 'name_asc') {
      filtered.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortKey === 'username_asc') {
      filtered.sort((a, b) => a.username.localeCompare(b.username));
    } else if (sortKey === 'recent') {
      filtered.sort((a, b) => {
        const ta = a.followedAt ? new Date(a.followedAt).getTime() : 0;
        const tb = b.followedAt ? new Date(b.followedAt).getTime() : 0;
        return tb - ta;
      });
    }
    return filtered;
  }, [following, searchQuery, sortKey]);

  const activeFollowingCount = useMemo(
    () => following.filter((u) => u.isFollowing !== false).length,
    [following]
  );

  const handleToggleFollow = (account: FollowedAccount) => {
    if (pendingIds.has(account.id)) return;

    const currentlyFollowing = account.isFollowing !== false;
    if (currentlyFollowing) {
      Alert.alert(
        `Unfollow @${account.username}?`,
        `${account.name} will be removed from your following list.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Unfollow',
            style: 'destructive',
            onPress: () => executeFollowChange(account, false),
          },
        ]
      );
    } else {
      executeFollowChange(account, true);
    }
  };

  const executeFollowChange = async (account: FollowedAccount, nextFollowing: boolean) => {
    setPendingIds((prev) => new Set(prev).add(account.id));
    setFollowing((prev) =>
      prev.map((item) => (item.id === account.id ? { ...item, isFollowing: nextFollowing } : item))
    );

    try {
      if (nextFollowing) {
        await userAPI.follow(account.id);
      } else {
        await userAPI.unfollow(account.id);
      }
      if (!nextFollowing) {
        setFollowing((prev) => prev.filter((item) => item.id !== account.id));
      }
    } catch (error: any) {
      // Revert optimistic update on failure
      setFollowing((prev) =>
        prev.map((item) => (item.id === account.id ? { ...item, isFollowing: !nextFollowing } : item))
      );
      Alert.alert('Action failed', error?.message || 'Unable to update follow status.');
    } finally {
      setPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(account.id);
        return next;
      });
    }
  };

  const handleUnmute = async (account: MutedAccount) => {
    try {
      if (account.conversationId) {
        await messagingAPI.mute(account.conversationId, null).catch(() => {});
      }
      const nextMuted = mutedAccounts.filter((m) => m.id !== account.id);
      setMutedAccounts(nextMuted);
      await AsyncStorage.setItem(mutedStorageKey, JSON.stringify(nextMuted));
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Could not unmute account.');
    }
  };

  const authDisplayName = user?.name || user?.username || 'Account';
  const authAvatar = (user as any)?.avatar || (user as any)?.profilePicture || null;

  const renderUserRow = ({ item }: { item: FollowedAccount }) => {
    const isBusy = pendingIds.has(item.id);
    const isFollowing = item.isFollowing !== false;
    const subline = item.bio ? `@${item.username} · ${item.bio}` : `@${item.username}`;

    return (
      <Pressable
        style={styles.userRow}
        onPress={() => router.push(`/user/${item.id}` as any)}
      >
        {item.avatar ? (
          <Image source={{ uri: item.avatar }} style={styles.rowAvatar} contentFit="cover" />
        ) : (
          <View style={styles.rowInitialsCircle}>
            <Text style={styles.rowInitialsText}>{getInitials(item.name, item.username)}</Text>
          </View>
        )}

        <View style={styles.rowInfo}>
          <Text style={styles.rowName} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={styles.rowSubline} numberOfLines={1}>
            {subline}
          </Text>
        </View>

        <Pressable
          style={[styles.followButton, !isFollowing && styles.followButtonInactive]}
          onPress={() => handleToggleFollow(item)}
          disabled={isBusy}
        >
          {isBusy ? (
            <ActivityIndicator size="small" color="#7C3AED" />
          ) : (
            <Text style={[styles.followButtonText, !isFollowing && styles.followButtonTextInactive]}>
              {isFollowing ? 'Following' : 'Follow'}
            </Text>
          )}
        </Pressable>
      </Pressable>
    );
  };

  const ListHeader = () => (
    <View>
      {/* Account Context */}
      <View style={styles.contextRow}>
        <Text style={styles.contextLeft}>Community Settings</Text>
        <View style={styles.contextRight}>
          {authAvatar ? (
            <Image source={{ uri: authAvatar }} style={styles.contextAvatar} contentFit="cover" />
          ) : (
            <View style={[styles.contextAvatar, styles.contextAvatarFallback]}>
              <Text style={styles.contextAvatarInitial}>{getInitials(authDisplayName)}</Text>
            </View>
          )}
          <Text style={styles.contextUsername} numberOfLines={1}>
            {authDisplayName}
          </Text>
        </View>
      </View>

      {/* Following Summary */}
      <View style={styles.summaryBlock}>
        <Text style={styles.summaryTitle}>Following · {activeFollowingCount}</Text>
        <Text style={styles.summarySubtitle}>
          The people and creators who make your feed yours.
        </Text>
      </View>

      {/* Search Field */}
      <View style={styles.searchBox}>
        <Search size={18} color="#787885" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search people you follow"
          placeholderTextColor="#8E8E93"
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searchQuery.length > 0 && (
          <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
            <X size={16} color="#8E8E93" />
          </Pressable>
        )}
      </View>

      {/* Sort By */}
      <Pressable style={styles.sortRow} onPress={() => setShowSortModal(true)}>
        <Text style={styles.sortLabel}>Sort by</Text>
        <View style={styles.sortValueWrap}>
          <Text style={styles.sortValue}>{SORT_LABELS[sortKey]}</Text>
          <ChevronRight size={16} color="#666670" />
        </View>
      </Pressable>

      <View style={styles.dashedDivider} />
    </View>
  );

  const ListFooter = () => (
    <View style={styles.footerContainer}>
      <View style={styles.dashedDivider} />

      <Pressable style={styles.mutedRow} onPress={() => setShowMutedModal(true)}>
        <View>
          <Text style={styles.mutedTitle}>Muted accounts</Text>
          <Text style={styles.mutedSubtitle}>Manage accounts you've muted</Text>
        </View>
        <View style={styles.mutedRight}>
          <Text style={styles.mutedCount}>{mutedAccounts.length}</Text>
          <ChevronRight size={16} color="#666670" />
        </View>
      </Pressable>

      <View style={styles.dashedDivider} />

      <Text style={styles.privacyFooter}>
        Only you can see how you sort your following list.
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <LinearGradient colors={['#EFEFF2', '#FAFAFC']} style={styles.header}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <ChevronLeft size={20} color="#111111" />
        </Pressable>
        <Text style={styles.headerTitle}>Following List</Text>
        <View style={styles.headerSpacer} />
      </LinearGradient>
      <View style={styles.headerDivider} />

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#7C3AED" />
          <Text style={styles.stateText}>Loading following list...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredAndSorted}
          keyExtractor={(item) => item.id}
          renderItem={renderUserRow}
          ListHeaderComponent={ListHeader}
          ListFooterComponent={ListFooter}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadData(true)}
              tintColor="#7C3AED"
              colors={['#7C3AED']}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>
                {errorText
                  ? 'Could not load following list'
                  : searchQuery.trim()
                    ? 'No matching accounts'
                    : 'Not following anyone yet'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {errorText
                  ? errorText
                  : searchQuery.trim()
                    ? 'Try searching a different name or username.'
                    : 'Accounts you follow will appear here.'}
              </Text>
            </View>
          }
        />
      )}

      {/* Sort Selector Modal */}
      <Modal
        visible={showSortModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSortModal(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowSortModal(false)}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Sort following list</Text>
            {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => {
              const selected = sortKey === key;
              return (
                <Pressable
                  key={key}
                  style={styles.sortOptionRow}
                  onPress={() => {
                    setSortKey(key);
                    setShowSortModal(false);
                  }}
                >
                  <Text style={[styles.sortOptionText, selected && styles.sortOptionTextActive]}>
                    {SORT_LABELS[key]}
                  </Text>
                  {selected && <Check size={18} color="#7C3AED" />}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>

      {/* Muted Accounts Modal */}
      <Modal
        visible={showMutedModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowMutedModal(false)}
      >
        <SafeAreaView style={styles.mutedModalContainer}>
          <View style={styles.mutedModalHeader}>
            <Pressable style={styles.backButton} onPress={() => setShowMutedModal(false)}>
              <ChevronLeft size={20} color="#111111" />
            </Pressable>
            <Text style={styles.headerTitle}>Muted accounts</Text>
            <View style={styles.headerSpacer} />
          </View>
          <View style={styles.headerDivider} />

          {mutedAccounts.length === 0 ? (
            <View style={styles.centerState}>
              <VolumeX size={36} color="#9CA3AF" />
              <Text style={styles.emptyTitle}>No muted accounts</Text>
              <Text style={styles.emptySubtitle}>
                Accounts you mute in chats or feeds will appear here.
              </Text>
            </View>
          ) : (
            <FlatList
              data={mutedAccounts}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.listContent}
              renderItem={({ item }) => (
                <View style={styles.userRow}>
                  {item.avatar ? (
                    <Image source={{ uri: item.avatar }} style={styles.rowAvatar} contentFit="cover" />
                  ) : (
                    <View style={styles.rowInitialsCircle}>
                      <Text style={styles.rowInitialsText}>{getInitials(item.name, item.username)}</Text>
                    </View>
                  )}
                  <View style={styles.rowInfo}>
                    <Text style={styles.rowName}>{item.name}</Text>
                    {item.username ? (
                      <Text style={styles.rowSubline}>@{item.username}</Text>
                    ) : null}
                  </View>
                  <Pressable style={styles.followButton} onPress={() => handleUnmute(item)}>
                    <Text style={styles.followButtonText}>Unmute</Text>
                  </Pressable>
                </View>
              )}
            />
          )}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 16,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111111',
  },
  headerSpacer: {
    width: 38,
  },
  headerDivider: {
    height: 1,
    backgroundColor: '#E6E6EB',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  contextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 16,
  },
  contextLeft: {
    fontSize: 13.5,
    color: '#666670',
    fontWeight: '500',
  },
  contextRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '55%',
  },
  contextAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  contextAvatarFallback: {
    backgroundColor: '#F1EAFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contextAvatarInitial: {
    fontSize: 10,
    fontWeight: '700',
    color: '#3B1D6A',
  },
  contextUsername: {
    fontSize: 13.5,
    fontWeight: '500',
    color: '#111111',
  },
  summaryBlock: {
    marginBottom: 16,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111111',
    marginBottom: 4,
  },
  summarySubtitle: {
    fontSize: 13.5,
    color: '#666670',
    lineHeight: 19,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F2F2F5',
    borderRadius: 12,
    height: 44,
    paddingHorizontal: 14,
    gap: 10,
    marginBottom: 18,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    color: '#111111',
    paddingVertical: 0,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    marginBottom: 14,
  },
  sortLabel: {
    fontSize: 14.5,
    fontWeight: '500',
    color: '#111111',
  },
  sortValueWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sortValue: {
    fontSize: 14,
    color: '#666670',
  },
  dashedDivider: {
    height: 1,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
    borderStyle: 'dashed',
    marginVertical: 10,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    gap: 12,
  },
  rowAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F1EAFF',
  },
  rowInitialsCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F1EAFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowInitialsText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2D1B4E',
  },
  rowInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  rowName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111111',
    marginBottom: 2,
  },
  rowSubline: {
    fontSize: 12.5,
    color: '#666670',
  },
  followButton: {
    backgroundColor: '#F3EBFF',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 8,
    minWidth: 92,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followButtonInactive: {
    backgroundColor: '#7C3AED',
  },
  followButtonText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#7C3AED',
  },
  followButtonTextInactive: {
    color: '#FFFFFF',
  },
  footerContainer: {
    marginTop: 8,
  },
  mutedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  mutedTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111111',
    marginBottom: 2,
  },
  mutedSubtitle: {
    fontSize: 13,
    color: '#666670',
  },
  mutedRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mutedCount: {
    fontSize: 14,
    color: '#666670',
    fontWeight: '500',
  },
  privacyFooter: {
    textAlign: 'center',
    fontSize: 12.5,
    color: '#666670',
    marginTop: 14,
    marginBottom: 12,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 10,
  },
  stateText: {
    fontSize: 14,
    color: '#666670',
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111111',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13.5,
    color: '#666670',
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111111',
    marginBottom: 12,
  },
  sortOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F5',
  },
  sortOptionText: {
    fontSize: 15,
    color: '#333333',
  },
  sortOptionTextActive: {
    color: '#7C3AED',
    fontWeight: '700',
  },
  mutedModalContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  mutedModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
});

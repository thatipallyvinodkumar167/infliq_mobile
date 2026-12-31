import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { Bookmark, Plus, Users, X } from 'lucide-react-native';
import { UserAvatar } from '../ui/UserAvatar';
import { socialV2Api } from '../../services/infliqApi';
import { fx, infliqFonts, useTheme } from '../../theme';

export interface CommunityItem {
  id: string;
  name: string;
  description?: string;
  category?: string;
  cover_url?: string | null;
  members_count?: number;
  is_private?: boolean;
}

interface MemberItem {
  id: string;
  username?: string;
  name?: string;
  avatar?: string | null;
  role?: string;
}

interface CommunitiesViewProps {
  createOpen?: boolean;
  onCreateOpenChange?: (open: boolean) => void;
  showInlineCreate?: boolean;
}

export function CommunitiesView({
  createOpen: controlledCreateOpen,
  onCreateOpenChange,
  showInlineCreate = true,
}: CommunitiesViewProps) {
  const { theme } = useTheme();
  const [tab, setTab] = useState<'discover' | 'mine'>('discover');
  const [loading, setLoading] = useState(true);
  const [allCommunities, setAllCommunities] = useState<CommunityItem[]>([]);
  const [myCommunities, setMyCommunities] = useState<CommunityItem[]>([]);
  const [joinedIds, setJoinedIds] = useState<Record<string, boolean>>({});
  const [bookmarkedIds, setBookmarkedIds] = useState<Record<string, boolean>>({});

  const [internalCreateOpen, setInternalCreateOpen] = useState(false);
  const createOpen = controlledCreateOpen !== undefined ? controlledCreateOpen : internalCreateOpen;
  const setCreateOpen = (open: boolean) => {
    if (onCreateOpenChange) onCreateOpenChange(open);
    else setInternalCreateOpen(open);
  };

  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [creating, setCreating] = useState(false);

  const [membersCommunity, setMembersCommunity] = useState<CommunityItem | null>(null);
  const [membersLoading, setMembersLoading] = useState(false);
  const [members, setMembers] = useState<MemberItem[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [allRes, mineRes, bmRes]: any = await Promise.all([
        socialV2Api.listCommunities(),
        socialV2Api.listMyCommunities(),
        socialV2Api.listBookmarkedCommunities().catch(() => null),
      ]);
      const allList: CommunityItem[] = Array.isArray(allRes?.communities) ? allRes.communities : [];
      const mineList: CommunityItem[] = Array.isArray(mineRes?.communities) ? mineRes.communities : [];
      const bmList: CommunityItem[] = Array.isArray(bmRes?.communities) ? bmRes.communities : [];
      setAllCommunities(allList);
      setMyCommunities(mineList);
      const map: Record<string, boolean> = {};
      mineList.forEach((c) => {
        if (c.id) map[c.id] = true;
      });
      setJoinedIds(map);
      const bmMap: Record<string, boolean> = {};
      bmList.forEach((c) => {
        if (c.id) bmMap[c.id] = true;
      });
      setBookmarkedIds(bmMap);
    } catch (err: any) {
      Alert.alert('Communities Error', err?.message || 'Unable to load communities.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleJoin = async (c: CommunityItem) => {
    const currentlyJoined = !!joinedIds[c.id];
    setJoinedIds((prev) => ({ ...prev, [c.id]: !currentlyJoined }));
    try {
      if (currentlyJoined) {
        await socialV2Api.leaveCommunity(c.id);
      } else if (c.is_private) {
        await socialV2Api.requestJoinCommunity(c.id);
        Alert.alert('Request Sent', `Your request to join ${c.name} was sent.`);
      } else {
        await socialV2Api.joinCommunity(c.id);
      }
      await loadData();
    } catch (err: any) {
      setJoinedIds((prev) => ({ ...prev, [c.id]: currentlyJoined }));
      Alert.alert('Action Failed', err?.message || 'Unable to update membership.');
    }
  };

  const toggleBookmark = async (c: CommunityItem) => {
    const currentlySaved = !!bookmarkedIds[c.id];
    setBookmarkedIds((prev) => ({ ...prev, [c.id]: !currentlySaved }));
    try {
      if (currentlySaved) {
        await socialV2Api.unbookmarkCommunity(c.id);
      } else {
        await socialV2Api.bookmarkCommunity(c.id);
      }
    } catch (err: any) {
      setBookmarkedIds((prev) => ({ ...prev, [c.id]: currentlySaved }));
      Alert.alert('Bookmark Failed', err?.message || 'Unable to update bookmark.');
    }
  };

  const openMembers = async (c: CommunityItem) => {
    setMembersCommunity(c);
    setMembers([]);
    setMembersLoading(true);
    try {
      const res: any = await socialV2Api.getCommunityMembers(c.id);
      const list: MemberItem[] = Array.isArray(res?.members)
        ? res.members
        : Array.isArray(res?.data)
          ? res.data
          : [];
      setMembers(list);
    } catch (err: any) {
      Alert.alert('Members Error', err?.message || 'Unable to load community members.');
    } finally {
      setMembersLoading(false);
    }
  };

  const handleCreate = async () => {
    const name = newName.trim();
    if (name.length < 3) {
      Alert.alert('Validation Error', 'Community name must be at least 3 characters.');
      return;
    }
    setCreating(true);
    try {
      await socialV2Api.createCommunity({
        name,
        description: newDesc.trim() || undefined,
        isPrivate,
      });
      setCreateOpen(false);
      setNewName('');
      setNewDesc('');
      setIsPrivate(false);
      await loadData();
      setTab('mine');
    } catch (err: any) {
      Alert.alert('Create Failed', err?.message || 'Unable to create community.');
    } finally {
      setCreating(false);
    }
  };

  const bg = theme.isDark ? theme.colors.surfaceDefault : '#FFFFFF';
  const cardBg = theme.isDark ? theme.colors.surfaceCard : '#F9FAFB';
  const textPrimary = theme.isDark ? theme.colors.textPrimary : '#101828';
  const textSecondary = theme.isDark ? theme.colors.textSecondary : '#667085';
  const borderCol = theme.isDark ? theme.colors.borderDefault : '#EAECF0';
  const list = tab === 'discover' ? allCommunities : myCommunities;

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.tabsRow}>
        <View style={styles.tabs}>
          <Pressable
            onPress={() => setTab('discover')}
            style={[styles.tabPill, tab === 'discover' && styles.tabPillActive]}
          >
            <Text style={[styles.tabText, tab === 'discover' && styles.tabTextActive]}>
              Discover ({allCommunities.length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab('mine')}
            style={[styles.tabPill, tab === 'mine' && styles.tabPillActive]}
          >
            <Text style={[styles.tabText, tab === 'mine' && styles.tabTextActive]}>
              Joined ({myCommunities.length})
            </Text>
          </Pressable>
        </View>
        {showInlineCreate ? (
          <Pressable
            onPress={() => setCreateOpen(true)}
            style={styles.inlineCreateBtn}
            accessibilityLabel="Create community"
          >
            <Plus size={16} color="#FFFFFF" />
            <Text style={styles.inlineCreateText}>Create</Text>
          </Pressable>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="small" color="#5F03FF" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
          {list.length === 0 ? (
            <View style={styles.center}>
              <Users size={34} color={textSecondary} />
              <Text style={[styles.emptyTitle, { color: textPrimary }]}>
                {tab === 'mine' ? 'No Joined Communities Yet' : 'No Communities Found'}
              </Text>
              <Text style={[styles.emptySub, { color: textSecondary }]}>
                {tab === 'mine'
                  ? 'Join a community from Discover or create your own.'
                  : 'Create the first community to get started.'}
              </Text>
            </View>
          ) : (
            list.map((c) => {
              const joined = !!joinedIds[c.id];
              return (
                <Pressable
                  key={c.id}
                  onPress={() => openMembers(c)}
                  style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}
                >
                  {c.cover_url ? (
                    <Image source={{ uri: c.cover_url }} style={styles.cover} contentFit="cover" />
                  ) : null}
                  <View style={styles.cardBody}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cardTitle, { color: textPrimary }]} numberOfLines={1}>
                        {c.name}
                      </Text>
                      {c.description ? (
                        <Text style={[styles.cardDesc, { color: textSecondary }]} numberOfLines={2}>
                          {c.description}
                        </Text>
                      ) : null}
                      <Text style={[styles.cardMeta, { color: textSecondary }]}>
                        {c.members_count ?? 0} members{c.category ? ` · ${c.category}` : ''}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => toggleBookmark(c)}
                      hitSlop={8}
                      accessibilityLabel={bookmarkedIds[c.id] ? 'Remove bookmark' : 'Bookmark community'}
                    >
                      <Bookmark
                        size={18}
                        color={bookmarkedIds[c.id] ? '#5F03FF' : textSecondary}
                        fill={bookmarkedIds[c.id] ? '#5F03FF' : 'none'}
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => toggleJoin(c)}
                      style={[
                        styles.joinBtn,
                        joined ? styles.joinedBtn : { backgroundColor: '#5F03FF' },
                      ]}
                    >
                      <Text style={[styles.joinText, joined && { color: '#101828' }]}>
                        {joined ? 'Joined' : 'Join'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </Pressable>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Create Community Modal */}
      <Modal visible={createOpen} transparent animationType="slide" onRequestClose={() => setCreateOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: bg }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: textPrimary }]}>Create Community</Text>
              <Pressable onPress={() => setCreateOpen(false)}>
                <X size={20} color={textSecondary} />
              </Pressable>
            </View>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Community name"
              placeholderTextColor={textSecondary}
              style={[styles.input, { color: textPrimary, borderColor: borderCol }]}
            />
            <TextInput
              value={newDesc}
              onChangeText={setNewDesc}
              placeholder="Description (optional)"
              placeholderTextColor={textSecondary}
              multiline
              style={[styles.input, { color: textPrimary, borderColor: borderCol, height: fx(80) }]}
            />
            <View style={styles.switchRow}>
              <Text style={[styles.switchLabel, { color: textPrimary }]}>Private community</Text>
              <Switch value={isPrivate} onValueChange={setIsPrivate} trackColor={{ true: '#5F03FF' }} />
            </View>
            <TouchableOpacity
              onPress={creating ? undefined : handleCreate}
              style={[styles.createBtn, creating && { opacity: 0.6 }]}
            >
              <Text style={styles.createBtnText}>{creating ? 'Creating...' : 'Create Community'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Community Members Modal */}
      <Modal
        visible={!!membersCommunity}
        transparent
        animationType="slide"
        onRequestClose={() => setMembersCommunity(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: bg, maxHeight: '72%' }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: textPrimary }]} numberOfLines={1}>
                {membersCommunity?.name || 'Members'}
              </Text>
              <Pressable onPress={() => setMembersCommunity(null)}>
                <X size={20} color={textSecondary} />
              </Pressable>
            </View>
            {membersLoading ? (
              <ActivityIndicator size="small" color="#5F03FF" style={{ marginVertical: fx(24) }} />
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                {members.length === 0 ? (
                  <Text style={[styles.emptySub, { color: textSecondary, paddingVertical: fx(20) }]}>
                    No members found.
                  </Text>
                ) : (
                  members.map((m, idx) => (
                    <View key={m.id || idx} style={styles.memberRow}>
                      <UserAvatar uri={m.avatar} size={fx(40)} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.memberName, { color: textPrimary }]}>
                          {m.name || m.username || 'Member'}
                        </Text>
                        {m.username ? (
                          <Text style={[styles.memberHandle, { color: textSecondary }]}>@{m.username}</Text>
                        ) : null}
                      </View>
                      {m.role ? (
                        <Text style={[styles.memberRole, { color: '#5F03FF' }]}>{m.role}</Text>
                      ) : null}
                    </View>
                  ))
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: fx(16),
    paddingBottom: fx(12),
  },
  tabs: { flexDirection: 'row', gap: fx(10) },
  tabPill: {
    paddingHorizontal: fx(16),
    paddingVertical: fx(8),
    borderRadius: fx(20),
    backgroundColor: '#F2F4F7',
  },
  tabPillActive: { backgroundColor: '#5F03FF' },
  tabText: { fontFamily: infliqFonts.semiBold, fontSize: fx(13), color: '#344054' },
  tabTextActive: { color: '#FFFFFF' },
  inlineCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(4),
    backgroundColor: '#5F03FF',
    paddingHorizontal: fx(12),
    paddingVertical: fx(8),
    borderRadius: fx(18),
  },
  inlineCreateText: { fontFamily: infliqFonts.semiBold, fontSize: fx(12.5), color: '#FFFFFF' },
  listContent: { paddingHorizontal: fx(16), paddingBottom: fx(32), gap: fx(12) },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: fx(60), gap: fx(8) },
  emptyTitle: { fontFamily: infliqFonts.bold, fontSize: fx(16) },
  emptySub: { fontFamily: infliqFonts.regular, fontSize: fx(13), textAlign: 'center' },
  card: { borderRadius: fx(16), borderWidth: 1, overflow: 'hidden' },
  cover: { width: '100%', height: fx(110) },
  cardBody: { flexDirection: 'row', alignItems: 'center', padding: fx(14), gap: fx(12) },
  cardTitle: { fontFamily: infliqFonts.bold, fontSize: fx(15) },
  cardDesc: { fontFamily: infliqFonts.regular, fontSize: fx(12.5), marginTop: fx(3) },
  cardMeta: { fontFamily: infliqFonts.medium, fontSize: fx(11.5), marginTop: fx(6) },
  joinBtn: { paddingHorizontal: fx(16), paddingVertical: fx(8), borderRadius: fx(18) },
  joinedBtn: { backgroundColor: '#EAECF0' },
  joinText: { fontFamily: infliqFonts.semiBold, fontSize: fx(13), color: '#FFFFFF' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalCard: { borderTopLeftRadius: fx(20), borderTopRightRadius: fx(20), padding: fx(20), gap: fx(12) },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontFamily: infliqFonts.bold, fontSize: fx(17), flex: 1 },
  input: {
    borderWidth: 1,
    borderRadius: fx(12),
    paddingHorizontal: fx(14),
    paddingVertical: fx(10),
    fontFamily: infliqFonts.regular,
    fontSize: fx(14),
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  switchLabel: { fontFamily: infliqFonts.medium, fontSize: fx(14) },
  createBtn: {
    backgroundColor: '#5F03FF',
    borderRadius: fx(12),
    paddingVertical: fx(13),
    alignItems: 'center',
  },
  createBtnText: { fontFamily: infliqFonts.semiBold, fontSize: fx(15), color: '#FFFFFF' },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: fx(12), paddingVertical: fx(10) },
  memberName: { fontFamily: infliqFonts.semiBold, fontSize: fx(14) },
  memberHandle: { fontFamily: infliqFonts.regular, fontSize: fx(12) },
  memberRole: { fontFamily: infliqFonts.semiBold, fontSize: fx(12), textTransform: 'capitalize' },
});

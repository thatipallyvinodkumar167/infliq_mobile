import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Check, ChevronLeft, ListFilter } from 'lucide-react-native';
import { notificationsAPI, userAPI } from '../services/api';

interface NotificationRow {
  id: string;
  senderId?: string;
  username: string;
  avatar?: string | null;
  message: string;
  createdAt: string;
  isRead: boolean;
  type?: string;
  accepted?: boolean;
}

const SERVER_ORIGIN = (process.env.EXPO_PUBLIC_API_URL || 'https://infliq-backend-goexperts.onrender.com/api').replace(/\/api\/?$/, '');

function resolveAvatar(uri?: string | null): string | null {
  if (!uri || typeof uri !== 'string') return null;
  if (uri.startsWith('/')) return `${SERVER_ORIGIN}${uri}`;
  return uri;
}

function relativeTime(iso?: string): string {
  if (!iso) return 'now';
  const diffSec = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  return `${Math.floor(diffHr / 24)}d`;
}

function dateBucket(iso?: string): 'Today' | 'Yesterday' | 'Earlier' {
  if (!iso) return 'Today';
  const d = new Date(iso);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startYesterday = startToday - 86_400_000;
  const t = d.getTime();
  if (t >= startToday) return 'Today';
  if (t >= startYesterday) return 'Yesterday';
  return 'Earlier';
}

export default function NotificationsScreen() {
  const router = useRouter();
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unreadOnly, setUnreadOnly] = useState(false);

  const loadNotifications = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      const raw = await notificationsAPI.getNotifications();
      const mapped: NotificationRow[] = (Array.isArray(raw) ? raw : []).map((n: any, idx: number) => ({
        id: String(n.id || n._id || idx),
        senderId: n.sender_id || n.actor_id || n.sender?.id,
        username: n.sender?.username || n.actor?.username || n.username || 'user',
        avatar: resolveAvatar(n.sender?.avatar || n.actor?.avatar || n.avatar),
        message: n.message || n.body || (n.type === 'follow_request' ? 'has requested to follow you' : 'interacted with you'),
        createdAt: n.created_at || n.createdAt || new Date().toISOString(),
        isRead: Boolean(n.is_read ?? n.read),
        type: n.type,
        accepted: Boolean(n.accepted),
      }));
      setItems(mapped);
    } catch (err: any) {
      setError(err?.message || 'Unable to load notifications');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const grouped = useMemo(() => {
    const filtered = unreadOnly ? items.filter((i) => !i.isRead) : items;
    const order: ('Today' | 'Yesterday' | 'Earlier')[] = ['Today', 'Yesterday', 'Earlier'];
    const out: ({ kind: 'header'; label: string; id: string } | { kind: 'item'; data: NotificationRow; id: string })[] = [];
    for (const bucket of order) {
      const rows = filtered.filter((i) => dateBucket(i.createdAt) === bucket);
      if (rows.length > 0) {
        out.push({ kind: 'header', label: bucket, id: `hdr-${bucket}` });
        for (const r of rows) out.push({ kind: 'item', data: r, id: r.id });
      }
    }
    return out;
  }, [items, unreadOnly]);

  const handleAction = async (row: NotificationRow) => {
    setItems((prev) =>
      prev.map((it) => (it.id === row.id ? { ...it, isRead: true, accepted: true } : it))
    );
    try {
      await notificationsAPI.markAsRead(row.id);
      if (row.type === 'follow_request' && row.senderId && !row.accepted) {
        await userAPI.followUser(row.senderId).catch(() => {});
      }
    } catch {
      // keep optimistic read state cleanly
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.sheetContainer}>
        {/* Rounded light-gray top header */}
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.circleBtn} accessibilityLabel="Back">
            <ChevronLeft size={20} color="#111827" />
          </Pressable>
          <Text style={styles.headerTitle}>Notifications</Text>
          <Pressable
            onPress={() => setUnreadOnly((v) => !v)}
            style={[styles.circleBtn, unreadOnly && styles.circleBtnActive]}
            accessibilityLabel="Filter notifications"
          >
            <ListFilter size={18} color={unreadOnly ? '#FFFFFF' : '#111827'} />
          </Pressable>
        </View>

        <View style={styles.headerDivider} />

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="small" color="#5F03FF" />
          </View>
        ) : error ? (
          <View style={styles.centerBox}>
            <Text style={styles.emptyText}>{error}</Text>
            <Pressable onPress={() => loadNotifications()} style={styles.retryBtn}>
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={grouped}
            keyExtractor={(entry) => entry.id}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadNotifications(true)} />}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <View style={styles.centerBox}>
                <Text style={styles.emptyText}>No notifications yet</Text>
              </View>
            }
            renderItem={({ item: entry }) => {
              if (entry.kind === 'header') {
                return (
                  <View style={styles.datePillWrap}>
                    <View style={styles.datePill}>
                      <Text style={styles.datePillText}>{entry.label}</Text>
                    </View>
                  </View>
                );
              }
              const row = entry.data;
              const isActionActive = !row.isRead || row.type === 'follow_request' && !row.accepted;
              return (
                <View style={styles.row}>
                  {row.avatar ? (
                    <Image source={{ uri: row.avatar }} style={styles.avatar} />
                  ) : (
                    <View style={[styles.avatar, styles.avatarPlaceholder]} />
                  )}
                  <View style={styles.rowBody}>
                    <View style={styles.rowTop}>
                      <Text style={styles.username}>{row.username}</Text>
                      <Text style={styles.timeText}>{relativeTime(row.createdAt)}</Text>
                    </View>
                    <Text style={styles.descText} numberOfLines={2}>
                      {row.message}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => handleAction(row)}
                    style={[styles.checkCircle, isActionActive ? styles.checkCirclePurple : styles.checkCircleGray]}
                    accessibilityLabel="Respond to notification"
                  >
                    <Check size={15} color="#FFFFFF" strokeWidth={2.5} />
                  </Pressable>
                </View>
              );
            }}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#E5E7EB',
  },
  sheetContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  header: {
    backgroundColor: '#F4F4F5',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E4E4E7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleBtnActive: {
    backgroundColor: '#5F03FF',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },
  headerDivider: {
    height: 1,
    backgroundColor: '#E5E7EB',
  },
  listContent: {
    paddingHorizontal: 18,
    paddingBottom: 32,
  },
  datePillWrap: {
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 8,
  },
  datePill: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderRadius: 16,
  },
  datePillText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#374151',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
  },
  avatarPlaceholder: {
    backgroundColor: '#E5E7EB',
  },
  rowBody: {
    flex: 1,
    paddingRight: 10,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 2,
  },
  username: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  timeText: {
    fontSize: 13,
    color: '#9CA3AF',
  },
  descText: {
    fontSize: 13.5,
    color: '#6B7280',
  },
  checkCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCirclePurple: {
    backgroundColor: '#5F03FF',
  },
  checkCircleGray: {
    backgroundColor: '#D1D5DB',
  },
  centerBox: {
    paddingVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 12,
  },
  retryBtn: {
    backgroundColor: '#5F03FF',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 18,
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
});

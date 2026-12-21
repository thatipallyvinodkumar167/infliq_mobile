import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { ArrowLeft, Phone, PhoneIncoming, PhoneMissed, PhoneOutgoing, User, Video } from 'lucide-react-native';
import { messagingAPI, realtime, type RealtimeCallRecord } from '../services/realtimeClient';
import CallService from '../services/callService';
import { useAuth } from '../hooks/useAuth';

function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function formatWhen(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const days = Math.floor((now.getTime() - date.getTime()) / 86400000);
  if (days < 7) return date.toLocaleDateString([], { weekday: 'short' });
  return date.toLocaleDateString();
}

function describe(call: RealtimeCallRecord): string {
  const kind = call.media === 'video' ? 'Video' : 'Voice';
  if (call.missed) return `Missed ${kind.toLowerCase()} call`;
  if (call.endReason === 'rejected') return call.direction === 'outgoing' ? `${kind} call declined` : `Declined ${kind.toLowerCase()} call`;
  if (call.direction === 'outgoing' && ['missed', 'cancelled', 'busy'].includes(call.endReason || '')) return `${kind} call · No answer`;
  if (call.endReason === 'failed') return `${kind} call failed`;
  const label = call.direction === 'outgoing' ? `Outgoing ${kind.toLowerCase()} call` : `Incoming ${kind.toLowerCase()} call`;
  return call.durationS ? `${label} · ${formatDuration(call.durationS)}` : label;
}

export default function CallHistoryScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [calls, setCalls] = useState<RealtimeCallRecord[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const page = await messagingAPI.calls();
      setCalls(page.items);
      setCursor(page.nextCursor);
      setError(null);
    } catch (err: any) {
      setError(err?.message || 'Could not load calls');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadMore = async () => {
    if (!cursor) return;
    const current = cursor;
    setCursor(null);
    try {
      const page = await messagingAPI.calls(current);
      setCalls((prev) => [...prev, ...page.items.filter((item) => !prev.some((p) => p.callId === item.callId))]);
      setCursor(page.nextCursor);
    } catch {
      setCursor(current);
    }
  };

  useEffect(() => {
    load();
    return realtime.on('call:ended', () => load());
  }, [load]);

  const callBack = (call: RealtimeCallRecord) => {
    if (!user) {
      Alert.alert('Sign in required', 'Log in to place a call.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Log in', onPress: () => router.push('/login') },
      ]);
      return;
    }
    CallService.getInstance().initiateCall({ id: call.peer.id, name: call.peer.name || call.peer.username, avatar: call.peer.avatar || '' }, call.media);
  };

  const renderItem = ({ item }: { item: RealtimeCallRecord }) => {
    const DirectionIcon = item.missed ? PhoneMissed : item.direction === 'outgoing' ? PhoneOutgoing : PhoneIncoming;
    return (
      <Pressable style={styles.row} onPress={() => router.push(`/chat/${item.conversationId}`)}>
        {item.peer.avatar ? (
          <Image source={{ uri: item.peer.avatar }} style={styles.avatar} contentFit="cover" />
        ) : (
          <View style={[styles.avatar, styles.avatarPlaceholder]}>
            <User size={22} color="#ccc" />
          </View>
        )}
        <View style={styles.info}>
          <Text style={[styles.name, item.missed && styles.missed]} numberOfLines={1}>{item.peer.name || item.peer.username}</Text>
          <View style={styles.detailRow}>
            <DirectionIcon size={13} color={item.missed ? '#E53935' : '#888'} />
            <Text style={styles.detail} numberOfLines={1}>{describe(item)}</Text>
          </View>
        </View>
        <Text style={styles.when}>{formatWhen(item.createdAt)}</Text>
        <Pressable style={styles.callButton} onPress={() => callBack(item)} hitSlop={8}>
          {item.media === 'video' ? <Video size={20} color="#3b82f6" /> : <Phone size={20} color="#3b82f6" />}
        </Pressable>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <ArrowLeft size={24} color="#000" />
        </Pressable>
        <Text style={styles.headerTitle}>Calls</Text>
        <View style={styles.backButton} />
      </View>
      {loading ? (
        <ActivityIndicator style={styles.center} size="large" color="#3b82f6" />
      ) : (
        <FlatList
          data={calls}
          keyExtractor={(item) => item.callId}
          renderItem={renderItem}
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Phone size={40} color="#ccc" />
              <Text style={styles.emptyText}>{error || 'No calls yet'}</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  backButton: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#000' },
  center: { marginTop: 48 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24 },
  avatarPlaceholder: { backgroundColor: '#f0f0f0', justifyContent: 'center', alignItems: 'center' },
  info: { flex: 1 },
  name: { fontSize: 16, fontWeight: '600', color: '#000' },
  missed: { color: '#E53935' },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  detail: { fontSize: 13, color: '#888', flexShrink: 1 },
  when: { fontSize: 12, color: '#999' },
  callButton: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  empty: { alignItems: 'center', marginTop: 80, gap: 12 },
  emptyText: { color: '#999', fontSize: 15 },
});

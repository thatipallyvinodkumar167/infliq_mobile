import React, { useEffect, useState } from 'react';
import {
  FlatList,
  Modal,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTheme } from '../theme';

interface CallRecord {
  id: string;
  peer: string;
  username: string;
  type: 'voice' | 'video';
  direction: 'incoming' | 'outgoing' | 'missed';
  time: string;
  duration: string;
}

const INITIAL_CALLS: CallRecord[] = [
  { id: 'c1', peer: 'Aarav Sharma', username: 'aarav_creates', type: 'video', direction: 'incoming', time: 'Today, 2:15 PM', duration: '14:22' },
  { id: 'c2', peer: 'Maya Lin', username: 'mayalin.studio', type: 'voice', direction: 'missed', time: 'Today, 11:04 AM', duration: 'Missed' },
  { id: 'c3', peer: 'INFLIQ Creators', username: 'infliq_official', type: 'video', direction: 'outgoing', time: 'Yesterday', duration: '08:45' },
  { id: 'c4', peer: 'Rohan Verma', username: 'rohan_beats', type: 'voice', direction: 'incoming', time: '2 days ago', duration: '03:18' },
];

export default function CallsScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string; peer?: string }>();

  const [filter, setFilter] = useState<'all' | 'missed'>('all');
  const [history, setHistory] = useState<CallRecord[]>(INITIAL_CALLS);

  // Active call state
  const [activeCall, setActiveCall] = useState<{ peer: string; type: 'voice' | 'video' } | null>(
    params.peer ? { peer: params.peer, type: params.mode === 'voice' ? 'voice' : 'video' } : null
  );
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [videoOn, setVideoOn] = useState(params.mode !== 'voice');
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!activeCall) {
      setSeconds(0);
      return;
    }
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [activeCall]);

  const startCall = (peer: string, type: 'voice' | 'video') => {
    setMuted(false);
    setSpeaker(type === 'video');
    setVideoOn(type === 'video');
    setSeconds(0);
    setActiveCall({ peer, type });
  };

  const endCall = () => {
    if (activeCall) {
      const mins = String(Math.floor(seconds / 60)).padStart(2, '0');
      const secs = String(seconds % 60).padStart(2, '0');
      setHistory((prev) => [
        {
          id: `call-${Date.now()}`,
          peer: activeCall.peer,
          username: activeCall.peer.toLowerCase().replace(/\s+/g, '_'),
          type: activeCall.type,
          direction: 'outgoing',
          time: 'Just now',
          duration: `${mins}:${secs}`,
        },
        ...prev,
      ]);
    }
    setActiveCall(null);
  };

  const formatTimer = (total: number) => {
    const m = String(Math.floor(total / 60)).padStart(2, '0');
    const s = String(total % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const visible = filter === 'missed' ? history.filter((c) => c.direction === 'missed') : history;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.surfaceDefault }]}>
      <View style={[styles.header, { borderBottomColor: theme.colors.borderSubtle }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.colors.textPrimary }]}>Calls</Text>
        <TouchableOpacity onPress={() => router.push('/live' as never)} style={styles.liveShortcut}>
          <Ionicons name="radio" size={16} color="#FFFFFF" />
          <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>Live</Text>
        </TouchableOpacity>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterRow}>
        {(['all', 'missed'] as const).map((f) => {
          const active = filter === f;
          return (
            <TouchableOpacity
              key={f}
              onPress={() => setFilter(f)}
              style={[
                styles.filterPill,
                {
                  backgroundColor: active ? theme.colors.primary : theme.colors.surfaceSubtle,
                  borderColor: active ? theme.colors.primary : theme.colors.borderDefault,
                },
              ]}
            >
              <Text style={{ color: active ? '#FFF' : theme.colors.textSecondary, fontWeight: '700', fontSize: 13 }}>
                {f === 'all' ? 'All Calls' : 'Missed'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 32, gap: 10 }}
        renderItem={({ item }) => (
          <View
            style={[
              styles.rowCard,
              { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle },
            ]}
          >
            <View style={[styles.avatar, { backgroundColor: theme.colors.primary }]}>
              <Text style={styles.initial}>{item.peer.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.peerName,
                  { color: item.direction === 'missed' ? theme.colors.danger : theme.colors.textPrimary },
                ]}
              >
                {item.peer}
              </Text>
              <View style={styles.metaRow}>
                <Ionicons
                  name={
                    item.direction === 'missed'
                      ? 'call-outline'
                      : item.direction === 'incoming'
                        ? 'arrow-down-outline'
                        : 'arrow-up-outline'
                  }
                  size={13}
                  color={item.direction === 'missed' ? theme.colors.danger : theme.colors.success}
                />
                <Text style={{ color: theme.colors.textSecondary, fontSize: 12 }}>
                  {item.time} · {item.duration}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={() => startCall(item.peer, 'voice')}
              style={[styles.callActionBtn, { backgroundColor: theme.colors.surfaceSubtle }]}
            >
              <Ionicons name="call-outline" size={18} color={theme.colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => startCall(item.peer, 'video')}
              style={[styles.callActionBtn, { backgroundColor: theme.colors.surfaceSubtle }]}
            >
              <Ionicons name="videocam-outline" size={18} color={theme.colors.primary} />
            </TouchableOpacity>
          </View>
        )}
      />

      {/* Active Call Fullscreen Modal */}
      <Modal visible={Boolean(activeCall)} animationType="fade" transparent={false}>
        <LinearGradient colors={theme.colors.brandGradient} style={styles.callModal}>
          <SafeAreaView style={styles.callInner}>
            <View style={styles.callTop}>
              <View style={styles.encryptedBadge}>
                <Ionicons name="lock-closed" size={12} color="#EAFF00" />
                <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '600' }}>
                  End-to-End Encrypted {activeCall?.type === 'video' ? 'Video' : 'Voice'} Call
                </Text>
              </View>
            </View>

            <View style={styles.callCenter}>
              <View style={styles.callAvatarRing}>
                <View style={styles.callAvatar}>
                  <Text style={styles.callInitial}>
                    {(activeCall?.peer || 'I').charAt(0).toUpperCase()}
                  </Text>
                </View>
              </View>
              <Text style={styles.callPeer}>{activeCall?.peer}</Text>
              <Text style={styles.callStatus}>
                {seconds < 2 ? 'Connecting...' : formatTimer(seconds)}
              </Text>
              {activeCall?.type === 'video' && videoOn ? (
                <View style={styles.videoPreviewPill}>
                  <Ionicons name="videocam" size={14} color="#EAFF00" />
                  <Text style={{ color: '#FFFFFF', fontSize: 12 }}>HD Camera Active</Text>
                </View>
              ) : null}
            </View>

            <View style={styles.callControls}>
              <TouchableOpacity
                onPress={() => setMuted((v) => !v)}
                style={[styles.ctrlBtn, muted && { backgroundColor: '#FFFFFF' }]}
              >
                <Ionicons name={muted ? 'mic-off' : 'mic'} size={24} color={muted ? '#101828' : '#FFFFFF'} />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setVideoOn((v) => !v)}
                style={[styles.ctrlBtn, !videoOn && { backgroundColor: '#FFFFFF' }]}
              >
                <Ionicons
                  name={videoOn ? 'videocam' : 'videocam-off'}
                  size={24}
                  color={!videoOn ? '#101828' : '#FFFFFF'}
                />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setSpeaker((v) => !v)}
                style={[styles.ctrlBtn, speaker && { backgroundColor: 'rgba(255,255,255,0.32)' }]}
              >
                <Ionicons name={speaker ? 'volume-high' : 'volume-low'} size={24} color="#FFFFFF" />
              </TouchableOpacity>

              <TouchableOpacity onPress={endCall} style={styles.endBtn}>
                <Ionicons name="call" size={26} color="#FFFFFF" style={{ transform: [{ rotate: '135deg' }] }} />
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </LinearGradient>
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
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '700' },
  liveShortcut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F04438',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  filterRow: { flexDirection: 'row', gap: 10, padding: 14 },
  filterPill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  avatar: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  initial: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  peerName: { fontSize: 15, fontWeight: '700' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  callActionBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  callModal: { flex: 1 },
  callInner: { flex: 1, justifyContent: 'space-between', paddingVertical: 24, paddingHorizontal: 20 },
  callTop: { alignItems: 'center' },
  encryptedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.28)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  callCenter: { alignItems: 'center', gap: 12 },
  callAvatarRing: {
    width: 136,
    height: 136,
    borderRadius: 68,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  callAvatar: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  callInitial: { color: '#FFFFFF', fontSize: 44, fontWeight: '800' },
  callPeer: { color: '#FFFFFF', fontSize: 26, fontWeight: '800' },
  callStatus: { color: 'rgba(255,255,255,0.85)', fontSize: 15, fontWeight: '600' },
  videoPreviewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  callControls: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
    paddingBottom: 20,
  },
  ctrlBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  endBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F04438',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

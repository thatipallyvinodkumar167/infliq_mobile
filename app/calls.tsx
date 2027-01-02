import React, { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { backIcon } from '../components/ui/arrows';
import { useLocalSearchParams, useRouter } from 'expo-router';
import FigmaVideoCall from '../components/FigmaVideoCall';
import { useWebRTCCall } from '../hooks/useWebRTCCall';
import { socialV2Api } from '../services/infliqApi';
import { SafeAreaView } from 'react-native-safe-area-context';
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
  const [blockedPeers, setBlockedPeers] = useState<Set<string>>(new Set());

  useEffect(() => {
    socialV2Api
      .getBlocked()
      .then((res: any) => {
        const arr = res?.users || res?.blocked || (Array.isArray(res) ? res : []);
        if (Array.isArray(arr)) {
          const set = new Set<string>();
          for (const u of arr) {
            if (u?.id) set.add(String(u.id).toLowerCase());
            if (u?.username) set.add(String(u.username).toLowerCase());
            if (u?.name) set.add(String(u.name).toLowerCase());
          }
          setBlockedPeers(set);
        }
      })
      .catch(() => {});
  }, []);

  // Active call state + WebRTC
  const [activeCall, setActiveCall] = useState<{ peer: string; type: 'voice' | 'video' } | null>(
    params.peer ? { peer: params.peer, type: params.mode === 'voice' ? 'voice' : 'video' } : null
  );
  const [seconds, setSeconds] = useState(0);
  const {
    RTCViewComponent,
    localStream,
    remoteStream,
    statusText,
    muted,
    startWebRTCCall,
    endWebRTCCall,
    toggleMute,
    switchCamera,
  } = useWebRTCCall();

  useEffect(() => {
    if (params.peer) {
      startWebRTCCall(params.peer, params.mode === 'voice' ? 'voice' : 'video');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!activeCall) {
      setSeconds(0);
      return;
    }
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [activeCall]);

  const startCall = async (peer: string, type: 'voice' | 'video') => {
    if (blockedPeers.has(peer.trim().toLowerCase())) {
      Alert.alert('User Blocked', `You have blocked ${peer}. Unblock them in Friends & Social settings to place a call.`);
      return;
    }
    if (Platform.OS === 'android') {
      try {
        const perms =
          type === 'video'
            ? [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO, PermissionsAndroid.PERMISSIONS.CAMERA]
            : [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];
        const results = await PermissionsAndroid.requestMultiple(perms);
        const denied = perms.some((p) => results[p] !== PermissionsAndroid.RESULTS.GRANTED);
        if (denied) {
          Alert.alert(
            'Permission Required',
            `${type === 'video' ? 'Camera and microphone' : 'Microphone'} access was denied. You can continue using INFLIQ without placing calls.`,
          );
          return;
        }
      } catch {
        return;
      }
    }
    setSeconds(0);
    setActiveCall({ peer, type });
    startWebRTCCall(peer, type);
  };

  const endCall = () => {
    endWebRTCCall();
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
          <Ionicons name={backIcon} size={22} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={[styles.title, { color: theme.colors.textPrimary }]}>Calls</Text>
          <View style={{ backgroundColor: '#F3E8FF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 }}>
            <Text style={{ color: '#5F03FF', fontSize: 10, fontWeight: '700' }}>Coming Soon</Text>
          </View>
        </View>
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
      <Modal visible={Boolean(activeCall)} animationType="fade" transparent={false} statusBarTranslucent navigationBarTranslucent>
        {activeCall ? (
          <FigmaVideoCall
            peer={activeCall.peer}
            type={activeCall.type}
            timer={formatTimer(seconds)}
            statusText={statusText}
            muted={muted}
            localStream={localStream}
            remoteStream={remoteStream}
            RTCViewComponent={RTCViewComponent}
            onToggleMute={toggleMute}
            onSwitchCamera={switchCamera}
            onEnd={endCall}
            onBack={endCall}
          />
        ) : null}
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

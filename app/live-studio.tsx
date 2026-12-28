import React, { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { authApi, paymentApi } from '../services/api';
import { InfliqButton, InfliqInput } from '../components/ui/InfliqAuthPrimitives';

interface LiveComment {
  id: string;
  user: string;
  text: string;
}

const LIVE_STREAMS = [
  { id: 'live-1', host: 'Aarav Sharma', handle: '@aarav_creates', title: 'Building My Studio Setup Live', viewers: 1420, category: 'Tech' },
  { id: 'live-2', host: 'Maya Lin', handle: '@mayalin.studio', title: 'Midnight Acoustic Jam Session', viewers: 865, category: 'Music' },
  { id: 'live-3', host: 'INFLIQ Official', handle: '@infliq_official', title: 'Creator Q&A & Launch Walkthrough', viewers: 3210, category: 'Community' },
];

export default function LiveStreamingScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ mode?: string }>();

  const [mode, setMode] = useState<'watch' | 'broadcast'>(
    params.mode === 'broadcast' || params.mode === 'go-live' ? 'broadcast' : 'watch',
  );
  const [selectedStream, setSelectedStream] = useState(LIVE_STREAMS[0]);
  const [hearts, setHearts] = useState(128);
  const [commentText, setCommentText] = useState('');
  const [comments, setComments] = useState<LiveComment[]>([
    { id: 'lc1', user: 'rohan_beats', text: 'Audio quality is super crisp! 🔥' },
    { id: 'lc2', user: 'priya.k', text: 'Hello from Hyderabad!' },
  ]);

  // Broadcast state
  const [streamTitle, setStreamTitle] = useState('');
  const [streamCategory, setStreamCategory] = useState('Community');
  const [isLive, setIsLive] = useState(false);
  const [liveSeconds, setLiveSeconds] = useState(0);

  useEffect(() => {
    if (!isLive) {
      setLiveSeconds(0);
      return;
    }
    const id = setInterval(() => setLiveSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [isLive]);

  const sendComment = () => {
    const trimmed = commentText.trim();
    if (!trimmed) return;
    setComments((prev) => [...prev, { id: `lc-${Date.now()}`, user: 'you', text: trimmed }]);
    setCommentText('');
  };

  const handleTipCreator = async () => {
    try {
      const me = await authApi.getMe().catch(() => null);
      const res = await paymentApi.createOrder({
        amountMinor: 4900,
        purpose: 'creator_tip',
        firstname: me?.user?.name || 'INFLIQ Fan',
        email: me?.user?.email || 'fan@infliq.com',
        phone: me?.user?.phone || '9999999999',
      });
      if (res.checkout?.paymentUrl) {
        Alert.alert('Support Creator (₹49)', `Send a tip to ${selectedStream.host} via Easebuzz?`, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Pay Now', onPress: () => Linking.openURL(res.checkout.paymentUrl).catch(() => {}) },
        ]);
      }
    } catch (err) {
      Alert.alert('Tip Error', err instanceof Error ? err.message : 'Could not start Easebuzz checkout');
    }
  };

  const toggleBroadcast = () => {
    if (!isLive && !streamTitle.trim()) {
      Alert.alert('Stream Title', 'Enter a title before going live.');
      return;
    }
    const next = !isLive;
    setIsLive(next);
    if (next) {
      router.push('/live' as never);
    }
  };

  const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <View style={[styles.safe, { backgroundColor: theme.colors.surfaceDefault, paddingTop: Math.max(insets.top, 28) + 6, paddingBottom: insets.bottom }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: theme.colors.borderSubtle }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <View style={[styles.segmented, { backgroundColor: theme.colors.surfaceSubtle }]}>
          {(['watch', 'broadcast'] as const).map((m) => (
            <TouchableOpacity
              key={m}
              onPress={() => setMode(m)}
              style={[
                styles.segBtn,
                mode === m && { backgroundColor: theme.colors.primary },
              ]}
            >
              <Text style={{ color: mode === m ? '#FFF' : theme.colors.textSecondary, fontSize: 12, fontWeight: '700' }}>
                {m === 'watch' ? 'Watch Live' : 'Go Live'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={{ width: 36 }} />
      </View>

      {mode === 'watch' ? (
        <View style={{ flex: 1 }}>
          {/* Stream Switcher */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ maxHeight: 54 }}
            contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 8, gap: 8 }}
          >
            {LIVE_STREAMS.map((s) => {
              const active = selectedStream.id === s.id;
              return (
                <TouchableOpacity
                  key={s.id}
                  onPress={() => setSelectedStream(s)}
                  style={[
                    styles.streamPill,
                    {
                      backgroundColor: active ? theme.colors.primary : theme.colors.surfaceSubtle,
                      borderColor: active ? theme.colors.primary : theme.colors.borderDefault,
                    },
                  ]}
                >
                  <View style={styles.redDot} />
                  <Text style={{ color: active ? '#FFF' : theme.colors.textPrimary, fontSize: 12, fontWeight: '600' }}>
                    {s.host}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Main Live Stage */}
          <LinearGradient colors={theme.colors.heroGradient} style={styles.stage}>
            <View style={styles.stageTop}>
              <View style={styles.liveBadge}>
                <View style={styles.redDot} />
                <Text style={styles.liveBadgeText}>LIVE · {selectedStream.viewers}</Text>
              </View>
              <TouchableOpacity onPress={handleTipCreator} style={styles.tipBtn}>
                <Ionicons name="gift-outline" size={15} color="#101828" />
                <Text style={{ color: '#101828', fontSize: 12, fontWeight: '800' }}>Tip ₹49</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.stageCenter}>
              <Ionicons name="radio" size={48} color="rgba(255,255,255,0.85)" />
              <Text style={styles.stageTitle}>{selectedStream.title}</Text>
              <Text style={styles.stageHost}>{selectedStream.host} · {selectedStream.handle}</Text>
            </View>

            {/* Live Chat Overlay */}
            <View style={styles.chatBox}>
              <FlatList
                data={comments}
                keyExtractor={(item) => item.id}
                style={{ maxHeight: 150 }}
                renderItem={({ item }) => (
                  <View style={styles.chatLine}>
                    <Text style={styles.chatUser}>@{item.user}</Text>
                    <Text style={styles.chatMsg}>{item.text}</Text>
                  </View>
                )}
              />
              <View style={styles.chatInputRow}>
                <TextInput
                  value={commentText}
                  onChangeText={setCommentText}
                  onSubmitEditing={sendComment}
                  placeholder="Say something live..."
                  placeholderTextColor="rgba(255,255,255,0.65)"
                  style={styles.chatInput}
                />
                <TouchableOpacity onPress={sendComment} style={styles.chatSend}>
                  <Ionicons name="send" size={16} color="#FFFFFF" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setHearts((h) => h + 1)} style={styles.heartBtn}>
                  <Ionicons name="heart" size={18} color="#FFFFFF" />
                  <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700' }}>{hearts}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </LinearGradient>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
          <LinearGradient colors={theme.colors.brandGradient} style={styles.previewBox}>
            <View style={styles.liveBadge}>
              <View style={[styles.redDot, { backgroundColor: isLive ? '#F04438' : '#EAFF00' }]} />
              <Text style={styles.liveBadgeText}>
                {isLive ? `ON AIR · ${fmt(liveSeconds)}` : 'STUDIO PREVIEW'}
              </Text>
            </View>
            <Ionicons name={isLive ? 'radio' : 'videocam-outline'} size={52} color="#FFFFFF" />
            <Text style={styles.stageTitle}>{streamTitle || 'Your Live Stream Title'}</Text>
            <Text style={styles.stageHost}>{streamCategory} · 1080p HLS Ready</Text>
          </LinearGradient>

          <InfliqInput
            label="Stream Title"
            value={streamTitle}
            onChangeText={setStreamTitle}
            placeholder="e.g., Live Q&A with my community"
          />

          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '600', color: theme.colors.textSecondary }}>Category</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {['Community', 'Tech', 'Music', 'Gaming', 'Fitness', 'Education'].map((cat) => (
                <TouchableOpacity
                  key={cat}
                  onPress={() => setStreamCategory(cat)}
                  style={[
                    styles.catChip,
                    {
                      backgroundColor: streamCategory === cat ? theme.colors.primary : theme.colors.surfaceSubtle,
                      borderColor: streamCategory === cat ? theme.colors.primary : theme.colors.borderDefault,
                    },
                  ]}
                >
                  <Text style={{ color: streamCategory === cat ? '#FFF' : theme.colors.textPrimary, fontSize: 12, fontWeight: '600' }}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <InfliqButton
            title={isLive ? 'End Live Broadcast' : 'Start Live Broadcast'}
            onPress={toggleBroadcast}
            style={isLive ? { backgroundColor: theme.colors.danger } : undefined}
          />
        </ScrollView>
      )}
    </View>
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
  iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  segmented: { flexDirection: 'row', borderRadius: 10, padding: 3 },
  segBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8 },
  streamPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  redDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#F04438' },
  stage: {
    flex: 1,
    margin: 12,
    borderRadius: 24,
    padding: 16,
    justifyContent: 'space-between',
  },
  stageTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.42)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  liveBadgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  tipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EAFF00',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  stageCenter: { alignItems: 'center', gap: 8, paddingHorizontal: 16 },
  stageTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', textAlign: 'center' },
  stageHost: { color: 'rgba(255,255,255,0.8)', fontSize: 13 },
  chatBox: { gap: 8 },
  chatLine: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    marginBottom: 6,
  },
  chatUser: { color: '#EAFF00', fontWeight: '700', fontSize: 12 },
  chatMsg: { color: '#FFFFFF', fontSize: 12, flex: 1 },
  chatInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chatInput: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.35)',
    paddingHorizontal: 14,
    color: '#FFFFFF',
    fontSize: 13,
  },
  chatSend: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#5F03FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 38,
    paddingHorizontal: 10,
    borderRadius: 19,
    backgroundColor: '#F04438',
  },
  previewBox: {
    height: 240,
    borderRadius: 20,
    padding: 18,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  catChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
});

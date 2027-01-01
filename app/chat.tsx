import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CommunitiesView } from '../components/chat/CommunitiesView';
import { ReportModal } from '../components/safety/ReportModal';
import { showInfliqToast } from '../components/ui/InfliqToast';
import { socialV2Api } from '../services/infliqApi';
import SocketService, { ConnectionState, SocketEvent } from '../services/socketService';
import { authFonts, fx, infliqFonts } from '../theme';

/* Messages — Figma 4:23715 ("Chat"). Numbers are Figma px (430 × 932 frame). */

const A = {
  back: require('../assets/figma/chat/back.svg'),
  more: require('../assets/figma/chat/more.svg'),
  search: require('../assets/figma/chat/search.svg'),
  filter: require('../assets/figma/chat/filter.svg'),
  dotRow: require('../assets/figma/chat/dot-row.svg'),
  dotStory: require('../assets/figma/chat/dot-story.svg'),
};

const STORIES = [
  ['Liam', require('../assets/figma/chat/story-1.png')],
  ['Ava', require('../assets/figma/chat/story-2.png')],
  ['Noah', require('../assets/figma/chat/story-3.png')],
  ['Satya', require('../assets/figma/chat/story-4.png')],
  ['Mason', require('../assets/figma/chat/story-5.png')],
  ['Isabella', require('../assets/figma/chat/story-6.png')],
  ['Ethan', require('../assets/figma/chat/story-7.png')],
  ['Mia', require('../assets/figma/chat/story-8.png')],
  ['Lucas', require('../assets/figma/chat/story-9.png')],
  ['Olivia', require('../assets/figma/chat/story-10.png')],
  ['James', require('../assets/figma/chat/story-11.png')],
  ['Charle', require('../assets/figma/chat/story-12.png')],
  ['Benjamin', require('../assets/figma/chat/story-13.png')],
] as const;

const PREVIEW = 'Check out my portfolio at https://www.';

const CHATS = [
  ['c1', 'Max', require('../assets/figma/chat/row-max.png')],
  ['c2', 'Liam', require('../assets/figma/chat/row-liam.png')],
  ['c3', 'Ethan', require('../assets/figma/chat/row-ethan.png')],
  ['c4', 'Noah', require('../assets/figma/chat/row-noah.png')],
  ['c5', 'Aiden', require('../assets/figma/chat/row-aiden.png')],
  ['c6', 'Lucas', require('../assets/figma/chat/row-lucas.png')],
  ['c7', 'Mason', require('../assets/figma/chat/row-mason.png')],
  ['c8', 'Logan', require('../assets/figma/chat/row-logan.png')],
  ['c9', 'James', require('../assets/figma/chat/row-james.png')],
  ['c10', 'Jackson', require('../assets/figma/chat/row-jackson.png')],
  ['c11', 'Henry', require('../assets/figma/chat/row-henry.png')],
  ['c12', 'Sebastian', require('../assets/figma/chat/row-sebastian.png')],
].map(([id, name, avatar]) => ({ id: id as string, name: name as string, avatar: avatar as number }));

const HEADER_Y = 35;
const LIST_TOP = 334;

export default function ChatInboxScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<'messages' | 'communities'>('messages');
  const [query, setQuery] = useState('');
  const [latestByChat, setLatestByChat] = useState<Record<string, string>>({});
  const [blockedIds, setBlockedIds] = useState<Record<string, boolean>>({});
  const [reportChat, setReportChat] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    socialV2Api
      .getBlocked()
      .then((res: any) => {
        const arr = res?.users || res?.blocked || (Array.isArray(res) ? res : []);
        if (Array.isArray(arr)) {
          const map: Record<string, boolean> = {};
          for (const u of arr) {
            const uid = String(u?.id || u?.userId || u?.blockedUserId || '');
            if (uid) map[uid] = true;
          }
          setBlockedIds(map);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const socket = SocketService.getInstance();
    if (socket.getConnectionState() !== ConnectionState.CONNECTED) {
      socket.initialize().catch(() => {});
    }
    const unsub = socket.on(SocketEvent.NEW_MESSAGE, (data: any) => {
      if (data?.chatId && (data?.text || data?.message)) {
        setLatestByChat((prev) => ({ ...prev, [data.chatId]: data.text || data.message }));
      }
    });
    return () => unsub();
  }, []);
  const shift = Math.max(insets.top, fx(HEADER_Y)) - fx(HEADER_Y);
  const y = (fy: number) => shift + fx(fy);

  const filtered = useMemo(() => {
    const visible = CHATS.filter((c) => !blockedIds[c.id]);
    const q = query.trim().toLowerCase();
    return q ? visible.filter((c) => c.name.toLowerCase().includes(q) || PREVIEW.toLowerCase().includes(q)) : visible;
  }, [query, blockedIds]);

  const handleChatOptions = (c: { id: string; name: string }) => {
    Alert.alert(c.name, 'Safety options for this conversation', [
      { text: 'Report Chat', onPress: () => setReportChat(c) },
      {
        text: 'Block User',
        style: 'destructive',
        onPress: () => {
          setBlockedIds((prev) => ({ ...prev, [c.id]: true }));
          socialV2Api.blockUser(c.id).catch(() => {});
          showInfliqToast({ title: 'User Blocked', message: `${c.name} has been blocked from messaging and calling you.`, kind: 'info' });
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const openRoom = (id: string, name: string) =>
    router.push(`/chat/${id}?name=${encodeURIComponent(name)}&username=${name.toLowerCase()}&online=1` as never);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <LinearGradient
        colors={['#E4E4E4', 'rgba(255,255,255,0)']}
        locations={[0.30978, 0.93857]}
        style={[styles.fade, { top: y(-107), height: fx(370) }]}
      />

      {/* Header */}
      <Text style={[styles.title, { top: y(47) }]}>
        {activeTab === 'messages' ? 'Messages' : 'Communities'}
      </Text>
      <Pressable onPress={() => router.back()} style={{ position: 'absolute', left: fx(24), top: y(35) }} accessibilityLabel="Back">
        <Image source={A.back} style={{ width: fx(48), height: fx(48) }} />
      </Pressable>
      <Pressable
        onPress={() => router.push('/calls' as never)}
        style={{ position: 'absolute', left: fx(359.67), top: y(35) }}
        accessibilityLabel="More"
      >
        <Image source={A.more} style={{ width: fx(48), height: fx(48) }} />
      </Pressable>

      {/* Messages / Communities Switcher */}
      <View style={[styles.sectionTabs, { top: y(98) }]}>
        <Pressable
          onPress={() => setActiveTab('messages')}
          style={[styles.sectionTab, activeTab === 'messages' && styles.sectionTabActive]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(6) }}>
            <Text style={[styles.sectionTabText, activeTab === 'messages' && styles.sectionTabTextActive]}>
              Messages
            </Text>
            <View style={{ backgroundColor: '#F3E8FF', paddingHorizontal: fx(6), paddingVertical: fx(2), borderRadius: fx(8) }}>
              <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(9.5), color: '#5F03FF' }}>
                Coming Soon
              </Text>
            </View>
          </View>
        </Pressable>
        <Pressable
          onPress={() => setActiveTab('communities')}
          style={[styles.sectionTab, activeTab === 'communities' && styles.sectionTabActive]}
        >
          <Text style={[styles.sectionTabText, activeTab === 'communities' && styles.sectionTabTextActive]}>
            Communities
          </Text>
        </Pressable>
      </View>

      {activeTab === 'messages' ? (
        <>
          {/* Search input: x23 y156, 384 × 55 */}
          <View style={[styles.input, { top: y(156) }]}>
            <Image source={A.search} style={{ width: fx(24), height: fx(24) }} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search"
              placeholderTextColor="#667085"
              style={styles.inputText}
            />
            <View style={{ width: fx(24), height: fx(24) }}>
              <Image source={A.filter} style={{ position: 'absolute', left: fx(3), top: fx(6), width: fx(18), height: fx(11) }} />
            </View>
          </View>

          {/* Active people: x23 y228 */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ position: 'absolute', left: fx(23), right: 0, top: y(228), height: fx(75) }}
            contentContainerStyle={{ width: fx(82 * STORIES.length) }}
          >
            {STORIES.map(([name, avatar], i) => (
              <Pressable key={name} onPress={() => openRoom(`s${i}`, name)} style={{ position: 'absolute', left: fx(82 * i), top: 0, width: fx(57), height: fx(75) }}>
                <Image source={avatar} style={[styles.storyAvatar]} contentFit="cover" />
                <Image source={A.dotStory} style={{ position: 'absolute', left: fx(41), top: fx(36), width: fx(16), height: fx(16) }} />
                <Text style={styles.storyName} numberOfLines={1}>{name}</Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Conversations: x24 y334 */}
          <ScrollView
            style={{ position: 'absolute', left: fx(24), width: fx(383), top: y(LIST_TOP), bottom: 0 }}
            contentContainerStyle={{ height: fx(75 * filtered.length) + insets.bottom + fx(24) }}
            showsVerticalScrollIndicator={false}
          >
            {filtered.map((c, i) => (
              <Pressable
                key={c.id}
                onPress={() => openRoom(c.id, c.name)}
                onLongPress={() => handleChatOptions(c)}
                style={{ position: 'absolute', left: 0, right: 0, top: fx(75 * i), height: fx(55) }}
              >
                <Image source={c.avatar} style={styles.rowAvatar} contentFit="cover" />
                <Image source={A.dotRow} style={{ position: 'absolute', left: fx(40.81), top: fx(39.03), width: fx(14.19), height: fx(14.19) }} />
                <Text style={styles.rowName}>{c.name}</Text>
                <Text style={styles.rowPreview} numberOfLines={1}>{latestByChat[c.id] ?? PREVIEW}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </>
      ) : (
        <View style={{ position: 'absolute', left: 0, right: 0, top: y(156), bottom: 0 }}>
          <CommunitiesView />
        </View>
      )}
      <ReportModal
        visible={!!reportChat}
        targetType="chat"
        targetId={reportChat?.id || ''}
        targetLabel={reportChat ? `chat with ${reportChat.name}` : 'chat'}
        onClose={() => setReportChat(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  sectionTabs: {
    position: 'absolute',
    left: fx(23),
    width: fx(384),
    height: fx(42),
    flexDirection: 'row',
    backgroundColor: '#F2F4F7',
    borderRadius: fx(12),
    padding: fx(4),
    gap: fx(4),
  },
  sectionTab: {
    flex: 1,
    borderRadius: fx(9),
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#101828',
    shadowOpacity: 0.08,
    shadowRadius: fx(3),
    shadowOffset: { width: 0, height: fx(1) },
    elevation: 2,
  },
  sectionTabText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(14),
    color: '#667085',
  },
  sectionTabTextActive: {
    color: '#5F03FF',
  },
  fade: { position: 'absolute', left: 0, width: fx(430), opacity: 0.9 },
  title: {
    position: 'absolute',
    left: 0,
    width: fx(425),
    textAlign: 'center',
    fontFamily: infliqFonts.bold,
    fontSize: fx(20),
    lineHeight: fx(24),
    color: '#000000',
  },
  input: {
    position: 'absolute',
    left: fx(23),
    width: fx(384),
    height: fx(55),
    borderRadius: fx(15),
    borderWidth: 1,
    borderColor: '#D0D5DD',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: fx(14),
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(8),
    shadowColor: '#101828',
    shadowOpacity: 0.05,
    shadowRadius: fx(2),
    shadowOffset: { width: 0, height: fx(1) },
    elevation: 1,
  },
  inputText: {
    flex: 1,
    padding: 0,
    fontFamily: authFonts.regular,
    fontSize: fx(16),
    lineHeight: fx(24),
    color: '#101828',
  },
  storyAvatar: { position: 'absolute', left: fx(1), top: 0, width: fx(55), height: fx(55), borderRadius: fx(27.5) },
  storyName: {
    position: 'absolute',
    left: 0,
    width: fx(57),
    top: fx(54.5),
    textAlign: 'center',
    fontFamily: infliqFonts.medium,
    fontSize: fx(14),
    lineHeight: fx(24),
    color: '#000000',
  },
  rowAvatar: { position: 'absolute', left: 0, top: 0, width: fx(55), height: fx(55), borderRadius: fx(27.5) },
  rowName: {
    position: 'absolute',
    left: fx(73),
    top: fx(3.5),
    fontFamily: infliqFonts.bold,
    fontSize: fx(14),
    lineHeight: fx(24),
    color: '#000000',
  },
  rowPreview: {
    position: 'absolute',
    left: fx(73),
    top: fx(24),
    width: fx(310),
    fontFamily: infliqFonts.regular,
    fontSize: fx(14),
    lineHeight: fx(24),
    color: '#595959',
  },
});

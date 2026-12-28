import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useChatSocket } from '../../hooks/useChatSocket';
import { authFonts, fx, infliqFonts } from '../../theme';

/* Chat room — Figma "Feed/Chats/Onclick Chat" 4:24048. Numbers are Figma px (430 × 932).
   Figma draws the bubbles as empty grey shapes; here they carry the real message text. */

const A = {
  headerAvatar: require('../../assets/figma/chatroom/header-avatar.png'),
  peer: require('../../assets/figma/chatroom/peer-1.png'),
  me: require('../../assets/figma/chatroom/me.png'),
  back: require('../../assets/figma/chatroom/back.svg'),
  call: require('../../assets/figma/chatroom/call.svg'),
  video: require('../../assets/figma/chatroom/video.svg'),
  attach: require('../../assets/figma/chatroom/attach.svg'),
  send: require('../../assets/figma/chatroom/send.svg'),
  divider: require('../../assets/figma/chatroom/divider.svg'),
};

type Msg = { id: string; from: 'me' | 'peer'; text?: string; image?: string };

const SEED: Msg[] = [
  { id: 'm1', from: 'peer', text: 'Hey! 👋' },
  { id: 'm2', from: 'peer', text: 'Saw your latest post, loved it' },
  { id: 'm3', from: 'peer', text: 'Where was that photo taken?' },
  { id: 'm4', from: 'me', text: 'Thank you!' },
  { id: 'm5', from: 'me', text: 'Valley of Nature, last weekend' },
  { id: 'm6', from: 'peer', text: 'No way, it looks unreal' },
  { id: 'm7', from: 'peer', text: 'Are you going again soon?' },
  { id: 'm8', from: 'peer', text: 'I would love to join next time' },
  { id: 'm9', from: 'me', text: 'Yes, this Saturday' },
  { id: 'm10', from: 'me', text: "Let's plan it, I'll share details" },
];

const HEADER_Y = 51; // top of the header avatar
const CHAT_TOP = 187;
const BAR_TOP = 829; // input bar box

export default function ChatRoomScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string; name?: string }>();
  const chatId = String(params.id || 'c1');
  const peerName = params.name || 'Ethan';
  const [messages, setMessages] = useState<Msg[]>(SEED);
  const [draft, setDraft] = useState('');
  const listRef = useRef<FlatList<{ m: Msg; first: boolean; gapTop: number }>>(null);
  const { isLiveSocket, peerTyping, lastIncoming, emitTyping, sendSocketMessage } = useChatSocket(chatId, peerName);

  useEffect(() => {
    if (!lastIncoming || !lastIncoming.text) return;
    setMessages((prev) => {
      if (prev.some((m) => m.id === lastIncoming.id)) return prev;
      return [...prev, { id: lastIncoming.id, from: 'peer', text: lastIncoming.text }];
    });
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
  }, [lastIncoming]);

  // Figma shows 103 px of the input bar above the frame bottom; keep at least 70 px above the home indicator.
  const barH = Math.max(fx(932 - BAR_TOP), fx(70) + insets.bottom);
  const shift = Math.max(insets.top, fx(HEADER_Y) - fx(8)) - (fx(HEADER_Y) - fx(8));
  const y = (fy: number) => shift + fx(fy);

  const push = (m: Omit<Msg, 'id'>) => {
    setMessages((prev) => [...prev, { ...m, id: `msg-${Date.now()}` }]);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
  };

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    push({ from: 'me', text });
    emitTyping(false);
    sendSocketMessage(text);
    setDraft('');
  };

  const attach = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!res.canceled && res.assets[0]) push({ from: 'me', image: res.assets[0].uri });
  };

  // First message of a run shows the avatar; runs are separated by 24 (peer → me) or 18 (me → peer).
  const rows = useMemo(
    () =>
      messages.map((m, i) => {
        const prev = messages[i - 1];
        const first = !prev || prev.from !== m.from;
        const gapTop = i === 0 ? 0 : first ? (m.from === 'me' ? 24 : 18) : 11;
        return { m, first, gapTop };
      }),
    [messages],
  );

  const callTo = (mode: 'voice' | 'video') => router.push(`/calls?mode=${mode}&peer=${encodeURIComponent(peerName)}` as never);

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <StatusBar barStyle="dark-content" />

      {/* Header fade: 430 × 370 at y −107, #E4E4E4 30.98% → transparent 93.86%, 90% */}
      <LinearGradient
        colors={['#E4E4E4', 'rgba(255,255,255,0)']}
        locations={[0.30978, 0.93857]}
        style={{ position: 'absolute', left: 0, right: 0, top: y(-107) - shift, height: fx(370) + shift, opacity: 0.9 }}
      />

      <Pressable accessibilityLabel="Back" onPress={() => router.back()} style={[styles.abs, { left: fx(24), top: y(55) }]}>
        <Image source={A.back} style={styles.btn48} />
      </Pressable>
      <Image source={A.headerAvatar} style={{ position: 'absolute', left: fx(162), top: y(51), width: fx(55), height: fx(55), borderRadius: fx(27.5) }} />
      <Text numberOfLines={1} style={[styles.name, { left: fx(220), top: y(60) }]}>
        {peerName}
      </Text>
      <Text numberOfLines={1} style={[styles.statusText, { left: fx(220), top: y(84), color: peerTyping ? '#5F03FF' : '#12B76A' }]}>
        {peerTyping ? 'typing...' : isLiveSocket ? 'Online · Live' : 'Online'}
      </Text>
      <Pressable accessibilityLabel="Voice call" onPress={() => callTo('voice')} style={[styles.abs, { left: fx(299), top: y(55) }]}>
        <Image source={A.call} style={styles.btn48} />
      </Pressable>
      <Pressable accessibilityLabel="Video call" onPress={() => callTo('video')} style={[styles.abs, { left: fx(359), top: y(55) }]}>
        <Image source={A.video} style={styles.btn48} />
      </Pressable>

      <Image source={A.divider} style={{ position: 'absolute', left: 0, top: y(129) - 0.5, width: fx(430), height: 1 }} contentFit="fill" />

      {/* "Today" pill: 83 × 34 at (158, 138), #EFEFEF, radius 30 */}
      <View style={[styles.pill, { top: y(138) }]}>
        <Text style={styles.pillText}>Today</Text>
      </View>

      <FlatList
        ref={listRef}
        data={rows}
        keyExtractor={(r) => r.m.id}
        style={{ position: 'absolute', left: fx(22), width: fx(386), top: y(CHAT_TOP), bottom: barH }}
        contentContainerStyle={{ paddingBottom: fx(12) }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item: { m, first, gapTop } }) => {
          const mine = m.from === 'me';
          return (
            <View style={[styles.row, { marginTop: fx(gapTop), flexDirection: mine ? 'row-reverse' : 'row' }]}>
              <View style={styles.avatarSlot}>{first ? <Image source={mine ? A.me : A.peer} style={styles.avatar} /> : null}</View>
              <View style={[styles.bubble, mine ? styles.bubbleMe : styles.bubblePeer, m.image ? { padding: fx(4) } : null]}>
                {m.image ? (
                  <Image source={{ uri: m.image }} style={{ width: fx(200), height: fx(200), borderRadius: fx(12) }} />
                ) : (
                  <Text style={styles.msgText}>{m.text}</Text>
                )}
              </View>
            </View>
          );
        }}
      />

      {/* Input bar: 505 × 144 box at (−40, 829), #FEFEFE, border #D2D2D2, radius 15, shadow 0 4 4 rgba(0,0,0,.15) */}
      <View style={[styles.bar, { height: barH }]}>
        <Pressable accessibilityLabel="Attach" onPress={attach} style={{ position: 'absolute', left: fx(63.06), top: fx(22) }}>
          <Image source={A.attach} style={{ width: fx(44.35), height: fx(44) }} />
        </Pressable>
        <TextInput
          value={draft}
          onChangeText={(val) => {
            setDraft(val);
            emitTyping(val.trim().length > 0);
          }}
          placeholder="Type message"
          placeholderTextColor="rgba(0,0,0,0.4)"
          onSubmitEditing={send}
          returnKeyType="send"
          style={styles.input}
        />
        <Pressable accessibilityLabel="Send" onPress={send} style={styles.sendBtn}>
          <Image source={A.send} style={{ width: fx(24), height: fx(24) }} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F8F8F8' },
  abs: { position: 'absolute' },
  btn48: { width: fx(48), height: fx(48) },
  // Figma centres "Ethan" (47 wide) on x 243.5, i.e. it starts at x 220; DM Sans Bold 14.
  name: { position: 'absolute', width: fx(74), fontFamily: infliqFonts.bold, fontSize: fx(14), lineHeight: fx(22), color: '#000000' },
  statusText: { position: 'absolute', width: fx(74), fontFamily: infliqFonts.medium, fontSize: fx(11), lineHeight: fx(14) },
  pill: { position: 'absolute', left: fx(158), width: fx(83), height: fx(34), borderRadius: fx(30), backgroundColor: '#EFEFEF', alignItems: 'center', justifyContent: 'center' },
  pillText: { fontFamily: authFonts.regular, fontSize: fx(15), color: '#000000' },
  row: { alignItems: 'flex-start', gap: fx(9) },
  avatarSlot: { width: fx(44) },
  avatar: { width: fx(44), height: fx(44), borderRadius: fx(22) },
  // Bubbles: #D9D9D9 at 50%, min 44 high, radius 16 with the corner next to the avatar square.
  bubble: { minHeight: fx(44), maxWidth: fx(260), justifyContent: 'center', paddingHorizontal: fx(14), paddingVertical: fx(10), borderRadius: fx(16), backgroundColor: 'rgba(217,217,217,0.5)' },
  bubblePeer: { borderTopLeftRadius: 0 },
  bubbleMe: { borderTopRightRadius: 0, marginRight: fx(-2) },
  msgText: { fontFamily: infliqFonts.regular, fontSize: fx(14), lineHeight: fx(20), color: '#000000' },
  bar: {
    position: 'absolute',
    left: fx(-40),
    width: fx(505),
    bottom: 0,
    backgroundColor: '#FEFEFE',
    borderWidth: 1,
    borderColor: '#D2D2D2',
    borderTopLeftRadius: fx(15),
    borderTopRightRadius: fx(15),
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 6,
  },
  input: { position: 'absolute', left: fx(114.46), top: fx(22), width: fx(270), height: fx(44), paddingVertical: 0, fontFamily: infliqFonts.regular, fontSize: fx(14), color: '#000000' },
  sendBtn: { position: 'absolute', left: fx(398), top: fx(18), width: fx(49), height: fx(52), borderRadius: fx(10), backgroundColor: '#5F03FF', alignItems: 'center', justifyContent: 'center' },
});

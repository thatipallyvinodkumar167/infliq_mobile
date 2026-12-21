import React, { useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTheme } from '../../theme';

interface ChatMessage {
  id: string;
  sender: 'me' | 'peer';
  text: string;
  time: string;
  reaction?: string;
}

export default function ChatRoomScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; name?: string; username?: string; online?: string }>();

  const peerName = params.name || 'INFLIQ Creator';
  const peerUsername = params.username || 'creator';
  const isOnline = params.online === '1';

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'm1',
      sender: 'peer',
      text: `Hey! Welcome to the chat with ${peerName}.`,
      time: '10:02 AM',
    },
    {
      id: 'm2',
      sender: 'me',
      text: 'Awesome! Excited to collaborate on INFLIQ 🚀',
      time: '10:03 AM',
    },
  ]);
  const [draft, setDraft] = useState('');
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const sendMessage = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    const now = new Date();
    const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setMessages((prev) => [
      ...prev,
      { id: `msg-${Date.now()}`, sender: 'me', text: trimmed, time },
    ]);
    setDraft('');
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
  };

  const toggleReaction = (msgId: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, reaction: m.reaction ? undefined : '❤️' } : m))
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.surfaceDefault }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: theme.colors.borderSubtle }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.colors.textPrimary} />
        </TouchableOpacity>

        <View style={[styles.avatar, { backgroundColor: theme.colors.primary }]}>
          <Text style={styles.initial}>{peerName.charAt(0).toUpperCase()}</Text>
        </View>

        <View style={{ flex: 1 }}>
          <Text style={[styles.peerName, { color: theme.colors.textPrimary }]} numberOfLines={1}>
            {peerName}
          </Text>
          <Text style={{ color: isOnline ? theme.colors.success : theme.colors.textSecondary, fontSize: 12 }}>
            {isOnline ? 'Active now' : `@${peerUsername}`}
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => router.push(`/calls?mode=voice&peer=${encodeURIComponent(peerName)}` as never)}
          style={styles.iconBtn}
        >
          <Ionicons name="call-outline" size={20} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => router.push(`/calls?mode=video&peer=${encodeURIComponent(peerName)}` as never)}
          style={styles.iconBtn}
        >
          <Ionicons name="videocam-outline" size={22} color={theme.colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={10}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, gap: 10 }}
          renderItem={({ item }) => {
            const isMe = item.sender === 'me';
            return (
              <TouchableOpacity
                activeOpacity={0.9}
                onLongPress={() => toggleReaction(item.id)}
                style={[styles.bubbleWrap, isMe ? styles.bubbleRight : styles.bubbleLeft]}
              >
                <View
                  style={[
                    styles.bubble,
                    isMe
                      ? { backgroundColor: theme.colors.primary, borderBottomRightRadius: 4 }
                      : {
                          backgroundColor: theme.colors.surfaceCard,
                          borderColor: theme.colors.borderSubtle,
                          borderWidth: 1,
                          borderBottomLeftRadius: 4,
                        },
                  ]}
                >
                  <Text style={{ color: isMe ? '#FFFFFF' : theme.colors.textPrimary, fontSize: 15, lineHeight: 21 }}>
                    {item.text}
                  </Text>
                  <View style={styles.metaRow}>
                    <Text style={{ color: isMe ? 'rgba(255,255,255,0.75)' : theme.colors.textMuted, fontSize: 10 }}>
                      {item.time}
                    </Text>
                    {isMe ? (
                      <Ionicons name="checkmark-done" size={14} color="rgba(255,255,255,0.85)" />
                    ) : null}
                  </View>
                </View>
                {item.reaction ? <Text style={styles.reactionPill}>{item.reaction}</Text> : null}
              </TouchableOpacity>
            );
          }}
        />

        {/* Composer */}
        <View
          style={[
            styles.composer,
            { backgroundColor: theme.colors.surfaceCard, borderTopColor: theme.colors.borderSubtle },
          ]}
        >
          <TouchableOpacity
            onPress={() => setDraft((d) => `${d}${d ? ' ' : ''}🔥`)}
            style={styles.iconBtn}
          >
            <Ionicons name="happy-outline" size={22} color={theme.colors.textSecondary} />
          </TouchableOpacity>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Message..."
            placeholderTextColor={theme.colors.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: theme.colors.surfaceSubtle,
                color: theme.colors.textPrimary,
                borderColor: theme.colors.borderDefault,
              },
            ]}
            onSubmitEditing={sendMessage}
            returnKeyType="send"
          />
          <TouchableOpacity
            onPress={sendMessage}
            style={[styles.sendBtn, { backgroundColor: theme.colors.primary }]}
          >
            <Ionicons name="send" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  peerName: { fontSize: 15, fontWeight: '700' },
  bubbleWrap: { maxWidth: '80%' },
  bubbleLeft: { alignSelf: 'flex-start' },
  bubbleRight: { alignSelf: 'flex-end' },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    gap: 4,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  reactionPill: { fontSize: 14, marginTop: -6, marginLeft: 8 },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 110,
    borderRadius: 21,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

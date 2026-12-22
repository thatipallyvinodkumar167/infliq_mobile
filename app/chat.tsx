import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ChevronLeft, ListFilter, MoreVertical, Search } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme';

const ACTIVE_USERS = [
  { id: 'u1', name: 'Liam', avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=140&q=80' },
  { id: 'u2', name: 'Ava', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=140&q=80' },
  { id: 'u3', name: 'Noah', avatar: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=140&q=80' },
  { id: 'u4', name: 'Satva', avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=140&q=80' },
  { id: 'u5', name: 'Mason', avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=140&q=80' },
];

const CHATS = [
  { id: 'c1', name: 'Max', preview: 'Check out my portfolio at https://www.', avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=140&q=80' },
  { id: 'c2', name: 'Liam', preview: 'Check out my portfolio at https://www.', avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=140&q=80' },
  { id: 'c3', name: 'Ethan', preview: 'Check out my portfolio at https://www.', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=140&q=80' },
  { id: 'c4', name: 'Noah', preview: 'Check out my portfolio at https://www.', avatar: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=140&q=80' },
  { id: 'c5', name: 'Aiden', preview: 'Check out my portfolio at https://www.', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=140&q=80' },
  { id: 'c6', name: 'Lucas', preview: 'Check out my portfolio at https://www.', avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=140&q=80' },
  { id: 'c7', name: 'Mason', preview: 'Check out my portfolio at https://www.', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=140&q=80' },
];

// Exact match for Figma 4:23715 (Chat / Messages)
export default function ChatInboxScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    if (!query.trim()) return CHATS;
    const q = query.toLowerCase();
    return CHATS.filter((c) => c.name.toLowerCase().includes(q) || c.preview.toLowerCase().includes(q));
  }, [query]);

  const openRoom = (id: string, name: string) => {
    router.push(`/chat/${id}?name=${encodeURIComponent(name)}&username=${name.toLowerCase()}&online=1` as never);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.surfaceDefault }]} edges={['top']}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      {/* Header: Back circle | Messages | ⋮ circle */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.circleBtn, { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.12)' : '#E5E7EB' }]}
        >
          <ChevronLeft size={20} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.colors.textPrimary }]}>Messages</Text>
        <TouchableOpacity
          onPress={() => router.push('/calls' as never)}
          style={[styles.circleBtn, { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.12)' : '#E5E7EB' }]}
        >
          <MoreVertical size={19} color={theme.colors.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Rounded Search Input with Filter Icon */}
      <View style={styles.searchWrap}>
        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: theme.colors.surfaceCard,
              borderColor: theme.colors.borderDefault,
            },
          ]}
        >
          <Search size={19} color={theme.colors.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search"
            placeholderTextColor={theme.colors.textSecondary}
            style={[styles.searchInput, { color: theme.colors.textPrimary }]}
          />
          <ListFilter size={19} color={theme.colors.textPrimary} />
        </View>
      </View>

      {/* Active Online Avatars Strip */}
      <View style={styles.activeStrip}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.activeRow}>
          {ACTIVE_USERS.map((u) => (
            <TouchableOpacity key={u.id} onPress={() => openRoom(u.id, u.name)} style={styles.activeItem}>
              <View style={styles.avatarWrap}>
                <Image source={{ uri: u.avatar }} style={styles.activeAvatar} />
                <View style={[styles.greenDot, { borderColor: theme.colors.surfaceDefault }]} />
              </View>
              <Text style={[styles.activeName, { color: theme.colors.textPrimary }]}>{u.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Messages List */}
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 32 }}
        renderItem={({ item }) => (
          <TouchableOpacity onPress={() => openRoom(item.id, item.name)} style={styles.chatRow}>
            <View style={styles.avatarWrap}>
              <Image source={{ uri: item.avatar }} style={styles.chatAvatar} />
              <View style={[styles.greenDotSmall, { borderColor: theme.colors.surfaceDefault }]} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.chatName, { color: theme.colors.textPrimary }]}>{item.name}</Text>
              <Text style={[styles.chatPreview, { color: theme.colors.textSecondary }]} numberOfLines={1}>
                {item.preview}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 18, fontWeight: '700' },
  searchWrap: { paddingHorizontal: 18, paddingTop: 6 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 50,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  searchInput: { flex: 1, fontSize: 15 },
  activeStrip: { paddingTop: 18, paddingBottom: 8 },
  activeRow: { paddingHorizontal: 18, gap: 18 },
  activeItem: { alignItems: 'center', gap: 6 },
  avatarWrap: { position: 'relative' },
  activeAvatar: { width: 58, height: 58, borderRadius: 29 },
  greenDot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#22C55E',
    borderWidth: 2,
  },
  greenDotSmall: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: '#22C55E',
    borderWidth: 2,
  },
  activeName: { fontSize: 13, fontWeight: '500' },
  chatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
  },
  chatAvatar: { width: 52, height: 52, borderRadius: 26 },
  chatName: { fontSize: 15, fontWeight: '700' },
  chatPreview: { fontSize: 13, marginTop: 2 },
});

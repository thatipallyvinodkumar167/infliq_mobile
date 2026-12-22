import React, { useState } from 'react';
import {
  Dimensions,
  FlatList,
  Image,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  BadgeCheck,
  CornerUpLeft,
  Forward,
  Heart,
  MessageCircle,
  MessageSquare,
  MoreVertical,
  Plus,
  Repeat2,
  Search,
  Send,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../theme';

const { width: SCREEN_W } = Dimensions.get('window');

const STORIES = [
  { id: 's1', name: 'Rizwana', img: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=360&q=80', avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=120&q=80' },
  { id: 's2', name: 'Aarav', img: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=360&q=80', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&q=80' },
  { id: 's3', name: 'Maya', img: 'https://images.unsplash.com/photo-1518531933037-91b2f5f229cc?w=360&q=80', avatar: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=120&q=80' },
];

const FEED_POSTS = [
  {
    id: 'fp1',
    author: 'Rizwana',
    verified: true,
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=120&q=80',
    image: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?w=900&q=80',
    likes: 3100,
    comments: 256,
    reposts: 32,
  },
  {
    id: 'fp2',
    author: 'John Doe',
    verified: true,
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&q=80',
    image: 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=900&q=80',
    likes: 1840,
    comments: 112,
    reposts: 19,
  },
];

const INITIAL_COMMENTS = [
  { id: 'c1', user: 'CoolCat123', time: '1h', text: 'Nice post!', likes: '3.1 K', replies: '789', avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=120&q=80' },
  { id: 'c2', user: 'GamerGirl456', time: '1h', text: 'Great insights!', likes: '3.1 K', replies: '890', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&q=80' },
  { id: 'c3', user: 'TechieTom', time: '1h', text: 'Interesting perspective!', likes: '3.1 K', replies: '901', avatar: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=120&q=80' },
  { id: 'c4', user: 'NatureLover88', time: '1h', text: 'I love this!', likes: '3.1 K', replies: '234', avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=120&q=80' },
  { id: 'c5', user: 'FoodieFan99', time: '1h', text: 'So delicious!', likes: '3.1 K', replies: '345', avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=120&q=80' },
  { id: 'c6', user: 'TravelBug77', time: '1h', text: 'Amazing journey!', likes: '3.1 K', replies: '456', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120&q=80' },
  { id: 'c7', user: 'FitnessFreak22', time: '1h', text: 'Keep it up!', likes: '3.1 K', replies: '567', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&q=80' },
];

// Exact match for Figma 4:19899 (Feed - Option2) + 4:21004 (Comments Bottom Sheet)
export default function FeedScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const [followed, setFollowed] = useState<Record<string, boolean>>({});
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState(INITIAL_COMMENTS);
  const [commentDraft, setCommentDraft] = useState('');

  const addComment = () => {
    const t = commentDraft.trim();
    if (!t) return;
    setComments((prev) => [
      {
        id: `c-${Date.now()}`,
        user: 'JohnDoe',
        time: 'now',
        text: t,
        likes: '1',
        replies: '0',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&q=80',
      },
      ...prev,
    ]);
    setCommentDraft('');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.surfaceDefault }]} edges={['top']}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      {/* Top Header: Left Chat Bubble + Red Dot | Center INFLIQ | Right Search */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.push('/chat' as never)}
          style={[styles.circleBtn, { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.12)' : '#E5E7EB' }]}
        >
          <MessageCircle
            size={19}
            color={theme.isDark ? '#FFFFFF' : '#101828'}
            fill={theme.isDark ? '#FFFFFF' : '#101828'}
          />
          <View style={styles.redDot} />
        </TouchableOpacity>
        <Text style={[styles.brandTitle, { color: theme.colors.textPrimary }]}>INFLIQ</Text>
        <TouchableOpacity
          onPress={() => router.push('/search' as never)}
          style={[styles.circleBtn, { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.12)' : '#E5E7EB' }]}
        >
          <Search size={19} color={theme.colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <FlatList
        data={FEED_POSTS}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          /* Exact Figma Tall Story Cards Strip */
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.storyStrip}
          >
            {/* Add your's Card */}
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/create' as never)}
              style={[
                styles.addStoryCard,
                {
                  backgroundColor: theme.colors.surfaceCard,
                  borderColor: theme.colors.borderSubtle,
                },
              ]}
            >
              <View style={styles.addAvatarWrap}>
                <Image
                  source={{ uri: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=180&q=80' }}
                  style={styles.addAvatarImg}
                />
                <View style={styles.addPlusCircle}>
                  <Plus size={14} color="#FFFFFF" strokeWidth={3} />
                </View>
              </View>
              <Text style={[styles.addStoryLabel, { color: theme.colors.textPrimary }]}>Add your's</Text>
            </TouchableOpacity>

            {/* Tall Rounded Photo Story Cards */}
            {STORIES.map((s) => (
              <TouchableOpacity
                key={s.id}
                activeOpacity={0.9}
                onPress={() => router.push('/(tabs)/shorts' as never)}
                style={styles.storyCard}
              >
                <Image source={{ uri: s.img }} style={styles.storyBgImg} />
                <View style={styles.storyMiniAvatarWrap}>
                  <Image source={{ uri: s.avatar }} style={styles.storyMiniAvatar} />
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        }
        renderItem={({ item }) => {
          const isFollowing = Boolean(followed[item.id]);
          const isLiked = Boolean(liked[item.id]);
          return (
            <View style={styles.postBlock}>
              {/* Post Header: Avatar + Name + Verified + Purple "+ Follow" Pill */}
              <View style={styles.postHeader}>
                <View style={styles.authorLeft}>
                  <Image source={{ uri: item.avatar }} style={styles.authorAvatar} />
                  <Text style={[styles.authorName, { color: theme.colors.textPrimary }]}>
                    {item.author}
                  </Text>
                  {item.verified ? (
                    <BadgeCheck size={16} color="#FFFFFF" fill="#5F03FF" />
                  ) : null}
                </View>
                <TouchableOpacity
                  onPress={() => setFollowed((p) => ({ ...p, [item.id]: !isFollowing }))}
                  style={[
                    styles.followPill,
                    { backgroundColor: isFollowing ? theme.colors.surfaceElevated : '#5F03FF' },
                  ]}
                >
                  <Text
                    style={{
                      color: isFollowing ? theme.colors.textPrimary : '#FFFFFF',
                      fontSize: 13,
                      fontWeight: '700',
                    }}
                  >
                    {isFollowing ? 'Following' : '+ Follow'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Full-bleed Edge-to-Edge Media + Carousel Dots */}
              <View style={styles.mediaWrap}>
                <Image source={{ uri: item.image }} style={styles.mediaImg} resizeMode="cover" />
                <View style={styles.dotsRow}>
                  {[0, 1, 2, 3].map((d) => (
                    <View
                      key={d}
                      style={[
                        styles.dot,
                        { backgroundColor: d === 0 ? '#FFFFFF' : 'rgba(255,255,255,0.5)' },
                      ]}
                    />
                  ))}
                </View>
              </View>

              {/* Exact Figma Action Bar: Finger-Heart | Comment | Repost | Share | ⋮ */}
              <View style={[styles.actionBar, { borderBottomColor: theme.colors.borderSubtle }]}>
                <View style={styles.actionGroup}>
                  <TouchableOpacity
                    onPress={() => setLiked((p) => ({ ...p, [item.id]: !isLiked }))}
                    style={[styles.actionCell, { borderRightColor: theme.colors.borderSubtle }]}
                  >
                    <Heart
                      size={22}
                      color={isLiked ? '#5F03FF' : theme.colors.textPrimary}
                      fill={isLiked ? '#5F03FF' : 'transparent'}
                    />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setCommentsOpen(true)}
                    style={[styles.actionCell, { borderRightColor: theme.colors.borderSubtle }]}
                  >
                    <MessageSquare size={21} color={theme.colors.textPrimary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionCell, { borderRightColor: theme.colors.borderSubtle }]}
                  >
                    <Repeat2 size={22} color={theme.colors.textPrimary} />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.actionCell}>
                    <Forward size={22} color={theme.colors.textPrimary} />
                  </TouchableOpacity>
                </View>
                <TouchableOpacity style={styles.moreBtn}>
                  <MoreVertical size={20} color={theme.colors.textPrimary} />
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      {/* Exact Figma 4:21004 Comments Bottom Sheet */}
      <Modal visible={commentsOpen} transparent animationType="slide" onRequestClose={() => setCommentsOpen(false)}>
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setCommentsOpen(false)}
          style={styles.sheetBackdrop}
        />
        <View style={[styles.sheetContainer, { backgroundColor: theme.colors.surfaceCard }]}>
          <View style={styles.sheetHandle} />
          <FlatList
            data={comments}
            keyExtractor={(c) => c.id}
            style={{ maxHeight: 420 }}
            contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 12, gap: 16 }}
            renderItem={({ item }) => (
              <View style={styles.commentRow}>
                <Image source={{ uri: item.avatar }} style={styles.commentAvatar} />
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={[styles.commentUser, { color: theme.colors.textPrimary }]}>
                      {item.user}
                    </Text>
                    <Text style={{ color: theme.colors.textMuted, fontSize: 12 }}>{item.time}</Text>
                  </View>
                  <Text style={{ color: theme.colors.textPrimary, fontSize: 14, marginTop: 2 }}>
                    {item.text}
                  </Text>
                </View>
                <View style={styles.commentRightStats}>
                  <View style={styles.statCol}>
                    <Text style={{ fontSize: 16 }}>🫰</Text>
                    <Text style={[styles.statCount, { color: theme.colors.textPrimary }]}>{item.likes}</Text>
                  </View>
                  <View style={styles.statCol}>
                    <CornerUpLeft size={16} color={theme.colors.textPrimary} />
                    <Text style={[styles.statCount, { color: theme.colors.textPrimary }]}>{item.replies}</Text>
                  </View>
                </View>
              </View>
            )}
          />

          {/* Quick Emoji Strip */}
          <View style={[styles.emojiBar, { borderTopColor: theme.colors.borderSubtle }]}>
            {['👍', '❤️', '😊', '😄', '😠'].map((e) => (
              <TouchableOpacity key={e} onPress={() => setCommentDraft((d) => `${d}${e}`)}>
                <Text style={{ fontSize: 22 }}>{e}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Type Comment Composer + Purple Send Square */}
          <View style={[styles.composerRow, { borderTopColor: theme.colors.borderSubtle }]}>
            <Image
              source={{ uri: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&q=80' }}
              style={styles.composerAvatar}
            />
            <TextInput
              value={commentDraft}
              onChangeText={setCommentDraft}
              placeholder="Type Comment"
              placeholderTextColor={theme.colors.textSecondary}
              style={[styles.composerInput, { color: theme.colors.textPrimary }]}
              onSubmitEditing={addComment}
            />
            <TouchableOpacity onPress={addComment} style={styles.sendSquare}>
              <Send size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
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
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  redDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F04438',
  },
  brandTitle: { fontSize: 22, fontWeight: '800', letterSpacing: 0.8 },
  storyStrip: { paddingHorizontal: 16, paddingVertical: 12, gap: 12 },
  addStoryCard: {
    width: 102,
    height: 146,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  addAvatarWrap: { position: 'relative' },
  addAvatarImg: { width: 64, height: 64, borderRadius: 32 },
  addPlusCircle: {
    position: 'absolute',
    bottom: -6,
    alignSelf: 'center',
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#5F03FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  addStoryLabel: { fontSize: 12, fontWeight: '600' },
  storyCard: {
    width: 102,
    height: 146,
    borderRadius: 22,
    overflow: 'hidden',
    position: 'relative',
  },
  storyBgImg: { width: '100%', height: '100%' },
  storyMiniAvatarWrap: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
  },
  storyMiniAvatar: { width: '100%', height: '100%' },
  postBlock: { marginBottom: 12 },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  authorLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  authorAvatar: { width: 38, height: 38, borderRadius: 19 },
  authorName: { fontSize: 15, fontWeight: '700' },
  followPill: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 999,
  },
  mediaWrap: { position: 'relative', width: SCREEN_W, height: SCREEN_W * 1.08 },
  mediaImg: { width: '100%', height: '100%' },
  dotsRow: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  actionGroup: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  actionCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    borderRightWidth: 1,
  },
  moreBtn: { paddingLeft: 12, paddingRight: 4 },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheetContainer: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 12,
    paddingBottom: 20,
  },
  sheetHandle: {
    width: 52,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#9CA3AF',
    alignSelf: 'center',
    marginBottom: 16,
  },
  commentRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  commentAvatar: { width: 42, height: 42, borderRadius: 21 },
  commentUser: { fontSize: 14, fontWeight: '700' },
  commentRightStats: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  statCol: { alignItems: 'center', gap: 2 },
  statCount: { fontSize: 11, fontWeight: '700' },
  emojiBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  composerAvatar: { width: 42, height: 42, borderRadius: 21 },
  composerInput: { flex: 1, fontSize: 15, height: 44 },
  sendSquare: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#5F03FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

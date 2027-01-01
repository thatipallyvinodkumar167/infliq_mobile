import React, { useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Platform,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  FlatList,
} from 'react-native';
import {
  BadgeCheck,
  Bookmark,
  Flag,
  Heart,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Music2,
  Send,
  X,
} from 'lucide-react-native';
import { engagementApi } from '../../services/api';
import { useTheme } from '../../theme';
import { ShareToFriendsModal } from './ShareToFriendsModal';

export interface FeedPostItem {
  id: string;
  author_id: string;
  type: string;
  feed_channel?: string;
  title?: string;
  caption?: string;
  location?: string;
  hashtags?: string[];
  audio_track?: { title?: string } | null;
  is_anonymous?: boolean;
  views_count?: number;
  created_at?: string;
  media?: Array<{ cdn_url?: string; thumbnail_url?: string; kind?: string }>;
  author?: {
    id: string;
    username: string;
    name: string;
    avatar: string | null;
    isVerified: boolean;
  } | null;
}

export interface PostMetricState {
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  isLiked: boolean;
  isSaved: boolean;
}

interface FigmaPostCardProps {
  post: FeedPostItem;
  metrics?: PostMetricState;
}

export function FigmaPostCard({ post, metrics }: FigmaPostCardProps) {
  const { theme } = useTheme();
  const [liked, setLiked] = useState(Boolean(metrics?.isLiked));
  const [likesCount, setLikesCount] = useState(metrics?.likesCount ?? 0);
  const [saved, setSaved] = useState(Boolean(metrics?.isSaved));
  const [shareOpen, setShareOpen] = useState(false);
  const [commentsCount, setCommentsCount] = useState(metrics?.commentsCount ?? 0);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<Array<Record<string, unknown>>>([]);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  const authorName = post.is_anonymous ? 'Ghost Note' : post.author?.name || post.author?.username || 'Infliq User';
  const authorHandle = post.is_anonymous ? '@anonymous' : `@${post.author?.username || 'user'}`;
  const mediaUrl = post.media?.[0]?.thumbnail_url || post.media?.[0]?.cdn_url || null;

  const toggleLike = async () => {
    const next = !liked;
    setLiked(next);
    setLikesCount((c) => Math.max(0, c + (next ? 1 : -1)));
    try {
      const res = next ? await engagementApi.likePost(post.id) : await engagementApi.unlikePost(post.id);
      setLikesCount(res.likesCount);
    } catch {
      setLiked(!next);
      setLikesCount((c) => Math.max(0, c + (next ? -1 : 1)));
    }
  };

  const toggleSave = async () => {
    const next = !saved;
    setSaved(next);
    try {
      if (next) await engagementApi.savePost(post.id);
      else await engagementApi.unsavePost(post.id);
    } catch {
      setSaved(!next);
    }
  };

  const handleShare = () => {
    setShareOpen(true);
  };

  const handleReport = () => {
    const submitReport = async () => {
      await engagementApi.report({ targetType: 'post', targetId: post.id, reason: 'inappropriate' }).catch(() => {});
      if (Platform.OS !== 'web') Alert.alert('Reported', 'Thank you. Our moderation team will review this post.');
    };
    if (Platform.OS === 'web') {
      submitReport();
    } else {
      Alert.alert('Report Post', 'Flag this post for moderation review?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Report', style: 'destructive', onPress: submitReport },
      ]);
    }
  };

  const openComments = async () => {
    setCommentsOpen(true);
    try {
      const res = await engagementApi.listComments(post.id, 'newest');
      setComments(res.comments || []);
    } catch {
      // Keep empty
    }
  };

  const submitComment = async () => {
    if (!commentText.trim() || submittingComment) return;
    setSubmittingComment(true);
    try {
      const res = await engagementApi.addComment(post.id, commentText.trim());
      setComments((prev) => [res.comment, ...prev]);
      setCommentsCount((c) => c + 1);
      setCommentText('');
    } catch {
      // Ignore
    } finally {
      setSubmittingComment(false);
    }
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.surfaceCard,
          borderColor: theme.colors.borderSubtle,
        },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.authorRow}>
          {post.author?.avatar && !post.is_anonymous ? (
            <Image source={{ uri: post.author.avatar }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatarPlaceholder, { backgroundColor: theme.colors.primary }]}>
              <Text style={styles.avatarInitial}>{authorName.charAt(0).toUpperCase()}</Text>
            </View>
          )}
          <View style={styles.authorMeta}>
            <View style={styles.nameRow}>
              <Text style={[styles.authorName, { color: theme.colors.textPrimary }]} numberOfLines={1}>
                {authorName}
              </Text>
              {post.author?.isVerified && !post.is_anonymous ? (
                <BadgeCheck size={16} color={theme.colors.primary} />
              ) : null}
            </View>
            <Text style={[styles.handle, { color: theme.colors.textSecondary }]} numberOfLines={1}>
              {authorHandle}
              {post.location ? ` · ${post.location}` : ''}
            </Text>
          </View>
        </View>
        <TouchableOpacity onPress={handleReport} hitSlop={8}>
          <MoreHorizontal size={20} color={theme.colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Title & Caption */}
      {post.title ? (
        <Text style={[styles.postTitle, { color: theme.colors.textPrimary }]}>{post.title}</Text>
      ) : null}
      {post.caption && !/^shared (via infliq|a new (post|story|short|video) on infliq)\.?$/i.test(post.caption.trim()) ? (
        <Text style={[styles.caption, { color: theme.colors.textPrimary }]}>{post.caption}</Text>
      ) : null}

      {/* Media Preview */}
      {mediaUrl ? (
        <Image source={{ uri: mediaUrl }} style={[styles.media, { backgroundColor: theme.colors.surfaceElevated }]} />
      ) : null}

      {/* Audio / Location Pills */}
      {post.audio_track?.title || post.location ? (
        <View style={styles.metaPills}>
          {post.audio_track?.title ? (
            <View style={[styles.pill, { backgroundColor: theme.colors.surfaceElevated }]}>
              <Music2 size={12} color={theme.colors.primary} />
              <Text style={[styles.pillText, { color: theme.colors.textSecondary }]}>{post.audio_track.title}</Text>
            </View>
          ) : null}
          {post.location ? (
            <View style={[styles.pill, { backgroundColor: theme.colors.surfaceElevated }]}>
              <MapPin size={12} color={theme.colors.textSecondary} />
              <Text style={[styles.pillText, { color: theme.colors.textSecondary }]}>{post.location}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Actions Row */}
      <View style={[styles.actionsRow, { borderTopColor: theme.colors.borderSubtle }]}>
        <View style={styles.leftActions}>
          <TouchableOpacity onPress={toggleLike} style={styles.actionBtn}>
            <Heart
              size={20}
              color={liked ? theme.colors.danger : theme.colors.textSecondary}
              fill={liked ? theme.colors.danger : 'none'}
            />
            <Text style={[styles.actionCount, { color: theme.colors.textSecondary }]}>{likesCount}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={openComments} style={styles.actionBtn}>
            <MessageCircle size={20} color={theme.colors.textSecondary} />
            <Text style={[styles.actionCount, { color: theme.colors.textSecondary }]}>{commentsCount}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleShare} style={styles.actionBtn}>
            <Send size={19} color={theme.colors.textSecondary} />
          </TouchableOpacity>
        </View>
        <View style={styles.rightActions}>
          <TouchableOpacity onPress={handleReport} style={styles.actionBtn}>
            <Flag size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity onPress={toggleSave} style={styles.actionBtn}>
            <Bookmark
              size={20}
              color={saved ? theme.colors.primary : theme.colors.textSecondary}
              fill={saved ? theme.colors.primary : 'none'}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Comments Modal */}
      <ShareToFriendsModal
        visible={shareOpen}
        item={{
          id: post.id,
          title: post.caption || post.title || '',
          author: authorName,
          thumbnail: mediaUrl ? { uri: mediaUrl } : undefined,
          contentType: post.type === 'reel' ? 'reel' : 'post',
        }}
        onClose={() => setShareOpen(false)}
      />
      <Modal visible={commentsOpen} animationType="slide" transparent onRequestClose={() => setCommentsOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: theme.colors.surfaceCard }]}>
            <View style={[styles.modalHeader, { borderBottomColor: theme.colors.borderSubtle }]}>
              <Text style={[styles.modalTitle, { color: theme.colors.textPrimary }]}>Comments ({commentsCount})</Text>
              <TouchableOpacity onPress={() => setCommentsOpen(false)}>
                <X size={22} color={theme.colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <FlatList
              data={comments}
              keyExtractor={(item, idx) => String(item.id || idx)}
              contentContainerStyle={{ padding: 16, gap: 12 }}
              ListEmptyComponent={
                <Text style={{ color: theme.colors.textSecondary, textAlign: 'center', marginTop: 24 }}>
                  No comments yet. Be the first!
                </Text>
              }
              renderItem={({ item }) => {
                const author = item.author as { username?: string; name?: string } | null;
                return (
                  <View style={[styles.commentRow, { borderBottomColor: theme.colors.borderSubtle }]}>
                    <Text style={[styles.commentAuthor, { color: theme.colors.textPrimary }]}>
                      @{author?.username || 'user'}
                    </Text>
                    <Text style={[styles.commentBody, { color: theme.colors.textSecondary }]}>
                      {String(item.body || '')}
                    </Text>
                  </View>
                );
              }}
            />
            <View style={[styles.commentInputRow, { borderTopColor: theme.colors.borderSubtle }]}>
              <TextInput
                value={commentText}
                onChangeText={setCommentText}
                placeholder="Add a comment..."
                placeholderTextColor={theme.colors.textSecondary}
                style={[
                  styles.commentInput,
                  {
                    backgroundColor: theme.colors.surfaceSubtle,
                    borderColor: theme.colors.borderDefault,
                    color: theme.colors.textPrimary,
                  },
                ]}
              />
              <TouchableOpacity
                onPress={submitComment}
                disabled={submittingComment}
                style={[styles.commentSendBtn, { backgroundColor: theme.colors.primary }]}
              >
                <Send size={16} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  avatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  authorMeta: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  authorName: { fontSize: 15, fontWeight: '600' },
  handle: { fontSize: 12 },
  postTitle: { fontSize: 16, fontWeight: '700' },
  caption: { fontSize: 14, lineHeight: 20 },
  media: { width: '100%', height: 240, borderRadius: 14 },
  metaPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pillText: { fontSize: 12 },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 2,
  },
  leftActions: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  rightActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  actionCount: { fontSize: 13, fontWeight: '500' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    height: '72%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 16, fontWeight: '700' },
  commentRow: { paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth, gap: 4 },
  commentAuthor: { fontSize: 13, fontWeight: '600' },
  commentBody: { fontSize: 14, lineHeight: 19 },
  commentInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderTopWidth: 1,
  },
  commentInput: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  commentSendBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

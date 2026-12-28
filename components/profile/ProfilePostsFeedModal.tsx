import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import {
  Bookmark,
  ChevronLeft,
  MoreHorizontal,
} from 'lucide-react-native';

const FEED_ICONS = {
  like: require('../../assets/figma/feed/like.svg'),
  comment: require('../../assets/figma/feed/comment.svg'),
  repost: require('../../assets/figma/feed/repost.svg'),
  share: require('../../assets/figma/feed/share.svg'),
};
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { engagementV2Api } from '../../services/infliqApi';
import { useAppStore } from '../../store';
import { fx, infliqFonts } from '../../theme';
import { FingerHeartBurst } from '../ui/FingerHeartBurst';
import { PostOptionsSheet, type PostOptionsTarget } from '../ui/PostOptionsSheet';
import { ShareToFriendsModal, type ShareTargetItem } from '../ui/ShareToFriendsModal';
import { UserAvatar } from '../ui/UserAvatar';

export interface ProfileFeedPost {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string | null;
  imageUrl: string | null;
  caption: string;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  createdAt?: string;
}

interface Props {
  visible: boolean;
  title?: string;
  posts: ProfileFeedPost[];
  initialIndex: number;
  currentUserId?: string;
  onClose: () => void;
  onDeleted?: (id: string) => void;
}

export function ProfilePostsFeedModal({
  visible,
  title = 'Posts',
  posts,
  initialIndex,
  currentUserId,
  onClose,
  onDeleted,
}: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const listRef = useRef<FlatList<ProfileFeedPost>>(null);
  const [shareItem, setShareItem] = useState<ShareTargetItem | null>(null);
  const [moreItem, setMoreItem] = useState<PostOptionsTarget | null>(null);
  const [metricsMap, setMetricsMap] = useState<Record<string, { likesCount?: number; commentsCount?: number; sharesCount?: number }>>({});

  useEffect(() => {
    if (!visible || posts.length === 0) return;
    const ids = posts.map((p) => p.id).filter(Boolean);
    if (!ids.length) return;
    engagementV2Api
      .batchMetrics(ids)
      .then((res: any) => {
        if (res?.metrics && typeof res.metrics === 'object') {
          setMetricsMap(res.metrics);
        }
      })
      .catch(() => {});
  }, [visible, posts]);

  useEffect(() => {
    if (!visible || initialIndex <= 0 || initialIndex >= posts.length) return;
    const t = setTimeout(() => {
      listRef.current?.scrollToIndex({ index: initialIndex, animated: false });
    }, 60);
    return () => clearTimeout(t);
  }, [visible, initialIndex, posts.length]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <StatusBar barStyle="dark-content" />
      <View style={[styles.root, { paddingTop: Math.max(insets.top, fx(16)) }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} hitSlop={10} style={styles.backBtn} accessibilityLabel="Back">
            <ChevronLeft size={26} color="#101828" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{title}</Text>
          <View style={{ width: fx(36) }} />
        </View>

        <FlatList
          ref={listRef}
          data={posts}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, fx(20)) + fx(24) }}
          onScrollToIndexFailed={() => {}}
          renderItem={({ item }) => {
            const m = metricsMap[item.id];
            const hydrated: ProfileFeedPost = m
              ? {
                  ...item,
                  likesCount: typeof m.likesCount === 'number' ? m.likesCount : item.likesCount,
                  commentsCount: typeof m.commentsCount === 'number' ? m.commentsCount : item.commentsCount,
                  sharesCount: typeof m.sharesCount === 'number' ? m.sharesCount : item.sharesCount,
                }
              : item;
            return (
            <PostCardRow
              item={hydrated}
              width={screenW}
              onComment={() => {
                onClose();
                router.push(`/comments?postId=${encodeURIComponent(hydrated.id)}` as never);
              }}
              onShare={() => {
                engagementV2Api.sharePost(hydrated.id, 'in_app').catch(() => {});
                setShareItem({
                  id: hydrated.id,
                  author: hydrated.authorName,
                  title: hydrated.caption || 'Shared post on INFLIQ',
                  thumbnail: hydrated.imageUrl ? { uri: hydrated.imageUrl } : undefined,
                });
              }}
              onMore={() =>
                setMoreItem({
                  id: hydrated.id,
                  authorId: hydrated.authorId,
                  authorName: hydrated.authorName,
                  caption: hydrated.caption,
                  thumbnailUri: hydrated.imageUrl || undefined,
                  likesCount: hydrated.likesCount,
                  commentsCount: hydrated.commentsCount,
                  sharesCount: hydrated.sharesCount,
                })
              }
            />
            );
          }}
        />

        <ShareToFriendsModal visible={!!shareItem} item={shareItem} onClose={() => setShareItem(null)} />
        <PostOptionsSheet
          visible={!!moreItem}
          variant="post"
          item={moreItem}
          isOwner={Boolean(currentUserId && moreItem?.authorId === currentUserId)}
          onClose={() => setMoreItem(null)}
          onDeleted={(id) => {
            onDeleted?.(id);
            if (posts.length <= 1) onClose();
          }}
        />
      </View>
    </Modal>
  );
}

function PostCardRow({
  item,
  width,
  onComment,
  onShare,
  onMore,
}: {
  item: ProfileFeedPost;
  width: number;
  onComment: () => void;
  onShare: () => void;
  onMore: () => void;
}) {
  const liked = useAppStore((s) => !!s.likedPostIds[item.id]);
  const toggleLikePost = useAppStore((s) => s.toggleLikePost);
  const setPostLiked = useAppStore((s) => s.setPostLiked);
  const [saved, setSaved] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const lastTapRef = useRef(0);

  const handleMediaTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      lastTapRef.current = 0;
      setBurstKey((k) => k + 1);
      if (!liked) {
        setPostLiked(item.id, true);
        engagementV2Api.likePost(item.id).catch(() => setPostLiked(item.id, false));
      }
    } else {
      lastTapRef.current = now;
    }
  };

  const handleLike = () => {
    const next = !liked;
    toggleLikePost(item.id);
    if (next) engagementV2Api.likePost(item.id).catch(() => setPostLiked(item.id, false));
    else engagementV2Api.unlikePost(item.id).catch(() => setPostLiked(item.id, true));
  };

  const handleSave = () => {
    const next = !saved;
    setSaved(next);
    const req = next ? engagementV2Api.savePost(item.id) : engagementV2Api.unsavePost(item.id);
    req.catch(() => setSaved(!next));
  };

  const likeTotal = item.likesCount + (liked ? 1 : 0);

  return (
    <View style={styles.card}>
      {/* Author Row */}
      <View style={styles.authorRow}>
        <UserAvatar uri={item.authorAvatar} size={fx(36)} />
        <View style={{ flex: 1 }}>
          <Text style={styles.authorName} numberOfLines={1}>
            {item.authorUsername || item.authorName}
          </Text>
          {item.authorName && item.authorName !== item.authorUsername ? (
            <Text style={styles.authorSub} numberOfLines={1}>
              {item.authorName}
            </Text>
          ) : null}
        </View>
        <TouchableOpacity onPress={onMore} hitSlop={10} accessibilityLabel="Post options">
          <MoreHorizontal size={22} color="#101828" />
        </TouchableOpacity>
      </View>

      {/* Media */}
      {item.imageUrl ? (
        <Pressable onPress={handleMediaTap} style={{ width, height: width, backgroundColor: '#F3F4F6' }}>
          <Image
            source={{ uri: item.imageUrl }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
          <FingerHeartBurst triggerKey={burstKey} size={84} width={width} height={width} />
        </Pressable>
      ) : (
        <View style={[styles.textPostBox, { width }]}>
          <Text style={styles.textPostBody}>{item.caption || 'Post'}</Text>
        </View>
      )}

      {/* Actions Row: Finger-heart Like, Comment, Repost, Share + Save */}
      <View style={styles.actionsRow}>
        <View style={styles.actionsLeft}>
          <TouchableOpacity onPress={handleLike} hitSlop={8} style={styles.actionBtn} accessibilityLabel="Like">
            <Image
              source={FEED_ICONS.like}
              style={{ width: fx(20), height: fx(22), tintColor: liked ? '#FF3B5C' : '#101828' }}
              contentFit="contain"
            />
            <Text style={[styles.actionCount, liked && { color: '#FF3B5C' }]}>{likeTotal}</Text>
          </TouchableOpacity>

          <View style={styles.actionDivider} />

          <TouchableOpacity onPress={onComment} hitSlop={8} style={styles.actionBtn} accessibilityLabel="Comment">
            <Image
              source={FEED_ICONS.comment}
              style={{ width: fx(20), height: fx(20), tintColor: '#101828' }}
              contentFit="contain"
            />
            <Text style={styles.actionCount}>{item.commentsCount}</Text>
          </TouchableOpacity>

          <View style={styles.actionDivider} />

          <TouchableOpacity hitSlop={8} style={styles.actionBtn} accessibilityLabel="Repost">
            <Image
              source={FEED_ICONS.repost}
              style={{ width: fx(20), height: fx(20), tintColor: '#101828' }}
              contentFit="contain"
            />
            <Text style={styles.actionCount}>0</Text>
          </TouchableOpacity>

          <View style={styles.actionDivider} />

          <TouchableOpacity onPress={onShare} hitSlop={8} style={styles.actionBtn} accessibilityLabel="Share">
            <Image
              source={FEED_ICONS.share}
              style={{ width: fx(20), height: fx(18), tintColor: '#101828' }}
              contentFit="contain"
            />
            <Text style={styles.actionCount}>{item.sharesCount}</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={handleSave} hitSlop={8} accessibilityLabel="Save">
          <Bookmark size={22} color="#101828" fill={saved ? '#101828' : 'none'} />
        </TouchableOpacity>
      </View>

      {/* Caption */}
      {item.caption ? (
        <View style={styles.captionWrap}>
          <Text style={styles.captionLine}>
            <Text style={styles.captionAuthor}>{item.authorUsername || item.authorName} </Text>
            {item.caption}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: fx(14),
    paddingVertical: fx(10),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E7EB',
  },
  backBtn: {
    width: fx(36),
    height: fx(36),
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(18),
    color: '#101828',
  },
  card: {
    marginBottom: fx(18),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#F3F4F6',
    paddingBottom: fx(12),
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(10),
    paddingHorizontal: fx(14),
    paddingVertical: fx(10),
  },
  authorName: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(14),
    color: '#101828',
  },
  authorSub: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(12),
    color: '#667085',
  },
  textPostBox: {
    paddingHorizontal: fx(20),
    paddingVertical: fx(36),
    backgroundColor: '#F9FAFB',
  },
  textPostBody: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(16),
    color: '#101828',
    lineHeight: fx(24),
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: fx(14),
    paddingTop: fx(10),
  },
  actionsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(12),
  },
  actionDivider: {
    width: 1,
    height: fx(16),
    backgroundColor: '#E5E7EB',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(5),
  },
  actionCount: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(13),
    color: '#101828',
  },
  captionWrap: {
    paddingHorizontal: fx(14),
    paddingTop: fx(8),
  },
  captionLine: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(14),
    color: '#101828',
    lineHeight: fx(20),
  },
  captionAuthor: {
    fontFamily: infliqFonts.bold,
  },
});

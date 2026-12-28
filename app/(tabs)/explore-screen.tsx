import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PostAudioPlayer } from '../../components/feed/PostAudioPlayer';
import { PostMediaCarousel } from '../../components/feed/PostMediaCarousel';
import { StoryList } from '../../components/stories/StoryList';
import { StoryViewer } from '../../components/stories/StoryViewer';
import { PostOptionsSheet } from '../../components/ui/PostOptionsSheet';
import { ShareToFriendsModal, type ShareTargetItem } from '../../components/ui/ShareToFriendsModal';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { useAuth } from '../../hooks/useAuth';
import { type FeedPostItem } from '../../data/feedPosts';
import { useFollowing } from '../../hooks/useFollowing';
import { usePostAudio } from '../../hooks/usePostAudio';
import { engagementV2Api, feedV2Api } from '../../services/infliqApi';
import { useAppStore } from '../../store';
import { fx, infliqFonts, useTheme } from '../../theme';

// Figma: Mobile-Light Theme / "Feed - Option2" (4:19899). Values are Figma px, scaled with fx().
const F = {
  chatBtn: require('../../assets/figma/home/chat-btn.svg'),
  searchBtn: require('../../assets/figma/home/search-btn.svg'),
  logo: require('../../assets/figma/home/logo-hashtags.svg'),
  postAvatar: require('../../assets/figma/feed/post-avatar.png'),
  postDots: require('../../assets/figma/feed/post-dots.svg'),
  verified: require('../../assets/figma/feed/verified.svg'),
  verifiedCheck: require('../../assets/figma/feed/verified-check.svg'),
  plus: require('../../assets/figma/feed/plus.svg'),
  like: require('../../assets/figma/feed/like.svg'),
  comment: require('../../assets/figma/feed/comment.svg'),
  repost: require('../../assets/figma/feed/repost.svg'),
  share: require('../../assets/figma/feed/share.svg'),
  vline: require('../../assets/figma/feed/vline.svg'),
  dots: require('../../assets/figma/feed/dots.svg'),
  suggPlus: require('../../assets/figma/feed/sugg-plus.svg'),
  storyAddPhoto: require('../../assets/figma/feed/story-add-photo.png'),
  storyAddIcon: require('../../assets/figma/feed/story-add-icon.svg'),
};

const POSTS: ImageSource[] = [
  require('../../assets/figma/feed/post-1.png'),
  require('../../assets/figma/feed/post-2.png'),
  require('../../assets/figma/feed/post-3.png'),
  require('../../assets/figma/feed/post-4.png'),
  require('../../assets/figma/feed/post-5.png'),
  require('../../assets/figma/feed/post-6.png'),
];

const STORIES: { img: ImageSource; avatar: ImageSource }[] = [
  { img: require('../../assets/figma/feed/story-1.png'), avatar: require('../../assets/figma/feed/story-1-avatar.png') },
  { img: require('../../assets/figma/feed/story-2.png'), avatar: require('../../assets/figma/feed/story-2-avatar.png') },
  { img: require('../../assets/figma/feed/story-3.png'), avatar: require('../../assets/figma/feed/story-3-avatar.png') },
  { img: require('../../assets/figma/feed/story-4.png'), avatar: require('../../assets/figma/feed/story-4-avatar.png') },
  { img: require('../../assets/figma/feed/story-5.png'), avatar: require('../../assets/figma/feed/story-5-avatar.png') },
  { img: require('../../assets/figma/feed/story-6.png'), avatar: require('../../assets/figma/feed/story-6-avatar.png') },
  { img: require('../../assets/figma/feed/story-7.png'), avatar: require('../../assets/figma/feed/story-7-avatar.png') },
  { img: require('../../assets/figma/feed/story-8.png'), avatar: require('../../assets/figma/feed/story-8-avatar.png') },
];

const SUGGESTIONS: { name: string; followers: string; img: ImageSource; avatar: ImageSource }[] = [
  { name: 'Ariana', followers: '50M Follower', img: require('../../assets/figma/feed/sugg-1.png'), avatar: require('../../assets/figma/feed/sugg-1-avatar.png') },
  { name: 'Luna', followers: '45M Followers', img: require('../../assets/figma/feed/sugg-2.png'), avatar: require('../../assets/figma/feed/sugg-2-avatar.png') },
  { name: 'Maya', followers: '52M Followers', img: require('../../assets/figma/feed/sugg-3.png'), avatar: require('../../assets/figma/feed/sugg-3-avatar.png') },
  { name: 'Zara', followers: '48M Followers', img: require('../../assets/figma/feed/sugg-4.png'), avatar: require('../../assets/figma/feed/sugg-4-avatar.png') },
  { name: 'Nina', followers: '53M Followers', img: require('../../assets/figma/feed/sugg-5.png'), avatar: require('../../assets/figma/feed/sugg-5-avatar.png') },
  { name: 'Cleo', followers: '47M Followers', img: require('../../assets/figma/feed/sugg-6.png'), avatar: require('../../assets/figma/feed/sugg-6-avatar.png') },
  { name: 'Sia', followers: '49M Followers', img: require('../../assets/figma/feed/sugg-7.png'), avatar: require('../../assets/figma/feed/sugg-7-avatar.png') },
  { name: 'Tara', followers: '51M Followers', img: require('../../assets/figma/feed/sugg-8.png'), avatar: require('../../assets/figma/feed/sugg-8-avatar.png') },
  { name: 'Rhea', followers: '46M Followers', img: require('../../assets/figma/feed/sugg-9.png'), avatar: require('../../assets/figma/feed/sugg-9-avatar.png') },
  { name: 'Vera', followers: '54M Followers', img: require('../../assets/figma/feed/sugg-10.png'), avatar: require('../../assets/figma/feed/sugg-10-avatar.png') },
];

const VIDEOS: { src: ImageSource; w: number }[] = [
  { src: require('../../assets/figma/feed/video-1.png'), w: 184 },
  { src: require('../../assets/figma/feed/video-2.png'), w: 184 },
  { src: require('../../assets/figma/feed/video-3.png'), w: 182 },
  { src: require('../../assets/figma/feed/video-4.png'), w: 184 },
  { src: require('../../assets/figma/feed/video-5.png'), w: 184 },
  { src: require('../../assets/figma/feed/video-6.png'), w: 183 },
  { src: require('../../assets/figma/feed/video-7.png'), w: 184 },
  { src: require('../../assets/figma/feed/video-8.png'), w: 184 },
  { src: require('../../assets/figma/feed/video-9.png'), w: 182 },
  { src: require('../../assets/figma/feed/video-10.png'), w: 184 },
  { src: require('../../assets/figma/feed/video-11.png'), w: 184 },
];

const FIGMA_TOP = 40;

function formatNextLikes(base: string, liked: boolean): string {
  if (!liked) return base;
  const trimmed = base.trim();
  if (trimmed.endsWith('K')) {
    const num = parseFloat(trimmed.replace('K', '').trim());
    if (!Number.isNaN(num)) return `${(num + 0.1).toFixed(1)} K`;
  }
  const n = parseInt(trimmed.replace(/,/g, ''), 10);
  if (!Number.isNaN(n)) return String(n + 1);
  return base;
}

/** A feed post card matching the modern rounded INFLIQ card design. */
function FeedPost({
  post,
  isActive,
  muted,
  onToggleMute,
  onComment,
  onShare,
  onOpenProfile,
  onMore,
}: {
  post: FeedPostItem & { verified?: boolean };
  isActive: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onComment: () => void;
  onShare: () => void;
  onOpenProfile: () => void;
  onMore: () => void;
}) {
  const { width: screenWidth } = useWindowDimensions();
  const { theme } = useTheme();
  const liked = useAppStore((s) => !!s.likedPostIds[post.id]);
  const toggleLikePost = useAppStore((s) => s.toggleLikePost);
  const setPostLiked = useAppStore((s) => s.setPostLiked);

  const cardInnerW = screenWidth - fx(28) - fx(28);
  const mediaH = Math.round(cardInnerW * 1.15);
  const cardBg = theme.isDark ? theme.colors.surfaceCard : '#FFFFFF';
  const borderCol = theme.isDark ? theme.colors.borderDefault : '#EFEFEF';
  const textPrimary = theme.isDark ? theme.colors.textPrimary : '#101828';
  const textBody = theme.isDark ? theme.colors.textSecondary : '#344054';
  const circleBg = theme.isDark ? 'rgba(255,255,255,0.1)' : '#F4F4F6';

  return (
    <View style={[styles.postCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
      {/* Card Header */}
      <View style={styles.cardHeader}>
        <TouchableOpacity activeOpacity={0.8} onPress={onOpenProfile} style={styles.cardAuthorLeft}>
          {typeof post.avatar === 'object' && post.avatar && 'uri' in post.avatar && post.avatar.uri ? (
            <Image source={post.avatar} style={styles.cardAvatar} contentFit="cover" />
          ) : (
            <UserAvatar uri={null} size={fx(34)} />
          )}
          <Text style={[styles.cardAuthorName, { color: textPrimary }]}>{post.username}</Text>
          {post.verified !== false ? (
            <View style={styles.cardVerifiedWrap}>
              <Image source={F.verified} style={StyleSheet.absoluteFill} />
              <Image source={F.verifiedCheck} style={styles.cardVerifiedCheck} />
            </View>
          ) : null}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.cardMoreBtn, { backgroundColor: circleBg }]}
          onPress={onMore}
        >
          <Image
            source={F.dots}
            style={[
              { width: fx(16), height: fx(16), transform: [{ rotate: '90deg' }] },
              theme.isDark && { tintColor: '#FFFFFF' },
            ]}
            contentFit="contain"
          />
        </TouchableOpacity>
      </View>

      {/* Rounded Media Carousel */}
      <View style={[styles.cardMediaWrap, { width: cardInnerW, height: mediaH }]}>
        <PostMediaCarousel
          images={post.images}
          music={post.music}
          muted={muted}
          onToggleMute={onToggleMute}
          onDoubleTapLike={() => {
            if (!liked) {
              setPostLiked(post.id, true);
              engagementV2Api.likePost(post.id).catch(() => setPostLiked(post.id, false));
            }
          }}
          width={cardInnerW}
          height={mediaH}
        />
        <PostAudioPlayer music={post.music} active={isActive} muted={muted} />
      </View>

      {/* Caption & Hashtags */}
      <Text style={[styles.cardCaption, { color: textBody }]}>{post.caption}</Text>
      <View style={styles.cardTagsRow}>
        {post.hashtags.map((tag) => (
          <Text key={tag} style={styles.cardTag}>
            {tag}
          </Text>
        ))}
      </View>

      {/* Action Bar */}
      <View style={styles.cardActionBar}>
        <TouchableOpacity
          onPress={() => {
            const next = !liked;
            toggleLikePost(post.id);
            if (next) {
              engagementV2Api.likePost(post.id).catch(() => setPostLiked(post.id, false));
            } else {
              engagementV2Api.unlikePost(post.id).catch(() => setPostLiked(post.id, true));
            }
          }}
          style={styles.cardActionBtn}
        >
          <Image
            source={F.like}
            style={[{ width: fx(21), height: fx(21) }, liked && { tintColor: '#FF3B5C' }]}
            contentFit="contain"
          />
          <Text style={[styles.cardActionCount, { color: liked ? '#FF3B5C' : textPrimary }]}>
            {formatNextLikes(post.likesCount, liked)}
          </Text>
        </TouchableOpacity>

        <View style={[styles.cardActionDiv, { backgroundColor: borderCol }]} />

        <TouchableOpacity onPress={onComment} style={styles.cardActionBtn}>
          <Image source={F.comment} style={[{ width: fx(20), height: fx(20) }, theme.isDark && { tintColor: '#FFFFFF' }]} contentFit="contain" />
          <Text style={[styles.cardActionCount, { color: textPrimary }]}>{post.commentsCount}</Text>
        </TouchableOpacity>

        <View style={[styles.cardActionDiv, { backgroundColor: borderCol }]} />

        <TouchableOpacity style={styles.cardActionBtn}>
          <Image source={F.repost} style={[{ width: fx(21), height: fx(21) }, theme.isDark && { tintColor: '#FFFFFF' }]} contentFit="contain" />
          <Text style={[styles.cardActionCount, { color: textPrimary }]}>{post.repostsCount}</Text>
        </TouchableOpacity>

        <View style={[styles.cardActionDiv, { backgroundColor: borderCol }]} />

        <TouchableOpacity onPress={onShare} style={styles.cardActionBtn}>
          <Image source={F.share} style={[{ width: fx(21), height: fx(21) }, theme.isDark && { tintColor: '#FFFFFF' }]} contentFit="contain" />
          <Text style={[styles.cardActionCount, { color: textPrimary }]}>{post.sharesCount}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function SuggestionCard({ s, onOpenProfile }: { s: (typeof SUGGESTIONS)[number]; onOpenProfile: () => void }) {
  const { isFollowing, toggleFollow } = useFollowing();
  const personId = `sugg-${s.name.toLowerCase()}`;
  const following = isFollowing(personId);
  return (
    <View style={styles.suggCard}>
      <TouchableOpacity activeOpacity={0.9} onPress={onOpenProfile} style={styles.suggImageWrap}>
        <Image source={s.img} style={StyleSheet.absoluteFill} contentFit="cover" />
      </TouchableOpacity>
      <LinearGradient
        colors={['rgba(255,255,255,0)', '#FFFFFF']}
        locations={[0, 0.7027]}
        style={styles.suggFade}
      />
      <TouchableOpacity activeOpacity={0.8} onPress={onOpenProfile}>
        <Image source={s.avatar} style={styles.suggAvatar} />
        <Text style={styles.suggName}>{s.name}</Text>
      </TouchableOpacity>
      <Text style={styles.suggFollowers}>{s.followers}</Text>
      <TouchableOpacity
        onPress={() =>
          toggleFollow({
            id: personId,
            name: s.name,
            handle: s.name.toLowerCase(),
            about: s.followers,
          })
        }
        style={styles.suggFollowBtn}
      >
        {!following && <Image source={F.suggPlus} style={{ position: 'absolute', left: fx(3), top: fx(3), width: fx(14), height: fx(14) }} />}
        <Text style={[styles.followText, { position: 'absolute', top: fx(2), left: following ? 0 : fx(19), right: following ? 0 : undefined, textAlign: 'center' }]}>
          {following ? 'Following' : 'Follow'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

export default function FeedScreen() {
  const router = useRouter();
  const [isFocused, setIsFocused] = useState(true);
  const [feedPosts, setFeedPosts] = useState<(FeedPostItem & { verified?: boolean })[]>([]);
  const [shortsThumbs, setShortsThumbs] = useState<{ id: string; uri: string }[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);

  const loadLiveFeed = useCallback(async () => {
    setFeedLoading(true);
    setFeedError(null);
    try {
      const [homeRes, shortsRes]: any = await Promise.all([
        feedV2Api.home(),
        feedV2Api.shorts().catch(() => ({ shorts: [] })),
      ]);
      let rawPosts: any[] = Array.isArray(homeRes?.posts) ? homeRes.posts : [];
      if (rawPosts.length === 0) {
        const expRes: any = await feedV2Api.explore('all');
        rawPosts = Array.isArray(expRes?.posts) ? expRes.posts : [];
      }

      const ids = rawPosts.map((p) => p?.id).filter(Boolean);
      let metricsMap: Record<string, any> = {};
      if (ids.length > 0) {
        const mRes: any = await engagementV2Api.batchMetrics(ids).catch(() => null);
        if (mRes?.metrics && typeof mRes.metrics === 'object') metricsMap = mRes.metrics;
      }

      const mapped: (FeedPostItem & { verified?: boolean })[] = rawPosts
        .filter((p) => Array.isArray(p?.media) && p.media.length > 0)
        .map((p) => {
          const m = metricsMap[p.id] || {};
          const images = p.media
            .map((med: any) => med?.cdn_url || med?.thumbnail_url || med?.url)
            .filter(Boolean)
            .map((uri: string) => ({ uri }));
          return {
            id: String(p.id),
            userId: String(p.author?.id || p.author_id || ''),
            username: String(p.author?.name || p.author?.username || 'INFLIQ User'),
            avatar: p.author?.avatar ? { uri: String(p.author.avatar) } : (null as any),
            verified: Boolean(p.author?.isVerified),
            images,
            music: null,
            caption: String(p.caption || p.title || ''),
            hashtags:
              Array.isArray(p.hashtags) && p.hashtags.length > 0
                ? p.hashtags.map((h: string) => (h.startsWith('#') ? h : `#${h}`))
                : ['#Infliq'],
            likesCount: String(m.likesCount ?? p.likes_count ?? 0),
            commentsCount: String(m.commentsCount ?? p.comments_count ?? 0),
            repostsCount: String(m.repostsCount ?? 0),
            sharesCount: String(m.sharesCount ?? p.shares_count ?? 0),
          };
        });

      setFeedPosts(mapped);
      const rawShorts: any[] = Array.isArray(shortsRes?.shorts) ? shortsRes.shorts : [];
      setShortsThumbs(
        rawShorts
          .map((s) => ({
            id: String(s.id),
            uri: String(s.media?.[0]?.thumbnail_url || s.media?.[0]?.cdn_url || ''),
          }))
          .filter((s) => !!s.uri),
      );
    } catch (err: any) {
      setFeedError(err?.message || 'Unable to load feed.');
      setFeedPosts([]);
    } finally {
      setFeedLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      loadLiveFeed();
      return () => setIsFocused(false);
    }, [loadLiveFeed]),
  );

  const { theme } = useTheme();
  const { user: currentUser } = useAuth();
  const insets = useSafeAreaInsets();
  const [storyUserId, setStoryUserId] = useState<string | null>(null);
  const [shareItem, setShareItem] = useState<ShareTargetItem | null>(null);
  const [morePost, setMorePost] = useState<(FeedPostItem & { verified?: boolean }) | null>(null);
  const { activePostId, muted, setActivePostId, toggleMute } = usePostAudio();
  const shift = Math.max(insets.top, fx(FIGMA_TOP)) - fx(FIGMA_TOP);
  const y = (fy: number) => shift + fx(fy);
  const abs = (x: number, fy: number, w: number, h: number) => ({
    position: 'absolute' as const,
    left: fx(x),
    top: y(fy),
    width: fx(w),
    height: fx(h),
  });
  const openComments = (postId?: string) =>
    router.push((postId ? `/comments?postId=${encodeURIComponent(postId)}` : '/comments') as never);
  const openCreatorProfile = (id: string, name: string) =>
    router.push(`/user/${encodeURIComponent(id)}?name=${encodeURIComponent(name)}` as never);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.surfaceDefault }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      {/* Feed scroll 4:19900: starts at y=264 and runs behind the tab bar */}
      {feedLoading ? (
        <View style={{ position: 'absolute', left: 0, right: 0, top: y(264), bottom: 0, paddingVertical: fx(60), alignItems: 'center' }}>
          <ActivityIndicator size="small" color="#5F03FF" />
        </View>
      ) : feedError ? (
        <View style={{ position: 'absolute', left: 0, right: 0, top: y(264), bottom: 0, paddingVertical: fx(60), paddingHorizontal: fx(24), alignItems: 'center', gap: fx(10) }}>
          <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(15), color: '#D92D20' }}>{feedError}</Text>
          <TouchableOpacity onPress={loadLiveFeed} style={{ backgroundColor: '#5F03FF', paddingHorizontal: fx(18), paddingVertical: fx(8), borderRadius: fx(18) }}>
            <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(13), color: '#FFFFFF' }}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : feedPosts.length === 0 ? (
        <View style={{ position: 'absolute', left: 0, right: 0, top: y(264), bottom: 0, paddingVertical: fx(60), alignItems: 'center' }}>
          <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(14), color: '#667085' }}>No posts available yet.</Text>
        </View>
      ) : (
        <FlatList
          data={feedPosts}
          keyExtractor={(item) => item.id}
          style={{ position: 'absolute', left: 0, right: 0, top: y(264), bottom: 0 }}
          contentContainerStyle={{ paddingBottom: fx(120) + insets.bottom }}
          showsVerticalScrollIndicator={false}
          initialNumToRender={3}
          maxToRenderPerBatch={3}
          windowSize={5}
          removeClippedSubviews
          scrollEventThrottle={100}
          onScroll={(e) => {
            const sy = e.nativeEvent.contentOffset.y;
            const idx = Math.max(0, Math.min(feedPosts.length - 1, Math.round(sy / fx(640))));
            const nextId = feedPosts[idx]?.id ?? null;
            if (nextId !== activePostId) setActivePostId(nextId);
          }}
          renderItem={({ item: post, index: idx }) => (
            <View>
              <View style={{ marginTop: idx === 0 ? 0 : fx(20) }}>
                <FeedPost
                  post={post}
                  isActive={isFocused && !storyUserId && activePostId === post.id}
                  muted={muted}
                  onToggleMute={toggleMute}
                  onComment={() => openComments(post.id)}
                  onShare={() => {
                    engagementV2Api.sharePost(post.id, 'in_app').catch(() => {});
                    setShareItem({
                      id: post.id,
                      author: post.username,
                      title: post.caption || 'Shared post on INFLIQ',
                      thumbnail: post.images[0],
                    });
                  }}
                  onOpenProfile={() => openCreatorProfile(post.userId, post.username)}
                  onMore={() => setMorePost(post)}
                />
              </View>
              {idx === 0 && shortsThumbs.length > 0 ? (
                <View style={styles.videoClip}>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: fx(18) }}>
                    {shortsThumbs.map((v) => (
                      <TouchableOpacity key={v.id} activeOpacity={0.9} onPress={() => router.push('/(tabs)/shorts' as never)}>
                        <View style={[styles.videoTile, { width: fx(184) }]}>
                          <Image source={{ uri: v.uri }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" />
                        </View>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              ) : null}
            </View>
          )}
        />
      )}

      {/* Grey top fade 4:20320: #E4E4E4 (31%) → transparent (94%), opacity 0.9, y −66…263 */}
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(228,228,228,0.9)', 'rgba(228,228,228,0.9)', 'rgba(255,255,255,0)']}
        locations={[0, y(36) / y(243), 1]}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, height: y(243) }}
      />

      {/* Stories 4:20349: clip (22,116) 386 × 137, radius 19 */}
      <View style={[abs(22, 116, 386, 137), { borderRadius: fx(19), overflow: 'hidden', zIndex: 20 }]}>
        <StoryList
          onAddStory={() => router.push('/(tabs)/create?mode=story' as never)}
          onOpenUserStory={(uid) => setStoryUserId(uid)}
        />
      </View>

      {/* Header */}
      <TouchableOpacity accessibilityLabel="Messages" onPress={() => router.push('/chat' as never)} style={abs(23, 41, 48, 48)}>
        <Image source={F.chatBtn} style={StyleSheet.absoluteFill} />
      </TouchableOpacity>
      <Image source={F.logo} style={abs(174.67, 59, 81.38, 21)} contentFit="contain" />
      <TouchableOpacity accessibilityLabel="Search" onPress={() => router.push('/search' as never)} style={abs(360, 40, 48, 48)}>
        <Image source={F.searchBtn} style={StyleSheet.absoluteFill} />
      </TouchableOpacity>

      <StoryViewer
        visible={!!storyUserId}
        initialUserId={storyUserId}
        onClose={() => setStoryUserId(null)}
      />
      <ShareToFriendsModal visible={!!shareItem} item={shareItem} onClose={() => setShareItem(null)} />
      <PostOptionsSheet
        visible={!!morePost}
        variant="post"
        item={
          morePost
            ? {
                id: morePost.id,
                authorId: morePost.userId,
                authorName: morePost.username,
                caption: morePost.caption,
                likesCount: Number(morePost.likes) || 0,
                commentsCount: Number(morePost.comments) || 0,
                sharesCount: Number(morePost.shares) || 0,
              }
            : null
        }
        isOwner={Boolean(currentUser?.id && morePost?.userId === currentUser.id)}
        onClose={() => setMorePost(null)}
        onDeleted={(deletedId) => setFeedPosts((prev) => prev.filter((p) => p.id !== deletedId))}
        onArchived={(archivedId) => setFeedPosts((prev) => prev.filter((p) => p.id !== archivedId))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  author: { fontFamily: infliqFonts.black, fontSize: fx(13), color: '#000000' },
  followBtn: {
    backgroundColor: '#5F03FF',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    borderRadius: fx(13.5),
  },
  followText: { fontFamily: infliqFonts.bold, fontSize: fx(12), color: '#FFFFFF' },
  count: { fontFamily: infliqFonts.bold, fontSize: fx(12), color: '#000000' },
  addStory: {
    width: fx(99),
    height: fx(128),
    borderRadius: fx(25),
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E4E4E4',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  addStoryText: {
    position: 'absolute',
    left: fx(18),
    top: fx(97),
    fontFamily: infliqFonts.medium,
    fontSize: fx(12),
    color: '#000000',
  },
  story: {
    width: fx(99),
    height: fx(128),
    borderRadius: fx(25),
    overflow: 'hidden',
    backgroundColor: '#D9D9D9',
  },
  suggCard: { width: fx(99), height: fx(128) },
  suggImageWrap: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: fx(99),
    height: fx(128),
    borderRadius: fx(25),
    overflow: 'hidden',
    backgroundColor: '#D9D9D9',
  },
  suggFade: {
    position: 'absolute',
    left: 0,
    top: fx(28),
    width: fx(99),
    height: fx(100),
    borderBottomLeftRadius: fx(25),
    borderBottomRightRadius: fx(25),
  },
  suggAvatar: { position: 'absolute', left: fx(25.5), top: fx(25.5), width: fx(49), height: fx(49) },
  suggName: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: fx(70),
    textAlign: 'center',
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(12),
    color: '#000000',
  },
  suggFollowers: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: fx(85),
    textAlign: 'center',
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(8),
    color: '#000000',
    opacity: 0.6,
  },
  suggFollowBtn: {
    position: 'absolute',
    left: fx(18),
    top: fx(98),
    width: fx(65),
    height: fx(22),
    borderRadius: fx(13.5),
    borderWidth: 1,
    borderColor: '#FFFFFF',
    backgroundColor: '#5F03FF',
  },
  videoClip: {
    marginTop: fx(2051 - 2015),
    marginLeft: fx(1),
    width: fx(429),
    height: fx(253),
    borderTopLeftRadius: fx(25),
    borderBottomLeftRadius: fx(25),
    overflow: 'hidden',
  },
  videoTile: { height: fx(253), borderRadius: fx(25), overflow: 'hidden', backgroundColor: '#D9D9D9' },
  postCard: {
    marginHorizontal: fx(14),
    borderRadius: fx(24),
    borderWidth: 1,
    padding: fx(14),
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: fx(12),
  },
  cardAuthorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(10),
  },
  cardAvatar: {
    width: fx(40),
    height: fx(40),
    borderRadius: fx(20),
  },
  cardAuthorName: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(15),
  },
  cardVerifiedWrap: {
    width: fx(15),
    height: fx(15.5),
  },
  cardVerifiedCheck: {
    position: 'absolute',
    left: fx(3.6),
    top: fx(5.1),
    width: fx(7.6),
    height: fx(5.4),
  },
  cardMoreBtn: {
    width: fx(36),
    height: fx(36),
    borderRadius: fx(18),
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardMediaWrap: {
    borderRadius: fx(20),
    overflow: 'hidden',
  },
  cardCaption: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(13.5),
    lineHeight: fx(19.5),
    marginTop: fx(12),
  },
  cardTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: fx(10),
    marginTop: fx(8),
  },
  cardTag: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(13.5),
    color: '#5F03FF',
  },
  cardActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: fx(14),
    paddingTop: fx(6),
    paddingHorizontal: fx(4),
  },
  cardActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: fx(6),
    paddingVertical: fx(4),
  },
  cardActionCount: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(13),
  },
  cardActionDiv: {
    width: 1,
    height: fx(18),
  },
});

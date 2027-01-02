import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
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
import { openComments } from '../../components/comments/CommentsHost';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Moon, Sun } from 'lucide-react-native';
import { PostAudioPlayer } from '../../components/feed/PostAudioPlayer';
import { PostMediaCarousel } from '../../components/feed/PostMediaCarousel';
import { PostSocialFooter } from '../../components/feed/PostSocialFooter';
import { StoryList } from '../../components/stories/StoryList';
import { StoryViewer } from '../../components/stories/StoryViewer';
import { PostOptionsSheet } from '../../components/ui/PostOptionsSheet';
import { LoadError, LoadMoreFooter } from '../../components/ui/LoadError';
import { takeHomeFeedStale } from '../../services/feedRefresh';
import { friendlyError, trackFailures } from '../../services/http';
import { showInfliqToast } from '../../components/ui/InfliqToast';
import { FeedSkeleton } from '../../components/ui/Skeleton';
import { ShareToFriendsModal, type ShareTargetItem } from '../../components/ui/ShareToFriendsModal';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { useAuth } from '../../hooks/useAuth';
import { useStories } from '../../hooks/useStories';
import { type FeedPostItem } from '../../data/feedPosts';
import { useFollowing } from '../../hooks/useFollowing';
import { usePostAudio } from '../../hooks/usePostAudio';
import { RefreshShine, useSettle } from '../../components/ui/Motion';
import { pollWhileActive } from '../../services/poll';
import { pickVideoUrl } from '../../services/media/videoSource';
import { onPauseAllPlayback, pauseAllPlayback } from '../../services/media/playbackManager';
import { contentV2Api, engagementV2Api, feedV2Api, POSTS_PAGE_SIZE, postsV2Api, socialV2Api, usersV2Api } from '../../services/infliqApi';
import { realtime } from '../../services/realtimeClient';
import { appStore, useAppStore } from '../../store';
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

function formatNextLikes(base: string, liked: boolean, initialLiked = false): string {
  const delta = (liked ? 1 : 0) - (initialLiked ? 1 : 0);
  if (delta === 0) return base;
  const trimmed = base.trim();
  if (trimmed.endsWith('K')) {
    const num = parseFloat(trimmed.replace('K', '').trim());
    if (!Number.isNaN(num)) return `${Math.max(0, num + delta * 0.1).toFixed(1)} K`;
  }
  const n = parseInt(trimmed.replace(/,/g, ''), 10);
  if (!Number.isNaN(n)) return String(Math.max(0, n + delta));
  return base;
}

/** A feed post card matching the modern rounded INFLIQ card design. */
function FeedPost({
  post,
  isActive,
  muted,
  onToggleMute,
  onTogglePlay,
  onComment,
  onShare,
  onOpenProfile,
  onMore,
}: {
  post: FeedPostItem & { verified?: boolean };
  isActive: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onTogglePlay?: () => void;
  onComment: () => void;
  onShare: () => void;
  onOpenProfile: () => void;
  onMore: () => void;
}) {
  const { width: screenWidth } = useWindowDimensions();
  const { theme, toggleTheme } = useTheme();
  const { user: currentUser } = useAuth();
  const { isFollowing, toggleFollow } = useFollowing();
  const authorIdVal = String((post as any).userId || (post as any).authorId || '');
  const authorKey = String(authorIdVal || post.username || '');
  const isOwnPost = Boolean(currentUser?.id && authorIdVal && String(currentUser.id) === authorIdVal);
  const following = Boolean(authorKey && isFollowing(authorKey));
  const liked = useAppStore((s) => !!s.likedPostIds[post.id]);
  const sharedLikeCount = useAppStore((s) => s.postLikeCounts[post.id]);
  const reposted = useAppStore((s) => !!s.repostedPostIds[post.id]);
  const sharedRepostCount = useAppStore((s) => s.postRepostCounts[post.id]);
  const hideLikes = useAppStore((s) => !!s.hiddenLikePostIds[post.id]);
  const hideShares = useAppStore((s) => !!s.hiddenSharePostIds[post.id]);
  const commentsOff = useAppStore((s) => !!s.commentsDisabledPostIds[post.id]);
  const commentsCount = useAppStore((s) => s.postCommentCounts[post.id]) ?? post.commentsCount;
  const setPostLiked = useAppStore((s) => s.setPostLiked);
  const setPostLikeCount = useAppStore((s) => s.setPostLikeCount);
  const setPostReposted = useAppStore((s) => s.setPostReposted);
  const setPostRepostCount = useAppStore((s) => s.setPostRepostCount);
  const likingRef = React.useRef(false);
  const repostingRef = React.useRef(false);

  const displayedRepostCount =
    typeof sharedRepostCount === 'number'
      ? String(sharedRepostCount)
      : String(post.repostsCount || '0');

  const toggleRepost = () => {
    if (repostingRef.current) return;
    repostingRef.current = true;
    const next = !reposted;
    const prevCount =
      typeof sharedRepostCount === 'number'
        ? sharedRepostCount
        : parseInt(String(post.repostsCount || '0').replace(/,/g, ''), 10) || 0;
    const optimistic = Math.max(0, prevCount + (next ? 1 : -1));
    setPostReposted(post.id, next);
    setPostRepostCount(post.id, optimistic);
    const req = next ? engagementV2Api.repostPost(post.id) : engagementV2Api.unrepostPost(post.id);
    req
      .then((res: any) => {
        const srv = res?.repostsCount ?? res?.reposts_count ?? res?.data?.repostsCount;
        if (typeof srv === 'number' && Number.isFinite(srv)) {
          setPostRepostCount(post.id, srv);
        }
        showInfliqToast({
          title: next ? 'Reposted' : 'Repost Removed',
          message: next ? 'Added to your Profile Reposts.' : 'Removed from your Profile Reposts.',
          kind: 'info',
        });
      })
      .catch(() => {
        setPostReposted(post.id, !next);
        setPostRepostCount(post.id, prevCount);
      })
      .finally(() => {
        repostingRef.current = false;
      });
  };

  const displayedLikeCount =
    typeof sharedLikeCount === 'number'
      ? String(sharedLikeCount)
      : formatNextLikes(post.likesCount, liked, !!post.initialLiked);

  const setLikeState = (next: boolean) => {
    if (likingRef.current || next === liked) return;
    likingRef.current = true;
    const prevCount =
      typeof sharedLikeCount === 'number'
        ? sharedLikeCount
        : parseInt(String(post.likesCount || '0').replace(/,/g, ''), 10) || 0;
    const optimisticCount = Math.max(0, prevCount + (next ? 1 : -1));
    setPostLiked(post.id, next);
    setPostLikeCount(post.id, optimisticCount);
    const req = next ? engagementV2Api.likePost(post.id) : engagementV2Api.unlikePost(post.id);
    req
      .then((res: any) => {
        const srvCnt = res?.likesCount ?? res?.likes_count;
        if (typeof srvCnt === 'number' && Number.isFinite(srvCnt)) {
          setPostLikeCount(post.id, srvCnt);
        }
      })
      .catch((err: any) => {
        setPostLiked(post.id, !next);
        setPostLikeCount(post.id, prevCount);
        const msg = String(err?.message || '');
        if (/No refresh token|Token refresh failed|401|Unauthorized/i.test(msg)) {
          showInfliqToast({
            title: 'Session Expired',
            message: 'Please sign in again to like posts.',
            kind: 'info',
          });
        }
      })
      .finally(() => {
        likingRef.current = false;
      });
  };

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
          {post.verified ? (
            <View style={styles.cardVerifiedWrap}>
              <Image source={F.verified} style={StyleSheet.absoluteFill} />
              <Image source={F.verifiedCheck} style={styles.cardVerifiedCheck} />
            </View>
          ) : null}
        </TouchableOpacity>

        {!isOwnPost && authorKey && !following ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() =>
              toggleFollow({
                id: authorKey,
                name: post.username,
                handle: post.username,
                about: 'Creator',
                avatar:
                  typeof post.avatar === 'object' && post.avatar && 'uri' in post.avatar
                    ? String(post.avatar.uri || '')
                    : null,
              })
            }
            style={{
              backgroundColor: '#5F03FF',
              paddingHorizontal: fx(14),
              paddingVertical: fx(7),
              borderRadius: fx(18),
            }}
          >
            <Text
              style={{
                fontFamily: infliqFonts.semiBold,
                fontSize: fx(12.5),
                color: '#FFFFFF',
              }}
            >
              + Follow
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Rounded Media Carousel */}
      <View style={[styles.cardMediaWrap, { width: cardInnerW, height: mediaH }]}>
        <PostMediaCarousel
          images={post.images}
          videoUrl={(post as any).videoUrl}
          videoUrls={(post as HomePost).videoUrls}
          isActive={isActive}
          music={post.music}
          muted={muted}
          onToggleMute={onToggleMute}
          onTogglePlay={onTogglePlay}
          onDoubleTapLike={() => {
            if (!liked) {
              setLikeState(true);
            }
          }}
          width={cardInnerW}
          height={mediaH}
        />
        <PostAudioPlayer music={post.music} active={isActive} muted={muted} />
      </View>

      {/* Caption & Hashtags */}
      {post.caption ? <Text style={[styles.cardCaption, { color: textBody }]}>{post.caption}</Text> : null}
      {post.hashtags.length > 0 ? (
        <View style={styles.cardTagsRow}>
          {post.hashtags.map((tag) => (
            <Text key={tag} style={styles.cardTag}>
              {tag}
            </Text>
          ))}
        </View>
      ) : null}

      {/* Action Bar */}
      <View style={styles.cardActionBar}>
        <TouchableOpacity
          onPress={() => setLikeState(!liked)}
          style={styles.cardActionBtn}
        >
          <Image
            source={F.like}
            tintColor={liked ? '#FF3B5C' : theme.isDark ? '#FFFFFF' : '#101828'}
            style={[{ width: fx(23), height: fx(23) }, liked && { tintColor: '#FF3B5C' }]}
            contentFit="contain"
          />
          <Text style={[styles.cardActionCount, { color: liked ? '#FF3B5C' : textPrimary }]}>
            {hideLikes ? '' : displayedLikeCount}
          </Text>
        </TouchableOpacity>

        <View style={[styles.cardActionDiv, { backgroundColor: borderCol }]} />

        <TouchableOpacity
          onPress={() => {
            if (commentsOff) {
              showInfliqToast({ title: 'Comments Off', message: 'Commenting is turned off for this post.', kind: 'info' });
              return;
            }
            onComment();
          }}
          style={styles.cardActionBtn}
        >
          <Image source={F.comment} style={[{ width: fx(22), height: fx(22) }, theme.isDark && { tintColor: '#FFFFFF' }]} contentFit="contain" />
          <Text style={[styles.cardActionCount, { color: textPrimary }]}>{commentsOff ? 'Off' : commentsCount}</Text>
        </TouchableOpacity>

        <View style={[styles.cardActionDiv, { backgroundColor: borderCol }]} />

        <TouchableOpacity onPress={toggleRepost} style={styles.cardActionBtn} accessibilityLabel="Repost">
          <Image
            source={F.repost}
            tintColor={reposted ? '#5F03FF' : theme.isDark ? '#FFFFFF' : '#101828'}
            style={[
              { width: fx(23), height: fx(23) },
              { tintColor: reposted ? '#5F03FF' : theme.isDark ? '#FFFFFF' : '#101828' },
            ]}
            contentFit="contain"
          />
          <Text style={[styles.cardActionCount, { color: reposted ? '#5F03FF' : textPrimary }]}>{displayedRepostCount}</Text>
        </TouchableOpacity>

        <View style={[styles.cardActionDiv, { backgroundColor: borderCol }]} />

        <TouchableOpacity onPress={onShare} style={styles.cardActionBtn}>
          <Image source={F.share} style={[{ width: fx(23), height: fx(23) }, theme.isDark && { tintColor: '#FFFFFF' }]} contentFit="contain" />
          <Text style={[styles.cardActionCount, { color: textPrimary }]}>{hideShares ? '' : post.sharesCount}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onMore}
          hitSlop={10}
          accessibilityLabel="More options"
          style={{ width: fx(32), height: fx(32), alignItems: 'center', justifyContent: 'center', marginLeft: 'auto' }}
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

      {!hideLikes ? (
        <PostSocialFooter
          postId={post.id}
          likesCount={Number(displayedLikeCount) || 0}
          commentsCount={Number(commentsCount) || 0}
          onOpenComments={() => {
            if (commentsOff) {
              showInfliqToast({ title: 'Comments Off', message: 'Commenting is turned off for this post.', kind: 'info' });
              return;
            }
            onComment();
          }}
        />
      ) : null}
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

type SuggestedUser = {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
};

function diversifyPosts(list: any[]): any[] {
  if (list.length <= 2) return list;
  const result: any[] = [];
  const pool = [...list];
  while (pool.length > 0) {
    const prevAuthor = result.length > 0 ? String(result[result.length - 1]?.author?.id || result[result.length - 1]?.author_id || '') : '';
    let pickIdx = pool.findIndex((p) => String(p?.author?.id || p?.author_id || '') !== prevAuthor);
    if (pickIdx < 0) pickIdx = 0;
    result.push(pool.splice(pickIdx, 1)[0]);
  }
  return result;
}

type HomePost = FeedPostItem & { verified?: boolean; videoUrl?: string; videoUrls?: (string | undefined)[] };

/** The server rejects a metrics request with more than 100 posts. */
const METRICS_BATCH = 100;
/** Coming back to Home after this long loads a fresh feed instead of the old one. */
const FEED_MAX_AGE_MS = 10 * 60 * 1000;
/** If a page holds only posts already shown, look a few pages further before stopping. */
const MAX_EMPTY_PAGES = 5;

const rowsOf = (res: any): any[] =>
  Array.isArray(res?.posts) ? res.posts : Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];

function isFeedRow(p: any): boolean {
  if (!p?.id || p?.type === 'story' || p?.type === 'short') return false;
  if (!Array.isArray(p?.media) || p.media.length === 0) return false;
  const size = Number(p?.playback?.sizeBytes ?? p.media[0]?.size_bytes ?? 9999);
  return p?.playback?.status !== 'failed' && !(Number.isFinite(size) && size > 0 && size < 100);
}

function syncMetrics(ids: string[]): void {
  if (ids.length === 0) return;
  engagementV2Api
    .batchMetrics(ids.slice(0, METRICS_BATCH))
    .then((res: any) => {
      if (res?.metrics && typeof res.metrics === 'object') appStore.getState().syncPostMetrics(res.metrics);
    })
    .catch(() => {});
}

function mapFeedRows(rows: any[]): HomePost[] {
  return rows.map((p) => {
    const store = appStore.getState();
    const id = String(p.id);
    const viewerLiked = p.viewer_liked ?? p.is_liked;
    if (typeof viewerLiked === 'boolean') store.setPostLiked(id, viewerLiked);
    const hideLikes = p.hideLikeCount ?? p.hide_like_count;
    if (typeof hideLikes === 'boolean') store.setPostHideLikes(id, hideLikes);
    const hideShares = p.hideShareCount ?? p.hide_share_count;
    if (typeof hideShares === 'boolean') store.setPostHideShares(id, hideShares);
    const commentsOff = p.commentsDisabled ?? p.comments_disabled;
    if (typeof commentsOff === 'boolean') store.setPostCommentsDisabled(id, commentsOff);
    const shown = p.media.filter((med: any) => med?.thumbnail_url || med?.cdn_url || med?.url);
    const images = shown.map((med: any) => ({ uri: med.thumbnail_url || med.cdn_url || med.url }));
    const firstMed = p.media[0];
    const isVideoPost =
      p.type === 'vision' ||
      firstMed?.kind === 'video' ||
      /\.(mp4|mov|m4v|webm|mkv)(\?|$)/i.test(String(firstMed?.cdn_url || firstMed?.url || ''));
    const videoUrl = isVideoPost
      ? pickVideoUrl(firstMed, p?.playback)
      : undefined;
    const rawCaption = String(p.caption || p.title || '').trim();
    return {
      id,
      userId: String(p.author?.id || p.author_id || ''),
      username: String(p.author?.name || p.author?.username || 'INFLIQ User'),
      avatar: p.author?.avatar ? { uri: String(p.author.avatar) } : (null as any),
      verified: Boolean(
        p.author?.isVerified ?? p.author?.is_verified ?? p.author?.verified ?? p.author?.membershipTier,
      ),
      images,
      ...(videoUrl ? { videoUrl } : {}),
      ...(shown.length > 1
        ? { videoUrls: shown.map((med: any) => (med === firstMed ? videoUrl : med.kind === 'video' ? pickVideoUrl(med) : undefined)) }
        : {}),
      postType: String(p.type || p.postType || (isVideoPost ? 'vision' : 'post')).toLowerCase(),
      music: null,
      caption: /^shared (via infliq|a new post on infliq)/i.test(rawCaption) ? '' : rawCaption,
      hashtags: Array.isArray(p.hashtags) ? p.hashtags.map((h: string) => (h.startsWith('#') ? h : `#${h}`)) : [],
      likesCount: String(p.likes_count ?? 0),
      initialLiked: Boolean(viewerLiked),
      commentsCount: String(p.comments_count ?? 0),
      repostsCount: '0',
      sharesCount: String(p.shares_count ?? 0),
    };
  });
}

export default function FeedScreen() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { user: currentUser } = useAuth();
  const { refreshStories } = useStories();
  const { isFollowing, toggleFollow } = useFollowing();
  const [isFocused, setIsFocused] = useState(true);
  const [feedPosts, setFeedPosts] = useState<(FeedPostItem & { verified?: boolean })[]>([]);
  const [shortsThumbs, setShortsThumbs] = useState<{ id: string; uri: string }[]>([]);
  const [suggestedUsers, setSuggestedUsers] = useState<SuggestedUser[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const settle = useSettle(refreshing);
  const [feedError, setFeedError] = useState<unknown>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<unknown>(null);
  const isFollowingRef = useRef(isFollowing);
  isFollowingRef.current = isFollowing;
  const feedPostsRef = useRef(feedPosts);
  feedPostsRef.current = feedPosts;
  /** Which feed is on screen and when it was loaded. */
  const loadedRef = useRef<{ userId?: string; at: number } | null>(null);
  /** Goes up with every reload, so a slow older reply can never overwrite a newer one. */
  const loadIdRef = useRef(0);
  const loadingMoreRef = useRef(false);
  /** Next page of each list that feeds Home; false once that list has ended. */
  const nextRef = useRef<{ home: number | false; post: number | false; vision: number | false }>({
    home: false,
    post: false,
    vision: false,
  });
  const seenSessionIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    Promise.all([
      contentV2Api.getAppConfig('android', '1.0.0').catch(() => null),
      contentV2Api.getBanners('mobile').catch(() => null),
    ]).then(([cfg, bRes]: [any, any]) => {
      if (cfg?.maintenanceMode && cfg?.maintenanceMessage) {
        showInfliqToast({ title: 'Maintenance', message: cfg.maintenanceMessage, kind: 'info' });
      } else if (cfg?.updateRequired) {
        showInfliqToast({ title: 'Update Required', message: 'Please update INFLIQ to the latest version.', kind: 'info' });
      }
      const banners = Array.isArray(bRes?.banners) ? bRes.banners : [];
      if (banners[0]?.title || banners[0]?.message) {
        showInfliqToast({
          title: banners[0].title || 'Announcement',
          message: banners[0].message || '',
          kind: 'info',
        });
      }
    });
  }, []);

  const loadLiveFeed = useCallback(async (isRefresh = false) => {
    const loadId = ++loadIdRef.current;
    if (isRefresh) setRefreshing(true);
    else setFeedLoading(true);
    setFeedError(null);
    setMoreError(null);
    loadingMoreRef.current = false;
    setLoadingMore(false);
    try {
      const { soft, throwIfEmpty } = trackFailures();
      const [homeRes, expRes, allPostsRes, visionPostsRes, shortsRes, allShortsRes]: any = await Promise.all([
        soft(feedV2Api.home()),
        soft(feedV2Api.explore('all')),
        soft(postsV2Api.list({ type: 'post' })),
        soft(postsV2Api.list({ type: 'vision' })),
        soft(feedV2Api.shorts()),
        soft(postsV2Api.list({ type: 'short' })),
      ]);
      if (loadId !== loadIdRef.current) return;

      // Background hydration for likes, suggested friends, and batch metrics (never block initial feed render)
      engagementV2Api
        .getLiked()
        .then((likedRes: any) => {
          const likedRows: any[] = Array.isArray(likedRes?.posts)
            ? likedRes.posts
            : Array.isArray(likedRes?.liked)
              ? likedRes.liked
              : Array.isArray(likedRes?.data)
                ? likedRes.data
                : Array.isArray(likedRes)
                  ? likedRes
                  : [];
          for (const lp of likedRows) {
            const lid = lp?.id || lp?.postId || lp?.post_id;
            if (lid) appStore.getState().setPostLiked(String(lid), true);
          }
        })
        .catch(() => {});

      const homeList = rowsOf(homeRes);
      const expList = rowsOf(expRes);
      const postRows = rowsOf(allPostsRes);
      const visionRows = rowsOf(visionPostsRes);
      const allPostsList: any[] = [...postRows, ...visionRows];
      // A list that failed starts again from its first page on the next scroll.
      const nextPage = (res: any, rows: any[]) =>
        !res ? 0 : rows.length < POSTS_PAGE_SIZE ? (false as const) : POSTS_PAGE_SIZE;
      nextRef.current = {
        // Home drops blocked authors from a page, so a short page does not mean the end.
        home: !homeRes ? 0 : homeList.length > 0 ? POSTS_PAGE_SIZE : false,
        post: nextPage(allPostsRes, postRows),
        vision: nextPage(visionPostsRes, visionRows),
      };

      const deduped = new Map<string, any>();
      for (const p of [...homeList, ...expList, ...allPostsList]) {
        if (!isFeedRow(p)) continue;
        if (!deduped.has(String(p.id))) {
          deduped.set(String(p.id), p);
        }
      }

      const allEligible = Array.from(deduped.values());
      throwIfEmpty(allEligible.length === 0);
      const unseen = allEligible.filter((p) => !seenSessionIdsRef.current.has(String(p.id)));
      const seen = allEligible.filter((p) => seenSessionIdsRef.current.has(String(p.id)));

      // Prioritize unseen posts first on refresh, then rotate seen posts so the order feels fresh
      const orderedRaw = diversifyPosts(
        unseen.length > 0
          ? [...unseen, ...seen]
          : isRefresh && seen.length > 1
            ? [...seen.slice(1), seen[0]]
            : seen,
      );

      for (const p of orderedRaw) {
        seenSessionIdsRef.current.add(String(p.id));
      }

      // Hydrate Suggested Friends in background without blocking feed render
      const hydrateSuggestions = async () => {
        const [followersRes, usersSearchRes, suggestionsRes]: any = await Promise.all([
          currentUser?.id ? socialV2Api.getFollowers(currentUser.id).catch(() => null) : Promise.resolve(null),
          usersV2Api.search('').catch(() => null),
          socialV2Api.getSuggestions().catch(() => null),
        ]);
        const userMap = new Map<string, SuggestedUser>();
        const addCandidate = (u: any) => {
          const uid = String(u?.id || u?.userId || '');
          if (!uid || (currentUser?.id && uid === currentUser.id) || userMap.has(uid)) return;
          const uname = String(u?.username || '').trim();
          if (/^qa_/i.test(uname)) return;
          userMap.set(uid, {
            id: uid,
            name: String(u?.name || uname || 'Creator'),
            username: uname || 'creator',
            avatar: u?.avatar ? String(u.avatar) : null,
          });
        };
        const followerRows: any[] = Array.isArray(followersRes?.followers)
          ? followersRes.followers
          : Array.isArray(followersRes?.users)
            ? followersRes.users
            : Array.isArray(followersRes?.data)
              ? followersRes.data
              : [];
        let searchUserRows: any[] = Array.isArray(usersSearchRes?.users)
          ? usersSearchRes.users
          : Array.isArray(usersSearchRes?.data)
            ? usersSearchRes.data
            : Array.isArray(usersSearchRes)
              ? usersSearchRes
              : [];
        if (searchUserRows.length === 0) {
          const fallbackQueries = await Promise.all(
            ['a', 'e', 'i', 'o', 's'].map((q) => usersV2Api.search(q).catch(() => null)),
          );
          for (const r of fallbackQueries) {
            const list: any[] = Array.isArray(r?.users)
              ? r.users
              : Array.isArray(r?.data)
                ? r.data
                : Array.isArray(r)
                  ? r
                  : [];
            searchUserRows = [...searchUserRows, ...list];
          }
        }
        const suggestionRows: any[] = Array.isArray(suggestionsRes?.suggestions)
          ? suggestionsRes.suggestions
          : Array.isArray(suggestionsRes?.users)
            ? suggestionsRes.users
            : Array.isArray(suggestionsRes?.data)
              ? suggestionsRes.data
              : Array.isArray(suggestionsRes)
                ? suggestionsRes
                : [];
        for (const u of suggestionRows) addCandidate(u?.user ?? u);
        for (const u of searchUserRows) addCandidate(u?.user ?? u);
        for (const u of followerRows) addCandidate(u?.user ?? u);
        const shortsRowsForUsers: any[] = [
          ...(Array.isArray(shortsRes?.shorts) ? shortsRes.shorts : []),
          ...(Array.isArray(allShortsRes?.posts) ? allShortsRes.posts : []),
        ];
        for (const p of [...expList, ...allPostsList, ...homeList, ...shortsRowsForUsers]) {
          if (p?.author) addCandidate(p.author);
        }
        const allCandidates = Array.from(userMap.values());
        const unfollowedCandidates = allCandidates.filter((u) => !isFollowingRef.current(u.id));
        setSuggestedUsers(unfollowedCandidates.slice(0, 15));
      };
      hydrateSuggestions().catch(() => {});

      syncMetrics(orderedRaw.map((p) => String(p.id)));

      const mapped = mapFeedRows(orderedRaw);
      setFeedPosts(mapped);
      loadedRef.current = { userId: currentUser?.id, at: Date.now() };
      const shortsFromFeed: any[] = Array.isArray(shortsRes?.shorts) ? shortsRes.shorts : [];
      const shortsFromPosts: any[] = Array.isArray(allShortsRes?.posts) ? allShortsRes.posts : [];
      const seenShorts = new Set<string>();
      const mergedShorts: { id: string; uri: string }[] = [];
      for (const s of [...shortsFromFeed, ...shortsFromPosts]) {
        const sid = String(s?.id || '');
        const uri = String(s?.media?.[0]?.thumbnail_url || s?.media?.[0]?.cdn_url || '');
        if (!sid || !uri || seenShorts.has(sid)) continue;
        seenShorts.add(sid);
        mergedShorts.push({ id: sid, uri });
      }
      setShortsThumbs(mergedShorts);
    } catch (err: unknown) {
      if (loadId !== loadIdRef.current) return;
      if (isRefresh && feedPostsRef.current.length > 0) {
        showInfliqToast({ title: "Couldn't refresh", message: friendlyError(err), kind: 'error' });
      } else {
        setFeedError(err);
        setFeedPosts([]);
      }
    } finally {
      if (loadId === loadIdRef.current) {
        setFeedLoading(false);
        setRefreshing(false);
      }
    }
  }, [currentUser?.id]);

  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current || !loadedRef.current) return;
    const loadId = loadIdRef.current;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const shown = new Set(feedPostsRef.current.map((p) => p.id));
      for (let attempt = 0; attempt < MAX_EMPTY_PAGES; attempt += 1) {
        const { home, post, vision } = nextRef.current;
        if (home === false && post === false && vision === false) return;
        const { soft, throwIfEmpty } = trackFailures();
        const [homeRes, postRes, visionRes]: any[] = await Promise.all([
          home === false ? null : soft(feedV2Api.home(home)),
          post === false ? null : soft(postsV2Api.list({ type: 'post', offset: post })),
          vision === false ? null : soft(postsV2Api.list({ type: 'vision', offset: vision })),
        ]);
        if (loadId !== loadIdRef.current) return;
        // A failed list keeps its position, so the same page is asked for again next time.
        const advance = (offset: number | false, res: any, minRows: number) =>
          offset === false || !res ? offset : rowsOf(res).length < minRows ? (false as const) : offset + POSTS_PAGE_SIZE;
        nextRef.current = {
          home: advance(home, homeRes, 1),
          post: advance(post, postRes, POSTS_PAGE_SIZE),
          vision: advance(vision, visionRes, POSTS_PAGE_SIZE),
        };
        const fresh: any[] = [];
        for (const p of [...rowsOf(homeRes), ...rowsOf(postRes), ...rowsOf(visionRes)]) {
          if (!isFeedRow(p) || shown.has(String(p.id))) continue;
          shown.add(String(p.id));
          fresh.push(p);
        }
        if (fresh.length > 0) {
          for (const p of fresh) seenSessionIdsRef.current.add(String(p.id));
          syncMetrics(fresh.map((p) => String(p.id)));
          const page = mapFeedRows(diversifyPosts(fresh));
          setFeedPosts((prev) => [...prev, ...page]);
          return;
        }
        throwIfEmpty(true);
      }
      nextRef.current = { home: false, post: false, vision: false };
    } catch (err: unknown) {
      if (loadId === loadIdRef.current) setMoreError(err);
    } finally {
      if (loadId === loadIdRef.current) {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      pausedByNavRef.current = false;
      lastPausedPostIdRef.current = null;
      refreshStories().catch(() => {});
      // Keep the list and scroll position when coming back from a post, profile or comments.
      const loaded = loadedRef.current;
      const isCurrent = loaded && loaded.userId === currentUser?.id && Date.now() - loaded.at < FEED_MAX_AGE_MS;
      if (takeHomeFeedStale() || !isCurrent) loadLiveFeed();
      const offLike = realtime.on('post:like', (data: any) => {
        if (data?.postId && typeof data?.likesCount === 'number') {
          appStore.getState().setPostLikeCount(String(data.postId), data.likesCount);
        }
      });
      return () => {
        setIsFocused(false);
        pausedByNavRef.current = true;
        lastPausedPostIdRef.current = activePostIdRef.current;
        setActivePostId(null);
        pauseAllPlayback();
        offLike();
      };
    }, [loadLiveFeed, currentUser?.id]),
  );

  // Live metrics sync while viewing the home feed so likes from other users appear automatically
  useEffect(() => {
    if (!isFocused || feedPosts.length === 0) return;
    return pollWhileActive(() => {
      // Only the posts around the one on screen: a long feed would exceed the server's limit.
      const at = Math.max(0, feedPosts.findIndex((p) => p.id === activePostIdRef.current));
      syncMetrics(feedPosts.slice(Math.max(0, at - 10), at + 20).map((p) => p.id));
    }, 15_000);
  }, [isFocused, feedPosts]);

  const insets = useSafeAreaInsets();
  const [storyUserId, setStoryUserId] = useState<string | null>(null);
  const [shareItem, setShareItem] = useState<ShareTargetItem | null>(null);
  const [morePost, setMorePost] = useState<(FeedPostItem & { verified?: boolean }) | null>(null);
  const { activePostId, muted, setActivePostId, toggleMute } = usePostAudio();
  const pausedByNavRef = useRef(false);
  const activePostIdRef = useRef<string | null>(activePostId);
  const lastPausedPostIdRef = useRef<string | null>(null);
  activePostIdRef.current = activePostId;

  useEffect(() => {
    if (!activePostId || feedPosts.length === 0) return;
    const idx = feedPosts.findIndex((p) => p.id === activePostId);
    if (idx < 0) return;
    const nextPosters: string[] = [];
    for (const candidate of [feedPosts[idx + 1], feedPosts[idx + 2]]) {
      const firstImg = candidate?.images?.[0];
      const uri = typeof firstImg === 'object' && firstImg && 'uri' in firstImg ? String((firstImg as any).uri || '') : '';
      if (uri) nextPosters.push(uri);
    }
    if (nextPosters.length > 0) {
      Image.prefetch(nextPosters).catch(() => {});
    }
  }, [activePostId, feedPosts]);

  useEffect(() => {
    if (feedPosts.length > 0 && !activePostId && !pausedByNavRef.current) {
      setActivePostId(feedPosts[0].id);
    }
  }, [feedPosts, activePostId, setActivePostId]);

  useEffect(() => {
    return onPauseAllPlayback(() => {
      pausedByNavRef.current = true;
      lastPausedPostIdRef.current = activePostIdRef.current;
    });
  }, []);

  const homeViewabilityConfig = useRef({
    itemVisiblePercentThreshold: 75,
    minimumViewTime: 100,
  }).current;

  const onHomeViewableItemsChanged = useRef(({ viewableItems }: any) => {
    if (!Array.isArray(viewableItems) || viewableItems.length === 0) return;
    const eligible = viewableItems.filter((v: any) => v?.isViewable && v?.item?.id);
    if (eligible.length === 0) return;
    const currentId = activePostIdRef.current;
    const stillVisible = eligible.some((v: any) => v.item.id === currentId);
    const chosen = !stillVisible
      ? eligible[0]
      : eligible.length > 1
        ? eligible.find((v: any) => v.item.id !== currentId) ?? eligible[0]
        : eligible[0];
    const nextId = chosen?.item?.id ?? null;
    if (!nextId) return;
    if (pausedByNavRef.current && nextId === lastPausedPostIdRef.current) {
      return;
    }
    pausedByNavRef.current = false;
    lastPausedPostIdRef.current = null;
    if (nextId !== currentId) {
      setActivePostId(nextId);
    }
  }).current;
  const shift = Math.max(insets.top, fx(FIGMA_TOP)) - fx(FIGMA_TOP);
  const y = (fy: number) => shift + fx(fy);
  const abs = (x: number, fy: number, w: number, h: number) => ({
    position: 'absolute' as const,
    left: fx(x),
    top: y(fy),
    width: fx(w),
    height: fx(h),
  });
  const openCreatorProfile = (id: string, name: string) =>
    router.push(`/user/${encodeURIComponent(id)}?name=${encodeURIComponent(name)}` as never);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.surfaceDefault }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      {/* Feed scroll 4:19900: starts at y=104 so Stories scroll naturally with the feed */}
      {feedLoading ? (
        <View style={{ position: 'absolute', left: 0, right: 0, top: y(104), bottom: 0 }}>
          <FeedSkeleton />
        </View>
      ) : feedError ? (
        <View style={{ position: 'absolute', left: 0, right: 0, top: y(104), bottom: 0 }}>
          <LoadError error={feedError} onRetry={() => loadLiveFeed(false)} />
        </View>
      ) : feedPosts.length === 0 ? (
        <View style={{ position: 'absolute', left: 0, right: 0, top: y(104), bottom: 0, paddingVertical: fx(60), alignItems: 'center' }}>
          <StoryList
            onAddStory={() => router.push('/(tabs)/create?mode=story' as never)}
            onOpenUserStory={(uid) => setStoryUserId(uid)}
          />
          <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(14), color: '#667085', marginTop: fx(24) }}>No posts available yet.</Text>
        </View>
      ) : (
        <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: y(104), bottom: 0 }, settle]}>
        <FlatList
          data={feedPosts}
          keyExtractor={(item) => item.id}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: fx(120) + insets.bottom }}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View style={{ marginHorizontal: fx(22), marginTop: fx(8), marginBottom: fx(12), height: fx(137), borderRadius: fx(19), overflow: 'hidden' }}>
              <StoryList
                onAddStory={() => router.push('/(tabs)/create?mode=story' as never)}
                onOpenUserStory={(uid) => setStoryUserId(uid)}
              />
            </View>
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                loadLiveFeed(true);
                refreshStories().catch(() => {});
              }}
              tintColor="#5F03FF"
            />
          }
          onEndReached={loadMore}
          onEndReachedThreshold={1.5}
          ListFooterComponent={<LoadMoreFooter loading={loadingMore} error={moreError} onRetry={loadMore} />}
          initialNumToRender={4}
          maxToRenderPerBatch={4}
          windowSize={5}
          removeClippedSubviews
          viewabilityConfig={homeViewabilityConfig}
          onViewableItemsChanged={onHomeViewableItemsChanged}
          renderItem={({ item: post, index: idx }) => (
            <View>
              <View style={{ marginTop: idx === 0 ? 0 : fx(20) }}>
                <FeedPost
                  post={post}
                  isActive={isFocused && !storyUserId && activePostId === post.id}
                  muted={muted}
                  onToggleMute={toggleMute}
                  onTogglePlay={() => {
                    const resuming = activePostId !== post.id;
                    pausedByNavRef.current = !resuming;
                    lastPausedPostIdRef.current = resuming ? null : post.id;
                    setActivePostId(resuming ? post.id : null);
                  }}
                  onComment={() => openComments({ postId: post.id })}
                  onShare={() => {
                    engagementV2Api.sharePost(post.id, 'in_app').catch(() => {});
                    setShareItem({
                      id: post.id,
                      author: post.username,
                      title: post.caption || '',
                      thumbnail: post.images[0],
                    });
                  }}
                  onOpenProfile={() => openCreatorProfile(post.userId, post.username)}
                  onMore={() => setMorePost(post)}
                />
              </View>
              {idx === 0 && shortsThumbs.length > 0 ? (
                <View style={styles.videoClip}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingHorizontal: fx(16),
                      marginBottom: fx(10),
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: infliqFonts.bold,
                        fontSize: fx(16),
                        color: theme.isDark ? theme.colors.textPrimary : '#101828',
                      }}
                    >
                      INFLIQ Shorts
                    </Text>
                    <TouchableOpacity
                      onPress={() => router.push('/(tabs)/shorts' as never)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="View All INFLIQ Shorts"
                    >
                      <Text
                        style={{
                          fontFamily: infliqFonts.semiBold,
                          fontSize: fx(13),
                          color: '#5F03FF',
                        }}
                      >
                        View All
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: fx(18), paddingHorizontal: fx(14) }}>
                    {shortsThumbs.map((v) => (
                      <TouchableOpacity
                        key={v.id}
                        activeOpacity={0.9}
                        onPress={() =>
                          router.push({
                            pathname: '/(tabs)/shorts',
                            params: { tab: 'shorts', shortId: v.id },
                          } as never)
                        }
                      >
                        <View style={[styles.videoTile, { width: fx(184) }]}>
                          <Image source={{ uri: v.uri }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" />
                        </View>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              ) : null}
              {(idx === 1 || (feedPosts.length === 1 && idx === 0)) && suggestedUsers.some((su) => !isFollowing(su.id)) ? (
                <View style={{ marginTop: fx(20) }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingHorizontal: fx(16),
                      marginBottom: fx(10),
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: infliqFonts.bold,
                        fontSize: fx(16),
                        color: theme.isDark ? theme.colors.textPrimary : '#101828',
                      }}
                    >
                      Suggested Friends
                    </Text>
                    <TouchableOpacity
                      onPress={() => router.push('/search' as never)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="View All Suggested Friends"
                    >
                      <Text
                        style={{
                          fontFamily: infliqFonts.semiBold,
                          fontSize: fx(13),
                          color: '#5F03FF',
                        }}
                      >
                        View All
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ paddingHorizontal: fx(16), gap: fx(12) }}
                  >
                    {suggestedUsers
                      .filter((su) => !isFollowing(su.id))
                      .map((su) => {
                      const followed = isFollowing(su.id);
                      return (
                        <View
                          key={su.id}
                          style={{
                            width: fx(130),
                            borderRadius: fx(18),
                            borderWidth: 1,
                            borderColor: theme.isDark ? theme.colors.borderDefault : '#EAECF0',
                            backgroundColor: theme.isDark ? theme.colors.surfaceCard : '#FFFFFF',
                            padding: fx(12),
                            alignItems: 'center',
                            gap: fx(6),
                          }}
                        >
                          <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() =>
                              router.push(
                                `/user/${encodeURIComponent(su.id)}?name=${encodeURIComponent(su.name)}&username=${encodeURIComponent(su.username)}` as never,
                              )
                            }
                            style={{ alignItems: 'center', gap: fx(6) }}
                          >
                            <UserAvatar uri={su.avatar} size={fx(52)} />
                            <Text
                              style={{
                                fontFamily: infliqFonts.bold,
                                fontSize: fx(13),
                                color: theme.isDark ? theme.colors.textPrimary : '#101828',
                              }}
                              numberOfLines={1}
                            >
                              {su.name}
                            </Text>
                            <Text
                              style={{
                                fontFamily: infliqFonts.regular,
                                fontSize: fx(11),
                                color: theme.isDark ? theme.colors.textSecondary : '#667085',
                              }}
                              numberOfLines={1}
                            >
                              @{su.username}
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => {
                              toggleFollow({
                                id: su.id,
                                name: su.name,
                                handle: su.username,
                                about: '',
                                avatar: su.avatar,
                              });
                              setTimeout(() => refreshStories().catch(() => {}), 500);
                            }}
                            style={{
                              marginTop: fx(4),
                              width: '100%',
                              paddingVertical: fx(6),
                              borderRadius: fx(12),
                              backgroundColor: followed
                                ? theme.isDark
                                  ? theme.colors.surfaceElevated
                                  : '#F3F4F6'
                                : '#5F03FF',
                              alignItems: 'center',
                            }}
                          >
                            <Text
                              style={{
                                fontFamily: infliqFonts.bold,
                                fontSize: fx(12),
                                color: followed
                                  ? theme.isDark
                                    ? theme.colors.textPrimary
                                    : '#101828'
                                  : '#FFFFFF',
                              }}
                            >
                              {followed ? 'Following' : 'Follow'}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null}
            </View>
          )}
        />
        </Animated.View>
      )}

      {/* Top fade: light grey in day mode, deep navy in dark mode */}
      <LinearGradient
        pointerEvents="none"
        colors={
          theme.isDark
            ? ['rgba(11,13,24,0.92)', 'rgba(11,13,24,0.85)', 'rgba(11,13,24,0)']
            : ['rgba(228,228,228,0.9)', 'rgba(228,228,228,0.9)', 'rgba(255,255,255,0)']
        }
        locations={[0, y(36) / y(116), 1]}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, height: y(116) }}
      />

      <RefreshShine active={refreshing} top={y(104)} />

      {/* Header */}
      <TouchableOpacity accessibilityLabel="Messages" onPress={() => router.push('/chat' as never)} style={abs(23, 41, 48, 48)}>
        <Image source={F.chatBtn} style={StyleSheet.absoluteFill} />
      </TouchableOpacity>
      <Image
        source={F.logo}
        style={[abs(174.67, 59, 81.38, 21), theme.isDark && { tintColor: '#FFFFFF' }]}
        contentFit="contain"
      />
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
    marginTop: fx(20),
    width: '100%',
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
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(10),
    marginRight: fx(8),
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
    justifyContent: 'flex-start',
    marginTop: fx(14),
    paddingTop: fx(6),
    paddingHorizontal: 0,
  },
  cardActionBtn: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: fx(5),
    paddingVertical: fx(4),
    paddingHorizontal: fx(16),
  },
  cardActionCount: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(13),
  },
  cardActionDiv: {
    width: 1,
    height: fx(28),
  },
  themeToggleBtn: {
    borderRadius: fx(24),
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
});

import { language } from '../../i18n/app';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { pickVideoUrl } from '../../services/media/videoSource';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BadgeCheck, Eye, Image as ImageIcon, Link2, MoreVertical, Play, QrCode, Share2, X } from 'lucide-react-native';
import { ChevronLeft } from '../../components/ui/arrows';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ReportModal } from '../../components/safety/ReportModal';
import { showInfliqToast } from '../../components/ui/InfliqToast';
import { StoryViewer } from '../../components/stories/StoryViewer';
import { ProfilePostsFeedModal, type ProfileFeedPost } from '../../components/profile/ProfilePostsFeedModal';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { useAuth } from '../../hooks/useAuth';
import { useFollowing } from '../../hooks/useFollowing';
import { isNearEnd, useAuthorPosts } from '../../hooks/useAuthorPosts';
import { LoadError, LoadMoreFooter } from '../../components/ui/LoadError';
import { useStories } from '../../hooks/useStories';
import { engagementV2Api, postsV2Api, socialV2Api, usersV2Api } from '../../services/infliqApi';
import { fx, infliqFonts, useTheme } from '../../theme';

const A = {
  avatarRing: require('../../assets/figma/profile/avatar-ring.svg'),
  tabGrid: require('../../assets/figma/profile/tab-grid.svg'),
  tabPlay: require('../../assets/figma/profile/tab-play.svg'),
  tabSaved: require('../../assets/figma/profile/tab-saved.svg'),
  tabLiked: require('../../assets/figma/profile/tab-liked.svg'),
  tabTagged: require('../../assets/figma/profile/tab-tagged.svg'),
};

export default function CreatorProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const { theme } = useTheme();
  const { user: authUser } = useAuth();
  const { isFollowing, toggleFollow } = useFollowing();
  const { orderedUsers } = useStories();
  const params = useLocalSearchParams<{ id: string; name?: string; username?: string }>();

  const [liveUser, setLiveUser] = useState<any>(null);
  const [liveStats, setLiveStats] = useState<{ followers?: number; following?: number } | null>(null);
  const author = useAuthorPosts();
  const { posts: livePosts, shorts: liveShorts, refresh: refreshAuthorPosts } = author;
  const [contentLoading, setContentLoading] = useState(true);
  const [userError, setUserError] = useState<unknown>(null);
  const [extraErrors, setExtraErrors] = useState<{ saved?: unknown; liked?: unknown; tagged?: unknown }>({});
  const [reloadKey, setReloadKey] = useState(0);
  const [liveSaved, setLiveSaved] = useState<any[]>([]);
  const [liveLiked, setLiveLiked] = useState<any[]>([]);
  const [liveTagged, setLiveTagged] = useState<any[]>([]);
  const [liveStoryItem, setLiveStoryItem] = useState<{ id: string; mediaUrl: string; caption?: string } | null>(null);
  const [showAvatarOptions, setShowAvatarOptions] = useState(false);
  const [showProfileImage, setShowProfileImage] = useState(false);
  const [selectedGalleryImg, setSelectedGalleryImg] = useState<any>(null);
  const [postsFeedIndex, setPostsFeedIndex] = useState<number | null>(null);
  const [showStoryViewer, setShowStoryViewer] = useState(false);
  const [showLiveStoryModal, setShowLiveStoryModal] = useState(false);
  const [reportUserOpen, setReportUserOpen] = useState(false);
  const [isBlockedUser, setIsBlockedUser] = useState(false);

  const handleSafetyMenu = () => {
    Alert.alert(creator.name || 'User Options', undefined, [
      {
        text: 'Report User',
        onPress: () => setReportUserOpen(true),
      },
      {
        text: isBlockedUser ? 'Unblock User' : 'Block User',
        style: isBlockedUser ? 'default' : 'destructive',
        onPress: async () => {
          try {
            if (isBlockedUser) {
              await socialV2Api.unblockUser(creator.id);
              setIsBlockedUser(false);
              showInfliqToast({ title: 'Unblocked', message: `@${creator.handle || creator.name} has been unblocked.`, kind: 'info' });
            } else {
              await socialV2Api.blockUser(creator.id);
              setIsBlockedUser(true);
              showInfliqToast({ title: 'Blocked', message: `@${creator.handle || creator.name} can no longer message or call you.`, kind: 'info' });
            }
          } catch (err: any) {
            showInfliqToast({ title: 'Action Failed', message: err?.message || 'Unable to update block status.', kind: 'error' });
          }
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  useEffect(() => {
    const id = String(params.id || '');
    const unameParam = typeof params.username === 'string' ? params.username.trim() : '';
    if (!id && !unameParam) {
      setContentLoading(false);
      return;
    }
    let mounted = true;
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const isUuid = uuidRegex.test(id);
    setContentLoading(true);
    setUserError(null);
    setExtraErrors({});

    const loadForUuid = (resolvedId: string) => {
      if (!mounted) return;
      if (!uuidRegex.test(resolvedId)) {
        setContentLoading(false);
        return;
      }
      socialV2Api
        .getStats(resolvedId)
        .then((res: any) => {
          if (!mounted) return;
          const st = res?.stats ?? res;
          if (st) {
            setLiveStats({ followers: st.followersCount, following: st.followingCount });
          }
        })
        .catch(() => {});
      Promise.all([
        refreshAuthorPosts(resolvedId),
        postsV2Api.list().catch((error: unknown) => {
          if (mounted) setExtraErrors((prev) => ({ ...prev, tagged: error }));
          return null;
        }),
      ]).then(([content, allRes]: any) => {
        if (!mounted || !content) return;
        setContentLoading(false);
        const allPosts: any[] = Array.isArray(allRes?.posts)
          ? allRes.posts
          : Array.isArray(allRes?.data)
            ? allRes.data
            : Array.isArray(allRes)
              ? allRes
              : [];
        const unameHint = String(params.name || unameParam || '').trim().toLowerCase();
        const taggedArr = allPosts.filter((p) => {
          const ids: any[] = Array.isArray(p?.tagged_user_ids) ? p.tagged_user_ids : [];
          const tus: any[] = Array.isArray(p?.taggedUsers) ? p.taggedUsers : [];
          const cap = String(p?.caption || '').toLowerCase();
          return (
            ids.some((tid) => String(tid) === String(resolvedId)) ||
            tus.some((tu) => String(tu?.id || tu?.userId || '') === String(resolvedId)) ||
            (!!unameHint && cap.includes(`@${unameHint}`))
          );
        });
        setLiveTagged(taggedArr);
      });
    };

    const userPromise = isUuid
      ? usersV2Api.getUserById(id).catch(() => (unameParam ? usersV2Api.getByUsername(unameParam) : null))
      : usersV2Api.getByUsername(unameParam || id);

    userPromise
      .then((res: any) => {
        if (!mounted) return;
        const u = res?.user ?? res;
        if (u && (u.name || u.username)) setLiveUser(u);
        if (!isUuid && u?.id) {
          loadForUuid(String(u.id));
        } else if (!isUuid) {
          setContentLoading(false);
        }
      })
      .catch((error: unknown) => {
        if (!mounted) return;
        setUserError(error);
        // Without a user id there is nothing else to wait for.
        if (!isUuid) setContentLoading(false);
      });

    if (isUuid) {
      loadForUuid(id);
    }

    if (authUser?.id && String(authUser.id) === id) {
      Promise.all([
        engagementV2Api.getSaved().catch((error: unknown) => {
          if (mounted) setExtraErrors((prev) => ({ ...prev, saved: error }));
          return null;
        }),
        engagementV2Api.getActivity().catch((error: unknown) => {
          if (mounted) setExtraErrors((prev) => ({ ...prev, liked: error }));
          return null;
        }),
      ]).then(([sv, act]: any) => {
        if (!mounted) return;
        const rawSaved: any[] = Array.isArray(sv?.saved)
          ? sv.saved
          : Array.isArray(sv?.posts)
            ? sv.posts
            : Array.isArray(sv?.items)
              ? sv.items
              : Array.isArray(sv)
                ? sv
                : [];
        setLiveSaved(rawSaved.map((s: any) => s?.post ?? s).filter(Boolean));

        const rawLikes: any[] = Array.isArray(act?.activity?.likes)
          ? act.activity.likes
          : Array.isArray(act?.likes)
            ? act.likes
            : Array.isArray(act?.activity)
              ? act.activity.filter((a: any) => a.type === 'like' || a.post)
              : Array.isArray(act)
                ? act
                : [];
        setLiveLiked(rawLikes.map((a: any) => a?.post ?? a).filter(Boolean));
      });
    } else {
      setLiveSaved([]);
      setLiveLiked([]);
    }
    postsV2Api
      .listStories()
      .then((res: any) => {
        if (!mounted) return;
        const rows = Array.isArray(res?.stories)
          ? res.stories
          : Array.isArray(res?.posts)
            ? res.posts
            : Array.isArray(res?.data)
              ? res.data
              : Array.isArray(res)
                ? res
                : [];
        const match = rows.find((s: any) => {
          const aid = String(s.author_id || s.authorId || s.author?.id || s.userId || '');
          if (aid !== id) return false;
          const now = Date.now();
          const expRaw = s?.expires_at || s?.expiresAt;
          if (expRaw) {
            const expMs = new Date(expRaw).getTime();
            if (Number.isFinite(expMs) && expMs <= now) return false;
          }
          const createdRaw = s?.createdAt || s?.created_at;
          if (createdRaw) {
            const createdMs = new Date(createdRaw).getTime();
            if (Number.isFinite(createdMs) && now - createdMs >= 24 * 60 * 60 * 1000) return false;
          }
          return true;
        });
        const firstMedia = Array.isArray(match?.media) ? match.media[0] : null;
        const mediaUrl =
          firstMedia?.cdn_url ||
          firstMedia?.url ||
          firstMedia?.hls_url ||
          firstMedia?.thumbnail_url ||
          match?.mediaUrl ||
          match?.imageUrl ||
          match?.thumbnailUrl ||
          '';
        if (match && mediaUrl) {
          setLiveStoryItem({
            id: String(match.id),
            mediaUrl: String(mediaUrl),
            caption: match.caption ? String(match.caption) : undefined,
          });
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [params.id, reloadKey, refreshAuthorPosts]);

  const baseCreator = {
    id: String(params.id || ''),
    name: String(params.name || params.username || 'User'),
    handle: String(params.username || params.name || '').replace(/^@/, ''),
    verified: false,
    bio: [] as string[],
    avatar: null as { uri: string } | null,
    stats: {
      // A dash means "not known yet" or "couldn't load"; 0 would look like a real count.
      followers: typeof liveStats?.followers === 'number' ? String(liveStats.followers) : '–',
      following: typeof liveStats?.following === 'number' ? String(liveStats.following) : '–',
      posts: contentLoading ? '–' : author.postsCount,
      shorts: contentLoading ? '–' : author.shortsCount,
    },
  };

  const creator = liveUser
    ? {
        ...baseCreator,
        name: liveUser.name || liveUser.username || baseCreator.name,
        verified: typeof liveUser.isVerified === 'boolean' ? liveUser.isVerified : baseCreator.verified,
        bio: liveUser.bio ? [liveUser.bio] : baseCreator.bio,
        avatar: liveUser.avatar ? { uri: liveUser.avatar } : baseCreator.avatar,
      }
    : baseCreator;
  const isOwnProfile = Boolean(
    authUser?.id &&
      (String(authUser.id) === String(params.id || '') ||
        (liveUser?.id && String(authUser.id) === String(liveUser.id))),
  );
  const following = isFollowing(creator.id);
  const [tab, setTab] = useState<'grid' | 'shorts' | 'saved' | 'liked' | 'tagged'>('grid');
  const pagedTab = tab === 'grid' ? 'posts' : tab === 'shorts' ? 'shorts' : null;
  const tabItems = { grid: livePosts, shorts: liveShorts, saved: liveSaved, liked: liveLiked, tagged: liveTagged }[tab];
  const tabError =
    userError ?? (tab === 'grid' ? author.postsError : tab === 'shorts' ? author.shortsError : extraErrors[tab]);
  const scrollRef = useRef<ScrollView>(null);
  const tabsYRef = useRef(0);

  const matchedStoryUser = orderedUsers.find((u) => {
    if (!u.items?.length) return false;
    const uName = String(u.username || '').toLowerCase();
    const cHandle = String(creator.handle || '').toLowerCase();
    const cName = String(creator.name || '').toLowerCase();
    return u.userId === creator.id || (!!uName && (uName === cHandle || uName === cName));
  });
  const hasStory = !!matchedStoryUser || !!liveStoryItem;

  const handleAvatarPress = () => {
    if (hasStory) {
      setShowAvatarOptions(true);
    } else {
      setShowProfileImage(true);
    }
  };

  const handleOpenStory = () => {
    setShowAvatarOptions(false);
    if (matchedStoryUser) {
      setShowStoryViewer(true);
    } else if (liveStoryItem) {
      setShowLiveStoryModal(true);
    }
  };

  const textPrimary = theme.isDark ? theme.colors.textPrimary : '#000000';
  const textSecondary = theme.isDark ? theme.colors.textSecondary : '#667085';
  const circleBg = theme.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)';
  const pillBg = theme.isDark ? '#161B2E' : '#EFEFEF';
  const topOffset = Math.max(insets.top, fx(40));
  const sidePad = fx(16);
  const colGap = fx(10);
  const tileWidth = Math.floor((screenWidth - sidePad * 2 - colGap) / 2);
  const postHeight = Math.round(tileWidth * 1.05);
  const shortHeight = Math.round(tileWidth * 1.55);

  const stats = [
    { label: 'Following', value: creator.stats.following },
    { label: 'Followers', value: creator.stats.followers },
    { label: 'Posts', value: creator.stats.posts },
    { label: 'Shorts', value: creator.stats.shorts },
  ];

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.surfaceDefault }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      {!theme.isDark && (
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(228,228,228,0.9)', 'rgba(228,228,228,0.9)', 'rgba(255,255,255,0)']}
          locations={[0, 0.35, 1]}
          style={[styles.topFade, { height: topOffset + fx(190) }]}
        />
      )}

      {/* Header */}
      <View style={[styles.header, { top: topOffset }]}>
        <Pressable
          onPress={() => router.back()}
          accessibilityLabel="Back"
          style={[styles.circleBtn, { backgroundColor: circleBg }]}
        >
          <ChevronLeft size={22} color={textPrimary} />
        </Pressable>

        <View style={styles.headerNameRow}>
          <Text style={[styles.headerName, { color: textPrimary }]}>{creator.name}</Text>
          {creator.verified && <BadgeCheck size={17} color="#5F03FF" />}
        </View>

        {authUser?.id && String(authUser.id) !== String(creator.id) ? (
          <Pressable
            onPress={handleSafetyMenu}
            accessibilityLabel="User safety options"
            style={[styles.circleBtn, { backgroundColor: circleBg }]}
          >
            <MoreVertical size={20} color={textPrimary} />
          </Pressable>
        ) : (
          <View style={{ width: fx(44) }} />
        )}
      </View>

      <ReportModal
        visible={reportUserOpen}
        targetType="user"
        targetId={creator.id}
        targetLabel={creator.name || 'profile'}
        onClose={() => setReportUserOpen(false)}
      />

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{
          paddingTop: topOffset + fx(68),
          paddingBottom: insets.bottom + fx(36),
        }}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={100}
        onScroll={(e) => {
          if (pagedTab && isNearEnd(e)) author.loadMore(pagedTab);
        }}
      >
        {/* Avatar + Stats */}
        <View style={styles.topRow}>
          <Pressable
            onPress={handleAvatarPress}
            accessibilityLabel="Profile photo options"
            style={styles.avatarBox}
          >
            <Image source={creator.avatar} style={styles.avatarImg} contentFit="cover" />
            <Image source={A.avatarRing} style={styles.avatarRing} />
          </Pressable>

          <View style={styles.statsRow}>
            {stats.map((s) => (
              <TouchableOpacity
                key={s.label}
                activeOpacity={0.7}
                onPress={() => {
                  if (s.label === 'Following') {
                    router.push(
                      `/following-list?userId=${encodeURIComponent(creator.id)}&name=${encodeURIComponent(creator.name)}` as never,
                    );
                  } else if (s.label === 'Followers') {
                    router.push(
                      `/followers-list?userId=${encodeURIComponent(creator.id)}&name=${encodeURIComponent(creator.name)}` as never,
                    );
                  } else if (s.label === 'Posts') {
                    setTab('grid');
                    scrollRef.current?.scrollTo({
                      y: Math.max(0, tabsYRef.current - topOffset - fx(68)),
                      animated: true,
                    });
                  } else if (s.label === 'Shorts') {
                    setTab('shorts');
                    scrollRef.current?.scrollTo({
                      y: Math.max(0, tabsYRef.current - topOffset - fx(68)),
                      animated: true,
                    });
                  }
                }}
                style={[styles.statCol, language !== 'en' && { flex: 1 }]}
              >
                <Text style={[styles.statNum, { color: textPrimary }]}>{s.value}</Text>
                <Text style={[styles.statLabel, language !== 'en' && styles.statLabelFit]} {...(language !== 'en' ? { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.55 } : {})}>{s.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Bio */}
        <View style={styles.bioBlock}>
          <Text style={[styles.bioTitle, { color: textPrimary }]}>{creator.role}</Text>
          <Text style={[styles.bioLine, { color: textSecondary }]}>{creator.bio}</Text>
          <Text style={styles.bioEmail}>{creator.email}</Text>
        </View>

        {/* Action Buttons: Edit Profile on own profile; Follow + Message on other users */}
        {isOwnProfile ? (
          <View style={styles.btnRow}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push('/edit-profile' as never)}
              style={[styles.pill, { backgroundColor: pillBg }]}
            >
              <Text style={[styles.pillText, { color: textPrimary }]}>Edit Profile</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.btnRow}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() =>
                toggleFollow({
                  id: creator.id,
                  name: creator.name,
                  handle: creator.handle,
                  about: creator.role,
                })
              }
              style={[
                styles.pill,
                following ? { backgroundColor: pillBg } : { backgroundColor: '#5F03FF' },
              ]}
            >
              <Text style={[styles.pillText, { color: following ? textPrimary : '#FFFFFF' }]}>
                {following ? 'Following' : 'Follow'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push(`/chat/${creator.id}?name=${encodeURIComponent(creator.name)}` as never)}
              style={[styles.pill, { backgroundColor: pillBg }]}
            >
              <Text style={[styles.pillText, { color: textPrimary }]}>Message</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Tabs */}
        <View
          style={styles.tabsRow}
          onLayout={(e) => {
            tabsYRef.current = e.nativeEvent.layout.y;
          }}
        >
          {[
            { key: 'grid' as const, src: A.tabGrid },
            { key: 'shorts' as const, src: A.tabPlay },
            { key: 'saved' as const, src: A.tabSaved },
            { key: 'liked' as const, src: A.tabLiked },
            { key: 'tagged' as const, src: A.tabTagged },
          ].map((t) => {
            const active = tab === t.key;
            return (
              <Pressable key={t.key} onPress={() => setTab(t.key)} style={styles.tabBtn}>
                <Image
                  source={t.src}
                  style={[styles.tabIcon, theme.isDark && { tintColor: '#FFFFFF' }, !active && { opacity: 0.45 }]}
                  contentFit="contain"
                />
                {active && <View style={styles.tabUnderline} />}
              </Pressable>
            );
          })}
        </View>

        {/* 2-Column Aligned Grid: Posts, Shorts, Saved, Liked, Tagged */}
        {contentLoading && tabItems.length === 0 ? (
          <ActivityIndicator color="#5F03FF" style={{ paddingVertical: fx(48) }} />
        ) : tabItems.length === 0 && tabError ? (
          <LoadError error={tabError} onRetry={() => setReloadKey((k) => k + 1)} />
        ) : tab === 'shorts' ? (
          liveShorts.length === 0 ? (
            <View style={{ paddingVertical: fx(48), alignItems: 'center' }}>
              <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(14), color: textSecondary }}>
                No shorts yet.
              </Text>
            </View>
          ) : (
            <View style={[styles.grid, { paddingHorizontal: sidePad, gap: colGap }]}>
              {liveShorts.map((shortItem, i) => {
                const thumbUrl =
                  shortItem?.media?.[0]?.thumbnail_url ||
                  shortItem?.media?.[0]?.cdn_url ||
                  shortItem?.media?.[0]?.thumbnailUrl ||
                  shortItem?.media?.[0]?.url ||
                  null;
                return (
                  <TouchableOpacity
                    key={shortItem?.id || `short-${i}`}
                    activeOpacity={0.9}
                    onPress={() =>
                      router.push(
                        `/(tabs)/shorts?authorId=${encodeURIComponent(creator.id)}&shortId=${encodeURIComponent(String(shortItem?.id || ''))}` as never,
                      )
                    }
                    style={[styles.gridTile, { width: tileWidth, height: shortHeight }]}
                  >
                    {thumbUrl ? (
                      <Image source={{ uri: thumbUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />
                    ) : null}
                    <LinearGradient
                      colors={['transparent', 'rgba(0,0,0,0.65)']}
                      style={styles.shortGradient}
                    />
                    <View style={styles.shortBadge}>
                      <Play size={12} color="#FFFFFF" fill="#FFFFFF" />
                      <Text style={styles.shortViews}>
                        {String(shortItem?.viewersCount ?? shortItem?.viewers_count ?? shortItem?.views_count ?? shortItem?.viewsCount ?? 0)}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )
        ) : (() => {
          const activeList =
            tab === 'grid'
              ? livePosts
              : tab === 'saved'
                ? liveSaved
                : tab === 'liked'
                  ? liveLiked
                  : liveTagged;
          const emptyMsg =
            tab === 'grid'
              ? 'No posts yet.'
              : tab === 'saved'
                ? 'No saved posts yet.'
                : tab === 'liked'
                  ? 'No liked posts yet.'
                  : 'No tagged posts yet.';
          if (activeList.length === 0) {
            return (
              <View style={{ paddingVertical: fx(48), alignItems: 'center' }}>
                <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(14), color: textSecondary }}>
                  {emptyMsg}
                </Text>
              </View>
            );
          }
          return (
            <View style={[styles.grid, { paddingHorizontal: sidePad, gap: colGap }]}>
              {activeList.map((post, i) => {
                const mediaUrl =
                  post?.media?.[0]?.thumbnail_url ||
                  post?.media?.[0]?.cdn_url ||
                  post?.media?.[0]?.thumbnailUrl ||
                  post?.media?.[0]?.url ||
                  post?.playback?.thumbnailUrl ||
                  post?.playback?.cdnUrl ||
                  post?.imageUrl ||
                  null;
                const rawKind = String(post?.type || post?.postType || '').toLowerCase();
                const isShortItem = rawKind === 'short';
                const isVisionItem = rawKind === 'vision' || Boolean(post?.isVision);
                const rawVideoUrl = String(
                  post?.playback?.hlsUrl ||
                    post?.playback?.cdnUrl ||
                    post?.playbackUrl ||
                    post?.videoUrl ||
                    (post?.media?.[0]?.kind === 'video' ? post?.media?.[0]?.cdn_url || post?.media?.[0]?.url : '') ||
                    '',
                );
                const isVideoItem =
                  isShortItem ||
                  isVisionItem ||
                  post?.media?.[0]?.kind === 'video' ||
                  /\.(mp4|mov|m4v|webm|mkv|m3u8)(\?|$)/i.test(String(rawVideoUrl || mediaUrl || ''));
                return (
                  <TouchableOpacity
                    key={post?.id || `${tab}-${i}`}
                    activeOpacity={0.9}
                    onPress={() => {
                      if (isShortItem && post?.id) {
                        router.push({
                          pathname: '/(tabs)/shorts',
                          params: { tab: 'shorts', shortId: String(post.id) },
                        } as never);
                      } else if ((isVisionItem || isVideoItem) && post?.id) {
                        router.push({
                          pathname: '/(tabs)/shorts',
                          params: { tab: 'vision', visionId: String(post.id), openedAt: String(Date.now()) },
                        } as never);
                      } else if (tab === 'grid') {
                        setPostsFeedIndex(i);
                      } else if (mediaUrl) {
                        setSelectedGalleryImg({ uri: mediaUrl });
                      }
                    }}
                    style={[styles.gridTile, { width: tileWidth, height: postHeight }]}
                  >
                    {mediaUrl ? (
                      <Image source={{ uri: mediaUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />
                    ) : (
                      <View
                        style={[
                          StyleSheet.absoluteFill,
                          {
                            padding: fx(12),
                            justifyContent: 'center',
                            backgroundColor: theme.isDark ? '#161B2E' : '#F4F4F6',
                          },
                        ]}
                      >
                        <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(13), color: textPrimary }} numberOfLines={4}>
                          {post?.caption || post?.content || 'Post'}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          );
        })()}
        {pagedTab ? (
          <LoadMoreFooter
            loading={author.loadingMore === pagedTab}
            error={author.moreError?.tab === pagedTab ? author.moreError.error : null}
            onRetry={() => author.loadMore(pagedTab)}
          />
        ) : null}
      </ScrollView>

      {/* Two-option sheet when user has an active story */}
      <Modal
        visible={showAvatarOptions}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAvatarOptions(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowAvatarOptions(false)}>
          <Pressable
            style={[
              styles.optionSheet,
              {
                backgroundColor: theme.isDark ? '#161B2E' : '#FFFFFF',
                paddingBottom: Math.max(insets.bottom, fx(16)) + fx(8),
              },
            ]}
            onPress={() => {}}
          >
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: textPrimary }]}>{creator.name}</Text>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                setShowAvatarOptions(false);
                setShowProfileImage(true);
              }}
              style={[styles.optionBtn, { backgroundColor: pillBg }]}
            >
              <ImageIcon size={20} color={textPrimary} />
              <Text style={[styles.optionText, { color: textPrimary }]}>View Profile Image</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleOpenStory}
              style={[styles.optionBtn, { backgroundColor: '#5F03FF' }]}
            >
              <Eye size={20} color="#FFFFFF" />
              <Text style={[styles.optionText, { color: '#FFFFFF' }]}>View Story</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Full-screen profile image preview (matching My Profile view) */}
      <Modal
        visible={showProfileImage}
        transparent={false}
        animationType="fade"
        onRequestClose={() => setShowProfileImage(false)}
      >
        <View style={styles.fullProfileRoot}>
          {liveUser?.avatar ? (
            <Image
              source={{ uri: liveUser.avatar }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              blurRadius={45}
            />
          ) : null}
          <LinearGradient
            colors={['rgba(245,245,247,0.92)', 'rgba(210,206,198,0.88)', 'rgba(138,132,120,0.92)']}
            style={StyleSheet.absoluteFill}
          />

          <View style={[styles.fullProfileHeader, { paddingTop: Math.max(insets.top, fx(20)) + fx(8) }]}>
            <View style={{ width: fx(40) }} />
            <Text style={styles.fullHeaderHandle} numberOfLines={1}>
              {liveUser?.username ? `@${liveUser.username}` : creator.name}
            </Text>
            <TouchableOpacity
              onPress={() => setShowProfileImage(false)}
              style={styles.fullHeaderIconBtn}
              accessibilityLabel="Close profile image"
            >
              <X size={24} color="#101828" />
            </TouchableOpacity>
          </View>

          <View style={styles.fullCenterWrap}>
            {liveUser?.avatar ? (
              <Image source={{ uri: liveUser.avatar }} style={styles.fullAvatarCircle} contentFit="cover" />
            ) : (
              <UserAvatar uri={null} size={fx(240)} />
            )}
          </View>

          <View style={[styles.fullActionsRow, { paddingBottom: Math.max(insets.bottom, fx(20)) + fx(24) }]}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                const handle = liveUser?.username ? `@${liveUser.username}` : creator.name;
                Share.share({
                  message: `Check out ${creator.name} on INFLIQ (${handle})`,
                }).catch(() => {});
              }}
              style={styles.fullActionItem}
            >
              <View style={styles.fullActionCircle}>
                <Share2 size={22} color="#101828" />
              </View>
              <Text style={styles.fullActionLabel}>Share profile</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={async () => {
                const profileUrl = `https://infliq.app/@${liveUser?.username || creator.id}`;
                try {
                  const Clipboard = require('expo-clipboard');
                  if (Clipboard?.setStringAsync) {
                    await Clipboard.setStringAsync(profileUrl);
                  }
                } catch {
                  /* ignore if clipboard unavailable */
                }
                Alert.alert('Link Copied', profileUrl);
              }}
              style={styles.fullActionItem}
            >
              <View style={styles.fullActionCircle}>
                <Link2 size={22} color="#101828" />
              </View>
              <Text style={styles.fullActionLabel}>Copy link</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                const handle = liveUser?.username ? `@${liveUser.username}` : creator.name;
                Alert.alert('Profile QR Code', `INFLIQ Profile: ${handle}\nhttps://infliq.app/@${liveUser?.username || creator.id}`);
              }}
              style={styles.fullActionItem}
            >
              <View style={styles.fullActionCircle}>
                <QrCode size={22} color="#101828" />
              </View>
              <Text style={styles.fullActionLabel}>QR code</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Story Viewer for matched story user */}
      {matchedStoryUser && (
        <StoryViewer
          visible={showStoryViewer}
          initialUserId={matchedStoryUser.userId}
          onClose={() => setShowStoryViewer(false)}
        />
      )}

      {/* Live story viewer fallback when story comes from API */}
      <Modal
        visible={showLiveStoryModal}
        transparent={false}
        animationType="fade"
        onRequestClose={() => setShowLiveStoryModal(false)}
      >
        <View style={styles.liveStoryRoot}>
          <Pressable
            onPress={() => setShowLiveStoryModal(false)}
            accessibilityLabel="Close story"
            style={[styles.previewCloseBtn, { top: Math.max(insets.top, fx(20)) + fx(8) }]}
          >
            <X size={24} color="#FFFFFF" />
          </Pressable>
          {liveStoryItem && (
            <Image
              source={{ uri: liveStoryItem.mediaUrl }}
              style={StyleSheet.absoluteFill}
              contentFit="contain"
            />
          )}
          {liveStoryItem?.caption ? (
            <View style={[styles.liveStoryCaptionBox, { bottom: Math.max(insets.bottom, fx(20)) + fx(16) }]}>
              <Text style={styles.liveStoryCaption}>{liveStoryItem.caption}</Text>
            </View>
          ) : null}
        </View>
      </Modal>

      {/* Full-screen gallery post image preview */}
      <ProfilePostsFeedModal
        visible={postsFeedIndex !== null}
        title="Posts"
        posts={livePosts.map((post): ProfileFeedPost => {
          const med = post?.media?.[0];
          const thumb =
            med?.thumbnail_url ||
            med?.thumbnailUrl ||
            post?.playback?.thumbnailUrl ||
            med?.cdn_url ||
            med?.url ||
            post?.imageUrl ||
            null;
          const vUrl =
            pickVideoUrl(med?.kind === 'video' ? med : null, post?.playback, post?.playbackUrl || post?.videoUrl) || null;
          const rawKind = String(post?.type || post?.postType || '').toLowerCase();
          const isShortItem = rawKind === 'short';
          const isVisionItem = rawKind === 'vision' || Boolean(post?.isVision);
          const isVid =
            Boolean(vUrl) ||
            isShortItem ||
            isVisionItem ||
            med?.kind === 'video' ||
            /\.(mp4|mov|m4v|webm|mkv|m3u8)(\?|$)/i.test(String(thumb || ''));
          return {
            id: String(post?.id || ''),
            authorId: String(post?.author_id || post?.author?.id || creator.id),
            authorName: String(post?.author?.name || creator.name),
            authorUsername: String(post?.author?.username || creator.handle),
            authorAvatar: post?.author?.avatar ? String(post.author.avatar) : liveUser?.avatar || null,
            imageUrl: thumb ? String(thumb) : null,
            videoUrl: vUrl ? String(vUrl) : undefined,
            isVideo: isVid,
            type: rawKind || undefined,
            isVision: isVisionItem,
            isShort: isShortItem,
            caption: String(post?.caption || post?.content || ''),
            likesCount: Number(post?.likes_count ?? post?.likesCount ?? 0),
            commentsCount: Number(post?.comments_count ?? post?.commentsCount ?? 0),
            sharesCount: Number(post?.shares_count ?? post?.sharesCount ?? 0),
          };
        })}
        initialIndex={postsFeedIndex ?? 0}
        currentUserId={authUser?.id}
        onDeleted={author.removePost}
        onEndReached={() => author.loadMore('posts')}
        onClose={() => setPostsFeedIndex(null)}
      />
      <Modal
        visible={!!selectedGalleryImg}
        transparent={false}
        animationType="fade"
        onRequestClose={() => setSelectedGalleryImg(null)}
      >
        <View style={styles.liveStoryRoot}>
          <Pressable
            onPress={() => setSelectedGalleryImg(null)}
            accessibilityLabel="Close post image"
            style={[styles.previewCloseBtn, { top: Math.max(insets.top, fx(20)) + fx(8) }]}
          >
            <X size={24} color="#FFFFFF" />
          </Pressable>
          {selectedGalleryImg ? (
            <Image source={selectedGalleryImg} style={StyleSheet.absoluteFill} contentFit="contain" />
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topFade: { position: 'absolute', top: 0, left: 0, right: 0 },
  header: {
    position: 'absolute',
    left: fx(20),
    right: fx(20),
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  circleBtn: {
    width: fx(44),
    height: fx(44),
    borderRadius: fx(22),
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(6),
  },
  headerName: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(18),
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: fx(22),
    gap: fx(18),
  },
  avatarBox: {
    width: fx(75),
    height: fx(75),
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: fx(69),
    height: fx(69),
    borderRadius: fx(34.5),
  },
  avatarRing: {
    position: 'absolute',
    width: fx(75),
    height: fx(75),
  },
  statsRow: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statCol: {
    alignItems: 'center',
  },
  statNum: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(18),
  },
  /** Long words in other languages use the whole column and shrink to fit. */
  statLabelFit: { alignSelf: 'stretch', textAlign: 'center', paddingHorizontal: 1 },
  statLabel: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(11.5),
    color: '#939393',
    marginTop: fx(2),
  },
  bioBlock: {
    paddingHorizontal: fx(22),
    marginTop: fx(16),
    gap: fx(4),
  },
  bioTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(15),
  },
  bioLine: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(13.5),
    lineHeight: fx(19),
  },
  bioEmail: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(13),
    color: '#5F03FF',
  },
  btnRow: {
    flexDirection: 'row',
    paddingHorizontal: fx(22),
    marginTop: fx(18),
    gap: fx(14),
  },
  pill: {
    flex: 1,
    height: fx(44),
    borderRadius: fx(50),
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(14),
  },
  tabsRow: {
    flexDirection: 'row',
    marginTop: fx(22),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E4E4E4',
  },
  tabBtn: {
    flex: 1,
    height: fx(44),
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIcon: {
    width: fx(20),
    height: fx(20),
  },
  tabUnderline: {
    position: 'absolute',
    bottom: 0,
    width: fx(44),
    height: fx(2.5),
    borderRadius: fx(2),
    backgroundColor: '#5F03FF',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingTop: fx(14),
  },
  gridTile: {
    borderRadius: fx(16),
    overflow: 'hidden',
    backgroundColor: '#E5E7EB',
  },
  shortGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: fx(56),
  },
  shortBadge: {
    position: 'absolute',
    left: fx(10),
    bottom: fx(10),
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(5),
  },
  shortViews: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(12),
    color: '#FFFFFF',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  optionSheet: {
    borderTopLeftRadius: fx(24),
    borderTopRightRadius: fx(24),
    paddingHorizontal: fx(20),
    paddingTop: fx(12),
    gap: fx(12),
  },
  sheetHandle: {
    alignSelf: 'center',
    width: fx(40),
    height: fx(4),
    borderRadius: fx(2),
    backgroundColor: '#9CA3AF',
    marginBottom: fx(4),
  },
  sheetTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(17),
    textAlign: 'center',
    marginBottom: fx(4),
  },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: fx(10),
    height: fx(50),
    borderRadius: fx(25),
  },
  optionText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(15),
  },
  previewBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: fx(24),
  },
  previewCloseBtn: {
    position: 'absolute',
    right: fx(20),
    width: fx(44),
    height: fx(44),
    borderRadius: fx(22),
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  previewAvatar: {
    width: fx(280),
    height: fx(280),
    borderRadius: fx(140),
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  previewName: {
    marginTop: fx(18),
    fontFamily: infliqFonts.bold,
    fontSize: fx(18),
    color: '#FFFFFF',
  },
  fullProfileRoot: {
    flex: 1,
    backgroundColor: '#E5E7EB',
    justifyContent: 'space-between',
  },
  fullProfileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: fx(20),
  },
  fullHeaderIconBtn: {
    width: fx(40),
    height: fx(40),
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullHeaderHandle: {
    flex: 1,
    textAlign: 'center',
    fontFamily: infliqFonts.bold,
    fontSize: fx(18),
    color: '#101828',
  },
  fullCenterWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullAvatarCircle: {
    width: fx(240),
    height: fx(240),
    borderRadius: fx(120),
  },
  fullActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    paddingHorizontal: fx(16),
  },
  fullActionItem: {
    alignItems: 'center',
    gap: fx(8),
  },
  fullActionCircle: {
    width: fx(54),
    height: fx(54),
    borderRadius: fx(27),
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  fullActionLabel: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(12),
    color: '#101828',
  },
  liveStoryRoot: {
    flex: 1,
    backgroundColor: '#000000',
  },
  liveStoryCaptionBox: {
    position: 'absolute',
    left: fx(20),
    right: fx(20),
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: fx(12),
    padding: fx(12),
  },
  liveStoryCaption: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(14),
    color: '#FFFFFF',
    textAlign: 'center',
  },
});

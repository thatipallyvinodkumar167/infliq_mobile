import React, { useCallback, useState } from 'react';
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
  View,
} from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { Bookmark, Camera, Heart, Link2, Pencil, Play, Plus, PlusCircle, QrCode, Share2, Tag, UserCircle, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fx, infliqFonts, useTheme } from '../../theme';
import { useAuth } from '../../hooks/useAuth';
import { useFollowing } from '../../hooks/useFollowing';
import { useTabBarHeight } from '../../components/ui/InfliqTabBar';
import { ProfilePostsFeedModal, type ProfileFeedPost } from '../../components/profile/ProfilePostsFeedModal';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { engagementV2Api, postsV2Api, socialV2Api, usersV2Api } from '../../services/infliqApi';
import { useAppStore } from '../../store';

// Figma: Mobile-Light Theme / Profile (4:20824). All values are Figma px, scaled with fx().
const A = {
  avatar: require('../../assets/figma/profile/avatar.png'),
  avatarRing: require('../../assets/figma/profile/avatar-ring.svg'),
  bell: require('../../assets/figma/profile/icon-bell.svg'),
  menu: require('../../assets/figma/profile/icon-menu.svg'),
  redDot: require('../../assets/figma/profile/red-dot.svg'),
  chevron: require('../../assets/figma/profile/chevron-down.svg'),
  tabGrid: require('../../assets/figma/profile/tab-grid.svg'),
  tabPlay: require('../../assets/figma/profile/tab-play.svg'),
  tabSaved: require('../../assets/figma/profile/tab-saved.svg'),
  tabLiked: require('../../assets/figma/profile/tab-liked.svg'),
  tabTagged: require('../../assets/figma/profile/tab-tagged.svg'),
};

type ProfileTab = 'grid' | 'shorts' | 'saved' | 'liked' | 'tagged';

// Icon x-centers and sizes from Figma (frame width 430).
const TABS: { key: ProfileTab; src: number; w: number; h: number; cx: number }[] = [
  { key: 'grid', src: A.tabGrid, w: 19.12, h: 19.12, cx: 52.5 },
  { key: 'shorts', src: A.tabPlay, w: 19.14, h: 19.14, cx: 138.7 },
  { key: 'saved', src: A.tabSaved, w: 15.3, h: 19.12, cx: 222.9 },
  { key: 'liked', src: A.tabLiked, w: 18.95, h: 18.0, cx: 307.0 },
  { key: 'tagged', src: A.tabTagged, w: 21, h: 20, cx: 392.3 },
];

// Stat columns: right edge x and width in Figma.
const STATS: {
  value: string;
  label: string;
  right: number;
  w: number;
  route?: string;
  tab?: ProfileTab;
}[] = [
  { value: '364', label: 'Following', right: 187.5, w: 53, route: '/following-list' },
  { value: '20.5k', label: 'Followers', right: 274, w: 54, route: '/followers-list' },
  { value: '189', label: 'Posts', right: 339.67, w: 33, tab: 'grid' },
  { value: '45', label: 'Shorts', right: 410, w: 37, tab: 'shorts' },
];

const FIGMA_TOP = 41; // y of the header buttons in the Figma frame

function GridTile({ tile, w, h }: { tile: Tile; w: number; h: number }) {
  return (
    <View style={[styles.tile, { width: fx(w), height: fx(h) }]}>
      <Image
        source={tile.src}
        style={[StyleSheet.absoluteFill, tile.mirrored && styles.mirror]}
        contentFit="cover"
      />
      
    </View>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { user, updateUser } = useAuth();
  const { followingCount } = useFollowing();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<ProfileTab>('grid');
  const [me, setMe] = useState<{
    name: string;
    username: string;
    bio: string;
    email: string;
    location: string;
    avatar: string | null;
  }>({
    name: user?.name || '',
    username: user?.username || '',
    bio: user?.bio || '',
    email: user?.email || '',
    location: user?.location || '',
    avatar: user?.avatar || null,
  });
  const [stats, setStats] = useState<{ followers: number; following: number; posts: number; shorts: number }>({
    followers: 0,
    following: 0,
    posts: 0,
    shorts: 0,
  });
  const [contentLoading, setContentLoading] = useState(true);
  const hasLoadedRef = React.useRef(false);
  const [userPosts, setUserPosts] = useState<any[]>([]);
  const [userShorts, setUserShorts] = useState<any[]>([]);
  const [savedPosts, setSavedPosts] = useState<any[]>([]);
  const [likedPosts, setLikedPosts] = useState<any[]>([]);
  const [taggedPosts, setTaggedPosts] = useState<any[]>([]);
  const [showAvatarSheet, setShowAvatarSheet] = useState(false);
  const [showProfileView, setShowProfileView] = useState(false);
  const [selectedPost, setSelectedPost] = useState<{ id?: string; imageUrl: string | null; caption: string } | null>(null);
  const [postsFeedIndex, setPostsFeedIndex] = useState<number | null>(null);
  const tabBarHeight = useTabBarHeight();

  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (!hasLoadedRef.current && userPosts.length === 0 && userShorts.length === 0) {
        setContentLoading(true);
      }

      const mePromise = usersV2Api
        .getMe()
        .then((res: any) => {
          if (!active) return null;
          const u = res?.user ?? res;
          if (!u) return null;
          setMe({
            name: u.name || '',
            username: u.username || '',
            bio: u.bio || '',
            email: u.email || '',
            location: u.location || '',
            avatar: u.avatar || null,
          });
          if (
            user &&
            (u.name !== user.name ||
              u.username !== user.username ||
              u.bio !== user.bio ||
              u.email !== user.email ||
              u.avatar !== user.avatar)
          ) {
            updateUser({
              ...user,
              name: u.name ?? user.name ?? '',
              username: u.username ?? user.username ?? '',
              bio: u.bio ?? user.bio ?? '',
              email: u.email ?? user.email ?? '',
              location: u.location ?? user.location ?? '',
              avatar: u.avatar ?? user.avatar ?? '',
            }).catch(() => {});
          }
          return u;
        })
        .catch(() => null);

      const loadContentFor = (targetId: string, unameHint: string) => {
        Promise.all([
          socialV2Api.getStats(targetId).catch(() => null),
          postsV2Api.list({ type: 'post', authorId: targetId }).catch(() => null),
          postsV2Api.list({ type: 'short', authorId: targetId }).catch(() => null),
        ])
          .then(([st, pr, sr]: any) => {
            if (!active) return;
            const d = st?.stats ?? st;
            const postsOnly: any[] = Array.isArray(pr?.posts) ? pr.posts : Array.isArray(pr?.data) ? pr.data : Array.isArray(pr) ? pr : [];
            const shortsOnly: any[] = Array.isArray(sr?.posts) ? sr.posts : Array.isArray(sr?.shorts) ? sr.shorts : Array.isArray(sr?.data) ? sr.data : Array.isArray(sr) ? sr : [];

            setUserPosts(postsOnly);
            setUserShorts(shortsOnly);
            setStats({
              followers: typeof d?.followersCount === 'number' ? d.followersCount : 0,
              following: typeof d?.followingCount === 'number' ? d.followingCount : 0,
              posts: postsOnly.length,
              shorts: shortsOnly.length,
            });
            hasLoadedRef.current = true;
            setContentLoading(false);

            // Load Saved, Liked, and Tagged in parallel without blocking Posts/Shorts
            const byId = new Map<string, any>();
            for (const p of [...postsOnly, ...shortsOnly]) {
              if (p?.id) byId.set(String(p.id), p);
            }

            Promise.all([
              engagementV2Api.getSaved().catch(() => null),
              engagementV2Api.getActivity().catch(() => null),
              postsV2Api.list().catch(() => null),
            ]).then(([sv, act, allRes]: any) => {
              if (!active) return;
              const allPosts: any[] = Array.isArray(allRes?.posts) ? allRes.posts : Array.isArray(allRes?.data) ? allRes.data : Array.isArray(allRes) ? allRes : [];
              for (const p of allPosts) {
                if (p?.id) byId.set(String(p.id), p);
              }

              const rawSaved: any[] = Array.isArray(sv?.saved)
                ? sv.saved
                : Array.isArray(sv?.posts)
                  ? sv.posts
                  : Array.isArray(sv?.items)
                    ? sv.items
                    : Array.isArray(sv)
                      ? sv
                      : [];
              const savedArr = rawSaved
                .map((s: any) => s?.post ?? (s?.post_id ? byId.get(String(s.post_id)) ?? s : s))
                .filter(Boolean);

              const rawLikes: any[] = Array.isArray(act?.activity?.likes)
                ? act.activity.likes
                : Array.isArray(act?.likes)
                  ? act.likes
                  : Array.isArray(act?.activity)
                    ? act.activity.filter((a: any) => a.type === 'like' || a.post)
                    : Array.isArray(act)
                      ? act
                      : [];
              const storeLiked = useAppStore.getState().likedPostIds;
              const likedMap = new Map<string, any>();
              for (const a of rawLikes) {
                const p = a?.post ?? (a?.post_id ? byId.get(String(a.post_id)) ?? a : a);
                if (p?.id) likedMap.set(String(p.id), p);
              }
              for (const [pid, isLiked] of Object.entries(storeLiked)) {
                if (isLiked && !likedMap.has(pid) && byId.has(pid)) {
                  likedMap.set(pid, byId.get(pid));
                }
              }

              const uname = unameHint.trim().toLowerCase();
              const taggedArr = allPosts.filter((p) => {
                const ids: any[] = Array.isArray(p?.tagged_user_ids) ? p.tagged_user_ids : [];
                const tus: any[] = Array.isArray(p?.taggedUsers) ? p.taggedUsers : [];
                const cap = String(p?.caption || '').toLowerCase();
                return (
                  ids.some((id) => String(id) === String(targetId)) ||
                  tus.some((tu) => String(tu?.id || tu?.userId || '') === String(targetId)) ||
                  (!!uname && cap.includes(`@${uname}`))
                );
              });

              setSavedPosts(savedArr);
              setLikedPosts(Array.from(likedMap.values()));
              setTaggedPosts(taggedArr);
            });
          })
          .catch(() => {
            if (active) setContentLoading(false);
          });
      };

      if (user?.id) {
        loadContentFor(user.id, user.username || '');
      } else {
        mePromise.then((u) => {
          if (!active) return;
          if (u?.id) {
            loadContentFor(u.id, u.username || '');
          } else {
            hasLoadedRef.current = true;
            setContentLoading(false);
          }
        });
      }

      return () => {
        active = false;
      };
    }, [user?.id]),
  );

  // Everything below is positioned relative to Figma y=41 (header row).
  const topOffset = Math.max(insets.top, fx(FIGMA_TOP));
  const y = (figmaY: number) => topOffset + fx(figmaY - FIGMA_TOP);

  const textPrimary = theme.isDark ? theme.colors.textPrimary : '#000000';
  const circleBg = theme.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)';
  const activeTabCx = TABS.find((t) => t.key === activeTab)?.cx ?? 52.5;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.surfaceDefault }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      {/* Top fade 4:20838: #E4E4E4 (31%) → transparent (94%), opacity 0.9, spans Figma y -66…263 */}
      {!theme.isDark && (
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(228,228,228,0.9)', 'rgba(228,228,228,0.9)', 'rgba(255,255,255,0)']}
          locations={[0, y(36) / y(243), 1]}
          style={[styles.topFade, { height: y(243) }]}
        />
      )}

      {/* Header row: bell (left) · John Doe ⌄ (center) · menu (right) */}
      <View style={[styles.header, { top: topOffset }]}>
        <TouchableOpacity
          accessibilityLabel="Notifications"
          onPress={() => router.push('/notifications' as never)}
          style={[styles.circleBtn, { backgroundColor: circleBg }]}
        >
          <Image
            source={A.bell}
            style={[styles.bellIcon, styles.mirror, theme.isDark && { tintColor: '#FFFFFF' }]}
            contentFit="contain"
          />
          <Image source={A.redDot} style={styles.redDot} />
        </TouchableOpacity>

        <TouchableOpacity style={styles.nameDrop} activeOpacity={0.7}>
          <Text style={[styles.headerName, { color: textPrimary }]} numberOfLines={1}>
            {me.name || (me.username ? `@${me.username}` : 'Profile')}
          </Text>
          <Image
            source={A.chevron}
            style={[styles.chevron, theme.isDark && { tintColor: '#FFFFFF' }]}
            contentFit="contain"
          />
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityLabel="Settings"
          onPress={() => router.push('/account-settings' as never)}
          style={[styles.circleBtn, { backgroundColor: circleBg }]}
        >
          <Image
            source={A.menu}
            style={[styles.menuIcon, theme.isDark && { tintColor: '#FFFFFF' }]}
            contentFit="contain"
          />
        </TouchableOpacity>
        
    </View>

      {/* Avatar 4:20872: 69px photo at (30,120) inside 75px gradient ring at (27,117) */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => setShowAvatarSheet(true)}
        accessibilityLabel="Profile options"
        style={[styles.avatarBox, { top: y(117) }]}
      >
        <View style={styles.avatarImg}>
          <UserAvatar uri={me.avatar} size={fx(69)} />
          
    </View>
        <Image source={A.avatarRing} style={styles.avatarRing} />
      </TouchableOpacity>

      {/* Stats: number DM Sans Bold 20, label DM Sans Medium 12 #939393, right-aligned */}
      {STATS.map((s) => (
        <TouchableOpacity
          key={s.label}
          onPress={() => {
            if (s.route) router.push(s.route as never);
            else if (s.tab) setActiveTab(s.tab);
          }}
          style={[styles.statCol, { top: y(134), left: fx(s.right - s.w - 20), width: fx(s.w + 20) }]}
        >
          <Text style={[styles.statNum, { color: textPrimary }]}>
            {s.label === 'Following'
              ? String(stats.following)
              : s.label === 'Followers'
                ? String(stats.followers)
                : s.label === 'Posts'
                  ? String(stats.posts)
                  : String(stats.shorts)}
          </Text>
          <Text style={styles.statLabel}>{s.label}</Text>
        </TouchableOpacity>
      ))}

      {/* Name + bio 4:20876–4:20880 */}
      <View style={[styles.bioBlock, { top: y(206) }]}>
        <Text style={[styles.bioTitle, { color: textPrimary }]}>
          {me.name || (me.username ? `@${me.username}` : '')}
        </Text>
        {me.username ? <Text style={styles.bioLine}>@{me.username}</Text> : null}
        {me.bio ? <Text style={styles.bioLine} numberOfLines={2}>{me.bio}</Text> : null}
        {me.email || me.location ? (
          <Text style={[styles.bioLine, styles.bioEmail]}>{me.email || me.location}</Text>
        ) : null}
        
    </View>

      {/* Buttons 4:20884 / 4:20882: 175 × 44, radius 50, gap 35 */}
      <View style={[styles.btnRow, { top: y(308) }]}>
        <TouchableOpacity
          onPress={() => router.push('/edit-profile' as never)}
          style={[
            styles.pill,
            { backgroundColor: theme.isDark ? '#161B2E' : '#EFEFEF' },
          ]}
        >
          <Text style={[styles.pillText, { color: textPrimary }]}>Edit Profile</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => Alert.alert('Contact', me.email || (me.username ? `@${me.username}` : 'No contact email set'))}
          style={[styles.pill, { backgroundColor: theme.isDark ? '#5F03FF' : '#313131' }]}
        >
          <Text style={[styles.pillText, { color: '#FFFFFF' }]}>Contact</Text>
        </TouchableOpacity>
        
    </View>

      {/* Icon tabs at y=387, active bar 34 × 2 at y=422, divider at y=424 */}
      <View style={[styles.tabsRow, { top: y(377) }]}>
        {TABS.map((t) => (
          <TouchableOpacity
            key={t.key}
            accessibilityLabel={t.key}
            onPress={() => setActiveTab(t.key)}
            style={[styles.tabHit, { left: fx(t.cx - 24) }]}
          >
            <Image
              source={t.src}
              style={{ width: fx(t.w), height: fx(t.h), marginTop: fx(10) }}
              contentFit="contain"
            />
          </TouchableOpacity>
        ))}
        <View style={[styles.activeBar, { left: fx(activeTabCx - 17) }]} />
        
    </View>
      <View
        style={[
          styles.divider,
          { top: y(424), backgroundColor: theme.isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)' },
        ]}
      />

      {/* Tab content: each icon bar tab renders live user data (zero mock/fallback images) */}
      <View style={[styles.gridClip, { top: y(442), bottom: tabBarHeight - fx(34) }]}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: fx(34) }}
        >
          {contentLoading ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator size="small" color="#5F03FF" />
              
    </View>
          ) : (
            (() => {
              const items =
                activeTab === 'grid'
                  ? userPosts
                  : activeTab === 'shorts'
                    ? userShorts
                    : activeTab === 'saved'
                      ? savedPosts
                      : activeTab === 'liked'
                        ? likedPosts
                        : taggedPosts;

              if (items.length === 0) {
                const emptyMeta: Record<
                  ProfileTab,
                  { title: string; sub: string; cta?: string; route?: string; Icon: any }
                > = {
                  grid: {
                    title: 'No Posts Yet',
                    sub: 'When you share photos or updates, they will appear here.',
                    cta: 'Create Post',
                    route: '/(tabs)/create',
                    Icon: Camera,
                  },
                  shorts: {
                    title: 'No Shorts Yet',
                    sub: 'Your short videos will appear here once published.',
                    cta: 'Create Short',
                    route: '/(tabs)/create?mode=short',
                    Icon: Play,
                  },
                  saved: {
                    title: 'Nothing Saved Yet',
                    sub: 'Save posts you want to revisit and they will show up here.',
                    Icon: Bookmark,
                  },
                  liked: {
                    title: 'No Liked Posts Yet',
                    sub: 'Posts you like across INFLIQ will appear here.',
                    Icon: Heart,
                  },
                  tagged: {
                    title: 'No Tagged Posts',
                    sub: 'Photos and videos you are tagged in will appear here.',
                    Icon: Tag,
                  },
                };
                const meta = emptyMeta[activeTab];
                const IconComp = meta.Icon;
                return (
                  <View style={styles.emptyBox}>
                    <View
                      style={[
                        styles.emptyIconCircle,
                        { borderColor: theme.isDark ? '#2D354C' : '#D0D5DD' },
                      ]}
                    >
                      <IconComp size={26} color={theme.isDark ? '#94A3B8' : '#667085'} strokeWidth={1.6} />
                      
    </View>
                    <Text style={[styles.emptyTitle, { color: textPrimary }]}>{meta.title}</Text>
                    <Text style={styles.emptySub}>{meta.sub}</Text>
                    {meta.cta && meta.route ? (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => router.push(meta.route as never)}
                        style={styles.emptyBtn}
                      >
                        <Text style={styles.emptyBtnText}>{meta.cta}</Text>
                      </TouchableOpacity>
                    ) : null}
                    
    </View>
                );
              }

              return (
                <View style={styles.twoColGrid}>
                  {items.map((item, idx) => {
                    const mediaUrl =
                      item?.media?.[0]?.thumbnail_url ||
                      item?.media?.[0]?.cdn_url ||
                      item?.media?.[0]?.thumbnailUrl ||
                      item?.media?.[0]?.url ||
                      item?.mediaUrls?.[0] ||
                      item?.thumbnail_url ||
                      item?.thumbnailUrl ||
                      item?.imageUrl ||
                      null;
                    const isShort = activeTab === 'shorts' || item?.type === 'short';
                    return (
                      <TouchableOpacity
                        key={item?.id || `${activeTab}-${idx}`}
                        activeOpacity={0.9}
                        onPress={() => {
                          if (isShort) {
                            const uid = user?.id ? String(user.id) : '';
                            const sid = item?.id ? String(item.id) : '';
                            router.push(
                              (uid
                                ? `/(tabs)/shorts?authorId=${encodeURIComponent(uid)}&shortId=${encodeURIComponent(sid)}`
                                : '/(tabs)/shorts') as never,
                            );
                          } else {
                            setPostsFeedIndex(idx);
                          }
                        }}
                        style={isShort ? styles.shortCard : styles.squareCard}
                      >
                        {mediaUrl ? (
                          <Image source={{ uri: mediaUrl }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" />
                        ) : (
                          <View
                            style={[
                              StyleSheet.absoluteFill,
                              styles.textOnlyTile,
                              { backgroundColor: theme.isDark ? '#161B2E' : '#F4F4F6' },
                            ]}
                          >
                            <Text style={[styles.textOnlyText, { color: textPrimary }]} numberOfLines={4}>
                              {item?.caption || item?.content || 'Post'}
                            </Text>
                            
    </View>
                        )}
                        {activeTab === 'saved' ? (
                          <View style={styles.topRightPill}>
                            <Bookmark size={12} color="#FFFFFF" fill="#FFFFFF" />
                            
    </View>
                        ) : activeTab === 'liked' ? (
                          <View style={[styles.topRightPill, { backgroundColor: 'rgba(239,68,68,0.88)' }]}>
                            <Heart size={12} color="#FFFFFF" fill="#FFFFFF" />
                            
    </View>
                        ) : activeTab === 'tagged' ? (
                          <View style={styles.topRightPill}>
                            <Tag size={12} color="#FFFFFF" />
                            
    </View>
                        ) : null}
                        {isShort ? (
                          <>
                            <LinearGradient
                              colors={['transparent', 'rgba(0,0,0,0.65)']}
                              style={styles.cardBottomGrad}
                            />
                            <View style={styles.cardBottomRow}>
                              <Play size={12} color="#FFFFFF" fill="#FFFFFF" />
                              <Text style={styles.cardBadgeText}>{item?.viewsCount ?? 0}</Text>
                              
    </View>
                          </>
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                  
    </View>
              );
            })()
          )}
        </ScrollView>
        
    </View>

      {/* Two-option sheet: Add Story & View Profile Image */}
      <Modal
        visible={showAvatarSheet}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAvatarSheet(false)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setShowAvatarSheet(false)}>
          <Pressable
            style={[
              styles.avatarSheet,
              {
                backgroundColor: theme.isDark ? '#161B2E' : '#FFFFFF',
                paddingBottom: Math.max(insets.bottom, fx(16)) + fx(10),
              },
            ]}
            onPress={() => {}}
          >
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: textPrimary }]}>
              {me.name || (me.username ? `@${me.username}` : 'Profile')}
            </Text>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                setShowAvatarSheet(false);
                router.push('/(tabs)/create?mode=story' as never);
              }}
              style={[styles.sheetBtn, { backgroundColor: '#5F03FF' }]}
            >
              <PlusCircle size={20} color="#FFFFFF" />
              <Text style={[styles.sheetBtnText, { color: '#FFFFFF' }]}>Add Story</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                setShowAvatarSheet(false);
                setShowProfileView(true);
              }}
              style={[styles.sheetBtn, { backgroundColor: theme.isDark ? '#252B42' : '#EFEFEF' }]}
            >
              <UserCircle size={20} color={textPrimary} />
              <Text style={[styles.sheetBtnText, { color: textPrimary }]}>View Profile Image</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Full-screen Profile Image View (matching reference screen 2) */}
      <Modal
        visible={showProfileView}
        transparent={false}
        animationType="fade"
        onRequestClose={() => setShowProfileView(false)}
      >
        <View style={styles.fullProfileRoot}>
          {me.avatar ? (
            <Image
              source={{ uri: me.avatar }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              blurRadius={45}
            />
          ) : null}
          <LinearGradient
            colors={['rgba(245,245,247,0.92)', 'rgba(210,206,198,0.88)', 'rgba(138,132,120,0.92)']}
            style={StyleSheet.absoluteFill}
          />

          {/* Top Bar */}
          <View style={[styles.fullProfileHeader, { paddingTop: Math.max(insets.top, fx(20)) + fx(8) }]}>
            <TouchableOpacity
              onPress={() => {
                setShowProfileView(false);
                router.push('/(tabs)/create?mode=story' as never);
              }}
              style={styles.fullHeaderIconBtn}
              accessibilityLabel="Add story"
            >
              <Plus size={26} color="#101828" />
            </TouchableOpacity>

            <Text style={styles.fullHeaderHandle} numberOfLines={1}>
              {me.username ? `@${me.username}` : me.name || 'Profile'}
            </Text>

            <TouchableOpacity
              onPress={() => setShowProfileView(false)}
              style={styles.fullHeaderIconBtn}
              accessibilityLabel="Close profile view"
            >
              <X size={24} color="#101828" />
            </TouchableOpacity>
            
    </View>

          {/* Center Large Circular Avatar + Edit Pencil */}
          <View style={styles.fullCenterWrap}>
            <View style={styles.fullAvatarWrap}>
              <UserAvatar uri={me.avatar} size={fx(240)} />
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  setShowProfileView(false);
                  router.push('/(tabs)/create?mode=avatar' as never);
                }}
                accessibilityLabel="Edit profile photo"
                style={styles.editPencilBtn}
              >
                <Pencil size={18} color="#101828" />
              </TouchableOpacity>
              
    </View>
            
    </View>

          {/* Bottom 4 Action Buttons */}
          <View style={[styles.fullActionsRow, { paddingBottom: Math.max(insets.bottom, fx(20)) + fx(24) }]}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                const handle = me.username ? `@${me.username}` : me.name || 'infliq';
                Share.share({
                  message: `Check out ${me.name || handle} on INFLIQ (${handle})`,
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
                const profileUrl = `https://infliq.app/@${me.username || user?.id || 'user'}`;
                try {
                  const Clipboard = require('expo-clipboard');
                  if (Clipboard?.setStringAsync) {
                    await Clipboard.setStringAsync(profileUrl);
                  }
                } catch {
                  /* ignore if native clipboard unavailable */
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
                const handle = me.username ? `@${me.username}` : me.name || 'user';
                Alert.alert('Profile QR Code', `INFLIQ Profile: ${handle}\nhttps://infliq.app/${handle}`);
              }}
              style={styles.fullActionItem}
            >
              <View style={styles.fullActionCircle}>
                <QrCode size={22} color="#101828" />
                
    </View>
              <Text style={styles.fullActionLabel}>QR code</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                setShowProfileView(false);
                router.push('/(tabs)/create?mode=avatar' as never);
              }}
              style={styles.fullActionItem}
            >
              <View style={styles.fullActionCircle}>
                <UserCircle size={22} color="#101828" />
                
    </View>
              <Text style={styles.fullActionLabel}>Edit avatar</Text>
            </TouchableOpacity>
            
    </View>
          
    </View>
      </Modal>
      {/* Full-screen Post Image Viewer */}
      <ProfilePostsFeedModal
        visible={postsFeedIndex !== null}
        title={
          activeTab === 'saved'
            ? 'Saved'
            : activeTab === 'liked'
              ? 'Liked'
              : activeTab === 'tagged'
                ? 'Tagged'
                : 'Posts'
        }
        posts={(
          activeTab === 'saved'
            ? savedPosts
            : activeTab === 'liked'
              ? likedPosts
              : activeTab === 'tagged'
                ? taggedPosts
                : userPosts
        ).map((it): ProfileFeedPost => {
          const img =
            it?.media?.[0]?.cdn_url ||
            it?.media?.[0]?.url ||
            it?.media?.[0]?.thumbnail_url ||
            it?.media?.[0]?.thumbnailUrl ||
            it?.mediaUrls?.[0] ||
            it?.imageUrl ||
            null;
          return {
            id: String(it?.id || ''),
            authorId: String(it?.author_id || it?.author?.id || user?.id || ''),
            authorName: String(it?.author?.name || me.name || 'User'),
            authorUsername: String(it?.author?.username || me.username || 'user'),
            authorAvatar: it?.author?.avatar ? String(it.author.avatar) : me.avatar,
            imageUrl: img ? String(img) : null,
            caption: String(it?.caption || it?.content || ''),
            likesCount: Number(it?.likes_count ?? it?.likesCount ?? 0),
            commentsCount: Number(it?.comments_count ?? it?.commentsCount ?? 0),
            sharesCount: Number(it?.shares_count ?? it?.sharesCount ?? 0),
          };
        })}
        initialIndex={postsFeedIndex ?? 0}
        currentUserId={user?.id}
        onClose={() => setPostsFeedIndex(null)}
        onDeleted={(deletedId) => setUserPosts((prev) => prev.filter((p) => p?.id !== deletedId))}
      />
      <Modal
        visible={!!selectedPost}
        transparent={false}
        animationType="fade"
        onRequestClose={() => setSelectedPost(null)}
      >
        <View style={styles.postModalRoot}>
          <Pressable
            onPress={() => setSelectedPost(null)}
            accessibilityLabel="Close post image"
            style={[styles.postModalCloseBtn, { top: Math.max(insets.top, fx(20)) + fx(8) }]}
          >
            <X size={24} color="#FFFFFF" />
          </Pressable>

          {selectedPost?.imageUrl ? (
            <Image
              source={{ uri: selectedPost.imageUrl }}
              style={StyleSheet.absoluteFill}
              contentFit="contain"
            />
          ) : (
            <View style={{ paddingHorizontal: fx(24) }}>
              <Text style={styles.postModalFallbackText}>{selectedPost?.caption || 'Post'}</Text>
            </View>
          )}

          {selectedPost?.caption || selectedPost?.id ? (
            <View style={[styles.postModalFooter, { paddingBottom: Math.max(insets.bottom, fx(16)) + fx(12) }]}>
              {selectedPost.caption ? (
                <Text style={styles.postModalCaption} numberOfLines={3}>
                  {selectedPost.caption}
                </Text>
              ) : null}
              {selectedPost.id ? (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => {
                    const pid = selectedPost.id!;
                    setSelectedPost(null);
                    router.push(`/comments?postId=${encodeURIComponent(pid)}` as never);
                  }}
                  style={styles.postModalCommentBtn}
                >
                  <Text style={styles.postModalCommentText}>View Comments</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  mirror: { transform: [{ scaleX: -1 }] },
  topFade: { position: 'absolute', top: 0, left: 0, right: 0 },
  header: {
    position: 'absolute',
    left: fx(23),
    right: fx(22),
    height: fx(48),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  circleBtn: {
    width: fx(48),
    height: fx(48),
    borderRadius: fx(24),
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellIcon: { width: fx(17.88), height: fx(21.81) },
  redDot: { position: 'absolute', left: fx(28), top: fx(12), width: fx(5), height: fx(5) },
  menuIcon: { width: fx(14.87), height: fx(15.9), marginTop: fx(2.6) },
  nameDrop: { flexDirection: 'row', alignItems: 'center', gap: fx(5) },
  headerName: { fontFamily: infliqFonts.semiBold, fontSize: fx(18) },
  chevron: { width: fx(12), height: fx(7), marginTop: fx(2) },
  avatarBox: { position: 'absolute', left: fx(27), width: fx(75), height: fx(75) },
  avatarImg: {
    position: 'absolute',
    left: fx(3),
    top: fx(3),
    width: fx(69),
    height: fx(69),
    borderRadius: fx(34.5),
  },
  avatarRing: { position: 'absolute', left: fx(-3), top: fx(-3), width: fx(81), height: fx(81) },
  statCol: { position: 'absolute', alignItems: 'flex-end' },
  statNum: { fontFamily: infliqFonts.bold, fontSize: fx(20), lineHeight: fx(26) },
  statLabel: { fontFamily: infliqFonts.medium, fontSize: fx(12), lineHeight: fx(16), color: '#939393' },
  bioBlock: { position: 'absolute', left: fx(23), right: fx(23) },
  bioTitle: { fontFamily: infliqFonts.semiBold, fontSize: fx(18), lineHeight: fx(23), marginBottom: fx(5) },
  bioLine: { fontFamily: infliqFonts.medium, fontSize: fx(14), lineHeight: fx(20), color: '#7B7B7B' },
  bioEmail: { color: '#5F03FF' },
  btnRow: {
    position: 'absolute',
    left: fx(23),
    right: fx(22),
    flexDirection: 'row',
    gap: fx(35),
  },
  pill: {
    flex: 1,
    height: fx(44),
    borderRadius: fx(50),
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: { fontFamily: infliqFonts.medium, fontSize: fx(16) },
  tabsRow: { position: 'absolute', left: 0, right: 0, height: fx(47) },
  tabHit: { position: 'absolute', top: 0, width: fx(48), height: fx(45), alignItems: 'center' },
  activeBar: {
    position: 'absolute',
    top: fx(45),
    width: fx(34),
    height: fx(2),
    backgroundColor: '#5F03FF',
    borderTopLeftRadius: fx(20),
    borderTopRightRadius: fx(20),
  },
  divider: { position: 'absolute', left: 0, right: 0, height: 1 },
  gridClip: {
    position: 'absolute',
    left: fx(23),
    width: fx(385),
    borderTopLeftRadius: fx(18),
    borderTopRightRadius: fx(18),
    overflow: 'hidden',
  },
  block: { flexDirection: 'row', gap: fx(12), marginBottom: fx(9) },
  col: { gap: fx(9) },
  tile: { borderRadius: fx(23), overflow: 'hidden', backgroundColor: '#D9D9D9' },
  twoColGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: fx(10),
  },
  shortCard: {
    width: fx(187),
    height: fx(280),
    borderRadius: fx(20),
    overflow: 'hidden',
    backgroundColor: '#D9D9D9',
  },
  squareCard: {
    width: fx(187),
    height: fx(200),
    borderRadius: fx(20),
    overflow: 'hidden',
    backgroundColor: '#D9D9D9',
  },
  topRightPill: {
    position: 'absolute',
    top: fx(10),
    right: fx(10),
    width: fx(26),
    height: fx(26),
    borderRadius: fx(13),
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBottomGrad: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: fx(52),
  },
  cardBottomRow: {
    position: 'absolute',
    left: fx(12),
    bottom: fx(10),
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(5),
  },
  cardBadgeText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(12),
    color: '#FFFFFF',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: fx(52),
    paddingHorizontal: fx(32),
    gap: fx(10),
  },
  emptyIconCircle: {
    width: fx(62),
    height: fx(62),
    borderRadius: fx(31),
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: fx(4),
  },
  emptyTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(17),
    textAlign: 'center',
  },
  emptySub: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(13),
    color: '#667085',
    textAlign: 'center',
    lineHeight: fx(19),
  },
  emptyBtn: {
    marginTop: fx(6),
    backgroundColor: '#5F03FF',
    paddingHorizontal: fx(18),
    paddingVertical: fx(9),
    borderRadius: fx(20),
  },
  emptyBtnText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(13),
    color: '#FFFFFF',
  },
  textOnlyTile: {
    padding: fx(14),
    justifyContent: 'center',
  },
  textOnlyText: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(13),
    lineHeight: fx(18),
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  avatarSheet: {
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
  sheetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: fx(10),
    height: fx(50),
    borderRadius: fx(25),
  },
  sheetBtnText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(15),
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
  fullAvatarWrap: {
    position: 'relative',
    width: fx(240),
    height: fx(240),
    alignItems: 'center',
    justifyContent: 'center',
  },
  editPencilBtn: {
    position: 'absolute',
    right: fx(10),
    bottom: fx(10),
    width: fx(42),
    height: fx(42),
    borderRadius: fx(21),
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 4,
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
  postModalRoot: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
  },
  postModalCloseBtn: {
    position: 'absolute',
    right: fx(20),
    width: fx(42),
    height: fx(42),
    borderRadius: fx(21),
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
  },
  postModalFallbackText: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(18),
    color: '#FFFFFF',
    textAlign: 'center',
  },
  postModalFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: fx(20),
    paddingTop: fx(14),
    gap: fx(10),
  },
  postModalCaption: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(14),
    color: '#FFFFFF',
  },
  postModalCommentBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#5F03FF',
    paddingHorizontal: fx(16),
    paddingVertical: fx(8),
    borderRadius: fx(18),
  },
  postModalCommentText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(13),
    color: '#FFFFFF',
  },
});

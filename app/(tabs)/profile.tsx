import { language, tr } from '../../i18n/app';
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
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { Bookmark, BookmarkCheck, Camera, Heart, Link2, Pencil, Play, Plus, PlusCircle, QrCode, Repeat2, Share2, Tag, UserCircle, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fx, infliqFonts, useTheme } from '../../theme';
import { usePulseEvents } from '../../hooks/usePulseEvents';
import { PLACEHOLDER_USER_ID, useAuth } from '../../hooks/useAuth';
import { useFollowing } from '../../hooks/useFollowing';
import { isNearEnd, useAuthorPosts } from '../../hooks/useAuthorPosts';
import { LoadError, LoadMoreFooter } from '../../components/ui/LoadError';
import { useTabExitToHome } from '../../hooks/useTabExitToHome';
import { useTabBarHeight } from '../../components/ui/InfliqTabBar';
import { ProfilePostsFeedModal, type ProfileFeedPost } from '../../components/profile/ProfilePostsFeedModal';
import { StoryViewer } from '../../components/stories/StoryViewer';
import { pickVideoUrl } from '../../services/media/videoSource';
import { Video as ExpoVideo, posterFor } from '../../components/media/ExpoVideo';
import type { StoryItem, StoryUser } from '../../data/stories';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { MembershipBadge, resolveMembershipTier } from '../../components/ui/MembershipBadge';
import { showInfliqToast } from '../../components/ui/InfliqToast';
import { ProfileGridSkeleton } from '../../components/ui/Skeleton';
import { engagementV2Api, notificationsV2Api, postsV2Api, socialV2Api, usersV2Api } from '../../services/infliqApi';
import { appStore, useAppStore } from '../../store';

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
  tabRepost: require('../../assets/figma/feed/repost.svg'),
  tabSaved: require('../../assets/figma/profile/tab-saved.svg'),
  tabLiked: require('../../assets/figma/profile/tab-liked.svg'),
  tabTagged: require('../../assets/figma/profile/tab-tagged.svg'),
};

type ProfileTab = 'grid' | 'shorts' | 'reposts' | 'saved' | 'tagged';

// Icon x-centers and sizes from Figma (frame width 430).
const TABS: { key: ProfileTab; src: number; w: number; h: number; cx: number }[] = [
  { key: 'grid', src: A.tabGrid, w: 19.12, h: 19.12, cx: 45 },
  { key: 'shorts', src: A.tabPlay, w: 19.14, h: 19.14, cx: 130 },
  { key: 'reposts', src: A.tabRepost, w: 19.5, h: 19.5, cx: 215 },
  { key: 'saved', src: A.tabSaved, w: 15.3, h: 19.12, cx: 300 },
  { key: 'tagged', src: A.tabTagged, w: 21, h: 20, cx: 385 },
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
  const { unreadNotes } = usePulseEvents();
  const unreadNotifications = useAppStore((s) => s.unreadNotificationsCount) + unreadNotes;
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
  /** null until the server has answered, so an unknown count is never shown as 0. */
  const [stats, setStats] = useState<{ followers: number | null; following: number | null }>({
    followers: null,
    following: null,
  });
  const author = useAuthorPosts();
  const { posts: userPosts, shorts: userShorts, refresh: refreshAuthorPosts } = author;
  const [extraErrors, setExtraErrors] = useState<{ reposts?: unknown; saved?: unknown; tagged?: unknown }>({});
  const [meError, setMeError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const retryContent = () => {
    setContentLoading(true);
    setReloadKey((k) => k + 1);
  };
  const [contentLoading, setContentLoading] = useState(true);
  const hasLoadedRef = React.useRef(false);
  const [savedPosts, setSavedPosts] = useState<any[]>([]);
  const [repostedPosts, setRepostedPosts] = useState<any[]>([]);
  const [likedPosts, setLikedPosts] = useState<any[]>([]);
  const storeRepostedIds = useAppStore((s) => s.repostedPostIds);
  const storeSavedIds = useAppStore((s) => s.savedPostIds);
  const [taggedPosts, setTaggedPosts] = useState<any[]>([]);
  const [showAvatarSheet, setShowAvatarSheet] = useState(false);
  const [showProfileView, setShowProfileView] = useState(false);
  const [selectedPost, setSelectedPost] = useState<{ id?: string; imageUrl: string | null; caption: string } | null>(null);
  const [postsFeedIndex, setPostsFeedIndex] = useState<number | null>(null);
  const [highlights, setHighlights] = useState<{ id: string; title: string; coverUrl: string | null; storyIds?: string[]; stories: any[] }[]>([]);
  const [highlightModalOpen, setHighlightModalOpen] = useState(false);
  const [editingHighlightId, setEditingHighlightId] = useState<string | null>(null);
  const [highlightTitle, setHighlightTitle] = useState('');
  const [coverStoryId, setCoverStoryId] = useState<string | null>(null);
  const [archiveStories, setArchiveStories] = useState<any[]>([]);
  const [selectedStoryIds, setSelectedStoryIds] = useState<Record<string, boolean>>({});
  const [savingHighlight, setSavingHighlight] = useState(false);
  const [viewingHighlight, setViewingHighlight] = useState<StoryUser | null>(null);
  const [viewingHighlightId, setViewingHighlightId] = useState<string | null>(null);
  const tabBarHeight = useTabBarHeight();

  const loadStoriesForHighlight = (existingStories: any[] = []) => {
    Promise.all([
      postsV2Api.listStoriesArchive().catch(() => null),
      postsV2Api.listStories().catch(() => null),
      postsV2Api.listArchived().catch(() => null),
      user?.id ? AsyncStorage.getItem(`infliq_highlight_snapshots_${user.id}`).catch(() => null) : Promise.resolve(null),
      user?.id ? AsyncStorage.getItem(`infliq_story_archive_${user.id}`).catch(() => null) : Promise.resolve(null),
    ]).then(([archRes, liveRes, archivedRes, snapRaw, localArchRaw]: any) => {
      const extract = (res: any): any[] =>
        Array.isArray(res?.stories) ? res.stories : Array.isArray(res?.posts) ? res.posts : Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      const archList = extract(archRes);
      const liveList = extract(liveRes);
      const archivedList = extract(archivedRes).filter((p: any) => p?.type === 'story' || p?.isStory);
      let snapList: any[] = [];
      if (snapRaw) {
        try {
          snapList = Object.values(JSON.parse(snapRaw) || {});
        } catch {}
      }
      let localArchList: any[] = [];
      if (localArchRaw) {
        try {
          localArchList = Object.values(JSON.parse(localArchRaw) || {});
        } catch {}
      }
      const myStories: any[] = [];
      const seen = new Set<string>();
      for (const s of [...existingStories, ...liveList, ...archList, ...archivedList, ...localArchList, ...snapList]) {
        const items = Array.isArray(s?.items) ? s.items : [s];
        for (const it of items) {
          const aid = String(it?.author?.id || it?.authorId || it?.userId || s?.userId || '');
          if (user?.id && aid && aid !== String(user.id) && !existingStories.some((e) => String(e?.id) === String(it?.id))) continue;
          if (it?.id && !seen.has(String(it.id))) {
            seen.add(String(it.id));
            myStories.push(it);
          }
        }
      }
      myStories.sort((a, b) => {
        const ta = new Date(a?.created_at || a?.createdAt || 0).getTime();
        const tb = new Date(b?.created_at || b?.createdAt || 0).getTime();
        return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
      });
      setArchiveStories(myStories);
    });
  };

  const openCreateHighlight = () => {
    setEditingHighlightId(null);
    setHighlightTitle('');
    setCoverStoryId(null);
    setSelectedStoryIds({});
    setHighlightModalOpen(true);
    loadStoriesForHighlight([]);
  };

  const openEditHighlight = (hl: { id: string; title: string; stories: any[] }) => {
    setEditingHighlightId(hl.id);
    setHighlightTitle(hl.title);
    setCoverStoryId(hl.stories?.[0]?.id ? String(hl.stories[0].id) : null);
    const pre: Record<string, boolean> = {};
    (hl.stories || []).forEach((s: any) => {
      if (s?.id) pre[String(s.id)] = true;
    });
    setSelectedStoryIds(pre);
    setHighlightModalOpen(true);
    loadStoriesForHighlight(hl.stories || []);
  };

  const handleSaveHighlight = async () => {
    const title = highlightTitle.trim() || 'Highlights';
    const storyIds = Array.from(new Set(Object.keys(selectedStoryIds).filter((id) => selectedStoryIds[id])));
    if (storyIds.length === 0) {
      showInfliqToast({ title: 'Select Story', message: 'Pick at least one story for this highlight.', kind: 'info' });
      return;
    }
    setSavingHighlight(true);
    try {
      const chosenCoverId = coverStoryId && storyIds.includes(coverStoryId) ? coverStoryId : storyIds[0];
      const coverStory = archiveStories.find((s) => String(s.id) === chosenCoverId);
      const med = Array.isArray(coverStory?.media) ? coverStory.media[0] : null;
      const coverUrl = med?.thumbnail_url || med?.cdn_url || med?.url || coverStory?.mediaUrl || null;
      const selectedItems = archiveStories.filter((s) => storyIds.includes(String(s.id)));

      // Persist permanent local snapshots so stories stay playable even after 24h expiry or story deletion
      if (user?.id) {
        const snapKey = `infliq_highlight_snapshots_${user.id}`;
        const existingRaw = await AsyncStorage.getItem(snapKey).catch(() => null);
        const snapMap: Record<string, any> = existingRaw ? JSON.parse(existingRaw) : {};
        selectedItems.forEach((st) => {
          if (st?.id) snapMap[String(st.id)] = st;
        });
        await AsyncStorage.setItem(snapKey, JSON.stringify(snapMap)).catch(() => {});
      }

      let nextList: typeof highlights;
      if (editingHighlightId) {
        await postsV2Api.updateHighlight(editingHighlightId, { title, storyIds, ...(coverUrl ? { coverUrl } : {}) });
        nextList = highlights.map((h) =>
          h.id === editingHighlightId ? { ...h, title, coverUrl: coverUrl || h.coverUrl, storyIds, stories: selectedItems } : h,
        );
      } else {
        const res: any = await postsV2Api.createHighlight({ title, storyIds, ...(coverUrl ? { coverUrl } : {}) });
        const createdId = String(res?.highlight?.id || res?.id || `hl-${Date.now()}`);
        nextList = [{ id: createdId, title, coverUrl, storyIds, stories: selectedItems }, ...highlights];
      }
      setHighlights(nextList);
      if (user?.id) {
        AsyncStorage.setItem(`infliq_highlights_${user.id}`, JSON.stringify(nextList)).catch(() => {});
      }
      setHighlightModalOpen(false);
      showInfliqToast({
        title: editingHighlightId ? 'Highlight Updated' : 'Highlight Added',
        message: `"${title}" is now on your profile.`,
        kind: 'published',
      });
    } catch (err: any) {
      showInfliqToast({ title: 'Highlight Failed', message: err?.message || 'Unable to save highlight.', kind: 'error' });
    } finally {
      setSavingHighlight(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (!hasLoadedRef.current && userPosts.length === 0 && userShorts.length === 0) {
        setContentLoading(true);
      }

      if (user?.id) {
        Promise.all([
          usersV2Api.getHighlights(user.id),
          postsV2Api.listStories().catch(() => null),
          postsV2Api.listStoriesArchive().catch(() => null),
          AsyncStorage.getItem(`infliq_highlight_snapshots_${user.id}`).catch(() => null),
        ])
          .then(async ([res, liveRes, archRes, snapRaw]: [any, any, any, string | null]) => {
            if (!active) return;
            const raw: any[] = Array.isArray(res?.highlights)
              ? res.highlights
              : Array.isArray(res?.data)
                ? res.data
                : Array.isArray(res)
                  ? res
                  : [];

            // Build lookup map of all known stories (live + archive + saved snapshots)
            const storyById = new Map<string, any>();
            if (snapRaw) {
              try {
                const snapObj = JSON.parse(snapRaw);
                Object.entries(snapObj || {}).forEach(([k, v]) => storyById.set(String(k), v));
              } catch {}
            }
            const collect = (src: any) => {
              const list: any[] = Array.isArray(src?.stories) ? src.stories : Array.isArray(src?.posts) ? src.posts : Array.isArray(src) ? src : [];
              list.forEach((s: any) => {
                const items = Array.isArray(s?.items) ? s.items : [s];
                items.forEach((it: any) => {
                  if (it?.id) storyById.set(String(it.id), it);
                });
              });
            };
            collect(archRes);
            collect(liveRes);

            // Hydrate any story_ids missing from local map via GET /api/posts/{id}
            const missingIds = new Set<string>();
            raw.forEach((h: any) => {
              const ids: string[] = Array.isArray(h?.story_ids) ? h.story_ids : Array.isArray(h?.storyIds) ? h.storyIds : [];
              ids.forEach((sid) => {
                if (sid && !storyById.has(String(sid))) missingIds.add(String(sid));
              });
            });
            if (missingIds.size > 0) {
              await Promise.all(
                Array.from(missingIds).map((sid) =>
                  postsV2Api
                    .getById(sid)
                    .then((r: any) => {
                      const p = r?.post ?? r?.data ?? r;
                      if (p?.id) storyById.set(String(p.id), p);
                    })
                    .catch(() => {}),
                ),
              );
            }
            if (!active) return;

            const mapped = raw.map((h: any) => {
              const ids: string[] = Array.isArray(h?.story_ids)
                ? h.story_ids.map(String)
                : Array.isArray(h?.storyIds)
                  ? h.storyIds.map(String)
                  : [];
              const embedded = Array.isArray(h?.stories) ? h.stories : [];
              const stories =
                embedded.length > 0
                  ? embedded
                  : ids.map((sid) => storyById.get(sid)).filter(Boolean);
              const firstMed = Array.isArray(stories[0]?.media) ? stories[0].media[0] : null;
              const cover =
                h?.coverUrl ||
                h?.cover_url ||
                firstMed?.thumbnail_url ||
                firstMed?.cdn_url ||
                firstMed?.url ||
                null;
              return {
                id: String(h.id),
                title: String(h.title || 'Highlight'),
                coverUrl: cover ? String(cover) : null,
                storyIds: ids,
                stories,
              };
            });
            setHighlights(mapped);
            AsyncStorage.setItem(`infliq_highlights_${user.id}`, JSON.stringify(mapped)).catch(() => {});
          })
          .catch(() => {
            AsyncStorage.getItem(`infliq_highlights_${user.id}`)
              .then((raw) => {
                if (!active || !raw) return;
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) setHighlights(parsed);
              })
              .catch(() => {});
          });
        notificationsV2Api
          .unreadCount()
          .then((res: any) => {
            const cnt = Number(res?.unreadCount ?? res?.count ?? res?.unread ?? 0);
            if (Number.isFinite(cnt)) appStore.getState().setUnreadNotificationsCount(cnt);
          })
          .catch(() => {});
      }

      const mePromise = usersV2Api
        .getMe()
        .then((res: any) => {
          if (!active) return null;
          const u = res?.user ?? res;
          if (!u) return null;
          setMe((prev) => ({
            name: u.name || prev.name || user?.name || '',
            username: u.username || prev.username || user?.username || '',
            bio: u.bio ?? prev.bio ?? user?.bio ?? '',
            email: u.email || prev.email || user?.email || '',
            location: u.location || prev.location || user?.location || '',
            avatar: u.avatar || prev.avatar || user?.avatar || null,
          }));
          if (
            user &&
            ((user.id === PLACEHOLDER_USER_ID && u.id) ||
              u.name !== user.name ||
              u.username !== user.username ||
              u.bio !== user.bio ||
              u.email !== user.email ||
              u.avatar !== user.avatar)
          ) {
            updateUser({
              ...user,
              id: u.id ? String(u.id) : user.id,
              name: u.name ?? user.name ?? '',
              username: u.username ?? user.username ?? '',
              bio: u.bio ?? user.bio ?? '',
              email: u.email ?? user.email ?? '',
              location: u.location ?? user.location ?? '',
              avatar: u.avatar ?? user.avatar ?? '',
            }).catch(() => {});
          }
          setMeError(null);
          return u;
        })
        .catch((error: unknown) => {
          if (active) setMeError(error);
          return null;
        });

      const loadContentFor = (targetId: string, unameHint: string) => {
        Promise.all([
          socialV2Api.getStats(targetId).catch(() => null),
          refreshAuthorPosts(targetId),
        ])
          .then(([st, content]: any) => {
            if (!active || !content) return;
            const d = st?.stats ?? st;
            const postsOnly: any[] = content.posts;
            const shortsOnly: any[] = content.shorts;
            // Keep the last known counts if this request failed.
            setStats((prev) => ({
              followers: typeof d?.followersCount === 'number' ? d.followersCount : prev.followers,
              following: typeof d?.followingCount === 'number' ? d.followingCount : prev.following,
            }));
            hasLoadedRef.current = true;
            setContentLoading(false);

            // Load Saved, Liked, and Tagged in parallel without blocking Posts/Shorts
            const byId = new Map<string, any>();
            for (const p of [...postsOnly, ...shortsOnly]) {
              if (p?.id) byId.set(String(p.id), p);
            }

            const failed: { reposts?: unknown; saved?: unknown; tagged?: unknown } = {};
            const soft = (tab: keyof typeof failed, request: Promise<unknown>) =>
              request.catch((error: unknown) => {
                failed[tab] = error;
                return null;
              });
            Promise.all([
              soft('saved', engagementV2Api.getSaved()),
              soft('reposts', engagementV2Api.getActivity()),
              soft('tagged', postsV2Api.list()),
              postsV2Api.list({ type: 'vision' }).catch(() => null),
              postsV2Api.list({ type: 'short' }).catch(() => null),
            ]).then(([sv, act, allRes, visionRes, shortsAllRes]: any) => {
              if (!active) return;
              setExtraErrors(failed);
              const allPosts: any[] = Array.isArray(allRes?.posts) ? allRes.posts : Array.isArray(allRes?.data) ? allRes.data : Array.isArray(allRes) ? allRes : [];
              const allVisions: any[] = Array.isArray(visionRes?.posts) ? visionRes.posts : Array.isArray(visionRes?.data) ? visionRes.data : Array.isArray(visionRes) ? visionRes : [];
              const allShorts: any[] = Array.isArray(shortsAllRes?.posts) ? shortsAllRes.posts : Array.isArray(shortsAllRes?.data) ? shortsAllRes.data : Array.isArray(shortsAllRes) ? shortsAllRes : [];
              for (const p of [...allPosts, ...allVisions, ...allShorts]) {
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
              const savedMap = new Map<string, any>();
              for (const s of rawSaved) {
                const resolved = s?.post ?? (s?.post_id ? byId.get(String(s.post_id)) ?? s : s);
                if (resolved?.id) savedMap.set(String(resolved.id), resolved);
              }
              for (const [pid, isSaved] of Object.entries(appStore.getState().savedPostIds)) {
                if (isSaved && !savedMap.has(pid) && byId.has(pid)) {
                  savedMap.set(pid, byId.get(pid));
                }
              }
              const savedArr = Array.from(savedMap.values()).filter((p: any) => {
                const med = Array.isArray(p?.media) ? p.media[0] : null;
                const sz = Number(p?.playback?.sizeBytes ?? med?.size_bytes ?? 9999);
                return !(p?.playback?.status === 'failed' || (Number.isFinite(sz) && sz > 0 && sz < 100));
              });

              const rawLikes: any[] = Array.isArray(act?.activity?.likes)
                ? act.activity.likes
                : Array.isArray(act?.likes)
                  ? act.likes
                  : Array.isArray(act?.activity)
                    ? act.activity.filter((a: any) => a.type === 'like' || a.post)
                    : Array.isArray(act)
                      ? act
                      : [];
              const storeLiked = appStore.getState().likedPostIds;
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

              const rawReposts: any[] = Array.isArray(act?.activity?.reposts)
                ? act.activity.reposts
                : Array.isArray(act?.reposts)
                  ? act.reposts
                  : Array.isArray(act?.activity)
                    ? act.activity.filter((a: any) => a.type === 'repost')
                    : [];
              const repostMap = new Map<string, any>();
              for (const r of rawReposts) {
                const p = r?.post ?? (r?.post_id ? byId.get(String(r.post_id)) ?? r : r);
                if (p?.id) repostMap.set(String(p.id), p);
              }
              for (const [pid, isRep] of Object.entries(appStore.getState().repostedPostIds)) {
                if (isRep && !repostMap.has(pid) && byId.has(pid)) {
                  repostMap.set(pid, byId.get(pid));
                }
              }
              const repostedArr = Array.from(repostMap.values()).filter((p: any) => {
                const med = Array.isArray(p?.media) ? p.media[0] : null;
                const sz = Number(p?.playback?.sizeBytes ?? med?.size_bytes ?? 9999);
                return !(p?.playback?.status === 'failed' || (Number.isFinite(sz) && sz > 0 && sz < 100));
              });
              setRepostedPosts(repostedArr);
              repostedArr.forEach((p: any) => {
                if (p?.id) appStore.getState().setPostReposted(String(p.id), true);
              });

              setSavedPosts(savedArr);
        savedArr.forEach((p: any) => {
          if (p?.id) appStore.getState().setPostSaved(String(p.id), true);
        });
              setLikedPosts(Array.from(likedMap.values()));
              setTaggedPosts(taggedArr);
            });
          })
          .catch(() => {
            if (active) setContentLoading(false);
          });
      };

      if (user?.id && user.id !== PLACEHOLDER_USER_ID) {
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
    }, [user?.id, reloadKey, refreshAuthorPosts]),
  );

  // Everything below is positioned relative to Figma y=41 (header row).
  const topOffset = Math.max(insets.top, fx(FIGMA_TOP));
  const y = (figmaY: number) => topOffset + fx(figmaY - FIGMA_TOP);

  const textPrimary = theme.isDark ? theme.colors.textPrimary : '#000000';
  const circleBg = theme.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)';
  const pagedTab = activeTab === 'grid' ? 'posts' : activeTab === 'shorts' ? 'shorts' : null;
  const activeTabCx = TABS.find((t) => t.key === activeTab)?.cx ?? 52.5;

  const { panHandlers: profileExitPanHandlers } = useTabExitToHome({
    onBeforeExit: () => {
      if (showAvatarSheet) {
        setShowAvatarSheet(false);
        return true;
      }
      if (showProfileView) {
        setShowProfileView(false);
        return true;
      }
      if (highlightModalOpen) {
        setHighlightModalOpen(false);
        return true;
      }
      return false;
    },
  });

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.surfaceDefault }]} {...profileExitPanHandlers}>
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
          {unreadNotifications > 0 ? <Image source={A.redDot} style={styles.redDot} /> : null}
        </TouchableOpacity>

        <TouchableOpacity style={styles.nameDrop} activeOpacity={0.7}>
          <Text style={[styles.headerName, { color: textPrimary }]} numberOfLines={1}>
            {me.name || (me.username ? `@${me.username}` : 'Profile')}
          </Text>
          <MembershipBadge tier={resolveMembershipTier(user as any)} size={fx(16)} />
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

      {/* Responsive Profile Content Column below top header (scrolls together, non-sticky) */}
      <ScrollView
        style={{ flex: 1, marginTop: y(104) }}
        contentContainerStyle={{ paddingTop: fx(4), paddingBottom: Math.max(fx(34), tabBarHeight + fx(16)) }}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={100}
        onScroll={(e) => {
          if (pagedTab && isNearEnd(e)) author.loadMore(pagedTab);
        }}
      >
        {/* Avatar + Stats Row */}
        <View style={styles.profileTopRow}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setShowAvatarSheet(true)}
            accessibilityLabel="Profile options"
            style={styles.avatarBox}
          >
            <View style={styles.avatarImg}>
              <UserAvatar uri={me.avatar || user?.avatar} size={fx(73)} />
            </View>
            <Image source={A.avatarRing} style={styles.avatarRing} pointerEvents="none" />
          </TouchableOpacity>

          <View style={styles.statsRow}>
            {STATS.map((s) => (
              <TouchableOpacity
                key={s.label}
                onPress={() => {
                  if (s.route) router.push(s.route as never);
                  else if (s.tab) setActiveTab(s.tab);
                }}
                style={[styles.statCol, language !== 'en' && { flex: 1 }]}
              >
                <Text style={[styles.statNum, { color: textPrimary }]}>
                  {s.label === 'Following'
                    ? String(stats.following ?? '–')
                    : s.label === 'Followers'
                      ? String(stats.followers ?? '–')
                      : contentLoading
                        ? '–'
                        : s.label === 'Posts'
                          ? author.postsCount
                          : author.shortsCount}
                </Text>
                <Text style={[styles.statLabel, language !== 'en' && styles.statLabelFit]} {...(language !== 'en' ? { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.55 } : {})} allowFontScaling={false}>{s.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Name + bio */}
        <View style={styles.bioBlock}>
          <Text style={[styles.bioTitle, { color: textPrimary }]}>
            {me.name || (me.username ? `@${me.username}` : 'Creator')}
          </Text>
          {me.username ? <Text style={styles.bioLine}>@{me.username}</Text> : null}
          {me.bio ? <Text style={styles.bioLine} numberOfLines={3}>{me.bio}</Text> : null}
          {me.email || me.location ? (
            <Text style={[styles.bioLine, styles.bioEmail]}>{me.email || me.location}</Text>
          ) : null}
        </View>

        {/* Edit Profile / Contact */}
        <View style={styles.btnRow}>
          <TouchableOpacity
            onPress={() => router.push('/edit-profile' as never)}
            style={[
              styles.pill,
              { backgroundColor: theme.isDark ? '#161B2E' : '#EFEFEF' },
            ]}
          >
            <Text style={[styles.pillText, { color: textPrimary }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} allowFontScaling={false}>Edit Profile</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => Alert.alert('Contact', me.email || (me.username ? `@${me.username}` : 'No contact email set'))}
            style={[styles.pill, { backgroundColor: theme.isDark ? '#5F03FF' : '#313131' }]}
          >
            <Text style={[styles.pillText, { color: '#FFFFFF' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} allowFontScaling={false}>Contact</Text>
          </TouchableOpacity>
        </View>

        {/* Instagram-style Story Highlights Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.highlightsRow}
          style={{ flexGrow: 0, flexShrink: 0, minHeight: fx(98) }}
        >
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={openCreateHighlight}
            style={styles.highlightItem}
            accessibilityLabel="New Highlight"
          >
            <View
              style={[
                styles.highlightCircle,
                {
                  borderColor: theme.isDark ? theme.colors.borderDefault : '#D0D5DD',
                  backgroundColor: theme.isDark ? theme.colors.surfaceElevated : '#F9FAFB',
                },
              ]}
            >
              <Plus size={fx(22)} color={textPrimary} />
            </View>
            <Text style={[styles.highlightLabel, { color: textPrimary, paddingHorizontal: fx(2) }]} numberOfLines={1} allowFontScaling={false}>
              New
            </Text>
          </TouchableOpacity>

          {highlights.map((hl) => (
            <TouchableOpacity
              key={hl.id}
              activeOpacity={0.85}
              onPress={() => {
                const storyItems: StoryItem[] = (hl.stories || []).map((st: any) => {
                  const med = Array.isArray(st?.media) ? st.media[0] : null;
                  const url = String(med?.cdn_url || med?.url || st?.mediaUrl || hl.coverUrl || '');
                  const thumb = String(med?.thumbnail_url || med?.thumbnailUrl || hl.coverUrl || url);
                  const isVid = med?.kind === 'video' || /\.(mp4|mov|m4v|webm|mkv)(\?|$)/i.test(url);
                  const rawTs = st?.created_at || st?.createdAt || hl?.created_at || hl?.createdAt;
                  const formatRelTime = (v?: string): string => {
                    if (!v) return '';
                    const ms = Date.now() - new Date(v).getTime();
                    if (!Number.isFinite(ms) || ms < 60000) return tr('now');
                    const mins = Math.floor(ms / 60000);
                    if (mins < 60) return tr('{0}m ago', [mins]);
                    const hrs = Math.floor(mins / 60);
                    if (hrs <= 24) return tr('{0}h ago', [hrs]);
                    const days = Math.floor(hrs / 24);
                    if (days < 7) return tr(days === 1 ? '{0} day ago' : '{0} days ago', [days]);
                    const weeks = Math.floor(days / 7);
                    return tr(weeks === 1 ? '{0} week ago' : '{0} weeks ago', [weeks]);
                  };
                  return {
                    id: String(st?.id || hl.id),
                    type: isVid ? 'video' : 'image',
                    media: { uri: url },
                    thumbnailUrl: thumb,
                    duration: isVid ? 15000 : 5000,
                    timestamp: formatRelTime(rawTs),
                    viewsCount: Number(st?.views_count ?? st?.viewsCount ?? 0),
                    likesCount: Number(st?.likes_count ?? st?.likesCount ?? 0),
                    commentsCount: Number(st?.comments_count ?? st?.commentsCount ?? 0),
                  };
                });
                const fallbackItems: StoryItem[] =
                  storyItems.length > 0
                    ? storyItems
                    : hl.coverUrl
                      ? [
                          {
                            id: hl.storyIds?.[0] || hl.id,
                            type: 'image',
                            media: { uri: hl.coverUrl },
                            thumbnailUrl: hl.coverUrl,
                            duration: 5000,
                            timestamp: 'Highlight',
                            viewsCount: 0,
                            likesCount: 0,
                            commentsCount: 0,
                          },
                        ]
                      : [];
                if (fallbackItems.length > 0) {
                  setViewingHighlightId(hl.id);
                  setViewingHighlight({
                    userId: String(user?.id || 'highlight'),
                    username: hl.title,
                    avatar: hl.coverUrl || me.avatar || user?.avatar || null,
                    isSelf: true,
                    items: fallbackItems,
                  });
                } else {
                  openEditHighlight(hl);
                }
              }}
              onLongPress={() => {
                Alert.alert('Manage Highlight', `Edit or remove "${hl.title}"?`, [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Edit', onPress: () => openEditHighlight(hl) },
                  {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: () => {
                      const prev = highlights;
                      const next = prev.filter((h) => h.id !== hl.id);
                      setHighlights(next);
                      postsV2Api.deleteHighlight(hl.id).catch(() => setHighlights(prev));
                    },
                  },
                ]);
              }}
              style={styles.highlightItem}
            >
              <View style={[styles.highlightCircle, { borderColor: '#5F03FF' }]}>
                {hl.coverUrl ? (
                  <Image source={{ uri: hl.coverUrl }} style={styles.highlightImg} contentFit="cover" />
                ) : (
                  <UserAvatar uri={me.avatar || user?.avatar} size={fx(56)} />
                )}
              </View>
              <Text style={[styles.highlightLabel, { color: textPrimary }]} numberOfLines={1}>
                {hl.title}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Icon tabs */}
        <View style={styles.tabsRow}>
          {TABS.map((t) => (
            <TouchableOpacity
              key={t.key}
              accessibilityLabel={tr({ grid: 'Posts', shorts: 'Shorts', reposts: 'Reposts', saved: 'Saved', tagged: 'Tagged' }[t.key as string] ?? t.key)}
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
            { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)' },
          ]}
        />

        {/* Tab content: each icon bar tab renders live user data */}
        <View style={{ paddingTop: fx(4) }}>
          {contentLoading ? (
            <ProfileGridSkeleton />
          ) : (
            (() => {
              const visibleReposts = repostedPosts.filter((p) => p?.id && storeRepostedIds[String(p.id)] !== false);
              const visibleSaved = savedPosts.filter((p) => p?.id && storeSavedIds[String(p.id)] !== false);
              const items =
                activeTab === 'grid'
                  ? userPosts
                  : activeTab === 'shorts'
                    ? userShorts
                    : activeTab === 'reposts'
                      ? visibleReposts
                      : activeTab === 'saved'
                        ? visibleSaved
                        : taggedPosts;

              const tabError =
                activeTab === 'grid'
                  ? author.postsError ?? meError
                  : activeTab === 'shorts'
                    ? author.shortsError ?? meError
                    : extraErrors[activeTab];
              if (items.length === 0 && tabError) return <LoadError error={tabError} onRetry={retryContent} />;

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
                  reposts: {
                    title: 'No Reposts Yet',
                    sub: 'Posts, Shorts, and Vision videos you repost will appear here.',
                    Icon: Repeat2,
                  },
                  saved: {
                    title: 'Nothing Saved Yet',
                    sub: 'Save posts you want to revisit and they will show up here.',
                    Icon: Bookmark,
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
                      item?.playback?.thumbnailUrl ||
                      item?.media?.[0]?.thumbnail_url ||
                      item?.media?.[0]?.cdn_url ||
                      item?.media?.[0]?.thumbnailUrl ||
                      item?.media?.[0]?.url ||
                      item?.playback?.cdnUrl ||
                      item?.mediaUrls?.[0] ||
                      item?.thumbnail_url ||
                      item?.thumbnailUrl ||
                      item?.imageUrl ||
                      null;
                    const isShort = activeTab === 'shorts' || String(item?.type || '').toLowerCase() === 'short';
                    const isVision =
                      activeTab === 'vision' ||
                      Boolean(item?.isVision) ||
                      String(item?.type || item?.postType || '').toLowerCase() === 'vision';
                    const isVideoTile =
                      isShort ||
                      isVision ||
                      item?.media?.[0]?.kind === 'video' ||
                      /\.(mp4|mov|m4v|webm|mkv)(\?|$)/i.test(String(mediaUrl || ''));
                    const rawThumb =
                      item?.playback?.thumbnailUrl ||
                      item?.media?.[0]?.thumbnail_url ||
                      item?.media?.[0]?.thumbnailUrl ||
                      item?.thumbnail_url ||
                      item?.thumbnailUrl ||
                      null;
                    return (
                      <TouchableOpacity
                        key={item?.id || `${activeTab}-${idx}`}
                        activeOpacity={0.9}
                        onPress={() => {
                          if (isShort) {
                            const sid = item?.id ? String(item.id) : '';
                            if (activeTab === 'saved' || activeTab === 'reposts') {
                              router.push({
                                pathname: '/(tabs)/shorts',
                                params: { tab: 'shorts', ...(sid ? { shortId: sid } : {}) },
                              } as never);
                            } else {
                              const uid = user?.id ? String(user.id) : '';
                              router.push({
                                pathname: '/(tabs)/shorts',
                                params: {
                                  tab: 'shorts',
                                  ...(uid ? { authorId: uid } : {}),
                                  ...(sid ? { shortId: sid } : {}),
                                },
                              } as never);
                            }
                          } else if ((isVision || isVideoTile) && item?.id) {
                            router.push({
                              pathname: '/(tabs)/shorts',
                              params: { tab: 'vision', visionId: String(item.id), openedAt: String(Date.now()) },
                            } as never);
                          } else {
                            setPostsFeedIndex(idx);
                          }
                        }}
                        style={isShort ? styles.shortCard : styles.squareCard}
                      >
                        {isVideoTile && mediaUrl && !rawThumb ? (
                          <View style={[StyleSheet.absoluteFill, { backgroundColor: '#0D1117' }]}>
                            {posterFor(mediaUrl) ? (
                              <Image
                                source={{ uri: posterFor(mediaUrl) }}
                                style={StyleSheet.absoluteFill}
                                contentFit="cover"
                                cachePolicy="memory-disk"
                              />
                            ) : null}
                            <View style={styles.topRightPill}>
                              <Play size={12} color="#FFFFFF" fill="#FFFFFF" />
                            </View>
                          </View>
                        ) : mediaUrl ? (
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
                            <BookmarkCheck size={14} color="#FFFFFF" />
                            
    </View>
                        ) : activeTab === 'reposts' ? (
                          <View style={styles.topRightPill}>
                            <Repeat2 size={13} color="#FFFFFF" />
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
                              <Text style={styles.cardBadgeText}>
                          {Number(item?.viewersCount ?? item?.viewers_count ?? item?.views_count ?? item?.viewsCount ?? 0)}
                        </Text>
                              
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
          {pagedTab ? (
            <LoadMoreFooter
              loading={author.loadingMore === pagedTab}
              error={author.moreError?.tab === pagedTab ? author.moreError.error : null}
              onRetry={() => author.loadMore(pagedTab)}
            />
          ) : null}
        </View>
      </ScrollView>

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
            : activeTab === 'reposts'
              ? 'Reposts'
              : activeTab === 'tagged'
                ? 'Tagged'
                : 'Posts'
        }
        posts={(
          activeTab === 'saved'
            ? savedPosts.filter((p) => p?.id && storeSavedIds[String(p.id)] !== false)
            : activeTab === 'reposts'
              ? repostedPosts.filter((p) => p?.id && storeRepostedIds[String(p.id)] !== false)
              : activeTab === 'tagged'
                ? taggedPosts
                : userPosts
        ).map((it): ProfileFeedPost => {
          const img =
            it?.media?.[0]?.thumbnail_url ||
            it?.media?.[0]?.thumbnailUrl ||
            it?.media?.[0]?.cdn_url ||
            it?.media?.[0]?.url ||
            it?.mediaUrls?.[0] ||
            it?.imageUrl ||
            null;
          const vid =
            pickVideoUrl(it?.media?.[0], it?.playback) || null;
          const isVid =
            it?.type === 'vision' ||
            it?.type === 'short' ||
            it?.media?.[0]?.kind === 'video' ||
            /\.(mp4|mov|m4v|webm|mkv)(\?|$)/i.test(String(vid || img || ''));
          return {
            id: String(it?.id || ''),
            authorId: String(it?.author_id || it?.author?.id || user?.id || ''),
            authorName: String(it?.author?.name || me.name || 'User'),
            authorUsername: String(it?.author?.username || me.username || 'user'),
            authorAvatar: it?.author?.avatar ? String(it.author.avatar) : me.avatar,
            imageUrl: img ? String(img) : null,
            videoUrl: isVid && vid ? String(vid) : undefined,
            isVideo: isVid,
            caption: /^shared (via infliq|a new (post|story|short|video) on infliq)\.?$/i.test(String(it?.caption || it?.content || '').trim())
              ? ''
              : String(it?.caption || it?.content || ''),
            likesCount: Number(it?.likes_count ?? it?.likesCount ?? 0),
            commentsCount: Number(it?.comments_count ?? it?.commentsCount ?? 0),
            sharesCount: Number(it?.shares_count ?? it?.sharesCount ?? 0),
            isSaved: activeTab === 'saved' || Boolean(it?.isSaved || it?.saved),
          };
        })}
        initialIndex={postsFeedIndex ?? 0}
        currentUserId={user?.id}
        onClose={() => setPostsFeedIndex(null)}
        onDeleted={author.removePost}
        onEndReached={activeTab === 'grid' ? () => author.loadMore('posts') : undefined}
        onToggleSave={(id, nextSaved) => {
          if (!nextSaved) {
            setSavedPosts((prev) => {
              const remaining = prev.filter((p) => String(p.id) !== id);
              if (activeTab === 'saved' && remaining.length === 0) {
                setPostsFeedIndex(null);
              }
              return remaining;
            });
          }
        }}
        onToggleRepost={(id, nextReposted) => {
          if (!nextReposted) {
            setRepostedPosts((prev) => {
              const remaining = prev.filter((p) => String(p.id) !== id);
              if (activeTab === 'reposts' && remaining.length === 0) {
                setPostsFeedIndex(null);
              }
              return remaining;
            });
          }
        }}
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

      <StoryViewer
        visible={!!viewingHighlight}
        initialUserId={viewingHighlight?.userId ?? null}
        customUser={viewingHighlight}
        highlightConfig={
          viewingHighlight && viewingHighlightId
            ? (() => {
                const activeHl = highlights.find((h) => h.id === viewingHighlightId);
                return {
                  highlightId: viewingHighlightId,
                  title: activeHl?.title || viewingHighlight.username,
                  isOwner: true,
                  onAddStories: () => {
                    if (activeHl) openEditHighlight(activeHl);
                    else openCreateHighlight();
                  },
                  onEditHighlight: () => {
                    if (activeHl) openEditHighlight(activeHl);
                  },
                  onEditCover: () => {
                    if (activeHl) openEditHighlight(activeHl);
                  },
                  onRemoveStory: async (storyId: string) => {
                    if (!activeHl) return;
                    const remainingIds = (activeHl.storyIds || []).filter((id) => id !== storyId);
                    const remainingStories = activeHl.stories.filter((s: any) => String(s?.id) !== storyId);
                    if (remainingIds.length === 0) {
                      await postsV2Api.deleteHighlight(activeHl.id).catch(() => {});
                      const next = highlights.filter((h) => h.id !== activeHl.id);
                      setHighlights(next);
                      if (user?.id) AsyncStorage.setItem(`infliq_highlights_${user.id}`, JSON.stringify(next)).catch(() => {});
                      return;
                    }
                    await postsV2Api.updateHighlight(activeHl.id, {
                      title: activeHl.title,
                      storyIds: remainingIds,
                      ...(activeHl.coverUrl ? { coverUrl: activeHl.coverUrl } : {}),
                    }).catch(() => {});
                    const next = highlights.map((h) =>
                      h.id === activeHl.id ? { ...h, storyIds: remainingIds, stories: remainingStories } : h,
                    );
                    setHighlights(next);
                    if (user?.id) AsyncStorage.setItem(`infliq_highlights_${user.id}`, JSON.stringify(next)).catch(() => {});
                    showInfliqToast({ title: 'Removed', message: 'Story removed from highlight.', kind: 'info' });
                  },
                  onDeleteHighlight: async () => {
                    if (!activeHl) return;
                    const prev = highlights;
                    const next = prev.filter((h) => h.id !== activeHl.id);
                    setHighlights(next);
                    if (user?.id) AsyncStorage.setItem(`infliq_highlights_${user.id}`, JSON.stringify(next)).catch(() => {});
                    await postsV2Api.deleteHighlight(activeHl.id).catch(() => setHighlights(prev));
                    showInfliqToast({ title: 'Deleted', message: `"${activeHl.title}" highlight deleted.`, kind: 'info' });
                  },
                };
              })()
            : null
        }
        onClose={() => {
          setViewingHighlight(null);
          setViewingHighlightId(null);
        }}
      />

      {/* Create / Edit Story Highlight Modal (Full Story History Grid) */}
      <Modal
        visible={highlightModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setHighlightModalOpen(false)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setHighlightModalOpen(false)}>
          <Pressable
            onPress={() => {}}
            style={[
              styles.avatarSheet,
              {
                backgroundColor: theme.isDark ? theme.colors.surfaceCard : '#FFFFFF',
                paddingBottom: Math.max(insets.bottom, fx(20)),
                maxHeight: '85%',
              },
            ]}
          >
            <View style={styles.sheetHandle} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: fx(10) }}>
              <Text style={[styles.highlightModalTitle, { color: textPrimary, marginBottom: 0 }]}>
                {editingHighlightId ? 'Edit Highlight' : 'Add to Highlight'}
              </Text>
              <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(12.5), color: '#5F03FF' }}>
                {Object.values(selectedStoryIds).filter(Boolean).length} selected
              </Text>
            </View>
            {highlights.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: fx(8), marginBottom: fx(10) }}
              >
                <TouchableOpacity
                  onPress={() => {
                    setEditingHighlightId(null);
                    setHighlightTitle('');
                  }}
                  style={{
                    paddingHorizontal: fx(12),
                    paddingVertical: fx(6),
                    borderRadius: fx(16),
                    backgroundColor: !editingHighlightId ? '#5F03FF' : theme.isDark ? theme.colors.surfaceSubtle : '#F2F4F7',
                  }}
                >
                  <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(12), color: !editingHighlightId ? '#FFFFFF' : textPrimary }}>
                    + New
                  </Text>
                </TouchableOpacity>
                {highlights.map((hl) => {
                  const activeTarget = editingHighlightId === hl.id;
                  return (
                    <TouchableOpacity
                      key={hl.id}
                      onPress={() => {
                        setEditingHighlightId(hl.id);
                        setHighlightTitle(hl.title);
                        const merged: Record<string, boolean> = { ...selectedStoryIds };
                        (hl.storyIds || []).forEach((id) => {
                          merged[id] = true;
                        });
                        setSelectedStoryIds(merged);
                      }}
                      style={{
                        paddingHorizontal: fx(12),
                        paddingVertical: fx(6),
                        borderRadius: fx(16),
                        backgroundColor: activeTarget ? '#5F03FF' : theme.isDark ? theme.colors.surfaceSubtle : '#F2F4F7',
                      }}
                    >
                      <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(12), color: activeTarget ? '#FFFFFF' : textPrimary }} numberOfLines={1}>
                        {hl.title}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : null}
            <TextInput
              value={highlightTitle}
              onChangeText={setHighlightTitle}
              placeholder="Highlight Name (e.g. Travel)"
              placeholderTextColor="#9CA3AF"
              style={[
                styles.highlightInput,
                {
                  color: textPrimary,
                  borderColor: theme.isDark ? theme.colors.borderDefault : '#D0D5DD',
                  backgroundColor: theme.isDark ? theme.colors.surfaceSubtle : '#F9FAFB',
                },
              ]}
            />
            {archiveStories.length === 0 ? (
              <View style={{ paddingVertical: fx(24), alignItems: 'center', gap: fx(10) }}>
                <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(13), color: '#667085' }}>
                  No stories found yet. Add a story first!
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setHighlightModalOpen(false);
                    router.push('/(tabs)/create?mode=story' as never);
                  }}
                  style={styles.highlightSaveBtn}
                >
                  <Text style={styles.highlightSaveText}>Create Story</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  style={{ maxHeight: fx(350), width: '100%' }}
                  contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: fx(8), paddingVertical: fx(8) }}
                >
                  {archiveStories.map((st: any) => {
                    const sid = String(st.id);
                    const picked = !!selectedStoryIds[sid];
                    const isCover = coverStoryId === sid;
                    const med = Array.isArray(st?.media) ? st.media[0] : null;
                    const uri = med?.thumbnail_url || med?.cdn_url || med?.url || st?.mediaUrl;
                    const isVid = med?.kind === 'video' || (med?.mime_type || '').startsWith('video/');
                    const rawDate = st?.created_at || st?.createdAt;
                    const dateLabel = rawDate
                      ? new Date(rawDate).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: '2-digit' })
                      : '';
                    return (
                      <TouchableOpacity
                        key={sid}
                        onPress={() => setSelectedStoryIds((p) => ({ ...p, [sid]: !p[sid] }))}
                        onLongPress={() => {
                          setSelectedStoryIds((p) => ({ ...p, [sid]: true }));
                          setCoverStoryId(sid);
                          showInfliqToast({ title: 'Cover Selected', message: 'This story will be used as the highlight cover.', kind: 'info' });
                        }}
                        style={[
                          styles.highlightStoryPick,
                          picked && { borderColor: '#5F03FF', borderWidth: 3 },
                        ]}
                      >
                        {uri ? (
                          <Image source={{ uri: String(uri) }} style={StyleSheet.absoluteFill} contentFit="cover" />
                        ) : null}
                        {isVid ? (
                          <View style={{ position: 'absolute', left: fx(6), top: fx(6), backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: fx(10), padding: fx(3) }}>
                            <Play size={10} color="#FFFFFF" fill="#FFFFFF" />
                          </View>
                        ) : null}
                        {dateLabel ? (
                          <View style={{ position: 'absolute', left: fx(5), bottom: fx(5), backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: fx(6), paddingHorizontal: fx(5), paddingVertical: fx(2) }}>
                            <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(9.5), color: '#FFFFFF' }}>{dateLabel}</Text>
                          </View>
                        ) : null}
                        {picked ? (
                          <TouchableOpacity
                            onPress={(e) => {
                              e.stopPropagation();
                              setCoverStoryId(sid);
                            }}
                            style={{
                              position: 'absolute',
                              right: fx(5),
                              top: fx(5),
                              paddingHorizontal: fx(6),
                              paddingVertical: fx(2),
                              borderRadius: fx(8),
                              backgroundColor: isCover ? '#5F03FF' : 'rgba(0,0,0,0.65)',
                            }}
                          >
                            <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(9), color: '#FFFFFF' }}>
                              {isCover ? 'Cover' : '✓'}
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
                <TouchableOpacity
                  disabled={savingHighlight}
                  onPress={handleSaveHighlight}
                  style={[styles.highlightSaveBtn, savingHighlight && { opacity: 0.6 }]}
                >
                  {savingHighlight ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.highlightSaveText}>
                      {editingHighlightId ? 'Save Changes' : 'Save Highlight'}
                    </Text>
                  )}
                </TouchableOpacity>
              </>
            )}
          </Pressable>
        </Pressable>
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
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: fx(23),
  },
  avatarBox: { width: fx(81), height: fx(81), alignItems: 'center', justifyContent: 'center' },
  avatarImg: {
    width: fx(73),
    height: fx(73),
    borderRadius: fx(36.5),
    overflow: 'hidden',
  },
  avatarRing: { position: 'absolute', left: 0, top: 0, width: fx(81), height: fx(81) },
  statsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginLeft: fx(12),
  },
  statCol: { alignItems: 'center', paddingHorizontal: fx(2) },
  statNum: { fontFamily: infliqFonts.bold, fontSize: fx(20), lineHeight: fx(26) },
  /** Long words in other languages use the whole column and shrink to fit. */
  statLabelFit: { alignSelf: 'stretch', textAlign: 'center', paddingHorizontal: 1 },
  statLabel: { fontFamily: infliqFonts.medium, fontSize: fx(12), lineHeight: fx(16), color: '#939393', textAlign: 'center', paddingHorizontal: fx(4), includeFontPadding: false },
  bioBlock: { paddingHorizontal: fx(23), marginTop: fx(12) },
  bioTitle: { fontFamily: infliqFonts.semiBold, fontSize: fx(18), lineHeight: fx(23), marginBottom: fx(3) },
  bioLine: { fontFamily: infliqFonts.medium, fontSize: fx(14), lineHeight: fx(20), color: '#7B7B7B' },
  bioEmail: { color: '#5F03FF' },
  btnRow: {
    paddingHorizontal: fx(23),
    marginTop: fx(14),
    flexDirection: 'row',
    gap: fx(16),
  },
  pill: {
    flex: 1,
    minWidth: 0,
    height: fx(44),
    paddingHorizontal: fx(10),
    borderRadius: fx(50),
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: {
    width: '100%',
    fontFamily: infliqFonts.medium,
    fontSize: fx(15),
    textAlign: 'center',
    includeFontPadding: false,
    paddingHorizontal: fx(4),
  },
  highlightsRow: {
    paddingHorizontal: fx(23),
    marginTop: fx(14),
    gap: fx(12),
    alignItems: 'center',
  },
  highlightItem: {
    alignItems: 'center',
    width: fx(72),
    gap: fx(5),
  },
  highlightCircle: {
    width: fx(62),
    height: fx(62),
    borderRadius: fx(31),
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  highlightImg: {
    width: fx(56),
    height: fx(56),
    borderRadius: fx(28),
  },
  highlightLabel: {
    width: '100%',
    textAlign: 'center',
    fontFamily: infliqFonts.medium,
    fontSize: fx(11.5),
  },
  highlightModalTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(17),
    marginBottom: fx(12),
    textAlign: 'center',
  },
  highlightInput: {
    height: fx(46),
    borderRadius: fx(12),
    borderWidth: 1,
    paddingHorizontal: fx(14),
    fontFamily: infliqFonts.regular,
    fontSize: fx(14),
    marginBottom: fx(10),
  },
  highlightStoryPick: {
    width: fx(110),
    height: fx(162),
    borderRadius: fx(12),
    overflow: 'hidden',
    backgroundColor: '#E5E7EB',
  },
  highlightSaveBtn: {
    height: fx(46),
    borderRadius: fx(14),
    backgroundColor: '#5F03FF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: fx(24),
    marginTop: fx(8),
  },
  highlightSaveText: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(14),
    color: '#FFFFFF',
  },
  tabsRow: { marginTop: fx(14), height: fx(47), width: '100%' },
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
  divider: { width: '100%', height: 1 },
  gridClip: {
    flex: 1,
    marginTop: fx(14),
    marginHorizontal: fx(23),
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
    width: '48.5%',
    height: fx(280),
    borderRadius: fx(20),
    overflow: 'hidden',
    backgroundColor: '#D9D9D9',
  },
  squareCard: {
    width: '48.5%',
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

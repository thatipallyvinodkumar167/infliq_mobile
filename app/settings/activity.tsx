import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Heart, MessageCircle, Play, Repeat2, Tag } from 'lucide-react-native';
import { ProfilePostsFeedModal, type ProfileFeedPost } from '../../components/profile/ProfilePostsFeedModal';
import { ProfileGridSkeleton } from '../../components/ui/Skeleton';
import { SettingsPage } from '../../components/ui/SettingsKit';
import { useAuth } from '../../hooks/useAuth';
import { LoadError } from '../../components/ui/LoadError';
import { engagementV2Api, postsV2Api } from '../../services/infliqApi';
import { fx, infliqFonts, useTheme } from '../../theme';

type ActivityTab = 'likes' | 'comments' | 'reposts' | 'tags';

const TABS: { key: ActivityTab; label: string; Icon: any }[] = [
  { key: 'likes', label: 'Likes', Icon: Heart },
  { key: 'comments', label: 'Comments', Icon: MessageCircle },
  { key: 'reposts', label: 'Reposts', Icon: Repeat2 },
  { key: 'tags', label: 'Tags', Icon: Tag },
];

export default function ActivityScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { user } = useAuth();
  const params = useLocalSearchParams<{ tab?: string }>();
  const initialTab: ActivityTab =
    params.tab === 'comments' || params.tab === 'reposts' || params.tab === 'tags' ? params.tab : 'likes';
  const [activeTab, setActiveTab] = useState<ActivityTab>(initialTab);
  useEffect(() => {
    if (params.tab === 'likes' || params.tab === 'comments' || params.tab === 'reposts' || params.tab === 'tags') {
      setActiveTab(params.tab);
    }
  }, [params.tab]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<Partial<Record<ActivityTab, unknown>>>({});
  const [reloadKey, setReloadKey] = useState(0);
  const [likedPosts, setLikedPosts] = useState<any[]>([]);
  const [commentsList, setCommentsList] = useState<any[]>([]);
  const [repostedPosts, setRepostedPosts] = useState<any[]>([]);
  const [taggedPosts, setTaggedPosts] = useState<any[]>([]);
  const [feedModalIndex, setFeedModalIndex] = useState<number | null>(null);

  const isDark = theme.isDark;
  const textPrimary = isDark ? theme.colors.textPrimary : '#101828';
  const textSecondary = isDark ? theme.colors.textSecondary : '#667085';
  const cardBg = isDark ? theme.colors.surfaceCard : '#FFFFFF';
  const borderCol = isDark ? theme.colors.borderDefault : '#EAECF0';

  useEffect(() => {
    let active = true;
    setLoading(true);
    const failed: Partial<Record<ActivityTab, unknown>> = {};
    const soft = (tabs: ActivityTab[], request: Promise<unknown>) =>
      request.catch((error: unknown) => {
        for (const tab of tabs) failed[tab] = error;
        return null;
      });
    Promise.all([
      soft(['likes'], engagementV2Api.getLiked()),
      soft(['comments', 'reposts'], engagementV2Api.getActivity()),
      soft(['tags'], postsV2Api.list()),
    ])
      .then(([likedRes, actRes, allRes]: any) => {
        if (!active) return;
        setErrors(failed);
        const allPosts: any[] = Array.isArray(allRes?.posts)
          ? allRes.posts
          : Array.isArray(allRes?.data)
            ? allRes.data
            : Array.isArray(allRes)
              ? allRes
              : [];
        const byId = new Map<string, any>();
        for (const p of allPosts) {
          if (p?.id) byId.set(String(p.id), p);
        }

        const rawLiked: any[] = Array.isArray(likedRes?.posts)
          ? likedRes.posts
          : Array.isArray(likedRes?.liked)
            ? likedRes.liked
            : Array.isArray(likedRes?.data)
              ? likedRes.data
              : Array.isArray(actRes?.likes)
                ? actRes.likes
                : [];
        const likedMap = new Map<string, any>();
        for (const entry of rawLiked) {
          const p = entry?.post ?? (entry?.media ? entry : byId.get(String(entry?.post_id ?? entry?.postId ?? entry?.id ?? '')));
          if (p?.id && !likedMap.has(String(p.id))) likedMap.set(String(p.id), p);
        }
        setLikedPosts(Array.from(likedMap.values()));

        const rawComments: any[] = Array.isArray(actRes?.comments)
          ? actRes.comments
          : Array.isArray(actRes?.data?.comments)
            ? actRes.data.comments
            : [];
        setCommentsList(rawComments);

        const rawReposts: any[] = Array.isArray(actRes?.reposts)
          ? actRes.reposts
          : Array.isArray(actRes?.shares)
            ? actRes.shares
            : [];
        const reposted = rawReposts
          .map((r) => r?.post ?? byId.get(String(r?.post_id ?? r?.postId ?? r?.id ?? '')))
          .filter((p) => p?.id);
        setRepostedPosts(reposted);

        const myId = user?.id ? String(user.id) : '';
        const unameHint = String(user?.username || '').trim().toLowerCase();
        const tagged = allPosts.filter((p) => {
          const ids: any[] = Array.isArray(p?.tagged_user_ids) ? p.tagged_user_ids : [];
          const tus: any[] = Array.isArray(p?.taggedUsers) ? p.taggedUsers : [];
          const cap = String(p?.caption || '').toLowerCase();
          return (
            (myId && ids.some((tid) => String(tid) === myId)) ||
            (myId && tus.some((tu) => String(tu?.id || tu?.userId || '') === myId)) ||
            (!!unameHint && cap.includes(`@${unameHint}`))
          );
        });
        setTaggedPosts(tagged);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id, user?.username, reloadKey]);

  const activeGridPosts =
    activeTab === 'likes' ? likedPosts : activeTab === 'reposts' ? repostedPosts : activeTab === 'tags' ? taggedPosts : [];

  const toFeedPosts = (items: any[]): ProfileFeedPost[] =>
    items.map((it) => {
      const media = Array.isArray(it?.media) ? it.media[0] : null;
      const uri = media?.cdn_url || media?.url || media?.thumbnail_url || it?.mediaUrl || null;
      return {
        id: String(it.id),
        authorId: String(it?.author?.id || it?.author_id || user?.id || ''),
        authorName: String(it?.author?.name || it?.author?.username || 'Creator'),
        authorUsername: String(it?.author?.username || 'creator'),
        authorAvatar: it?.author?.avatar ? String(it.author.avatar) : null,
        imageUrl: uri ? String(uri) : null,
        caption: String(it?.caption || ''),
        likesCount: Number(it?.likes_count ?? it?.likesCount ?? 0),
        commentsCount: Number(it?.comments_count ?? it?.commentsCount ?? 0),
        sharesCount: Number(it?.shares_count ?? it?.sharesCount ?? 0),
        createdAt: it?.created_at || it?.createdAt,
      };
    });

  const pageTitle =
    activeTab === 'likes'
      ? 'Likes'
      : activeTab === 'comments'
        ? 'Comments'
        : activeTab === 'reposts'
          ? 'Reposts'
          : 'Tags';

  return (
    <SettingsPage title={pageTitle}>

      {loading ? (
        <ProfileGridSkeleton />
      ) : errors[activeTab] && (activeTab === 'comments' ? commentsList : activeGridPosts).length === 0 ? (
        <LoadError error={errors[activeTab]} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : activeTab === 'comments' ? (
        commentsList.length === 0 ? (
          <View style={styles.emptyBox}>
            <MessageCircle size={fx(32)} color={textSecondary} />
            <Text style={[styles.emptyTitle, { color: textPrimary }]}>No comments yet</Text>
            <Text style={[styles.emptySub, { color: textSecondary }]}>
              Comments you leave on posts will appear here.
            </Text>
          </View>
        ) : (
          <View style={{ gap: fx(10) }}>
            {commentsList.map((c: any, idx: number) => {
              const postId = c?.post_id || c?.postId || c?.post?.id;
              return (
                <TouchableOpacity
                  key={String(c?.id || idx)}
                  activeOpacity={0.85}
                  onPress={() => {
                    if (postId) {
                      router.push(
                        `/comments?postId=${encodeURIComponent(String(postId))}&commentId=${encodeURIComponent(String(c.id || ''))}` as never,
                      );
                    }
                  }}
                  style={[styles.commentRow, { backgroundColor: cardBg, borderColor: borderCol }]}
                >
                  <MessageCircle size={fx(18)} color="#5F03FF" />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.commentBody, { color: textPrimary }]} numberOfLines={2}>
                      {String(c?.body || c?.text || c?.content || '')}
                    </Text>
                    <Text style={[styles.commentMeta, { color: textSecondary }]}>
                      {c?.created_at || c?.createdAt
                        ? new Date(c.created_at || c.createdAt).toLocaleDateString()
                        : 'View post'}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )
      ) : activeGridPosts.length === 0 ? (
        <View style={styles.emptyBox}>
          {activeTab === 'likes' ? (
            <Heart size={fx(32)} color={textSecondary} />
          ) : activeTab === 'reposts' ? (
            <Repeat2 size={fx(32)} color={textSecondary} />
          ) : (
            <Tag size={fx(32)} color={textSecondary} />
          )}
          <Text style={[styles.emptyTitle, { color: textPrimary }]}>
            {activeTab === 'likes'
              ? 'No liked posts yet'
              : activeTab === 'reposts'
                ? 'No reposts yet'
                : 'No tagged posts yet'}
          </Text>
          <Text style={[styles.emptySub, { color: textSecondary }]}>
            {activeTab === 'likes'
              ? 'Posts you like across INFLIQ will show up here.'
              : activeTab === 'reposts'
                ? 'Posts you repost or share will show up here.'
                : 'Posts where you are tagged will show up here.'}
          </Text>
        </View>
      ) : (
        <View style={styles.grid}>
          {activeGridPosts.map((item: any, idx: number) => {
            const media = Array.isArray(item?.media) ? item.media[0] : null;
            const thumbUri = media?.thumbnail_url || media?.cdn_url || media?.url || item?.mediaUrl || null;
            const isVideo = item?.type === 'short' || item?.type === 'vision' || media?.kind === 'video';
            return (
              <TouchableOpacity
                key={String(item?.id || idx)}
                activeOpacity={0.85}
                onPress={() => setFeedModalIndex(idx)}
                style={styles.gridCard}
              >
                {thumbUri ? (
                  <Image source={{ uri: String(thumbUri) }} style={StyleSheet.absoluteFill} contentFit="cover" />
                ) : (
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: '#1E2438', padding: fx(10), justifyContent: 'center' }]}>
                    <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(12), color: '#FFFFFF' }} numberOfLines={3}>
                      {String(item?.caption || 'Post')}
                    </Text>
                  </View>
                )}
                {isVideo ? (
                  <View style={styles.playBadge}>
                    <Play size={fx(12)} color="#FFFFFF" fill="#FFFFFF" />
                  </View>
                ) : null}
                {activeTab === 'likes' ? (
                  <View style={styles.heartBadge}>
                    <Heart size={fx(12)} color="#FFFFFF" fill="#FFFFFF" />
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      <ProfilePostsFeedModal
        visible={feedModalIndex !== null}
        title={activeTab === 'likes' ? 'Liked Posts' : activeTab === 'reposts' ? 'Reposts' : 'Tagged Posts'}
        posts={toFeedPosts(activeGridPosts)}
        initialIndex={feedModalIndex ?? 0}
        onClose={() => setFeedModalIndex(null)}
      />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  subtitle: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(13.5),
    lineHeight: fx(20),
    marginBottom: fx(16),
  },
  tabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: fx(8),
    marginBottom: fx(18),
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(6),
    paddingHorizontal: fx(13),
    paddingVertical: fx(9),
    borderRadius: fx(20),
    borderWidth: 1,
  },
  tabLabel: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(12.5),
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: fx(10),
  },
  gridCard: {
    width: '48.5%',
    height: fx(190),
    borderRadius: fx(18),
    overflow: 'hidden',
    backgroundColor: '#E5E7EB',
  },
  playBadge: {
    position: 'absolute',
    top: fx(10),
    left: fx(10),
    width: fx(26),
    height: fx(26),
    borderRadius: fx(13),
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartBadge: {
    position: 'absolute',
    top: fx(10),
    right: fx(10),
    width: fx(26),
    height: fx(26),
    borderRadius: fx(13),
    backgroundColor: '#FF3B5C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(12),
    padding: fx(14),
    borderRadius: fx(16),
    borderWidth: 1,
  },
  commentBody: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(13.5),
  },
  commentMeta: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(11.5),
    marginTop: fx(3),
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: fx(48),
    gap: fx(8),
  },
  emptyTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(16),
  },
  emptySub: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(13),
    textAlign: 'center',
  },
});

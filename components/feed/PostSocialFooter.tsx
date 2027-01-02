import { tr } from '../../i18n/app';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { engagementV2Api } from '../../services/infliqApi';
import { useAuth } from '../../hooks/useAuth';
import { appStore } from '../../store';
import { fx, infliqFonts, useTheme } from '../../theme';
import { UserAvatar } from '../ui/UserAvatar';

interface LikerUser {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
}

interface PreviewComment {
  id: string;
  username: string;
  body: string;
}

interface Props {
  postId: string;
  likesCount: number;
  commentsCount: number;
  onOpenComments: () => void;
}

export function PostSocialFooter({
  postId,
  likesCount,
  commentsCount,
  onOpenComments,
}: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { user: authUser } = useAuth();
  const [likers, setLikers] = useState<LikerUser[]>([]);
  const [comments, setComments] = useState<PreviewComment[]>([]);
  const [likesModalOpen, setLikesModalOpen] = useState(false);
  const [loadingLikes, setLoadingLikes] = useState(false);

  const textPrimary = theme.isDark ? theme.colors.textPrimary : '#101828';
  const textSecondary = theme.isDark ? theme.colors.textSecondary : '#667085';
  const sheetBg = theme.isDark ? theme.colors.surfaceCard : '#FFFFFF';
  const borderCol = theme.isDark ? theme.colors.borderSubtle : '#EAECF0';

  useEffect(() => {
    let mounted = true;
    if (likesCount > 0) {
      engagementV2Api
        .getPostLikes(postId)
        .then((res: any) => {
          if (!mounted) return;
          const raw: any[] = Array.isArray(res?.likes)
            ? res.likes
            : Array.isArray(res?.users)
              ? res.users
              : Array.isArray(res?.data)
                ? res.data
                : Array.isArray(res)
                  ? res
                  : [];
          const mapped: LikerUser[] = raw
            .map((entry: any) => {
              const u = entry?.user ?? entry;
              const id = String(u?.id || u?.userId || '');
              if (!id) return null;
              return {
                id,
                name: String(u?.name || u?.username || 'User'),
                username: String(u?.username || u?.name || 'user'),
                avatar: u?.avatar ? String(u.avatar) : null,
              };
            })
            .filter(Boolean) as LikerUser[];
          setLikers(mapped);
          if (authUser?.id && mapped.some((u) => u.id === String(authUser.id))) {
            appStore.getState().setPostLiked(postId, true);
          }
        })
        .catch(() => {});
    } else {
      setLikers([]);
    }
    return () => {
      mounted = false;
    };
  }, [postId, likesCount]);

  useEffect(() => {
    let mounted = true;
    if (commentsCount > 0) {
      engagementV2Api
        .getComments(postId, 'newest')
        .then((res: any) => {
          if (!mounted) return;
          const raw: any[] = Array.isArray(res?.comments)
            ? res.comments
            : Array.isArray(res?.data)
              ? res.data
              : Array.isArray(res)
                ? res
                : [];
          const mapped: PreviewComment[] = raw
            .slice(0, 2)
            .map((c: any) => ({
              id: String(c?.id || ''),
              username: String(c?.author?.username || c?.author?.name || c?.username || 'user'),
              body: String(c?.body || c?.content || c?.text || ''),
            }))
            .filter((c) => !!c.id && !!c.body);
          setComments(mapped);
        })
        .catch(() => {});
    } else {
      setComments([]);
    }
    return () => {
      mounted = false;
    };
  }, [postId, commentsCount]);

  const openLikesList = () => {
    setLikesModalOpen(true);
    setLoadingLikes(true);
    engagementV2Api
      .getPostLikes(postId)
      .then((res: any) => {
        const raw: any[] = Array.isArray(res?.likes)
          ? res.likes
          : Array.isArray(res?.users)
            ? res.users
            : Array.isArray(res?.data)
              ? res.data
              : Array.isArray(res)
                ? res
                : [];
        const mapped: LikerUser[] = raw
          .map((entry: any) => {
            const u = entry?.user ?? entry;
            const id = String(u?.id || u?.userId || '');
            if (!id) return null;
            return {
              id,
              name: String(u?.name || u?.username || 'User'),
              username: String(u?.username || u?.name || 'user'),
              avatar: u?.avatar ? String(u.avatar) : null,
            };
          })
          .filter(Boolean) as LikerUser[];
        setLikers(mapped);
      })
      .catch(() => {})
      .finally(() => setLoadingLikes(false));
  };

  if (likesCount <= 0 && comments.length === 0 && commentsCount <= 0) {
    return null;
  }

  const leadLiker = likers[0];
  const otherCount = Math.max(0, likesCount - 1);

  return (
    <View style={styles.wrap}>
      {likesCount > 0 ? (
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={openLikesList}
          style={styles.likesRow}
        >
          {likers.length > 0 ? (
            <View style={styles.avatarStack}>
              {likers.slice(0, 3).map((u, idx) => (
                <View
                  key={u.id}
                  style={[
                    styles.avatarRing,
                    {
                      borderColor: theme.isDark ? theme.colors.surfaceCard : '#FFFFFF',
                      marginLeft: idx === 0 ? 0 : -fx(6),
                    },
                  ]}
                >
                  <UserAvatar uri={u.avatar} size={fx(20)} />
                </View>
              ))}
            </View>
          ) : null}
          <Text style={[styles.likedByText, { color: textPrimary }]} numberOfLines={1}>
            {leadLiker ? (
              <>
                Liked by <Text style={styles.bold}>{leadLiker.username}</Text>
                {otherCount > 0 ? (
                  <>
                    {' '}and <Text style={styles.bold}>{otherCount === 1 ? tr('1 other') : tr('others')}</Text>
                  </>
                ) : null}
              </>
            ) : (
              <>
                <Text style={styles.bold}>{likesCount}</Text>{' '}
                {likesCount === 1 ? 'like' : 'likes'}
              </>
            )}
          </Text>
        </TouchableOpacity>
      ) : null}

      {comments.length > 0 ? (
        <View style={styles.commentsBlock}>
          {comments.map((c) => (
            <TouchableOpacity key={c.id} activeOpacity={0.75} onPress={onOpenComments}>
              <Text style={[styles.commentLine, { color: textPrimary }]} numberOfLines={2}>
                <Text style={styles.bold}>{c.username} </Text>
                <Text style={{ color: textSecondary }}>{c.body}</Text>
              </Text>
            </TouchableOpacity>
          ))}
          {commentsCount > comments.length ? (
            <TouchableOpacity activeOpacity={0.75} onPress={onOpenComments}>
              <Text style={[styles.viewAllText, { color: textSecondary }]}>
                View all {commentsCount} comments
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : commentsCount > 0 ? (
        <TouchableOpacity activeOpacity={0.75} onPress={onOpenComments}>
          <Text style={[styles.viewAllText, { color: textSecondary }]}>
            View all {commentsCount} comments
          </Text>
        </TouchableOpacity>
      ) : null}

      <Modal
        visible={likesModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setLikesModalOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setLikesModalOpen(false)}>
          <Pressable
            style={[
              styles.sheet,
              {
                backgroundColor: sheetBg,
                paddingBottom: Math.max(insets.bottom, fx(16)) + fx(8),
              },
            ]}
            onPress={() => {}}
          >
            <View style={styles.handle} />
            <View style={[styles.sheetHeader, { borderBottomColor: borderCol }]}>
              <Text style={[styles.sheetTitle, { color: textPrimary }]}>Likes</Text>
              <Pressable onPress={() => setLikesModalOpen(false)} hitSlop={8}>
                <X size={20} color={textPrimary} />
              </Pressable>
            </View>
            {loadingLikes && likers.length === 0 ? (
              <View style={{ paddingVertical: fx(28), alignItems: 'center' }}>
                <ActivityIndicator size="small" color="#5F03FF" />
              </View>
            ) : likers.length === 0 ? (
              <View style={{ paddingVertical: fx(28), alignItems: 'center' }}>
                <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(14), color: textSecondary }}>
                  No likes yet.
                </Text>
              </View>
            ) : (
              <ScrollView style={{ maxHeight: fx(320) }} showsVerticalScrollIndicator={false}>
                {likers.map((u) => (
                  <Pressable
                    key={u.id}
                    onPress={() => {
                      setLikesModalOpen(false);
                      router.push(`/user/${encodeURIComponent(u.id)}?name=${encodeURIComponent(u.name)}` as never);
                    }}
                    style={styles.likerRow}
                  >
                    <UserAvatar uri={u.avatar} size={fx(40)} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.likerName, { color: textPrimary }]} numberOfLines={1}>
                        {u.username}
                      </Text>
                      {u.name && u.name !== u.username ? (
                        <Text style={[styles.likerSub, { color: textSecondary }]} numberOfLines={1}>
                          {u.name}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: fx(10),
    gap: fx(6),
  },
  likesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(8),
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarRing: {
    borderRadius: fx(12),
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  likedByText: {
    flex: 1,
    fontFamily: infliqFonts.regular,
    fontSize: fx(13),
  },
  bold: {
    fontFamily: infliqFonts.bold,
  },
  commentsBlock: {
    gap: fx(3),
  },
  commentLine: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(13),
    lineHeight: fx(18),
  },
  viewAllText: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(12.5),
    marginTop: fx(2),
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: fx(22),
    borderTopRightRadius: fx(22),
    paddingHorizontal: fx(20),
    paddingTop: fx(10),
  },
  handle: {
    alignSelf: 'center',
    width: fx(40),
    height: fx(4),
    borderRadius: fx(2),
    backgroundColor: '#D0D5DD',
    marginBottom: fx(12),
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: fx(12),
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(16),
  },
  likerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(12),
    paddingVertical: fx(10),
  },
  likerName: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(14),
  },
  likerSub: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(12),
  },
});

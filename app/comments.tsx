import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Flag } from 'lucide-react-native';
import { ReportModal } from '../components/safety/ReportModal';
import { UserAvatar } from '../components/ui/UserAvatar';
import { showInfliqToast } from '../components/ui/InfliqToast';
import { CommentsSkeleton } from '../components/ui/Skeleton';
import { useAuth } from '../hooks/useAuth';
import { useAndroidKeyboardHeight } from '../hooks/useKeyboardHeight';
import { friendlyError } from '../services/http';
import { LoadError, LoadMoreFooter } from '../components/ui/LoadError';
import { COMMENTS_PAGE_SIZE, engagementV2Api, type ReactionType } from '../services/infliqApi';
import { useAppStore } from '../store';
import { validateComment } from '../services/validation';
import { fx, infliqFonts } from '../theme';

/* Comments bottom sheet — Figma 4:21004. Numbers are Figma px (430 × 932 frame). */

const A = {
  like: require('../assets/figma/comments/like.svg'),
  heart: require('../assets/figma/comments/heart.svg'),
  smile: require('../assets/figma/comments/smile.svg'),
  laugh: require('../assets/figma/comments/laugh.svg'),
  angry: require('../assets/figma/comments/angry.svg'),
  handle: require('../assets/figma/comments/handle.svg'),
  fingerLove: require('../assets/figma/comments/finger-love.svg'),
  reply: require('../assets/figma/comments/reply.svg'),
  line: require('../assets/figma/comments/line.svg'),
  send: require('../assets/figma/comments/send.svg'),
};

type Comment = { id: string; authorId?: string; avatar: string | null; name: string; time: string; text: string; likesCount: number; replies: number; initialLiked?: boolean };

function formatRelativeTime(raw?: string): string {
  if (!raw) return 'now';
  const ts = new Date(raw).getTime();
  if (!Number.isFinite(ts)) return 'now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 4) return weeks === 1 ? '1 week ago' : `${weeks} weeks ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return months === 1 ? '1 month ago' : `${months} months ago`;
  const years = Math.floor(days / 365);
  return years === 1 ? '1 year ago' : `${years} years ago`;
}

/** Says why comments are unavailable when the server gave a reason; other errors keep the general wording. */
function commentsError(err: unknown): unknown {
  const e = err as { status?: number; code?: string } | null;
  if (e?.code === 'PRIVATE_ACCOUNT') return 'This account is private.';
  if (e?.code === 'PRIVATE_COMMUNITY') return 'Join this community to see this post.';
  if (e?.status === 404) return 'This post is no longer available.';
  return err;
}

/** Reaction buttons: 47px boxes at Figma y 767; icon rect inside each box. */
const REACTIONS: { key: ReactionType; left: number; icon: number; x: number; y: number; w: number; h: number }[] = [
  { key: 'like', left: 11, icon: A.like, x: 12.92, y: 13.92, w: 20.17, h: 18.33 },
  { key: 'love', left: 102, icon: A.heart, x: 13, y: 15, w: 20, h: 18.35 },
  { key: 'fire', left: 193, icon: A.smile, x: 14, y: 15, w: 18, h: 18 },
  { key: 'laugh', left: 284, icon: A.laugh, x: 13, y: 14, w: 20, h: 20 },
  { key: 'wow', left: 375, icon: A.angry, x: 12, y: 13, w: 22, h: 22 },
];

const SHEET_TOP = 235;
const r = (y: number) => fx(y - SHEET_TOP); // Figma y → y inside the sheet

export default function CommentsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const keyboardHeight = useAndroidKeyboardHeight();
  const params = useLocalSearchParams<{ postId?: string; commentId?: string }>();
  const postId = typeof params.postId === 'string' ? params.postId : '';
  const highlightCommentId = typeof params.commentId === 'string' ? params.commentId : '';
  const commentsOff = useAppStore((s) => !!(postId && s.commentsDisabledPostIds[postId]));

  const defaultSheetH = Math.min(fx(932 - SHEET_TOP), Math.round((windowHeight - insets.top) * 0.78));
  const sheetHeight =
    keyboardHeight > 0
      ? Math.max(fx(260), Math.min(defaultSheetH, windowHeight - insets.top - keyboardHeight - fx(12)))
      : defaultSheetH;
  const scrollHeight = Math.max(fx(80), sheetHeight - fx(221));
  const footerOffset = sheetHeight - defaultSheetH;

  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(!!postId);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [reaction, setReaction] = useState<ReactionType | null>(null);
  const [parentId, setParentId] = useState<string | undefined>(undefined);
  const [draft, setDraft] = useState('');
  const [reportCommentId, setReportCommentId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<unknown>(null);
  /** Offset of the next page; false once the last page is loaded. */
  const nextRef = useRef<number | false>(false);
  const loadingMoreRef = useRef(false);
  const loadIdRef = useRef(0);

  const fetchPage = useCallback(async (offset: number): Promise<Comment[]> => {
    const res: any = await engagementV2Api.getComments(postId, 'newest', undefined, offset);
    const raw: any[] = Array.isArray(res?.comments) ? res.comments : Array.isArray(res) ? res : [];
    nextRef.current = raw.length < COMMENTS_PAGE_SIZE ? false : offset + COMMENTS_PAGE_SIZE;
    const mapped: Comment[] = raw.map((c) => ({
      id: String(c.id),
      authorId: c.author?.id || c.author_id || c.user?.id || c.user_id ? String(c.author?.id || c.author_id || c.user?.id || c.user_id) : undefined,
      avatar: c.author?.avatar || c.user?.avatar || null,
      name: String(c.author?.name || c.author?.username || c.user?.name || 'User'),
      time: formatRelativeTime(c.created_at || c.createdAt),
      text: String(c.body || c.text || c.content || ''),
      likesCount: Number(c.likes_count ?? c.likesCount ?? 0),
      replies: Number(c.replies_count ?? c.repliesCount ?? 0),
      initialLiked: Boolean(c.isLiked ?? c.is_liked ?? c.viewer_liked ?? false),
    }));
    setLiked((prev) => {
      const next = { ...prev };
      for (const m of mapped) {
        if (m.initialLiked) next[m.id] = true;
      }
      return next;
    });
    return mapped;
  }, [postId]);

  const loadComments = useCallback(async () => {
    if (!postId) {
      setLoading(false);
      return;
    }
    const loadId = ++loadIdRef.current;
    loadingMoreRef.current = false;
    setLoadingMore(false);
    setLoading(true);
    setLoadError(null);
    setMoreError(null);
    try {
      const page = await fetchPage(0);
      if (loadId === loadIdRef.current) setComments(page);
    } catch (err: unknown) {
      if (loadId === loadIdRef.current) setLoadError(commentsError(err));
    } finally {
      if (loadId === loadIdRef.current) setLoading(false);
    }
  }, [postId, fetchPage]);

  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current || nextRef.current === false) return;
    const loadId = loadIdRef.current;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const page = await fetchPage(nextRef.current);
      // New comments shift the pages, so the same comment can arrive twice.
      if (loadId === loadIdRef.current) {
        setComments((prev) => {
          const shown = new Set(prev.map((c) => c.id));
          return [...prev, ...page.filter((c) => !shown.has(c.id))];
        });
      }
    } catch (err: unknown) {
      if (loadId === loadIdRef.current) setMoreError(err);
    } finally {
      if (loadId === loadIdRef.current) {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [fetchPage]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  const send = async () => {
    const check = validateComment(draft);
    if (!check.valid) {
      showInfliqToast({ title: 'Validation Error', message: check.error!, kind: 'error' });
      return;
    }
    if (!postId) {
      showInfliqToast({ title: 'Error', message: 'Missing post identifier.', kind: 'error' });
      return;
    }
    const text = draft.trim();
    setDraft('');
    try {
      const res: any = await engagementV2Api.addComment(postId, text, parentId);
      setParentId(undefined);
      const created = res?.comment ?? res?.data ?? null;
      if (created?.id && !loadError) {
        setComments((prev) => [
          {
            id: String(created.id),
            authorId: user?.id ? String(user.id) : undefined,
            avatar: created.author?.avatar || user?.avatar || null,
            name: String(created.author?.name || created.author?.username || user?.name || user?.username || 'You'),
            time: 'now',
            text: String(created.body || created.text || text),
            likesCount: 0,
            replies: 0,
          },
          ...prev.filter((c) => c.id !== String(created.id)),
        ]);
      } else {
        await loadComments();
      }
    } catch (err: any) {
      setDraft(text);
      showInfliqToast({ title: 'Comment Failed', message: friendlyError(err, 'Unable to post comment.'), kind: 'error' });
    }
  };

  return (
    <View style={styles.backdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => router.back()} accessibilityLabel="Close comments" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.sheetWrap, Platform.OS === 'android' && keyboardHeight > 0 ? { bottom: keyboardHeight } : null]}
      >
        <View style={[styles.sheet, { height: sheetHeight }]}>
          <Pressable onPress={() => router.back()} hitSlop={16} style={{ position: 'absolute', left: fx(182), top: r(252) }}>
            <Image source={A.handle} style={{ width: fx(66), height: fx(4) }} />
          </Pressable>

          {/* Comments Scroll: x23 y280, 385 × scrollHeight */}
          <FlatList
            data={loading || loadError ? [] : comments}
            keyExtractor={(c) => c.id}
            extraData={liked}
            style={{ position: 'absolute', left: fx(23), top: r(280), width: fx(385), height: scrollHeight }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            onEndReached={loadMore}
            onEndReachedThreshold={1}
            ListEmptyComponent={
              loading ? (
                <CommentsSkeleton />
              ) : loadError ? (
                <LoadError error={loadError} onRetry={loadComments} />
              ) : (
                <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(14), color: '#667085', textAlign: 'center', marginTop: fx(40) }}>
                  No comments yet. Be the first to comment!
                </Text>
              )
            }
            ListFooterComponent={<LoadMoreFooter loading={loadingMore} error={moreError} onRetry={loadMore} />}
            renderItem={({ item: c }) => {
                const on = !!liked[c.id];
                const isHighlighted = Boolean(highlightCommentId && c.id === highlightCommentId);
                return (
                  <View
                    style={[
                      { height: fx(68) },
                      isHighlighted && { backgroundColor: 'rgba(95, 3, 255, 0.10)', borderRadius: fx(12) },
                    ]}
                  >
                    <Pressable
                      onPress={() => {
                        if (!c.authorId) return;
                        router.back();
                        if (user?.id && c.authorId === user.id) {
                          router.push('/(tabs)/profile' as never);
                        } else {
                          router.push(`/user/${encodeURIComponent(c.authorId)}?name=${encodeURIComponent(c.name)}` as never);
                        }
                      }}
                      hitSlop={6}
                    >
                      <View style={styles.avatar}>
                        <UserAvatar uri={c.avatar} size={fx(48)} />
                      </View>
                      <Text style={[styles.name, { left: fx(71), top: fx(10) }]} numberOfLines={1}>{c.name}</Text>
                    </Pressable>
                    <Text style={[styles.body, { left: fx(185), top: fx(10) }]}>{c.time}</Text>
                    <Pressable
                      onLongPress={() => {
                        if (!user?.id || c.authorId !== user.id) return;
                        Alert.alert('Delete Comment', 'Remove this comment?', [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Delete',
                            style: 'destructive',
                            onPress: () => {
                              setComments((prev) => prev.filter((x) => x.id !== c.id));
                              engagementV2Api.deleteComment(c.id).catch(() => {});
                            },
                          },
                        ]);
                      }}
                    >
                      <Text style={[styles.body, { left: fx(71), top: fx(28), width: fx(200) }]} numberOfLines={1}>{c.text}</Text>
                    </Pressable>

                    <Pressable
                      onPress={() => {
                        const next = !on;
                        setLiked((l) => ({ ...l, [c.id]: next }));
                        if (next) engagementV2Api.likeComment(c.id).catch(() => setLiked((l) => ({ ...l, [c.id]: on })));
                        else engagementV2Api.unlikeComment(c.id).catch(() => setLiked((l) => ({ ...l, [c.id]: on })));
                      }}
                      hitSlop={8}
                      style={{ position: 'absolute', left: fx(274), top: fx(8), width: fx(26), height: fx(26) }}
                    >
                      <Image
                        source={A.fingerLove}
                        style={{
                          position: 'absolute',
                          left: fx(5.17),
                          top: fx(2.55),
                          width: fx(16.35),
                          height: fx(23.25),
                          tintColor: on ? '#FF3B5C' : undefined,
                        }}
                      />
                    </Pressable>
                    <Text style={[styles.count, { left: fx(273), top: fx(36) }, on && { color: '#FF3B5C' }]}>
                      {String(Math.max(0, c.likesCount + (on ? (c.initialLiked ? 0 : 1) : c.initialLiked ? -1 : 0)))}
                    </Text>

                    <Pressable
                      onPress={() => {
                        setParentId(c.id);
                        setDraft(`@${c.name} `);
                      }}
                      hitSlop={8}
                      style={{ position: 'absolute', left: fx(341), top: fx(8) }}
                    >
                      <Image source={A.reply} style={{ width: fx(28), height: fx(28) }} />
                    </Pressable>
                    <Text style={[styles.count, { left: fx(345), top: fx(36) }]}>{String(c.replies)}</Text>
                    <Pressable
                      onPress={() => setReportCommentId(c.id)}
                      hitSlop={8}
                      accessibilityLabel="Report comment"
                      style={{ position: 'absolute', left: fx(378), top: fx(10), width: fx(22), height: fx(22), alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Flag size={14} color="#98A2B3" />
                    </Pressable>
                  </View>
                );
            }}
          />

          <Image source={A.line} style={[styles.line, { top: r(763) + footerOffset }]} />

          {REACTIONS.map((x) => (
            <Pressable
              key={x.key}
              onPress={() => {
                const next = reaction === x.key ? null : x.key;
                setReaction(next);
                if (postId) {
                  if (next) engagementV2Api.reactPost(postId, next).catch(() => {});
                  else engagementV2Api.removeReaction(postId).catch(() => {});
                }
              }}
              style={[
                styles.reaction,
                { left: fx(x.left), top: r(767) + footerOffset },
                reaction === x.key && { backgroundColor: 'rgba(95,3,255,0.1)' },
              ]}
              accessibilityLabel={`React ${x.key}`}
            >
              <Image source={x.icon} style={{ position: 'absolute', left: fx(x.x), top: fx(x.y), width: fx(x.w), height: fx(x.h) }} />
            </Pressable>
          ))}

          <Image source={A.line} style={[styles.line, { top: r(823) + footerOffset }]} />

          {commentsOff ? (
            <View style={{ position: 'absolute', left: fx(23), right: fx(23), top: r(844) + footerOffset, alignItems: 'center' }}>
              <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(13), color: '#667085' }}>
                Comments are turned off for this post.
              </Text>
            </View>
          ) : (
            <>
              <View style={[styles.avatar, { left: fx(23), top: r(840) + footerOffset }]}>
                <UserAvatar uri={user?.avatar} size={fx(48)} />
              </View>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                onSubmitEditing={send}
                placeholder="Type Comment"
                placeholderTextColor="#000000"
                returnKeyType="send"
                style={[styles.input, { top: r(847) + footerOffset }]}
              />
              <Pressable onPress={send} style={[styles.send, { top: r(837) + footerOffset }]} accessibilityLabel="Send comment">
                <Image source={A.send} style={{ width: fx(24), height: fx(24) }} />
              </Pressable>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
      <ReportModal
        visible={!!reportCommentId}
        targetType="comment"
        targetId={reportCommentId || ''}
        targetLabel="comment"
        onClose={() => setReportCommentId(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheetWrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheet: {
    height: fx(932 - SHEET_TOP),
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: fx(39),
    borderTopRightRadius: fx(39),
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: fx(20),
    shadowOffset: { width: 0, height: fx(-38) },
    elevation: 16,
  },
  avatar: { position: 'absolute', left: 0, top: 0, width: fx(55), height: fx(55), borderRadius: fx(27.5) },
  name: { position: 'absolute', fontFamily: infliqFonts.bold, fontSize: fx(14), color: '#000000', maxWidth: fx(112) },
  body: { position: 'absolute', fontFamily: infliqFonts.regular, fontSize: fx(14), color: '#000000' },
  count: { position: 'absolute', width: fx(29), fontFamily: infliqFonts.bold, fontSize: fx(12), color: '#000000' },
  line: { position: 'absolute', left: 0, width: '100%', height: 1 },
  reaction: { position: 'absolute', width: fx(47), height: fx(47), borderRadius: fx(23.5) },
  input: {
    position: 'absolute',
    left: fx(86),
    right: fx(84),
    height: fx(36),
    padding: 0,
    fontFamily: infliqFonts.regular,
    fontSize: fx(14),
    color: '#000000',
  },
  send: {
    position: 'absolute',
    right: fx(16),
    width: fx(52),
    height: fx(55),
    borderRadius: fx(10),
    backgroundColor: '#5F03FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

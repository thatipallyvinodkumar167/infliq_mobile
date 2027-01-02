import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Keyboard,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowUp, Check, ChevronDown, EllipsisVertical, Heart, Info, X } from 'lucide-react-native';
import { useAuth } from '../../hooks/useAuth';
import {
  CommentItem,
  CommentSort,
  commentsErrorText,
  useComments,
} from '../../hooks/useComments';
import { friendlyError } from '../../services/http';
import { postsV2Api } from '../../services/infliqApi';
import { appStore, useAppStore } from '../../store';
import { infliqFonts } from '../../theme';
import { ReportModal } from '../safety/ReportModal';
import { LoadError, LoadMoreFooter } from '../ui/LoadError';
import { CommentsSkeleton } from '../ui/Skeleton';
import { FreshComment, PopIn } from '../ui/Motion';
import { UserAvatar } from '../ui/UserAvatar';
import { T, useWebColors } from '../web/kit';

export type CommentsTarget = { postId: string; commentId?: string | null };
type SheetProps = {
  target: CommentsTarget;
  onClose: () => void;
  /** Called before going to another page, to close anything else that would cover it. */
  onLeave?: () => void;
};

const EMOJIS = ['❤️', '🙌', '🔥', '👏', '😢', '😍', '😮', '😂'];
const LIKED = '#FF1F3D';
const SORTS: { key: CommentSort; label: string }[] = [
  { key: 'top', label: 'For you' },
  { key: 'newest', label: 'Newest' },
];

/** Comments in a sheet over the post, Short or video they belong to. */
export function CommentsSheet({ target, ...rest }: Omit<SheetProps, 'target'> & { target: CommentsTarget | null }) {
  if (!target?.postId) return null;
  return <Sheet key={`${target.postId}:${target.commentId || ''}`} target={target} {...rest} />;
}

function Sheet({ target, onClose, onLeave }: SheetProps) {
  const { postId } = target;
  const c = useWebColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const list = useComments(postId, target.commentId || null, user);
  const commentsOff = useAppStore((s) => !!s.commentsDisabledPostIds[postId]);

  const [authorId, setAuthorId] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    postsV2Api
      .getById(postId)
      .then((res: any) => {
        const p = res?.post ?? res?.data ?? res;
        const id = p?.author?.id || p?.author_id || p?.authorId;
        if (!live) return;
        if (id) setAuthorId(String(id));
        const off = p?.comments_disabled ?? p?.commentsDisabled;
        if (typeof off === 'boolean') appStore.getState().setPostCommentsDisabled(postId, off);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [postId]);
  const isOwner = Boolean(user?.id && authorId === String(user.id));

  /* ── Sheet position ── */
  const { height: windowH } = useWindowDimensions();
  const [areaH, setAreaH] = useState(windowH);
  const fullAreaRef = useRef(windowH);
  const restH = Math.round(fullAreaRef.current * 0.67);
  const fullH = Math.max(restH, fullAreaRef.current - insets.top - 8);
  const shown = useRef(new Animated.Value(0)).current;
  const sheetH = useRef(new Animated.Value(restH)).current;
  const snapRef = useRef(restH);
  const closingRef = useRef(false);

  useEffect(() => {
    Animated.timing(shown, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [shown]);

  const close = useCallback(
    (then?: () => void) => {
      if (closingRef.current) return;
      closingRef.current = true;
      Keyboard.dismiss();
      Animated.timing(shown, { toValue: 0, duration: 190, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => {
        onClose();
        if (then) {
          onLeave?.();
          then();
        }
      });
    },
    [onClose, onLeave, shown],
  );

  const moveTo = useCallback(
    (to: number) =>
      Animated.timing(sheetH, { toValue: to, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(),
    [sheetH],
  );

  const drag = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 5 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => sheetH.setValue(Math.min(fullH, Math.max(80, snapRef.current - g.dy))),
        onPanResponderRelease: (_, g) => {
          const at = snapRef.current - g.dy;
          const flickDown = g.vy > 0.9;
          if (at < restH * 0.65 || (flickDown && snapRef.current === restH)) {
            close();
            return;
          }
          snapRef.current = !flickDown && (g.vy < -0.5 || at > (restH + fullH) / 2) ? fullH : restH;
          moveTo(snapRef.current);
        },
        onPanResponderTerminate: () => moveTo(snapRef.current),
      }),
    [close, fullH, moveTo, restH, sheetH],
  );

  /* ── Keyboard: the sheet grows to full height and the typing box stays above the keys ── */
  const [keyboardH, setKeyboardH] = useState(0);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      setKeyboardH(e.endCoordinates?.height ?? 0);
      moveTo(fullH);
    });
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => {
      setKeyboardH(0);
      moveTo(snapRef.current);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [fullH, moveTo]);
  // Some Android versions shrink the window for the keyboard themselves; only add what is still covered.
  // Android's keyboard height leaves out the navigation bar below it; iOS includes it.
  const keysH = keyboardH > 0 && Platform.OS === 'android' ? keyboardH + insets.bottom : keyboardH;
  const covered = Math.max(0, keysH - Math.max(0, fullAreaRef.current - areaH));

  /* ── Writing ── */
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<{ threadId: string; username: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [menu, setMenu] = useState<'sort' | 'more' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ item: CommentItem; threadId: string | null } | null>(null);
  const [report, setReport] = useState<{ type: 'comment' | 'post'; id: string } | null>(null);

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    const mention = replyTo ? `@${replyTo.username}` : '';
    const body = mention && !text.startsWith(mention) ? `${mention} ${text}` : text;
    if (body.length > 1000) {
      setNotice('Comments can have up to 1000 characters.');
      return;
    }
    setSending(true);
    setNotice(null);
    try {
      await list.add(body, replyTo?.threadId);
      setDraft('');
      setReplyTo(null);
      Keyboard.dismiss();
    } catch (err: any) {
      if (err?.code === 'COMMENTS_DISABLED') appStore.getState().setPostCommentsDisabled(postId, true);
      setNotice(friendlyError(err, 'Could not post your comment. Try again.'));
    } finally {
      setSending(false);
    }
  };

  const like = (item: CommentItem, threadId: string | null) =>
    list.toggleLike(item, threadId).catch((err) => setNotice(friendlyError(err, 'Could not update your like. Try again.')));

  const remove = () => {
    if (!confirmDelete) return;
    const { item, threadId } = confirmDelete;
    setConfirmDelete(null);
    list.remove(item, threadId).catch((err) => setNotice(friendlyError(err, 'Could not delete the comment. Try again.')));
  };

  const toggleCommenting = () => {
    const next = !commentsOff;
    setMenu(null);
    appStore.getState().setPostCommentsDisabled(postId, next);
    postsV2Api.update(postId, { commentsDisabled: next }).catch((err) => {
      appStore.getState().setPostCommentsDisabled(postId, !next);
      setNotice(friendlyError(err, 'Could not change commenting. Try again.'));
    });
  };

  const openProfile = (item: CommentItem) => {
    if (!item.authorId) return;
    const mine = user?.id && item.authorId === String(user.id);
    close(() =>
      router.push(
        (mine ? '/(tabs)/profile' : `/user/${encodeURIComponent(item.authorId!)}?name=${encodeURIComponent(item.name)}`) as never,
      ),
    );
  };

  const startReply = (item: CommentItem, threadId: string) => {
    setReplyTo({ threadId, username: item.username });
    inputRef.current?.focus();
  };

  const renderComment = (item: CommentItem, thread: CommentItem | null) => {
    const mine = Boolean(user?.id && item.authorId === String(user.id));
    const threadId = thread?.id ?? item.id;
    const mention = item.text.match(/^@[\w.]+/)?.[0];
    return (
      <FreshComment fresh={item.id === list.lastAddedRef.current} onPlayed={() => { list.lastAddedRef.current = null; }}>
      <View
        style={[
          styles.row,
          thread && styles.replyRow,
          item.id === target.commentId && { backgroundColor: c.primarySoft },
        ]}
      >
        <Pressable onPress={() => openProfile(item)} hitSlop={4} accessibilityRole="button" accessibilityLabel={`${item.username}'s profile`}>
          <UserAvatar uri={item.avatar} size={thread ? 26 : 34} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <View style={styles.nameLine}>
            <T size={13} weight="semiBold" numberOfLines={1} style={{ flexShrink: 1 }} onPress={() => openProfile(item)}>
              {item.username}
            </T>
            <T size={12} tone="secondary">{item.time}</T>
            {authorId && item.authorId === authorId ? <T size={12} tone="secondary">· Author</T> : null}
          </View>
          <T size={14} lh={19}>
            {mention ? <T size={14} color={c.primaryText}>{mention}</T> : null}
            {mention ? item.text.slice(mention.length) : item.text}
          </T>
          <View style={styles.actions}>
            {commentsOff ? null : <Action label="Reply" onPress={() => startReply(item, threadId)} />}
            {mine || isOwner ? (
              <Action label="Delete" onPress={() => setConfirmDelete({ item, threadId: thread?.id ?? null })} />
            ) : null}
            {mine ? null : <Action label="Report" onPress={() => setReport({ type: 'comment', id: item.id })} />}
          </View>
        </View>
        <Pressable
          onPress={() => like(item, thread?.id ?? null)}
          hitSlop={10}
          style={styles.like}
          accessibilityRole="button"
          accessibilityLabel={item.liked ? 'Unlike comment' : 'Like comment'}
        >
          <Heart size={17} color={item.liked ? LIKED : c.text2} fill={item.liked ? LIKED : 'transparent'} strokeWidth={1.9} />
          {item.likes > 0 ? <T size={11} tone="secondary">{item.likes}</T> : null}
        </Pressable>
      </View>
      </FreshComment>
    );
  };

  const renderThread = ({ item }: { item: CommentItem }) => {
    const r = list.replies[item.id];
    const open = Boolean(r?.open);
    const left = open ? Math.max(0, item.replies - r.items.length) : item.replies;
    return (
      <View>
        {renderComment(item, null)}
        {open ? r.items.map((x) => <View key={x.id}>{renderComment(x, item)}</View>) : null}
        {r?.error ? (
          <T size={12} tone="danger" style={styles.replyNote}>{friendlyError(r.error, 'Could not load replies.')}</T>
        ) : null}
        {r?.loading ? (
          <ActivityIndicator size="small" color={c.primary} style={styles.replySpinner} />
        ) : (
          <>
            {left > 0 && !(open && r.ended) ? (
              <ReplyLink
                label={`View ${left} more ${left === 1 ? 'reply' : 'replies'}`}
                onPress={() => list.openReplies(item.id)}
              />
            ) : null}
            {open && r.items.length > 0 ? <ReplyLink label="Hide replies" onPress={() => list.hideReplies(item.id)} /> : null}
          </>
        )}
      </View>
    );
  };

  const bottomPad = covered > 0 ? covered + 8 : Math.max(insets.bottom, 10);

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={() => close()}>
      <View
        style={{ flex: 1 }}
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          if (h > fullAreaRef.current) fullAreaRef.current = h;
          setAreaH(h);
        }}
      >
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)', opacity: shown }]}>
          <Pressable style={{ flex: 1 }} onPress={() => close()} accessibilityRole="button" accessibilityLabel="Close comments" />
        </Animated.View>

        <Animated.View
          style={[
            styles.slide,
            { transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [fullH, 0] }) }] },
          ]}
        >
          <Animated.View style={[styles.sheet, { height: sheetH, maxHeight: Math.max(200, areaH - insets.top - 8), backgroundColor: c.bg }]}>
            <View {...drag.panHandlers} style={[styles.header, { borderBottomColor: c.hairline }]}>
              <View style={[styles.handle, { backgroundColor: c.text2 }]} />
              <T size={15} weight="semiBold" align="center" accessibilityRole="header">Comments</T>
              <View style={styles.headerRight}>
                <Pressable
                  onPress={() => close(() => router.push('/legal/policy/community-guidelines' as never))}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Comment rules"
                >
                  <Info size={22} color={c.text} />
                </Pressable>
                <Pressable
                  onPress={() => setMenu(menu === 'more' ? null : 'more')}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="More options"
                >
                  <EllipsisVertical size={22} color={c.text} />
                </Pressable>
              </View>
            </View>

            <FlatList
              data={list.loading || list.error ? [] : list.comments}
              keyExtractor={(x) => x.id}
              extraData={[list.replies, authorId, commentsOff, c]}
              renderItem={renderThread}
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingBottom: 16 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              onEndReached={list.loadMore}
              onEndReachedThreshold={1}
              ListHeaderComponent={
                <Pressable
                  onPress={() => setMenu(menu === 'sort' ? null : 'sort')}
                  hitSlop={6}
                  style={styles.sort}
                  accessibilityRole="button"
                  accessibilityLabel={`Sort comments: ${SORTS.find((s) => s.key === list.sort)!.label}`}
                >
                  <T size={13} weight="medium" tone="secondary">{SORTS.find((s) => s.key === list.sort)!.label}</T>
                  <ChevronDown size={15} color={c.text2} />
                </Pressable>
              }
              ListEmptyComponent={
                list.loading ? (
                  <CommentsSkeleton />
                ) : list.error ? (
                  <LoadError error={commentsErrorText(list.error)} onRetry={list.reload} />
                ) : (
                  <View style={styles.empty}>
                    <T size={18} weight="bold">No comments yet</T>
                    <T size={14} tone="secondary">Start the conversation.</T>
                  </View>
                )
              }
              ListFooterComponent={<LoadMoreFooter loading={list.loadingMore} error={list.moreError} onRetry={list.loadMore} />}
            />

            {notice ? (
              <Pressable
                onPress={() => setNotice(null)}
                style={[styles.notice, { backgroundColor: c.dangerBg }]}
                accessibilityRole="alert"
                accessibilityLabel={notice}
              >
                <T size={13} tone="danger" style={{ flex: 1 }}>{notice}</T>
                <X size={16} color={c.danger} />
              </Pressable>
            ) : null}

            {commentsOff ? (
              <View style={[styles.off, { borderTopColor: c.hairline, paddingBottom: bottomPad + 8 }]}>
                <T size={13} tone="secondary" align="center">Comments are turned off for this post.</T>
              </View>
            ) : (
              <View style={{ paddingBottom: bottomPad }}>
                {replyTo ? (
                  <View style={[styles.replying, { backgroundColor: c.elevated }]}>
                    <T size={13} tone="secondary" numberOfLines={1} style={{ flex: 1 }}>Replying to {replyTo.username}</T>
                    <Pressable onPress={() => setReplyTo(null)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Cancel reply">
                      <X size={17} color={c.text} />
                    </Pressable>
                  </View>
                ) : null}
                <View style={[styles.emojis, { borderTopColor: c.hairline }]}>
                  {EMOJIS.map((e) => (
                    <Pressable
                      key={e}
                      onPress={() => setDraft((d) => d + e)}
                      style={styles.emoji}
                      accessibilityRole="button"
                      accessibilityLabel={`Add ${e}`}
                    >
                      <T size={24} lh={32}>{e}</T>
                    </Pressable>
                  ))}
                </View>
                <View style={styles.composer}>
                  <UserAvatar uri={user?.avatar} size={36} />
                  <View style={[styles.box, { borderColor: c.border }]}>
                    <TextInput
                      ref={inputRef}
                      value={draft}
                      onChangeText={setDraft}
                      placeholder={replyTo ? 'Add a reply…' : 'Add a comment…'}
                      placeholderTextColor={c.muted}
                      accessibilityLabel={replyTo ? 'Add a reply' : 'Add a comment'}
                      multiline
                      maxLength={1000}
                      style={[styles.input, { color: c.text }]}
                    />
                    {draft.trim() ? (
                      <PopIn>
                      <Pressable
                        onPress={send}
                        disabled={sending}
                        hitSlop={6}
                        style={[styles.send, { backgroundColor: c.primary }]}
                        accessibilityRole="button"
                        accessibilityLabel="Post comment"
                      >
                        {sending ? <ActivityIndicator size="small" color="#FFFFFF" /> : <ArrowUp size={18} color="#FFFFFF" strokeWidth={2.6} />}
                      </Pressable>
                      </PopIn>
                    ) : null}
                  </View>
                </View>
              </View>
            )}

            {menu ? (
              <>
                <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenu(null)} accessibilityLabel="Close menu" />
                <View
                  style={[
                    styles.menu,
                    menu === 'sort' ? { left: 14, top: 82 } : { right: 12, top: 52 },
                    { backgroundColor: c.bg, borderColor: c.hairline },
                  ]}
                >
                  {menu === 'sort' ? (
                    SORTS.map((s) => (
                      <MenuRow
                        key={s.key}
                        label={s.label}
                        checked={s.key === list.sort}
                        onPress={() => {
                          setMenu(null);
                          list.setSort(s.key);
                        }}
                      />
                    ))
                  ) : isOwner ? (
                    <MenuRow label={commentsOff ? 'Turn on commenting' : 'Turn off commenting'} onPress={toggleCommenting} />
                  ) : (
                    <MenuRow
                      label="Report post"
                      onPress={() => {
                        setMenu(null);
                        setReport({ type: 'post', id: postId });
                      }}
                    />
                  )}
                </View>
              </>
            ) : null}

            {confirmDelete ? (
              <View style={styles.confirmWrap}>
                <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay }]} onPress={() => setConfirmDelete(null)} accessibilityLabel="Cancel" />
                <View style={[styles.confirm, { backgroundColor: c.bg }]}>
                  <T size={16} weight="bold" align="center">Delete this comment?</T>
                  {confirmDelete.item.replies > 0 ? (
                    <T size={13} tone="secondary" align="center">Its replies will be deleted too.</T>
                  ) : null}
                  <View style={styles.confirmButtons}>
                    <Pressable onPress={() => setConfirmDelete(null)} style={[styles.confirmBtn, { backgroundColor: c.elevated }]} accessibilityRole="button">
                      <T size={14} weight="semiBold">Cancel</T>
                    </Pressable>
                    <Pressable
                      onPress={remove}
                      style={[styles.confirmBtn, { backgroundColor: '#D92D20' }]}
                      accessibilityRole="button"
                      accessibilityLabel="Confirm delete"
                    >
                      <T size={14} weight="semiBold" color="#FFFFFF">Delete</T>
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : null}
          </Animated.View>
        </Animated.View>
      </View>
      <ReportModal
        visible={!!report}
        targetType={report?.type ?? 'comment'}
        targetId={report?.id ?? ''}
        targetLabel={report?.type ?? 'comment'}
        onClose={() => setReport(null)}
      />
    </Modal>
  );
}

function Action({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={label}>
      <T size={12} weight="semiBold" tone="secondary">{label}</T>
    </Pressable>
  );
}

function ReplyLink({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useWebColors();
  return (
    <Pressable onPress={onPress} hitSlop={4} style={styles.replyLink} accessibilityRole="button" accessibilityLabel={label}>
      <View style={{ width: 26, height: 1, backgroundColor: c.border }} />
      <T size={12} weight="semiBold" tone="secondary">{label}</T>
    </Pressable>
  );
}

function MenuRow({ label, checked, onPress }: { label: string; checked?: boolean; onPress: () => void }) {
  const c = useWebColors();
  return (
    <Pressable onPress={onPress} style={styles.menuRow} accessibilityRole="button" accessibilityLabel={label}>
      <T size={14} weight="medium" style={{ flex: 1 }}>{label}</T>
      {checked ? <Check size={17} color={c.primaryText} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  slide: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheet: { borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: 'hidden' },
  header: { height: 52, justifyContent: 'center', paddingTop: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  handle: { position: 'absolute', top: 9, alignSelf: 'center', width: 28, height: 2.5, borderRadius: 2 },
  headerRight: { position: 'absolute', right: 12, top: 17, flexDirection: 'row', gap: 14 },
  sort: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, paddingHorizontal: 18, paddingVertical: 11 },
  row: { flexDirection: 'row', gap: 11, paddingHorizontal: 14, paddingVertical: 8 },
  replyRow: { paddingLeft: 59 },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  actions: { flexDirection: 'row', gap: 16, marginTop: 5 },
  like: { width: 30, alignItems: 'center', paddingTop: 12, gap: 2 },
  replyLink: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingLeft: 59, paddingVertical: 7 },
  replySpinner: { alignSelf: 'flex-start', marginLeft: 59, marginVertical: 7 },
  replyNote: { paddingLeft: 59, paddingVertical: 4 },
  empty: { alignItems: 'center', gap: 6, paddingTop: 56 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10 },
  off: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 16, paddingHorizontal: 20 },
  replying: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 11 },
  emojis: { flexDirection: 'row', paddingHorizontal: 10, borderTopWidth: StyleSheet.hairlineWidth },
  emoji: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 10 },
  box: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', borderWidth: 1, borderRadius: 21, minHeight: 38, paddingLeft: 14, paddingRight: 4 },
  input: { flex: 1, fontFamily: infliqFonts.regular, fontSize: 14, maxHeight: 96, minHeight: 36, paddingVertical: 8, paddingHorizontal: 0, textAlignVertical: 'center' },
  send: { width: 40, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  menu: { position: 'absolute', minWidth: 180, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, paddingVertical: 4, elevation: 8, shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 4 } },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, height: 44 },
  confirmWrap: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', elevation: 10 },
  confirm: { width: 290, borderRadius: 20, padding: 20, gap: 8 },
  confirmButtons: { flexDirection: 'row', gap: 10, marginTop: 10 },
  confirmBtn: { flex: 1, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});

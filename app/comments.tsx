import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { UserAvatar } from '../components/ui/UserAvatar';
import { useAuth } from '../hooks/useAuth';
import { engagementV2Api, type ReactionType } from '../services/infliqApi';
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

type Comment = { id: string; authorId?: string; avatar: string | null; name: string; time: string; text: string; likesCount: number; replies: number };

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
  const params = useLocalSearchParams<{ postId?: string }>();
  const postId = typeof params.postId === 'string' ? params.postId : '';

  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(!!postId);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [reaction, setReaction] = useState<ReactionType | null>(null);
  const [parentId, setParentId] = useState<string | undefined>(undefined);
  const [draft, setDraft] = useState('');

  const loadComments = useCallback(async () => {
    if (!postId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res: any = await engagementV2Api.getComments(postId, 'newest');
      const raw: any[] = Array.isArray(res?.comments) ? res.comments : Array.isArray(res) ? res : [];
      setComments(
        raw.map((c) => ({
          id: String(c.id),
          authorId: c.author?.id || c.author_id || c.user?.id || c.user_id ? String(c.author?.id || c.author_id || c.user?.id || c.user_id) : undefined,
          avatar: c.author?.avatar || c.user?.avatar || null,
          name: String(c.author?.name || c.author?.username || c.user?.name || 'User'),
          time: c.created_at || c.createdAt ? 'now' : '',
          text: String(c.body || c.text || c.content || ''),
          likesCount: Number(c.likes_count ?? c.likesCount ?? 0),
          replies: Number(c.replies_count ?? c.repliesCount ?? 0),
        })),
      );
    } catch (err: any) {
      Alert.alert('Comments Error', err?.message || 'Unable to load comments.');
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  const send = async () => {
    const check = validateComment(draft);
    if (!check.valid) {
      Alert.alert('Validation Error', check.error!);
      return;
    }
    if (!postId) {
      Alert.alert('Error', 'Missing post identifier.');
      return;
    }
    const text = draft.trim();
    setDraft('');
    try {
      const res: any = await engagementV2Api.addComment(postId, text, parentId);
      setParentId(undefined);
      const created = res?.comment ?? res?.data ?? null;
      if (created?.id) {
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
      Alert.alert('Comment Failed', err?.message || 'Unable to post comment.');
    }
  };

  return (
    <View style={styles.backdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => router.back()} accessibilityLabel="Close comments" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.sheetWrap}>
        <View style={styles.sheet}>
          <Pressable onPress={() => router.back()} hitSlop={16} style={{ position: 'absolute', left: fx(182), top: r(252) }}>
            <Image source={A.handle} style={{ width: fx(66), height: fx(4) }} />
          </Pressable>

          {/* Comments Scroll: x23 y280, 385 × 476 */}
          <ScrollView
            style={{ position: 'absolute', left: fx(23), top: r(280), width: fx(385), height: fx(476) }}
            showsVerticalScrollIndicator={false}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#5F03FF" style={{ marginTop: fx(40) }} />
            ) : comments.length === 0 ? (
              <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(14), color: '#667085', textAlign: 'center', marginTop: fx(40) }}>
                No comments yet. Be the first to comment!
              </Text>
            ) : (
              comments.map((c) => {
                const on = !!liked[c.id];
                return (
                  <View key={c.id} style={{ height: fx(68) }}>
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
                    <Text style={[styles.body, { left: fx(71), top: fx(28), width: fx(200) }]} numberOfLines={1}>{c.text}</Text>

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
                        style={{ position: 'absolute', left: fx(5.17), top: fx(2.55), width: fx(16.35), height: fx(23.25), opacity: on ? 0.55 : 1 }}
                      />
                    </Pressable>
                    <Text style={[styles.count, { left: fx(273), top: fx(36) }]}>{String(c.likesCount + (on ? 1 : 0))}</Text>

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
                  </View>
                );
              })
            )}
          </ScrollView>

          <Image source={A.line} style={[styles.line, { top: r(763) }]} />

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
                { left: fx(x.left), top: r(767) },
                reaction === x.key && { backgroundColor: 'rgba(95,3,255,0.1)' },
              ]}
              accessibilityLabel={`React ${x.key}`}
            >
              <Image source={x.icon} style={{ position: 'absolute', left: fx(x.x), top: fx(x.y), width: fx(x.w), height: fx(x.h) }} />
            </Pressable>
          ))}

          <Image source={A.line} style={[styles.line, { top: r(823) }]} />

          <View style={[styles.avatar, { left: fx(23), top: r(840) }]}>
            <UserAvatar uri={user?.avatar} size={fx(48)} />
          </View>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={send}
            placeholder="Type Comment"
            placeholderTextColor="#000000"
            returnKeyType="send"
            style={[styles.input, { top: r(847) }]}
          />
          <Pressable onPress={send} style={[styles.send, { top: r(837) }]} accessibilityLabel="Send comment">
            <Image source={A.send} style={{ width: fx(24), height: fx(24) }} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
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
  line: { position: 'absolute', left: 0, width: fx(430), height: 1 },
  reaction: { position: 'absolute', width: fx(47), height: fx(47), borderRadius: fx(23.5) },
  input: {
    position: 'absolute',
    left: fx(106),
    width: fx(240),
    height: fx(36),
    padding: 0,
    fontFamily: infliqFonts.regular,
    fontSize: fx(14),
    color: '#000000',
  },
  send: {
    position: 'absolute',
    left: fx(357),
    width: fx(52),
    height: fx(55),
    borderRadius: fx(10),
    backgroundColor: '#5F03FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

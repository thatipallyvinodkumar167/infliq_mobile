import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import {
  DeviceEventEmitter,
  FlatList,
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  Share,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  BadgeCheck,
  Bookmark,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Play,
  Plus,
  Send,
  Share2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react-native';
import { posterFor, Video } from '../media/ExpoVideo';
import { ShareToFriendsModal, type ShareTargetItem } from '../ui/ShareToFriendsModal';
import { InfliqHeader } from '../InfliqHeader';
import { MockFeedPost, MockStory } from '../../data/mockFeed';
import { getImageUrl, postsAPI, storiesAPI } from '../../services/api';

type PostState = {
  liked: boolean;
  likes: number;
  saved: boolean;
  comments: { id: string; user: string; text: string }[];
};

const ASPECT_RATIO: Record<MockFeedPost['aspect'], number> = { '1:1': 1, '4:5': 4 / 5, '16:9': 16 / 9 };
const HEADER_HEIGHT = 56;
const TAB_BAR_HEIGHT = Platform.OS === 'ios' ? 84 : 60;
const POST_CHROME_HEIGHT = 56 + 44;
const TALLEST_IMAGE_RATIO = 4 / 5;

function mediaBox(post: MockFeedPost, ratio: number, width: number, maxVideoHeight: number) {
  const natural = Math.round(width / ratio);
  if (!post.videoUrl) {
    return { height: Math.min(natural, Math.round(width / TALLEST_IMAGE_RATIO)), fit: 'cover' as const };
  }
  if (natural <= maxVideoHeight) return { height: natural, fit: 'cover' as const };
  return { height: Math.round(maxVideoHeight), fit: 'contain' as const };
}

export function StoriesRow({ stories, onOpen }: { stories: MockStory[]; onOpen: (index: number) => void }) {
  return (
    <FlatList
      horizontal
      data={stories}
      keyExtractor={(item) => item.id}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.storiesContent}
      renderItem={({ item, index }) => (
        <Pressable style={styles.storyItem} onPress={() => onOpen(index)}>
          <View style={[styles.ring, item.yours && item.id === 'st1' && styles.ringYours]}>
            <Image source={{ uri: item.avatar }} style={styles.storyAvatar} />
            {item.yours ? (
              <View style={styles.addBadge}>
                <Plus size={12} color="#FFF" />
              </View>
            ) : null}
          </View>
          <View style={styles.storyNameRow}>
            <Text style={styles.storyName} numberOfLines={1}>{item.yours ? 'Your story' : item.name}</Text>
            {item.verified ? <BadgeCheck size={12} color="#3B82F6" /> : null}
          </View>
        </Pressable>
      )}
    />
  );
}

export function StoryViewer({
  stories,
  index,
  onClose,
}: {
  stories: MockStory[];
  index: number;
  onClose: () => void;
}) {
  const start = Math.max(0, Math.min(index, stories.length - 1));
  const [current, setCurrent] = useState(start);
  const [paused, setPaused] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const story = stories[current];

  const go = useCallback((direction: number) => {
    setVideoFailed(false);
    setCurrent((value) => {
      const next = value + direction;
      if (next < 0 || next >= stories.length) {
        onClose();
        return value;
      }
      return next;
    });
  }, [onClose, stories.length]);

  useEffect(() => {
    if (paused || !story) return;
    const timer = setTimeout(() => go(1), 4500);
    return () => clearTimeout(timer);
  }, [current, paused, story, go]);

  if (!story) return null;

  return (
    <Modal visible animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.viewer} onPress={() => setPaused((value) => !value)}>
        {story.videoUrl ? (
          <Video
            source={{ uri: story.videoUrl }}
            style={StyleSheet.absoluteFill}
            shouldPlay={!paused}
            isLooping
            resizeMode="cover"
            onPlaybackStatusUpdate={(status) => setVideoFailed(!!status.error)}
          />
        ) : (
          <Image source={{ uri: story.image }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        )}
        <View style={styles.viewerShade} />
        <View style={styles.progressRow}>
          {stories.map((item, itemIndex) => (
            <View key={item.id} style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: itemIndex <= current && !paused ? '100%' : itemIndex < current ? '100%' : '0%' }]} />
            </View>
          ))}
        </View>
        <View style={[styles.viewerHeader, styles.viewerHeaderFront]}>
          <Image source={{ uri: story.avatar }} style={styles.viewerAvatar} />
          <Text style={styles.viewerName}>{story.name}</Text>
          <Text style={styles.viewerTime}>{story.timestamp}</Text>
          <Pressable onPress={onClose} style={styles.viewerClose}>
            <X size={22} color="#FFF" />
          </Pressable>
        </View>
        {!videoFailed ? (
          <View style={styles.tapRow}>
            <Pressable style={styles.tapZone} onPress={() => go(-1)} />
            <Pressable style={styles.tapZone} onPress={() => go(1)} />
          </View>
        ) : null}
        {paused ? <Text style={styles.paused}>Paused</Text> : null}
      </Pressable>
    </Modal>
  );
}

export function PostCard({
  post,
  state,
  width,
  maxVideoHeight,
  playing,
  muted,
  onToggleMute,
  onToggleLike,
  onToggleSave,
  onOpenComments,
  onOpenShare,
  onOpenReport,
  onOpenTag,
}: {
  post: MockFeedPost;
  state: PostState;
  width: number;
  maxVideoHeight: number;
  playing: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onToggleLike: () => void;
  onToggleSave: () => void;
  onOpenComments: () => void;
  onOpenShare?: () => void;
  onOpenReport?: () => void;
  onOpenTag: (tag: string) => void;
}) {
  const [activated, setActivated] = useState(playing);
  const [measuredRatio, setMeasuredRatio] = useState<number | null>(null);
  useEffect(() => {
    if (playing) setActivated(true);
  }, [playing]);
  const poster = posterFor(post.videoUrl);

  const measureUri = post.ratio
    ? undefined
    : post.videoUrl
      ? poster
      : post.image?.includes('/uploads/') ? post.image : undefined;
  useEffect(() => {
    if (!measureUri) return;
    let alive = true;
    Image.getSize(measureUri, (w, h) => {
      if (alive && w > 0 && h > 0) setMeasuredRatio(w / h);
    }, () => {});
    return () => {
      alive = false;
    };
  }, [measureUri]);

  const ratio = post.ratio || measuredRatio || ASPECT_RATIO[post.aspect];
  const { height: mediaHeight, fit } = mediaBox(post, ratio, width, maxVideoHeight);
  const noAudio = post.hasAudio === false;
  return (
    <View style={styles.post}>
      <View style={styles.postHeader}>
        {post.avatar && !post.avatar.includes('photo-1535713875002') ? (
          <Image source={{ uri: post.avatar }} style={styles.postAvatar} />
        ) : (
          <View style={[styles.postAvatar, { backgroundColor: '#E5E7EB' }]} />
        )}
        <View style={styles.postIdentity}>
          <View style={styles.nameRow}>
            <Text style={styles.username}>{post.username}</Text>
            {post.verified ? <BadgeCheck size={14} color="#3B82F6" /> : null}
          </View>
          {post.location ? <Text style={styles.location}>{post.location}</Text> : null}
        </View>
        <Pressable onPress={onOpenReport} hitSlop={10}>
          <MoreHorizontal size={20} color="#111" />
        </Pressable>
      </View>
      <View style={{ width, height: mediaHeight, backgroundColor: '#111' }}>
        {post.videoUrl ? (
          activated ? (
            <Video
              source={typeof post.videoUrl === 'number' ? post.videoUrl : { uri: post.videoUrl }}
              poster={poster}
              style={{ width, height: mediaHeight }}
              resizeMode={fit}
              shouldPlay={playing}
              isMuted={muted || !playing}
              isLooping
              onVideoSize={post.ratio ? undefined : ({ width: w, height: h }) => setMeasuredRatio(w / h)}
            />
          ) : (
            <View style={{ width, height: mediaHeight, backgroundColor: '#111', alignItems: 'center', justifyContent: 'center' }}>
              {poster ? <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} resizeMode={fit} /> : null}
              <Play size={36} color="#FFF" fill="#FFF" />
            </View>
          )
        ) : (
          <Image source={{ uri: post.image }} style={{ width, height: mediaHeight }} resizeMode={fit} />
        )}
        {post.videoUrl ? (
          noAudio ? (
            <View style={[styles.soundButton, styles.soundPill]} accessibilityLabel="This video has no sound">
              <VolumeX size={16} color="#FFF" />
              <Text style={styles.soundPillText}>No sound</Text>
            </View>
          ) : (
            <Pressable
              onPress={onToggleMute}
              style={styles.soundButton}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={muted ? 'Turn sound on' : 'Turn sound off'}
            >
              {muted ? <VolumeX size={18} color="#FFF" /> : <Volume2 size={18} color="#FFF" />}
            </Pressable>
          )
        ) : null}
      </View>
      <View style={styles.actionRow}>
        <Pressable onPress={onToggleLike} style={styles.actionIcon}><Heart size={24} color={state.liked ? '#EF4444' : '#111'} fill={state.liked ? '#EF4444' : 'transparent'} /></Pressable>
        <Pressable onPress={onOpenComments} style={styles.actionIcon}><MessageCircle size={24} color="#111" /></Pressable>
        <Pressable onPress={() => onOpenShare ? onOpenShare() : Share.share({ message: `${post.username}: ${post.caption}` })} style={styles.actionIcon}><Share2 size={22} color="#111" /></Pressable>
        <Pressable onPress={onToggleSave} style={styles.save}><Bookmark size={24} color="#111" fill={state.saved ? '#111' : 'transparent'} /></Pressable>
      </View>
      <Text style={styles.likes}>{state.likes.toLocaleString()} likes</Text>
      <Text style={styles.caption}>
        <Text style={styles.username}>{post.username} </Text>
        {post.caption}
      </Text>
      <View style={styles.tags}>
        {post.hashtags.map((tag) => (
          <Pressable key={tag} onPress={() => onOpenTag(tag)}>
            <Text style={styles.tag}>{tag}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable onPress={onOpenComments}>
        <Text style={styles.commentLink}>View comments ({state.comments.length})</Text>
      </Pressable>
      <Text style={styles.time}>{post.timestamp}</Text>
    </View>
  );
}

export function CommentsSheet({
  post,
  comments,
  onClose,
  onAdd,
}: {
  post: MockFeedPost | null;
  comments: PostState['comments'];
  onClose: () => void;
  onAdd: (text: string) => void;
}) {
  const [text, setText] = useState('');
  if (!post) return null;
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' }}>
        <Pressable style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 12 }} onPress={onClose}>
          {post.image ? (
            <Image
              source={{ uri: post.image.startsWith('/') ? `https://infliq-backend-goexperts.onrender.com${post.image}` : post.image }}
              style={{ width: '100%', height: '100%', borderRadius: 12 }}
              contentFit="contain"
            />
          ) : null}
        </Pressable>
        <SafeAreaView style={[styles.commentsScreen, { flex: 1, borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: 'hidden' }]}>
        <View style={styles.commentsHeader}>
          <Text style={styles.commentsTitle}>Comments</Text>
          <Pressable onPress={onClose}><X size={22} color="#111" /></Pressable>
        </View>
        <FlatList
          data={comments}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.commentList}
          ListEmptyComponent={<Text style={styles.emptyComments}>No comments yet.</Text>}
          renderItem={({ item }) => {
            const authorName = typeof item.user === 'string' ? item.user : ((item.user as any)?.username || (item.user as any)?.name || 'user');
            return (
              <Text style={styles.commentLine}><Text style={styles.username}>{authorName} </Text>{item.text}</Text>
            );
          }}
        />
        <View style={styles.commentComposer}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Add a comment"
            placeholderTextColor="#9CA3AF"
            style={styles.commentInput}
          />
          <Pressable
            onPress={() => {
              const value = text.trim();
              if (!value) return;
              onAdd(value);
              setText('');
            }}
          >
            <Send size={20} color="#3B82F6" />
          </Pressable>
        </View>
      </SafeAreaView>
      </View>
    </Modal>
  );
}

function serverPostToFeed(post: any): (MockFeedPost & { liked?: boolean; saved?: boolean }) | null {
  const media = Array.isArray(post?.media) ? post.media[0] : post?.media;
  const raw = typeof media === 'string' ? media : media?.url;
  if (!raw || String(raw).startsWith('file:')) return null;
  const url = getImageUrl(raw);
  const video = media?.type === 'video' || post?.is_reel === true;
  return {
    id: String(post.id),
    name: post.user?.name || 'Guest',
    username: post.user?.username || 'guest',
    avatar: post.user?.avatar?.startsWith('/') ? `https://infliq-backend-goexperts.onrender.com${post.user.avatar}` : (post.user?.avatar || ''),
    verified: !!post.user?.isVerified,
    image: video ? undefined : url,
    videoUrl: video ? url : undefined,
    aspect: '1:1',
    ratio: media?.width && media?.height ? media.width / media.height : undefined,
    hasAudio: typeof media?.hasAudio === 'boolean' ? media.hasAudio : undefined,
    caption: post.caption || '',
    liked: Boolean(post.isLiked || post.liked),
    saved: Boolean(post.isSaved || post.saved),
    hashtags: Array.isArray(post.hashtags)
      ? post.hashtags.map((tag: string) => (String(tag).startsWith('#') ? String(tag) : `#${tag}`))
      : [],
    likes: Number(post.likesCount || 0),
    comments: Array.isArray(post.comments)
      ? post.comments.map((comment: any) => ({
        id: String(comment.id),
        user: String(comment.user || comment.username || 'user'),
        text: String(comment.text || comment.content || ''),
      }))
      : [],
    timestamp: 'Just now',
    liked: !!post.liked,
    saved: !!post.saved,
  };
}

function serverStoryToFeed(story: any): MockStory | null {
  const media = story?.media;
  const raw = typeof media === 'string' ? media : media?.url;
  if (!raw || String(raw).startsWith('file:')) return null;
  const url = getImageUrl(raw);
  const video = media?.type === 'video';
  return {
    id: String(story.id),
    name: story.yours ? 'Your story' : (story.user?.name || story.user?.username || 'Story'),
    avatar: story.user?.avatar || '',
    verified: !!story.user?.isVerified,
    image: video ? (story.user?.avatar || '') : url,
    videoUrl: video ? url : undefined,
    timestamp: 'now',
    yours: !!story.yours,
  };
}

const YOUR_STORY: MockStory = {
  id: 'your-story',
  name: 'Your story',
  avatar: '',
  verified: false,
  image: '',
  timestamp: 'now',
  yours: true,
};

export default function FeedScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const maxVideoHeight = Math.max(width, height - insets.top - HEADER_HEIGHT - TAB_BAR_HEIGHT - POST_CHROME_HEIGHT);
  const [muted, setMuted] = useState(true);
  const [shareItem, setShareItem] = useState<ShareTargetItem | null>(null);
  const [screenFocused, setScreenFocused] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [storyIndex, setStoryIndex] = useState<number | null>(null);
  const [stories, setStories] = useState<MockStory[]>([YOUR_STORY]);
  const [publishedPosts, setPublishedPosts] = useState<MockFeedPost[]>([]);
  const [commentPostId, setCommentPostId] = useState<string | null>(null);
  const [reportMenuPostId, setReportMenuPostId] = useState<string | null>(null);
  const [reportPostId, setReportPostId] = useState<string | null>(null);
  const [visibleVideoId, setVisibleVideoId] = useState<string | null>(null);
  const [posts, setPosts] = useState<Record<string, PostState>>({});

  const loadPublished = useCallback(async () => {
    try {
      const [storyRaw, postsRaw] = await Promise.all([
        AsyncStorage.getItem('published_own_story'),
        AsyncStorage.getItem('published_posts'),
      ]);
      let remoteStories: MockStory[] = [];
      try {
        const list = await storiesAPI.getStories();
        remoteStories = (Array.isArray(list) ? list : []).map(serverStoryToFeed).filter((item): item is MockStory => item !== null);
      } catch (error) {
        console.warn('Stories API', error instanceof Error ? error.message : error);
      }
      if (storyRaw) {
        const published = JSON.parse(storyRaw) as MockStory;
        if (!remoteStories.some((item) => item.id === published.id)) remoteStories.unshift(published);
      }
      const yours = remoteStories.find((item) => item.yours) || YOUR_STORY;
      setStories([yours, ...remoteStories.filter((item) => item.id !== yours.id && !item.yours)]);
      const parsed = postsRaw ? JSON.parse(postsRaw) : [];
      const local = Array.isArray(parsed) ? parsed as MockFeedPost[] : [];
      let remote: Array<MockFeedPost & { liked?: boolean; saved?: boolean }> = [];
      try {
        const response = await postsAPI.getFeed(30, 0);
        if (Array.isArray(response)) {
          remote = response.map(serverPostToFeed).filter((item): item is MockFeedPost & { liked?: boolean; saved?: boolean } => item !== null);
        }
      } catch (error) {
        console.warn('Feed API', error instanceof Error ? error.message : error);
      }
      const seen = new Set<string>();
      const merged = [...local, ...remote].filter((item) => {
        if (!item?.id || seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      });
      setPublishedPosts(merged);
      setPosts((current) => {
        const next: Record<string, PostState> = {};
        for (const item of merged) {
          const server = item as MockFeedPost & { liked?: boolean; saved?: boolean };
          next[item.id] = {
            liked: !!server.liked,
            likes: item.likes,
            saved: !!server.saved,
            comments: item.comments,
          };
          if (current[item.id] && current[item.id].comments.length > item.comments.length) {
            next[item.id].comments = current[item.id].comments;
          }
        }
        return next;
      });
    } catch (error) {
      console.warn('Could not read published uploads', error);
    }
  }, []);

  useEffect(() => {
    loadPublished();
    const storiesSub = DeviceEventEmitter.addListener('infliq-stories-updated', loadPublished);
    const postsSub = DeviceEventEmitter.addListener('infliq-posts-updated', loadPublished);
    return () => {
      storiesSub.remove();
      postsSub.remove();
    };
  }, [loadPublished]);

  const feedPosts = publishedPosts;

  const update = useCallback((id: string, recipe: (current: PostState) => PostState) => {
    setPosts((current) => ({ ...current, [id]: recipe(current[id]) }));
  }, []);

  useFocusEffect(useCallback(() => {
    setScreenFocused(true);
    return () => setScreenFocused(false);
  }, []));

  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 70 }).current;
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: Array<{ item: MockFeedPost }> }) => {
    const match = viewableItems.find((entry) => entry.item?.videoUrl);
    setVisibleVideoId(match?.item.id ?? null);
  }).current;

  const commentPost = useMemo(
    () => feedPosts.find((post) => post.id === commentPostId) || null,
    [commentPostId, feedPosts]
  );

  return (
    <View style={styles.screen}>
      <InfliqHeader />
      <FlatList
        data={feedPosts}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => {
          setRefreshing(true);
          loadPublished().finally(() => setRefreshing(false));
        }} />}
        ListHeaderComponent={<StoriesRow stories={stories.map((s) => (s.yours && !s.avatar ? { ...s, avatar: user?.avatar?.startsWith('/') ? `https://infliq-backend-goexperts.onrender.com${user.avatar}` : (user?.avatar || '') } : s))} onOpen={(index) => {
          const story = stories[index];
          if (story?.id === 'your-story') {
            router.push('/(tabs)/create');
            return;
          }
          setStoryIndex(index);
        }} />}
        ListEmptyComponent={<Text style={styles.emptyFeed}>Posts you publish show up here.</Text>}
        viewabilityConfig={viewabilityConfig}
        onViewableItemsChanged={onViewableItemsChanged}
        windowSize={5}
        initialNumToRender={2}
        maxToRenderPerBatch={3}
        renderItem={({ item }) => (
          <PostCard
            post={item}
            state={posts[item.id] || { liked: Boolean(item.liked), likes: item.likes, saved: Boolean(item.saved), comments: item.comments }}
            width={width}
            maxVideoHeight={maxVideoHeight}
            playing={screenFocused && storyIndex === null && item.id === visibleVideoId}
            muted={muted}
            onToggleMute={() => setMuted((value) => !value)}
            onToggleLike={() => {
              const base = posts[item.id] || { liked: Boolean(item.liked), likes: item.likes, saved: Boolean(item.saved), comments: item.comments };
              const nextLiked = !base.liked;
              update(item.id, () => ({ ...base, liked: nextLiked, likes: Math.max(0, base.likes + (nextLiked ? 1 : -1)) }));
              const request = nextLiked ? postsAPI.likePost(item.id) : postsAPI.unlikePost(item.id);
              request.then((response: any) => {
                if (typeof response?.likesCount === 'number') {
                  update(item.id, (current) => ({
                    ...(current || base),
                    liked: typeof response.isLiked === 'boolean' ? response.isLiked : nextLiked,
                    likes: response.likesCount,
                  }));
                }
              }).catch(() => update(item.id, () => base));
            }}
            onToggleSave={() => {
              const base = posts[item.id] || { liked: Boolean(item.liked), likes: item.likes, saved: Boolean(item.saved), comments: item.comments };
              const nextSaved = !base.saved;
              update(item.id, () => ({ ...base, saved: nextSaved }));
              const request = nextSaved ? postsAPI.savePost(item.id) : postsAPI.unsavePost(item.id);
              request.catch(() => update(item.id, () => base));
            }}
            onOpenComments={() => setCommentPostId(item.id)}
            onOpenShare={() =>
              setShareItem({
                id: item.id,
                title: item.caption || '',
                author: item.username,
                thumbnail: item.image ? { uri: item.image } : undefined,
                contentType: item.videoUrl ? 'reel' : 'post',
              })
            }
            onOpenReport={() => setReportMenuPostId(item.id)}
            onOpenTag={(tag) => router.push(`/hashtag/${encodeURIComponent(tag.replace('#', ''))}`)}
          />
        )}
        contentContainerStyle={styles.listPad}
        showsVerticalScrollIndicator={false}
      />
      {storyIndex !== null ? <StoryViewer stories={stories.map((s) => (s.yours && !s.avatar ? { ...s, avatar: user?.avatar?.startsWith('/') ? `https://infliq-backend-goexperts.onrender.com${user.avatar}` : (user?.avatar || '') } : s))} index={storyIndex} onClose={() => setStoryIndex(null)} /> : null}
      <CommentsSheet
        post={commentPost}
        comments={commentPost ? (posts[commentPost.id]?.comments || commentPost.comments) : []}
        onClose={() => setCommentPostId(null)}
        onAdd={(text) => {
          if (!commentPost) return;
          const base = posts[commentPost.id] || { liked: false, likes: commentPost.likes, saved: false, comments: commentPost.comments };
          postsAPI.commentPost(commentPost.id, text).then((response: any) => {
            update(commentPost.id, (current) => {
              const latest = current || base;
              return {
                ...latest,
                comments: [...latest.comments, {
                  id: String(response?.id || Date.now()),
                  user: String(response?.user || 'you'),
                  text,
                }],
              };
            });
          }).catch((error) => {
            console.warn('Comment failed', error instanceof Error ? error.message : error);
          });
        }}
      />
      <Modal visible={!!reportMenuPostId} transparent animationType="slide" onRequestClose={() => setReportMenuPostId(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' }}>
          <Pressable style={{ flex: 1 }} onPress={() => setReportMenuPostId(null)} />
          <View style={{ backgroundColor: '#1C1C1E', borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 28 }}>
            <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: '#52525B', alignSelf: 'center', marginBottom: 16 }} />
            <Pressable
              onPress={() => {
                const id = reportMenuPostId;
                setReportMenuPostId(null);
                if (id) setReportPostId(id);
              }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 }}
            >
              <Text style={{ color: '#EF4444', fontSize: 18, fontWeight: '700' }}>ⓘ</Text>
              <Text style={{ color: '#EF4444', fontSize: 16, fontWeight: '600' }}>Report</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <Modal visible={!!reportPostId} animationType="slide" onRequestClose={() => setReportPostId(null)}>
        <View style={{ flex: 1, backgroundColor: '#0B0F14', paddingTop: 44 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 0.5, borderBottomColor: '#27272A' }}>
            <Pressable onPress={() => setReportPostId(null)} hitSlop={12}>
              <Text style={{ color: '#FFFFFF', fontSize: 22 }}>←</Text>
            </Pressable>
            <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '700' }}>Report</Text>
            <Pressable onPress={() => setReportPostId(null)} hitSlop={12}>
              <X size={22} color="#FFFFFF" />
            </Pressable>
          </View>
          <View style={{ padding: 16 }}>
            <Text style={{ color: '#FFFFFF', fontSize: 17, fontWeight: '700', textAlign: 'center', marginBottom: 8 }}>
              Why are you reporting this post?
            </Text>
            <Text style={{ color: '#9CA3AF', fontSize: 13, textAlign: 'center', marginBottom: 18 }}>
              Your report is anonymous. If someone is in immediate danger, call the local emergency services — don't wait.
            </Text>
            {[
              "I just don't like it",
              'Bullying or unwanted contact',
              'Suicide, self-injury or eating disorders',
              'Violence, hate or exploitation',
              'Selling or promoting restricted items',
              'Nudity or sexual activity',
              'Scam, fraud or spam',
              'False information',
              'Intellectual property',
            ].map((reason) => (
              <Pressable
                key={reason}
                onPress={async () => {
                  const id = reportPostId;
                  setReportPostId(null);
                  if (id) {
                    const token = await require('expo-secure-store').getItemAsync('accessToken').catch(() => null);
                    await fetch(`https://infliq-backend-goexperts.onrender.com/api/posts/${id}/report`, {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        ...(token ? { Authorization: `Bearer ${token}` } : {}),
                      },
                      body: JSON.stringify({ reason }),
                    }).catch(() => {});
                  }
                }}
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 15, borderBottomWidth: 0.5, borderBottomColor: '#1F2937' }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 15 }}>{reason}</Text>
                <Text style={{ color: '#9CA3AF', fontSize: 16 }}>›</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
      <ShareToFriendsModal visible={!!shareItem} item={shareItem} onClose={() => setShareItem(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  listPad: { paddingBottom: 110 },
  emptyFeed: { textAlign: 'center', color: '#6B7280', padding: 32 },
  storiesContent: { paddingHorizontal: 12, paddingVertical: 12, gap: 14 },
  storyItem: { width: 74, alignItems: 'center' },
  ring: {
    width: 68,
    height: 68,
    borderRadius: 34,
    padding: 2,
    borderWidth: 2,
    borderColor: '#E1306C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringYours: { borderColor: '#D1D5DB' },
  storyAvatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#E5E7EB' },
  addBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFF',
  },
  storyNameRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6, gap: 2 },
  storyName: { fontSize: 11, color: '#111', maxWidth: 64 },
  post: { marginBottom: 18 },
  postHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10 },
  postAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#E5E7EB' },
  postIdentity: { flex: 1, marginLeft: 10 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  username: { fontWeight: '700', color: '#111' },
  location: { color: '#4B5563', fontSize: 12 },
  actionRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingTop: 8 },
  actionIcon: { padding: 6 },
  save: { marginLeft: 'auto', padding: 6 },
  likes: { paddingHorizontal: 14, fontWeight: '700', color: '#111' },
  caption: { paddingHorizontal: 14, marginTop: 4, color: '#111', lineHeight: 20 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 14, marginTop: 4 },
  tag: { color: '#1D4ED8', fontWeight: '600' },
  soundButton: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  soundPill: {
    width: undefined,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
  },
  soundPillText: { color: '#FFF', fontSize: 12, fontWeight: '600' },
  commentLink: { paddingHorizontal: 14, marginTop: 6, color: '#6B7280' },
  time: { paddingHorizontal: 14, marginTop: 4, color: '#9CA3AF', fontSize: 11, textTransform: 'uppercase' },
  viewer: { flex: 1, backgroundColor: '#000' },
  viewerShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.15)' },
  progressRow: { flexDirection: 'row', gap: 4, paddingHorizontal: 8, paddingTop: 54 },
  progressTrack: { flex: 1, height: 2, backgroundColor: 'rgba(255,255,255,0.35)', borderRadius: 2 },
  progressFill: { height: 2, backgroundColor: '#FFF' },
  viewerHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingTop: 12 },
  viewerHeaderFront: { zIndex: 2 },
  viewerAvatar: { width: 32, height: 32, borderRadius: 16 },
  viewerName: { color: '#FFF', fontWeight: '700', marginLeft: 8 },
  viewerTime: { color: '#E5E7EB', marginLeft: 8, fontSize: 12 },
  viewerClose: { marginLeft: 'auto' },
  tapRow: { ...StyleSheet.absoluteFill, top: 120, flexDirection: 'row' },
  tapZone: { flex: 1 },
  paused: { position: 'absolute', alignSelf: 'center', top: '48%', color: '#FFF', fontWeight: '700' },
  commentsScreen: { flex: 1, backgroundColor: '#FFF' },
  commentsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  commentsTitle: { fontSize: 18, fontWeight: '700' },
  commentList: { paddingHorizontal: 16, paddingBottom: 20 },
  emptyComments: { color: '#6B7280' },
  commentLine: { marginBottom: 12, color: '#111', lineHeight: 20 },
  commentComposer: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderTopWidth: 1, borderTopColor: '#F3F4F6' },
  commentInput: { flex: 1, height: 40, borderRadius: 20, backgroundColor: '#F3F4F6', paddingHorizontal: 14 },
});

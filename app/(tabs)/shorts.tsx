import React, { useCallback, useEffect, useState } from 'react';
import {
  DeviceEventEmitter,
  FlatList,
  Pressable,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BadgeCheck, Bookmark, Heart, MessageCircle, Play, Share2, Volume2, VolumeX } from 'lucide-react-native';
import * as SecureStore from 'expo-secure-store';
import { posterFor, Video } from '../../components/media/ExpoVideo';
import { apiOrigin, getImageUrl } from '../../services/api';
import { VideoSectionTabs, type VideoSection } from '../../components/video/VideoSectionTabs';
import { VisionHome } from '../../components/vision/VisionHome';

type ShortVideo = {
  id: string;
  name: string;
  username: string;
  avatar: string;
  verified: boolean;
  caption: string;
  hashtags: string[];
  videoUrl: string;
  likes: number;
  comments: number;
};

function ShortSlide({
  item,
  active,
  muted,
  width,
  height,
}: {
  item: ShortVideo;
  active: boolean;
  muted: boolean;
  width: number;
  height: number;
}) {
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const source = { uri: item.videoUrl };

  return (
    <View style={{ width, height, backgroundColor: '#000' }}>
      <Video
        source={source}
        poster={posterFor(item.videoUrl)}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        shouldPlay={active && !paused}
        isLooping
        isMuted={muted}
        onPlaybackStatusUpdate={(status) => setFailed(!!status.error)}
      />
      {!failed ? (
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => setPaused((value) => !value)}
          accessibilityLabel={paused ? 'Play video' : 'Pause video'}
        />
      ) : null}
      {paused && !failed ? (
        <View style={styles.center} pointerEvents="none">
          <Play size={54} color="#FFF" fill="#FFF" />
        </View>
      ) : null}
    </View>
  );
}

export default function ShortsScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const [items, setItems] = useState<ShortVideo[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [index, setIndex] = useState(0);
  const [muted, setMuted] = useState(false);
  const [focused, setFocused] = useState(true);
  const [likes, setLikes] = useState<Record<string, { liked: boolean; count: number }>>({});

  const loadLocal = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem('local_posts');
      const posts = raw ? JSON.parse(raw) : [];
      let remote: any[] = [];
      try {
        const token = (await SecureStore.getItemAsync('accessToken')) || (await SecureStore.getItemAsync('guestAccessToken'));
        const deviceId = await SecureStore.getItemAsync('deviceId');
        const response = await fetch(`${apiOrigin()}/api/shorts`, {
          headers: {
            Accept: 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(deviceId ? { 'X-Device-ID': deviceId } : {}),
          },
        });
        const payload = await response.json();
        if (Array.isArray(payload)) remote = payload;
      } catch (error) {
        console.warn('Shorts API', error instanceof Error ? error.message : error);
      }
      const fromServer: ShortVideo[] = remote
        .filter((post) => {
          const media = Array.isArray(post?.media) ? post.media[0] : post?.media;
          return post?.contentClass !== 'official_demo' && media?.url && media?.type === 'video';
        })
        .map((post) => {
          const media = Array.isArray(post.media) ? post.media[0] : post.media;
          return {
            id: String(post.id),
            name: post.user?.name || 'You',
            username: post.user?.username || 'you',
            avatar: post.user?.avatar || '',
            verified: !!post.user?.isVerified,
            caption: post.caption || 'Your video',
            hashtags: [],
            videoUrl: getImageUrl(media.url),
            likes: 0,
            comments: 0,
          };
        });
      const localVideos: ShortVideo[] = (Array.isArray(posts) ? posts : [])
        .filter((post) => {
          const media = post?.content?.media?.[0];
          const type = media?.type;
          const url = media?.url || media?.uri;
          return url && (type === 'video' || post?.isReel) && post?.contentClass !== 'official_demo';
        })
        .map((post) => ({
          id: String(post.id),
          name: post.user?.name || 'You',
          username: post.user?.username || 'you',
          avatar: post.user?.avatar || '',
          verified: !!post.user?.isVerified,
          caption: post.content?.caption || post.content?.text || 'Your video',
          hashtags: Array.isArray(post.content?.hashtags) ? post.content.hashtags : [],
          videoUrl: post.content.media[0].url || post.content.media[0].uri,
          likes: post.stats?.likes || 0,
          comments: post.stats?.comments || 0,
        }));
      const merged = [...localVideos, ...fromServer].filter((item, itemIndex, all) =>
        all.findIndex((other) => other.id === item.id || other.videoUrl === item.videoUrl) === itemIndex
      );
      setItems(merged);
      setLikes((current) => {
        const next = { ...current };
        merged.forEach((item) => {
          if (!next[item.id]) next[item.id] = { liked: false, count: item.likes };
        });
        return next;
      });
    } catch (error) {
      console.warn('Could not read local videos', error);
    } finally {
      setLoaded(true);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    setFocused(true);
    loadLocal();
    return () => setFocused(false);
  }, [loadLocal]));

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('videoUploaded', loadLocal);
    return () => sub.remove();
  }, [loadLocal]);

  const [pageHeight, setPageHeight] = useState(height);
  const [section, setSection] = useState<VideoSection>('shorts');
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const [following, setFollowing] = useState<Record<string, boolean>>({});

  if (section === 'vision') {
    return (
      <View style={{ flex: 1 }}>
        {focused ? <StatusBar style="dark" /> : null}
        <VisionHome section={section} onSection={setSection} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {focused ? <StatusBar style="light" /> : null}
      <View
        style={styles.player}
        onLayout={(event) => {
          const next = Math.round(event.nativeEvent.layout.height);
          if (next > 0) setPageHeight(next);
        }}
      >
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        extraData={{ index, muted, focused, saved, following }}
        windowSize={3}
        initialNumToRender={1}
        maxToRenderPerBatch={2}
        onMomentumScrollEnd={(event) => {
          const next = Math.round(event.nativeEvent.contentOffset.y / pageHeight);
          setIndex(next);
        }}
        getItemLayout={(_, itemIndex) => ({ length: pageHeight, offset: pageHeight * itemIndex, index: itemIndex })}
        renderItem={({ item, index: itemIndex }) => (
          <View style={{ width, height: pageHeight }}>
            {Math.abs(itemIndex - index) <= 1 ? (
              <ShortSlide
                item={item}
                active={focused && itemIndex === index}
                muted={muted}
                width={width}
                height={pageHeight}
              />
            ) : (
              <View style={{ width, height: pageHeight, backgroundColor: '#000' }} />
            )}
            <View style={styles.overlay} pointerEvents="box-none">
              <View style={styles.meta}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.caption}>{item.caption}</Text>
                {item.hashtags.length ? <Text style={styles.tags}>{item.hashtags.join(' ')}</Text> : null}
              </View>
              <View style={styles.rail}>
                <Pressable onPress={() => router.push('/(tabs)/profile')}>
                  {item.avatar ? <Image source={{ uri: item.avatar }} style={styles.avatar} /> : <View style={styles.avatar} />}
                  {item.verified ? <BadgeCheck size={14} color="#38BDF8" style={styles.badge} /> : null}
                </Pressable>
                <Pressable
                  style={styles.railButton}
                  onPress={() => setLikes((current) => {
                    const entry = current[item.id] || { liked: false, count: item.likes };
                    return {
                      ...current,
                      [item.id]: {
                        liked: !entry.liked,
                        count: entry.count + (entry.liked ? -1 : 1),
                      },
                    };
                  })}
                >
                  <Heart size={28} color="#FFF" fill={likes[item.id]?.liked ? '#FB7185' : 'transparent'} />
                  <Text style={styles.railText}>{likes[item.id]?.count ?? item.likes}</Text>
                </Pressable>
                <View style={styles.railButton}>
                  <MessageCircle size={28} color="#FFF" />
                  <Text style={styles.railText}>{item.comments}</Text>
                </View>
                <Pressable style={styles.railButton} onPress={() => Share.share({ message: `${item.username}: ${item.caption}` })}>
                  <Share2 size={26} color="#FFF" />
                </Pressable>
                <Pressable style={styles.railButton} onPress={() => setSaved((current) => ({ ...current, [item.id]: !current[item.id] }))}>
                  <Bookmark size={26} color="#FFF" fill={saved[item.id] ? '#FFF' : 'transparent'} />
                </Pressable>
                <Pressable style={styles.railButton} onPress={() => setFollowing((current) => ({ ...current, [item.username]: !current[item.username] }))}>
                  <Text style={styles.railText}>{following[item.username] ? 'Following' : 'Follow'}</Text>
                </Pressable>
                <Pressable style={styles.railButton} onPress={() => setMuted((value) => !value)}>
                  {muted ? <VolumeX size={26} color="#FFF" /> : <Volume2 size={26} color="#FFF" />}
                </Pressable>
              </View>
            </View>
          </View>
        )}
      />
      </View>
      <View style={styles.tabs} pointerEvents="box-none">
        <VideoSectionTabs value={section} onChange={setSection} tone="dark" />
      </View>
      {!loaded || items.length ? null : (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyTitle}>No videos yet</Text>
          <Text style={styles.emptyBody}>Upload your first video and share it with the Infliq community.</Text>
          <Pressable style={styles.upload} onPress={() => router.push('/(tabs)/create')}>
            <Text style={styles.uploadText}>Upload Video</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  tabs: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2 },
  player: { flex: 1 },
  center: { position: 'absolute', alignSelf: 'center', top: '45%' },
  fallback: {
    position: 'absolute',
    left: 24,
    right: 24,
    top: '42%',
    alignItems: 'center',
  },
  fallbackTitle: { color: '#FFF', fontWeight: '700', fontSize: 16 },
  fallbackBody: { color: '#CBD5E1', marginTop: 6, textAlign: 'center' },
  overlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    padding: 16,
    paddingBottom: 110,
  },
  meta: { marginRight: 72 },
  name: { color: '#FFF', fontWeight: '800', fontSize: 16 },
  caption: { color: '#FFF', marginTop: 6, fontSize: 14 },
  tags: { color: '#E2E8F0', marginTop: 4 },
  rail: { position: 'absolute', right: 12, bottom: 120, alignItems: 'center', gap: 16 },
  avatar: { width: 46, height: 46, borderRadius: 23, borderWidth: 2, borderColor: '#FFF', backgroundColor: '#1F2937' },
  badge: { position: 'absolute', right: -2, bottom: -2 },
  railButton: { alignItems: 'center' },
  railText: { color: '#FFF', fontSize: 12, marginTop: 4 },
  emptyWrap: { position: 'absolute', left: 28, right: 28, top: '38%', alignItems: 'center' },
  emptyTitle: { color: '#FFF', fontSize: 22, fontWeight: '800' },
  emptyBody: { color: '#CBD5E1', textAlign: 'center', marginTop: 8, lineHeight: 20 },
  upload: { marginTop: 18, backgroundColor: '#2563EB', borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12 },
  uploadText: { color: '#FFF', fontWeight: '800' },
});

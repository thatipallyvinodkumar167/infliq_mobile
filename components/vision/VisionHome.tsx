import { tr } from '../../i18n/app';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { Bookmark, MoreHorizontal, Play, Search, Upload } from 'lucide-react-native';
import { fetchVisionFeed, mediaUrl, saveVision, type VisionVideo } from '../../services/vision';
import { VideoSectionTabs, type VideoSection } from '../video/VideoSectionTabs';
import { ShareToFriendsModal, type ShareTargetItem } from '../ui/ShareToFriendsModal';

const CATEGORIES = ['All', 'Technology', 'Business', 'Education', 'Podcasts', 'Entertainment', 'Travel', 'Music', 'Sports', 'Gaming', 'Lifestyle'];
const PROGRESS_KEY = 'vision_progress';

function clock(seconds: number | null) {
  const total = Math.max(0, Math.round(seconds || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function when(iso: string) {
  const elapsed = Date.now() - new Date(iso).getTime();
  const minutes = Math.max(1, Math.round(elapsed / 60000));
  if (minutes < 60) return tr('{0}m ago', [minutes]);
  const hours = Math.round(minutes / 60);
  if (hours < 48) return tr('{0}h ago', [hours]);
  const days = Math.round(hours / 24);
  return tr('{0}d ago', [days]);
}

function Card({ video, onOpen, onShare, compact }: { video: VisionVideo; onOpen: (id: string) => void; onShare: (v: VisionVideo) => void; compact?: boolean }) {
  const thumb = mediaUrl(video.thumbnail);
  return (
    <Pressable style={[styles.card, compact && styles.cardCompact]} onPress={() => onOpen(video.id)}>
      <View style={styles.thumbWrap}>
        {thumb ? <Image source={{ uri: thumb }} style={styles.thumb} contentFit="cover" /> : <View style={[styles.thumb, styles.thumbEmpty]} />}
        <View style={styles.duration}><Text style={styles.durationText}>{video.status === 'processing' ? 'Processing' : clock(video.duration)}</Text></View>
      </View>
      <View style={styles.meta}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={2}>{video.title}</Text>
          <Pressable
            hitSlop={8}
            onPress={() => Alert.alert(video.title, undefined, [
              { text: video.saved ? 'Unsave' : 'Save', onPress: () => saveVision(video.id).catch((error) => Alert.alert('Could not save', error.message)) },
              { text: 'Share', onPress: () => onShare(video) },
              { text: 'Cancel', style: 'cancel' },
            ])}
          >
            <MoreHorizontal size={18} color="#6B7280" />
          </Pressable>
        </View>
        <View style={styles.creator}>
          {video.user?.avatar ? <Image source={{ uri: video.user.avatar }} style={styles.avatar} /> : <View style={styles.avatar} />}
          <Text style={styles.byline} numberOfLines={1}>{video.user?.name || 'Guest'} · {video.views} views · {when(video.createdAt)}</Text>
        </View>
      </View>
    </Pressable>
  );
}

export function VisionHome({ section, onSection }: { section: VideoSection; onSection: (next: VideoSection) => void }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [videos, setVideos] = useState<VisionVideo[]>([]);
  const [channels, setChannels] = useState<VisionVideo['user'][]>([]);
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [continueIds, setContinueIds] = useState<string[]>([]);
  const [shareItem, setShareItem] = useState<ShareTargetItem | null>(null);

  const load = useCallback(async (nextOffset: number, replace: boolean) => {
    setLoading(true);
    setError('');
    try {
      const page = await fetchVisionFeed({ q: query, category, offset: nextOffset, limit: 12 });
      setVideos((current) => replace ? page.videos : [...current, ...page.videos.filter((item) => !current.some((have) => have.id === item.id))]);
      setChannels(page.channels);
      setTotal(page.total);
      setOffset(nextOffset + page.videos.length);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'The Vision feed is unavailable.');
    } finally {
      setLoading(false);
    }
  }, [category, query]);

  useEffect(() => {
    const timer = setTimeout(() => { load(0, true); }, 250);
    return () => clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    AsyncStorage.getItem(PROGRESS_KEY).then((raw) => {
      const saved = raw ? JSON.parse(raw) : {};
      setContinueIds(Object.entries(saved)
        .filter((entry) => Number((entry[1] as { seconds?: number }).seconds) > 5)
        .sort((a, b) => Number((b[1] as { at?: number }).at || 0) - Number((a[1] as { at?: number }).at || 0))
        .map(([id]) => id));
    }).catch(() => undefined);
  }, []);

  const open = (id: string) => router.push(`/vision/${id}`);
  const featured = videos[0];
  const trending = useMemo(() => [...videos].sort((a, b) => b.views - a.views).slice(0, 6), [videos]);
  const recent = useMemo(() => [...videos].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).slice(0, 6), [videos]);
  const watching = videos.filter((video) => continueIds.includes(video.id));

  return (
    <View style={styles.screen}>
      <VideoSectionTabs value={section} onChange={onSection} tone="light" />
      <FlatList
        data={videos.slice(1)}
        keyExtractor={(item) => item.id}
        refreshing={loading && offset <= 12}
        onRefresh={() => load(0, true)}
        onEndReached={() => { if (!loading && videos.length < total) load(offset, false); }}
        ListHeaderComponent={(
          <View>
            <View style={styles.searchRow}>
              <Search size={18} color="#6B7280" />
              <TextInput value={query} onChangeText={setQuery} placeholder="Search Vision" placeholderTextColor="#9CA3AF" style={styles.search} returnKeyType="search" />
              <Pressable onPress={() => router.push('/vision/upload')} accessibilityLabel="Upload a Vision video">
                <Upload size={20} color="#2563EB" />
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {CATEGORIES.map((item) => (
                <Pressable key={item} onPress={() => setCategory(item)} style={[styles.chip, category === item && styles.chipOn]}>
                  <Text style={[styles.chipText, category === item && styles.chipTextOn]}>{item}</Text>
                </Pressable>
              ))}
            </ScrollView>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {!loading && videos.length === 0 ? (
              <View style={styles.empty}>
                <Play size={28} color="#2563EB" />
                <Text style={styles.emptyTitle}>No Vision videos yet</Text>
                <Text style={styles.emptyBody}>Upload a landscape or portrait video between 1 and 60 minutes.</Text>
                <Pressable style={styles.upload} onPress={() => router.push('/vision/upload')}><Text style={styles.uploadText}>Upload</Text></Pressable>
              </View>
            ) : null}
            {featured ? (
              <View>
                <Text style={styles.heading}>Featured</Text>
                <Card
                  video={featured}
                  onOpen={open}
                  onShare={(v) =>
                    setShareItem({
                      id: v.id,
                      title: v.title,
                      author: v.user?.name || 'Guest',
                      thumbnail: mediaUrl(v.thumbnail) ? { uri: mediaUrl(v.thumbnail)! } : undefined,
                      contentType: 'vision',
                    })
                  }
                />
              </View>
            ) : null}
            {watching.length ? <Rail title="Continue watching" videos={watching} onOpen={open} /> : null}
            {trending.length > 1 ? <Rail title="Trending" videos={trending} onOpen={open} /> : null}
            {recent.length > 1 ? <Rail title="Recently uploaded" videos={recent} onOpen={open} /> : null}
            {channels.length ? (
              <View>
                <Text style={styles.heading}>Channels</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.channels}>
                  {channels.map((channel) => (
                    <View key={channel.id} style={styles.channel}>
                      {channel.avatar ? <Image source={{ uri: channel.avatar }} style={styles.channelAvatar} /> : <View style={styles.channelAvatar} />}
                      <Text style={styles.channelName} numberOfLines={1}>{channel.name}</Text>
                    </View>
                  ))}
                </ScrollView>
              </View>
            ) : null}
            {videos.length > 1 ? <Text style={styles.heading}>Recommended</Text> : null}
          </View>
        )}
        renderItem={({ item }) => (
          <Card
            video={item}
            onOpen={open}
            onShare={(v) =>
              setShareItem({
                id: v.id,
                title: v.title,
                author: v.user?.name || 'Guest',
                thumbnail: mediaUrl(v.thumbnail) ? { uri: mediaUrl(v.thumbnail)! } : undefined,
                contentType: 'vision',
              })
            }
          />
        )}
        ListFooterComponent={loading && videos.length ? <ActivityIndicator color="#2563EB" style={{ margin: 20 }} /> : <View style={{ height: 110 }} />}
        contentContainerStyle={styles.list}
      />
      <ShareToFriendsModal visible={!!shareItem} item={shareItem} onClose={() => setShareItem(null)} />
    </View>
  );
}

function Rail({ title, videos, onOpen }: { title: string; videos: VisionVideo[]; onOpen: (id: string) => void }) {
  return (
    <View>
      <Text style={styles.heading}>{title}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
        {videos.map((video) => (
          <Pressable key={`${title}-${video.id}`} style={styles.railCard} onPress={() => onOpen(video.id)}>
            {mediaUrl(video.thumbnail) ? <Image source={{ uri: mediaUrl(video.thumbnail)! }} style={styles.railThumb} contentFit="cover" /> : <View style={[styles.railThumb, styles.thumbEmpty]} />}
            <Bookmark size={14} color="#FFF" style={styles.railMark} />
            <Text numberOfLines={2} style={styles.railTitle}>{video.title}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F6F7F9' },
  list: { paddingBottom: 24 },
  searchRow: { margin: 16, marginBottom: 10, backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 12, height: 46, flexDirection: 'row', alignItems: 'center', gap: 8 },
  search: { flex: 1, fontSize: 16, color: '#111' },
  chips: { paddingHorizontal: 16, gap: 8 },
  chip: { backgroundColor: '#E5E7EB', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  chipOn: { backgroundColor: '#111827' },
  chipText: { color: '#111827', fontWeight: '700' },
  chipTextOn: { color: '#FFF' },
  heading: { fontSize: 18, fontWeight: '800', color: '#111', marginHorizontal: 16, marginTop: 18, marginBottom: 8 },
  card: { marginHorizontal: 16, marginBottom: 16 },
  cardCompact: { width: 240, marginHorizontal: 0 },
  thumbWrap: { borderRadius: 14, overflow: 'hidden', backgroundColor: '#E5E7EB' },
  thumb: { width: '100%', aspectRatio: 16 / 9 },
  thumbEmpty: { backgroundColor: '#D1D5DB' },
  duration: { position: 'absolute', right: 8, bottom: 8, backgroundColor: 'rgba(0,0,0,0.78)', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  durationText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  meta: { paddingTop: 8 },
  titleRow: { flexDirection: 'row', gap: 8 },
  title: { flex: 1, color: '#111', fontSize: 16, fontWeight: '700' },
  creator: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  avatar: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#D1D5DB' },
  byline: { flex: 1, color: '#6B7280', fontSize: 13 },
  rail: { paddingHorizontal: 16, gap: 12 },
  railCard: { width: 210 },
  railThumb: { width: 210, height: 118, borderRadius: 12, backgroundColor: '#D1D5DB' },
  railMark: { position: 'absolute', top: 8, right: 8 },
  railTitle: { marginTop: 6, fontWeight: '700', color: '#111' },
  channels: { paddingHorizontal: 16, gap: 14 },
  channel: { width: 72, alignItems: 'center' },
  channelAvatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#DBEAFE', overflow: 'hidden' },
  channelName: { marginTop: 6, fontSize: 12, fontWeight: '700', color: '#111' },
  empty: { margin: 24, alignItems: 'center', gap: 8 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: '#111' },
  emptyBody: { color: '#6B7280', textAlign: 'center' },
  upload: { marginTop: 8, backgroundColor: '#2563EB', borderRadius: 999, paddingHorizontal: 18, paddingVertical: 10 },
  uploadText: { color: '#FFF', fontWeight: '800' },
  error: { color: '#B91C1C', marginHorizontal: 16, marginTop: 8 },
});

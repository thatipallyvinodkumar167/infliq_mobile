import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bookmark, Share2, ThumbsDown, ThumbsUp } from 'lucide-react-native';
import VisionStage from '../../components/vision/VisionStage';
import {
  commentOnVision,
  countVisionView,
  fetchVision,
  followChannel,
  mediaUrl,
  reactToVision,
  saveVision,
  type VisionComment,
  type VisionVideo,
} from '../../services/vision';

export default function VisionPlayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [video, setVideo] = useState<VisionVideo | null>(null);
  const [comments, setComments] = useState<VisionComment[]>([]);
  const [related, setRelated] = useState<VisionVideo[]>([]);
  const [error, setError] = useState('');
  const [comment, setComment] = useState('');
  const [expanded, setExpanded] = useState(false);
  const sourceUri = mediaUrl(video?.hlsUrl) || mediaUrl(video?.playbackUrl) || '';
  const sourceKind = video?.hlsUrl ? 'hls' as const : 'auto' as const;

  useEffect(() => {
    if (!id) return;
    fetchVision(String(id))
      .then((payload) => {
        setVideo(payload.video);
        setComments(payload.comments || []);
        setRelated(payload.related || []);
        countVisionView(String(id));
      })
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : 'This video could not be opened.'));
  }, [id]);

  useEffect(() => {
    if (!id || video?.status !== 'processing') return undefined;
    const timer = setInterval(() => {
      fetchVision(String(id)).then((payload) => {
        if (payload.video?.status && payload.video.status !== 'processing') setVideo(payload.video);
      }).catch(() => undefined);
    }, 4000);
    return () => clearInterval(timer);
  }, [id, video?.status]);

  if (!video && !error) return <View style={styles.screen}><ActivityIndicator color="#2563EB" style={{ marginTop: 80 }} /></View>;

  return (
    <View style={[styles.screen, expanded ? null : { paddingTop: insets.top }]}>
      <VisionStage
        videoId={String(id || '')}
        video={video}
        sourceUri={sourceUri}
        sourceKind={sourceKind}
        expanded={expanded}
        onExpandedChange={setExpanded}
        onBack={() => router.back()}
      />
      {expanded ? null : (
        <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {video ? (
            <View style={styles.body}>
              <Text style={styles.title}>{video.title}</Text>
              <Text style={styles.byline}>{video.views} views · {video.category}</Text>
              <View style={styles.actions}>
                <Pressable style={styles.action} onPress={() => reactToVision(video.id, video.reaction === 'like' ? 'none' : 'like').then(setVideo)}>
                  <ThumbsUp size={18} color={video.reaction === 'like' ? '#2563EB' : '#111'} />
                  <Text>{video.likes}</Text>
                </Pressable>
                <Pressable style={styles.action} onPress={() => reactToVision(video.id, video.reaction === 'dislike' ? 'none' : 'dislike').then(setVideo)}>
                  <ThumbsDown size={18} color={video.reaction === 'dislike' ? '#2563EB' : '#111'} />
                  <Text>{video.dislikes}</Text>
                </Pressable>
                <Pressable style={styles.action} onPress={() => Share.share({ message: video.title })}><Share2 size={18} color="#111" /><Text>Share</Text></Pressable>
                <Pressable style={styles.action} onPress={() => saveVision(video.id).then(setVideo)}><Bookmark size={18} color={video.saved ? '#2563EB' : '#111'} /><Text>Save</Text></Pressable>
              </View>
              <View style={styles.channel}>
                {video.user.avatar ? <Image source={{ uri: video.user.avatar }} style={styles.avatar} /> : <View style={styles.avatar} />}
                <View style={{ flex: 1 }}>
                  <Text style={styles.channelName}>{video.user.name}</Text>
                  <Text style={styles.byline}>@{video.user.username}</Text>
                </View>
                <Pressable style={styles.follow} onPress={() => followChannel(video.user.id).then((result) => setVideo({ ...video, followed: Boolean(result.following) }))}>
                  <Text style={styles.followText}>{video.followed ? 'Following' : 'Subscribe'}</Text>
                </Pressable>
              </View>
              {video.description ? <Text style={styles.description}>{video.description}</Text> : null}
              {video.license ? <Text style={styles.byline}>{video.license}</Text> : null}
              {video.hashtags.length ? <Text style={styles.tags}>{video.hashtags.map((tag) => `#${tag.replace(/^#/, '')}`).join(' ')}</Text> : null}
              <Text style={styles.commentsTitle}>Comments</Text>
              {comments.map((item) => (
                <View key={item.id} style={styles.comment}>
                  <Text style={styles.channelName}>{item.name}</Text>
                  <Text style={styles.description}>{item.text}</Text>
                </View>
              ))}
              <View style={styles.commentBox}>
                <TextInput value={comment} onChangeText={setComment} placeholder="Add a comment" placeholderTextColor="#9CA3AF" style={styles.commentInput} />
                <Pressable onPress={() => {
                  const text = comment.trim();
                  if (!text) return;
                  commentOnVision(video.id, text).then((created) => {
                    setComments((current) => [created, ...current]);
                    setComment('');
                  }).catch((commentError) => setError(commentError.message));
                }}><Text style={styles.send}>Post</Text></Pressable>
              </View>
              <Text style={styles.commentsTitle}>Related</Text>
              {related.map((item) => (
                <Pressable key={item.id} style={styles.related} onPress={() => router.push(`/vision/${item.id}`)}>
                  {mediaUrl(item.thumbnail) ? <Image source={{ uri: mediaUrl(item.thumbnail)! }} style={styles.relatedThumb} /> : <View style={styles.relatedThumb} />}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.channelName} numberOfLines={2}>{item.title}</Text>
                    <Text style={styles.byline}>{item.user.name} · {item.views} views</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFF' },
  content: { paddingBottom: 40 },
  body: { paddingHorizontal: 16, paddingTop: 12 },
  title: { fontSize: 18, fontWeight: '800', color: '#111' },
  byline: { color: '#6B7280', marginTop: 4 },
  actions: { flexDirection: 'row', gap: 16, marginTop: 14 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  channel: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#DBEAFE' },
  channelName: { fontWeight: '800', color: '#111' },
  follow: { backgroundColor: '#111827', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  followText: { color: '#FFF', fontWeight: '800' },
  description: { color: '#374151', marginTop: 12, lineHeight: 20 },
  tags: { color: '#2563EB', marginTop: 8, fontWeight: '700' },
  commentsTitle: { marginTop: 20, fontSize: 16, fontWeight: '800' },
  comment: { marginTop: 10 },
  commentBox: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  commentInput: { flex: 1, backgroundColor: '#F3F4F6', borderRadius: 12, paddingHorizontal: 12, height: 42 },
  send: { color: '#2563EB', fontWeight: '800' },
  related: { flexDirection: 'row', gap: 10, marginTop: 12 },
  relatedThumb: { width: 128, height: 72, borderRadius: 8, backgroundColor: '#E5E7EB' },
  error: { color: '#B91C1C', margin: 16 },
});

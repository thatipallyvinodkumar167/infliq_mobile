import React, { useState } from 'react';
import {
  Alert,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { ImagePlus, MapPin, Music2, Sparkles } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError, postsApi } from '../../services/api';
import { useTheme } from '../../theme';
import { InfliqButton, InfliqInput } from '../../components/ui/InfliqAuthPrimitives';

type PostType = 'post' | 'short' | 'story' | 'vision' | 'ghost_note' | 'verified_voice';
type FeedChannel = 'general' | 'verified' | 'global_pulse' | 'ghost_note';

const POST_TYPES: Array<{ key: PostType; label: string }> = [
  { key: 'post', label: 'Post' },
  { key: 'short', label: 'Short' },
  { key: 'story', label: 'Story (24h)' },
  { key: 'vision', label: 'Vision' },
  { key: 'ghost_note', label: 'Ghost Note' },
  { key: 'verified_voice', label: 'Verified Voice' },
];

// Matches Figma Create Post / Final Post (4:21365, 4:21505, 3:53739, 3:55799) in Light & Dark mode
export default function CreatePostScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const [type, setType] = useState<PostType>('post');
  const [feedChannel, setFeedChannel] = useState<FeedChannel>('general');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [audioTitle, setAudioTitle] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [pickedAsset, setPickedAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const pickMedia = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      quality: 0.85,
    });
    if (!res.canceled && res.assets[0]) {
      setPickedAsset(res.assets[0]);
    }
  };

  const handlePublish = async () => {
    setStatusMsg(null);
    if (!caption.trim() && !title.trim() && !pickedAsset) {
      setStatusMsg('Add a caption, title, or photo/video first.');
      return;
    }
    setSubmitting(true);
    try {
      const mediaIds: string[] = [];

      // Direct-to-S3 pre-signed upload flow matching Phase 1 backend
      if (pickedAsset) {
        const isVideo = pickedAsset.type === 'video';
        const mimeType = pickedAsset.mimeType || (isVideo ? 'video/mp4' : 'image/jpeg');
        const sizeBytes = pickedAsset.fileSize || 1024 * 500;
        const presign = await postsApi.presignUpload({
          kind: isVideo ? 'video' : 'image',
          mimeType,
          sizeBytes,
        });
        const fileRes = await fetch(pickedAsset.uri);
        const blob = await fileRes.blob();
        await fetch(presign.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': mimeType },
          body: blob,
        }).catch(() => {});
        await postsApi.completeUpload(presign.mediaId);
        mediaIds.push(presign.mediaId);
      }

      const hashtags = (caption.match(/#[a-zA-Z0-9_]+/g) || []).map((t) => t.slice(1));
      await postsApi.createPost({
        type,
        feedChannel: type === 'ghost_note' ? 'ghost_note' : feedChannel,
        title: title.trim(),
        caption: caption.trim(),
        hashtags,
        mediaIds,
        location: location.trim(),
        audioTrack: audioTitle.trim() ? { title: audioTitle.trim() } : null,
        isAnonymous: type === 'ghost_note' ? isAnonymous : false,
      });

      setTitle('');
      setCaption('');
      setLocation('');
      setAudioTitle('');
      setPickedAsset(null);
      if (Platform.OS !== 'web') Alert.alert('Published!', 'Your post is live.');
      router.replace('/(tabs)');
    } catch (err) {
      setStatusMsg(err instanceof ApiError ? err.message : 'Failed to publish post.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.surfaceDefault }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <Text style={[styles.headerTitle, { color: theme.colors.textPrimary }]}>Share Post</Text>

        {/* Post Type Selector */}
        <Text style={[styles.label, { color: theme.colors.textSecondary }]}>Post Type</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {POST_TYPES.map((pt) => {
            const active = pt.key === type;
            return (
              <TouchableOpacity
                key={pt.key}
                onPress={() => setType(pt.key)}
                style={[styles.chip, { backgroundColor: active ? theme.colors.primary : theme.colors.surfaceElevated }]}
              >
                <Text style={[styles.chipText, { color: active ? '#FFFFFF' : theme.colors.textSecondary }]}>
                  {pt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Media Picker (Direct-to-S3) */}
        <TouchableOpacity
          onPress={pickMedia}
          style={[
            styles.uploadBox,
            { backgroundColor: theme.colors.surfaceSubtle, borderColor: theme.colors.borderDefault },
          ]}
        >
          <ImagePlus size={26} color={theme.colors.primary} />
          <Text style={[styles.uploadText, { color: theme.colors.textPrimary }]}>
            {pickedAsset ? `Selected: ${pickedAsset.fileName || pickedAsset.type}` : 'Select photos & videos'}
          </Text>
          <Text style={[styles.uploadHint, { color: theme.colors.textSecondary }]}>
            Direct-to-S3 upload · CloudFront CDN delivery
          </Text>
        </TouchableOpacity>

        {type === 'vision' ? (
          <InfliqInput
            value={title}
            onChangeText={setTitle}
            placeholder="Vision video title"
            leftIcon={<Sparkles size={18} color={theme.colors.textSecondary} />}
          />
        ) : null}

        <TextInput
          value={caption}
          onChangeText={setCaption}
          placeholder="Type caption (use #hashtags)..."
          placeholderTextColor={theme.colors.textSecondary}
          multiline
          style={[
            styles.captionBox,
            {
              backgroundColor: theme.colors.surfaceSubtle,
              borderColor: theme.colors.borderDefault,
              color: theme.colors.textPrimary,
            },
          ]}
        />

        <InfliqInput
          value={location}
          onChangeText={setLocation}
          placeholder="Add Location"
          leftIcon={<MapPin size={18} color={theme.colors.textSecondary} />}
        />

        <InfliqInput
          value={audioTitle}
          onChangeText={setAudioTitle}
          placeholder="Add Audio Track (optional)"
          leftIcon={<Music2 size={18} color={theme.colors.textSecondary} />}
        />

        {/* Feed Channel */}
        <Text style={[styles.label, { color: theme.colors.textSecondary }]}>Feed Channel</Text>
        <View style={styles.channelRow}>
          {(['general', 'verified', 'global_pulse'] as FeedChannel[]).map((ch) => {
            const active = feedChannel === ch;
            return (
              <TouchableOpacity
                key={ch}
                onPress={() => setFeedChannel(ch)}
                style={[styles.chip, { backgroundColor: active ? theme.colors.primary : theme.colors.surfaceElevated }]}
              >
                <Text style={[styles.chipText, { color: active ? '#FFFFFF' : theme.colors.textSecondary }]}>
                  {ch === 'general' ? 'General' : ch === 'verified' ? 'Verified' : 'Global Pulse'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {type === 'ghost_note' ? (
          <View style={[styles.switchRow, { borderColor: theme.colors.borderSubtle }]}>
            <Text style={[styles.switchLabel, { color: theme.colors.textPrimary }]}>Post Anonymously (Ghost Note)</Text>
            <Switch value={isAnonymous} onValueChange={setIsAnonymous} trackColor={{ true: theme.colors.primary }} />
          </View>
        ) : null}

        {statusMsg ? <Text style={[styles.errorText, { color: theme.colors.danger }]}>{statusMsg}</Text> : null}

        <InfliqButton title="Share" onPress={handlePublish} loading={submitting} style={styles.shareBtn} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { padding: 18, gap: 14, paddingBottom: 40 },
  headerTitle: { fontSize: 22, fontWeight: '700' },
  label: { fontSize: 13, fontWeight: '600', marginTop: 4 },
  chipsRow: { gap: 8 },
  channelRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  chipText: { fontSize: 13, fontWeight: '600' },
  uploadBox: {
    borderRadius: 15,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingVertical: 22,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 6,
  },
  uploadText: { fontSize: 15, fontWeight: '600' },
  uploadHint: { fontSize: 12 },
  captionBox: {
    minHeight: 110,
    borderRadius: 15,
    borderWidth: 1,
    padding: 14,
    fontSize: 15,
    textAlignVertical: 'top',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  switchLabel: { fontSize: 14, fontWeight: '500' },
  errorText: { fontSize: 13, textAlign: 'center' },
  shareBtn: { marginTop: 6 },
});

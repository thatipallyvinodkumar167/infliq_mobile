import React, { useState } from 'react';
import {
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '../../theme';
import { postsApi } from '../../services/api';
import { celebrate } from '../../components/ui/Motion';
import { friendlyError } from '../../services/http';
import { clearFinishedUploads, pickMediaSafely, uploadMediaAsset, type PickedMediaAsset, type UploadProgress } from '../../services/media/uploadService';
import { InfliqButton, InfliqInput } from '../../components/ui/InfliqAuthPrimitives';

const CATEGORIES = ['Tech', 'Music', 'Education', 'Vlog', 'Gaming', 'Fitness'];

export default function VisionUploadScreen() {
  const { theme } = useTheme();
  const router = useRouter();

  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState('Tech');
  const [videoAsset, setVideoAsset] = useState<PickedMediaAsset | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<UploadProgress | null>(null);

  const pickVideo = async () => {
    const res = await pickMediaSafely({
      mediaTypes: ['videos'],
      quality: 1,
    });
    if (res.status === 'ok' && res.asset) {
      setVideoAsset(res.asset);
    } else if (res.status === 'denied' || res.status === 'blocked') {
      Alert.alert('Permission Needed', res.message || 'Please allow video access in Settings.');
    } else if (res.status === 'error') {
      Alert.alert('Picker Error', res.message || 'Unable to select video.');
    }
  };

  const handlePublish = async () => {
    if (!title.trim()) {
      Alert.alert('Title Required', 'Please give your Vision video a title.');
      return;
    }
    if (!videoAsset?.uri) {
      Alert.alert('Video Required', 'Please choose a video to publish.');
      return;
    }
    if (uploading) return;
    setUploading(true);
    try {
      const mediaIds: string[] = [];
      if (videoAsset?.uri) {
        const uploaded = await uploadMediaAsset({
          uri: videoAsset.uri,
          type: 'video',
          mimeType: videoAsset.mimeType,
          fileSize: videoAsset.fileSize,
          isVision: true,
          onProgress: setProgress,
        });
        mediaIds.push(uploaded.mediaId);
      }

      await postsApi.createPost({
        type: 'vision',
        title: title.trim(),
        caption: caption.trim(),
        category,
        mediaIds,
      });

      clearFinishedUploads();
      Alert.alert('Published!', 'Your video is being prepared and will appear in Vision shortly.');
      celebrate('published');
      router.back();
    } catch (err) {
      Alert.alert('Upload Failed', friendlyError(err, 'Could not publish video'));
    } finally {
      setUploading(false);
      setProgress(null);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.surfaceDefault }]}>
      <View style={[styles.header, { borderBottomColor: theme.colors.borderSubtle }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="close" size={24} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.colors.textPrimary }]}>Upload Vision Video</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
        <TouchableOpacity
          onPress={pickVideo}
          style={[
            styles.pickerBox,
            { backgroundColor: theme.colors.surfaceSubtle, borderColor: theme.colors.borderDefault },
          ]}
        >
          <Ionicons
            name={videoAsset ? 'checkmark-circle' : 'cloud-upload-outline'}
            size={38}
            color={videoAsset ? theme.colors.success : theme.colors.primary}
          />
          <Text style={[styles.pickerTitle, { color: theme.colors.textPrimary }]}>
            {videoAsset ? 'Video Selected (Tap to Change)' : 'Select 16:9 Video from Library'}
          </Text>
          <Text style={{ color: theme.colors.textSecondary, fontSize: 12 }}>
            {progress
              ? progress.waiting
                ? 'Waiting for connection...'
                : `Uploading ${Math.round(progress.progress * 100)}%`
              : 'MP4 or MOV, up to 4 GB'}
          </Text>
        </TouchableOpacity>

        <InfliqInput label="Video Title" value={title} onChangeText={setTitle} placeholder="Enter a catchy title" />
        <InfliqInput
          label="Description"
          value={caption}
          onChangeText={setCaption}
          placeholder="Tell viewers what this video is about..."
          multiline
        />

        <View style={{ gap: 8 }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: theme.colors.textSecondary }}>Category</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {CATEGORIES.map((c) => (
              <TouchableOpacity
                key={c}
                onPress={() => setCategory(c)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: category === c ? theme.colors.primary : theme.colors.surfaceSubtle,
                    borderColor: category === c ? theme.colors.primary : theme.colors.borderDefault,
                  },
                ]}
              >
                <Text style={{ color: category === c ? '#FFF' : theme.colors.textPrimary, fontSize: 12, fontWeight: '600' }}>
                  {c}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <InfliqButton title="Publish to INFLIQ Vision" onPress={handlePublish} loading={uploading} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '700' },
  pickerBox: {
    height: 150,
    borderRadius: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  pickerTitle: { fontSize: 15, fontWeight: '700' },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
});

import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { uploadVision } from '../../services/vision';

const CATEGORIES = ['Technology', 'Business', 'Education', 'Podcasts', 'Entertainment', 'Travel', 'Music', 'Sports', 'Gaming', 'Lifestyle'];
const MIN_SECONDS = 60;
const MAX_SECONDS = 60 * 60;

export default function VisionUploadScreen() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Entertainment');
  const [tags, setTags] = useState('');
  const [video, setVideo] = useState<{ uri: string; name: string; mimeType: string; size: number; seconds: number } | null>(null);
  const [thumbnail, setThumbnail] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');

  const chooseVideo = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Photos access needed', 'Allow photo library access to choose a Vision video.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], quality: 1 });
    const asset = result.canceled ? null : result.assets?.[0];
    if (!asset) return;
    const raw = asset.duration || 0;
    const seconds = raw > 1000 ? raw / 1000 : raw;
    if (seconds > 0 && (seconds < MIN_SECONDS || seconds > MAX_SECONDS)) {
      Alert.alert('Video length', 'Vision videos must be between 1 and 60 minutes.');
      return;
    }
    setVideo({
      uri: asset.uri,
      name: asset.fileName || `vision-${Date.now()}.mp4`,
      mimeType: asset.mimeType || 'video/mp4',
      size: asset.fileSize || 0,
      seconds,
    });
    setError('');
  };

  const chooseThumbnail = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (!result.canceled && result.assets?.[0]) setThumbnail(result.assets[0].uri);
  };

  const publish = async () => {
    if (!video || !title.trim() || progress !== null) return;
    if (!video.size) {
      setError('This video has no file size, so it cannot be uploaded in parts.');
      return;
    }
    setProgress(0);
    setError('');
    try {
      const created = await uploadVision({
        ...video,
        title: title.trim(),
        description: description.trim(),
        category,
        hashtags: tags.split(/[\s,]+/).map((tag) => tag.replace(/^#/, '')).filter(Boolean),
        thumbnailUri: thumbnail,
        onProgress: setProgress,
      });
      router.replace(`/vision/${created.id}`);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'The upload did not finish. You can try again.');
      setProgress(null);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>New Vision</Text>
      <Text style={styles.help}>Portrait and landscape videos from 1 to 60 minutes. Playback is prepared in the background.</Text>
      <Pressable style={styles.picker} onPress={chooseVideo}>
        <Text style={styles.pickerText}>{video ? `${video.name} · ${Math.round(video.seconds / 60)} min` : 'Choose a video'}</Text>
      </Pressable>
      <Pressable style={styles.picker} onPress={chooseThumbnail}>
        {thumbnail ? <Image source={{ uri: thumbnail }} style={styles.thumb} /> : <Text style={styles.pickerText}>Custom thumbnail</Text>}
      </Pressable>
      <TextInput value={title} onChangeText={setTitle} placeholder="Title" placeholderTextColor="#9CA3AF" style={styles.input} />
      <TextInput value={description} onChangeText={setDescription} placeholder="Description" placeholderTextColor="#9CA3AF" style={[styles.input, styles.area]} multiline />
      <TextInput value={tags} onChangeText={setTags} placeholder="Hashtags" placeholderTextColor="#9CA3AF" style={styles.input} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {CATEGORIES.map((item) => (
          <Pressable key={item} onPress={() => setCategory(item)} style={[styles.chip, category === item && styles.chipOn]}>
            <Text style={[styles.chipText, category === item && styles.chipTextOn]}>{item}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable style={[styles.publish, (!video || !title.trim()) && styles.publishOff]} onPress={publish} disabled={!video || !title.trim() || progress !== null}>
        <Text style={styles.publishText}>{progress === null ? 'Upload' : `${Math.round(progress * 100)}%`}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFF' },
  content: { padding: 20, paddingTop: 64, gap: 12 },
  heading: { fontSize: 28, fontWeight: '800', color: '#111' },
  help: { color: '#6B7280', lineHeight: 20 },
  picker: { minHeight: 64, borderRadius: 14, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  pickerText: { fontWeight: '700', color: '#111' },
  thumb: { width: '100%', height: 140 },
  input: { backgroundColor: '#F3F4F6', borderRadius: 12, paddingHorizontal: 14, height: 48, color: '#111' },
  area: { height: 100, paddingTop: 12, textAlignVertical: 'top' },
  chips: { gap: 8 },
  chip: { backgroundColor: '#E5E7EB', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  chipOn: { backgroundColor: '#111827' },
  chipText: { fontWeight: '700', color: '#111' },
  chipTextOn: { color: '#FFF' },
  publish: { backgroundColor: '#2563EB', borderRadius: 14, height: 50, alignItems: 'center', justifyContent: 'center' },
  publishOff: { opacity: 0.45 },
  publishText: { color: '#FFF', fontWeight: '800', fontSize: 16 },
  error: { color: '#B91C1C' },
});

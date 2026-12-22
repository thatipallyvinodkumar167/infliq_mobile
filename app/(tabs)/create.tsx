import React, { useState } from 'react';
import {
  Alert,
  Dimensions,
  Image,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ArrowRight, Camera, Check, Image as ImageIcon, Wand2, X } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

const { width: SCREEN_W } = Dimensions.get('window');
const TILE_GAP = 6;
const TILE_SIZE = (SCREEN_W - TILE_GAP * 4) / 3;

const GALLERY_SAMPLES = [
  'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=600&q=80',
  'https://images.unsplash.com/photo-1541701494587-cb58502866ab?w=600&q=80',
  'https://images.unsplash.com/photo-1507608616759-54f48f0af0ee?w=600&q=80',
  'https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=600&q=80',
  'https://images.unsplash.com/photo-1557672172-298e090bd0f1?w=600&q=80',
  'https://images.unsplash.com/photo-1518531933037-91b2f5f229cc?w=600&q=80',
  'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=600&q=80',
  'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?w=600&q=80',
];

const MODES = ['POST', 'LIVE', 'STORY', 'GHOST NOTE', 'VERIFIED'] as const;

// Exact match for Figma 4:21365 / 3:21658 (Create Post)
export default function CreatePostScreen() {
  const router = useRouter();
  const [selectedUri, setSelectedUri] = useState(GALLERY_SAMPLES[0]);
  const [selectedMode, setSelectedMode] = useState<(typeof MODES)[number]>('POST');
  const [gallery, setGallery] = useState(GALLERY_SAMPLES);

  const openDevicePicker = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      quality: 0.9,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      const uri = res.assets[0].uri;
      setSelectedUri(uri);
      setGallery((prev) => [uri, ...prev.filter((u) => u !== uri)]);
    }
  };

  const handleNext = () => {
    Alert.alert('Post Ready', `Published as ${selectedMode}!`);
    router.push('/(tabs)/explore-screen' as never);
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />

      {/* Top Full-Bleed Preview (exact Figma 4:21365) */}
      <View style={styles.previewWrap}>
        <Image source={{ uri: selectedUri }} style={styles.previewImg} resizeMode="cover" />

        <SafeAreaView edges={['top']} style={styles.topBar}>
          <TouchableOpacity onPress={() => router.back()} style={styles.topCircleBtn}>
            <X size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.topTitle}>Create Post</Text>
          <TouchableOpacity onPress={handleNext} style={styles.topCircleBtn}>
            <ArrowRight size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </SafeAreaView>

        {/* Bottom-right Magic Wand Filter/Edit Button */}
        <TouchableOpacity
          onPress={() => Alert.alert('Filters & Edit', 'Image brightness, text & audio filters ready.')}
          style={styles.wandBtn}
        >
          <Wand2 size={18} color="#101828" />
        </TouchableOpacity>
      </View>

      {/* Bottom 3-Column Rounded Gallery Grid */}
      <ScrollView
        contentContainerStyle={styles.gridWrap}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.grid}>
          {/* Tile 1: Dark Camera Tile */}
          <TouchableOpacity onPress={openDevicePicker} style={styles.cameraTile}>
            <Camera size={26} color="#FFFFFF" />
          </TouchableOpacity>

          {gallery.map((uri) => {
            const isSelected = uri === selectedUri;
            return (
              <TouchableOpacity
                key={uri}
                activeOpacity={0.85}
                onPress={() => setSelectedUri(uri)}
                style={styles.photoTile}
              >
                <Image source={{ uri }} style={styles.tileImg} />
                {isSelected ? (
                  <View style={styles.checkCircle}>
                    <Check size={14} color="#101828" strokeWidth={3} />
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* Floating Translucent Mode Selector Pill: POST | LIVE | STORY | GHOST NOTE | VERIFIED */}
      <View style={styles.floatingPillWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.floatingPill}
        >
          <View style={styles.pillIconBox}>
            <ImageIcon size={16} color="#FFFFFF" />
          </View>
          {MODES.map((m) => {
            const active = selectedMode === m;
            return (
              <TouchableOpacity
                key={m}
                onPress={() => {
                  setSelectedMode(m);
                  if (m === 'LIVE') router.push('/live' as never);
                }}
                style={styles.modeBtn}
              >
                <Text
                  style={[
                    styles.modeText,
                    { color: active ? '#FFFFFF' : 'rgba(255,255,255,0.65)', fontWeight: active ? '800' : '600' },
                  ]}
                >
                  {m}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  previewWrap: {
    width: SCREEN_W,
    height: '48%',
    position: 'relative',
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    overflow: 'hidden',
  },
  previewImg: { width: '100%', height: '100%' },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  topCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.38)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  wandBtn: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridWrap: {
    padding: TILE_GAP,
    paddingBottom: 90,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: TILE_GAP,
  },
  cameraTile: {
    width: TILE_SIZE,
    height: TILE_SIZE,
    borderRadius: 16,
    backgroundColor: '#262626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoTile: {
    width: TILE_SIZE,
    height: TILE_SIZE,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileImg: { width: '100%', height: '100%' },
  checkCircle: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingPillWrap: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
  },
  floatingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: 'rgba(30, 30, 36, 0.78)',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  pillIconBox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBtn: { paddingVertical: 2 },
  modeText: { fontSize: 13, letterSpacing: 0.5 },
});

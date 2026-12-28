import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import {
  ChevronLeft,
  Image as ImageIcon,
  Maximize2,
  Music,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Type,
  X,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fx, infliqFonts } from '../../theme';

type EditorTab = 'none' | 'audio' | 'text' | 'overlay' | 'filter' | 'edit' | 'ratio';

export interface PostFilterPreset {
  id: string;
  label: string;
  tint: string;
  opacity: number;
}

export const FILTER_PRESETS: PostFilterPreset[] = [
  { id: 'normal', label: 'Normal', tint: 'transparent', opacity: 0 },
  { id: 'warm', label: 'Warm', tint: '#FF9500', opacity: 0.22 },
  { id: 'cool', label: 'Cool', tint: '#007AFF', opacity: 0.2 },
  { id: 'vintage', label: 'Vintage', tint: '#8B5A2B', opacity: 0.28 },
  { id: 'vivid', label: 'Vivid', tint: '#AF52DE', opacity: 0.18 },
  { id: 'bw', label: 'Mono', tint: '#1C1C1E', opacity: 0.42 },
  { id: 'sunset', label: 'Sunset', tint: '#FF2D55', opacity: 0.22 },
  { id: 'emerald', label: 'Fresh', tint: '#34C759', opacity: 0.18 },
];

const SUGGESTED_AUDIO = [
  { id: 'a1', title: 'Feel My Love', artist: 'K.K.' },
  { id: 'a2', title: 'Midnight Acoustic', artist: 'Maya Lin' },
  { id: 'a3', title: 'Deccan Sunrise', artist: 'Aarav Beats' },
  { id: 'a4', title: 'Lo-Fi Chill', artist: 'INFLIQ Studio' },
];

const OVERLAY_BADGES = ['🔥 Trending', '✨ INFLIQ', '📍 Hyderabad', '🎵 Vibes', '💜 Creator'];
const RATIOS: { id: string; label: string; aspect: number }[] = [
  { id: '1:1', label: '1:1', aspect: 1 },
  { id: '4:5', label: '4:5', aspect: 4 / 5 },
  { id: '16:9', label: '16:9', aspect: 16 / 9 },
  { id: '9:16', label: '9:16', aspect: 9 / 16 },
];

interface Props {
  visible: boolean;
  previewSource: number | { uri: string };
  modeLabel: string;
  publishing: boolean;
  onBack: () => void;
  onPickAnother: () => void;
  onPublish: (opts: {
    caption: string;
    filterId: string;
    audioLabel: string | null;
    overlayText: string;
    sticker: string | null;
    ratio: string;
  }) => void;
}

export function PostEditorModal({
  visible,
  previewSource,
  modeLabel,
  publishing,
  onBack,
  onPickAnother,
  onPublish,
}: Props) {
  const insets = useSafeAreaInsets();
  const [activeTool, setActiveTool] = useState<EditorTab>('filter');
  const [selectedAudio, setSelectedAudio] = useState<(typeof SUGGESTED_AUDIO)[number] | null>(SUGGESTED_AUDIO[0]);
  const [selectedFilter, setSelectedFilter] = useState<PostFilterPreset>(FILTER_PRESETS[0]);
  const [overlayText, setOverlayText] = useState('');
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [sticker, setSticker] = useState<string | null>(null);
  const [brightnessDim, setBrightnessDim] = useState(0); // 0 to 0.45
  const [ratioIdx, setRatioIdx] = useState(0);
  const [caption, setCaption] = useState('');

  const ratio = RATIOS[ratioIdx] ?? RATIOS[0];

  const tools: { key: EditorTab; label: string; icon: React.ReactNode }[] = [
    { key: 'audio', label: 'Audio', icon: <Music size={18} color="#FFFFFF" /> },
    { key: 'text', label: 'Text', icon: <Type size={18} color="#FFFFFF" /> },
    { key: 'overlay', label: 'Overlay', icon: <ImageIcon size={18} color="#FFFFFF" /> },
    { key: 'filter', label: 'Filter', icon: <Sparkles size={18} color="#FFFFFF" /> },
    { key: 'edit', label: 'Edit', icon: <SlidersHorizontal size={18} color="#FFFFFF" /> },
    { key: 'ratio', label: 'Ratio', icon: <Maximize2 size={18} color="#FFFFFF" /> },
  ];

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onBack}>
      <StatusBar barStyle="light-content" />
      <View style={[styles.root, { paddingTop: Math.max(insets.top, fx(16)) + fx(6), paddingBottom: Math.max(insets.bottom, fx(12)) }]}>
        {/* Top Bar: Back + Suggested Audio Pill */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onBack} hitSlop={10} style={styles.backBtn} accessibilityLabel="Back to gallery">
            <ChevronLeft size={26} color="#FFFFFF" />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setActiveTool((t) => (t === 'audio' ? 'none' : 'audio'))}
            style={styles.audioPill}
          >
            <Music size={15} color="#FFFFFF" />
            <Text style={styles.audioPillText} numberOfLines={1}>
              {selectedAudio ? `${selectedAudio.title} · ${selectedAudio.artist}` : 'Add Audio'}
            </Text>
            <Plus size={16} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={{ width: fx(36) }} />
        </View>
        <Text style={styles.suggestedHint}>Suggested Audio</Text>

        {/* Center Media Preview */}
        <View style={styles.previewArea}>
          <View style={[styles.previewFrame, { aspectRatio: ratio.aspect }]}>
            <Image source={previewSource} style={StyleSheet.absoluteFill} contentFit="cover" />
            {selectedFilter.opacity > 0 ? (
              <View
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, { backgroundColor: selectedFilter.tint, opacity: selectedFilter.opacity }]}
              />
            ) : null}
            {brightnessDim > 0 ? (
              <View
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, { backgroundColor: '#000000', opacity: brightnessDim }]}
              />
            ) : null}
            {overlayText.trim() ? (
              <View style={styles.textOverlayWrap}>
                <Text style={[styles.textOverlay, { color: textColor }]}>{overlayText}</Text>
              </View>
            ) : null}
            {sticker ? (
              <View style={styles.stickerBadge}>
                <Text style={styles.stickerText}>{sticker}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Active Tool Drawer */}
        {activeTool === 'filter' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.drawerRow}>
            {FILTER_PRESETS.map((f) => {
              const active = selectedFilter.id === f.id;
              return (
                <TouchableOpacity key={f.id} activeOpacity={0.85} onPress={() => setSelectedFilter(f)} style={styles.filterItem}>
                  <View style={[styles.filterThumb, active && styles.filterThumbActive]}>
                    <Image source={previewSource} style={StyleSheet.absoluteFill} contentFit="cover" />
                    {f.opacity > 0 ? (
                      <View style={[StyleSheet.absoluteFill, { backgroundColor: f.tint, opacity: f.opacity }]} />
                    ) : null}
                  </View>
                  <Text style={[styles.filterLabel, active && { color: '#5F03FF' }]}>{f.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : activeTool === 'audio' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.drawerRow}>
            <TouchableOpacity
              onPress={() => setSelectedAudio(null)}
              style={[styles.chipBtn, !selectedAudio && styles.chipBtnActive]}
            >
              <X size={14} color="#FFFFFF" />
              <Text style={styles.chipText}>No Audio</Text>
            </TouchableOpacity>
            {SUGGESTED_AUDIO.map((a) => {
              const active = selectedAudio?.id === a.id;
              return (
                <TouchableOpacity
                  key={a.id}
                  onPress={() => setSelectedAudio(a)}
                  style={[styles.chipBtn, active && styles.chipBtnActive]}
                >
                  <Music size={14} color="#FFFFFF" />
                  <Text style={styles.chipText}>{a.title} · {a.artist}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : activeTool === 'text' ? (
          <View style={styles.inputDrawer}>
            <TextInput
              value={overlayText}
              onChangeText={setOverlayText}
              placeholder="Add text on your post..."
              placeholderTextColor="#9CA3AF"
              style={styles.drawerInput}
            />
            <View style={{ flexDirection: 'row', gap: fx(8) }}>
              {['#FFFFFF', '#FF3B5C', '#EAFF00', '#5F03FF'].map((c) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setTextColor(c)}
                  style={[
                    styles.colorDot,
                    { backgroundColor: c },
                    textColor === c && { borderWidth: 2, borderColor: '#FFFFFF' },
                  ]}
                />
              ))}
            </View>
          </View>
        ) : activeTool === 'overlay' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.drawerRow}>
            <TouchableOpacity onPress={() => setSticker(null)} style={[styles.chipBtn, !sticker && styles.chipBtnActive]}>
              <Text style={styles.chipText}>None</Text>
            </TouchableOpacity>
            {OVERLAY_BADGES.map((b) => (
              <TouchableOpacity
                key={b}
                onPress={() => setSticker(b)}
                style={[styles.chipBtn, sticker === b && styles.chipBtnActive]}
              >
                <Text style={styles.chipText}>{b}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : activeTool === 'edit' ? (
          <View style={styles.inputDrawer}>
            <TextInput
              value={caption}
              onChangeText={setCaption}
              placeholder={`Write a caption for your ${modeLabel.toLowerCase()}...`}
              placeholderTextColor="#9CA3AF"
              style={styles.drawerInput}
            />
            <TouchableOpacity
              onPress={() => setBrightnessDim((d) => (d >= 0.4 ? 0 : Number((d + 0.15).toFixed(2))))}
              style={styles.chipBtn}
            >
              <SlidersHorizontal size={14} color="#FFFFFF" />
              <Text style={styles.chipText}>Dim: {Math.round(brightnessDim * 100)}%</Text>
            </TouchableOpacity>
          </View>
        ) : activeTool === 'ratio' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.drawerRow}>
            {RATIOS.map((r, i) => (
              <TouchableOpacity
                key={r.id}
                onPress={() => setRatioIdx(i)}
                style={[styles.chipBtn, ratioIdx === i && styles.chipBtnActive]}
              >
                <Maximize2 size={14} color="#FFFFFF" />
                <Text style={styles.chipText}>{r.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : null}

        {/* 6 Tool Buttons */}
        <View style={styles.toolRow}>
          {tools.map((t) => {
            const active = activeTool === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                activeOpacity={0.8}
                onPress={() => setActiveTool((cur) => (cur === t.key ? 'none' : t.key))}
                style={[styles.toolBtn, active && styles.toolBtnActive]}
              >
                {t.icon}
                <Text style={styles.toolLabel}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Bottom Thumb + Add + Next Button */}
        <View style={styles.bottomBar}>
          <View style={styles.bottomLeft}>
            <Image source={previewSource} style={styles.bottomThumb} contentFit="cover" />
            <TouchableOpacity activeOpacity={0.8} onPress={onPickAnother} style={styles.addMoreBtn} accessibilityLabel="Add another photo">
              <Plus size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            disabled={publishing}
            onPress={() =>
              onPublish({
                caption: caption.trim(),
                filterId: selectedFilter.id,
                audioLabel: selectedAudio ? `${selectedAudio.title} · ${selectedAudio.artist}` : null,
                overlayText: overlayText.trim(),
                sticker,
                ratio: ratio.label,
              })
            }
            style={styles.nextBtn}
          >
            {publishing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.nextBtnText}>Next</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0B0D14',
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: fx(14),
  },
  backBtn: {
    width: fx(36),
    height: fx(36),
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(8),
    backgroundColor: '#1F2433',
    paddingHorizontal: fx(14),
    paddingVertical: fx(9),
    borderRadius: fx(14),
    maxWidth: fx(240),
  },
  audioPillText: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(13),
    color: '#FFFFFF',
    flexShrink: 1,
  },
  suggestedHint: {
    textAlign: 'center',
    fontFamily: infliqFonts.regular,
    fontSize: fx(11),
    color: '#9CA3AF',
    marginTop: fx(4),
  },
  previewArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: fx(16),
    paddingVertical: fx(10),
  },
  previewFrame: {
    width: '100%',
    maxHeight: '100%',
    borderRadius: fx(18),
    overflow: 'hidden',
    backgroundColor: '#161B2E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textOverlayWrap: {
    position: 'absolute',
    paddingHorizontal: fx(14),
    paddingVertical: fx(6),
    borderRadius: fx(10),
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  textOverlay: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(20),
    textAlign: 'center',
  },
  stickerBadge: {
    position: 'absolute',
    bottom: fx(14),
    left: fx(14),
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: fx(12),
    paddingVertical: fx(6),
    borderRadius: fx(14),
  },
  stickerText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(13),
    color: '#FFFFFF',
  },
  drawerRow: {
    paddingHorizontal: fx(14),
    paddingVertical: fx(8),
    gap: fx(10),
    alignItems: 'center',
  },
  filterItem: {
    alignItems: 'center',
    gap: fx(4),
  },
  filterThumb: {
    width: fx(56),
    height: fx(56),
    borderRadius: fx(10),
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  filterThumbActive: {
    borderColor: '#5F03FF',
  },
  filterLabel: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(11),
    color: '#D1D5DB',
  },
  chipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(6),
    backgroundColor: '#1F2433',
    paddingHorizontal: fx(12),
    paddingVertical: fx(8),
    borderRadius: fx(16),
    borderWidth: 1,
    borderColor: 'transparent',
  },
  chipBtnActive: {
    backgroundColor: '#5F03FF',
    borderColor: '#8B5CF6',
  },
  chipText: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(12),
    color: '#FFFFFF',
  },
  inputDrawer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: fx(14),
    paddingVertical: fx(8),
    gap: fx(10),
  },
  drawerInput: {
    flex: 1,
    backgroundColor: '#1F2433',
    color: '#FFFFFF',
    borderRadius: fx(12),
    paddingHorizontal: fx(12),
    paddingVertical: fx(9),
    fontFamily: infliqFonts.regular,
    fontSize: fx(13),
  },
  colorDot: {
    width: fx(24),
    height: fx(24),
    borderRadius: fx(12),
  },
  toolRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: fx(14),
    paddingVertical: fx(8),
    gap: fx(6),
  },
  toolBtn: {
    flex: 1,
    backgroundColor: '#1F2433',
    borderRadius: fx(12),
    paddingVertical: fx(10),
    alignItems: 'center',
    gap: fx(4),
  },
  toolBtnActive: {
    backgroundColor: '#5F03FF',
  },
  toolLabel: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(11),
    color: '#FFFFFF',
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: fx(16),
    paddingTop: fx(6),
  },
  bottomLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(10),
  },
  bottomThumb: {
    width: fx(44),
    height: fx(44),
    borderRadius: fx(10),
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  addMoreBtn: {
    width: fx(44),
    height: fx(44),
    borderRadius: fx(10),
    backgroundColor: '#1F2433',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtn: {
    backgroundColor: '#5F03FF',
    paddingHorizontal: fx(24),
    paddingVertical: fx(11),
    borderRadius: fx(22),
    minWidth: fx(86),
    alignItems: 'center',
  },
  nextBtnText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(14),
    color: '#FFFFFF',
  },
});

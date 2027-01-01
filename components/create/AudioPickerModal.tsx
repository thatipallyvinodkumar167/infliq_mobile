import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, ListFilter, Music, Search, TrendingUp, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { infliqFonts } from '../../theme';

export interface AudioTrack {
  id: string;
  title: string;
  artist: string;
  plays: string;
  duration: string;
  durationSec: number;
  category: 'Trending' | 'Chill' | 'Upbeat';
  colors: [string, string];
  startSec?: number;
}

export const AUDIO_TRACKS: AudioTrack[] = [
  {
    id: 'a1',
    title: 'Echoes of Tomorrow',
    artist: 'Melody Maker',
    plays: '120k',
    duration: '1:30',
    durationSec: 90,
    category: 'Trending',
    colors: ['#D1D5DB', '#6B7280'],
  },
  {
    id: 'a2',
    title: 'Whispers in the Wind',
    artist: 'Harmony Weaver',
    plays: '120k',
    duration: '1:30',
    durationSec: 90,
    category: 'Trending',
    colors: ['#F97316', '#312E81'],
  },
  {
    id: 'a3',
    title: 'Chasing Stars',
    artist: 'Sound Sculptor',
    plays: '120k',
    duration: '1:30',
    durationSec: 90,
    category: 'Upbeat',
    colors: ['#374151', '#111827'],
  },
  {
    id: 'a4',
    title: 'Dreamcatcher',
    artist: 'Tune Creator',
    plays: '120k',
    duration: '1:30',
    durationSec: 90,
    category: 'Chill',
    colors: ['#4B5563', '#1F2937'],
  },
  {
    id: 'a5',
    title: 'Rhythms of the Night',
    artist: 'Vibe Artist',
    plays: '120k',
    duration: '1:30',
    durationSec: 90,
    category: 'Trending',
    colors: ['#7C3AED', '#1E1B4B'],
  },
  {
    id: 'a6',
    title: 'Serenade of the Sea',
    artist: 'Lyricist',
    plays: '120k',
    duration: '1:30',
    durationSec: 90,
    category: 'Chill',
    colors: ['#FB7185', '#FBCFE8'],
  },
  {
    id: 'a7',
    title: 'Melody of the Moon',
    artist: 'Composer',
    plays: '120k',
    duration: '1:30',
    durationSec: 90,
    category: 'Trending',
    colors: ['#EF4444', '#0F172A'],
  },
  {
    id: 'a8',
    title: 'Symphony of Dreams',
    artist: 'Artist',
    plays: '120k',
    duration: '1:30',
    durationSec: 90,
    category: 'Chill',
    colors: ['#94A3B8', '#E2E8F0'],
  },
  {
    id: 'a9',
    title: 'Echoes of the Past',
    artist: 'Songsmith',
    plays: '120k',
    duration: '1:30',
    durationSec: 90,
    category: 'Upbeat',
    colors: ['#0284C7', '#0F172A'],
  },
  {
    id: 'a10',
    title: 'Voices of the Heart',
    artist: 'Music Maker',
    plays: '120k',
    duration: '1:30',
    durationSec: 90,
    category: 'Trending',
    colors: ['#38BDF8', '#1E293B'],
  },
];

const WAVE_BARS = [
  14, 22, 30, 18, 26, 36, 20, 14, 28, 34, 24, 16, 32, 38, 26, 18,
  24, 30, 20, 14, 28, 36, 32, 22, 16, 26, 34, 28, 18, 24, 36, 30,
  20, 16, 28, 34, 24, 18, 26, 32, 22, 16, 24, 28, 20, 14,
];

const FILTER_MODES: Array<'All' | 'Trending' | 'Chill' | 'Upbeat'> = ['All', 'Trending', 'Chill', 'Upbeat'];

function barColor(index: number, total: number): string {
  const ratio = index / Math.max(1, total - 1);
  if (ratio < 0.72) return '#6D28D9';
  if (ratio < 0.85) return '#A855F7';
  return '#EAB308';
}

function formatSec(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

interface Props {
  visible: boolean;
  initialTrack: AudioTrack | null;
  onClose: () => void;
  onConfirm: (track: AudioTrack | null) => void;
}

export function AudioPickerModal({ visible, initialTrack, onClose, onConfirm }: Props) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [filterIdx, setFilterIdx] = useState(0);
  const [draftTrack, setDraftTrack] = useState<AudioTrack | null>(initialTrack);
  const [trimRatio, setTrimRatio] = useState(0.08);
  const waveWidthRef = useRef(1);
  const trimRatioRef = useRef(trimRatio);
  trimRatioRef.current = trimRatio;

  useEffect(() => {
    if (visible) {
      setDraftTrack(initialTrack);
      setQuery('');
      setFilterIdx(0);
      if (initialTrack?.startSec && initialTrack.durationSec > 0) {
        setTrimRatio(Math.max(0, Math.min(0.88, initialTrack.startSec / initialTrack.durationSec)));
      } else {
        setTrimRatio(0.08);
      }
    }
  }, [visible, initialTrack]);

  const activeCategory = FILTER_MODES[filterIdx];

  const filteredTracks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return AUDIO_TRACKS.filter((t) => {
      if (activeCategory !== 'All' && t.category !== activeCategory) return false;
      if (!q) return true;
      return t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q);
    });
  }, [query, activeCategory]);

  const startRatioRef = useRef(0.08);
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          startRatioRef.current = trimRatioRef.current;
        },
        onPanResponderMove: (_, g) => {
          const w = Math.max(1, waveWidthRef.current);
          const next = Math.max(0, Math.min(0.88, startRatioRef.current + g.dx / w));
          setTrimRatio(next);
        },
      }),
    [],
  );

  const selectedStartSec = draftTrack ? Math.round(trimRatio * draftTrack.durationSec) : 0;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={{ height: Math.max(insets.top + 16, 44) }} onPress={onClose} />

        {/* Light Gray Audio Selection Sheet */}
        <View style={styles.sheet}>
          <View style={styles.handle} />

          {/* Search Bar */}
          <View style={styles.searchRow}>
            <Search size={18} color="#667085" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search"
              placeholderTextColor="#9CA3AF"
              style={styles.searchInput}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel="Clear search">
                <X size={16} color="#667085" />
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => setFilterIdx((i) => (i + 1) % FILTER_MODES.length)}
              hitSlop={8}
              accessibilityLabel="Filter audio"
              style={styles.filterBtn}
            >
              <ListFilter size={18} color={activeCategory === 'All' ? '#101828' : '#5F03FF'} />
            </Pressable>
          </View>

          {/* Trending / Category Header */}
          <View style={styles.sectionHeader}>
            <TrendingUp size={17} color="#101828" />
            <Text style={styles.sectionTitle}>
              {activeCategory === 'All' ? 'Trending' : activeCategory}
            </Text>
          </View>

          {/* Track List */}
          <FlatList
            data={filteredTracks}
            keyExtractor={(t) => t.id}
            showsVerticalScrollIndicator
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingHorizontal: 18,
              paddingBottom: draftTrack ? 210 : Math.max(insets.bottom, 20) + 16,
            }}
            ListEmptyComponent={
              <View style={{ paddingVertical: 40, alignItems: 'center' }}>
                <Text style={{ fontFamily: infliqFonts.medium, fontSize: 14, color: '#667085' }}>
                  No audio tracks found
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const isSelected = draftTrack?.id === item.id;
              return (
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    setDraftTrack(item);
                    setTrimRatio(0.08);
                  }}
                  style={styles.trackRow}
                >
                  {isSelected ? (
                    <View style={styles.selectedNote}>
                      <Music size={17} color="#5F03FF" />
                    </View>
                  ) : null}
                  <LinearGradient colors={item.colors} style={styles.albumArt} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.trackTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.trackSub} numberOfLines={1}>
                      {item.artist} | {item.plays} | {item.duration}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            }}
          />

          {/* Dark Audio Trimmer Sheet (shown when a track is selected) */}
          {draftTrack ? (
            <View style={[styles.trimmerSheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
              {/* Floating Circular Album Art */}
              <View style={styles.floatingArtWrap}>
                <LinearGradient colors={draftTrack.colors} style={styles.floatingArt}>
                  <Music size={20} color="rgba(255,255,255,0.85)" />
                </LinearGradient>
              </View>

              <Text style={styles.trimmerTime}>
                {draftTrack.title} · {formatSec(selectedStartSec)} – {formatSec(Math.min(draftTrack.durationSec, selectedStartSec + 30))}
              </Text>

              {/* Colorful Waveform + Draggable White Clip Window */}
              <Pressable
                onLayout={(e) => {
                  waveWidthRef.current = Math.max(1, e.nativeEvent.layout.width);
                }}
                onPress={(e) => {
                  const w = Math.max(1, waveWidthRef.current);
                  const next = Math.max(0, Math.min(0.88, e.nativeEvent.locationX / w));
                  setTrimRatio(next);
                }}
                style={styles.waveformWrap}
              >
                <View style={styles.waveformBars}>
                  {WAVE_BARS.map((h, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.waveBar,
                        {
                          height: h,
                          backgroundColor: barColor(idx, WAVE_BARS.length),
                        },
                      ]}
                    />
                  ))}
                </View>

                <View
                  {...panResponder.panHandlers}
                  style={[
                    styles.trimWindow,
                    { left: `${Math.round(trimRatio * 100)}%` },
                  ]}
                />
              </Pressable>

              {/* Cancel (X) & Confirm (Check) Buttons */}
              <View style={styles.trimActions}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    onConfirm(null);
                    onClose();
                  }}
                  accessibilityLabel="Remove audio"
                  style={styles.trimCircleBtn}
                >
                  <X size={20} color="#FFFFFF" />
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    onConfirm({ ...draftTrack, startSec: selectedStartSec });
                    onClose();
                  }}
                  accessibilityLabel="Confirm audio"
                  style={styles.trimCircleBtn}
                >
                  <Check size={20} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#000000',
  },
  sheet: {
    flex: 1,
    backgroundColor: '#E5E5E7',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  handle: {
    alignSelf: 'center',
    width: 46,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#8E8E93',
    marginTop: 12,
    marginBottom: 14,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 18,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
  },
  searchInput: {
    flex: 1,
    fontFamily: infliqFonts.regular,
    fontSize: 15,
    color: '#101828',
  },
  filterBtn: {
    padding: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 10,
  },
  sectionTitle: {
    fontFamily: infliqFonts.semiBold,
    fontSize: 15,
    color: '#101828',
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  selectedNote: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  albumArt: {
    width: 48,
    height: 48,
    borderRadius: 8,
  },
  trackTitle: {
    fontFamily: infliqFonts.semiBold,
    fontSize: 14.5,
    color: '#101828',
  },
  trackSub: {
    fontFamily: infliqFonts.regular,
    fontSize: 12,
    color: '#4B5563',
    marginTop: 2,
  },
  trimmerSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#111114',
    paddingTop: 34,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  floatingArtWrap: {
    position: 'absolute',
    top: -28,
    alignSelf: 'center',
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#111114',
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingArt: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trimmerTime: {
    fontFamily: infliqFonts.medium,
    fontSize: 12,
    color: 'rgba(255,255,255,0.72)',
    marginBottom: 10,
  },
  waveformWrap: {
    width: '100%',
    height: 48,
    justifyContent: 'center',
    marginBottom: 16,
  },
  waveformBars: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  waveBar: {
    width: 3,
    borderRadius: 1.5,
  },
  trimWindow: {
    position: 'absolute',
    top: 2,
    width: 30,
    height: 44,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  trimActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  trimCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#27272A',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

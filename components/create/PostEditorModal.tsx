import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { pickMediaSafely } from '../../services/media/uploadService';
import {
  Bookmark,
  ChevronLeft,
  Eye,
  Hash,
  Heart,
  Image as ImageIcon,
  MapPin,
  Maximize2,
  MessageCircle,
  Music,
  Plus,
  RotateCcw,
  RotateCw,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Users,
  X,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Video as ExpoVideo } from '../media/ExpoVideo';
import { AUDIO_TRACKS, AudioPickerModal, type AudioTrack } from './AudioPickerModal';
import { DraggableTextOverlay, type TextOverlayItem } from './DraggableTextOverlay';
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

const OVERLAY_BADGES = ['🔥 Trending', '✨ INFLIQ', '📍 Hyderabad', '🎵 Vibes', '💜 Creator'];
const RATIOS: { id: string; label: string; aspect: number }[] = [
  { id: '1:1', label: '1:1', aspect: 1 },
  { id: '4:5', label: '4:5', aspect: 4 / 5 },
  { id: '16:9', label: '16:9', aspect: 16 / 9 },
  { id: '9:16', label: '9:16', aspect: 9 / 16 },
];

export interface PostPublishOptions {
  caption: string;
  hashtags: string[];
  location: string;
  taggedPeople: string[];
  altText: string;
  visibility: 'public' | 'followers' | 'private';
  hideLikeCount: boolean;
  hideShareCount: boolean;
  commentsDisabled: boolean;
  allowSharing: boolean;
  allowRemix: boolean;
  coverUri: string | null;
  filterId: string;
  audioLabel: string | null;
  overlayText: string;
  textOverlays?: TextOverlayItem[];
  sticker: string | null;
  ratio: string;
}

interface Props {
  visible: boolean;
  previewSource: number | { uri: string };
  isVideo?: boolean;
  /** Every photo and video in the post, when several were chosen. */
  items?: { id: string; uri: string; type?: string }[];
  activeItemId?: string;
  onShowItem?: (id: string) => void;
  modeLabel: string;
  publishing: boolean;
  savingDraft?: boolean;
  uploadProgress?: number;
  uploadWaiting?: boolean;
  onCancelUpload?: () => void;
  onBack: () => void;
  onPickAnother: () => void;
  onSaveDraft?: (opts: PostPublishOptions) => void;
  onPublish: (opts: PostPublishOptions) => void;
}

export function PostEditorModal({
  visible,
  previewSource,
  isVideo,
  items,
  activeItemId,
  onShowItem,
  modeLabel,
  publishing,
  savingDraft = false,
  uploadProgress = 0,
  uploadWaiting = false,
  onCancelUpload,
  onBack,
  onPickAnother,
  onSaveDraft,
  onPublish,
}: Props) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<'edit' | 'details' | 'preview'>('edit');
  const [activeTool, setActiveTool] = useState<EditorTab>('filter');
  const [selectedAudio, setSelectedAudio] = useState<AudioTrack | null>(AUDIO_TRACKS[0]);
  const [audioPickerOpen, setAudioPickerOpen] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<PostFilterPreset>(FILTER_PRESETS[0]);
  const [textOverlays, setTextOverlays] = useState<TextOverlayItem[]>([]);
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [previewCanvasSize, setPreviewCanvasSize] = useState({ width: 0, height: 0 });
  const [draggingText, setDraggingText] = useState(false);
  const [textInTrash, setTextInTrash] = useState(false);
  const textInputRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const [sticker, setSticker] = useState<string | null>(null);
  const [brightnessDim, setBrightnessDim] = useState(0); // 0 to 0.45
  const [ratioIdx, setRatioIdx] = useState(0);
  const [caption, setCaption] = useState('');
  const [hashtagsRaw, setHashtagsRaw] = useState('');
  const [location, setLocation] = useState('');
  const [taggedRaw, setTaggedRaw] = useState('');
  const [altText, setAltText] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'followers' | 'private'>('public');
  const [hideLikeCount, setHideLikeCount] = useState(false);
  const [hideShareCount, setHideShareCount] = useState(false);
  const [commentsDisabled, setCommentsDisabled] = useState(false);
  const [allowSharing, setAllowSharing] = useState(true);
  const [allowRemix, setAllowRemix] = useState(true);
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [acceptedRules, setAcceptedRules] = useState(false);
  const editorRouter = useRouter();

  const supportsPrePublish = modeLabel === 'POST' || modeLabel === 'VIDEO' || modeLabel === 'SHORT';

  useEffect(() => {
    if (!visible) setStep('edit');
  }, [visible]);

  useEffect(() => {
    AsyncStorage.getItem('infliq_posting_rules_accepted')
      .then((val) => {
        if (val === 'true') setAcceptedRules(true);
      })
      .catch(() => {});
  }, []);

  const toggleAcceptedRules = () => {
    const next = !acceptedRules;
    setAcceptedRules(next);
    AsyncStorage.setItem('infliq_posting_rules_accepted', next ? 'true' : 'false').catch(() => {});
  };

  const handlePublishPress = () => {
    if (!acceptedRules) {
      Alert.alert(
        'Accept Content Rules',
        'Please agree to INFLIQ Terms & Community Content Rules before publishing.',
      );
      return;
    }
    onPublish(buildPublishOpts());
  };

  const buildPublishOpts = (): PostPublishOptions => ({
    caption: caption.trim(),
    hashtags: hashtagsRaw
      .split(/[\s,]+/)
      .map((t) => t.replace(/^#/, '').trim())
      .filter(Boolean),
    location: location.trim(),
    taggedPeople: taggedRaw
      .split(/[\s,]+/)
      .map((t) => t.replace(/^@/, '').trim())
      .filter(Boolean),
    altText: altText.trim(),
    visibility,
    hideLikeCount,
    hideShareCount,
    commentsDisabled,
    allowSharing,
    allowRemix,
    coverUri,
    filterId: selectedFilter.id,
    audioLabel: selectedAudio ? `${selectedAudio.title} · ${selectedAudio.artist}` : null,
    overlayText: textOverlays.map((t) => t.text.trim()).filter(Boolean).join(' '),
    textOverlays: textOverlays.filter((t) => t.text.trim().length > 0),
    sticker,
    ratio: ratio.label,
  });

  const activeTextOverlay = textOverlays.find((t) => t.id === selectedTextId) || null;

  const updateTextOverlay = (id: string, patch: Partial<TextOverlayItem>) => {
    setTextOverlays((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const addNewTextOverlay = (initialText = '') => {
    const id = `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const next: TextOverlayItem = {
      id,
      text: initialText,
      color: '#FFFFFF',
      bgColor: 'rgba(0,0,0,0.45)',
      fontFamily: infliqFonts.bold,
      fontSize: 20,
      align: 'center',
      xRatio: 0.5,
      yRatio: 0.5,
      scale: 1,
      rotation: 0,
    };
    setTextOverlays((prev) => [...prev, next]);
    setSelectedTextId(id);
    return id;
  };

  const deleteTextOverlay = (id: string) => {
    setTextOverlays((prev) => prev.filter((t) => t.id !== id));
    setSelectedTextId((cur) => (cur === id ? null : cur));
  };

  const pickCoverImage = async () => {
    const res = await pickMediaSafely({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (res.status === 'ok' && res.asset?.uri) {
      setCoverUri(res.asset.uri);
    }
  };

  const ratio = RATIOS[ratioIdx] ?? RATIOS[0];

  const tools: { key: EditorTab; label: string; icon: React.ReactNode }[] = [
    { key: 'audio', label: 'Audio', icon: <Music size={18} color="#FFFFFF" /> },
    { key: 'text', label: 'Text', icon: <Type size={18} color="#FFFFFF" /> },
    { key: 'overlay', label: 'Overlay', icon: <ImageIcon size={18} color="#FFFFFF" /> },
    { key: 'filter', label: 'Filter', icon: <Sparkles size={18} color="#FFFFFF" /> },
    { key: 'edit', label: 'Edit', icon: <SlidersHorizontal size={18} color="#FFFFFF" /> },
    { key: 'ratio', label: 'Ratio', icon: <Maximize2 size={18} color="#FFFFFF" /> },
  ];

  if (step === 'details') {
    const screenTitle =
      modeLabel === 'VIDEO' ? 'New Vision Video' : modeLabel === 'SHORT' ? 'New Short' : 'New Post';
    return (
      <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setStep('edit')}>
        <StatusBar barStyle="dark-content" />
        <KeyboardAvoidingView
          style={{ flex: 1, backgroundColor: '#FFFFFF', paddingTop: Math.max(insets.top, fx(16)) }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.detailsHeader}>
            <TouchableOpacity onPress={() => setStep('edit')} hitSlop={10} style={{ padding: fx(4) }}>
              <ChevronLeft size={24} color="#101828" />
            </TouchableOpacity>
            <Text style={styles.detailsTitle}>{screenTitle}</Text>
            <TouchableOpacity onPress={() => setStep('preview')} style={styles.previewPill}>
              <Eye size={14} color="#5F03FF" />
              <Text style={styles.previewPillText}>Preview</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: fx(16), paddingBottom: fx(32), gap: fx(14) }} keyboardShouldPersistTaps="handled">
            {/* Media Thumb + Caption */}
            <View style={styles.captionRow}>
              <View style={styles.detailsThumb}>
                {coverUri ? (
                  <Image source={{ uri: coverUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                ) : isVideo && typeof previewSource === 'object' && 'uri' in previewSource ? (
                  <ExpoVideo source={previewSource} style={StyleSheet.absoluteFill} resizeMode="cover" shouldPlay={false} isMuted />
                ) : (
                  <Image source={previewSource} style={StyleSheet.absoluteFill} contentFit="cover" />
                )}
                {items && items.length > 1 ? (
                  <View style={styles.countBadge}>
                    <Text style={styles.countText}>{items.length}</Text>
                  </View>
                ) : null}
              </View>
              <TextInput
                value={caption}
                onChangeText={setCaption}
                placeholder="Write a caption..."
                placeholderTextColor="#667085"
                multiline
                style={styles.detailsCaptionInput}
              />
            </View>

            {modeLabel === 'VIDEO' || modeLabel === 'SHORT' ? (
              <TouchableOpacity onPress={pickCoverImage} style={styles.metaInputRow}>
                <ImageIcon size={18} color="#5F03FF" />
                <Text style={{ flex: 1, fontFamily: infliqFonts.medium, fontSize: fx(14), color: '#101828' }}>
                  {coverUri ? 'Cover image selected (Tap to change)' : 'Select cover / thumbnail image'}
                </Text>
              </TouchableOpacity>
            ) : null}

            <View style={styles.metaInputRow}>
              <Hash size={18} color="#667085" />
              <TextInput
                value={hashtagsRaw}
                onChangeText={setHashtagsRaw}
                placeholder="Add hashtags (e.g. #infliq #trending)"
                placeholderTextColor="#667085"
                style={styles.metaTextInput}
              />
            </View>

            <View style={styles.metaInputRow}>
              <Users size={18} color="#667085" />
              <TextInput
                value={taggedRaw}
                onChangeText={setTaggedRaw}
                placeholder="Tag people (e.g. @naresh, @vamsi)"
                placeholderTextColor="#667085"
                style={styles.metaTextInput}
              />
            </View>

            <View style={styles.metaInputRow}>
              <MapPin size={18} color="#667085" />
              <TextInput
                value={location}
                onChangeText={setLocation}
                placeholder="Add location"
                placeholderTextColor="#667085"
                style={styles.metaTextInput}
              />
            </View>

            {modeLabel !== 'SHORT' ? (
              <View style={styles.metaInputRow}>
                <Type size={18} color="#667085" />
                <TextInput
                  value={altText}
                  onChangeText={setAltText}
                  placeholder="Accessibility / Alt text (optional)"
                  placeholderTextColor="#667085"
                  style={styles.metaTextInput}
                />
              </View>
            ) : null}

            {/* Audience */}
            <Text style={styles.sectionLabel}>Audience & Visibility</Text>
            <View style={{ flexDirection: 'row', gap: fx(8) }}>
              {(
                [
                  { k: 'public', label: 'Public' },
                  { k: 'followers', label: 'Followers' },
                  { k: 'private', label: 'Only Me' },
                ] as const
              ).map((opt) => (
                <TouchableOpacity
                  key={opt.k}
                  onPress={() => setVisibility(opt.k)}
                  style={[styles.visChip, visibility === opt.k && styles.visChipActive]}
                >
                  <Text style={[styles.visChipText, visibility === opt.k && styles.visChipTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Advanced Settings */}
            <Text style={styles.sectionLabel}>Advanced Settings</Text>
            <View style={styles.toggleCard}>
              <SettingToggle label="Hide like count" value={hideLikeCount} onChange={setHideLikeCount} />
              <SettingToggle label="Hide share count" value={hideShareCount} onChange={setHideShareCount} />
              <SettingToggle label="Turn off commenting" value={commentsDisabled} onChange={setCommentsDisabled} />
              <SettingToggle label="Allow sharing" value={allowSharing} onChange={setAllowSharing} />
              <SettingToggle label="Allow remixing" value={allowRemix} onChange={setAllowRemix} last />
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: fx(10), marginTop: fx(14), paddingHorizontal: fx(2) }}>
              <TouchableOpacity
                onPress={toggleAcceptedRules}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: acceptedRules }}
                style={{
                  width: fx(20),
                  height: fx(20),
                  borderRadius: fx(6),
                  borderWidth: 1.5,
                  borderColor: acceptedRules ? '#5F03FF' : '#98A2B3',
                  backgroundColor: acceptedRules ? '#5F03FF' : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: fx(2),
                }}
              >
                {acceptedRules ? <Text style={{ color: '#FFFFFF', fontSize: fx(12), fontWeight: '700' }}>✓</Text> : null}
              </TouchableOpacity>
              <Text style={{ flex: 1, fontFamily: infliqFonts.regular, fontSize: fx(12.5), lineHeight: fx(18), color: '#667085' }}>
                I confirm my content follows INFLIQ{' '}
                <Text
                  onPress={() => editorRouter.push('/settings/terms' as never)}
                  style={{ color: '#5F03FF', fontFamily: infliqFonts.semiBold, textDecorationLine: 'underline' }}
                >
                  Terms & Community Content Rules
                </Text>
                .
              </Text>
            </View>
          </ScrollView>

          <View style={[styles.detailsFooter, { paddingBottom: Math.max(insets.bottom, fx(12)) }]}>
            {onSaveDraft ? (
              <TouchableOpacity
                disabled={savingDraft || publishing}
                onPress={() => onSaveDraft(buildPublishOpts())}
                style={styles.draftBtn}
              >
                {savingDraft ? (
                  <ActivityIndicator size="small" color="#101828" />
                ) : (
                  <Text style={styles.draftBtnText}>Save Draft</Text>
                )}
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              disabled={publishing || savingDraft}
              onPress={handlePublishPress}
              style={[styles.publishBtn, publishing && { opacity: 0.7 }]}
            >
              {publishing ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(8) }}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Text style={styles.publishBtnText}>
                    {uploadWaiting ? 'Waiting...' : uploadProgress > 0 ? `${Math.round(uploadProgress * 100)}%` : 'Uploading...'}
                  </Text>
                </View>
              ) : (
                <Text style={styles.publishBtnText}>
                  {modeLabel === 'VIDEO' ? 'Publish to Vision' : modeLabel === 'SHORT' ? 'Publish Short' : 'Publish'}
                </Text>
              )}
            </TouchableOpacity>
            {publishing && onCancelUpload ? (
              <TouchableOpacity onPress={onCancelUpload} style={[styles.draftBtn, { flex: 0, paddingHorizontal: fx(14) }]}>
                <Text style={[styles.draftBtnText, { color: '#DC2626' }]}>Cancel</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  }

  if (step === 'preview') {
    const opts = buildPublishOpts();
    return (
      <Modal visible={visible} animationType="fade" presentationStyle="fullScreen" onRequestClose={() => setStep('details')}>
        <StatusBar barStyle="dark-content" />
        <View style={{ flex: 1, backgroundColor: '#FFFFFF', paddingTop: Math.max(insets.top, fx(16)) }}>
          <View style={styles.detailsHeader}>
            <TouchableOpacity onPress={() => setStep('details')} hitSlop={10} style={{ padding: fx(4) }}>
              <ChevronLeft size={24} color="#101828" />
            </TouchableOpacity>
            <Text style={styles.detailsTitle}>Preview</Text>
            <View style={{ width: fx(32) }} />
          </View>
          <ScrollView contentContainerStyle={{ padding: fx(16), gap: fx(12) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View>
                <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(14), color: '#101828' }}>You</Text>
                {opts.location ? (
                  <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(12), color: '#667085' }}>{opts.location}</Text>
                ) : null}
              </View>
              <View style={styles.previewPill}>
                <Text style={styles.previewPillText}>{opts.visibility.toUpperCase()}</Text>
              </View>
            </View>
            <View
              onLayout={(e) => {
                const { width: w, height: h } = e.nativeEvent.layout;
                if (w > 0 && h > 0) setPreviewCanvasSize({ width: w, height: h });
              }}
              style={{ width: '100%', aspectRatio: ratio.aspect, borderRadius: fx(16), overflow: 'hidden', backgroundColor: '#000' }}
            >
              {opts.coverUri ? (
                <Image source={{ uri: opts.coverUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
              ) : visible && step === 'preview' && isVideo && typeof previewSource === 'object' && 'uri' in previewSource ? (
                <ExpoVideo key={`prev-${previewSource.uri}`} source={previewSource} style={StyleSheet.absoluteFill} resizeMode="contain" shouldPlay={visible && step === 'preview'} isLooping isMuted={false} />
              ) : (
                <Image source={previewSource} style={StyleSheet.absoluteFill} contentFit="cover" />
              )}
              {previewCanvasSize.width > 0 &&
                textOverlays
                  .filter((t) => t.text.trim().length > 0)
                  .map((t) => (
                    <View
                      key={`prev-txt-${t.id}`}
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        width: 240,
                        left: t.xRatio * previewCanvasSize.width,
                        top: t.yRatio * previewCanvasSize.height,
                        alignItems: 'center',
                        justifyContent: 'center',
                        transform: [
                          { translateX: -120 },
                          { translateY: -22 },
                          { scale: t.scale },
                          { rotate: `${t.rotation}deg` },
                        ],
                      }}
                    >
                      <View style={{ paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10, maxWidth: 230, backgroundColor: t.bgColor }}>
                        <Text
                          style={{
                            color: t.color,
                            fontFamily: t.fontFamily,
                            fontSize: t.fontSize,
                            textAlign: t.align,
                            textShadowColor: 'rgba(0,0,0,0.45)',
                            textShadowOffset: { width: 0, height: 1 },
                            textShadowRadius: 3,
                          }}
                        >
                          {t.text}
                        </Text>
                      </View>
                    </View>
                  ))}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: fx(4) }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(16) }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(5) }}>
                  <Heart size={20} color="#101828" />
                  <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(13), color: '#101828' }}>
                    {opts.hideLikeCount ? 'Hidden' : '0'}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(5) }}>
                  <MessageCircle size={20} color="#101828" />
                  <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(13), color: '#101828' }}>
                    {opts.commentsDisabled ? 'Off' : '0'}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(5) }}>
                  <Share2 size={20} color="#101828" />
                  <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(13), color: '#101828' }}>
                    {opts.hideShareCount ? 'Hidden' : '0'}
                  </Text>
                </View>
              </View>
              <Bookmark size={20} color="#667085" />
            </View>
            {opts.caption ? (
              <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(14), color: '#101828' }}>{opts.caption}</Text>
            ) : null}
            {opts.hashtags.length > 0 ? (
              <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(13), color: '#5F03FF' }}>
                {opts.hashtags.map((h) => `#${h}`).join(' ')}
              </Text>
            ) : null}
          </ScrollView>
          <View style={[styles.detailsFooter, { paddingBottom: Math.max(insets.bottom, fx(12)) }]}>
            <TouchableOpacity onPress={() => setStep('details')} style={styles.draftBtn}>
              <Text style={styles.draftBtnText}>Edit Settings</Text>
            </TouchableOpacity>
            <TouchableOpacity disabled={publishing} onPress={() => onPublish(opts)} style={styles.publishBtn}>
              {publishing ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Text style={styles.publishBtnText}>Publish</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  }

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
            onPress={() => setAudioPickerOpen(true)}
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
          <View
            onLayout={(e) => {
              const { width: w, height: h } = e.nativeEvent.layout;
              if (w > 0 && h > 0) setCanvasSize({ width: w, height: h });
            }}
            style={[styles.previewFrame, { aspectRatio: ratio.aspect }]}
          >
            {visible && step === 'edit' && isVideo && typeof previewSource === 'object' && previewSource?.uri ? (
              <ExpoVideo
                key={`edit-${previewSource.uri}`}
                source={{ uri: previewSource.uri }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
                shouldPlay={visible && step === 'edit'}
                isLooping
                isMuted={false}
              />
            ) : (
              <Image source={previewSource} style={StyleSheet.absoluteFill} contentFit="cover" />
            )}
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
            {textOverlays.map((item) => (
              <DraggableTextOverlay
                key={item.id}
                item={item}
                canvasSize={canvasSize}
                selected={selectedTextId === item.id}
                onSelect={(id) => setSelectedTextId(id)}
                onDoubleTap={(id) => {
                  setSelectedTextId(id);
                  setActiveTool('text');
                  setTimeout(() => textInputRef.current?.focus(), 80);
                }}
                onChange={updateTextOverlay}
                onDragStateChange={(dragging, inTrash) => {
                  setDraggingText(dragging);
                  setTextInTrash(inTrash);
                }}
                onDelete={deleteTextOverlay}
              />
            ))}
            {draggingText ? (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  bottom: 12,
                  alignSelf: 'center',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  backgroundColor: textInTrash ? '#EF4444' : 'rgba(0,0,0,0.68)',
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 20,
                  zIndex: 25,
                }}
              >
                <Trash2 size={16} color="#FFFFFF" />
                <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: 12, color: '#FFFFFF' }}>
                  {textInTrash ? 'Release to delete' : 'Drag here to delete'}
                </Text>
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
            {AUDIO_TRACKS.map((a) => {
              const active = selectedAudio?.id === a.id;
              return (
                <TouchableOpacity
                  key={a.id}
                  onPress={() => setAudioPickerOpen(true)}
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
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(8), width: '100%' }}>
              <TextInput
                ref={textInputRef}
                value={activeTextOverlay?.text ?? ''}
                onChangeText={(val) => {
                  if (activeTextOverlay) {
                    updateTextOverlay(activeTextOverlay.id, { text: val });
                  } else if (val.length > 0) {
                    addNewTextOverlay(val);
                  }
                }}
                placeholder="Type text, then drag anywhere on media..."
                placeholderTextColor="#9CA3AF"
                style={[styles.drawerInput, { flex: 1 }]}
              />
              <TouchableOpacity
                onPress={() => {
                  addNewTextOverlay('Text');
                  setTimeout(() => textInputRef.current?.focus(), 60);
                }}
                style={[styles.chipBtn, styles.chipBtnActive, { height: fx(40) }]}
              >
                <Plus size={14} color="#FFFFFF" />
                <Text style={styles.chipText}>Add</Text>
              </TouchableOpacity>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: fx(8), alignItems: 'center' }}>
              {['#FFFFFF', '#FF3B5C', '#EAFF00', '#5F03FF', '#22C55E', '#101828'].map((c) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => {
                    if (activeTextOverlay) updateTextOverlay(activeTextOverlay.id, { color: c });
                  }}
                  style={[
                    styles.colorDot,
                    { backgroundColor: c },
                    activeTextOverlay?.color === c && { borderWidth: 2, borderColor: '#FFFFFF' },
                  ]}
                />
              ))}

              <TouchableOpacity
                onPress={() => {
                  if (!activeTextOverlay) return;
                  const bgs = ['rgba(0,0,0,0.45)', '#101828', '#5F03FF', '#FFFFFF', 'transparent'];
                  const idx = bgs.indexOf(activeTextOverlay.bgColor);
                  updateTextOverlay(activeTextOverlay.id, { bgColor: bgs[(idx + 1) % bgs.length] });
                }}
                style={styles.chipBtn}
              >
                <Text style={styles.chipText}>Bg</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  if (!activeTextOverlay) return;
                  const fonts = [infliqFonts.bold, infliqFonts.regular, 'serif', 'monospace'];
                  const idx = fonts.indexOf(activeTextOverlay.fontFamily);
                  updateTextOverlay(activeTextOverlay.id, { fontFamily: fonts[(idx + 1) % fonts.length] });
                }}
                style={styles.chipBtn}
              >
                <Text style={styles.chipText}>Font</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  if (!activeTextOverlay) return;
                  const aligns: Array<'left' | 'center' | 'right'> = ['center', 'left', 'right'];
                  const idx = aligns.indexOf(activeTextOverlay.align);
                  updateTextOverlay(activeTextOverlay.id, { align: aligns[(idx + 1) % aligns.length] });
                }}
                style={styles.chipBtn}
              >
                <Text style={styles.chipText}>Align</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  if (activeTextOverlay) {
                    updateTextOverlay(activeTextOverlay.id, {
                      fontSize: Math.max(12, activeTextOverlay.fontSize - 2),
                    });
                  }
                }}
                style={styles.chipBtn}
              >
                <Text style={styles.chipText}>A-</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  if (activeTextOverlay) {
                    updateTextOverlay(activeTextOverlay.id, {
                      fontSize: Math.min(44, activeTextOverlay.fontSize + 2),
                    });
                  }
                }}
                style={styles.chipBtn}
              >
                <Text style={styles.chipText}>A+</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  if (activeTextOverlay) {
                    updateTextOverlay(activeTextOverlay.id, { rotation: activeTextOverlay.rotation - 15 });
                  }
                }}
                style={styles.chipBtn}
              >
                <RotateCcw size={14} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  if (activeTextOverlay) {
                    updateTextOverlay(activeTextOverlay.id, { rotation: activeTextOverlay.rotation + 15 });
                  }
                }}
                style={styles.chipBtn}
              >
                <RotateCw size={14} color="#FFFFFF" />
              </TouchableOpacity>
            </ScrollView>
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
                onPress={() => {
                  if (t.key === 'audio') {
                    setAudioPickerOpen(true);
                  } else {
                    setActiveTool((cur) => (cur === t.key ? 'none' : t.key));
                  }
                }}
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
            {items && items.length > 1 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexShrink: 1 }} contentContainerStyle={{ gap: fx(6) }}>
                {items.map((it, i) => (
                  <TouchableOpacity
                    key={it.id}
                    activeOpacity={0.8}
                    onPress={() => onShowItem?.(it.id)}
                    accessibilityLabel={`Show ${it.type === 'video' ? 'video' : 'photo'} ${i + 1} of ${items.length}`}
                  >
                    <Image source={{ uri: it.uri }} style={[styles.bottomThumb, it.id !== activeItemId && { opacity: 0.5 }]} contentFit="cover" />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : (
              <Image source={previewSource} style={styles.bottomThumb} contentFit="cover" />
            )}
            <TouchableOpacity activeOpacity={0.8} onPress={onPickAnother} style={styles.addMoreBtn} accessibilityLabel="Add another photo">
              <Plus size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            disabled={publishing}
            onPress={() => {
              if (supportsPrePublish) {
                setStep('details');
              } else {
                onPublish(buildPublishOpts());
              }
            }}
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

      <AudioPickerModal
        visible={audioPickerOpen}
        initialTrack={selectedAudio}
        onClose={() => setAudioPickerOpen(false)}
        onConfirm={(track) => setSelectedAudio(track)}
      />
    </Modal>
  );
}

function SettingToggle({
  label,
  value,
  onChange,
  last = false,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  last?: boolean;
}) {
  return (
    <View style={[styles.toggleRow, last && { borderBottomWidth: 0 }]}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ false: '#D0D5DD', true: '#5F03FF' }} />
    </View>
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
    flexShrink: 1,
    marginRight: fx(12),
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
  detailsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: fx(16),
    paddingVertical: fx(12),
    borderBottomWidth: 1,
    borderBottomColor: '#EAECF0',
  },
  detailsTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(17),
    color: '#101828',
  },
  previewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(5),
    backgroundColor: '#F4EBFF',
    paddingHorizontal: fx(10),
    paddingVertical: fx(6),
    borderRadius: fx(14),
  },
  previewPillText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(12),
    color: '#5F03FF',
  },
  captionRow: {
    flexDirection: 'row',
    gap: fx(12),
    alignItems: 'flex-start',
    backgroundColor: '#F9FAFB',
    borderRadius: fx(14),
    padding: fx(12),
    borderWidth: 1,
    borderColor: '#EAECF0',
  },
  detailsThumb: {
    width: fx(68),
    height: fx(68),
    borderRadius: fx(10),
    overflow: 'hidden',
    backgroundColor: '#E5E7EB',
  },
  countBadge: {
    position: 'absolute',
    right: fx(4),
    top: fx(4),
    minWidth: fx(20),
    height: fx(20),
    borderRadius: fx(10),
    paddingHorizontal: fx(5),
    backgroundColor: 'rgba(16,24,40,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontFamily: infliqFonts.bold, fontSize: fx(11), color: '#FFFFFF' },
  detailsCaptionInput: {
    flex: 1,
    minHeight: fx(68),
    fontFamily: infliqFonts.regular,
    fontSize: fx(14),
    color: '#101828',
    textAlignVertical: 'top',
  },
  metaInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(10),
    backgroundColor: '#F9FAFB',
    borderRadius: fx(12),
    paddingHorizontal: fx(12),
    height: fx(46),
    borderWidth: 1,
    borderColor: '#EAECF0',
  },
  metaTextInput: {
    flex: 1,
    fontFamily: infliqFonts.regular,
    fontSize: fx(14),
    color: '#101828',
  },
  sectionLabel: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(13),
    color: '#344054',
    marginTop: fx(4),
  },
  visChip: {
    flex: 1,
    height: fx(38),
    borderRadius: fx(10),
    backgroundColor: '#F2F4F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  visChipActive: {
    backgroundColor: '#5F03FF',
  },
  visChipText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(13),
    color: '#344054',
  },
  visChipTextActive: {
    color: '#FFFFFF',
  },
  toggleCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: fx(14),
    borderWidth: 1,
    borderColor: '#EAECF0',
    paddingHorizontal: fx(14),
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: fx(11),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#EAECF0',
  },
  toggleLabel: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(14),
    color: '#101828',
  },
  detailsFooter: {
    flexDirection: 'row',
    gap: fx(10),
    paddingHorizontal: fx(16),
    paddingTop: fx(12),
    borderTopWidth: 1,
    borderTopColor: '#EAECF0',
    backgroundColor: '#FFFFFF',
  },
  draftBtn: {
    flex: 1,
    height: fx(48),
    borderRadius: fx(12),
    backgroundColor: '#F2F4F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftBtnText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(14),
    color: '#101828',
  },
  publishBtn: {
    flex: 1.5,
    height: fx(48),
    borderRadius: fx(12),
    backgroundColor: '#5F03FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  publishBtnText: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(14),
    color: '#FFFFFF',
  },
});

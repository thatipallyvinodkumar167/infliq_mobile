import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as MediaLibrary from 'expo-media-library/legacy';
import { useFocusEffect, useLocalSearchParams, usePathname, useRouter } from 'expo-router';
import { Copy, FolderDown, Play } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PostEditorModal, type PostPublishOptions } from '../../components/create/PostEditorModal';
import { markHomeFeedStale } from '../../services/feedRefresh';
import { showInfliqToast } from '../../components/ui/InfliqToast';
import { Video as ExpoVideo } from '../../components/media/ExpoVideo';
import { useAuth } from '../../hooks/useAuth';
import { useStories } from '../../hooks/useStories';
import { useTabExitToHome } from '../../hooks/useTabExitToHome';
import { postsV2Api, usersV2Api, type PostType } from '../../services/infliqApi';
import { celebrate } from '../../components/ui/Motion';
import { friendlyError } from '../../services/http';
import { clearFinishedUploads, pickMediaSafely, recoverPendingPickerAsset, uploadMediaAsset } from '../../services/media/uploadService';
import { appStore } from '../../store';
import { fx, infliqFonts } from '../../theme';

/* Create Post — Figma 4:21365. Numbers are Figma px (430 × 932 frame). */

const A = {
  preview: require('../../assets/figma/create/preview.png'),
  camera: require('../../assets/figma/create/camera.svg'),
  check: require('../../assets/figma/create/check.svg'),
  next: require('../../assets/figma/create/next.svg'),
  close: require('../../assets/figma/create/close.svg'),
  postIcon: require('../../assets/figma/create/post-icon.svg'),
  wand: require('../../assets/figma/create/wand.svg'),
};

/** Gallery columns from Figma (column 0 starts with the camera tile). */
const COLS: number[][] = [
  [
    require('../../assets/figma/create/g0-1.png'),
    require('../../assets/figma/create/g0-2.png'),
    require('../../assets/figma/create/g0-3.png'),
    require('../../assets/figma/create/g0-4.png'),
    require('../../assets/figma/create/g0-5.png'),
    require('../../assets/figma/create/g0-6.png'),
    require('../../assets/figma/create/g0-7.png'),
    require('../../assets/figma/create/g0-8.png'),
  ],
  [
    require('../../assets/figma/create/g1-0.png'),
    require('../../assets/figma/create/g1-1.png'),
    require('../../assets/figma/create/g1-2.png'),
    require('../../assets/figma/create/g1-3.png'),
    require('../../assets/figma/create/g1-4.png'),
    require('../../assets/figma/create/g1-5.png'),
    require('../../assets/figma/create/g1-6.png'),
    require('../../assets/figma/create/g1-7.png'),
    require('../../assets/figma/create/g1-8.png'),
  ],
  [
    require('../../assets/figma/create/g2-0.png'),
    require('../../assets/figma/create/g2-1.png'),
    require('../../assets/figma/create/g2-2.png'),
    require('../../assets/figma/create/g2-3.png'),
    require('../../assets/figma/create/g2-4.png'),
    require('../../assets/figma/create/g2-5.png'),
    require('../../assets/figma/create/g2-6.png'),
    require('../../assets/figma/create/g2-7.png'),
    require('../../assets/figma/create/g2-8.png'),
  ],
];

const COL_X = [0, 140.37, 279.79];
const COL_W = [136.553, 135.598, 136.553];
const ROW_Y = [0, 156.61, 313.21, 470, 626.61, 783.21, 940, 1096.61, 1253.21];
const TILE_H = 152.787;

type Mode = 'POST' | 'SHORT' | 'VIDEO' | 'LIVE' | 'STORY' | 'GHOST NOTE' | 'VERIFIED' | 'PROFILE IMAGE';
const MODES: { m: Mode; label: string }[] = [
  { m: 'POST', label: 'POST' },
  { m: 'SHORT', label: 'SHORT' },
  { m: 'VIDEO', label: 'VIDEO' },
  { m: 'STORY', label: 'STORY' },
  { m: 'LIVE', label: 'LIVE' },
  { m: 'GHOST NOTE', label: 'GHOST' },
  { m: 'VERIFIED', label: 'VERIFIED' },
];

const MODE_TITLES: Record<Mode, string> = {
  POST: 'Create Post',
  SHORT: 'Create Short',
  VIDEO: 'Create Video',
  LIVE: 'Create Live',
  STORY: 'Create Story',
  'GHOST NOTE': 'Create Ghost Note',
  VERIFIED: 'Create Verified',
  'PROFILE IMAGE': 'Create Profile Image',
};

const PARAM_MODE: Record<string, Mode> = {
  post: 'POST',
  short: 'SHORT',
  video: 'VIDEO',
  vision: 'VIDEO',
  hashtag: 'POST',
  live: 'LIVE',
  story: 'STORY',
  ghost: 'GHOST NOTE',
  verified: 'VERIFIED',
  avatar: 'PROFILE IMAGE',
  profile: 'PROFILE IMAGE',
};

type Source = number | { uri: string };

/** Most photos and videos one post can hold; the server refuses more. */
const MAX_PICKS = 10;
type DeviceAsset = { uri: string; type?: string; mimeType?: string; fileSize?: number };
type Pick = DeviceAsset & { id: string };

type GalleryGridItem =
  | { kind: 'camera'; id: string }
  | { kind: 'downloads'; id: string }
  | { kind: 'asset'; id: string; asset: MediaLibrary.Asset };

const GalleryAssetTile = memo(function GalleryAssetTile({
  asset,
  tileW,
  isSelected,
  order,
  onSelect,
}: {
  asset: MediaLibrary.Asset;
  tileW: number;
  isSelected: boolean;
  /** Place in the post when choosing several: 1, 2, 3. 0 when not chosen; undefined when choosing one. */
  order?: number;
  onSelect: (asset: MediaLibrary.Asset) => void;
}) {
  const isVid = asset.mediaType === 'video';
  const durSec = Math.round(asset.duration || 0);
  const durLabel = `${Math.floor(durSec / 60)}:${String(durSec % 60).padStart(2, '0')}`;
  return (
    <Pressable
      onPress={() => onSelect(asset)}
      style={[styles.tile, { width: tileW, height: fx(152), backgroundColor: '#1E1E24' }]}
    >
      <Image
        source={{ uri: asset.uri }}
        recyclingKey={asset.id}
        cachePolicy="memory-disk"
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />
      {isVid ? (
        <View
          style={{
            position: 'absolute',
            right: fx(8),
            bottom: fx(8),
            flexDirection: 'row',
            alignItems: 'center',
            gap: fx(4),
            backgroundColor: 'rgba(0,0,0,0.65)',
            paddingHorizontal: fx(6),
            paddingVertical: fx(3),
            borderRadius: fx(8),
          }}
        >
          <Play size={fx(10)} color="#FFFFFF" fill="#FFFFFF" />
          <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(10), color: '#FFFFFF' }}>{durLabel}</Text>
        </View>
      ) : null}
      {order !== undefined ? (
        <View style={[styles.orderBadge, order > 0 && styles.orderBadgeOn]}>
          {order > 0 ? <Text style={styles.orderText}>{order}</Text> : null}
        </View>
      ) : isSelected ? (
        <Image
          source={A.check}
          style={{ position: 'absolute', right: fx(8), top: fx(8), width: fx(24), height: fx(24) }}
        />
      ) : null}
    </Pressable>
  );
});

export default function CreatePostScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );
  const isCreateActive = isFocused && pathname === '/create';
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { user, updateUser } = useAuth();
  const { refreshStories } = useStories();
  const [selected, setSelected] = useState<string>('');
  const [preview, setPreview] = useState<Source>(A.preview);
  const [deviceGallery, setDeviceGallery] = useState<MediaLibrary.Asset[]>([]);
  const [galleryLoading, setGalleryLoading] = useState(true);
  const [galleryPermissionState, setGalleryPermissionState] = useState<'granted' | 'denied' | 'blocked'>('granted');
  const [deviceAsset, setDeviceAsset] = useState<DeviceAsset | null>(null);
  // Several photos and videos in one post. Only the POST section uses these.
  const [multi, setMulti] = useState(false);
  const [picks, setPicksState] = useState<Pick[]>([]);
  const picksRef = useRef<Pick[]>([]);
  const setPicks = useCallback((next: Pick[]) => {
    picksRef.current = next;
    setPicksState(next);
  }, []);
  const [publishing, setPublishing] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadWaiting, setUploadWaiting] = useState(false);
  const publishingRef = useRef(false);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const loadedFilterRef = useRef<'video' | 'all' | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<Mode>(() => PARAM_MODE[params.mode ?? 'post'] ?? 'POST');
  // The create menu (Figma 4:21321) opens this screen in a given mode; reset to POST when mode param is omitted.
  useEffect(() => {
    const m = PARAM_MODE[params.mode ?? 'post'] ?? 'POST';
    setMode(m);
  }, [params.mode]);

  // Recover Android ImagePicker pending result if the OS killed the activity while system gallery was open
  useEffect(() => {
    let mounted = true;
    recoverPendingPickerAsset().then((recovered) => {
      if (!mounted || !recovered) return;
      setSelected('device');
      setDeviceAsset({
        uri: recovered.uri,
        type: recovered.type,
        mimeType: recovered.mimeType,
        fileSize: recovered.fileSize,
      });
      setPreview({ uri: recovered.uri });
    });
    return () => {
      mounted = false;
    };
  }, []);

  const selectGalleryAsset = useCallback(async (asset: MediaLibrary.Asset) => {
    setSelected(asset.id);
    const isVid = asset.mediaType === 'video';
    let resolvedUri = asset.uri;
    try {
      const info = await MediaLibrary.getAssetInfoAsync(asset);
      if (info?.localUri) resolvedUri = info.localUri;
    } catch {
      /* keep asset.uri */
    }
    setDeviceAsset({
      uri: resolvedUri,
      type: isVid ? 'video' : 'image',
      mimeType: isVid ? 'video/mp4' : 'image/jpeg',
    });
    setPreview({ uri: resolvedUri });
  }, []);

  const multiOn = multi && mode === 'POST';

  /** Shows one of the chosen items in the preview. */
  const showPick = useCallback((p: Pick) => {
    setSelected(p.id);
    setDeviceAsset({ uri: p.uri, type: p.type, mimeType: p.mimeType, fileSize: p.fileSize });
    setPreview({ uri: p.uri });
  }, []);

  /** A tap adds the item at the end, or takes it out again. One item always stays. */
  const togglePick = useCallback(
    async (asset: MediaLibrary.Asset) => {
      const now = picksRef.current;
      if (now.some((p) => p.id === asset.id)) {
        if (now.length === 1) return;
        const next = now.filter((p) => p.id !== asset.id);
        setPicks(next);
        showPick(next[next.length - 1]);
        return;
      }
      if (now.length >= MAX_PICKS) {
        showInfliqToast({ title: `${MAX_PICKS} is the limit`, message: `A post can have up to ${MAX_PICKS} photos and videos.`, kind: 'info' });
        return;
      }
      const isVid = asset.mediaType === 'video';
      const pick: Pick = { id: asset.id, uri: asset.uri, type: isVid ? 'video' : 'image', mimeType: isVid ? 'video/mp4' : 'image/jpeg' };
      setPicks([...now, pick]);
      showPick(pick);
      const info = await MediaLibrary.getAssetInfoAsync(asset).catch(() => null);
      const uri = info?.localUri;
      if (!uri || uri === asset.uri) return;
      setPicks(picksRef.current.map((p) => (p.id === asset.id ? { ...p, uri } : p)));
      setDeviceAsset((d) => (d?.uri === asset.uri ? { ...d, uri } : d));
      setPreview((v) => (typeof v === 'object' && v.uri === asset.uri ? { uri } : v));
    },
    [setPicks, showPick],
  );

  const toggleMulti = () => {
    setPicks(!multi && deviceAsset ? [{ ...deviceAsset, id: selected }] : []);
    setMulti(!multi);
  };

  const loadGallery = useCallback(
    async (force = false) => {
      const filterKey: 'video' | 'all' = mode === 'VIDEO' ? 'video' : 'all';
      if (!force && loadedFilterRef.current === filterKey && deviceGallery.length > 0) {
        return;
      }
      setGalleryLoading(true);
      try {
        let perm = await MediaLibrary.getPermissionsAsync(false, ['photo', 'video']).catch(() =>
          MediaLibrary.getPermissionsAsync(),
        );
        if (!perm.granted && perm.status !== 'granted') {
          perm = await MediaLibrary.requestPermissionsAsync(false, ['photo', 'video']).catch(() =>
            MediaLibrary.requestPermissionsAsync(),
          );
        }
        if (!perm.granted && perm.status !== 'granted') {
          setGalleryPermissionState(perm.canAskAgain === false ? 'blocked' : 'denied');
          setDeviceGallery([]);
          loadedFilterRef.current = null;
          return;
        }
        setGalleryPermissionState('granted');
        let assets: MediaLibrary.Asset[] = [];
        if (filterKey === 'video') {
          const vidPage = await MediaLibrary.getAssetsAsync({
            first: 45,
            mediaType: ['video'],
            sortBy: [['creationTime', false]],
          });
          assets = vidPage.assets;
        } else {
          const [imgPage, vidPage] = await Promise.all([
            MediaLibrary.getAssetsAsync({
              first: 36,
              mediaType: ['photo'],
              sortBy: [['creationTime', false]],
            }),
            MediaLibrary.getAssetsAsync({
              first: 18,
              mediaType: ['video'],
              sortBy: [['creationTime', false]],
            }),
          ]);
          assets = [...imgPage.assets, ...vidPage.assets].sort(
            (a, b) => (b.creationTime || 0) - (a.creationTime || 0),
          );
        }
        loadedFilterRef.current = filterKey;
        setDeviceGallery(assets);
        if (assets.length > 0 && !selected) {
          selectGalleryAsset(assets[0]).catch(() => { });
        }
      } catch (err) {
        console.warn('[Create] MediaLibrary error:', err);
        setDeviceGallery([]);
      } finally {
        setGalleryLoading(false);
      }
    },
    [mode, deviceGallery.length, selected, selectGalleryAsset],
  );

  useEffect(() => {
    if (!isCreateActive) return;
    loadGallery(false);
  }, [isCreateActive, mode, loadGallery]);

  const shift = Math.max(insets.top, fx(28)) - fx(28);

  const openDevicePicker = useCallback(
    async (useFileManager = false, addMore = false) => {
      const several = mode === 'POST' && (multi || addMore);
      const before: Pick[] = !several ? [] : multi ? picksRef.current : deviceAsset ? [{ ...deviceAsset, id: selected }] : [];
      const room = MAX_PICKS - before.length;
      if (several && room <= 0) {
        showInfliqToast({ title: `${MAX_PICKS} is the limit`, message: `A post can have up to ${MAX_PICKS} photos and videos.`, kind: 'info' });
        return;
      }
      const picked = await pickMediaSafely({
        mediaTypes: mode === 'VIDEO' ? ['videos'] : ['images', 'videos'],
        legacy: useFileManager,
        quality: 0.9,
        limit: several ? room : 1,
      });
      if (several && picked.status === 'ok' && picked.assets?.length) {
        const added = picked.assets.map((a): Pick => ({ id: a.uri, uri: a.uri, type: a.type, mimeType: a.mimeType, fileSize: a.fileSize }));
        setMulti(true);
        setPicks([...before, ...added]);
        showPick(added[added.length - 1]);
      } else if (picked.status === 'ok' && picked.asset) {
        setSelected('device');
        setDeviceAsset({
          uri: picked.asset.uri,
          type: picked.asset.type,
          mimeType: picked.asset.mimeType,
          fileSize: picked.asset.fileSize,
        });
        setPreview({ uri: picked.asset.uri });
      } else if (picked.status === 'denied' || picked.status === 'blocked') {
        Alert.alert(
          'Permission Needed',
          picked.message || 'Please allow photo and video access in Settings to choose media.',
          picked.status === 'blocked'
            ? [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings().catch(() => { }) },
            ]
            : [{ text: 'OK' }],
        );
      } else if (picked.status === 'error') {
        showInfliqToast({ title: 'Picker Error', message: picked.message || 'Unable to open gallery.', kind: 'error' });
      }
    },
    [mode, multi, deviceAsset, selected, setPicks, showPick],
  );

  const openFileManagerDownloads = useCallback(() => openDevicePicker(true), [openDevicePicker]);

  const cancelActiveUpload = useCallback(() => {
    uploadAbortRef.current?.abort();
    uploadAbortRef.current = null;
    publishingRef.current = false;
    setPublishing(false);
    setSavingDraft(false);
    setUploadProgress(0);
    showInfliqToast({ title: 'Upload Cancelled', message: 'Your media and details are preserved.', kind: 'info' });
  }, []);

  const publishPost = async (editorOpts?: Partial<PostPublishOptions>, isDraft = false) => {
    if (publishingRef.current || publishing) return;
    publishingRef.current = true;
    const abortCtrl = new AbortController();
    uploadAbortRef.current = abortCtrl;
    setUploadProgress(0);
    if (isDraft) setSavingDraft(true);
    else setPublishing(true);
    try {
      const postType: PostType =
        mode === 'STORY'
          ? 'story'
          : mode === 'GHOST NOTE'
            ? 'ghost_note'
            : mode === 'VERIFIED'
              ? 'verified_voice'
              : mode === 'SHORT'
                ? 'short'
                : mode === 'VIDEO'
                  ? 'vision'
                  : 'post';

      const mediaIds: string[] = [];
      const files: DeviceAsset[] = multiOn && picks.length > 0 ? picks : deviceAsset?.uri ? [deviceAsset] : [];
      for (const [i, file] of files.entries()) {
        const uploaded = await uploadMediaAsset({
          uri: file.uri,
          type: file.type === 'video' ? 'video' : file.type === 'image' ? 'image' : undefined,
          mimeType: file.mimeType,
          fileSize: file.fileSize,
          isVision: postType === 'vision',
          signal: abortCtrl.signal,
          onProgress: (p) => {
            setUploadProgress((i + p.progress) / files.length);
            setUploadWaiting(Boolean(p.waiting));
          },
        });
        mediaIds.push(uploaded.mediaId);
      }

      if (postType === 'vision' && mediaIds.length === 0) {
        showInfliqToast({ title: 'Select a Video', message: 'Please pick a video to upload as Vision.', kind: 'info' });
        return;
      }

      const finalCaption = [
        (editorOpts?.caption || editorOpts?.overlayText || '').trim(),
        editorOpts?.hashtags?.length ? editorOpts.hashtags.map((h) => `#${h}`).join(' ') : '',
      ]
        .filter(Boolean)
        .join(' ')
        .trim();

      const payload: Record<string, any> = {
        type: postType,
        ...(finalCaption ? { caption: finalCaption } : {}),
        ...(editorOpts?.hashtags?.length ? { hashtags: editorOpts.hashtags } : {}),
        ...(editorOpts?.location ? { location: editorOpts.location } : {}),
        ...(editorOpts?.taggedPeople?.length ? { taggedUsernames: editorOpts.taggedPeople } : {}),
        ...(editorOpts?.altText ? { altText: editorOpts.altText } : {}),
        visibility: editorOpts?.visibility || 'public',
        mediaIds,
        ...(typeof editorOpts?.hideLikeCount === 'boolean' ? { hideLikeCount: editorOpts.hideLikeCount } : {}),
        ...(typeof editorOpts?.hideShareCount === 'boolean' ? { hideShareCount: editorOpts.hideShareCount } : {}),
        ...(typeof editorOpts?.commentsDisabled === 'boolean' ? { commentsDisabled: editorOpts.commentsDisabled } : {}),
        ...(typeof editorOpts?.allowSharing === 'boolean' ? { allowSharing: editorOpts.allowSharing } : {}),
        ...(typeof editorOpts?.allowRemix === 'boolean' ? { allowRemix: editorOpts.allowRemix } : {}),
        ...(editorOpts?.audioLabel ? { audioTrack: { title: editorOpts.audioLabel } } : {}),
        ...(editorOpts?.filterId && editorOpts.filterId !== 'normal' || editorOpts?.textOverlays?.length
          ? {
              filterMetadata: {
                filter: editorOpts?.filterId || 'normal',
                ratio: editorOpts?.ratio,
                sticker: editorOpts?.sticker,
                ...(editorOpts?.textOverlays?.length ? { textOverlays: editorOpts.textOverlays } : {}),
              },
            }
          : {}),
      };

      const createdRes: any = isDraft
        ? await postsV2Api.createDraft(payload)
        : await postsV2Api.create(payload as any);
      clearFinishedUploads();
      const createdId = String(createdRes?.post?.id || createdRes?.id || '');
      if (createdId) {
        if (editorOpts?.hideLikeCount) appStore.getState().setPostHideLikes(createdId, true);
        if (editorOpts?.hideShareCount) appStore.getState().setPostHideShares(createdId, true);
        if (editorOpts?.commentsDisabled) appStore.getState().setPostCommentsDisabled(createdId, true);
      }

      if (isDraft) {
        setEditorOpen(false);
        showInfliqToast({ title: 'Draft Saved', message: 'Saved to your Drafts.', kind: 'info' });
        return;
      }

      if (postType === 'story') {
        await refreshStories().catch(() => { });
      }
      markHomeFeedStale();
      setEditorOpen(false);
      setDeviceAsset(null);
      setMulti(false);
      setPicks([]);
      const label = mode === 'VIDEO' ? 'Vision' : mode === 'SHORT' ? 'Short' : mode === 'STORY' ? 'Story' : 'Post';
      showInfliqToast({
        title: `${label} Published!`,
        message:
          postType === 'vision'
            ? 'Your video is now live in Vision & Posts.'
            : `Your ${label.toLowerCase()} is now live on INFLIQ.`,
        kind: 'published',
      });
      celebrate('published');
      // Put Home behind the new video, so Back does not return to the empty Create page.
      if (postType === 'vision') router.navigate('/(tabs)/explore-screen' as never);
      router.push((postType === 'vision' ? '/(tabs)/shorts?tab=vision' : '/(tabs)/explore-screen') as never);
    } catch (err: any) {
      if (err?.message === 'Upload cancelled') return;
      showInfliqToast({ title: isDraft ? 'Draft Failed' : 'Publish Failed', message: friendlyError(err, 'Unable to publish.'), kind: 'error' });
    } finally {
      uploadAbortRef.current = null;
      publishingRef.current = false;
      setPublishing(false);
      setSavingDraft(false);
      setUploadProgress(0);
      setUploadWaiting(false);
    }
  };

  const handleNext = async () => {
    if (publishing || publishingRef.current) return;
    if (mode !== 'PROFILE IMAGE') {
      setEditorOpen(true);
      return;
    }
    publishingRef.current = true;
    setPublishing(true);
    try {
      if (mode === 'PROFILE IMAGE') {
        if (!deviceAsset?.uri) {
          showInfliqToast({
            title: 'Select Photo',
            message: 'Tap the camera tile to select a profile photo from your device.',
            kind: 'info',
          });
          return;
        }
        let avatarUrl = deviceAsset.uri;
        try {
          const uploaded = await uploadMediaAsset({
            uri: deviceAsset.uri,
            type: 'image',
            mimeType: deviceAsset.mimeType,
            fileSize: deviceAsset.fileSize,
          });
          if (uploaded.cdnUrl) avatarUrl = uploaded.cdnUrl;
        } catch {
          /* fallback to local uri if presign fails */
        }
        const res: any = await usersV2Api.updateMe({ avatar: avatarUrl });
        const updated = res?.user ?? res;
        if (user) {
          await updateUser({
            ...user,
            avatar: updated?.avatar ?? avatarUrl,
          });
        }
        showInfliqToast({
          title: 'Profile Photo Updated',
          message: 'Your profile image has been updated.',
          kind: 'published',
        });
        router.push('/(tabs)/profile' as never);
        return;
      }
    } catch (err: any) {
      showInfliqToast({
        title: 'Update Failed',
        message: err?.message || 'Unable to update profile image.',
        kind: 'error',
      });
    } finally {
      publishingRef.current = false;
      setPublishing(false);
    }
  };

  const onMode = (m: Mode) => {
    setMode(m);
    if (m === 'LIVE') router.push('/live' as never);
  };

  const galleryW = windowWidth - fx(14);
  const tileW = Math.floor((galleryW - fx(8)) / 3);
  const previewH = Math.min(shift + fx(445), Math.round(windowHeight * 0.46));
  const isPreviewVideo = Boolean(
    deviceAsset?.uri &&
    (deviceAsset.type === 'video' ||
      (deviceAsset.mimeType || '').startsWith('video/') ||
      /\.(mp4|mov|m4v|webm|mkv)$/i.test(deviceAsset.uri)),
  );

  const clearAndExitToHome = useCallback(() => {
    setEditorOpen(false);
    setDeviceAsset(null);
    setMulti(false);
    setPicks([]);
    setSelected('');
    setPreview(A.preview);
    if (mode === 'PROFILE IMAGE') {
      router.navigate('/(tabs)/profile' as never);
    } else {
      router.navigate('/(tabs)/explore-screen' as never);
    }
  }, [mode, router, setPicks]);

  const handleCancelCreate = useCallback(() => {
    if (editorOpen) {
      setEditorOpen(false);
      return;
    }
    const hasUnsaved = Boolean(deviceAsset || selected);
    if (hasUnsaved) {
      Alert.alert(
        'Discard Post?',
        'If you go back now, your selected media and edits will be discarded.',
        [
          { text: 'Continue Editing', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: clearAndExitToHome },
        ],
      );
      return;
    }
    clearAndExitToHome();
  }, [editorOpen, deviceAsset, selected, clearAndExitToHome]);

  const { panHandlers: createExitPanHandlers } = useTabExitToHome({
    onExit: handleCancelCreate,
  });

  const galleryData: GalleryGridItem[] = React.useMemo(
    () => [
      { kind: 'camera', id: '__camera__' },
      { kind: 'downloads', id: '__downloads__' },
      ...deviceGallery.map((asset) => ({ kind: 'asset' as const, id: asset.id, asset })),
    ],
    [deviceGallery],
  );

  const renderGalleryItem = useCallback(
    ({ item }: { item: GalleryGridItem }) => {
      if (item.kind === 'camera') {
        return (
          <Pressable
            onPress={() => openDevicePicker(false)}
            style={[styles.tile, styles.cameraTile, { width: tileW, height: fx(152) }]}
            accessibilityLabel="Open camera roll"
          >
            <Image source={A.camera} style={{ width: fx(22), height: fx(20) }} />
          </Pressable>
        );
      }
      if (item.kind === 'downloads') {
        return (
          <Pressable
            onPress={openFileManagerDownloads}
            style={[styles.tile, styles.cameraTile, { width: tileW, height: fx(152), gap: fx(6) }]}
            accessibilityLabel="Browse File Manager and Downloads"
          >
            <FolderDown size={fx(24)} color="#FFFFFF" />
            <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(12), color: '#FFFFFF' }}>
              Downloads
            </Text>
          </Pressable>
        );
      }
      return (
        <GalleryAssetTile
          asset={item.asset}
          tileW={tileW}
          isSelected={selected === item.asset.id}
          order={multiOn ? picks.findIndex((p) => p.id === item.asset.id) + 1 : undefined}
          onSelect={multiOn ? togglePick : selectGalleryAsset}
        />
      );
    },
    [tileW, selected, multiOn, picks, togglePick, openDevicePicker, openFileManagerDownloads, selectGalleryAsset],
  );

  return (
    <View style={styles.root} {...createExitPanHandlers}>
      <StatusBar barStyle="light-content" />

      {/* Gallery */}
      <View style={[styles.galleryClip, { top: previewH + fx(6), left: fx(7), width: galleryW }]}>
        <FlatList
          data={galleryData}
          keyExtractor={(item) => item.id}
          numColumns={3}
          renderItem={renderGalleryItem}
          showsVerticalScrollIndicator={false}
          initialNumToRender={15}
          maxToRenderPerBatch={12}
          windowSize={5}
          removeClippedSubviews
          columnWrapperStyle={{ gap: fx(4), marginBottom: fx(4) }}
          contentContainerStyle={{ paddingBottom: fx(120) }}
          ListFooterComponent={
            !galleryLoading && deviceGallery.length === 0 ? (
              <View style={{ width: '100%', paddingVertical: fx(28), alignItems: 'center', gap: fx(10) }}>
                <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(13), color: '#9CA3AF', textAlign: 'center' }}>
                  {galleryPermissionState === 'granted'
                    ? `No downloaded ${mode === 'VIDEO' ? 'videos' : 'media'} found. Tap camera to browse.`
                    : 'Gallery permission is needed to preview photos and videos here.'}
                </Text>
                {galleryPermissionState !== 'granted' ? (
                  <Pressable
                    onPress={() =>
                      galleryPermissionState === 'blocked'
                        ? Linking.openSettings().catch(() => { })
                        : loadGallery(true)
                    }
                    style={{
                      backgroundColor: '#7D3CF8',
                      paddingHorizontal: fx(16),
                      paddingVertical: fx(8),
                      borderRadius: fx(16),
                    }}
                  >
                    <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(12), color: '#FFFFFF' }}>
                      {galleryPermissionState === 'blocked' ? 'Open Settings' : 'Grant Access'}
                    </Text>
                  </Pressable>
                ) : (
                  <Pressable onPress={() => openDevicePicker(false)}>
                    <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(12), color: '#A78BFA' }}>
                      Browse Device Files
                    </Text>
                  </Pressable>
                )}
              </View>
            ) : undefined
          }
        />
      </View>

      {/* Preview */}
      <View style={[styles.preview, { width: windowWidth, height: previewH }]}>
        {isCreateActive && !editorOpen && !publishing && isPreviewVideo && deviceAsset?.uri ? (
          <ExpoVideo
            key={deviceAsset.uri}
            source={{ uri: deviceAsset.uri }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            shouldPlay
            isLooping
            isMuted={false}
          />
        ) : (
          <Image source={preview} style={StyleSheet.absoluteFill} contentFit="cover" />
        )}
      </View>
      <LinearGradient
        colors={['#000000', 'rgba(0,0,0,0)']}
        locations={[0.167, 0.942]}
        style={{ position: 'absolute', left: fx(-12), top: fx(-5), width: fx(442), height: shift + fx(224), opacity: 0.8 }}
        pointerEvents="none"
      />

      <Text style={[styles.title, { top: shift + fx(46) }]}>{MODE_TITLES[mode]}</Text>
      <Pressable
        onPress={handleCancelCreate}
        style={{ position: 'absolute', left: fx(6), top: shift + fx(10) }}
        accessibilityLabel="Close"
      >
        <Image source={A.close} style={{ width: fx(84), height: fx(84) }} />
      </Pressable>
      <Pressable onPress={handleNext} style={{ position: 'absolute', left: fx(341.67), top: shift + fx(10) }} accessibilityLabel="Next">
        <Image source={A.next} style={{ width: fx(84), height: fx(84) }} />
      </Pressable>

      {/* Magic wand tab at the bottom-right of the preview */}
      <Pressable
        onPress={() => {
          if (mode !== 'PROFILE IMAGE') setEditorOpen(true);
        }}
        style={[styles.wandTab, { top: previewH - fx(44) }]}
        accessibilityLabel="Edit image"
      >
        <Image source={A.wand} style={{ position: 'absolute', left: fx(12), top: fx(11), width: fx(18), height: fx(18) }} />
      </Pressable>

      {/* Choose several photos and videos: POST only */}
      {mode === 'POST' ? (
        <Pressable
          onPress={toggleMulti}
          hitSlop={8}
          style={[styles.multiBtn, { top: previewH - fx(48) }, multi && styles.multiBtnOn]}
          accessibilityRole="switch"
          accessibilityState={{ checked: multi }}
          accessibilityLabel="Select multiple"
        >
          <Copy size={fx(15)} color="#FFFFFF" strokeWidth={2.2} />
          <Text style={styles.multiText}>{multi ? `${picks.length} of ${MAX_PICKS}` : 'Select multiple'}</Text>
        </Pressable>
      ) : null}

      <PostEditorModal
        visible={editorOpen}
        items={multiOn ? picks : undefined}
        activeItemId={selected}
        onShowItem={(id) => {
          const p = picks.find((x) => x.id === id);
          if (p) showPick(p);
        }}
        previewSource={preview}
        isVideo={isPreviewVideo}
        modeLabel={mode}
        publishing={publishing}
        savingDraft={savingDraft}
        uploadProgress={uploadProgress}
        uploadWaiting={uploadWaiting}
        onCancelUpload={cancelActiveUpload}
        onBack={() => setEditorOpen(false)}
        onPickAnother={() => {
          setEditorOpen(false);
          openDevicePicker(false, true);
        }}
        onSaveDraft={(opts) => publishPost(opts, true)}
        onPublish={(opts) => publishPost(opts, false)}
      />

      {publishing && !editorOpen ? (
        <View
          style={{
            position: 'absolute',
            left: fx(24),
            right: fx(24),
            top: previewH - fx(56),
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: 'rgba(15, 23, 42, 0.9)',
            paddingHorizontal: fx(14),
            paddingVertical: fx(10),
            borderRadius: fx(14),
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(10) }}>
            <ActivityIndicator size="small" color="#FFFFFF" />
            <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(13), color: '#FFFFFF' }}>
              {uploadWaiting
                ? 'Waiting for connection...'
                : uploadProgress > 0
                  ? `Uploading ${Math.round(uploadProgress * 100)}%`
                  : 'Publishing...'}
            </Text>
          </View>
          <Pressable onPress={cancelActiveUpload} hitSlop={8}>
            <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(12), color: '#F87171' }}>Cancel</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Mode pill anchored cleanly above bottom safe area */}
      {mode === 'PROFILE IMAGE' ? (
        <View style={[styles.modePill, { bottom: Math.max(insets.bottom, fx(12)), alignItems: 'center', justifyContent: 'center' }]}>
          <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(217,217,217,0.2)' }]} />
          <Text style={styles.modeOn}>PROFILE IMAGE</Text>
        </View>
      ) : (
        <View
          style={[
            styles.modePill,
            {
              bottom: Math.max(insets.bottom, fx(12)),
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-evenly',
              paddingHorizontal: fx(10),
            },
          ]}
        >
          <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(217,217,217,0.2)' }]} />
          {MODES.map(({ m, label }) => (
            <Pressable key={m} onPress={() => onMode(m)} hitSlop={8}>
              <Text style={mode === m ? styles.modeOn : styles.modeOff}>{label}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  galleryClip: {
    position: 'absolute',
    left: fx(6.83),
    width: fx(416),
    bottom: 0,
    borderTopLeftRadius: fx(25),
    borderTopRightRadius: fx(25),
    overflow: 'hidden',
  },
  tile: { borderRadius: fx(26), overflow: 'hidden', backgroundColor: '#D9D9D9' },
  orderBadge: {
    position: 'absolute',
    right: fx(8),
    top: fx(8),
    width: fx(24),
    height: fx(24),
    borderRadius: fx(12),
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    backgroundColor: 'rgba(0,0,0,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderBadgeOn: { backgroundColor: '#5F03FF' },
  orderText: { fontFamily: infliqFonts.bold, fontSize: fx(12), lineHeight: fx(15), color: '#FFFFFF' },
  multiBtn: {
    position: 'absolute',
    left: fx(14),
    height: fx(34),
    paddingHorizontal: fx(12),
    borderRadius: fx(17),
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(6),
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  multiBtnOn: { backgroundColor: '#5F03FF' },
  multiText: { fontFamily: infliqFonts.semiBold, fontSize: fx(12.5), color: '#FFFFFF' },
  cameraTile: { backgroundColor: '#373737', borderWidth: 1, borderColor: '#565656', alignItems: 'center', justifyContent: 'center' },
  preview: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: fx(430),
    borderBottomLeftRadius: fx(19),
    borderBottomRightRadius: fx(19),
    overflow: 'hidden',
    backgroundColor: '#D9D9D9',
  },
  title: {
    position: 'absolute',
    left: fx(155),
    fontFamily: infliqFonts.bold,
    fontSize: fx(20),
    lineHeight: fx(24),
    color: '#FFFFFF',
  },
  wandTab: {
    position: 'absolute',
    left: fx(364),
    width: fx(43),
    height: fx(39),
    borderTopLeftRadius: fx(9),
    borderTopRightRadius: fx(9),
    backgroundColor: 'rgba(217,217,217,0.9)',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: fx(12),
    shadowOffset: { width: 0, height: fx(-4) },
  },
  modePill: {
    position: 'absolute',
    left: fx(23),
    width: fx(384),
    height: fx(60),
    borderRadius: fx(50),
    overflow: 'hidden',
  },
  modeOn: { fontFamily: infliqFonts.bold, fontSize: fx(16), lineHeight: fx(24), color: '#FFFFFF' },
  modeOff: { fontFamily: infliqFonts.regular, fontSize: fx(14), lineHeight: fx(24), color: '#FFFFFF' },
});

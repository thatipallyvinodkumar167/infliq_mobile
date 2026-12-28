import React, { useState, useEffect } from 'react';
import { Alert, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PostEditorModal } from '../../components/create/PostEditorModal';
import { useAuth } from '../../hooks/useAuth';
import { useStories } from '../../hooks/useStories';
import { mediaV2Api, postsV2Api, usersV2Api, type PostType } from '../../services/infliqApi';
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

type Mode = 'POST' | 'SHORT' | 'LIVE' | 'STORY' | 'GHOST NOTE' | 'VERIFIED' | 'PROFILE IMAGE';
const MODES: { m: Mode; label: string }[] = [
  { m: 'POST', label: 'POST' },
  { m: 'SHORT', label: 'SHORT' },
  { m: 'STORY', label: 'STORY' },
  { m: 'LIVE', label: 'LIVE' },
  { m: 'GHOST NOTE', label: 'GHOST' },
  { m: 'VERIFIED', label: 'VERIFIED' },
];

const MODE_TITLES: Record<Mode, string> = {
  POST: 'Create Post',
  SHORT: 'Create Short',
  LIVE: 'Create Live',
  STORY: 'Create Story',
  'GHOST NOTE': 'Create Ghost Note',
  VERIFIED: 'Create Verified',
  'PROFILE IMAGE': 'Create Profile Image',
};

const PARAM_MODE: Record<string, Mode> = {
  post: 'POST',
  short: 'SHORT',
  hashtag: 'POST',
  live: 'LIVE',
  story: 'STORY',
  ghost: 'GHOST NOTE',
  verified: 'VERIFIED',
  avatar: 'PROFILE IMAGE',
  profile: 'PROFILE IMAGE',
};

type Source = number | { uri: string };

export default function CreatePostScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, updateUser } = useAuth();
  const { refreshStories } = useStories();
  const [selected, setSelected] = useState<string>('1-1'); // column-row key; Figma selects the hills photo
  const [preview, setPreview] = useState<Source>(A.preview);
  const [deviceAsset, setDeviceAsset] = useState<{ uri: string; type?: string; mimeType?: string; fileSize?: number } | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<Mode>('POST');
  // The create menu (Figma 4:21321) opens this screen in a given mode.
  useEffect(() => {
    const m = PARAM_MODE[params.mode ?? ''];
    if (m) setMode(m);
  }, [params.mode]);
  const shift = Math.max(insets.top, fx(28)) - fx(28);

  const pick = (key: string, src: Source) => {
    setSelected(key);
    setDeviceAsset(null);
    setPreview(key === '1-1' ? A.preview : src);
  };

  const openDevicePicker = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], quality: 0.9 });
    if (!res.canceled && res.assets[0]?.uri) {
      const asset = res.assets[0];
      setSelected('device');
      setDeviceAsset({
        uri: asset.uri,
        type: asset.type ?? undefined,
        mimeType: asset.mimeType ?? undefined,
        fileSize: asset.fileSize ?? undefined,
      });
      setPreview({ uri: asset.uri });
    }
  };

  const publishPost = async (editorOpts?: {
    caption: string;
    filterId: string;
    audioLabel: string | null;
    overlayText: string;
    sticker: string | null;
    ratio: string;
  }) => {
    if (publishing) return;
    setPublishing(true);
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
                : 'post';

      const mediaIds: string[] = [];
      if (deviceAsset?.uri) {
        const isVideo = deviceAsset.type === 'video' || (deviceAsset.mimeType || '').startsWith('video/');
        const mimeType = deviceAsset.mimeType || (isVideo ? 'video/mp4' : 'image/jpeg');
        const sizeBytes = deviceAsset.fileSize || 1024 * 256;
        const presign: any = await mediaV2Api.presign({
          kind: isVideo ? 'video' : 'image',
          mimeType,
          sizeBytes,
        });
        if (presign?.uploadUrl && presign?.mediaId) {
          const blob = await (await fetch(deviceAsset.uri)).blob();
          const upRes = await fetch(presign.uploadUrl, {
            method: 'PUT',
            headers: { 'Content-Type': mimeType },
            body: blob,
          });
          if (!upRes.ok) throw new Error(`Media upload failed: HTTP ${upRes.status}`);
          await mediaV2Api.complete(presign.mediaId);
          await mediaV2Api.getStatus(presign.mediaId).catch(() => {});
          mediaIds.push(presign.mediaId);
        }
      }

      const finalCaption =
        editorOpts?.caption ||
        (editorOpts?.overlayText ? editorOpts.overlayText : `Shared via INFLIQ (${mode})`);

      await postsV2Api.create({
        type: postType,
        caption: finalCaption,
        visibility: 'public',
        mediaIds,
        ...(editorOpts?.audioLabel ? { audioTrack: { title: editorOpts.audioLabel } } : {}),
        ...(editorOpts?.filterId && editorOpts.filterId !== 'normal'
          ? { filterMetadata: { filter: editorOpts.filterId, ratio: editorOpts.ratio, sticker: editorOpts.sticker } }
          : {}),
      } as any);
      if (postType === 'story') {
        await refreshStories().catch(() => {});
      }
      setEditorOpen(false);
      Alert.alert('Published', `Your ${mode.toLowerCase()} has been published!`);
      router.push('/(tabs)/explore-screen' as never);
    } catch (err: any) {
      Alert.alert('Publish Failed', err?.message || 'Unable to publish.');
    } finally {
      setPublishing(false);
    }
  };

  const handleNext = async () => {
    if (publishing) return;
    if (mode !== 'PROFILE IMAGE') {
      setEditorOpen(true);
      return;
    }
    setPublishing(true);
    try {
      if (mode === 'PROFILE IMAGE') {
        if (!deviceAsset?.uri) {
          Alert.alert('Select Photo', 'Tap the camera tile to select a profile photo from your device.');
          setPublishing(false);
          return;
        }
        const mimeType = deviceAsset.mimeType || 'image/jpeg';
        const sizeBytes = deviceAsset.fileSize || 1024 * 256;
        let avatarUrl = deviceAsset.uri;
        try {
          const presign: any = await mediaV2Api.presign({
            kind: 'image',
            mimeType,
            sizeBytes,
          });
          if (presign?.uploadUrl && presign?.mediaId) {
            const blob = await (await fetch(deviceAsset.uri)).blob();
            const upRes = await fetch(presign.uploadUrl, {
              method: 'PUT',
              headers: { 'Content-Type': mimeType },
              body: blob,
            });
            if (!upRes.ok) throw new Error(`Media upload failed: HTTP ${upRes.status}`);
            await mediaV2Api.complete(presign.mediaId);
            const st: any = await mediaV2Api.getStatus(presign.mediaId).catch(() => null);
            const cdn = st?.media?.cdn_url || st?.cdn_url || st?.url || presign?.cdnUrl || presign?.publicUrl;
            if (cdn) avatarUrl = String(cdn);
          }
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
        Alert.alert('Profile Image Updated', 'Your profile image has been updated.', [
          { text: 'OK', onPress: () => router.push('/(tabs)/profile' as never) },
        ]);
        return;
      }
    } catch (err: any) {
      Alert.alert('Publish Failed', err?.message || 'Unable to update profile image.');
    } finally {
      setPublishing(false);
    }
  };

  const onMode = (m: Mode) => {
    setMode(m);
    if (m === 'LIVE') router.push('/live' as never);
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />

      {/* Gallery: x6.83 y451, 416 × 470, radius 25 */}
      <View style={[styles.galleryClip, { top: shift + fx(451) }]}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ height: fx(ROW_Y[8] + TILE_H) + fx(120) }}>
          <Pressable onPress={openDevicePicker} style={[styles.tile, styles.cameraTile, tileBox(0, 0)]} accessibilityLabel="Open camera roll">
            <Image source={A.camera} style={{ position: 'absolute', left: fx(55.17 + 1), top: fx(69 + 2), width: fx(22), height: fx(20) }} />
          </Pressable>
          {COLS.map((col, c) =>
            col.map((src, i) => {
              const r = c === 0 ? i + 1 : i;
              const key = `${c}-${r}`;
              return (
                <Pressable key={key} onPress={() => pick(key, src)} style={[styles.tile, tileBox(c, r)]}>
                  <Image source={src} style={StyleSheet.absoluteFill} contentFit="cover" />
                  {selected === key && (
                    <Image
                      source={A.check}
                      style={{ position: 'absolute', left: fx(199.17 - 140.37), top: fx(223 - 156.61), width: fx(24), height: fx(24) }}
                    />
                  )}
                </Pressable>
              );
            }),
          )}
        </ScrollView>
      </View>

      {/* Preview 430 × 445 */}
      <View style={[styles.preview, { height: shift + fx(445) }]}>
        <Image source={preview} style={StyleSheet.absoluteFill} contentFit="cover" />
      </View>
      <LinearGradient
        colors={['#000000', 'rgba(0,0,0,0)']}
        locations={[0.167, 0.942]}
        style={{ position: 'absolute', left: fx(-12), top: fx(-5), width: fx(442), height: shift + fx(224), opacity: 0.8 }}
        pointerEvents="none"
      />

      <Text style={[styles.title, { top: shift + fx(46) }]}>{MODE_TITLES[mode]}</Text>
      <Pressable
        onPress={() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace((mode === 'PROFILE IMAGE' ? '/(tabs)/profile' : '/(tabs)/explore-screen') as never);
          }
        }}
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
        style={[styles.wandTab, { top: shift + fx(406) }]}
        accessibilityLabel="Edit image"
      >
        <Image source={A.wand} style={{ position: 'absolute', left: fx(12), top: fx(11), width: fx(18), height: fx(18) }} />
      </Pressable>

      <PostEditorModal
        visible={editorOpen}
        previewSource={preview}
        modeLabel={mode}
        publishing={publishing}
        onBack={() => setEditorOpen(false)}
        onPickAnother={() => {
          setEditorOpen(false);
          openDevicePicker();
        }}
        onPublish={publishPost}
      />

      {/* Mode pill: x23 y835, 384 × 60 */}
      {mode === 'PROFILE IMAGE' ? (
        <View style={[styles.modePill, { top: shift + fx(835), alignItems: 'center', justifyContent: 'center' }]}>
          <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(217,217,217,0.2)' }]} />
          <Text style={styles.modeOn}>PROFILE IMAGE</Text>
        </View>
      ) : (
        <View
          style={[
            styles.modePill,
            {
              top: shift + fx(835),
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

const tileBox = (c: number, r: number) => ({
  left: fx(COL_X[c]),
  top: fx(ROW_Y[r]),
  width: fx(COL_W[c]),
  height: fx(TILE_H),
});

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
  tile: { position: 'absolute', borderRadius: fx(26), overflow: 'hidden', backgroundColor: '#D9D9D9' },
  cameraTile: { backgroundColor: '#373737', borderWidth: 1, borderColor: '#565656' },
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

import React, { useCallback, useRef, useState } from 'react';
import {
  FlatList,
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  View,
  ViewToken,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Video as ExpoVideo } from '../../components/media/ExpoVideo';
import { useTabBarHeight } from '../../components/ui/InfliqTabBar';
import { authFonts, fx, infliqFonts } from '../../theme';

/* ──────────────────────────────────────────────────────────────────────────
 * Videos screen: Figma 4:20384 (Shorts) and 4:20564 (Vision).
 * All numbers below are Figma pixels (430 × 932 frame), scaled with fx().
 * ────────────────────────────────────────────────────────────────────────── */

const S = {
  avatar: require('../../assets/figma/shorts/avatar.png'),
  plus: require('../../assets/figma/shorts/plus.svg'),
  verified: require('../../assets/figma/shorts/verified.svg'),
  check: require('../../assets/figma/shorts/check.svg'),
  more: require('../../assets/figma/shorts/more.svg'),
  comment: require('../../assets/figma/shorts/comment.svg'),
  repost: require('../../assets/figma/shorts/repost.svg'),
  share: require('../../assets/figma/shorts/share.svg'),
  like: require('../../assets/figma/shorts/like.svg'),
  poster1: require('../../assets/figma/shorts/poster-1.png'),
};

const V = {
  hero: require('../../assets/figma/vision/hero.png'),
  rizwana: require('../../assets/figma/vision/rizwana.png'),
  heart: require('../../assets/figma/vision/heart.svg'),
  share: require('../../assets/figma/vision/share.svg'),
  download: require('../../assets/figma/vision/download.svg'),
  verified: require('../../assets/figma/vision/verified.svg'),
  play: require('../../assets/figma/vision/play.svg'),
  more1: require('../../assets/figma/vision/more-1.png'),
};

type Short = {
  id: string;
  /** Figma poster (first frame) — Figma cannot export the video itself. */
  poster?: number;
  video?: number;
  caption: string;
  tag: string;
  /** x offset of this item's overlay in Figma (items 2–3 sit 2px further right). */
  dx: number;
  /** x of the hashtag in Figma. */
  tagX: number;
};

const SHORTS: Short[] = [
  { id: 's1', poster: S.poster1, caption: 'Valley Of Nature', tag: '#Nature', dx: 0, tagX: 139 },
  { id: 's2', video: require('../../assets/videos/short-a.mp4'), caption: 'Mexico Z Line road', tag: '#Roadtrip', dx: 2, tagX: 151 },
  { id: 's3', video: require('../../assets/videos/short-b.mp4'), caption: 'Drone View of Horizona', tag: '#Dronephotography', dx: 2, tagX: 191 },
  { id: 's4', video: require('../../assets/videos/short-a.mp4'), caption: 'Random Video', tag: '#Videography', dx: 0, tagX: 139 },
];

/** Top of the overlay block in Figma; it is anchored to the tab bar (Figma y 832). */
const OV_TOP = 500;
const TAB_TOP = 832;
const STATUS_H = 44;

export default function VideosScreen() {
  const [mode, setMode] = useState<'shorts' | 'vision'>('shorts');
  return mode === 'shorts' ? (
    <ShortsView onVision={() => setMode('vision')} />
  ) : (
    <VisionView onShorts={() => setMode('shorts')} />
  );
}

/* ─────────────────────────────── Shorts ─────────────────────────────── */

function ShortsView({ onVision }: { onVision: () => void }) {
  const insets = useSafeAreaInsets();
  const [pageH, setPageH] = useState(0);
  const [active, setActive] = useState(0);
  const topOffset = Math.max(insets.top, fx(STATUS_H)) - fx(STATUS_H);

  const onLayout = (e: LayoutChangeEvent) => setPageH(e.nativeEvent.layout.height);
  const viewCfg = useRef({ itemVisiblePercentThreshold: 60 }).current;
  const onViewable = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    if (viewableItems[0]?.index != null) setActive(viewableItems[0].index);
  }).current;

  return (
    <View style={styles.root} onLayout={onLayout}>
      <StatusBar barStyle="light-content" />
      {pageH > 0 && (
        <FlatList
          data={SHORTS}
          keyExtractor={(s) => s.id}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={pageH}
          getItemLayout={(_, i) => ({ length: pageH, offset: pageH * i, index: i })}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={viewCfg}
          renderItem={({ item, index }) => (
            <ShortItem item={item} height={pageH} active={index === active} />
          )}
        />
      )}

      {/* Shorts | Vision — Figma x123 / x218, y47, DM Sans SemiBold 25 */}
      <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { top: topOffset }]}>
        <Text style={[styles.topTitle, { left: fx(123), top: fx(47) }]}>Shorts</Text>
        <Pressable onPress={onVision} hitSlop={10} style={{ position: 'absolute', left: fx(218), top: fx(47) }}>
          <Text style={[styles.topTitleText, { opacity: 0.5 }]}>Vision</Text>
        </Pressable>
      </View>
    </View>
  );
}

function ShortItem({ item, height, active }: { item: Short; height: number; active: boolean }) {
  const router = useRouter();
  const tabBarH = useTabBarHeight();
  const [liked, setLiked] = useState(false);
  const [following, setFollowing] = useState(false);
  const d = item.dx;
  const p = (x: number, y: number, w: number, h: number) => ({
    position: 'absolute' as const,
    left: fx(x + d),
    top: fx(y - OV_TOP),
    width: fx(w),
    height: fx(h),
  });
  const label = (x: number, y: number) => ({ left: fx(x + d), top: fx(y - OV_TOP) });

  return (
    <View style={{ height, width: '100%', backgroundColor: '#000' }}>
      {item.video ? (
        <ExpoVideo
          source={item.video}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          shouldPlay={active}
          isLooping
          isMuted
        />
      ) : (
        <Image source={item.poster} style={StyleSheet.absoluteFill} contentFit="cover" />
      )}

      {/* Overlay block: Figma y 500 → 832, sitting directly above the tab bar */}
      <View
        pointerEvents="box-none"
        style={{ position: 'absolute', left: 0, right: 0, bottom: tabBarH, height: fx(TAB_TOP - OV_TOP) }}
      >
        {/* Like 2.5 K */}
        <Pressable onPress={() => setLiked((v) => !v)} style={p(363, 504, 36.77, 42.04)} hitSlop={6}>
          <Image source={S.like} style={{ width: '100%', height: '100%', opacity: liked ? 0.6 : 1 }} />
        </Pressable>
        <Text style={[styles.count, label(363, 538.1), { textAlign: 'left' }]}>{liked ? '2.6 K' : '2.5 K'}</Text>

        {/* Comment 256 */}
        <Pressable onPress={() => router.push('/comments' as never)} style={p(366.04, 582, 30.7, 30.7)} hitSlop={6}>
          <Image source={S.comment} style={styles.fill} />
        </Pressable>
        <Text style={[styles.count, label(363, 609.1)]}>256</Text>

        {/* Repost 32 */}
        <Pressable style={p(366.75, 651.75, 29.5, 28.5)} hitSlop={6}>
          <Image source={S.repost} style={styles.fill} />
        </Pressable>
        <Text style={[styles.count, label(363, 679.1)]}>32</Text>

        {/* Share 44 */}
        <Pressable
          onPress={() => Share.share({ message: `Watch ${item.caption} on INFLIQ Shorts!` })}
          style={p(366, 723, 31, 24)}
          hitSlop={6}
        >
          <Image source={S.share} style={styles.fill} />
        </Pressable>
        <Text style={[styles.count, label(363, 748.1)]}>44</Text>

        {/* More */}
        <Pressable style={p(375, 791, 12.86, 32.91)} hitSlop={10}>
          <Image source={S.more} style={styles.fill} />
        </Pressable>

        {/* Creator: avatar 39×40 (image 51×52 incl. ring/shadow) */}
        <Image source={S.avatar} style={p(25, 747, 51, 52)} />
        <Text style={[styles.name, label(81, 763)]}>Rizwana</Text>
        <View style={p(136.96, 764, 13.5, 14)}>
          <Image source={S.verified} style={{ position: 'absolute', left: 0, top: fx(-0.17), width: fx(13.5), height: fx(14.34) }} />
          <Image source={S.check} style={{ position: 'absolute', left: fx(3.3), top: fx(4.75), width: fx(6.91), height: fx(5.08) }} />
        </View>

        {/* Follow 73×27 */}
        <Pressable onPress={() => setFollowing((v) => !v)} style={[p(176, 757, 73, 27), styles.follow]}>
          {following ? (
            <Text style={[styles.followText, { position: 'relative', left: 0, top: 0, textAlign: 'center', lineHeight: fx(25) }]}>
              Following
            </Text>
          ) : (
            <>
              <Image source={S.plus} style={{ position: 'absolute', left: fx(5), top: fx(3), width: fx(20), height: fx(20) }} />
              <Text style={styles.followText}>Follow</Text>
            </>
          )}
        </Pressable>

        {/* Caption */}
        <Text style={[styles.caption, label(29, 804)]}>{item.caption}</Text>
        <Text style={[styles.caption, styles.tag, { left: fx(item.tagX), top: fx(804 - OV_TOP) }]}>{item.tag}</Text>
      </View>
    </View>
  );
}

/* ─────────────────────────────── Vision ─────────────────────────────── */

const SUGGESTED = [
  {
    id: 'vis-2',
    thumb: require('../../assets/figma/vision/thumb-1.png'),
    avatar: require('../../assets/figma/vision/avatar-1.png'),
    duration: '12:45',
    durW: 37,
    title: 'Morning Mist on the Lake | 4K Nature Sounds',
    channel: 'Nature Escapes',
    meta: '1.4M views · 2 days ago',
    playX: 377,
    w: 414,
  },
  {
    id: 'vis-3',
    thumb: require('../../assets/figma/vision/thumb-2.png'),
    avatar: require('../../assets/figma/vision/avatar-2.png'),
    duration: '8:20',
    durW: 33,
    title: 'Coastal Drive to Hidden Coves | 4K Travel Vlog',
    channel: 'Travel Diaries',
    meta: '864K views · 1 day ago',
    playX: 379,
    w: 414,
  },
  {
    id: 'vis-4',
    thumb: require('../../assets/figma/vision/thumb-3.png'),
    avatar: require('../../assets/figma/vision/avatar-3.png'),
    duration: '15:10',
    durW: 35,
    title: 'Forest Stream Sounds for Focus | 4K Nature Relaxation',
    channel: 'Calm Moments',
    meta: '2.1M views · 3 days ago',
    playX: 378,
    w: 415,
  },
];

function VisionView({ onShorts }: { onShorts: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBarH = useTabBarHeight();
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const topOffset = Math.max(insets.top, fx(STATUS_H));
  const open = useCallback((id: string) => router.push(`/vision/${id}` as never), [router]);

  const abs = (x: number, y: number, w?: number, h?: number) => ({
    position: 'absolute' as const,
    left: fx(x),
    top: fx(y),
    ...(w != null ? { width: fx(w) } : null),
    ...(h != null ? { height: fx(h) } : null),
  });

  const pill = (x: number, w: number, icon: number | null, text: string, cx: number, onPress?: () => void) => (
    <Pressable onPress={onPress} style={[abs(x, 16, w, 38), styles.vPill]}>
      {icon != null && <Image source={icon} style={abs(15, 9.5, 19, 19)} />}
      <Text style={[styles.vPillText, { position: 'absolute', left: fx(cx - 40), width: fx(80), top: fx(9) }]}>{text}</Text>
    </Pressable>
  );

  return (
    <View style={styles.vRoot}>
      <StatusBar barStyle="dark-content" />

      {/* TabHeader: white, Figma height 104 (pt 44), items centred in 402px */}
      <View style={[styles.vHeader, { height: topOffset + fx(60), paddingTop: topOffset }]}>
        <Pressable onPress={onShorts} hitSlop={10} style={styles.vTabBtn}>
          <Text style={[styles.topTitleText, { color: 'rgba(9,17,25,0.45)' }]}>Shorts</Text>
        </Pressable>
        <View style={styles.vTabBtn}>
          <Text style={[styles.topTitleText, { color: '#0D1117' }]}>Vision</Text>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ height: fx(1196) + tabBarH + fx(16) }}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero video (Figma video fill; first frame exported as poster) */}
        <Pressable onPress={() => open('vis-1')} style={abs(0, 0, 432, 243)}>
          <Image source={V.hero} style={styles.fill} contentFit="cover" />
        </Pressable>

        <View style={abs(0, 243, 430, 415.594)}>
          <Text style={[styles.vTitle, abs(16, 17, 370)]}>Breathtaking Places on Earth | Peaceful Nature in 4K</Text>

          <Text style={[styles.vMeta, abs(16, 76.5)]}>
            2.5M views · 3 days ago <Text style={styles.vLink}>#Nature</Text>
            {'  '}
            <Text style={styles.vLink}>#Travel</Text>
          </Text>

          {/* Video actions */}
          <View style={abs(16, 94, 398, 70)}>
            {pill(0, 84, V.heart, liked ? '125.1K' : '125K', 54.5, () => setLiked((v) => !v))}
            {pill(92, 91, V.share, 'Share', 58, () =>
              Share.share({ message: 'Breathtaking Places on Earth | Peaceful Nature in 4K — on INFLIQ Vision' }),
            )}
            {pill(191, 85, V.download, saved ? 'Saved' : 'Save', 55, () => setSaved((v) => !v))}
            {pill(284, 45, null, '•••', 22.5)}
          </View>

          {/* Channel row */}
          <View style={[abs(16, 164, 398, 74), styles.vChannel]}>
            <Image source={V.rizwana} style={[abs(0, 14, 45, 45), { borderRadius: fx(22.5) }]} contentFit="cover" />
            <Text style={[styles.vName, abs(55, 15.5)]}>Rizwana</Text>
            <Image source={V.verified} style={abs(118.05, 19.19, 14.43, 15.63)} />
            <Text style={[styles.vSubs, abs(55, 40.25)]}>2.8M subscribers</Text>
            <Pressable
              onPress={() => setSubscribed((v) => !v)}
              style={[abs(303, 17.5, 95, 38), styles.vSubscribe, subscribed && { backgroundColor: '#F0F1F3' }]}
            >
              <Text style={[styles.vSubscribeText, subscribed && { color: '#101318' }]}>
                {subscribed ? 'Subscribed' : 'Subscribe'}
              </Text>
            </Pressable>
          </View>

          {/* Description */}
          <Pressable style={[abs(16, 238, 398, 98.594), styles.vBox]}>
            <Text style={[styles.vDescHead, abs(13, 13)]}>2.5M views · 3 days ago</Text>
            <Text style={[styles.vDesc, abs(13, 33.4, 344)]}>
              Escape into the quiet beauty of wild coastlines, clear water and endless horizons. Filmed in cinematic 4K...
            </Text>
            <Text style={[styles.vDesc, abs(17, 68.2)]}>more</Text>
          </Pressable>

          {/* Comments preview */}
          <Pressable onPress={() => router.push('/comments' as never)} style={[abs(16, 348.59, 392, 67), styles.vBox]}>
            <Text style={[styles.vSmall, { color: '#656B72' }, abs(13, 13)]}>Comments 12K</Text>
            <Text style={[styles.vSmall, abs(13, 36)]}>“This is exactly what I needed today.”</Text>
            <Text style={[styles.vSmall, abs(352.7, 36)]}>›</Text>
          </Pressable>
        </View>

        <Text style={[styles.vMoreTitle, abs(0, 682.59)]}>{'    More like this'}</Text>

        {/* More like this — first card */}
        <Pressable onPress={() => open('vis-5')} style={abs(16, 712, 370, 106.734)}>
          <Image source={V.more1} style={[abs(0, 11, 145, 95.734), { borderRadius: fx(9) }]} contentFit="cover" />
          <Text style={[styles.vMoreCardTitle, abs(231, 31.87, 188)]}>Peaceful Ocean Sounds for Deep Relaxation</Text>
          <Text style={[styles.vMoreMeta, abs(231, 70.87)]}>Wild Earth · 932K views · 1 week ago</Text>
        </Pressable>

        {/* Suggested videos */}
        {SUGGESTED.map((s, i) => (
          <Pressable key={s.id} onPress={() => open(s.id)} style={[abs(16, 842 + i * 122, s.w, 110), styles.vCard]}>
            <View style={[abs(10, 19, 120, 68), styles.vThumb]}>
              <Image source={s.thumb} style={styles.fill} contentFit="cover" />
              <View style={[styles.vDur, { width: fx(s.durW) }]}>
                <Text style={styles.vDurText}>{s.duration}</Text>
              </View>
            </View>
            <View style={abs(142, 10, 238, 86)}>
              <Text numberOfLines={2} style={[styles.vCardTitle, abs(0, 0, 238)]}>{s.title}</Text>
              <Image source={s.avatar} style={abs(0, 46, 40, 40)} />
              <Text numberOfLines={1} style={[styles.vChannelName, abs(48, 49, 190)]}>{s.channel}</Text>
              <Text style={[styles.vCardMeta, abs(48, 67, 190)]}>{s.meta}</Text>
            </View>
            <Image source={V.play} style={abs(s.playX - 1, 41, 24, 24)} />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  fill: { width: '100%', height: '100%' },

  topTitle: {
    position: 'absolute',
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(25),
    lineHeight: fx(29),
    color: '#FFFFFF',
  },
  topTitleText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(25),
    lineHeight: fx(29),
    color: '#FFFFFF',
  },
  count: {
    position: 'absolute',
    width: fx(37),
    textAlign: 'center',
    fontFamily: infliqFonts.extraBold,
    fontSize: fx(15),
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowOffset: { width: 0, height: fx(4) },
    textShadowRadius: fx(14),
  },
  name: {
    position: 'absolute',
    fontFamily: infliqFonts.black,
    fontSize: fx(13),
    color: '#FFFFFF',
  },
  follow: {
    backgroundColor: '#5F03FF',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    borderRadius: fx(13.5),
  },
  followText: {
    position: 'absolute',
    left: fx(25),
    top: fx(5),
    fontFamily: infliqFonts.bold,
    fontSize: fx(12),
    color: '#FFFFFF',
  },
  caption: {
    position: 'absolute',
    fontFamily: infliqFonts.medium,
    fontSize: fx(13),
    color: '#FFFFFF',
  },
  tag: { fontFamily: infliqFonts.black },

  // Vision
  vRoot: { flex: 1, backgroundColor: '#FFFFFF' },
  vHeader: {
    backgroundColor: '#FFFFFF',
    width: fx(402),
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: fx(18),
    zIndex: 2,
  },
  vTabBtn: { height: fx(34), justifyContent: 'center', alignItems: 'center' },
  vTitle: { fontFamily: infliqFonts.bold, fontSize: fx(20), lineHeight: fx(26), color: '#101318' },
  vMeta: { fontFamily: authFonts.regular, fontSize: fx(12), lineHeight: fx(18), color: '#62676E' },
  vLink: { color: '#3158B9' },
  vPill: { backgroundColor: '#F0F1F3', borderRadius: fx(20) },
  vPillText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(13),
    lineHeight: fx(19.5),
    color: '#101318',
    textAlign: 'center',
  },
  vChannel: { borderTopWidth: 1, borderTopColor: '#ECEEF0' },
  vName: { fontFamily: infliqFonts.bold, fontSize: fx(15), lineHeight: fx(22.5), color: '#101318' },
  vSubs: { fontFamily: authFonts.regular, fontSize: fx(11), lineHeight: fx(16.5), color: '#73777C' },
  vSubscribe: { backgroundColor: '#5F03FF', borderRadius: fx(20), alignItems: 'center', justifyContent: 'center' },
  vSubscribeText: { fontFamily: infliqFonts.bold, fontSize: fx(13), lineHeight: fx(19.5), color: '#FFFFFF' },
  vBox: { backgroundColor: '#F1F2F4', borderRadius: fx(12) },
  vDescHead: { fontFamily: authFonts.medium, fontSize: fx(12), lineHeight: fx(17.4), color: '#101318' },
  vDesc: { fontFamily: authFonts.regular, fontSize: fx(12), lineHeight: fx(17.4), color: '#101318' },
  vSmall: { fontFamily: authFonts.regular, fontSize: fx(12), lineHeight: fx(18), color: '#101318' },
  vMoreTitle: { fontFamily: infliqFonts.bold, fontSize: fx(19), lineHeight: fx(28.5), color: '#101318' },
  vMoreCardTitle: { fontFamily: infliqFonts.bold, fontSize: fx(13), lineHeight: fx(16.9), color: '#101318' },
  vMoreMeta: { fontFamily: authFonts.regular, fontSize: fx(10), lineHeight: fx(15), color: '#777C82' },
  vCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D9D9D9', borderRadius: fx(12) },
  vThumb: { borderRadius: fx(8), overflow: 'hidden' },
  vDur: {
    position: 'absolute',
    right: fx(6),
    bottom: fx(6),
    height: fx(19),
    borderRadius: fx(4),
    backgroundColor: 'rgba(0,0,0,0.75)',
  },
  vDurText: {
    position: 'absolute',
    left: fx(6),
    top: fx(2),
    fontFamily: infliqFonts.medium,
    fontSize: fx(10),
    lineHeight: fx(15),
    color: '#FFFFFF',
  },
  vCardTitle: { fontFamily: infliqFonts.bold, fontSize: fx(14), lineHeight: fx(20), color: '#000000' },
  vChannelName: { fontFamily: infliqFonts.bold, fontSize: fx(12), lineHeight: fx(16), color: '#000000' },
  vCardMeta: { fontFamily: infliqFonts.regular, fontSize: fx(11), lineHeight: fx(16), color: '#595959' },
});

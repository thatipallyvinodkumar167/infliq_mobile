import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { ScrollView as GHScrollView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BookingToast } from '../../components/events/BookingToast';
import { EventDiscoveryModal } from '../../components/events/EventDiscoveryModal';
import { InteractiveGlobeMap } from '../../components/home/InteractiveGlobeMap';
import { VerifiedPostModal, type VerifiedPinData } from '../../components/home/VerifiedPostModal';
import { useTabBarHeight } from '../../components/ui/InfliqTabBar';
import { useAuth } from '../../hooks/useAuth';
import { feedV2Api } from '../../services/infliqApi';
import { fx, infliqFonts, useTheme } from '../../theme';

// Figma: Home/Verified/Day (4:19426), Home/Global Pulse/Day (4:19571), Home/Ghost Note/Day "Hashtags" (4:19700).
// All coordinates are Figma px in the 430 × 932 frame, converted with fx().

type HomeTab = 'verified' | 'pulse' | 'hashtags';

const H = {
  chatBtn: require('../../assets/figma/home/chat-btn.svg'),
  searchBtn: require('../../assets/figma/home/search-btn.svg'),
  filterBtn: require('../../assets/figma/home/filter-btn.svg'),
  logo: require('../../assets/figma/home/logo.svg'),
  logoHashtags: require('../../assets/figma/home/logo-hashtags.svg'),
  line: require('../../assets/figma/home/line.svg'),
  play: require('../../assets/figma/home/play-white.svg'),
  playOverlay: require('../../assets/figma/home/play-overlay.svg'),
  badgeBg: require('../../assets/figma/home/badge-bg.svg'),
  badgeCheck: require('../../assets/figma/home/badge-check.svg'),
  mapVerified: require('../../assets/figma/home/map-verified.jpg'),
  mapPulse: require('../../assets/figma/home/pulse/map.jpg'),
  countBubble: require('../../assets/figma/home/pulse/count-bubble.svg'),
  trendWhite: require('../../assets/figma/home/trend-white.svg'),
  trendGreen: require('../../assets/figma/home/trend-green.svg'),
};

// ---------- Verified tab: video pins ----------
type Pin = {
  x: number;
  y: number;
  src: ImageSource;
  border?: number;
  overlay?: ImageSource;
  badge: [number, number];
  playBack?: boolean;
};
const PINS: Pin[] = [
  { x: 319, y: 412, src: require('../../assets/figma/home/pin-1.png'), badge: [34, 36], playBack: true },
  {
    x: 92,
    y: 676,
    src: require('../../assets/figma/home/pin-2.png'),
    overlay: require('../../assets/figma/home/pin-2-overlay.png'),
    badge: [35, 38],
    playBack: true,
  },
  { x: 282, y: 295, src: require('../../assets/figma/home/pin-3.png'), border: 3, badge: [37, 36] },
  { x: 158, y: 383, src: require('../../assets/figma/home/pin-4.png'), badge: [37, 36], playBack: true },
  { x: 336, y: 576, src: require('../../assets/figma/home/pin-5.png'), badge: [34, 36], playBack: true },
  { x: 218, y: 669, src: require('../../assets/figma/home/pin-6.png'), badge: [35, 36], playBack: true },
  { x: 65, y: 460, src: require('../../assets/figma/home/pin-7.png'), badge: [36, 37] },
];

// ---------- Global Pulse tab ----------
type Card = { x: number; y: number; w: number; h: number; src: ImageSource };
type RotCard = { bx: number; by: number; bw: number; bh: number; w: number; h: number; rot: number; src: ImageSource };
type DateBadge = { x: number; y: number; month: string; day: string; rot?: number };
type Avatar = { x: number; y: number; size: 30 | 31; src: ImageSource };

const PULSE_CARDS: Card[] = [
  { x: 41, y: 340, w: 61, h: 67, src: require('../../assets/figma/home/pulse/card-2224.png') },
  { x: 250, y: 298, w: 61, h: 67, src: require('../../assets/figma/home/pulse/card-2225.png') },
  { x: 193, y: 446, w: 48, h: 49, src: require('../../assets/figma/home/pulse/card-2226.png') },
];
const PULSE_STACK_APR: RotCard[] = [
  { bx: 268, by: 434, bw: 68.44, bh: 89.26, w: 88.165, h: 67, rot: 90.94, src: require('../../assets/figma/home/pulse/card-2227.png') },
  { bx: 273, by: 428, bw: 87.82, bh: 102.68, w: 88.165, h: 67, rot: 105.24, src: require('../../assets/figma/home/pulse/card-2228.png') },
  { bx: 273, by: 437, bw: 107.72, bh: 110.66, w: 88.165, h: 67, rot: 129.36, src: require('../../assets/figma/home/pulse/card-2229.png') },
  { bx: 277, by: 456, bw: 110.73, bh: 106.62, w: 88.165, h: 67, rot: 142.91, src: require('../../assets/figma/home/pulse/card-2230.png') },
];
const PULSE_CARD_FEB09: Card = { x: 12, y: 675, w: 79, h: 46, src: require('../../assets/figma/home/pulse/card-2231.png') };
const PULSE_STACK_MAR: RotCard[] = [
  { bx: 116, by: 645, bw: 122.13, bh: 125.75, w: 87.5, h: 96.107, rot: -27.68, src: require('../../assets/figma/home/pulse/card-2232.png') },
  { bx: 134.02, by: 631.84, bw: 110.1, bh: 116.08, w: 87.5, h: 96.107, rot: -15.58, src: require('../../assets/figma/home/pulse/card-2233.png') },
  { bx: 161.72, by: 655.47, bw: 106.66, bh: 113.14, w: 87.5, h: 96.107, rot: 12.83, src: require('../../assets/figma/home/pulse/card-2234.png') },
  { bx: 165.1, by: 665.58, bw: 122.45, bh: 125.99, w: 87.5, h: 96.107, rot: 28.09, src: require('../../assets/figma/home/pulse/card-2235.png') },
];
const PULSE_CARD_MAY: Card = { x: 301, y: 585, w: 116, h: 67, src: require('../../assets/figma/home/pulse/card-2236.png') };

const PULSE_BADGES: DateBadge[] = [
  { x: 45, y: 329, month: 'FEB', day: '14' },
  { x: 254, y: 287, month: 'JAN', day: '31' },
  { x: 197, y: 435, month: 'MAR', day: '23' },
  { x: 276.84, y: 422.32, month: 'APR', day: '20' },
  { x: 53, y: 661, month: 'FEB', day: '09' },
];
// Rotated badges sit centered in their Figma bounding box
const BADGE_MAR18: DateBadge = { x: 247 + 18.34 - 13.5, y: 668 + 18.34 - 13.5, month: 'MAR', day: '18', rot: 28.89 };
const BADGE_MAY02: DateBadge = { x: 377 + 15.12 - 13.5, y: 570 + 15.12 - 13.5, month: 'MAY', day: '02', rot: 7.36 };

const AVATARS_A: Avatar[] = [
  { x: 252, y: 507, size: 30, src: require('../../assets/figma/home/pulse/avatar-428.png') },
  { x: 129, y: 732, size: 30, src: require('../../assets/figma/home/pulse/avatar-429.png') },
  { x: 266, y: 507, size: 31, src: require('../../assets/figma/home/pulse/avatar-430.png') },
  { x: 144, y: 732, size: 31, src: require('../../assets/figma/home/pulse/avatar-431.png') },
  { x: 285, y: 509, size: 30, src: require('../../assets/figma/home/pulse/avatar-432.png') },
  { x: 160, y: 734, size: 30, src: require('../../assets/figma/home/pulse/avatar-434.png') },
  { x: 175, y: 735, size: 30, src: require('../../assets/figma/home/pulse/avatar-435.png') },
];
const AVATARS_MAY: Avatar[] = [
  { x: 285, y: 637, size: 30, src: require('../../assets/figma/home/pulse/avatar-436.png') },
  { x: 299, y: 637, size: 31, src: require('../../assets/figma/home/pulse/avatar-437.png') },
  { x: 315, y: 639, size: 30, src: require('../../assets/figma/home/pulse/avatar-438.png') },
  { x: 329, y: 640, size: 30, src: require('../../assets/figma/home/pulse/avatar-439.png') },
  { x: 343, y: 641, size: 30, src: require('../../assets/figma/home/pulse/avatar-440.png') },
];

// ---------- Hashtags tab ----------
const GRAD = {
  violet: ['#5F03FF', '#8D57FF'] as const,
  coral: ['#FF506B', '#FF8C61'] as const,
  blue: ['#007AFF', '#6FB5FF'] as const,
  green: ['#17A673', '#71D5B0'] as const,
  amber: ['#FF9F0A', '#FFD166'] as const,
};
const HERO_CARDS = [
  { pill: 'Trending #1', delta: '+18%', tag: '#DesignThinking', cat: 'Design', views: '24.8M views', colors: GRAD.violet },
  { pill: 'Fastest rising', delta: '+12%', tag: '#FutureOfAI', cat: 'Technology', views: '18.2M views', colors: GRAD.coral },
  { pill: 'Top Growth', delta: '+9%', tag: '#CreatorEconomy', cat: 'Business', views: '12.6M views', colors: GRAD.blue },
  { pill: 'Community Pick', delta: '+8%', tag: '#DigitalCulture', cat: 'Culture', views: '7.8M views', colors: GRAD.amber },
];
const CHIPS = ['All', 'Technology', 'Design', 'Culture', 'Business'];
const TRENDING = [
  { tag: '#DesignThinking', cat: 'Design', sub: 'Design · Trending', count: '24.8M', delta: '+18%', colors: GRAD.violet },
  { tag: '#FutureOfAI', cat: 'Technology', sub: 'Technology · Hot', count: '18.2M', delta: '+12%', colors: GRAD.coral },
  { tag: '#CreatorEconomy', cat: 'Business', sub: 'Business', count: '12.6M', delta: '+9%', colors: GRAD.blue },
  { tag: '#BuildInPublic', cat: 'Business', sub: 'Business · Entrepreneurship', count: '9.4M', delta: '+7%', colors: GRAD.green },
  { tag: '#DigitalCulture', cat: 'Culture', sub: 'Culture', count: '7.8M', delta: '+5%', colors: GRAD.amber },
  { tag: '#SpatialUI', cat: 'Design', sub: 'Design · UI/UX', count: '6.5M', delta: '+11%', colors: GRAD.violet },
  { tag: '#MobileDev', cat: 'Technology', sub: 'Technology · Engineering', count: '5.9M', delta: '+6%', colors: GRAD.blue },
  { tag: '#StreetStories', cat: 'Culture', sub: 'Culture · Community', count: '4.3M', delta: '+4%', colors: GRAD.coral },
];

const FIGMA_TOP = 40; // y of the header circles

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const [tab, setTab] = useState<HomeTab>('verified');
  const [chip, setChip] = useState('All');
  const [eventsModalOpen, setEventsModalOpen] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<string | undefined>('evt-starlight-trek');
  const [activeVerifiedPin, setActiveVerifiedPin] = useState<VerifiedPinData | null>(null);

  useEffect(() => {
    if (tab === 'verified') feedV2Api.verified().catch(() => {});
    else if (tab === 'pulse') feedV2Api.globalPulse().catch(() => {});
    else if (tab === 'hashtags') feedV2Api.ghostNotes().catch(() => {});
  }, [tab]);

  const openEventDiscovery = (eventId?: string) => {
    setSelectedEventId(eventId || 'evt-starlight-trek');
    setEventsModalOpen(true);
  };

  // Shift the whole Figma frame down if the status bar is taller than Figma's 40px.
  const shift = Math.max(insets.top, fx(FIGMA_TOP)) - fx(FIGMA_TOP);
  const y = (fy: number) => shift + fx(fy);
  const abs = (x: number, fy: number, w: number, h: number) => ({
    position: 'absolute' as const,
    left: fx(x),
    top: y(fy),
    width: fx(w),
    height: fx(h),
  });

  // w = room up to the next tab, so Android never clips the label while the custom font loads.
  const tabs: { key: HomeTab; label: string; x: number; w: number }[] = [
    { key: 'verified', label: 'Verified', x: 31, w: 110 },
    { key: 'pulse', label: 'Global Pulse', x: 145, w: 150 },
    { key: 'hashtags', label: 'Hashtags', x: 299, w: 128 },
  ];

  const renderRotCard = (c: RotCard, i: number, eventId = 'evt-starlight-trek') => (
    <TouchableOpacity
      key={i}
      activeOpacity={0.9}
      onPress={() => openEventDiscovery(eventId)}
      style={[
        styles.pulseCard,
        {
          position: 'absolute',
          left: fx(c.bx + c.bw / 2 - c.w / 2),
          top: y(c.by + c.bh / 2 - c.h / 2),
          width: fx(c.w),
          height: fx(c.h),
          transform: [{ rotate: `${c.rot}deg` }],
        },
      ]}
    >
      <Image source={c.src} style={styles.fill} contentFit="cover" />
    </TouchableOpacity>
  );

  const renderCard = (c: Card, key: string, eventId = 'evt-design-atelier') => (
    <TouchableOpacity
      key={key}
      activeOpacity={0.9}
      onPress={() => openEventDiscovery(eventId)}
      style={[styles.pulseCard, abs(c.x, c.y, c.w, c.h)]}
    >
      <Image source={c.src} style={styles.fill} contentFit="cover" />
    </TouchableOpacity>
  );

  const renderBadge = (b: DateBadge, key: string) => (
    <View
      key={key}
      style={[abs(b.x, b.y, 27, 27), styles.dateBadge, b.rot ? { transform: [{ rotate: `${b.rot}deg` }] } : null]}
    >
      <View style={styles.dateTop} />
      <Text style={[styles.dateText, { color: '#FFFFFF', top: fx(1) }]}>{b.month}</Text>
      <Text style={[styles.dateText, { color: '#000000', top: fx(14) }]}>{b.day}</Text>
    </View>
  );

  const renderAvatar = (a: Avatar, i: number) => (
    <Image
      key={i}
      source={a.src}
      style={[abs(a.x + 0.29 - a.size * 0.1333, a.y + 0.29, a.size * 1.2667, a.size * 1.2667), { transform: [{ rotate: '-1.13deg' }] }]}
    />
  );

  const renderCount = (x: number, fy: number, n: string) => (
    <View key={n} style={abs(x - 4, fy, 29, 29)}>
      <Image source={H.countBubble} style={styles.fill} />
      <Text style={[styles.countText, { left: fx(4), width: fx(21), top: fx(4) }]}>{n}</Text>
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.surfaceDefault }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      {/* Map backgrounds (Figma 4:19427 / 4:19572) */}
      {tab === 'verified' && <Image source={H.mapVerified} style={abs(-421, -82, 1305, 914)} contentFit="cover" />}

      {/* ---------- Verified pins ---------- */}
      {tab === 'verified' &&
        PINS.map((p, i) => (
          <TouchableOpacity
            key={i}
            activeOpacity={0.85}
            onPress={() =>
              setActiveVerifiedPin({
                id: `pin-${i}`,
                image: p.src,
                author: (user as any)?.displayName || user?.name || user?.username || 'Verified Creator',
                caption:
                  "Great Nicobar Island is one of the most beautiful places I have ever seen. I will do everything I can to protect it from those who seek to destroy India's incredible ecological wealth.",
                hashtags: ['#Landscape', '#Nature', '#Colors', '#Infliq'],
              })
            }
            style={abs(p.x, p.y, 56, 58)}
          >
            <View style={[styles.pin, { borderWidth: fx(p.border ?? 2) }]}>
              <Image source={p.src} style={styles.fill} contentFit="cover" />
              {p.overlay ? <Image source={p.overlay} style={styles.pinOverlay} contentFit="cover" /> : null}
            </View>
            {/* Play triangles: 26.45 box at (+12.77, +13.68), rotated 90° */}
            {[p.playBack ? H.play : null, H.playOverlay].map((src, k) =>
              src ? (
                <View key={k} style={styles.playBox} pointerEvents="none">
                  <Image source={src} style={styles.playTri} />
                </View>
              ) : null,
            )}
            <View style={[styles.badge, { left: fx(p.badge[0]), top: fx(p.badge[1]) }]}>
              <Image source={H.badgeBg} style={styles.fill} />
              <Image source={H.badgeCheck} style={styles.badgeCheck} />
            </View>
          </TouchableOpacity>
        ))}

      {/* ---------- Global Pulse interactive globe/map with pan & zoom ---------- */}
      {tab === 'pulse' && (
        <InteractiveGlobeMap
          mapSource={H.mapPulse}
          mapStyle={abs(-376.3, -72.6, 1589, 1059)}
          bottomOffset={tabBarHeight}
        >
          {PULSE_CARDS.map((c, i) => renderCard(c, `c${i}`, 'evt-design-atelier'))}
          {PULSE_BADGES.slice(0, 3).map((b, i) => renderBadge(b, `b${i}`))}
          {PULSE_STACK_APR.map((c, i) => renderRotCard(c, i, 'evt-starlight-trek'))}
          {renderBadge(PULSE_BADGES[3], 'apr')}
          {renderCard(PULSE_CARD_FEB09, 'feb09', 'evt-neon-nights')}
          {renderBadge(PULSE_BADGES[4], 'feb09b')}
          {PULSE_STACK_MAR.map((c, i) => renderRotCard(c, i, 'evt-neon-nights'))}
          {renderBadge(BADGE_MAR18, 'mar18')}
          {AVATARS_A.map(renderAvatar)}
          {renderCount(356, 496, '88')}
          {renderCount(226, 758, '16')}
          {renderCard(PULSE_CARD_MAY, 'may', 'evt-tech-conf')}
          {renderBadge(BADGE_MAY02, 'may02')}
          {AVATARS_MAY.map(renderAvatar)}
          {renderCount(391, 628, '30')}
        </InteractiveGlobeMap>
      )}

      {/* Top white fade 4:19432: white (70.65%) → transparent (93.86%), opacity 0.9, y −13…263 */}
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(255,255,255,0.9)', 'rgba(255,255,255,0.9)', 'rgba(255,255,255,0)']}
        locations={[0, y(182) / y(246), 1]}
        style={[styles.topFade, { height: y(246) }]}
      />

      {/* ---------- Hashtags content 4:19739 ---------- */}
      {tab === 'hashtags' && (
        <ScrollView
          nestedScrollEnabled
          style={{ position: 'absolute', left: 0, right: 0, top: y(168), bottom: 0, zIndex: 5 }}
          contentContainerStyle={{ paddingTop: fx(28), paddingBottom: fx(140) + insets.bottom }}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ paddingHorizontal: fx(24) }}>
            <Text style={styles.livePulse}>LIVE PULSE</Text>
            <Text style={styles.hotTitle}>Hot right now</Text>

            <View style={{ marginTop: fx(20), gap: fx(12) }}>
              {(chip === 'All' ? HERO_CARDS.slice(0, 2) : HERO_CARDS.filter((c) => c.cat === chip)).map((c) => (
                <TouchableOpacity
                  key={c.tag}
                  activeOpacity={0.9}
                  onPress={() => router.push(`/hashtag/${c.tag.slice(1)}` as never)}
                  style={styles.heroShadow}
                >
                  <LinearGradient colors={c.colors} start={{ x: 0.3, y: 0 }} end={{ x: 0.7, y: 1 }} style={styles.heroCard}>
                    <Text style={styles.heroHash}>#</Text>
                    <View style={styles.heroTop}>
                      <View style={styles.heroPill}>
                        <Text style={styles.heroPillText}>{c.pill.toUpperCase()}</Text>
                      </View>
                      <View style={styles.heroDelta}>
                        <Image source={H.trendWhite} style={{ width: fx(18), height: fx(18) }} />
                        <Text style={styles.heroDeltaText}>{c.delta}</Text>
                      </View>
                    </View>
                    <Text style={styles.heroTag}>{c.tag}</Text>
                    <View style={styles.heroFooter}>
                      <Text style={styles.heroMeta}>{c.cat}</Text>
                      <Text style={styles.heroMeta}>{c.views}</Text>
                    </View>
                  </LinearGradient>
                </TouchableOpacity>
              ))}
            </View>

            <View style={[styles.sectionRow, { marginTop: fx(36) }]}>
              <Text style={styles.sectionTitle}>Trending hashtags</Text>
              <TouchableOpacity onPress={() => setChip('All')}>
                <Text style={styles.viewAll}>View all</Text>
              </TouchableOpacity>
            </View>
          </View>

          <GHScrollView
            horizontal
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            style={{ width: '100%', marginTop: fx(16) }}
            contentContainerStyle={{ paddingHorizontal: fx(24), gap: fx(8), paddingBottom: fx(8) }}
          >
            {CHIPS.map((c) => {
              const on = chip === c;
              return (
                <TouchableOpacity
                  key={c}
                  onPress={() => setChip(c)}
                  style={[styles.chip, { backgroundColor: on ? '#000000' : '#F3F3F3' }]}
                >
                  <Text style={[styles.chipText, { color: on ? '#FFFFFF' : 'rgba(0,0,0,0.55)' }]}>{c}</Text>
                </TouchableOpacity>
              );
            })}
          </GHScrollView>

          <View style={[styles.listCard, { marginHorizontal: fx(24) }]}>
            {(chip === 'All' ? TRENDING : TRENDING.filter((t) => t.cat === chip)).map((t, i, arr) => (
              <TouchableOpacity
                key={t.tag}
                onPress={() => router.push(`/hashtag/${t.tag.slice(1)}` as never)}
                style={[styles.listRow, i < arr.length - 1 && styles.listRowBorder]}
              >
                <Text style={styles.rank}>{i + 1}</Text>
                <LinearGradient colors={t.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hashIcon}>
                  <Text style={styles.hashIconText}>#</Text>
                </LinearGradient>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTag} numberOfLines={1}>
                    {t.tag}
                  </Text>
                  <Text style={styles.rowSub}>{t.sub}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.rowCount}>{t.count}</Text>
                  <View style={styles.rowDelta}>
                    <Image source={H.trendGreen} style={{ width: fx(18), height: fx(18) }} />
                    <Text style={styles.rowDeltaText}>{t.delta}</Text>
                  </View>
                </View>
                <View style={styles.rowDot} />
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      )}

      {/* ---------- Header (shared) ---------- */}
      <TouchableOpacity
        accessibilityLabel="Messages"
        onPress={() => router.push('/chat' as never)}
        style={abs(23, 41, 48, 48)}
      >
        <Image source={H.chatBtn} style={styles.fill} />
      </TouchableOpacity>

      <TouchableOpacity onLongPress={toggleTheme} activeOpacity={0.9} style={abs(174.67, 59, 81.38, 21)}>
        <Image
          source={tab === 'hashtags' ? H.logoHashtags : H.logo}
          style={[styles.fill, theme.isDark && { tintColor: '#FFFFFF' }]}
          contentFit="contain"
        />
      </TouchableOpacity>

      {tab === 'hashtags' ? (
        <TouchableOpacity accessibilityLabel="Search" onPress={() => router.push('/search' as never)} style={abs(360, 40, 48, 48)}>
          <Image source={H.searchBtn} style={styles.fill} />
        </TouchableOpacity>
      ) : (
        <>
          <TouchableOpacity accessibilityLabel="Search" onPress={() => router.push('/search' as never)} style={abs(303.33, 40, 48, 48)}>
            <Image source={H.searchBtn} style={styles.fill} />
          </TouchableOpacity>
          {/* Filter svg includes its drop shadow: 84px drawn at (−18, −18) */}
          <TouchableOpacity accessibilityLabel="Filter" style={abs(359.67, 40, 48, 48)}>
            <Image source={H.filterBtn} style={{ position: 'absolute', left: fx(-18), top: fx(-18), width: fx(84), height: fx(84) }} />
          </TouchableOpacity>
        </>
      )}

      {/* Divider line 4:19451: 508 wide, centered, y=120 */}
      <Image source={H.line} style={abs(-39, 119.5, 508, 1)} pointerEvents="none" />

      {/* Tabs: DM Sans Bold 18, active #5F03FF, inactive black 33–40% */}
      {tabs.map((t) => {
        const on = tab === t.key;
        // Figma inactive opacities: Verified 0.4; Global Pulse 0.33 (0.4 on Hashtags); Hashtags 0.33
        const dim = t.key === 'verified' || (t.key === 'pulse' && tab === 'hashtags') ? 0.4 : 0.33;
        return (
          <TouchableOpacity
            key={t.key}
            onPress={() => setTab(t.key)}
            style={{ position: 'absolute', left: fx(t.x), top: y(139), width: fx(t.w) }}
          >
            <Text style={[styles.tabText, on ? { color: '#5F03FF' } : { color: '#000000', opacity: dim }]}>{t.label}</Text>
          </TouchableOpacity>
        );
      })}

      <EventDiscoveryModal
        visible={eventsModalOpen}
        initialEventId={selectedEventId}
        onClose={() => setEventsModalOpen(false)}
      />
      <VerifiedPostModal
        visible={!!activeVerifiedPin}
        pin={activeVerifiedPin}
        onClose={() => setActiveVerifiedPin(null)}
      />
      <BookingToast />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  topFade: { position: 'absolute', top: 0, left: 0, right: 0 },
  tabText: { fontFamily: infliqFonts.bold, fontSize: fx(18) },
  // Verified pins: 50.16 square, radius 15, #EAFF00 border, shadow 0 4 4 #6004FF78
  pin: {
    width: fx(50.16),
    height: fx(50.16),
    borderRadius: fx(15),
    borderColor: '#EAFF00',
    backgroundColor: '#00B2FF',
    overflow: 'hidden',
    shadowColor: '#6004FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.47,
    shadowRadius: 4,
    elevation: 6,
  },
  pinOverlay: { position: 'absolute', left: 0, top: 0, width: fx(50), height: fx(51), borderRadius: fx(14) },
  playBox: {
    position: 'absolute',
    left: fx(12.77),
    top: fx(13.68),
    width: fx(26.45),
    height: fx(26.45),
    transform: [{ rotate: '90deg' }],
  },
  playTri: { position: 'absolute', left: '12.22%', top: '7.56%', width: '75.56%', height: '67.44%' },
  badge: { position: 'absolute', width: fx(20), height: fx(20) },
  badgeCheck: { position: 'absolute', left: fx(2), top: fx(2), width: fx(16), height: fx(16) },
  // Global Pulse cards: white 4px border, radius 6, shadow 0 4 4 rgba(0,0,0,.25)
  exploreEventsPill: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: '#5F03FF',
    paddingHorizontal: fx(16),
    paddingVertical: fx(9),
    borderRadius: fx(999),
    shadowColor: '#5F03FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  exploreEventsText: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(13),
    color: '#FFFFFF',
  },
  pulseCard: {
    borderWidth: fx(4),
    borderColor: '#FFFFFF',
    borderRadius: fx(6),
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  dateBadge: { backgroundColor: '#FFFFFF', borderRadius: fx(5), overflow: 'hidden' },
  dateTop: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    height: fx(13.5),
    backgroundColor: '#FF6B6B',
  },
  dateText: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    fontFamily: infliqFonts.black,
    fontSize: fx(10),
    lineHeight: fx(13),
  },
  countText: {
    position: 'absolute',
    textAlign: 'center',
    fontFamily: infliqFonts.black,
    fontSize: fx(10),
    lineHeight: fx(13),
    color: '#000000',
  },
  // Hashtags
  livePulse: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(12),
    lineHeight: fx(18),
    letterSpacing: fx(1.92),
    color: '#5F03FF',
  },
  hotTitle: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(28),
    lineHeight: fx(35),
    letterSpacing: fx(-0.98),
    color: '#0A0A0A',
    marginTop: fx(4),
  },
  heroShadow: {
    borderRadius: fx(26),
    shadowColor: '#5F03FF',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.15,
    shadowRadius: 35,
    elevation: 8,
  },
  heroCard: { height: fx(164), width: fx(383), borderRadius: fx(26), overflow: 'hidden' },
  heroHash: {
    position: 'absolute',
    left: fx(307.91),
    top: fx(-32),
    fontFamily: infliqFonts.bold,
    fontSize: fx(116),
    lineHeight: fx(116),
    color: 'rgba(255,255,255,0.1)',
  },
  heroTop: {
    position: 'absolute',
    left: fx(20),
    top: fx(24),
    width: fx(349),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroPill: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 999,
    paddingHorizontal: fx(12),
    paddingVertical: fx(6),
  },
  heroPillText: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(11),
    lineHeight: fx(16.5),
    letterSpacing: fx(1.32),
    color: '#FFFFFF',
  },
  heroDelta: {
    backgroundColor: 'rgba(0,0,0,0.15)',
    borderRadius: 999,
    paddingHorizontal: fx(10),
    paddingVertical: fx(6),
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(4),
  },
  heroDeltaText: { fontFamily: infliqFonts.regular, fontSize: fx(12), lineHeight: fx(18), color: '#FFFFFF' },
  heroTag: {
    position: 'absolute',
    left: fx(20),
    top: fx(86.25),
    fontFamily: infliqFonts.regular,
    fontSize: fx(21),
    lineHeight: fx(31.5),
    letterSpacing: fx(-0.525),
    color: '#FFFFFF',
  },
  heroFooter: {
    position: 'absolute',
    left: fx(20),
    top: fx(122),
    width: fx(350),
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  heroMeta: { fontFamily: infliqFonts.regular, fontSize: fx(12), lineHeight: fx(18), color: 'rgba(255,255,255,0.75)' },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: fx(362) },
  sectionTitle: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(21),
    lineHeight: fx(31.5),
    letterSpacing: fx(-0.525),
    color: '#0A0A0A',
  },
  viewAll: { fontFamily: infliqFonts.regular, fontSize: fx(13), lineHeight: fx(19.5), color: '#5F03FF' },
  chip: {
    height: fx(35.5),
    borderRadius: 999,
    paddingHorizontal: fx(16),
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontFamily: infliqFonts.regular, fontSize: fx(13), lineHeight: fx(19.5) },
  listCard: {
    marginTop: fx(12),
    width: fx(382),
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.07)',
    borderRadius: fx(24),
    overflow: 'hidden',
  },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: fx(12), padding: fx(16) },
  listRowBorder: { borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.06)' },
  rank: {
    width: fx(20),
    textAlign: 'center',
    fontFamily: infliqFonts.regular,
    fontSize: fx(13),
    lineHeight: fx(19.5),
    color: 'rgba(0,0,0,0.3)',
  },
  hashIcon: {
    width: fx(44),
    height: fx(44),
    borderRadius: fx(14),
    alignItems: 'center',
    justifyContent: 'center',
  },
  hashIconText: { fontFamily: infliqFonts.regular, fontSize: fx(22), lineHeight: fx(33), color: '#FFFFFF' },
  rowTag: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(15),
    lineHeight: fx(22.5),
    letterSpacing: fx(-0.225),
    color: '#0A0A0A',
  },
  rowSub: { fontFamily: infliqFonts.regular, fontSize: fx(12), lineHeight: fx(18), color: 'rgba(0,0,0,0.4)', marginTop: fx(2) },
  rowCount: { fontFamily: infliqFonts.regular, fontSize: fx(13), lineHeight: fx(19.5), color: '#0A0A0A' },
  rowDelta: { flexDirection: 'row', alignItems: 'center', gap: fx(2), marginTop: fx(2) },
  rowDeltaText: { fontFamily: infliqFonts.regular, fontSize: fx(11), lineHeight: fx(16.5), color: '#17A673' },
  rowDot: { width: fx(8), height: fx(8), borderRadius: fx(4), backgroundColor: 'rgba(0,0,0,0.1)', marginLeft: fx(4) },
});

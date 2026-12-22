import React, { useMemo, useState } from 'react';
import {
  Dimensions,
  Image,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { WebView } from 'react-native-webview';
import { BadgeCheck, ListFilter, MessageCircle, Play, Search, TrendingUp } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../theme';

type HomeTopTab = 'verified' | 'global_pulse' | 'hashtags';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

const VERIFIED_PINS = [
  { id: 'v1', top: SCREEN_H * 0.28, left: SCREEN_W * 0.64, img: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=240&q=80' },
  { id: 'v2', top: SCREEN_H * 0.39, left: SCREEN_W * 0.34, img: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=240&q=80' },
  { id: 'v3', top: SCREEN_H * 0.43, left: SCREEN_W * 0.72, img: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=240&q=80' },
  { id: 'v4', top: SCREEN_H * 0.49, left: SCREEN_W * 0.13, img: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=240&q=80' },
  { id: 'v5', top: SCREEN_H * 0.61, left: SCREEN_W * 0.75, img: 'https://images.unsplash.com/photo-1507608616759-54f48f0af0ee?w=240&q=80' },
  { id: 'v6', top: SCREEN_H * 0.72, left: SCREEN_W * 0.2, img: 'https://images.unsplash.com/photo-1474511320723-9a56873867b5?w=240&q=80' },
  { id: 'v7', top: SCREEN_H * 0.71, left: SCREEN_W * 0.5, img: 'https://images.unsplash.com/photo-1541701494587-cb58502866ab?w=240&q=80' },
];

const PULSE_CLUSTERS = [
  { id: 'p1', top: SCREEN_H * 0.27, left: SCREEN_W * 0.56, month: 'JAN', day: '31', count: null, stacked: false, avatars: [], img: 'https://images.unsplash.com/photo-1505118380757-91f5f5632de0?w=280&q=80' },
  { id: 'p2', top: SCREEN_H * 0.34, left: SCREEN_W * 0.08, month: 'FEB', day: '14', count: null, stacked: false, avatars: [], img: 'https://images.unsplash.com/photo-1551183053-bf91a1d81141?w=280&q=80' },
  { id: 'p3', top: SCREEN_H * 0.45, left: SCREEN_W * 0.42, month: 'MAR', day: '23', count: null, stacked: false, avatars: [], img: 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=280&q=80' },
  {
    id: 'p4',
    top: SCREEN_H * 0.44,
    left: SCREEN_W * 0.64,
    month: 'APR',
    day: '20',
    count: 88,
    stacked: true,
    avatars: [
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=80&q=80',
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80&q=80',
    ],
    img: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=300&q=80',
  },
  {
    id: 'p5',
    top: SCREEN_H * 0.61,
    left: SCREEN_W * 0.65,
    month: 'MAY',
    day: '02',
    count: 30,
    stacked: true,
    avatars: [
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=80&q=80',
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=80&q=80',
      'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=80&q=80',
    ],
    img: 'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=300&q=80',
  },
  {
    id: 'p6',
    top: SCREEN_H * 0.67,
    left: SCREEN_W * 0.34,
    month: 'MAR',
    day: '18',
    count: 16,
    stacked: true,
    avatars: [
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=80&q=80',
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=80&q=80',
    ],
    img: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?w=300&q=80',
  },
  { id: 'p7', top: SCREEN_H * 0.71, left: SCREEN_W * 0.04, month: 'FEB', day: '09', count: null, stacked: false, avatars: [], img: 'https://images.unsplash.com/photo-1513151233558-d860c5398176?w=280&q=80' },
];

const HASHTAG_CATS = ['All', 'Technology', 'Design', 'Culture', 'Business'];

const TRENDING_LIST = [
  { rank: 1, tag: 'DesignThinking', cat: 'Design', status: 'Trending', views: '24.8M', growth: '+18%' },
  { rank: 2, tag: 'FutureOfAI', cat: 'Technology', status: 'Fastest Rising', views: '18.2M', growth: '+12%' },
  { rank: 3, tag: 'MinimalUI', cat: 'Design', status: 'Trending', views: '11.4M', growth: '+9%' },
  { rank: 4, tag: 'CreatorEconomy', cat: 'Business', status: 'Hot', views: '9.1M', growth: '+15%' },
  { rank: 5, tag: 'StreetCinema', cat: 'Culture', status: 'Trending', views: '7.6M', growth: '+7%' },
];

function buildMapHtml(isDark: boolean, isGlobalPulse: boolean): string {
  // Real street map tiles (zero API key required):
  // Light: CartoDB Voyager (crisp green parks, blue water, white roads matching Figma 4:19426 / 4:19571)
  // Dark: CartoDB Dark Matter (deep midnight slate roads matching Figma 3:19953)
  const tileUrl = isDark
    ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
    : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
  const center = isGlobalPulse ? '[10.45, 105.65]' : '[1.425, 103.795]';
  const zoom = isGlobalPulse ? 8 : 13;
  const bg = isDark ? '#1A202C' : '#DCEBD6';

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: ${bg}; overflow: hidden; }
    .leaflet-control-attribution, .leaflet-control-zoom { display: none !important; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    var map = L.map('map', { zoomControl: false, attributionControl: false }).setView(${center}, ${zoom});
    L.tileLayer('${tileUrl}', { maxZoom: 19, subdomains: 'abcd' }).addTo(map);
  </script>
</body>
</html>`;
}

// Matches Figma 4:19426 / 3:19953 (Verified Map), 4:19571 (Global Pulse Map), 4:19700 (Hashtags Live Pulse)
export default function HomeMapPulseScreen() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<HomeTopTab>('verified');
  const [selectedCat, setSelectedCat] = useState('All');

  const isMapTab = activeTab === 'verified' || activeTab === 'global_pulse';
  const mapHtml = useMemo(
    () => buildMapHtml(theme.isDark, activeTab === 'global_pulse'),
    [theme.isDark, activeTab]
  );

  const filteredHashtags =
    selectedCat === 'All'
      ? TRENDING_LIST
      : TRENDING_LIST.filter((h) => h.cat === selectedCat);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.surfaceDefault }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      {/* Real Interactive Street Map Background for Verified & Global Pulse */}
      {isMapTab ? (
        <View style={styles.mapBgContainer}>
          <WebView
            key={`${theme.isDark ? 'dark' : 'light'}-${activeTab}`}
            originWhitelist={['*']}
            source={{ html: mapHtml }}
            style={styles.mapWebView}
            scrollEnabled={false}
            javaScriptEnabled
            domStorageEnabled
          />
        </View>
      ) : null}

      {/* Top Gradient Fade over Map + Exact Figma Header */}
      <LinearGradient
        colors={
          isMapTab
            ? theme.isDark
              ? ['rgba(11,13,24,0.95)', 'rgba(11,13,24,0.75)', 'rgba(11,13,24,0)']
              : ['rgba(255,255,255,0.96)', 'rgba(255,255,255,0.82)', 'rgba(255,255,255,0)']
            : [theme.colors.surfaceDefault, theme.colors.surfaceDefault, theme.colors.surfaceDefault]
        }
        style={styles.topOverlay}
      >
        <SafeAreaView edges={['top']}>
          {/* Header: Left Chat Bubble Circle (with red dot) | Center INFLIQ | Right Search + Filter circles */}
          <View style={styles.header}>
            <TouchableOpacity
              onPress={() => router.push('/chat' as never)}
              style={[
                styles.circleBtn,
                { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.14)' : '#E5E7EB' },
              ]}
            >
              <MessageCircle
                size={19}
                color={theme.isDark ? '#FFFFFF' : '#101828'}
                fill={theme.isDark ? '#FFFFFF' : '#101828'}
              />
              <View style={styles.redDot} />
            </TouchableOpacity>

            <TouchableOpacity onLongPress={toggleTheme} activeOpacity={0.8}>
              <Text style={[styles.brandTitle, { color: theme.colors.textPrimary }]}>INFLIQ</Text>
            </TouchableOpacity>

            <View style={styles.rightBtns}>
              <TouchableOpacity
                onPress={() => router.push('/search' as never)}
                style={[
                  styles.circleBtn,
                  { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.14)' : '#E5E7EB' },
                ]}
              >
                <Search size={19} color={theme.colors.textPrimary} />
              </TouchableOpacity>
              {isMapTab ? (
                <TouchableOpacity
                  onPress={toggleTheme}
                  style={[
                    styles.circleBtn,
                    { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.14)' : '#E5E7EB' },
                  ]}
                  accessibilityLabel="Toggle light or dark map theme"
                >
                  <ListFilter size={19} color={theme.colors.textPrimary} />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          {/* Exact 3 Figma Top Tabs: Verified | Global Pulse | Hashtags */}
          <View style={styles.tabsRow}>
            {(
              [
                { key: 'verified', label: 'Verified' },
                { key: 'global_pulse', label: 'Global Pulse' },
                { key: 'hashtags', label: 'Hashtags' },
              ] as const
            ).map((t) => {
              const active = activeTab === t.key;
              return (
                <TouchableOpacity key={t.key} onPress={() => setActiveTab(t.key)} style={styles.tabBtn}>
                  <Text
                    style={[
                      styles.tabLabel,
                      {
                        color: active ? theme.colors.primary : theme.isDark ? '#9CA3AF' : '#6B7280',
                        fontWeight: active ? '700' : '600',
                      },
                    ]}
                  >
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </SafeAreaView>
      </LinearGradient>

      {/* TAB 1: VERIFIED MAP PINS (Figma 4:19426 Light / 3:19953 Dark) */}
      {activeTab === 'verified' && (
        <View style={styles.mapLayer} pointerEvents="box-none">
          {VERIFIED_PINS.map((pin) => (
            <TouchableOpacity
              key={pin.id}
              activeOpacity={0.9}
              onPress={() => router.push('/(tabs)/shorts' as never)}
              style={[styles.verifiedPinWrap, { top: pin.top, left: pin.left }]}
            >
              <LinearGradient
                colors={['#EAFF00', '#5F03FF']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.verifiedRing}
              >
                <View style={styles.verifiedInner}>
                  <Image source={{ uri: pin.img }} style={styles.verifiedThumb} />
                  <View style={styles.playOverlay}>
                    <Play size={18} color="#FFFFFF" fill="rgba(255,255,255,0.85)" />
                  </View>
                </View>
              </LinearGradient>
              <View style={styles.verifiedCheck}>
                <BadgeCheck size={17} color="#FFFFFF" fill="#5F03FF" />
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* TAB 2: GLOBAL PULSE STACKED PHOTO MAP (Figma 4:19571) */}
      {activeTab === 'global_pulse' && (
        <View style={styles.mapLayer} pointerEvents="box-none">
          {PULSE_CLUSTERS.map((c) => (
            <TouchableOpacity
              key={c.id}
              activeOpacity={0.9}
              onPress={() => router.push('/(tabs)/explore-screen' as never)}
              style={[styles.pulseCardWrap, { top: c.top, left: c.left }]}
            >
              {c.stacked ? (
                <View
                  style={[
                    styles.stackedBack,
                    { backgroundColor: theme.isDark ? '#1F2937' : '#FFFFFF' },
                  ]}
                />
              ) : null}
              <View
                style={[
                  styles.pulseCard,
                  { backgroundColor: theme.isDark ? '#1F2937' : '#FFFFFF' },
                ]}
              >
                <Image source={{ uri: c.img }} style={styles.pulseImg} />
                {/* Calendar Date Badge (FEB 14, JAN 31, APR 20...) */}
                <View style={styles.dateBadge}>
                  <View style={styles.dateMonthBar}>
                    <Text style={styles.dateMonthText}>{c.month}</Text>
                  </View>
                  <Text style={styles.dateDayText}>{c.day}</Text>
                </View>
                {c.avatars.length > 0 ? (
                  <View style={styles.clusterAvatars}>
                    {c.avatars.map((uri, i) => (
                      <Image
                        key={uri}
                        source={{ uri }}
                        style={[styles.clusterAvatar, { marginLeft: i === 0 ? 0 : -8 }]}
                      />
                    ))}
                  </View>
                ) : null}
                {c.count ? (
                  <View style={styles.countBubble}>
                    <Text style={styles.countText}>{c.count}</Text>
                  </View>
                ) : null}
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* TAB 3: HASHTAGS / LIVE PULSE HOT RIGHT NOW (Figma 4:19700) */}
      {activeTab === 'hashtags' && (
        <ScrollView
          contentContainerStyle={styles.hashScroll}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.livePulseSub, { color: theme.colors.primary }]}>LIVE PULSE</Text>
          <Text style={[styles.hotTitle, { color: theme.colors.textPrimary }]}>Hot right now</Text>

          {/* Hero Card #1: #DesignThinking Purple Gradient */}
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => router.push('/hashtag/DesignThinking' as never)}
          >
            <LinearGradient
              colors={['#5F03FF', '#8B3DFF']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroCard}
            >
              <View style={styles.heroCardTop}>
                <View style={styles.heroPill}>
                  <Text style={styles.heroPillText}>TRENDING #1</Text>
                </View>
                <View style={styles.heroPill}>
                  <TrendingUp size={12} color="#FFFFFF" />
                  <Text style={styles.heroPillText}>+18%</Text>
                </View>
              </View>
              <View>
                <Text style={styles.heroTag}>#DesignThinking</Text>
                <View style={styles.heroFooter}>
                  <Text style={styles.heroMeta}>Design</Text>
                  <Text style={styles.heroMeta}>24.8M views</Text>
                </View>
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {/* Hero Card #2: #FutureOfAI Coral-Pink Gradient */}
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => router.push('/hashtag/FutureOfAI' as never)}
          >
            <LinearGradient
              colors={['#FF5B79', '#FF8E63']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroCard}
            >
              <View style={styles.heroCardTop}>
                <View style={styles.heroPill}>
                  <Text style={styles.heroPillText}>FASTEST RISING</Text>
                </View>
                <View style={styles.heroPill}>
                  <TrendingUp size={12} color="#FFFFFF" />
                  <Text style={styles.heroPillText}>+12%</Text>
                </View>
              </View>
              <View>
                <Text style={styles.heroTag}>#FutureOfAI</Text>
                <View style={styles.heroFooter}>
                  <Text style={styles.heroMeta}>Technology</Text>
                  <Text style={styles.heroMeta}>18.2M views</Text>
                </View>
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {/* Trending Hashtags Header + Category Pills */}
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: theme.colors.textPrimary }]}>
              Trending hashtags
            </Text>
            <TouchableOpacity onPress={() => router.push('/search' as never)}>
              <Text style={{ color: theme.colors.primary, fontSize: 13, fontWeight: '600' }}>
                View all
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {HASHTAG_CATS.map((cat) => {
              const active = selectedCat === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  onPress={() => setSelectedCat(cat)}
                  style={[
                    styles.catPill,
                    {
                      backgroundColor: active
                        ? theme.isDark
                          ? '#FFFFFF'
                          : '#101828'
                        : theme.colors.surfaceElevated,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active
                        ? theme.isDark
                          ? '#101828'
                          : '#FFFFFF'
                        : theme.colors.textSecondary,
                      fontSize: 13,
                      fontWeight: '600',
                    }}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Ranked Hashtag Rows */}
          <View style={{ gap: 10 }}>
            {filteredHashtags.map((item) => (
              <TouchableOpacity
                key={item.tag}
                onPress={() => router.push(`/hashtag/${encodeURIComponent(item.tag)}` as never)}
                style={[
                  styles.rankRow,
                  {
                    backgroundColor: theme.colors.surfaceCard,
                    borderColor: theme.colors.borderSubtle,
                  },
                ]}
              >
                <Text style={[styles.rankNum, { color: theme.colors.textMuted }]}>{item.rank}</Text>
                <View style={styles.hashIconBox}>
                  <Text style={styles.hashIconText}>#</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rankTag, { color: theme.colors.textPrimary }]}>
                    #{item.tag}
                  </Text>
                  <Text style={{ color: theme.colors.textSecondary, fontSize: 12 }}>
                    {item.cat} · {item.status}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[styles.rankViews, { color: theme.colors.textPrimary }]}>
                    {item.views}
                  </Text>
                  <Text style={{ color: '#12B76A', fontSize: 12, fontWeight: '700' }}>
                    ↗ {item.growth}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  mapBgContainer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  mapWebView: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  topOverlay: {
    zIndex: 10,
    paddingBottom: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 10,
  },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  redDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F04438',
  },
  brandTitle: { fontSize: 22, fontWeight: '800', letterSpacing: 0.8 },
  rightBtns: { flexDirection: 'row', gap: 10 },
  tabsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 12,
    paddingTop: 6,
  },
  tabBtn: { paddingVertical: 6, paddingHorizontal: 10 },
  tabLabel: { fontSize: 16 },
  mapLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 5,
  },
  verifiedPinWrap: {
    position: 'absolute',
    width: 64,
    height: 64,
  },
  verifiedRing: {
    width: 62,
    height: 62,
    borderRadius: 16,
    padding: 2.5,
    shadowColor: '#5F03FF',
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  verifiedInner: {
    width: '100%',
    height: '100%',
    borderRadius: 13.5,
    overflow: 'hidden',
    position: 'relative',
  },
  verifiedThumb: {
    width: '100%',
    height: '100%',
  },
  playOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  verifiedCheck: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
  },
  pulseCardWrap: {
    position: 'absolute',
  },
  stackedBack: {
    position: 'absolute',
    top: -6,
    left: -8,
    width: 96,
    height: 86,
    borderRadius: 14,
    transform: [{ rotate: '-8deg' }],
    opacity: 0.88,
  },
  pulseCard: {
    width: 98,
    height: 88,
    borderRadius: 14,
    padding: 3,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  pulseImg: {
    width: '100%',
    height: '100%',
    borderRadius: 11,
  },
  dateBadge: {
    position: 'absolute',
    top: -8,
    left: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    overflow: 'hidden',
    width: 34,
    alignItems: 'center',
    elevation: 4,
  },
  dateMonthBar: {
    width: '100%',
    backgroundColor: '#F06464',
    alignItems: 'center',
    paddingVertical: 1,
  },
  dateMonthText: { color: '#FFFFFF', fontSize: 8, fontWeight: '800' },
  dateDayText: { color: '#101828', fontSize: 11, fontWeight: '800', paddingVertical: 1 },
  clusterAvatars: {
    position: 'absolute',
    left: -6,
    bottom: -8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  clusterAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  countBubble: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  countText: { color: '#101828', fontSize: 11, fontWeight: '800' },
  hashScroll: {
    paddingHorizontal: 18,
    paddingBottom: 32,
    gap: 14,
  },
  livePulseSub: { fontSize: 12, fontWeight: '700', letterSpacing: 1.1 },
  hotTitle: { fontSize: 24, fontWeight: '800', marginTop: -8 },
  heroCard: {
    height: 158,
    borderRadius: 24,
    padding: 18,
    justifyContent: 'space-between',
  },
  heroCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  heroPillText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  heroTag: { color: '#FFFFFF', fontSize: 22, fontWeight: '700', marginBottom: 6 },
  heroFooter: { flexDirection: 'row', justifyContent: 'space-between' },
  heroMeta: { color: 'rgba(255,255,255,0.85)', fontSize: 13 },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  catPill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999 },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
  },
  rankNum: { fontSize: 14, fontWeight: '700', width: 16, textAlign: 'center' },
  hashIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#7B3EFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hashIconText: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  rankTag: { fontSize: 15, fontWeight: '700' },
  rankViews: { fontSize: 14, fontWeight: '700' },
});

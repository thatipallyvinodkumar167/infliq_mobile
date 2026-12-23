import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fx, infliqFonts, useTheme } from '../../theme';
import { useTabBarHeight } from '../../components/ui/InfliqTabBar';

// Figma: Mobile-Light Theme / Profile (4:20824). All values are Figma px, scaled with fx().
const A = {
  avatar: require('../../assets/figma/profile/avatar.png'),
  avatarRing: require('../../assets/figma/profile/avatar-ring.svg'),
  bell: require('../../assets/figma/profile/icon-bell.svg'),
  menu: require('../../assets/figma/profile/icon-menu.svg'),
  redDot: require('../../assets/figma/profile/red-dot.svg'),
  chevron: require('../../assets/figma/profile/chevron-down.svg'),
  tabGrid: require('../../assets/figma/profile/tab-grid.svg'),
  tabPlay: require('../../assets/figma/profile/tab-play.svg'),
  tabSaved: require('../../assets/figma/profile/tab-saved.svg'),
  tabLiked: require('../../assets/figma/profile/tab-liked.svg'),
  tabTagged: require('../../assets/figma/profile/tab-tagged.svg'),
};

type Tile = { src: ImageSourcePropType; mirrored?: boolean };

// Masonry blocks exactly as laid out in Figma (4:20825 "Scroll").
// Block type A: left column = 2 short tiles (190w), right column = 1 tall tile (184w).
// Block type B: left column = 1 tall tile (184w, x+3), right column = 2 short tiles (190w).
const BLOCKS: { type: 'A' | 'B'; tall: Tile; short: [Tile, Tile] }[] = [
  {
    type: 'A',
    short: [
      { src: require('../../assets/figma/profile/grid-01.png') },
      { src: require('../../assets/figma/profile/grid-02.png') },
    ],
    tall: { src: require('../../assets/figma/profile/grid-tall-r1.png') },
  },
  {
    type: 'B',
    tall: { src: require('../../assets/figma/profile/grid-tall-l2.png'), mirrored: true },
    short: [
      { src: require('../../assets/figma/profile/grid-r2.png'), mirrored: true },
      { src: require('../../assets/figma/profile/grid-r3.png'), mirrored: true },
    ],
  },
  {
    type: 'A',
    short: [
      { src: require('../../assets/figma/profile/grid-l4.png') },
      { src: require('../../assets/figma/profile/grid-l5.png') },
    ],
    tall: { src: require('../../assets/figma/profile/grid-tall-r4.png') },
  },
  {
    type: 'B',
    tall: { src: require('../../assets/figma/profile/grid-tall-l6.png'), mirrored: true },
    short: [
      { src: require('../../assets/figma/profile/grid-r6.png'), mirrored: true },
      { src: require('../../assets/figma/profile/grid-r7.png'), mirrored: true },
    ],
  },
];

type ProfileTab = 'grid' | 'shorts' | 'saved' | 'liked' | 'tagged';

// Icon x-centers and sizes from Figma (frame width 430).
const TABS: { key: ProfileTab; src: number; w: number; h: number; cx: number }[] = [
  { key: 'grid', src: A.tabGrid, w: 19.12, h: 19.12, cx: 52.5 },
  { key: 'shorts', src: A.tabPlay, w: 19.14, h: 19.14, cx: 138.7 },
  { key: 'saved', src: A.tabSaved, w: 15.3, h: 19.12, cx: 222.9 },
  { key: 'liked', src: A.tabLiked, w: 18.95, h: 18.0, cx: 307.0 },
  { key: 'tagged', src: A.tabTagged, w: 21, h: 20, cx: 392.3 },
];

// Stat columns: right edge x and width in Figma.
const STATS = [
  { value: '364', label: 'Following', right: 187.5, w: 53, route: '/following-list' },
  { value: '20.5k', label: 'Followers', right: 274, w: 54 },
  { value: '189', label: 'Posts', right: 339.67, w: 33 },
  { value: '45', label: 'Shorts', right: 410, w: 37 },
];

const FIGMA_TOP = 41; // y of the header buttons in the Figma frame

function GridTile({ tile, w, h }: { tile: Tile; w: number; h: number }) {
  return (
    <View style={[styles.tile, { width: fx(w), height: fx(h) }]}>
      <Image
        source={tile.src}
        style={[StyleSheet.absoluteFill, tile.mirrored && styles.mirror]}
        contentFit="cover"
      />
    </View>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<ProfileTab>('grid');
  const tabBarHeight = useTabBarHeight();

  // Everything below is positioned relative to Figma y=41 (header row).
  const topOffset = Math.max(insets.top, fx(FIGMA_TOP));
  const y = (figmaY: number) => topOffset + fx(figmaY - FIGMA_TOP);

  const textPrimary = theme.isDark ? theme.colors.textPrimary : '#000000';
  const circleBg = theme.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)';
  const activeTabCx = TABS.find((t) => t.key === activeTab)?.cx ?? 52.5;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.surfaceDefault }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      {/* Top fade 4:20838: #E4E4E4 (31%) → transparent (94%), opacity 0.9, spans Figma y -66…263 */}
      {!theme.isDark && (
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(228,228,228,0.9)', 'rgba(228,228,228,0.9)', 'rgba(255,255,255,0)']}
          locations={[0, y(36) / y(243), 1]}
          style={[styles.topFade, { height: y(243) }]}
        />
      )}

      {/* Header row: bell (left) · John Doe ⌄ (center) · menu (right) */}
      <View style={[styles.header, { top: topOffset }]}>
        <TouchableOpacity
          accessibilityLabel="Notifications"
          onPress={() => router.push('/notifications' as never)}
          style={[styles.circleBtn, { backgroundColor: circleBg }]}
        >
          <Image
            source={A.bell}
            style={[styles.bellIcon, styles.mirror, theme.isDark && { tintColor: '#FFFFFF' }]}
            contentFit="contain"
          />
          <Image source={A.redDot} style={styles.redDot} />
        </TouchableOpacity>

        <TouchableOpacity style={styles.nameDrop} activeOpacity={0.7}>
          <Text style={[styles.headerName, { color: textPrimary }]}>John Doe</Text>
          <Image
            source={A.chevron}
            style={[styles.chevron, theme.isDark && { tintColor: '#FFFFFF' }]}
            contentFit="contain"
          />
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityLabel="Settings"
          onPress={() => router.push('/account-settings' as never)}
          style={[styles.circleBtn, { backgroundColor: circleBg }]}
        >
          <Image
            source={A.menu}
            style={[styles.menuIcon, theme.isDark && { tintColor: '#FFFFFF' }]}
            contentFit="contain"
          />
        </TouchableOpacity>
      </View>

      {/* Avatar 4:20872: 69px photo at (30,120) inside 75px gradient ring at (27,117) */}
      <View style={[styles.avatarBox, { top: y(117) }]}>
        <Image source={A.avatar} style={styles.avatarImg} contentFit="cover" />
        <Image source={A.avatarRing} style={styles.avatarRing} />
      </View>

      {/* Stats: number DM Sans Bold 20, label DM Sans Medium 12 #939393, right-aligned */}
      {STATS.map((s) => (
        <TouchableOpacity
          key={s.label}
          disabled={!s.route}
          onPress={() => s.route && router.push(s.route as never)}
          style={[styles.statCol, { top: y(134), left: fx(s.right - s.w - 20), width: fx(s.w + 20) }]}
        >
          <Text style={[styles.statNum, { color: textPrimary }]}>{s.value}</Text>
          <Text style={styles.statLabel}>{s.label}</Text>
        </TouchableOpacity>
      ))}

      {/* Name + bio 4:20876–4:20880 */}
      <View style={[styles.bioBlock, { top: y(206) }]}>
        <Text style={[styles.bioTitle, { color: textPrimary }]}>John Doe | Designer</Text>
        <Text style={styles.bioLine}>UI designer | Product designer| Product Manager</Text>
        <Text style={styles.bioLine}>Avaialble For New projects, Let’s Chat</Text>
        <Text style={[styles.bioLine, styles.bioEmail]}>Johndesign@gmail.com</Text>
      </View>

      {/* Buttons 4:20884 / 4:20882: 175 × 44, radius 50, gap 35 */}
      <View style={[styles.btnRow, { top: y(308) }]}>
        <TouchableOpacity
          onPress={() => router.push('/account-settings?section=personal' as never)}
          style={[
            styles.pill,
            { backgroundColor: theme.isDark ? '#161B2E' : '#EFEFEF' },
          ]}
        >
          <Text style={[styles.pillText, { color: textPrimary }]}>Edit Profile</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => Alert.alert('Contact', 'Johndesign@gmail.com')}
          style={[styles.pill, { backgroundColor: theme.isDark ? '#5F03FF' : '#313131' }]}
        >
          <Text style={[styles.pillText, { color: '#FFFFFF' }]}>Contact</Text>
        </TouchableOpacity>
      </View>

      {/* Icon tabs at y=387, active bar 34 × 2 at y=422, divider at y=424 */}
      <View style={[styles.tabsRow, { top: y(377) }]}>
        {TABS.map((t) => (
          <TouchableOpacity
            key={t.key}
            accessibilityLabel={t.key}
            onPress={() => setActiveTab(t.key)}
            style={[styles.tabHit, { left: fx(t.cx - 24) }]}
          >
            <Image
              source={t.src}
              style={{ width: fx(t.w), height: fx(t.h), marginTop: fx(10) }}
              contentFit="contain"
            />
          </TouchableOpacity>
        ))}
        <View style={[styles.activeBar, { left: fx(activeTabCx - 17) }]} />
      </View>
      <View
        style={[
          styles.divider,
          { top: y(424), backgroundColor: theme.isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)' },
        ]}
      />

      {/* Masonry grid 4:20825: x=23, y=442, width 385, radius 18, scrolls under the tab bar */}
      <View style={[styles.gridClip, { top: y(442), bottom: tabBarHeight - fx(34) }]}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: fx(34) }}
        >
          {BLOCKS.map((b, i) => (
            <View key={i} style={[styles.block, b.type === 'B' && { paddingLeft: fx(3) }]}>
              {b.type === 'A' ? (
                <>
                  <View style={styles.col}>
                    <GridTile tile={b.short[0]} w={190} h={162} />
                    <GridTile tile={b.short[1]} w={190} h={162} />
                  </View>
                  <GridTile tile={b.tall} w={184} h={332} />
                </>
              ) : (
                <>
                  <GridTile tile={b.tall} w={184} h={332} />
                  <View style={styles.col}>
                    <GridTile tile={b.short[0]} w={190} h={162} />
                    <GridTile tile={b.short[1]} w={190} h={162} />
                  </View>
                </>
              )}
            </View>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  mirror: { transform: [{ scaleX: -1 }] },
  topFade: { position: 'absolute', top: 0, left: 0, right: 0 },
  header: {
    position: 'absolute',
    left: fx(23),
    right: fx(22),
    height: fx(48),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  circleBtn: {
    width: fx(48),
    height: fx(48),
    borderRadius: fx(24),
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellIcon: { width: fx(17.88), height: fx(21.81) },
  redDot: { position: 'absolute', left: fx(28), top: fx(12), width: fx(5), height: fx(5) },
  menuIcon: { width: fx(14.87), height: fx(15.9), marginTop: fx(2.6) },
  nameDrop: { flexDirection: 'row', alignItems: 'center', gap: fx(5) },
  headerName: { fontFamily: infliqFonts.semiBold, fontSize: fx(18) },
  chevron: { width: fx(12), height: fx(7), marginTop: fx(2) },
  avatarBox: { position: 'absolute', left: fx(27), width: fx(75), height: fx(75) },
  avatarImg: {
    position: 'absolute',
    left: fx(3),
    top: fx(3),
    width: fx(69),
    height: fx(69),
    borderRadius: fx(34.5),
  },
  avatarRing: { position: 'absolute', left: fx(-3), top: fx(-3), width: fx(81), height: fx(81) },
  statCol: { position: 'absolute', alignItems: 'flex-end' },
  statNum: { fontFamily: infliqFonts.bold, fontSize: fx(20), lineHeight: fx(26) },
  statLabel: { fontFamily: infliqFonts.medium, fontSize: fx(12), lineHeight: fx(16), color: '#939393' },
  bioBlock: { position: 'absolute', left: fx(23), right: fx(23) },
  bioTitle: { fontFamily: infliqFonts.semiBold, fontSize: fx(18), lineHeight: fx(23), marginBottom: fx(5) },
  bioLine: { fontFamily: infliqFonts.medium, fontSize: fx(14), lineHeight: fx(20), color: '#7B7B7B' },
  bioEmail: { color: '#5F03FF' },
  btnRow: {
    position: 'absolute',
    left: fx(23),
    right: fx(22),
    flexDirection: 'row',
    gap: fx(35),
  },
  pill: {
    flex: 1,
    height: fx(44),
    borderRadius: fx(50),
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: { fontFamily: infliqFonts.medium, fontSize: fx(16) },
  tabsRow: { position: 'absolute', left: 0, right: 0, height: fx(47) },
  tabHit: { position: 'absolute', top: 0, width: fx(48), height: fx(45), alignItems: 'center' },
  activeBar: {
    position: 'absolute',
    top: fx(45),
    width: fx(34),
    height: fx(2),
    backgroundColor: '#5F03FF',
    borderTopLeftRadius: fx(20),
    borderTopRightRadius: fx(20),
  },
  divider: { position: 'absolute', left: 0, right: 0, height: 1 },
  gridClip: {
    position: 'absolute',
    left: fx(23),
    width: fx(385),
    borderTopLeftRadius: fx(18),
    borderTopRightRadius: fx(18),
    overflow: 'hidden',
  },
  block: { flexDirection: 'row', gap: fx(12), marginBottom: fx(9) },
  col: { gap: fx(9) },
  tile: { borderRadius: fx(23), overflow: 'hidden', backgroundColor: '#D9D9D9' },
});

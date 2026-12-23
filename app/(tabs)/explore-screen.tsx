import React, { useState } from 'react';
import {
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

// Figma: Mobile-Light Theme / "Feed - Option2" (4:19899). Values are Figma px, scaled with fx().
const F = {
  chatBtn: require('../../assets/figma/home/chat-btn.svg'),
  searchBtn: require('../../assets/figma/home/search-btn.svg'),
  logo: require('../../assets/figma/home/logo-hashtags.svg'),
  postAvatar: require('../../assets/figma/feed/post-avatar.png'),
  postDots: require('../../assets/figma/feed/post-dots.svg'),
  verified: require('../../assets/figma/feed/verified.svg'),
  verifiedCheck: require('../../assets/figma/feed/verified-check.svg'),
  plus: require('../../assets/figma/feed/plus.svg'),
  like: require('../../assets/figma/feed/like.svg'),
  comment: require('../../assets/figma/feed/comment.svg'),
  repost: require('../../assets/figma/feed/repost.svg'),
  share: require('../../assets/figma/feed/share.svg'),
  vline: require('../../assets/figma/feed/vline.svg'),
  dots: require('../../assets/figma/feed/dots.svg'),
  suggPlus: require('../../assets/figma/feed/sugg-plus.svg'),
  storyAddPhoto: require('../../assets/figma/feed/story-add-photo.png'),
  storyAddIcon: require('../../assets/figma/feed/story-add-icon.svg'),
};

const POSTS: ImageSourcePropType[] = [
  require('../../assets/figma/feed/post-1.png'),
  require('../../assets/figma/feed/post-2.png'),
  require('../../assets/figma/feed/post-3.png'),
  require('../../assets/figma/feed/post-4.png'),
  require('../../assets/figma/feed/post-5.png'),
  require('../../assets/figma/feed/post-6.png'),
];

const STORIES: { img: ImageSourcePropType; avatar: ImageSourcePropType }[] = [
  { img: require('../../assets/figma/feed/story-1.png'), avatar: require('../../assets/figma/feed/story-1-avatar.png') },
  { img: require('../../assets/figma/feed/story-2.png'), avatar: require('../../assets/figma/feed/story-2-avatar.png') },
  { img: require('../../assets/figma/feed/story-3.png'), avatar: require('../../assets/figma/feed/story-3-avatar.png') },
  { img: require('../../assets/figma/feed/story-4.png'), avatar: require('../../assets/figma/feed/story-4-avatar.png') },
  { img: require('../../assets/figma/feed/story-5.png'), avatar: require('../../assets/figma/feed/story-5-avatar.png') },
  { img: require('../../assets/figma/feed/story-6.png'), avatar: require('../../assets/figma/feed/story-6-avatar.png') },
  { img: require('../../assets/figma/feed/story-7.png'), avatar: require('../../assets/figma/feed/story-7-avatar.png') },
  { img: require('../../assets/figma/feed/story-8.png'), avatar: require('../../assets/figma/feed/story-8-avatar.png') },
];

const SUGGESTIONS: { name: string; followers: string; img: ImageSourcePropType; avatar: ImageSourcePropType }[] = [
  { name: 'Ariana', followers: '50M Follower', img: require('../../assets/figma/feed/sugg-1.png'), avatar: require('../../assets/figma/feed/sugg-1-avatar.png') },
  { name: 'Luna', followers: '45M Followers', img: require('../../assets/figma/feed/sugg-2.png'), avatar: require('../../assets/figma/feed/sugg-2-avatar.png') },
  { name: 'Maya', followers: '52M Followers', img: require('../../assets/figma/feed/sugg-3.png'), avatar: require('../../assets/figma/feed/sugg-3-avatar.png') },
  { name: 'Zara', followers: '48M Followers', img: require('../../assets/figma/feed/sugg-4.png'), avatar: require('../../assets/figma/feed/sugg-4-avatar.png') },
  { name: 'Nina', followers: '53M Followers', img: require('../../assets/figma/feed/sugg-5.png'), avatar: require('../../assets/figma/feed/sugg-5-avatar.png') },
  { name: 'Cleo', followers: '47M Followers', img: require('../../assets/figma/feed/sugg-6.png'), avatar: require('../../assets/figma/feed/sugg-6-avatar.png') },
  { name: 'Sia', followers: '49M Followers', img: require('../../assets/figma/feed/sugg-7.png'), avatar: require('../../assets/figma/feed/sugg-7-avatar.png') },
  { name: 'Tara', followers: '51M Followers', img: require('../../assets/figma/feed/sugg-8.png'), avatar: require('../../assets/figma/feed/sugg-8-avatar.png') },
  { name: 'Rhea', followers: '46M Followers', img: require('../../assets/figma/feed/sugg-9.png'), avatar: require('../../assets/figma/feed/sugg-9-avatar.png') },
  { name: 'Vera', followers: '54M Followers', img: require('../../assets/figma/feed/sugg-10.png'), avatar: require('../../assets/figma/feed/sugg-10-avatar.png') },
];

const VIDEOS: { src: ImageSourcePropType; w: number }[] = [
  { src: require('../../assets/figma/feed/video-1.png'), w: 184 },
  { src: require('../../assets/figma/feed/video-2.png'), w: 184 },
  { src: require('../../assets/figma/feed/video-3.png'), w: 182 },
  { src: require('../../assets/figma/feed/video-4.png'), w: 184 },
  { src: require('../../assets/figma/feed/video-5.png'), w: 184 },
  { src: require('../../assets/figma/feed/video-6.png'), w: 183 },
  { src: require('../../assets/figma/feed/video-7.png'), w: 184 },
  { src: require('../../assets/figma/feed/video-8.png'), w: 184 },
  { src: require('../../assets/figma/feed/video-9.png'), w: 182 },
  { src: require('../../assets/figma/feed/video-10.png'), w: 184 },
  { src: require('../../assets/figma/feed/video-11.png'), w: 184 },
];

const FIGMA_TOP = 40;

/** A feed post, 583px tall (Figma 4:19902). x values are Figma post x − 3. */
function FeedPost({ src, onComment }: { src: ImageSourcePropType; onComment: () => void }) {
  const [following, setFollowing] = useState(false);
  const [liked, setLiked] = useState(false);
  const p = (x: number, y: number, w: number, h: number) => ({
    position: 'absolute' as const,
    left: fx(x - 3),
    top: fx(y),
    width: fx(w),
    height: fx(h),
  });

  return (
    <View style={{ height: fx(583), width: fx(431) }}>
      {/* Image 431 × 475 with top shade and page dots */}
      <View style={[p(3, 57, 431, 475), { backgroundColor: '#D9D9D9' }]}>
        <Image source={src} style={StyleSheet.absoluteFill} contentFit="cover" />
        <LinearGradient
          colors={['rgba(0,0,0,0.57)', 'rgba(0,0,0,0.57)', 'rgba(102,102,102,0)']}
          locations={[0, 0.1128, 0.9459]}
          style={{ position: 'absolute', left: 0, top: 0, right: 0, height: fx(94.33) }}
        />
        <Image source={F.postDots} style={{ position: 'absolute', left: fx(194.79), top: fx(453.66), width: fx(40.3), height: fx(6.74) }} />
      </View>

      {/* Author row */}
      <Image source={F.postAvatar} style={p(25, -2, 44, 44)} />
      <Text style={[styles.author, { position: 'absolute', left: fx(72), top: fx(12) }]}>Rizwana</Text>
      <View style={p(131.07, 13, 13.92, 14.43)}>
        <Image source={F.verified} style={StyleSheet.absoluteFill} />
        <Image source={F.verifiedCheck} style={{ position: 'absolute', left: fx(3.4), top: fx(4.85), width: fx(7.13), height: fx(5.08) }} />
      </View>

      <TouchableOpacity onPress={() => setFollowing((v) => !v)} style={[p(340, 4, 73, 27), styles.followBtn]}>
        {!following && <Image source={F.plus} style={{ position: 'absolute', left: fx(5), top: fx(3), width: fx(20), height: fx(20) }} />}
        <Text style={[styles.followText, { position: 'absolute', left: following ? 0 : fx(25), right: following ? 0 : undefined, top: fx(5), textAlign: 'center' }]}>
          {following ? 'Following' : 'Follow'}
        </Text>
      </TouchableOpacity>

      {/* Action row */}
      <TouchableOpacity onPress={() => setLiked((v) => !v)} style={p(23, 543, 29, 40)}>
        <Image
          source={F.like}
          style={{ position: 'absolute', left: fx(6.17), top: fx(2.55), width: fx(16.35), height: fx(23.25), tintColor: liked ? '#5F03FF' : undefined }}
        />
        <Text numberOfLines={1} style={[styles.count, { position: 'absolute', left: 0, width: fx(44), top: fx(28) }]}>{liked ? '2.6 K' : '2.5 K'}</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={onComment} style={p(99, 545, 23, 37)}>
        <Image source={F.comment} style={{ width: fx(23), height: fx(23) }} />
        <Text numberOfLines={1} style={[styles.count, { position: 'absolute', left: fx(1), width: fx(30), top: fx(25) }]}>256</Text>
      </TouchableOpacity>
      <TouchableOpacity style={p(169, 543, 29, 40)}>
        <Image source={F.repost} style={{ position: 'absolute', left: fx(1), width: fx(25), height: fx(25) }} />
        <Text style={[styles.count, { position: 'absolute', left: 0, right: 0, top: fx(28), textAlign: 'center' }]}>32</Text>
      </TouchableOpacity>
      <TouchableOpacity style={p(245, 543, 26, 40)}>
        <Image source={F.share} style={{ width: fx(26), height: fx(26) }} />
        <Text style={[styles.count, { position: 'absolute', left: fx(1), width: fx(22), top: fx(28), textAlign: 'center' }]}>44</Text>
      </TouchableOpacity>
      {[76, 146, 222].map((x) => (
        <View key={x} style={[p(x - 18.5, 545 + 18, 37, 1), { transform: [{ rotate: '90deg' }] }]}>
          <Image source={F.vline} style={StyleSheet.absoluteFill} />
        </View>
      ))}
      <TouchableOpacity style={[p(399, 552, 24, 24), { transform: [{ rotate: '90deg' }] }]}>
        <Image source={F.dots} style={StyleSheet.absoluteFill} />
      </TouchableOpacity>
    </View>
  );
}

function SuggestionCard({ s }: { s: (typeof SUGGESTIONS)[number] }) {
  const [following, setFollowing] = useState(false);
  return (
    <View style={styles.suggCard}>
      <View style={styles.suggImageWrap}>
        <Image source={s.img} style={StyleSheet.absoluteFill} contentFit="cover" />
      </View>
      <LinearGradient
        colors={['rgba(255,255,255,0)', '#FFFFFF']}
        locations={[0, 0.7027]}
        style={styles.suggFade}
      />
      <Image source={s.avatar} style={styles.suggAvatar} />
      <Text style={styles.suggName}>{s.name}</Text>
      <Text style={styles.suggFollowers}>{s.followers}</Text>
      <TouchableOpacity onPress={() => setFollowing((v) => !v)} style={styles.suggFollowBtn}>
        {!following && <Image source={F.suggPlus} style={{ position: 'absolute', left: fx(3), top: fx(3), width: fx(14), height: fx(14) }} />}
        <Text style={[styles.followText, { position: 'absolute', top: fx(2), left: following ? 0 : fx(19), right: following ? 0 : undefined, textAlign: 'center' }]}>
          {following ? 'Following' : 'Follow'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

export default function FeedScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const shift = Math.max(insets.top, fx(FIGMA_TOP)) - fx(FIGMA_TOP);
  const y = (fy: number) => shift + fx(fy);
  const abs = (x: number, fy: number, w: number, h: number) => ({
    position: 'absolute' as const,
    left: fx(x),
    top: y(fy),
    width: fx(w),
    height: fx(h),
  });
  const openComments = () => router.push('/comments' as never);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.surfaceDefault }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      {/* Feed scroll 4:19900: starts at y=264 and runs behind the tab bar */}
      <ScrollView
        style={{ position: 'absolute', left: 0, right: 0, top: y(264), bottom: 0 }}
        contentContainerStyle={{ paddingBottom: fx(120) + insets.bottom }}
        showsVerticalScrollIndicator={false}
      >
        <FeedPost src={POSTS[0]} onComment={openComments} />

        {/* Suggestions 4:20166 at content y=646 */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginTop: fx(646 - 583), height: fx(147) }}
          contentContainerStyle={{ paddingLeft: fx(10), paddingRight: fx(16), gap: fx(16) }}
        >
          {SUGGESTIONS.map((s) => (
            <SuggestionCard key={s.name} s={s} />
          ))}
        </ScrollView>

        <View style={{ marginTop: fx(826 - 793) }}>
          <FeedPost src={POSTS[1]} onComment={openComments} />
        </View>
        <View style={{ marginTop: fx(1432 - 1409) }}>
          <FeedPost src={POSTS[2]} onComment={openComments} />
        </View>

        {/* Video row 4:20308 at content y=2051: 253 tall, left corners rounded 25 */}
        <View style={styles.videoClip}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: fx(18) }}>
            {VIDEOS.map((v, i) => (
              <TouchableOpacity key={i} activeOpacity={0.9} onPress={() => router.push('/(tabs)/shorts' as never)}>
                <View style={[styles.videoTile, { width: fx(v.w) }]}>
                  <Image source={v.src} style={StyleSheet.absoluteFill} contentFit="cover" />
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={{ marginTop: fx(2318 - 2304) }}>
          <FeedPost src={POSTS[3]} onComment={openComments} />
        </View>
        <View style={{ marginTop: fx(2924 - 2901) }}>
          <FeedPost src={POSTS[4]} onComment={openComments} />
        </View>
        <View style={{ marginTop: fx(3530 - 3507) }}>
          <FeedPost src={POSTS[5]} onComment={openComments} />
        </View>
      </ScrollView>

      {/* Grey top fade 4:20320: #E4E4E4 (31%) → transparent (94%), opacity 0.9, y −66…263 */}
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(228,228,228,0.9)', 'rgba(228,228,228,0.9)', 'rgba(255,255,255,0)']}
        locations={[0, y(36) / y(243), 1]}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, height: y(243) }}
      />

      {/* Stories 4:20349: clip (22,116) 386 × 137, radius 19 */}
      <View style={[abs(22, 116, 386, 137), { borderRadius: fx(19), overflow: 'hidden' }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: fx(8), paddingRight: fx(4) }}>
          <TouchableOpacity activeOpacity={0.9} onPress={() => router.push('/(tabs)/create' as never)} style={styles.addStory}>
            <Image source={F.storyAddPhoto} style={{ position: 'absolute', left: fx(17), top: fx(18), width: fx(61), height: fx(61) }} />
            <Image source={F.storyAddIcon} style={{ position: 'absolute', left: fx(35), top: fx(61), width: fx(26), height: fx(26) }} />
            <Text style={styles.addStoryText}>Add your’s</Text>
          </TouchableOpacity>
          {STORIES.map((s, i) => (
            <TouchableOpacity key={i} activeOpacity={0.9} style={styles.story}>
              <Image source={s.img} style={StyleSheet.absoluteFill} contentFit="cover" />
              <Image source={s.avatar} style={{ position: 'absolute', left: fx(6.5), top: fx(7), width: fx(36), height: fx(36) }} />
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Header */}
      <TouchableOpacity accessibilityLabel="Messages" onPress={() => router.push('/chat' as never)} style={abs(23, 41, 48, 48)}>
        <Image source={F.chatBtn} style={StyleSheet.absoluteFill} />
      </TouchableOpacity>
      <Image source={F.logo} style={abs(174.67, 59, 81.38, 21)} contentFit="contain" />
      <TouchableOpacity accessibilityLabel="Search" onPress={() => router.push('/search' as never)} style={abs(360, 40, 48, 48)}>
        <Image source={F.searchBtn} style={StyleSheet.absoluteFill} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  author: { fontFamily: infliqFonts.black, fontSize: fx(13), color: '#000000' },
  followBtn: {
    backgroundColor: '#5F03FF',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    borderRadius: fx(13.5),
  },
  followText: { fontFamily: infliqFonts.bold, fontSize: fx(12), color: '#FFFFFF' },
  count: { fontFamily: infliqFonts.bold, fontSize: fx(12), color: '#000000' },
  addStory: {
    width: fx(99),
    height: fx(128),
    borderRadius: fx(25),
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E4E4E4',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  addStoryText: {
    position: 'absolute',
    left: fx(18),
    top: fx(97),
    fontFamily: infliqFonts.medium,
    fontSize: fx(12),
    color: '#000000',
  },
  story: {
    width: fx(99),
    height: fx(128),
    borderRadius: fx(25),
    overflow: 'hidden',
    backgroundColor: '#D9D9D9',
  },
  suggCard: { width: fx(99), height: fx(128) },
  suggImageWrap: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: fx(99),
    height: fx(128),
    borderRadius: fx(25),
    overflow: 'hidden',
    backgroundColor: '#D9D9D9',
  },
  suggFade: {
    position: 'absolute',
    left: 0,
    top: fx(28),
    width: fx(99),
    height: fx(100),
    borderBottomLeftRadius: fx(25),
    borderBottomRightRadius: fx(25),
  },
  suggAvatar: { position: 'absolute', left: fx(25.5), top: fx(25.5), width: fx(49), height: fx(49) },
  suggName: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: fx(70),
    textAlign: 'center',
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(12),
    color: '#000000',
  },
  suggFollowers: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: fx(85),
    textAlign: 'center',
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(8),
    color: '#000000',
    opacity: 0.6,
  },
  suggFollowBtn: {
    position: 'absolute',
    left: fx(18),
    top: fx(98),
    width: fx(65),
    height: fx(22),
    borderRadius: fx(13.5),
    borderWidth: 1,
    borderColor: '#FFFFFF',
    backgroundColor: '#5F03FF',
  },
  videoClip: {
    marginTop: fx(2051 - 2015),
    marginLeft: fx(1),
    width: fx(429),
    height: fx(253),
    borderTopLeftRadius: fx(25),
    borderBottomLeftRadius: fx(25),
    overflow: 'hidden',
  },
  videoTile: { height: fx(253), borderRadius: fx(25), overflow: 'hidden', backgroundColor: '#D9D9D9' },
});

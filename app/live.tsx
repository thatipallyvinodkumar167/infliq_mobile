import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Flag } from 'lucide-react-native';
import { ReportModal } from '../components/safety/ReportModal';
import { useAuth } from '../hooks/useAuth';
import { useSFURoom } from '../hooks/useSFURoom';
import { fx, infliqFonts } from '../theme';

/* Go Live — Figma 4:21560. Numbers are Figma px (430 × 932 frame).
 * The broadcast studio / tipping flow that used to live here is in app/live-studio.tsx. */

const A = {
  bg: require('../assets/figma/live/bg.jpg'),
  avatar: require('../assets/figma/live/avatar.png'),
  close: require('../assets/figma/create/close.svg'),
  muteCircle: require('../assets/figma/live/mute-circle.svg'),
  mute: require('../assets/figma/live/mute.svg'),
  star: require('../assets/figma/live/star.svg'),
  fingerLove: require('../assets/figma/live/finger-love.svg'),
};

const HEARTS = [
  require('../assets/figma/live/heart-1.svg'),
  require('../assets/figma/live/heart-2.svg'),
  require('../assets/figma/live/heart-3.svg'),
  require('../assets/figma/live/heart-4.svg'),
  require('../assets/figma/live/heart-5.svg'),
  require('../assets/figma/live/heart-6.svg'),
  require('../assets/figma/live/heart-7.svg'),
  require('../assets/figma/live/heart-8.svg'),
  require('../assets/figma/live/heart-9.svg'),
  require('../assets/figma/live/heart-10.svg'),
];

type Msg = { id: string; user: string; text: string };

const INITIAL: Msg[] = [];

/** One heart that floats up the right side of the stream, then loops. */
function FloatingHeart({ index, burst }: { index: number; burst: number }) {
  const t = useRef(new Animated.Value(0)).current;
  const cfg = useMemo(
    () => ({
      x: 290 + ((index * 37) % 120),
      size: 21 + (index % 3),
      delay: (index * 430) % 3000,
      duration: 3200 + ((index * 290) % 1600),
      drift: ((index % 5) - 2) * 14,
    }),
    [index],
  );

  useEffect(() => {
    t.setValue(0);
    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(cfg.delay),
        Animated.timing(t, { toValue: 1, duration: cfg.duration, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [t, cfg, burst]);

  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [0, -fx(480)] });
  const translateX = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, fx(cfg.drift), 0] });
  const opacity = t.interpolate({ inputRange: [0, 0.1, 0.75, 1], outputRange: [0, 1, 0.9, 0] });

  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: 'absolute', left: fx(cfg.x), top: fx(760), opacity, transform: [{ translateY }, { translateX }] }}
    >
      <Image source={HEARTS[index % HEARTS.length]} style={{ width: fx(cfg.size), height: fx(cfg.size * 0.876) }} />
    </Animated.View>
  );
}

export default function GoLiveScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ title?: string; roomId?: string; hostId?: string }>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const hostName = (user as any)?.displayName || user?.name || user?.username || 'Live Host';
  const hostAvatar = (user as any)?.avatarUrl || user?.avatar || undefined;
  const topicTitle = typeof params.title === 'string' && params.title.trim() ? params.title.trim() : '';
  const {
    localStream,
    publishAudio,
    RTCViewComponent,
    togglePublishAudio,
  } = useSFURoom('live-main');
  const muted = !publishAudio;
  const [messages, setMessages] = useState(INITIAL);
  const [draft, setDraft] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [burst, setBurst] = useState(0);
  const chatRef = useRef<any>(null);
  const shift = Math.max(insets.top, fx(28)) - fx(28);
  const y = (fy: number) => shift + fx(fy);

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setMessages((m) => [...m, { id: `u${Date.now()}`, user: user?.username || hostName, text }]);
    setDraft('');
    requestAnimationFrame(() => chatRef.current?.scrollToEnd({ animated: true }));
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar barStyle="light-content" />

      {localStream && RTCViewComponent ? (
        <RTCViewComponent streamURL={localStream.toURL()} objectFit="cover" mirror style={styles.bg} />
      ) : (
        <Image source={A.bg} style={styles.bg} contentFit="cover" />
      )}
      <LinearGradient
        colors={['#000000', 'rgba(0,0,0,0)']}
        locations={[0.167, 0.942]}
        style={{ position: 'absolute', left: fx(-12), top: fx(-5), width: fx(442), height: y(224), opacity: 0.8 }}
        pointerEvents="none"
      />

      {/* Host */}
      {hostAvatar ? (
        <Image source={{ uri: hostAvatar }} style={{ position: 'absolute', left: fx(23), top: y(35), width: fx(43), height: fx(43), borderRadius: fx(21.5) }} contentFit="cover" />
      ) : (
        <View style={{ position: 'absolute', left: fx(23), top: y(35), width: fx(43), height: fx(43), borderRadius: fx(21.5), backgroundColor: '#7D3CF8', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(17), color: '#FFFFFF' }}>{hostName.charAt(0).toUpperCase()}</Text>
        </View>
      )}
      <Text style={[styles.host, { top: y(45) }]}>{hostName}</Text>
      <View
        style={{
          position: 'absolute',
          left: fx(74),
          top: y(66),
          backgroundColor: 'rgba(95,3,255,0.85)',
          paddingHorizontal: fx(8),
          paddingVertical: fx(2),
          borderRadius: fx(10),
        }}
      >
        <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(10), color: '#FFFFFF' }}>
          Live · Coming Soon
        </Text>
      </View>

      {/* Report + Mute + close */}
      <Pressable
        onPress={() => setReportOpen(true)}
        style={{ position: 'absolute', left: fx(232), top: y(26), width: fx(40), height: fx(40), borderRadius: fx(20), backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' }}
        accessibilityLabel="Report live stream"
      >
        <Flag size={18} color="#FFFFFF" />
      </Pressable>
      <Pressable onPress={togglePublishAudio} style={{ position: 'absolute', left: fx(272), top: y(10) }} accessibilityLabel={muted ? 'Unmute' : 'Mute'}>
        <Image source={A.muteCircle} style={{ width: fx(84), height: fx(84) }} />
        <Image source={A.mute} style={{ position: 'absolute', left: fx(32), top: fx(33.09), width: fx(20.13), height: fx(20.72), opacity: muted ? 1 : 0.6 }} />
      </Pressable>
      <Pressable onPress={() => router.back()} style={{ position: 'absolute', left: fx(342), top: y(10) }} accessibilityLabel="Leave live">
        <Image source={A.close} style={{ width: fx(84), height: fx(84) }} />
      </Pressable>

      {/* LIVE badge */}
      <View style={[styles.liveBadge, { top: y(109) }]}>
        <Text style={styles.liveText}>LIVE</Text>
      </View>

      {/* Topic */}
      {topicTitle ? (
        <LinearGradient
          colors={['#FC0069', '#FF5500']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1.873, y: 0.5 }}
          style={[styles.topic, { top: y(377) }]}
        >
          <Image source={A.star} style={{ position: 'absolute', left: fx(9), top: fx(8), width: fx(12), height: fx(12) }} />
          <Text style={styles.topicText}>{topicTitle}</Text>
        </LinearGradient>
      ) : null}

      {/* Chat: x23 y411, 385 × 392 */}
      <ScrollView
        ref={chatRef}
        style={{ position: 'absolute', left: fx(23), top: y(411), width: fx(385), height: fx(392) }}
        showsVerticalScrollIndicator={false}
      >
        {messages.map((m) => (
          <Text key={m.id} style={styles.msg} numberOfLines={1}>
            <Text style={styles.msgUser}>{m.user}: </Text>
            {m.text}
          </Text>
        ))}
      </ScrollView>
      <LinearGradient
        colors={['rgba(0,0,0,0)', '#000000']}
        style={{ position: 'absolute', left: 0, top: y(461), width: fx(430), height: fx(352) }}
        pointerEvents="none"
      />

      {/* Floating hearts */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { top: shift }]}>
        {Array.from({ length: 22 }, (_, i) => (
          <FloatingHeart key={`${burst}-${i}`} index={i} burst={burst} />
        ))}
      </View>

      {/* Bottom bar: blur at y813 */}
      <View style={[styles.bottom, { top: y(813) }]}>
        <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(217,217,217,0.2)' }]} />
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={send}
          placeholder="Type message"
          placeholderTextColor="#FFFFFF"
          returnKeyType="send"
          style={styles.input}
        />
        <Pressable onPress={() => setBurst((b) => b + 1)} hitSlop={8} style={{ position: 'absolute', left: fx(372.43 + 12), top: fx(856.33 - 813) }} accessibilityLabel="Send love">
          <Image source={A.fingerLove} style={{ width: fx(21.38), height: fx(30.4) }} />
        </Pressable>
      </View>
      <ReportModal
        visible={reportOpen}
        targetType="live"
        targetId={String(params.roomId || params.hostId || hostName || 'live-stream')}
        targetLabel="live stream"
        onClose={() => setReportOpen(false)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  bg: { position: 'absolute', left: fx(-12), top: 0, width: fx(442), height: '100%' },
  host: {
    position: 'absolute',
    left: fx(76),
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(18),
    color: '#FFFFFF',
  },
  liveBadge: {
    position: 'absolute',
    left: fx(23),
    paddingHorizontal: fx(12),
    height: fx(31),
    borderRadius: fx(18),
    backgroundColor: '#FC0069',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveText: { fontFamily: infliqFonts.semiBold, fontSize: fx(15), color: '#FFFFFF' },
  sfuStats: {
    position: 'absolute',
    right: fx(23),
    fontFamily: infliqFonts.medium,
    fontSize: fx(11.5),
    color: 'rgba(255,255,255,0.85)',
  },
  topic: { position: 'absolute', left: fx(23), width: fx(159), height: fx(27), borderRadius: fx(18) },
  topicText: { position: 'absolute', left: fx(32), top: fx(5), fontFamily: infliqFonts.regular, fontSize: fx(13), color: '#FFFFFF' },
  msg: { fontFamily: infliqFonts.regular, fontSize: fx(14), lineHeight: fx(35), color: '#FFFFFF' },
  msgUser: { fontFamily: infliqFonts.bold },
  bottom: { position: 'absolute', left: fx(-12), width: fx(447), bottom: 0, overflow: 'hidden' },
  input: {
    position: 'absolute',
    left: fx(31 + 12),
    top: fx(858 - 813),
    width: fx(300),
    height: fx(24),
    padding: 0,
    fontFamily: infliqFonts.regular,
    fontSize: fx(14),
    lineHeight: fx(24),
    color: '#FFFFFF',
  },
});

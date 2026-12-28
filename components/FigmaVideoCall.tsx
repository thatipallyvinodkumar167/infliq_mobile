import React, { useState } from 'react';
import { Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { authFonts, fx } from '../theme';

/* Video call — Figma "Video/Call" 4:24131. Numbers are Figma px (430 × 932). */

const A = {
  bg: require('../assets/figma/call/bg.jpg'),
  self: require('../assets/figma/call/self.png'),
  back: require('../assets/figma/call/back.svg'),
  dot: require('../assets/figma/call/dot.svg'),
  micCircle: require('../assets/figma/call/mic-circle.svg'),
  mic: require('../assets/figma/call/mic.svg'),
  flip: require('../assets/figma/call/flip.svg'),
};

type Props = {
  peer: string;
  type: 'voice' | 'video';
  timer: string;
  statusText?: string;
  muted: boolean;
  localStream?: any;
  remoteStream?: any;
  RTCViewComponent?: any;
  onToggleMute: () => void;
  onSwitchCamera?: () => boolean;
  onEnd: () => void;
  onBack: () => void;
};

const TOP = 42; // top of the self-view, the highest element
const BOTTOM = 872; // bottom of the call buttons

export default function FigmaVideoCall({
  peer,
  type,
  timer,
  statusText,
  muted,
  localStream,
  remoteStream,
  RTCViewComponent,
  onToggleMute,
  onSwitchCamera,
  onEnd,
  onBack,
}: Props) {
  const insets = useSafeAreaInsets();
  const [selfVisible, setSelfVisible] = useState(true);
  const [swapped, setSwapped] = useState(false);
  const top = Math.max(insets.top + fx(8), fx(TOP)) - fx(TOP);
  // Bottom controls keep their Figma distance from the bottom edge (60 px), above the home indicator.
  const bottomGap = Math.max(fx(932 - BOTTOM), insets.bottom + fx(24));
  const b = (figmaY: number, h: number) => ({ bottom: bottomGap + fx(BOTTOM - figmaY - h) });

  const renderRemoteFull = () =>
    remoteStream && RTCViewComponent ? (
      <RTCViewComponent streamURL={remoteStream.toURL()} objectFit="cover" style={StyleSheet.absoluteFill} />
    ) : (
      <Image source={A.bg} style={{ position: 'absolute', left: fx(-334), top: fx(-83), width: fx(1097), height: fx(1097) }} />
    );

  const renderLocalFull = () =>
    localStream && RTCViewComponent ? (
      <RTCViewComponent streamURL={localStream.toURL()} objectFit="cover" mirror style={StyleSheet.absoluteFill} />
    ) : (
      <Image source={A.self} style={StyleSheet.absoluteFill} contentFit="cover" />
    );

  const renderRemotePip = () =>
    remoteStream && RTCViewComponent ? (
      <RTCViewComponent streamURL={remoteStream.toURL()} objectFit="cover" style={StyleSheet.absoluteFill} />
    ) : (
      <Image source={A.bg} style={StyleSheet.absoluteFill} contentFit="cover" />
    );

  const renderLocalPip = () =>
    localStream && RTCViewComponent ? (
      <RTCViewComponent streamURL={localStream.toURL()} objectFit="cover" mirror style={StyleSheet.absoluteFill} />
    ) : (
      <Image source={A.self} style={{ position: 'absolute', left: fx(-35), top: fx(-11), width: fx(183), height: fx(183) }} />
    );

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Fullscreen stream: remote by default, or local when swapped */}
      {swapped && type === 'video' ? renderLocalFull() : renderRemoteFull()}

      {/* Top shade: 468 × 207 at (−27, −19), 50%, transparent 9.9% → #999 88.3% upward */}
      <LinearGradient
        colors={['rgba(153,153,153,1)', 'rgba(255,255,255,0)']}
        locations={[1 - 0.88276, 1 - 0.099118]}
        style={{ position: 'absolute', left: fx(-27), top: fx(-19), width: fx(468), height: fx(207) + top, opacity: 0.5 }}
      />

      {/* Tap PiP view to swap between local and remote full-screen */}
      {type === 'video' && selfVisible ? (
        <Pressable
          accessibilityLabel="Swap video views"
          onPress={() => setSwapped((s) => !s)}
          style={[styles.self, { top: top + fx(42), zIndex: 10 }]}
        >
          {swapped ? renderRemotePip() : renderLocalPip()}
        </Pressable>
      ) : null}

      <Pressable accessibilityLabel="Back" onPress={onBack} style={{ position: 'absolute', left: fx(20), top: top + fx(69) }}>
        <Image source={A.back} style={{ width: fx(48), height: fx(48) }} />
      </Pressable>

      {/* Name: Light 38, centred (Figma left 176), −2% tracking */}
      <Text numberOfLines={1} style={[styles.name, b(737.5, 46)]}>
        {peer}
      </Text>
      <View style={[styles.timerRow, b(783, 23)]}>
        <Image source={A.dot} style={{ width: fx(8), height: fx(8) }} />
        <Text style={styles.timer}>{statusText ? `${timer} · ${statusText}` : timer}</Text>
      </View>

      {/* Mic: 53 circle at (81, 819), 24 icon at (96, 833) */}
      <Pressable accessibilityLabel={muted ? 'Unmute' : 'Mute'} onPress={onToggleMute} style={[styles.abs, { left: fx(81), width: fx(53), height: fx(53) }, b(819, 53)]}>
        <Image source={A.micCircle} style={StyleSheet.absoluteFill} />
        <Image source={A.mic} style={{ position: 'absolute', left: fx(14.5), top: fx(14.5), width: fx(24), height: fx(24), opacity: muted ? 0.35 : 1 }} />
        {muted ? <View style={styles.muteSlash} /> : null}
      </Pressable>

      {/* End Call: 134 × 53 pill at (148, 819), #FF03B3, shadow 0 4 4 rgba(0,0,0,.25) */}
      <Pressable accessibilityLabel="End call" onPress={onEnd} style={[styles.end, b(819, 53)]}>
        <Text style={styles.endText}>End Call</Text>
      </Pressable>

      {/* Flip camera: 53 at (296, 818) */}
      <Pressable
        accessibilityLabel="Switch camera"
        onPress={() => {
          const switched = onSwitchCamera?.();
          if (!switched) setSelfVisible((v) => !v);
        }}
        style={[styles.abs, { left: fx(296), width: fx(53), height: fx(53) }, b(818, 53)]}
      >
        <Image source={A.flip} style={StyleSheet.absoluteFill} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000', overflow: 'hidden' },
  abs: { position: 'absolute' },
  self: { position: 'absolute', left: fx(293), width: fx(112), height: fx(113), borderRadius: fx(20), overflow: 'hidden' },
  name: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontFamily: authFonts.light, fontSize: fx(38), lineHeight: fx(46), letterSpacing: fx(-0.76), color: '#FFFFFF' },
  timerRow: { position: 'absolute', left: fx(191), flexDirection: 'row', alignItems: 'center', gap: fx(11), height: fx(23) },
  timer: { fontFamily: authFonts.medium, fontSize: fx(12), lineHeight: fx(23), letterSpacing: fx(-0.24), color: '#FFFFFF' },
  end: {
    position: 'absolute',
    left: fx(148),
    width: fx(134),
    height: fx(53),
    borderRadius: fx(55.5),
    backgroundColor: '#FF03B3',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },
  endText: { fontFamily: authFonts.medium, fontSize: fx(16), letterSpacing: fx(-0.32), color: '#FFFFFF' },
  muteSlash: { position: 'absolute', left: fx(14), top: fx(25.5), width: fx(25), height: 2, backgroundColor: '#000000', transform: [{ rotate: '-45deg' }] },
});

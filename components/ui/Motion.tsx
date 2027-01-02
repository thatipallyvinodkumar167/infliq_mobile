import React, { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Dimensions, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { useSegments } from 'expo-router';
import { Bell, Check } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { realtime } from '../../services/realtimeClient';
import { fx, infliqFonts } from '../../theme';
import { LogoMark } from './BrandLogo';

/* Every animation here is decoration: it never takes touches, delays an action or holds data. */

/* ── Reduced motion: the phone's setting, or the one under Settings > Accessibility ── */
const MOTION_KEY = 'infliq_reduce_motion';
let phoneReduced = false;
let appReduced = false;
AccessibilityInfo.isReduceMotionEnabled().then((v) => { phoneReduced = v; }).catch(() => undefined);
AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => { phoneReduced = v; });
AsyncStorage.getItem(MOTION_KEY).then((v) => { appReduced = v === '1'; }).catch(() => undefined);
export function setReduceMotion(on: boolean) {
  appReduced = on;
  AsyncStorage.setItem(MOTION_KEY, on ? '1' : '0').catch(() => undefined);
}
const still = () => phoneReduced || appReduced;

/* ── Celebrations: login, sign-up and publishing ── */
type Celebration = { kind: 'login' | 'signup' | 'published'; name?: string };
let play: ((c: Celebration) => void) | null = null;
export const celebrate = (kind: Celebration['kind'], name?: string | null) => {
  if (!still()) play?.({ kind, name: name?.trim().split(/\s+/)[0] || undefined });
};

const COLORS = ['#EAFF00', '#00B2FF', '#FF4F64', '#FFFFFF', '#B892FF', '#FF9363'];
/** Fixed pseudo-random pieces, so nothing is computed while the animation runs. */
const PIECES = Array.from({ length: 34 }, (_, i) => {
  const angle = i * 2.4 + ((i * 7) % 5) * 0.17;
  const reach = 84 + ((i * 61) % 131);
  return {
    x: Math.cos(angle) * reach,
    y: Math.sin(angle) * reach * 0.85 - 70,
    fall: 150 + ((i * 37) % 130),
    spin: `${(i % 2 ? 1 : -1) * (240 + ((i * 71) % 300))}deg`,
    color: COLORS[i % COLORS.length],
    w: i % 3 === 0 ? 8 : 7,
    h: i % 3 === 0 ? 8 : 13,
    round: i % 3 === 0,
  };
});

function Confetti({ t, from }: { t: Animated.Value; from: number }) {
  const at = (p: number) => from + (1 - from) * p;
  return (
    <>
      {PIECES.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            width: p.w,
            height: p.h,
            borderRadius: p.round ? 4 : 2,
            backgroundColor: p.color,
            opacity: t.interpolate({ inputRange: [0, from, at(0.08), at(0.7), 1], outputRange: [0, 0, 1, 1, 0] }),
            transform: [
              { translateX: t.interpolate({ inputRange: [0, from, at(0.35), 1], outputRange: [0, 0, p.x, p.x * 1.2] }) },
              { translateY: t.interpolate({ inputRange: [0, from, at(0.35), 1], outputRange: [0, 0, p.y, p.y + p.fall] }) },
              { rotate: t.interpolate({ inputRange: [0, from, 1], outputRange: ['0deg', '0deg', p.spin] }) },
            ],
          }}
        />
      ))}
    </>
  );
}

function Ring({ t, from, to, size = 120 }: { t: Animated.Value; from: number; to: number; size?: number }) {
  return (
    <Animated.View
      style={{
        position: 'absolute',
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 2,
        borderColor: '#FFFFFF',
        opacity: t.interpolate({ inputRange: [0, from, from + 0.02, to, 1], outputRange: [0, 0, 0.55, 0, 0] }),
        transform: [{ scale: t.interpolate({ inputRange: [0, from, to, 1], outputRange: [0.7, 0.7, 3.4, 3.4] }) }],
      }}
    />
  );
}

/** Brand screen that covers the change from the login page to Home, then lifts away. */
function Welcome({ kind, name, onDone }: Celebration & { onDone: () => void }) {
  const t = useRef(new Animated.Value(0)).current;
  const logo = useRef(new Animated.Value(0)).current;
  const isNew = kind === 'signup';
  useEffect(() => {
    Animated.spring(logo, { toValue: 1, friction: 5, tension: 70, delay: 120, useNativeDriver: true }).start();
    Animated.timing(t, { toValue: 1, duration: isNew ? 2500 : 1700, easing: Easing.linear, useNativeDriver: true }).start(onDone);
    // Plays once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const line = (from: number) => ({
    opacity: t.interpolate({ inputRange: [0, from, from + 0.12, 1], outputRange: [0, 0, 1, 1] }),
    transform: [{ translateY: t.interpolate({ inputRange: [0, from, from + 0.16, 1], outputRange: [22, 22, 0, 0] }) }],
  });
  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        styles.center,
        {
          opacity: t.interpolate({ inputRange: [0, 0.07, 0.8, 1], outputRange: [0, 1, 1, 0] }),
          transform: [{ scale: t.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 1.12] }) }],
        },
      ]}
    >
      <LinearGradient colors={['#13197D', '#5F03FF', '#9B62FF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.stage}>
        <Ring t={t} from={0.12} to={0.55} />
        <Ring t={t} from={0.26} to={0.72} />
        {isNew ? <Confetti t={t} from={0.14} /> : null}
        <Animated.View
          style={{
            transform: [
              { scale: logo },
              { rotate: logo.interpolate({ inputRange: [0, 1], outputRange: ['-50deg', '0deg'] }) },
            ],
          }}
        >
          <LogoMark size={fx(104)} color="#FFFFFF" />
        </Animated.View>
      </View>
      <Animated.Text style={[styles.hello, line(0.2)]}>{isNew ? 'Welcome to INFLIQ' : 'Welcome back'}</Animated.Text>
      {name ? <Animated.Text numberOfLines={1} style={[styles.name, line(0.28)]}>{name}</Animated.Text> : null}
    </Animated.View>
  );
}

/** A tick that pops with confetti over the page that opens after publishing. */
function Published({ onDone }: { onDone: () => void }) {
  const t = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 80, useNativeDriver: true }).start();
    Animated.timing(t, { toValue: 1, duration: 1900, easing: Easing.linear, useNativeDriver: true }).start(onDone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={[StyleSheet.absoluteFill, styles.center]}>
      <View style={styles.stage}>
        <Confetti t={t} from={0.06} />
        <Animated.View
          style={{
            opacity: t.interpolate({ inputRange: [0, 0.74, 0.92, 1], outputRange: [1, 1, 0, 0] }),
            transform: [
              { translateY: t.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0, 0, -120] }) },
              { scale: pop },
            ],
          }}
        >
          <LinearGradient colors={['#5F03FF', '#A855F7']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.disc}>
            <Animated.View style={{ transform: [{ scale: t.interpolate({ inputRange: [0, 0.1, 0.22, 0.3, 1], outputRange: [0, 0, 1.25, 1, 1] }) }] }}>
              <Check size={fx(52)} color="#FFFFFF" strokeWidth={3.2} />
            </Animated.View>
          </LinearGradient>
        </Animated.View>
      </View>
    </View>
  );
}

/** A bell that drops in and rings when a notification arrives while the app is open. */
function BellDrop({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const t = useRef(new Animated.Value(0)).current;
  const drop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(drop, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }).start();
    Animated.timing(t, { toValue: 1, duration: 1900, easing: Easing.linear, useNativeDriver: true }).start(onDone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const size = fx(54);
  return (
    <Animated.View
      style={[
        styles.bell,
        {
          top: insets.top + fx(8),
          opacity: t.interpolate({ inputRange: [0, 0.82, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-(insets.top + fx(80)), 0] }) },
            { scale: t.interpolate({ inputRange: [0, 0.82, 1], outputRange: [1, 1, 0.5] }) },
          ],
        },
      ]}
    >
      {[0.2, 0.34].map((from) => (
        <Animated.View
          key={from}
          style={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: '#8B5CF6',
            opacity: t.interpolate({ inputRange: [0, from, from + 0.01, from + 0.34, 1], outputRange: [0, 0, 0.4, 0, 0] }),
            transform: [{ scale: t.interpolate({ inputRange: [0, from, from + 0.34, 1], outputRange: [1, 1, 2.3, 2.3] }) }],
          }}
        />
      ))}
      <LinearGradient colors={['#5F03FF', '#A855F7']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.center, { width: size, height: size, borderRadius: size / 2 }]}>
        <Animated.View
          style={{
            transform: [
              {
                rotate: t.interpolate({
                  inputRange: [0, 0.2, 0.26, 0.32, 0.38, 0.44, 0.5, 0.56, 0.62, 1],
                  outputRange: ['0deg', '0deg', '22deg', '-20deg', '16deg', '-13deg', '9deg', '-5deg', '0deg', '0deg'],
                }),
              },
            ],
          }}
        >
          <Bell size={fx(25)} color="#FFFFFF" strokeWidth={2.3} />
        </Animated.View>
      </LinearGradient>
    </Animated.View>
  );
}

/** Mounted once, above every screen. */
export function MotionHost() {
  const [show, setShow] = useState<(Celebration & { key: number }) | null>(null);
  const [bell, setBell] = useState(0);
  const segments = useSegments() as string[];
  // The Global Pulse page keeps its own look.
  const onPulse = segments[0] === '(tabs)' && (!segments[1] || segments[1] === 'index');
  const onPulseRef = useRef(onPulse);
  onPulseRef.current = onPulse;

  useEffect(() => {
    play = (c) => setShow({ ...c, key: Date.now() });
    const ring = () => {
      if (!still() && !onPulseRef.current) setBell((now) => now || Date.now());
    };
    const off = realtime.on('notification:new', ring);
    return () => {
      play = null;
      off();
    };
  }, []);

  if (!show && !bell) return null;
  return (
    <View pointerEvents="none" style={styles.host} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {bell && !onPulse ? <BellDrop key={bell} onDone={() => setBell(0)} /> : null}
      {show?.kind === 'published' ? <Published key={show.key} onDone={() => setShow(null)} /> : null}
      {show && show.kind !== 'published' ? <Welcome key={show.key} kind={show.kind} name={show.name} onDone={() => setShow(null)} /> : null}
    </View>
  );
}

/* ── Refreshing ── */
const SCREEN_W = Dimensions.get('window').width;
/** A light that sweeps along the top of a list while it refreshes. */
export function RefreshShine({ active, top = 0 }: { active: boolean; top?: number }) {
  const sweep = useRef(new Animated.Value(0)).current;
  const on = active && !still();
  useEffect(() => {
    if (!on) return;
    sweep.setValue(0);
    const loop = Animated.loop(Animated.timing(sweep, { toValue: 1, duration: 950, easing: Easing.inOut(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [on, sweep]);
  if (!on) return null;
  return (
    <View pointerEvents="none" style={[styles.shine, { top }]}>
      <Animated.View style={{ transform: [{ translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [-SCREEN_W * 0.6, SCREEN_W] }) }] }}>
        <LinearGradient colors={['rgba(95,3,255,0)', '#5F03FF', '#00B2FF', 'rgba(0,178,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: SCREEN_W * 0.6, height: 3 }} />
      </Animated.View>
    </View>
  );
}

/** Style for a list that settles into place each time a refresh finishes. */
export function useSettle(refreshing: boolean) {
  const v = useRef(new Animated.Value(1)).current;
  const was = useRef(refreshing);
  useEffect(() => {
    if (was.current && !refreshing && !still()) {
      v.setValue(0);
      Animated.spring(v, { toValue: 1, friction: 8, tension: 55, useNativeDriver: true }).start();
    }
    was.current = refreshing;
  }, [refreshing, v]);
  return useMemo(
    () => ({
      // No fading here: card shadows show through as grey boxes on Android.
      transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [44, 0] }) }],
    }),
    [v],
  );
}

/* ── Small pieces ── */
/** Slides its content up once, when it first appears. */
export function RiseIn({ children, index = 0, style }: { children: ReactNode; index?: number; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(still() ? 1 : 0)).current;
  useEffect(() => {
    const a = Animated.timing(v, { toValue: 1, duration: 320, delay: Math.min(index, 9) * 45, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** A comment that was just posted springs in with a glow that fades. */
export function FreshComment({ fresh, onPlayed, children }: { fresh: boolean; onPlayed: () => void; children: ReactNode }) {
  const run = useRef(fresh && !still()).current;
  const pop = useRef(new Animated.Value(run ? 0 : 1)).current;
  const glow = useRef(new Animated.Value(run ? 1 : 0)).current;
  useEffect(() => {
    if (fresh) onPlayed();
    if (!run) return;
    Animated.parallel([
      Animated.spring(pop, { toValue: 1, friction: 6, tension: 75, useNativeDriver: true }),
      Animated.timing(glow, { toValue: 0, duration: 1100, delay: 500, useNativeDriver: true }),
    ]).start();
    // Plays once, when the comment appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!run) return <View>{children}</View>;
  return (
    <Animated.View
      style={{
        opacity: pop.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
        transform: [
          { translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [46, 0] }) },
          { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) },
        ],
      }}
    >
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(139,92,246,0.24)', opacity: glow }]} />
      {children}
    </Animated.View>
  );
}

/** Springs its content into view, such as the send button. */
export function PopIn({ children }: { children: ReactNode }) {
  const v = useRef(new Animated.Value(still() ? 1 : 0.3)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: 1, friction: 5, tension: 130, useNativeDriver: true }).start();
  }, [v]);
  return <Animated.View style={{ transform: [{ scale: v }] }}>{children}</Animated.View>;
}

/** A short shake for an error message. Plays when the message appears. */
export function ShakeIn({ children }: { children: ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still()) return;
    Animated.timing(v, { toValue: 1, duration: 420, easing: Easing.linear, useNativeDriver: true }).start();
  }, [v]);
  return (
    <Animated.View style={{ transform: [{ translateX: v.interpolate({ inputRange: [0, 0.15, 0.35, 0.55, 0.75, 1], outputRange: [0, -9, 8, -6, 4, 0] }) }] }}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 9998, elevation: 19, overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
  stage: { width: fx(140), height: fx(140), alignItems: 'center', justifyContent: 'center' },
  hello: { fontFamily: infliqFonts.medium, fontSize: fx(18), color: '#E3DCFF', marginTop: fx(10) },
  name: { fontFamily: infliqFonts.bold, fontSize: fx(30), lineHeight: fx(38), color: '#FFFFFF', marginTop: fx(4), paddingHorizontal: fx(24) },
  disc: { width: fx(108), height: fx(108), borderRadius: fx(54), alignItems: 'center', justifyContent: 'center' },
  bell: { position: 'absolute', alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  shine: { position: 'absolute', left: 0, right: 0, height: 3, overflow: 'hidden', zIndex: 30 },
});

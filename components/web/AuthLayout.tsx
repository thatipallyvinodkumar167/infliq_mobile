/** Photo header with a white sheet that holds the form, as on the website's phone login and sign-up. */
import React, { useCallback, useEffect, useRef } from 'react';
import { BackHandler, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAndroidKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { infliqFonts } from '../../theme';
import { LogoMark, Wordmark } from '../ui/BrandLogo';
import { IconButton, RevealFieldContext, T, useWebColors } from './kit';

const bgPhoto = require('../../assets/figma/login/bg-photo.png');

const LEGAL_LINKS = [
  ['About', '/legal/about'],
  ['Help', '/legal/help'],
  ['Terms', '/legal/policy/terms-of-use'],
  ['Privacy', '/legal/policy/privacy-policy'],
  ['Delete account', '/legal/policy/account-deletion-policy'],
  ['Child safety', '/legal/policy/child-safety-policy'],
] as const;

function LegalLinks() {
  const router = useRouter();
  return (
    <View style={styles.legal}>
      {LEGAL_LINKS.map(([label, path]) => (
        <Pressable key={path} accessibilityRole="link" hitSlop={8} onPress={() => router.push(path as never)}>
          <T size={13} tone="secondary">{label}</T>
        </Pressable>
      ))}
    </View>
  );
}

type AuthLayoutProps = {
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  onBack?: () => void;
  /** The phone's own Back button also runs `onBack`, for steps inside one screen. */
  catchBack?: boolean;
  /** Shows the large headline, as on Log in. */
  hero?: boolean;
};

export function AuthLayout({ title, subtitle, children, onBack, catchBack, hero }: AuthLayoutProps) {
  const c = useWebColors();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const short = height < 700;
  const headlineSize = short || width < 360 ? 22 : 27;
  const headline = { fontSize: headlineSize, lineHeight: headlineSize * 1.28, letterSpacing: -headlineSize * 0.018 };
  const keyboardHeight = useAndroidKeyboardHeight();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollY = useRef(0);

  // Keep the focused field, and a little of what follows it, above the keyboard.
  const reveal = useCallback(() => {
    setTimeout(() => {
      const keyboard = Keyboard.metrics?.()?.height ?? 0;
      if (!keyboard) return;
      TextInput.State.currentlyFocusedInput()?.measureInWindow((_x, y, _w, h) => {
        const over = y + h + 155 - (height - keyboard);
        const under = y - (insets.top + 60);
        const by = over > 0 ? Math.min(over, Math.max(under, 0)) : Math.min(under, 0);
        if (by) scrollRef.current?.scrollTo({ y: scrollY.current + by, animated: true });
      });
    }, 80);
  }, [height, insets.top]);
  useEffect(() => {
    if (keyboardHeight > 0) reveal();
  }, [keyboardHeight, reveal]);

  useFocusEffect(
    useCallback(() => {
      if (!catchBack || !onBack) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onBack();
        return true;
      });
      return () => sub.remove();
    }, [catchBack, onBack])
  );

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <ExpoImage source={bgPhoto} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="center" />
      <LinearGradient
        colors={['rgba(0,20,135,0.86)', 'rgba(38,26,150,0.72)', 'rgba(112,64,189,0.82)']}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
          overScrollMode="never"
          scrollEventThrottle={32}
          onScroll={(e) => {
            scrollY.current = e.nativeEvent.contentOffset.y;
          }}
        >
          <View style={[styles.hero, { paddingTop: insets.top + (short ? 14 : 22), paddingBottom: short ? 18 : 30, gap: short ? 14 : 26 }]}>
            <View style={styles.topRow}>
              {onBack ? (
                <View style={styles.back}>
                  <IconButton label="Go back" bg="rgba(255,255,255,0.16)" onPress={onBack} icon={<ArrowLeft size={20} color="#FFFFFF" />} />
                </View>
              ) : null}
              <View style={styles.logo} accessible accessibilityLabel="INFLIQ">
                <LogoMark size={38} color="#FFFFFF" />
                <Wordmark height={22} color="#FFFFFF" />
              </View>
            </View>
            {hero ? (
              <T color="#FFFFFF" align="center" style={headline}>
                {'Redefines how the world\n'}
                <T color="#FFFFFF" style={[headline, styles.bold]}>connects instant,</T>
                {'\nintelligent, and\ninfinitely inspiring.'}
              </T>
            ) : (
              <T size={short ? 15 : 17} lh={25} color="rgba(255,255,255,0.9)" align="center">Connect instantly. Inspire infinitely.</T>
            )}
          </View>

          <View
            style={[styles.sheet, { backgroundColor: c.card, paddingBottom: 18 + insets.bottom + keyboardHeight }]}
          >
            <View style={[styles.handle, { backgroundColor: c.border }]} />
            <View style={styles.body}>
              <View style={styles.titleBlock}>
                <T size={23} weight="bold" accessibilityRole="header">{title}</T>
                {typeof subtitle === 'string' ? <T tone="secondary">{subtitle}</T> : subtitle}
              </View>
              <RevealFieldContext.Provider value={reveal}>{children}</RevealFieldContext.Provider>
            </View>
            <LegalLinks />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#13197D' },
  flex: { flex: 1 },
  bold: { fontFamily: infliqFonts.bold },
  scrollContent: { flexGrow: 1, width: '100%', maxWidth: 520, alignSelf: 'center' },
  hero: { paddingHorizontal: 22 },
  topRow: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  back: { position: 'absolute', left: -6, zIndex: 1 },
  logo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sheet: {
    flexGrow: 1,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 24,
    paddingTop: 12,
    boxShadow: '0px -12px 40px rgba(6,8,50,0.35)',
  },
  handle: { width: 40, height: 4, borderRadius: 4, alignSelf: 'center', marginBottom: 22 },
  body: { gap: 20 },
  titleBlock: { gap: 6 },
  legal: { marginTop: 'auto', paddingTop: 28, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 18 },
});

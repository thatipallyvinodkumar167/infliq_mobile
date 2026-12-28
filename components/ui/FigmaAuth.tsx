// Shared pieces of the Figma auth screens: Forgot Password 4:24157, New User Register 4:24191,
// Registration success 4:24236, Reset success 4:24242.
import React, { forwardRef } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { authFonts, fx, useTheme } from '../../theme';

const tileRing = require('../../assets/figma/auth/tile-ring.svg');
const tileSparkle = require('../../assets/figma/auth/tile-sparkle.svg');
const successBadge = require('../../assets/figma/auth/success-badge.svg');
const backIcon = require('../../assets/figma/settings/back.svg');

export const authIcons = {
  mail: require('../../assets/figma/auth/mail.svg'),
  key: require('../../assets/figma/auth/key.svg'),
  mobile: require('../../assets/figma/auth/mobile.svg'),
  user: require('../../assets/figma/auth/user.svg'),
};

/** 80×80 logo tile, radius 30, gradient 126.9deg rgb(19,25,125) → rgb(93,37,180). */
export function AuthLogoTile() {
  return (
    <View style={s.tile}>
      <LinearGradient
        colors={['rgb(19, 25, 125)', 'rgb(93, 37, 180)']}
        locations={[0, 1]}
        // CSS 126.94deg with stops at -31.166% and 86.986%, mapped to start/end points.
        start={{ x: -0.407, y: -0.18 }}
        end={{ x: 0.914, y: 0.811 }}
        style={StyleSheet.absoluteFill}
      />
      <ExpoImage source={tileRing} style={s.tileRing} contentFit="fill" />
      <ExpoImage source={tileSparkle} style={s.tileSparkle} contentFit="fill" />
    </View>
  );
}

type InputProps = TextInputProps & { icon: number; iconSize?: number; right?: React.ReactNode };

/** 330×55 input, radius 15, border #D0D5DD, 14px padding, 8px gap, 16px Regular #667085 placeholder. */
export const AuthInput = forwardRef<any, InputProps>(function AuthInput(
  { icon, iconSize = 24, right, style, ...rest },
  ref,
) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        s.input,
        theme.isDark && { backgroundColor: theme.colors.surfaceSubtle, borderColor: theme.colors.borderDefault },
      ]}
    >
      <ExpoImage source={icon} style={{ width: iconSize, height: iconSize }} contentFit="contain" />
      <TextInput
        ref={ref}
        placeholderTextColor="#667085"
        autoCapitalize="none"
        autoCorrect={false}
        style={[s.inputText, theme.isDark && { color: theme.colors.textPrimary }, style]}
        {...rest}
      />
      {right}
    </View>
  );
});

/** 330×55 button, radius 10, #5F03FF, 16px Medium white. */
export function AuthButton({ label, onPress, loading }: { label: string; onPress: () => void; loading?: boolean }) {
  return (
    <TouchableOpacity
      activeOpacity={0.88}
      disabled={loading}
      onPress={onPress}
      style={[s.button, loading && { opacity: 0.7 }]}
    >
      {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={s.buttonText}>{label}</Text>}
    </TouchableOpacity>
  );
}

/** Small inline action placed at the right end of an input (for example "Get OTP"). */
export function AuthInlineAction({ label, onPress, busy }: { label: string; onPress: () => void; busy?: boolean }) {
  return (
    <TouchableOpacity onPress={onPress} disabled={busy} hitSlop={8}>
      {busy ? <ActivityIndicator size="small" color="#5F03FF" /> : <Text style={s.inlineAction}>{label}</Text>}
    </TouchableOpacity>
  );
}

export function AuthMessage({ text, kind }: { text: string | null; kind: 'error' | 'info' }) {
  if (!text) return null;
  return <Text style={[s.message, kind === 'error' ? s.error : s.info]}>{text}</Text>;
}

/**
 * Page frame: white screen, logo tile + 24px Medium title centred, then a 330px column with 13px gaps.
 * The whole block is centred vertically, as in Figma. `formGap` is the space between the title and the form.
 */
export function AuthPage({ title, formGap, children }: { title: string; formGap: number; children: React.ReactNode }) {
  const { theme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const backTop = Math.max(insets.top + fx(8), fx(40));
  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/login' as never);
  };
  return (
    <View style={[s.root, theme.isDark && { backgroundColor: theme.colors.surfaceDefault }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={s.block}>
            <AuthLogoTile />
            <Text style={[s.title, theme.isDark && { color: theme.colors.textPrimary }]}>{title}</Text>
            <View style={[s.form, { marginTop: formGap }]}>{children}</View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <TouchableOpacity
        accessibilityLabel="Back"
        onPress={handleBack}
        hitSlop={8}
        style={[s.backBtn, { top: backTop }]}
      >
        <ExpoImage source={backIcon} style={s.backIcon} contentFit="contain" />
      </TouchableOpacity>
    </View>
  );
}

/** 109px badge with 16px Regular label 0px below it, centred on screen. */
export function AuthSuccess({ label }: { label: string }) {
  const { theme } = useTheme();
  return (
    <View style={[s.root, s.successRoot, theme.isDark && { backgroundColor: theme.colors.surfaceDefault }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />
      <ExpoImage source={successBadge} style={s.badge} contentFit="contain" />
      <Text style={[s.successText, theme.isDark && { color: theme.colors.textPrimary }]}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  flex: { flex: 1 },
  backBtn: { position: 'absolute', left: fx(24), width: fx(48), height: fx(48), zIndex: 10 },
  backIcon: { width: fx(48), height: fx(48) },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingVertical: 40 },
  block: { alignItems: 'center', paddingHorizontal: 50 },
  tile: { width: 80, height: 80, borderRadius: 30, overflow: 'hidden' },
  // Ring 36.19×36.44 at (21.02, 26.23); sparkle 22.7×24.05 at (43.8, 11.55) inside the tile.
  tileRing: { position: 'absolute', left: 21.02, top: 26.23, width: 36.19, height: 36.44 },
  tileSparkle: { position: 'absolute', left: 43.8, top: 11.55, width: 22.7, height: 24.05 },
  title: { marginTop: 28, fontFamily: authFonts.medium, fontSize: 24, color: '#000000', textAlign: 'center' },
  form: { width: '100%', maxWidth: 330, gap: 13 },
  input: {
    height: 55,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D0D5DD',
    borderRadius: 15,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  inputText: {
    flex: 1,
    height: 53,
    paddingVertical: 0,
    fontFamily: authFonts.regular,
    fontSize: 16,
    color: '#101828',
  },
  button: {
    height: 55,
    borderRadius: 10,
    backgroundColor: '#5F03FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontFamily: authFonts.medium, fontSize: 16, color: '#FFFFFF' },
  inlineAction: { fontFamily: authFonts.medium, fontSize: 14, color: '#5F03FF' },
  message: { fontFamily: authFonts.medium, fontSize: 13, textAlign: 'center' },
  error: { color: '#F04438' },
  info: { color: '#5F03FF' },
  successRoot: { alignItems: 'center', justifyContent: 'center' },
  badge: { width: 109, height: 109 },
  successText: { fontFamily: authFonts.regular, fontSize: 16, color: '#000000' },
});

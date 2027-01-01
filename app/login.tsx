import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { AtSign, Check, CircleAlert, Eye, EyeOff, KeyRound } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LogoMark, Wordmark } from '../components/ui/BrandLogo';
import { showInfliqToast } from '../components/ui/InfliqToast';
import { useAuth } from '../hooks/useAuth';
import { useAndroidKeyboardHeight } from '../hooks/useKeyboardHeight';
import { validateIdentifier, validatePassword } from '../services/validation';
import { authV2Api } from '../services/infliqApi';
import { tokenStorage } from '../services/api';
import { infliqFonts as font, useTheme } from '../theme';

const bgPhoto = require('../assets/figma/login/bg-photo.png');

/** Signed-out people cannot open the in-app settings pages, so these open on the website. */
const WEBSITE = 'https://infliqweb.vercel.app';
const LEGAL_LINKS = [
  ['About', '/settings/about'],
  ['Help', '/settings/help'],
  ['Terms', '/terms'],
  ['Privacy', '/privacy-policy'],
  ['Delete account', '/delete-account'],
  ['Child safety', '/child-safety'],
] as const;

// Same colours as the website's login (infliq_web/src/theme/tokens.ts).
const light = {
  bg: '#FFFFFF', card: '#FFFFFF', elevated: '#F3F4F6', border: '#D0D5DD', hairline: '#EAECF0',
  text: '#101828', text2: '#667085', muted: '#667085', primary: '#5F03FF', primarySoft: '#F1EAFF',
  primaryText: '#5F03FF', danger: '#D92D20', dangerBg: '#FEF3F2',
};
const dark: typeof light = {
  bg: '#0B0D18', card: '#111526', elevated: '#1C2237', border: '#2D354C', hairline: '#1E2438',
  text: '#F8FAFC', text2: '#A7B0C0', muted: '#8E97A8', primary: '#5F03FF', primarySoft: '#241A4D',
  primaryText: '#A98BFF', danger: '#F97066', dangerBg: '#3A1A1F',
};
type Colors = typeof light;

type FieldProps = TextInputProps & {
  c: Colors;
  label: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
  error?: string;
  secret?: boolean;
  inputRef?: React.Ref<React.ComponentRef<typeof TextInput>>;
};

/** Labelled input with the icon, focus ring and error line used on the website. */
function Field({ c, label, icon: Icon, error, secret, inputRef, onFocus, onBlur, ...props }: FieldProps) {
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  const Toggle = shown ? Eye : EyeOff;
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: c.text2 }]}>{label}</Text>
      <View
        style={[
          styles.inputWrap,
          { backgroundColor: c.bg, borderColor: error ? c.danger : focused ? c.primaryText : c.border },
          focused && { boxShadow: `0px 0px 0px 3px ${c.primarySoft}` },
        ]}
      >
        <Icon size={18} color={c.muted} />
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          autoCapitalize="none"
          autoCorrect={false}
          placeholderTextColor={c.muted}
          {...props}
          secureTextEntry={secret && !shown}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, { color: c.text }]}
        />
        {secret ? (
          <Pressable
            onPress={() => setShown((v) => !v)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={shown ? 'Hide password' : 'Show password'}
            style={styles.eyeBtn}
          >
            <Toggle size={18} color={c.muted} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text accessibilityRole="alert" style={[styles.fieldError, { color: c.danger }]}>{error}</Text> : null}
    </View>
  );
}

export default function LoginScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const c = theme.isDark ? dark : light;
  const { login, verify2fa } = useAuth();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const short = height < 700;
  const headlineSize = short || width < 360 ? 22 : 27;
  const keyboardHeight = useAndroidKeyboardHeight();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const sheetY = useRef(0);

  // Bring the whole form above the keyboard.
  useEffect(() => {
    if (keyboardHeight > 0) {
      const t = setTimeout(() => scrollRef.current?.scrollTo({ y: sheetY.current - insets.top, animated: true }), 80);
      return () => clearTimeout(t);
    }
  }, [keyboardHeight, insets.top]);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [twoFaCode, setTwoFaCode] = useState('');
  const [selectionToken, setSelectionToken] = useState<string | null>(null);
  const [accountsList, setAccountsList] = useState<Array<{ id: string; username: string; name?: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [remember, setRemember] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<{ identifier?: string; password?: string }>({});

  const handleLogin = async () => {
    setErrorMsg(null);
    const idCheck = validateIdentifier(identifier);
    const pwCheck = validatePassword(password, 6);
    setFieldErrors({ identifier: idCheck.error, password: pwCheck.error });
    if (!idCheck.valid || !pwCheck.valid) return;
    setLoading(true);
    try {
      if (challengeToken) {
        if (twoFaCode.trim().length < 6) {
          setErrorMsg('Enter the 6-digit 2FA verification code.');
          return;
        }
        const res = await verify2fa(challengeToken, twoFaCode.trim());
        if (res.success) {
          router.replace('/(tabs)/explore-screen' as never);
        } else {
          setErrorMsg(res.error || 'Invalid 2FA code.');
        }
        return;
      }
      const res: any = await login(identifier.trim(), password, remember);
      if (res.success) {
        router.replace('/(tabs)/explore-screen' as never);
      } else if (res.twoFactorRequired && res.challengeToken) {
        setChallengeToken(res.challengeToken);
        setTwoFaCode('');
      } else if (res.selectionToken && Array.isArray(res.accounts)) {
        setSelectionToken(res.selectionToken);
        setAccountsList(res.accounts);
      } else {
        const msg = res.error || 'Unable to sign in. Please try again.';
        setErrorMsg(msg);
        showInfliqToast({ title: 'Login Failed', message: msg, kind: 'error' });
      }
    } finally {
      setLoading(false);
    }
  };

  const openForgotPassword = () =>
    router.push({
      pathname: '/otp/ForgotPasswordScreen',
      params: identifier.trim() ? { identifier: identifier.trim() } : {},
    } as never);

  const chooseAccount = async (userId: string) => {
    if (!selectionToken) return;
    setLoading(true);
    try {
      const sel: any = await authV2Api.selectAccount({ selectionToken, userId });
      if (sel?.accessToken) {
        await tokenStorage.saveTokens(sel.accessToken, sel.refreshToken || '', sel.sessionId);
        router.replace('/(tabs)/explore-screen' as never);
      }
    } catch (e: any) {
      setErrorMsg(e?.message || 'Unable to select account.');
    } finally {
      setLoading(false);
    }
  };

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
        >
          <View
            style={[
              styles.hero,
              { paddingTop: insets.top + (short ? 14 : 22), paddingBottom: short ? 18 : 30, gap: short ? 14 : 26 },
            ]}
          >
            <View style={styles.logoRow} accessible accessibilityLabel="INFLIQ">
              <LogoMark size={38} color="#FFFFFF" />
              <Wordmark height={22} color="#FFFFFF" />
            </View>
            <Text
              style={[
                styles.headline,
                { fontSize: headlineSize, lineHeight: headlineSize * 1.28, letterSpacing: -headlineSize * 0.018 },
              ]}
            >
              {'Redefines how the world\n'}
              <Text style={styles.headlineBold}>connects instant,</Text>
              {'\nintelligent, and\ninfinitely inspiring.'}
            </Text>
          </View>

          <View
            onLayout={(e) => {
              sheetY.current = e.nativeEvent.layout.y;
            }}
            style={[styles.sheet, { backgroundColor: c.card, paddingBottom: 18 + insets.bottom + keyboardHeight }]}
          >
            <View style={[styles.handle, { backgroundColor: c.border }]} />

            <View style={styles.titleBlock}>
              <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>Log in</Text>
              <Text style={[styles.subtitle, { color: c.text2 }]}>Good to see you again.</Text>
            </View>

            <View style={styles.form}>
              {errorMsg ? (
                <View accessibilityRole="alert" style={[styles.errorBox, { backgroundColor: c.dangerBg }]}>
                  <CircleAlert size={18} color={c.danger} style={styles.errorIcon} />
                  <Text style={[styles.errorText, { color: c.danger }]}>{errorMsg}</Text>
                </View>
              ) : null}

              <Field
                c={c}
                label="Username, email or mobile"
                placeholder="Enter username, email or mobile"
                icon={AtSign}
                value={identifier}
                onChangeText={(v) => {
                  setIdentifier(v);
                  setFieldErrors({});
                }}
                error={fieldErrors.identifier}
                autoComplete="username"
                keyboardType="email-address"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => passwordRef.current?.focus()}
              />
              <Field
                c={c}
                inputRef={passwordRef}
                label="Password"
                placeholder="Enter your password"
                icon={KeyRound}
                secret
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  setFieldErrors({});
                }}
                error={fieldErrors.password}
                autoComplete="current-password"
                returnKeyType="done"
                onSubmitEditing={handleLogin}
              />

              {selectionToken && accountsList.length > 0 ? (
                <View style={styles.field}>
                  <Text style={[styles.label, { color: c.text2 }]}>Choose an account</Text>
                  {accountsList.map((acc) => (
                    <Pressable
                      key={acc.id}
                      disabled={loading}
                      onPress={() => chooseAccount(acc.id)}
                      style={[styles.inputWrap, styles.accountRow, { backgroundColor: c.bg, borderColor: c.border }]}
                    >
                      <Text style={[styles.link, { color: c.text }]}>@{acc.username}</Text>
                      <Text style={[styles.link, { color: c.primaryText }]}>Continue</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              {challengeToken ? (
                <Field
                  c={c}
                  label="6-digit code"
                  icon={KeyRound}
                  value={twoFaCode}
                  onChangeText={setTwoFaCode}
                  autoComplete="one-time-code"
                  keyboardType="number-pad"
                  maxLength={6}
                  onSubmitEditing={handleLogin}
                />
              ) : null}

              <View style={styles.optionsRow}>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: remember }}
                  onPress={() => setRemember((v) => !v)}
                  hitSlop={8}
                  style={styles.rememberBtn}
                >
                  <View
                    style={[
                      styles.checkbox,
                      remember
                        ? { backgroundColor: c.primary }
                        : { backgroundColor: c.bg, borderWidth: 1.5, borderColor: c.border },
                    ]}
                  >
                    {remember ? <Check size={15} color="#FFFFFF" strokeWidth={3} /> : null}
                  </View>
                  <Text style={[styles.body, { color: c.text }]}>Remember me</Text>
                </Pressable>
                <Pressable accessibilityRole="link" onPress={openForgotPassword} hitSlop={10}>
                  <Text style={[styles.link, { color: c.primaryText }]}>Forgot password?</Text>
                </Pressable>
              </View>

              <Pressable
                accessibilityRole="button"
                disabled={loading}
                onPress={handleLogin}
                style={({ pressed }) => [
                  styles.button,
                  { backgroundColor: c.primary },
                  pressed && styles.pressed,
                  loading && styles.disabled,
                ]}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={[styles.buttonText, { color: '#FFFFFF' }]}>{challengeToken ? 'Verify' : 'Log in'}</Text>
                )}
              </Pressable>
            </View>

            <View style={[styles.newHere, { borderColor: c.hairline }]}>
              <Text style={[styles.body, styles.center, { color: c.text2 }]}>New to INFLIQ?</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/signup' as never)}
                style={({ pressed }) => [styles.button, { backgroundColor: c.elevated }, pressed && styles.pressed]}
              >
                <Text style={[styles.buttonText, { color: c.text }]}>Create new account</Text>
              </Pressable>
            </View>

            <View style={styles.legal}>
              {LEGAL_LINKS.map(([label, path]) => (
                <Pressable
                  key={path}
                  accessibilityRole="link"
                  hitSlop={8}
                  onPress={() => WebBrowser.openBrowserAsync(WEBSITE + path).catch(() => undefined)}
                >
                  <Text style={[styles.legalText, { color: c.text2 }]}>{label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#13197D' },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, width: '100%', maxWidth: 520, alignSelf: 'center' },
  hero: { paddingHorizontal: 22 },
  logoRow: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  headline: { fontFamily: font.regular, color: '#FFFFFF', textAlign: 'center' },
  headlineBold: { fontFamily: font.bold },
  sheet: {
    flexGrow: 1,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 24,
    paddingTop: 12,
    boxShadow: '0px -12px 40px rgba(6,8,50,0.35)',
  },
  handle: { width: 40, height: 4, borderRadius: 4, alignSelf: 'center', marginBottom: 22 },
  titleBlock: { gap: 6, marginBottom: 20 },
  title: { fontFamily: font.bold, fontSize: 23, lineHeight: 27.6, letterSpacing: -0.4 },
  subtitle: { fontFamily: font.regular, fontSize: 15, lineHeight: 21.3 },
  form: { gap: 16 },
  field: { gap: 6 },
  label: { fontFamily: font.medium, fontSize: 13, lineHeight: 18.5 },
  inputWrap: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  input: { flex: 1, minHeight: 46, paddingVertical: 0, fontFamily: font.regular, fontSize: 15 },
  eyeBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  fieldError: { fontFamily: font.regular, fontSize: 13, lineHeight: 18.5 },
  errorBox: { flexDirection: 'row', gap: 10, padding: 13, borderRadius: 14 },
  errorIcon: { marginTop: 1 },
  errorText: { flex: 1, fontFamily: font.regular, fontSize: 14, lineHeight: 19.9 },
  accountRow: { justifyContent: 'space-between' },
  optionsRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rememberBtn: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkbox: { width: 22, height: 22, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  body: { fontFamily: font.regular, fontSize: 14, lineHeight: 19.9 },
  center: { textAlign: 'center' },
  link: { fontFamily: font.semiBold, fontSize: 14, lineHeight: 19.9 },
  button: { height: 50, borderRadius: 12, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: font.semiBold, fontSize: 15, lineHeight: 21.3 },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.45 },
  newHere: { gap: 12, marginTop: 20, paddingTop: 18, borderTopWidth: 1 },
  legal: {
    marginTop: 'auto',
    paddingTop: 28,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 18,
  },
  legalText: { fontFamily: font.regular, fontSize: 13, lineHeight: 18.5 },
});

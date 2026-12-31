import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Eye, EyeOff } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthBackground } from '../components/ui/FigmaAuth';
import { showInfliqToast } from '../components/ui/InfliqToast';
import { useAuth } from '../hooks/useAuth';
import { useAndroidKeyboardHeight } from '../hooks/useKeyboardHeight';
import { validateIdentifier, validatePassword } from '../services/validation';
import { authV2Api } from '../services/infliqApi';
import { apiClient, tokenStorage } from '../services/api';
import { authFonts, useTheme } from '../theme';

const logoRing = require('../assets/figma/login/logo-ring.svg');
const logoSparkle = require('../assets/figma/login/logo-sparkle.svg');
const logoWordmark = require('../assets/figma/login/logo-wordmark.svg');
const iconMail = require('../assets/figma/login/icon-mail.svg');
const iconKey = require('../assets/figma/login/icon-key.svg');

export default function LoginScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { login, verify2fa } = useAuth();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const keyboardHeight = useAndroidKeyboardHeight();
  const showHeadline = keyboardHeight === 0 && windowHeight >= 700;
  const scrollRef = useRef<ScrollView>(null);
  const passwordRef = useRef<TextInput>(null);

  useEffect(() => {
    if (keyboardHeight > 0) {
      const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
      return () => clearTimeout(t);
    }
  }, [keyboardHeight]);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [twoFaCode, setTwoFaCode] = useState('');
  const [selectionToken, setSelectionToken] = useState<string | null>(null);
  const [accountsList, setAccountsList] = useState<Array<{ id: string; username: string; name?: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async () => {
    setErrorMsg(null);
    const idCheck = validateIdentifier(identifier);
    if (!idCheck.valid) {
      setErrorMsg(idCheck.error!);
      return;
    }
    const pwCheck = validatePassword(password, 6);
    if (!pwCheck.valid) {
      setErrorMsg(pwCheck.error!);
      return;
    }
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
      const res: any = await login(identifier.trim(), password);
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

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />

      <AuthBackground />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top : 0}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: keyboardHeight > 0 ? Math.max(insets.top + 16, 44) : showHeadline ? Math.max(insets.top + 48, 110) : Math.max(insets.top + 24, 56),
              paddingBottom: Math.max(16, insets.bottom + 12) + keyboardHeight,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.innerWrap, !showHeadline && { justifyContent: 'flex-start', gap: 18 }]}>
          {/* Top Brand + Headline Block */}
          <View style={styles.heroSection}>
            {/* Figma INFLIQ Logo Assembly */}
            <View style={[styles.logoRow, !showHeadline && { marginBottom: 4, justifyContent: 'center' }]}>
              <View style={styles.logoMarkBox}>
                <ExpoImage
                  source={logoRing}
                  style={styles.logoRing}
                  contentFit="contain"
                />
                <ExpoImage
                  source={logoSparkle}
                  style={styles.logoSparkle}
                  contentFit="contain"
                />
              </View>
              <ExpoImage
                source={logoWordmark}
                style={styles.logoWordmark}
                contentFit="contain"
              />
            </View>

            {/* Show tagline only on large screens when the keyboard is closed */}
            {showHeadline ? (
              <Text style={styles.headline}>
                <Text style={styles.headlineMedium}>{'Redefines how the world '}</Text>
                <Text style={styles.headlineBold}>{'connects instant, '}</Text>
                <Text style={styles.headlineMedium}>intelligent,   and infinitely      inspiring.</Text>
              </Text>
            ) : null}
          </View>

          {/* Bottom White Card: 398 x 348, radius 32, shadow 0 4 14 rgba(0,0,0,0.3) */}
          <View
            style={[
              styles.card,
              { marginTop: !showHeadline ? 24 : 16 },
              theme.isDark && { backgroundColor: theme.colors.surfaceCard },
            ]}
          >
            <View style={styles.formStack}>
              {/* Email Input: 55px tall, radius 15, border 1px #D0D5DD, px 14, gap 8, 20px mail icon */}
              <View
                style={[
                  styles.inputWrap,
                  theme.isDark && {
                    backgroundColor: theme.colors.surfaceSubtle,
                    borderColor: theme.colors.borderDefault,
                  },
                ]}
              >
                <ExpoImage source={iconMail} style={styles.mailIcon} contentFit="contain" />
                <TextInput
                  value={identifier}
                  onChangeText={setIdentifier}
                  placeholder="Username, email, or mobile"
                  placeholderTextColor="#667085"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  returnKeyType="next"
                  onFocus={() => {
                    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
                  }}
                  onSubmitEditing={() => passwordRef.current?.focus()}
                  style={[
                    styles.input,
                    theme.isDark && { color: theme.colors.textPrimary },
                  ]}
                />
              </View>

              {/* Password Input: 55px tall, radius 15, border 1px #D0D5DD, px 14, gap 8, 24px key icon */}
              <View
                style={[
                  styles.inputWrap,
                  theme.isDark && {
                    backgroundColor: theme.colors.surfaceSubtle,
                    borderColor: theme.colors.borderDefault,
                  },
                ]}
              >
                <ExpoImage source={iconKey} style={styles.keyIcon} contentFit="contain" />
                <TextInput
                  ref={passwordRef}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Password"
                  placeholderTextColor="#667085"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  returnKeyType="done"
                  onFocus={() => {
                    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
                  }}
                  style={[
                    styles.input,
                    theme.isDark && { color: theme.colors.textPrimary },
                  ]}
                  onSubmitEditing={handleLogin}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword((v) => !v)}
                  hitSlop={8}
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <Eye size={20} color="#667085" /> : <EyeOff size={20} color="#667085" />}
                </TouchableOpacity>
              </View>

              {selectionToken && accountsList.length > 0 ? (
              <View style={{ gap: 8, marginBottom: 12 }}>
                <Text style={[styles.label, { color: theme.colors.textPrimary }]}>Select an account</Text>
                {accountsList.map((acc) => (
                  <TouchableOpacity
                    key={acc.id}
                    style={[styles.inputBox, { paddingHorizontal: 14, justifyContent: 'space-between', flexDirection: 'row', alignItems: 'center' }]}
                    onPress={async () => {
                      setLoading(true);
                      try {
                        const sel: any = await authV2Api.selectAccount({ selectionToken, userId: acc.id });
                        if (sel?.accessToken) {
                          await tokenStorage.saveTokens(sel.accessToken, sel.refreshToken || '', sel.sessionId);
                          router.replace('/(tabs)/explore-screen' as never);
                        }
                      } catch (e: any) {
                        setErrorMsg(e?.message || 'Unable to select account.');
                      } finally {
                        setLoading(false);
                      }
                    }}
                  >
                    <Text style={{ fontWeight: '600', color: '#111827' }}>@{acc.username}</Text>
                    <Text style={{ color: '#7D3CF8', fontWeight: '600' }}>Continue</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

            {challengeToken ? (
                <View
                  style={[
                    styles.inputWrap,
                    theme.isDark && {
                      backgroundColor: theme.colors.surfaceSubtle,
                      borderColor: theme.colors.borderDefault,
                    },
                  ]}
                >
                  <ExpoImage source={iconKey} style={styles.keyIcon} contentFit="contain" />
                  <TextInput
                    value={twoFaCode}
                    onChangeText={setTwoFaCode}
                    placeholder="Enter 6-digit 2FA code"
                    placeholderTextColor="#667085"
                    keyboardType="number-pad"
                    maxLength={6}
                    style={[
                      styles.input,
                      theme.isDark && { color: theme.colors.textPrimary },
                    ]}
                    onSubmitEditing={handleLogin}
                  />
                </View>
              ) : null}

              {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

              {/* Login Button: 55px tall, radius 10, #5F03FF, Medium 16px white */}
              <TouchableOpacity
                activeOpacity={0.88}
                disabled={loading}
                onPress={handleLogin}
                style={[styles.loginBtn, loading && { opacity: 0.7 }]}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.loginBtnText}>{challengeToken ? 'Verify 2FA' : 'Login'}</Text>
                )}
              </TouchableOpacity>

              {/* Not in Figma: kept at the product owner's request */}
              <TouchableOpacity
                onPress={() =>
                  router.push({
                    pathname: '/otp/ForgotPasswordScreen',
                    params: identifier.trim() ? { identifier: identifier.trim() } : {},
                  } as never)
                }
                style={styles.forgotBtn}
                hitSlop={8}
              >
                <Text style={[styles.forgotText, theme.isDark && { color: theme.colors.textSecondary }]}>
                  Forgot Password?
                </Text>
              </TouchableOpacity>
            </View>

            {/* Create a New Account: 16px Regular black, underlined */}
            <TouchableOpacity
              onPress={() => router.push('/signup' as never)}
              style={styles.createAccountBtn}
            >
              <Text
                style={[
                  styles.createAccountText,
                  theme.isDark && { color: theme.colors.textPrimary },
                ]}
              >
                Create a New Account
              </Text>
            </TouchableOpacity>
          </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#001487',
  },
  flex: {
    flex: 1,
  },
  bgPhoto: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  bgOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 129,
    paddingBottom: 16,
  },
  innerWrap: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  heroSection: {
    width: '100%',
    maxWidth: 399,
    alignSelf: 'center',
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 45,
    marginBottom: 31,
  },
  logoMarkBox: {
    width: 44,
    height: 45,
    position: 'relative',
  },
  logoRing: {
    position: 'absolute',
    left: 0,
    top: 12.5,
    width: 32.6,
    height: 32.8,
  },
  logoSparkle: {
    position: 'absolute',
    left: 21.2,
    top: 0,
    width: 19.1,
    height: 20.3,
  },
  logoWordmark: {
    width: 82.9,
    height: 21.4,
    marginLeft: 3,
    marginTop: 8,
  },
  headline: {
    fontSize: 34,
    lineHeight: 55,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.25)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 4,
  },
  headlineMedium: {
    fontFamily: authFonts.medium,
  },
  headlineBold: {
    fontFamily: authFonts.bold,
  },
  card: {
    width: '100%',
    maxWidth: 398,
    minHeight: 348,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 32,
    paddingTop: 30,
    paddingBottom: 34,
    paddingHorizontal: 34,
    justifyContent: 'space-between',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 10,
  },
  formStack: {
    width: '100%',
    gap: 13,
  },
  inputWrap: {
    width: '100%',
    height: 55,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D0D5DD',
    borderRadius: 15,
    paddingHorizontal: 14,
    gap: 8,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  mailIcon: {
    width: 20,
    height: 20,
  },
  keyIcon: {
    width: 24,
    height: 24,
  },
  input: {
    flex: 1,
    height: 53,
    fontFamily: authFonts.regular,
    fontSize: 16,
    lineHeight: 24,
    color: '#101828',
    paddingVertical: 0,
  },
  errorText: {
    fontFamily: authFonts.medium,
    fontSize: 13,
    color: '#F04438',
    textAlign: 'center',
  },
  loginBtn: {
    width: '100%',
    height: 55,
    backgroundColor: '#5F03FF',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginBtnText: {
    fontFamily: authFonts.medium,
    fontSize: 16,
    color: '#FFFFFF',
    paddingHorizontal: 8,
    textAlign: 'center',
  },
  forgotBtn: {
    alignSelf: 'flex-end',
  },
  forgotText: {
    fontFamily: authFonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: '#667085',
    paddingHorizontal: 4,
  },
  createAccountBtn: {
    alignSelf: 'center',
    marginTop: 16,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  createAccountText: {
    fontFamily: authFonts.regular,
    fontSize: 16,
    lineHeight: 24,
    color: '#000000',
    textDecorationLine: 'underline',
    paddingHorizontal: 4,
    textAlign: 'center',
  },
});

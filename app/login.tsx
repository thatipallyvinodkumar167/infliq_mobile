import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../hooks/useAuth';
import { validateIdentifier, validatePassword } from '../services/validation';
import { authFonts, useTheme } from '../theme';

const bgPhoto = require('../assets/figma/login/bg-photo.png');
const logoRing = require('../assets/figma/login/logo-ring.svg');
const logoSparkle = require('../assets/figma/login/logo-sparkle.svg');
const logoWordmark = require('../assets/figma/login/logo-wordmark.svg');
const iconMail = require('../assets/figma/login/icon-mail.svg');
const iconKey = require('../assets/figma/login/icon-key.svg');

export default function LoginScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { login } = useAuth();
  const insets = useSafeAreaInsets();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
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
      const res = await login(identifier.trim(), password);
      if (res.success) {
        router.replace('/(tabs)/explore-screen' as never);
      } else {
        const msg = res.error || 'Unable to sign in. Please try again.';
        setErrorMsg(msg);
        if (Platform.OS !== 'web') Alert.alert('Login failed', msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />

      {/* Background photo from Figma 4:19318 + linear-gradient(145.89deg, rgb(0,20,135) 6.3%, rgb(112,64,189) 112.6%) multiply overlay */}
      <ExpoImage
        source={bgPhoto}
        style={styles.bgPhoto}
        contentFit="cover"
        contentPosition={{ left: '68%', top: '50%' }}
      />
      <LinearGradient
        colors={
          Platform.OS === 'web'
            ? ['rgb(0, 20, 135)', 'rgb(112, 64, 189)']
            : ['rgba(0, 20, 135, 0.80)', 'rgba(112, 64, 189, 0.82)']
        }
        locations={[0.063, 1]}
        start={{ x: 0.22, y: 0.04 }}
        end={{ x: 0.78, y: 0.96 }}
        style={[
          styles.bgOverlay,
          Platform.OS === 'web' ? ({ mixBlendMode: 'multiply' } as object) : null,
        ]}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(16, insets.bottom + 12) }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Brand + Headline Block (Figma top: 129px, left: 15px) */}
          <View style={styles.heroSection}>
            {/* Figma INFLIQ Logo Assembly */}
            <View style={styles.logoRow}>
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

            {/* Figma Headline: 44px, Medium + Bold on "connects instant,", drop shadow 0 4 4 rgba(0,0,0,0.25) */}
            <Text style={styles.headline}>
              <Text style={styles.headlineMedium}>{'Redefines how the world '}</Text>
              <Text style={styles.headlineBold}>{'connects instant, '}</Text>
              <Text style={styles.headlineMedium}>intelligent,   and infinitely      inspiring.</Text>
            </Text>
          </View>

          {/* Bottom White Card: 398 x 348, radius 32, shadow 0 4 14 rgba(0,0,0,0.3) */}
          <View
            style={[
              styles.card,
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
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Password"
                  placeholderTextColor="#667085"
                  secureTextEntry
                  autoCapitalize="none"
                  style={[
                    styles.input,
                    theme.isDark && { color: theme.colors.textPrimary },
                  ]}
                  onSubmitEditing={handleLogin}
                />
              </View>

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
                  <Text style={styles.loginBtnText}>Login</Text>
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
  },
  forgotBtn: {
    alignSelf: 'flex-end',
  },
  forgotText: {
    fontFamily: authFonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: '#667085',
  },
  createAccountBtn: {
    alignSelf: 'center',
    marginTop: 16,
    paddingVertical: 4,
  },
  createAccountText: {
    fontFamily: authFonts.regular,
    fontSize: 16,
    lineHeight: 24,
    color: '#000000',
    textDecorationLine: 'underline',
  },
});

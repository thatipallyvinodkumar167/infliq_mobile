import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Eye, EyeOff, KeyRound, Mail, Moon, Sun } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authApi, ApiError } from '../services/api';
import { useTheme } from '../theme';
import { InfliqButton, InfliqInput, InfliqWordmark } from '../components/ui/InfliqAuthPrimitives';

export default function LoginScreen() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async () => {
    setErrorMsg(null);
    if (!identifier.trim() || !password) {
      setErrorMsg('Please enter your email, username, or mobile number and password.');
      return;
    }
    setLoading(true);
    try {
      await authApi.login({
        identifier: identifier.trim(),
        password,
        rememberMe: true,
      });
      router.replace('/(tabs)');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to sign in. Please try again.';
      setErrorMsg(msg);
      if (Platform.OS !== 'web') Alert.alert('Login failed', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient
      colors={theme.colors.heroGradient}
      start={{ x: 0.1, y: 0 }}
      end={{ x: 0.9, y: 1 }}
      style={styles.root}
    >
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Top Bar: Brand Wordmark + Theme Toggle */}
            <View style={styles.topRow}>
              <InfliqWordmark />
              <TouchableOpacity
                onPress={toggleTheme}
                accessibilityLabel="Toggle Light or Dark theme"
                style={styles.themePill}
              >
                {theme.isDark ? (
                  <Sun size={18} color="#FFFFFF" />
                ) : (
                  <Moon size={18} color="#FFFFFF" />
                )}
              </TouchableOpacity>
            </View>

            {/* Figma Hero Headline */}
            <View style={styles.heroBlock}>
              <Text style={styles.heroText}>
                Redefines how the{'\n'}
                world <Text style={styles.heroBold}>connects</Text>
                {'\n'}
                <Text style={styles.heroBold}>instant</Text>, intelligent,{'\n'}
                and infinitely{'\n'}
                inspiring.
              </Text>
            </View>

            {/* Bottom Auth Card (Light: #FFFFFF, Dark: #111827 — exact Figma 4:19263 & 3:19790) */}
            <View
              style={[
                styles.card,
                {
                  backgroundColor: theme.colors.surfaceCard,
                  borderColor: theme.isDark ? theme.colors.borderSubtle : 'transparent',
                  borderWidth: theme.isDark ? 1 : 0,
                },
              ]}
            >
              <InfliqInput
                value={identifier}
                onChangeText={setIdentifier}
                placeholder="Email, username, or mobile"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                leftIcon={<Mail size={20} color={theme.colors.textSecondary} />}
              />

              <InfliqInput
                value={password}
                onChangeText={setPassword}
                placeholder="Password"
                secureTextEntry={!showPassword}
                leftIcon={<KeyRound size={20} color={theme.colors.textSecondary} />}
                rightElement={
                  <TouchableOpacity onPress={() => setShowPassword((prev) => !prev)} hitSlop={8}>
                    {showPassword ? (
                      <EyeOff size={20} color={theme.colors.textSecondary} />
                    ) : (
                      <Eye size={20} color={theme.colors.textSecondary} />
                    )}
                  </TouchableOpacity>
                }
              />

              {errorMsg ? (
                <Text style={[styles.errorText, { color: theme.colors.danger }]}>{errorMsg}</Text>
              ) : null}

              <InfliqButton title="Login" onPress={handleLogin} loading={loading} style={styles.loginBtn} />

              <TouchableOpacity
                onPress={() => router.push('/otp/ForgotPasswordScreen')}
                style={styles.forgotWrap}
              >
                <Text style={[styles.forgotText, { color: theme.colors.textSecondary }]}>
                  Forgot Password?
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => router.push('/signup')}
                style={styles.createAccountWrap}
              >
                <Text style={[styles.createAccountText, { color: theme.colors.textPrimary }]}>
                  Create a New Account
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 24,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  themePill: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBlock: {
    marginTop: 28,
    marginBottom: 28,
  },
  heroText: {
    color: '#FFFFFF',
    fontSize: 38,
    lineHeight: 46,
    fontWeight: '400',
    letterSpacing: -0.5,
  },
  heroBold: {
    fontWeight: '700',
  },
  card: {
    borderRadius: 32,
    paddingHorizontal: 22,
    paddingTop: 26,
    paddingBottom: 28,
    gap: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 10,
  },
  errorText: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  loginBtn: {
    marginTop: 4,
  },
  forgotWrap: {
    alignItems: 'center',
    marginTop: 4,
  },
  forgotText: {
    fontSize: 14,
    fontWeight: '500',
  },
  createAccountWrap: {
    alignItems: 'center',
    marginTop: 14,
  },
  createAccountText: {
    fontSize: 15,
    fontWeight: '500',
    textDecorationLine: 'underline',
  },
});

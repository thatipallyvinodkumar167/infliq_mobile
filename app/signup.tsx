import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, CheckCircle2, KeyRound, Moon, Smartphone, Sun, User } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError, authApi } from '../services/api';
import { useTheme } from '../theme';
import { InfliqButton, InfliqInput, InfliqLogoTile } from '../components/ui/InfliqAuthPrimitives';

// Exact Figma Registration Page (Light 4:24191 & Dark 3:24484) + Registration Success (4:24236 / 3:24529)
export default function SignupScreen() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpSentInfo, setOtpSentInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [registered, setRegistered] = useState(false);

  const handleSendOtp = async () => {
    setErrorMsg(null);
    if (!phone.trim() || phone.trim().length < 6) {
      setErrorMsg('Enter a valid mobile number first.');
      return;
    }
    setSendingOtp(true);
    try {
      const res = await authApi.sendOtp(phone.trim(), 'register');
      setOtpSentInfo(res.devCode ? `OTP sent (dev code: ${res.devCode})` : 'Verification code sent!');
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Failed to send OTP.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleRegister = async () => {
    setErrorMsg(null);
    if (!phone.trim() || !username.trim() || !password || !confirmPassword) {
      setErrorMsg('Please fill in all required fields.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await authApi.register({
        phone: phone.trim(),
        otp: otp.trim() || undefined,
        username: username.trim(),
        password,
        confirmPassword,
      });
      setRegistered(true);
      setTimeout(() => router.replace('/(tabs)'), 1400);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (registered) {
    return (
      <SafeAreaView style={[styles.successRoot, { backgroundColor: theme.colors.surfaceDefault }]}>
        <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />
        <View style={[styles.badgeCircle, { backgroundColor: theme.colors.primary }]}>
          <CheckCircle2 size={58} color="#FFFFFF" />
        </View>
        <Text style={[styles.successTitle, { color: theme.colors.textPrimary }]}>
          Registered Successfully
        </Text>
        <Text style={[styles.successSub, { color: theme.colors.textSecondary }]}>
          Redirecting to your feed...
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.surfaceDefault }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topRow}>
            <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
              <ArrowLeft size={24} color={theme.colors.textPrimary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={toggleTheme} hitSlop={10}>
              {theme.isDark ? (
                <Sun size={20} color={theme.colors.textPrimary} />
              ) : (
                <Moon size={20} color={theme.colors.textPrimary} />
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.headerBlock}>
            <InfliqLogoTile size={96} />
            <Text style={[styles.title, { color: theme.colors.textPrimary }]}>Registration Page</Text>
          </View>

          <View style={styles.form}>
            <InfliqInput
              value={phone}
              onChangeText={setPhone}
              placeholder="Mobile Number"
              keyboardType="phone-pad"
              leftIcon={<Smartphone size={20} color={theme.colors.textSecondary} />}
              rightElement={
                <TouchableOpacity onPress={handleSendOtp} disabled={sendingOtp}>
                  <Text style={[styles.sendOtpText, { color: theme.colors.primary }]}>
                    {sendingOtp ? 'Sending...' : 'Send OTP'}
                  </Text>
                </TouchableOpacity>
              }
            />

            <InfliqInput
              value={otp}
              onChangeText={setOtp}
              placeholder="OTP"
              keyboardType="number-pad"
              maxLength={6}
              leftIcon={<KeyRound size={20} color={theme.colors.textSecondary} />}
            />

            <InfliqInput
              value={username}
              onChangeText={setUsername}
              placeholder="Username"
              autoCapitalize="none"
              autoCorrect={false}
              leftIcon={<User size={20} color={theme.colors.textSecondary} />}
            />

            <InfliqInput
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              secureTextEntry
              leftIcon={<KeyRound size={20} color={theme.colors.textSecondary} />}
            />

            <InfliqInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Confirm Password"
              secureTextEntry
              leftIcon={<KeyRound size={20} color={theme.colors.textSecondary} />}
            />

            {otpSentInfo ? (
              <Text style={[styles.infoText, { color: theme.colors.success }]}>{otpSentInfo}</Text>
            ) : null}
            {errorMsg ? (
              <Text style={[styles.errorText, { color: theme.colors.danger }]}>{errorMsg}</Text>
            ) : null}

            <InfliqButton title="Register" onPress={handleRegister} loading={loading} style={styles.submitBtn} />

            <TouchableOpacity onPress={() => router.replace('/login')} style={styles.footerLink}>
              <Text style={[styles.footerText, { color: theme.colors.textSecondary }]}>
                Already have an account?{' '}
                <Text style={{ color: theme.colors.primary, fontWeight: '600' }}>Login</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 28,
    paddingTop: 12,
    paddingBottom: 32,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerBlock: {
    alignItems: 'center',
    marginTop: 28,
    marginBottom: 28,
    gap: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
  },
  form: {
    gap: 13,
  },
  sendOtpText: {
    fontSize: 13,
    fontWeight: '600',
  },
  infoText: {
    fontSize: 13,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 13,
    textAlign: 'center',
  },
  submitBtn: {
    marginTop: 6,
  },
  footerLink: {
    alignItems: 'center',
    marginTop: 12,
  },
  footerText: {
    fontSize: 14,
  },
  successRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingHorizontal: 24,
  },
  badgeCircle: {
    width: 109,
    height: 109,
    borderRadius: 55,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  successSub: {
    fontSize: 14,
  },
});

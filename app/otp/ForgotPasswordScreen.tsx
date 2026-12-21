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
import { ArrowLeft, CheckCircle2, KeyRound, Mail, Moon, Sun } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError, authApi } from '../../services/api';
import { useTheme } from '../../theme';
import { InfliqButton, InfliqInput, InfliqLogoTile } from '../../components/ui/InfliqAuthPrimitives';

// Exact Figma Forgot/Reset Password (Light 4:24157 & Dark 3:24450) + Reset Success (4:24242 & 3:24535)
export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [sending, setSending] = useState(false);
  const [sentInfo, setSentInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState(false);

  const handleSendCode = async () => {
    setErrorMsg(null);
    if (!identifier.trim()) {
      setErrorMsg('Enter your registered email or mobile number.');
      return;
    }
    setSending(true);
    try {
      const res = await authApi.forgotPassword(identifier.trim());
      setSentInfo(res.devCode ? `Code sent (dev code: ${res.devCode})` : res.message);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to send reset code.');
    } finally {
      setSending(false);
    }
  };

  const handleReset = async () => {
    setErrorMsg(null);
    if (!identifier.trim() || !code.trim() || !newPassword || !confirmPassword) {
      setErrorMsg('Please fill in all fields.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMsg('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await authApi.resetPassword({
        identifier: identifier.trim(),
        code: code.trim(),
        newPassword,
        confirmPassword,
      });
      setResetSuccess(true);
      setTimeout(() => router.replace('/login'), 1600);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  if (resetSuccess) {
    return (
      <SafeAreaView style={[styles.successRoot, { backgroundColor: theme.colors.surfaceDefault }]}>
        <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />
        <View style={[styles.badgeCircle, { backgroundColor: theme.colors.primary }]}>
          <CheckCircle2 size={58} color="#FFFFFF" />
        </View>
        <Text style={[styles.successText, { color: theme.colors.textPrimary }]}>
          Reset Successfully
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
            <Text style={[styles.title, { color: theme.colors.textPrimary }]}>Reset password</Text>
          </View>

          <View style={styles.form}>
            <InfliqInput
              value={identifier}
              onChangeText={setIdentifier}
              placeholder="Email or Mobile Number"
              autoCapitalize="none"
              leftIcon={<Mail size={20} color={theme.colors.textSecondary} />}
              rightElement={
                <TouchableOpacity onPress={handleSendCode} disabled={sending}>
                  <Text style={[styles.sendCodeText, { color: theme.colors.primary }]}>
                    {sending ? 'Sending...' : 'Send Code'}
                  </Text>
                </TouchableOpacity>
              }
            />

            <InfliqInput
              value={code}
              onChangeText={setCode}
              placeholder="Enter Code"
              keyboardType="number-pad"
              maxLength={6}
              leftIcon={<Mail size={20} color={theme.colors.textSecondary} />}
            />

            <InfliqInput
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="Enter new password"
              secureTextEntry
              leftIcon={<KeyRound size={20} color={theme.colors.textSecondary} />}
            />

            <InfliqInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Confirm password"
              secureTextEntry
              leftIcon={<KeyRound size={20} color={theme.colors.textSecondary} />}
            />

            {sentInfo ? (
              <Text style={[styles.infoText, { color: theme.colors.success }]}>{sentInfo}</Text>
            ) : null}
            {errorMsg ? (
              <Text style={[styles.errorText, { color: theme.colors.danger }]}>{errorMsg}</Text>
            ) : null}

            <InfliqButton title="Reset" onPress={handleReset} loading={loading} style={styles.submitBtn} />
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
    marginTop: 32,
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
  sendCodeText: {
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
  successRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  badgeCircle: {
    width: 109,
    height: 109,
    borderRadius: 55,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successText: {
    fontSize: 16,
    fontWeight: '500',
  },
});

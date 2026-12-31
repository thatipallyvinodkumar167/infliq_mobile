import React, { useEffect, useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AuthBackground } from '../../components/ui/FigmaAuth';
import { useAndroidKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { authApi } from '../../services/api';
import { firebaseOTPService } from '../../services/firebaseOTPService';

export default function OtpVerificationScreen() {
  const { mobile } = useLocalSearchParams<{ mobile: string }>();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [seconds, setSeconds] = useState(60);
  const router = useRouter();
  const keyboardHeight = useAndroidKeyboardHeight();

  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, []);

  const onVerify = async () => {
    try {
      setLoading(true);
      const fbRes = await firebaseOTPService.verifyOTP(code.trim());
      if (!fbRes.success || !fbRes.idToken) {
        Alert.alert('Error', fbRes.error || 'Failed to verify SMS OTP');
        return;
      }
      const res = await authApi.firebaseVerifyPhone({ idToken: fbRes.idToken });
      if (res.isNewUser && !res.accessToken) {
        Alert.alert(
          'Complete Sign Up',
          'No account is linked to this phone number yet. Pick a username and password to continue.',
          [
            {
              text: 'Sign Up',
              onPress: () =>
                router.replace({
                  pathname: '/signup',
                  params: { phone: String(mobile || ''), firebaseIdToken: fbRes.idToken },
                }),
            },
          ]
        );
        return;
      }
      if (res.accountSelectionRequired) {
        Alert.alert('Multiple Accounts', 'Multiple accounts are linked to this phone. Please sign in with your username.');
        return;
      }
      Alert.alert('Success', 'Logged in', [
        { text: 'OK', onPress: () => router.replace('/(tabs)/explore-screen') },
      ]);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to verify');
    } finally {
      setLoading(false);
    }
  };

  const onResend = async () => {
    if (seconds > 0) return;
    try {
      setSeconds(60);
      const res = await firebaseOTPService.sendOTP(String(mobile || '').trim());
      if (!res.success) {
        Alert.alert('Error', res.error || 'Failed to resend SMS OTP');
      }
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to resend');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#001487' }}>
      <AuthBackground />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.container, { paddingBottom: 24 + keyboardHeight }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
            <View style={styles.card}>
              <Text style={styles.title}>Enter OTP</Text>
              <Text style={{ color: '#6b7280', marginBottom: 8 }}>{mobile}</Text>
              <TextInput
                style={styles.input}
                placeholder="6-digit code"
                keyboardType="number-pad"
                value={code}
                onChangeText={setCode}
                maxLength={6}
              />
              <Pressable style={[styles.button, loading && styles.buttonDisabled]} onPress={onVerify} disabled={loading}>
                <Text style={styles.buttonText}>{loading ? 'Verifying...' : 'Verify'}</Text>
              </Pressable>
              <Pressable onPress={onResend} style={{ marginTop: 16, alignItems: 'center' }}>
                <Text style={{ color: seconds > 0 ? '#9ca3af' : '#5F03FF', fontWeight: '600' }}>
                  Resend {seconds > 0 ? `in ${seconds}s` : ''}
                </Text>
              </Pressable>
            </View>
          </TouchableWithoutFeedback>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 16, justifyContent: 'center' },
  card: { width: '100%', backgroundColor: '#FFFFFF', borderRadius: 28, padding: 20 },
  title: { fontSize: 22, fontWeight: '800', marginBottom: 12 },
  input: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, padding: 12, fontSize: 16 },
  button: { backgroundColor: '#111', padding: 14, borderRadius: 12, marginTop: 16, alignItems: 'center' },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontWeight: '700' },
});



import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { verifyOtp, sendOtp } from '../../services/otpAuthApi';

export default function OtpVerificationScreen() {
  const { mobile } = useLocalSearchParams<{ mobile: string }>();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [seconds, setSeconds] = useState(60);
  const router = useRouter();

  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, []);

  const onVerify = async () => {
    try {
      setLoading(true);
      await verifyOtp(String(mobile), code);
      Alert.alert('Success', 'Logged in', [{ text: 'OK', onPress: () => router.push('/(tabs)/feed') }]);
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
      await sendOtp(String(mobile), 'login');
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to resend');
    }
  };

  return (
    <View style={styles.container}>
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
      <Pressable onPress={onResend} style={{ marginTop: 16 }}>
        <Text style={{ color: seconds > 0 ? '#9ca3af' : '#111' }}>
          Resend {seconds > 0 ? `in ${seconds}s` : ''}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '800', marginBottom: 12 },
  input: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, padding: 12, fontSize: 16 },
  button: { backgroundColor: '#111', padding: 14, borderRadius: 12, marginTop: 16, alignItems: 'center' },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontWeight: '700' },
});



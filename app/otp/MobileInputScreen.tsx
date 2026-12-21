import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { sendOtp } from '../../services/otpAuthApi';

export default function MobileInputScreen() {
  const [mobile, setMobile] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const onSend = async () => {
    if (!/^\+?[1-9]\d{7,14}$/.test(mobile)) {
      Alert.alert('Invalid number', 'Enter mobile in E.164 format e.g. +15551234567');
      return;
    }
    try {
      setLoading(true);
      await sendOtp(mobile, 'login');
      router.push({ pathname: '/otp/OtpVerificationScreen', params: { mobile } });
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Enter your mobile</Text>
      <TextInput
        style={styles.input}
        placeholder="+15551234567"
        keyboardType="phone-pad"
        value={mobile}
        onChangeText={setMobile}
      />
      <Pressable style={[styles.button, loading && styles.buttonDisabled]} onPress={onSend} disabled={loading}>
        <Text style={styles.buttonText}>{loading ? 'Sending...' : 'Send OTP'}</Text>
      </Pressable>
      <Pressable onPress={() => router.push('/otp/ForgotPasswordScreen')} style={{ marginTop: 16 }}>
        <Text style={{ color: '#111' }}>Forgot Password?</Text>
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



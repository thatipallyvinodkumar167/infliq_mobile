import React, { useState } from 'react';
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
import { useRouter } from 'expo-router';
import { AuthBackground } from '../../components/ui/FigmaAuth';
import { useAndroidKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { firebaseOTPService } from '../../services/firebaseOTPService';

export default function MobileInputScreen() {
  const [mobile, setMobile] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const keyboardHeight = useAndroidKeyboardHeight();

  const onSend = async () => {
    if (!/^\+?[1-9]\d{7,14}$/.test(mobile)) {
      Alert.alert('Invalid number', 'Enter mobile in E.164 format e.g. +15551234567');
      return;
    }
    try {
      setLoading(true);
      const res = await firebaseOTPService.sendOTP(mobile.trim());
      if (!res.success) {
        Alert.alert('Error', res.error || 'Failed to send SMS OTP');
        return;
      }
      router.push({ pathname: '/otp/OtpVerificationScreen', params: { mobile: mobile.trim() } });
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to send OTP');
    } finally {
      setLoading(false);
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
              <Pressable onPress={() => router.push('/otp/ForgotPasswordScreen')} style={{ marginTop: 16, alignItems: 'center' }}>
                <Text style={{ color: '#5F03FF', fontWeight: '600' }}>Forgot Password?</Text>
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



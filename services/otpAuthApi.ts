import * as SecureStore from 'expo-secure-store';

const BASE_URL = process.env.EXPO_PUBLIC_OTP_API_URL || 'http://localhost:4001';

async function request(path: string, body: any) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || 'Request failed');
  }
  return data;
}

export async function sendOtp(mobile: string, type: 'login' | 'signup' | 'reset' = 'login') {
  return request('/auth/send-otp', { mobile, type });
}

export async function verifyOtp(mobile: string, otp: string) {
  const data = await request('/auth/verify-otp', { mobile, otp });
  if (data?.token) await SecureStore.setItemAsync('jwt', data.token);
  return data;
}

export async function forgotPassword(mobile: string) {
  return request('/auth/forgot-password', { mobile });
}

export async function verifyResetOtp(mobile: string, otp: string) {
  return request('/auth/verify-reset-otp', { mobile, otp });
}

export async function resetPassword(mobile: string, password: string) {
  return request('/auth/reset-password', { mobile, password });
}



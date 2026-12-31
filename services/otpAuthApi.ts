import * as SecureStore from 'expo-secure-store';
import { authV2Api } from './infliqApi';

export async function sendOtp(mobile: string, type: 'login' | 'signup' | 'reset' = 'login') {
  const purpose = type === 'signup' ? 'register' : type === 'reset' ? 'reset_password' : 'login';
  const channel = mobile.includes('@') ? 'email' : 'phone';
  return authV2Api.sendOtp({ channel, target: mobile.trim(), purpose });
}

export async function verifyOtp(mobile: string, otp: string) {
  const data: any = await authV2Api.verifyOtp({
    target: mobile.trim(),
    purpose: 'login',
    code: otp.trim(),
  });
  if (data?.accessToken) {
    await SecureStore.setItemAsync('accessToken', data.accessToken).catch(() => {});
  }
  return data;
}

export async function forgotPassword(mobile: string) {
  const channel = mobile.includes('@') ? 'email' : 'phone';
  return authV2Api.forgotPassword({ target: mobile.trim(), channel });
}

export async function verifyResetOtp(mobile: string, otp: string) {
  return authV2Api.verifyOtp({
    target: mobile.trim(),
    purpose: 'reset_password',
    code: otp.trim(),
  });
}

export async function resetPassword(mobile: string, password: string, code = '') {
  return authV2Api.resetPassword({
    target: mobile.trim(),
    code: code.trim(),
    newPassword: password,
  });
}

import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { useAuth } from '../hooks/useAuth';
import { ApiError, authApi } from '../services/api';
import { validateOtp, validatePassword, validatePhone, validateUsername } from '../services/validation';
import {
  AuthButton,
  AuthInlineAction,
  AuthInput,
  AuthMessage,
  AuthPage,
  AuthSuccess,
  authIcons,
} from '../components/ui/FigmaAuth';

// Figma: New User Register 4:24191, then Registration success 4:24236.
export default function SignupScreen() {
  const router = useRouter();
  const { login } = useAuth();
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [registered, setRegistered] = useState(false);

  const handleSendOtp = async () => {
    setErrorMsg(null);
    const phoneCheck = validatePhone(phone);
    if (!phoneCheck.valid) {
      setErrorMsg(phoneCheck.error || 'Enter a valid mobile number first.');
      return;
    }
    setSendingOtp(true);
    try {
      const res = await authApi.sendOtp(phone.trim(), 'register');
      setInfo(res.devCode ? `OTP sent (dev code: ${res.devCode})` : 'Verification code sent.');
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Failed to send OTP.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleRegister = async () => {
    setErrorMsg(null);
    const phoneCheck = validatePhone(phone);
    if (!phoneCheck.valid) {
      setErrorMsg(phoneCheck.error!);
      return;
    }
    const userCheck = validateUsername(username);
    if (!userCheck.valid) {
      setErrorMsg(userCheck.error!);
      return;
    }
    if (otp.trim()) {
      const otpCheck = validateOtp(otp);
      if (!otpCheck.valid) {
        setErrorMsg(otpCheck.error!);
        return;
      }
    }
    const pwCheck = validatePassword(password, 8);
    if (!pwCheck.valid) {
      setErrorMsg(pwCheck.error!);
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
      await login(username.trim(), password);
      setRegistered(true);
      setTimeout(() => router.replace('/(tabs)/explore-screen'), 1400);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (registered) return <AuthSuccess label="Registered Successfully" />;

  return (
    <AuthPage title="Registration Page" formGap={56}>
      <AuthInput
        icon={authIcons.mobile}
        value={phone}
        onChangeText={setPhone}
        placeholder="Mobile Number"
        keyboardType="phone-pad"
        right={<AuthInlineAction label="Get OTP" onPress={handleSendOtp} busy={sendingOtp} />}
      />
      <AuthInput icon={authIcons.key} value={otp} onChangeText={setOtp} placeholder="OTP" keyboardType="number-pad" />
      <AuthInput icon={authIcons.user} value={username} onChangeText={setUsername} placeholder="Username" />
      <AuthInput icon={authIcons.key} value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry />
      <AuthInput
        icon={authIcons.key}
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        placeholder="Confirm Password"
        secureTextEntry
        onSubmitEditing={handleRegister}
      />
      <AuthMessage text={errorMsg} kind="error" />
      <AuthMessage text={errorMsg ? null : info} kind="info" />
      <AuthButton label="Register" onPress={handleRegister} loading={loading} />
    </AuthPage>
  );
}

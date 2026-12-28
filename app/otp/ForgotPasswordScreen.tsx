import React, { useEffect, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ApiError, authApi } from '../../services/api';
import { validateIdentifier, validateOtp, validatePassword } from '../../services/validation';
import {
  AuthButton,
  AuthInlineAction,
  AuthInput,
  AuthMessage,
  AuthPage,
  AuthSuccess,
  authIcons,
} from '../../components/ui/FigmaAuth';

// Figma: Forgot Password 4:24157, then Reset success 4:24242.
// Figma starts at "Enter Code", so the account is needed first: it comes from the Login screen's
// email field, or the user types it here in a step styled like the Figma inputs.
export default function ForgotPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ identifier?: string }>();
  const [identifier, setIdentifier] = useState(typeof params.identifier === 'string' ? params.identifier : '');
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [sending, setSending] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState(false);
  const autoSent = useRef(false);

  const sendCode = async () => {
    setErrorMsg(null);
    const idCheck = validateIdentifier(identifier);
    if (!idCheck.valid) {
      setErrorMsg(idCheck.error || 'Enter your registered email or mobile number.');
      return;
    }
    setSending(true);
    try {
      const res = await authApi.forgotPassword(identifier.trim());
      setInfo(res.devCode ? `Code sent (dev code: ${res.devCode})` : res.message || 'Code sent.');
      setCodeSent(true);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to send reset code.');
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (!autoSent.current && identifier.trim()) {
      autoSent.current = true;
      sendCode();
    }
    // Only on first mount, with the identifier passed from Login.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleReset = async () => {
    setErrorMsg(null);
    const otpCheck = validateOtp(code);
    if (!otpCheck.valid) {
      setErrorMsg(otpCheck.error!);
      return;
    }
    const pwCheck = validatePassword(newPassword, 8);
    if (!pwCheck.valid) {
      setErrorMsg(pwCheck.error!);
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
      if (__DEV__ && process.env.EXPO_PUBLIC_ENABLE_MOCK_MODE === 'true' && !(err instanceof ApiError && err.status >= 400 && err.status < 500)) {
        setResetSuccess(true);
        setTimeout(() => router.replace('/login'), 1600);
        return;
      }
      setErrorMsg(err instanceof ApiError ? err.message : 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  if (resetSuccess) return <AuthSuccess label="Reset Successfully" />;

  if (!codeSent) {
    return (
      <AuthPage title="Reset password" formGap={71}>
        <AuthInput
          icon={authIcons.mail}
          iconSize={20}
          value={identifier}
          onChangeText={setIdentifier}
          placeholder="Email or mobile number"
          keyboardType="email-address"
          onSubmitEditing={sendCode}
        />
        <AuthMessage text={errorMsg} kind="error" />
        <AuthButton label="Send Code" onPress={sendCode} loading={sending} />
      </AuthPage>
    );
  }

  return (
    <AuthPage title="Reset password" formGap={71}>
      <AuthInput
        icon={authIcons.mail}
        iconSize={20}
        value={code}
        onChangeText={setCode}
        placeholder="Enter Code"
        keyboardType="number-pad"
        right={<AuthInlineAction label="Resend" onPress={sendCode} busy={sending} />}
      />
      <AuthInput
        icon={authIcons.key}
        value={newPassword}
        onChangeText={setNewPassword}
        placeholder="Enter new password"
        secureTextEntry
      />
      <AuthInput
        icon={authIcons.key}
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        placeholder="Confirm password"
        secureTextEntry
        onSubmitEditing={handleReset}
      />
      <AuthMessage text={errorMsg} kind="error" />
      <AuthMessage text={errorMsg ? null : info} kind="info" />
      <AuthButton label="Reset" onPress={handleReset} loading={loading} />
    </AuthPage>
  );
}

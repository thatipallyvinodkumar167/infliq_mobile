import React, { useEffect, useRef, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Eye, EyeOff } from 'lucide-react-native';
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
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [sending, setSending] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [accountsList, setAccountsList] = useState<Array<{ id: string; username: string; name?: string }>>([]);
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

  const handleReset = async (selectedUserId?: string) => {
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
        ...(selectedUserId ? { userId: selectedUserId } : {}),
      });
      setAccountsList([]);
      setResetSuccess(true);
      setTimeout(() => router.replace('/login'), 1600);
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.code === 'ACCOUNT_SELECTION_REQUIRED' &&
        Array.isArray((err.details as any)?.accounts)
      ) {
        setAccountsList((err.details as any).accounts);
        setErrorMsg('Multiple accounts use this contact. Select the account to reset:');
      } else {
        setErrorMsg(err instanceof ApiError ? err.message : 'Password reset failed.');
      }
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
        secureTextEntry={!showNewPassword}
        right={
          <TouchableOpacity
            onPress={() => setShowNewPassword((v) => !v)}
            hitSlop={8}
            accessibilityLabel={showNewPassword ? 'Hide password' : 'Show password'}
          >
            {showNewPassword ? <Eye size={20} color="#667085" /> : <EyeOff size={20} color="#667085" />}
          </TouchableOpacity>
        }
      />
      <AuthInput
        icon={authIcons.key}
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        placeholder="Confirm password"
        secureTextEntry={!showConfirmPassword}
        onSubmitEditing={() => handleReset()}
        right={
          <TouchableOpacity
            onPress={() => setShowConfirmPassword((v) => !v)}
            hitSlop={8}
            accessibilityLabel={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
          >
            {showConfirmPassword ? <Eye size={20} color="#667085" /> : <EyeOff size={20} color="#667085" />}
          </TouchableOpacity>
        }
      />
      <AuthMessage text={errorMsg} kind="error" />
      <AuthMessage text={errorMsg ? null : info} kind="info" />
      {accountsList.length > 0 ? (
        <View style={{ gap: 8 }}>
          {accountsList.map((acc) => (
            <TouchableOpacity
              key={acc.id}
              onPress={() => handleReset(acc.id)}
              style={{
                paddingVertical: 12,
                paddingHorizontal: 14,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: '#5F03FF',
                backgroundColor: '#F5F0FF',
              }}
            >
              <Text style={{ fontWeight: '700', color: '#101828', fontSize: 14 }}>
                @{acc.username}
              </Text>
              {acc.name ? (
                <Text style={{ color: '#667085', fontSize: 12 }}>{acc.name}</Text>
              ) : null}
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
      <AuthButton label="Reset" onPress={() => handleReset()} loading={loading} />
    </AuthPage>
  );
}

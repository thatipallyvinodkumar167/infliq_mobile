import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AtSign, KeyRound } from 'lucide-react-native';
import { showInfliqToast } from '../components/ui/InfliqToast';
import { AuthLayout } from '../components/web/AuthLayout';
import { Button, Checkbox, Field, FormError, T, TextLink, useWebColors } from '../components/web/kit';
import { celebrate } from '../components/ui/Motion';
import { useAuth } from '../hooks/useAuth';
import { validateIdentifier, validatePassword } from '../services/validation';

export default function LoginScreen() {
  const c = useWebColors();
  const router = useRouter();
  const { login, verify2fa, selectAccount } = useAuth();
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [twoFaCode, setTwoFaCode] = useState('');
  const [selectionToken, setSelectionToken] = useState<string | null>(null);
  const [accountsList, setAccountsList] = useState<Array<{ id: string; username: string; name?: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [remember, setRemember] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<{ identifier?: string; password?: string }>({});

  const handleLogin = async () => {
    setErrorMsg(null);
    const idCheck = validateIdentifier(identifier);
    const pwCheck = validatePassword(password, 6);
    setFieldErrors({ identifier: idCheck.error, password: pwCheck.error });
    if (!idCheck.valid || !pwCheck.valid) return;
    setLoading(true);
    try {
      if (challengeToken) {
        if (twoFaCode.trim().length < 6) {
          setErrorMsg('Enter the 6-digit 2FA verification code.');
          return;
        }
        const res = await verify2fa(challengeToken, twoFaCode.trim());
        if (res.success) {
          celebrate('login', res.user?.name);
          router.replace('/(tabs)/explore-screen' as never);
        } else {
          setErrorMsg(res.error || 'Invalid 2FA code.');
        }
        return;
      }
      const res: any = await login(identifier.trim(), password, remember);
      if (res.success) {
        celebrate('login', res.user?.name);
        router.replace('/(tabs)/explore-screen' as never);
      } else if (res.twoFactorRequired && res.challengeToken) {
        setChallengeToken(res.challengeToken);
        setTwoFaCode('');
      } else if (res.selectionToken && Array.isArray(res.accounts)) {
        setSelectionToken(res.selectionToken);
        setAccountsList(res.accounts);
      } else {
        const msg = res.error || 'Unable to sign in. Please try again.';
        setErrorMsg(msg);
        showInfliqToast({ title: 'Login Failed', message: msg, kind: 'error' });
      }
    } finally {
      setLoading(false);
    }
  };

  const openForgotPassword = () =>
    router.push({
      pathname: '/otp/ForgotPasswordScreen',
      params: identifier.trim() ? { identifier: identifier.trim() } : {},
    } as never);

  const chooseAccount = async (userId: string) => {
    if (!selectionToken) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res: any = await selectAccount(selectionToken, userId);
      if (res.success) {
        celebrate('login', res.user?.name);
        router.replace('/(tabs)/explore-screen' as never);
      } else if (res.twoFactorRequired && res.challengeToken) {
        setSelectionToken(null);
        setAccountsList([]);
        setChallengeToken(res.challengeToken);
        setTwoFaCode('');
      } else {
        setErrorMsg(res.error);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Log in" subtitle="Good to see you again." hero>
      <View style={styles.form}>
        <FormError>{errorMsg}</FormError>
        <Field
          label="Username, email or mobile"
          placeholder="Enter username, email or mobile"
          icon={AtSign}
          value={identifier}
          onChangeText={(v) => {
            setIdentifier(v);
            setFieldErrors({});
          }}
          error={fieldErrors.identifier}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          keyboardType="email-address"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <Field
          inputRef={passwordRef}
          label="Password"
          placeholder="Enter your password"
          icon={KeyRound}
          secret
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            setFieldErrors({});
          }}
          error={fieldErrors.password}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="current-password"
          returnKeyType="done"
          onSubmitEditing={handleLogin}
        />

        {selectionToken && accountsList.length > 0 ? (
          <View style={styles.accounts}>
            <T size={13} weight="medium" tone="secondary">Choose an account</T>
            {accountsList.map((acc) => (
              <Pressable
                key={acc.id}
                accessibilityRole="button"
                disabled={loading}
                onPress={() => chooseAccount(acc.id)}
                style={[styles.account, { borderColor: c.border }]}
              >
                <T size={14} weight="semiBold">@{acc.username}</T>
                <T size={14} weight="semiBold" tone="primary">Continue</T>
              </Pressable>
            ))}
          </View>
        ) : null}

        {challengeToken ? (
          <Field
            label="6-digit code"
            icon={KeyRound}
            value={twoFaCode}
            autoFocus
            onChangeText={setTwoFaCode}
            autoComplete="one-time-code"
            keyboardType="number-pad"
            maxLength={6}
            onSubmitEditing={handleLogin}
          />
        ) : null}

        <View style={styles.options}>
          <Checkbox checked={remember} onChange={setRemember} label="Remember me" />
          <TextLink onPress={openForgotPassword}>Forgot password?</TextLink>
        </View>
        <Button title={challengeToken ? 'Verify' : 'Log in'} size="lg" full loading={loading} onPress={handleLogin} />
      </View>

      <View style={[styles.newHere, { borderColor: c.hairline }]}>
        <T size={14} tone="secondary" align="center">New to INFLIQ?</T>
        <Button title="Create new account" size="lg" variant="secondary" full onPress={() => router.push('/signup' as never)} />
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16 },
  accounts: { gap: 6 },
  account: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  options: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  newHere: { gap: 12, paddingTop: 18, borderTopWidth: 1 },
});

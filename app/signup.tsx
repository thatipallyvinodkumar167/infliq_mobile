import React, { useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Eye, EyeOff } from 'lucide-react-native';
import { useAuth } from '../hooks/useAuth';
import { ApiError, authApi } from '../services/api';
import { firebaseOTPService } from '../services/firebaseOTPService';
import { authV2Api } from '../services/infliqApi';
import { validateEmail, validateOtp, validatePassword, validatePhone, validateUsername } from '../services/validation';
import { authFonts, useTheme } from '../theme';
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
  const params = useLocalSearchParams<{ phone?: string; firebaseIdToken?: string }>();
  const { theme } = useTheme();
  const { login } = useAuth();
  const [fullName, setFullName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [phone, setPhone] = useState(params.phone ? String(params.phone) : '');
  const [firebaseIdToken, setFirebaseIdToken] = useState<string | undefined>(
    params.firebaseIdToken ? String(params.firebaseIdToken) : undefined
  );
  const [otp, setOtp] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [usernameStatus, setUsernameStatus] = useState<{
    checking: boolean;
    available?: boolean;
    suggestions?: string[];
    message?: string;
  }>({ checking: false });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [registered, setRegistered] = useState(false);

  useEffect(() => {
    const typed = username.trim().replace(/^@/, '').replace(/[^a-zA-Z0-9._]/g, '');
    const fromName = fullName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    const query = typed.length >= 2 ? typed : fromName.length >= 3 ? fromName : '';
    if (!query) {
      setUsernameStatus({ checking: false });
      return;
    }
    if (typed.length >= 2) {
      setUsernameStatus((prev) => ({ ...prev, checking: true }));
    }
    const timer = setTimeout(() => {
      authV2Api
        .checkUsername(query)
        .then((res: any) => {
          const list: string[] = Array.isArray(res?.suggestions)
            ? res.suggestions.map((s: any) => String(s).replace(/^@/, '')).filter(Boolean)
            : [];
          const isCheckingTyped = typed.length >= 2;
          const avail = isCheckingTyped ? Boolean(res?.available) : undefined;
          const finalSuggestions =
            !isCheckingTyped && res?.available && !list.includes(query)
              ? [query, ...list]
              : list;
          setUsernameStatus({
            checking: false,
            available: avail,
            suggestions: finalSuggestions,
            message: res?.message ? String(res.message) : undefined,
          });
        })
        .catch(() => setUsernameStatus({ checking: false }));
    }, 350);
    return () => clearTimeout(timer);
  }, [username, fullName]);

  const handleSendOtp = async () => {
    setErrorMsg(null);
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim();
    if (trimmedPhone) {
      const phoneCheck = validatePhone(trimmedPhone);
      if (!phoneCheck.valid) {
        setErrorMsg(phoneCheck.error || 'Enter a valid mobile number first.');
        return;
      }
      setSendingOtp(true);
      try {
        // Phone OTP uses Firebase Phone Auth (backend /auth/otp/send is email-only).
        const res = await firebaseOTPService.sendOTP(trimmedPhone);
        if (!res.success) {
          setErrorMsg(res.error || 'Failed to send SMS OTP.');
        } else {
          setInfo('SMS verification code sent.');
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to send SMS OTP.');
      } finally {
        setSendingOtp(false);
      }
      return;
    }
    if (trimmedEmail) {
      const emailCheck = validateEmail(trimmedEmail);
      if (!emailCheck.valid) {
        setErrorMsg(emailCheck.error || 'Enter a valid email address first.');
        return;
      }
      setSendingOtp(true);
      try {
        await authApi.sendOtp(trimmedEmail, 'register');
        setInfo('Verification code sent to your email.');
      } catch (err) {
        setErrorMsg(err instanceof ApiError ? err.message : 'Failed to send email OTP.');
      } finally {
        setSendingOtp(false);
      }
      return;
    }
    setErrorMsg('Enter a valid mobile number or email first.');
  };

  const handleRegister = async () => {
    setErrorMsg(null);
    if (!fullName.trim()) {
      setErrorMsg('Full Name is required.');
      return;
    }
    const dobMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOfBirth.trim());
    if (!dobMatch) {
      setErrorMsg('Enter your Date of Birth in YYYY-MM-DD format (e.g. 2005-08-15).');
      return;
    }
    const dobYear = Number(dobMatch[1]);
    const dobMonth = Number(dobMatch[2]);
    const dobDay = Number(dobMatch[3]);
    const dobDate = new Date(dobYear, dobMonth - 1, dobDay);
    if (
      dobDate.getFullYear() !== dobYear ||
      dobDate.getMonth() !== dobMonth - 1 ||
      dobDate.getDate() !== dobDay ||
      dobDate > new Date()
    ) {
      setErrorMsg('Please enter a valid Date of Birth.');
      return;
    }
    const today = new Date();
    let age = today.getFullYear() - dobYear;
    const monthDiff = today.getMonth() + 1 - dobMonth;
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dobDay)) {
      age -= 1;
    }
    if (age < 13) {
      setErrorMsg('You must be at least 13 years old to create an INFLIQ account.');
      return;
    }
    if (!acceptedPolicies) {
      setErrorMsg('Please agree to the Terms & Conditions, Privacy Policy, and Child Safety Standards.');
      return;
    }
    const phoneCheck = validatePhone(phone);
    if (!phoneCheck.valid) {
      setErrorMsg(phoneCheck.error!);
      return;
    }
    if (otp.trim()) {
      const otpCheck = validateOtp(otp);
      if (!otpCheck.valid) {
        setErrorMsg(otpCheck.error!);
        return;
      }
    }
    if (email.trim()) {
      const emailCheck = validateEmail(email);
      if (!emailCheck.valid) {
        setErrorMsg(emailCheck.error!);
        return;
      }
    }
    const userCheck = validateUsername(username);
    if (!userCheck.valid) {
      setErrorMsg(userCheck.error!);
      return;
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
      const trimmedPhone = phone.trim();
      const trimmedEmail = email.trim();
      const trimmedOtp = otp.trim();
      let resolvedFirebaseIdToken = firebaseIdToken;
      let resolvedVerificationToken: string | undefined;

      if (trimmedPhone && trimmedOtp && !resolvedFirebaseIdToken) {
        const fbVerify = await firebaseOTPService.verifyOTP(trimmedOtp);
        if (!fbVerify.success || !fbVerify.idToken) {
          setErrorMsg(fbVerify.error || 'Invalid SMS OTP code.');
          setLoading(false);
          return;
        }
        resolvedFirebaseIdToken = fbVerify.idToken;
        setFirebaseIdToken(fbVerify.idToken);
      } else if (!trimmedPhone && trimmedEmail && trimmedOtp) {
        const emailVerify = await authApi.verifyOtp(trimmedEmail, 'register', trimmedOtp);
        resolvedVerificationToken = emailVerify.verificationToken;
      }

      if (resolvedFirebaseIdToken) {
        await authApi.firebaseVerifyPhone({
          idToken: resolvedFirebaseIdToken,
          name: fullName.trim() || undefined,
          email: trimmedEmail || undefined,
          username: username.trim(),
          password,
          createNew: true,
        });
      } else {
        await authApi.register({
          name: fullName.trim(),
          phone: trimmedPhone || undefined,
          otp: resolvedVerificationToken ? undefined : trimmedOtp || undefined,
          verificationToken: resolvedVerificationToken,
          email: trimmedEmail || undefined,
          username: username.trim(),
          password,
          confirmPassword,
        });
        await login(username.trim(), password);
      }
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
    <AuthPage title="Registration Page" formGap={18}>
      <Text
        style={{
          textAlign: 'center',
          fontFamily: authFonts.regular,
          fontSize: 14,
          color: theme.isDark ? theme.colors.textSecondary : '#667085',
          marginBottom: 8,
          marginTop: 4,
          paddingHorizontal: 40,
        }}
      >
        Create your INFLIQ account in seconds
      </Text>
      <AuthInput
        icon={authIcons.user}
        value={fullName}
        onChangeText={setFullName}
        placeholder="Full Name"
        autoCapitalize="words"
      />
      <AuthInput
        icon={authIcons.user}
        value={dateOfBirth}
        onChangeText={setDateOfBirth}
        placeholder="Date of Birth (YYYY-MM-DD, 13+)"
        keyboardType="numbers-and-punctuation"
        maxLength={10}
      />
      <AuthInput
        icon={authIcons.mobile}
        value={phone}
        onChangeText={setPhone}
        placeholder="Mobile Number"
        keyboardType="phone-pad"
        right={<AuthInlineAction label="Send OTP" onPress={handleSendOtp} busy={sendingOtp} />}
      />
      <AuthInput
        icon={authIcons.key}
        value={otp}
        onChangeText={setOtp}
        placeholder="Enter 6-digit OTP"
        keyboardType="number-pad"
      />
      <AuthInput
        icon={authIcons.mail}
        value={email}
        onChangeText={setEmail}
        placeholder="Email (optional)"
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <AuthInput
        icon={authIcons.user}
        value={username}
        onChangeText={setUsername}
        placeholder="Username"
        right={
          usernameStatus.checking ? (
            <Text style={{ fontFamily: authFonts.medium, fontSize: 12, color: '#667085' }}>Checking...</Text>
          ) : typeof usernameStatus.available === 'boolean' ? (
            <Text
              style={{
                fontFamily: authFonts.semiBold,
                fontSize: 12,
                color: usernameStatus.available ? '#12B76A' : '#F04438',
              }}
            >
              {usernameStatus.available ? 'Available' : 'Taken'}
            </Text>
          ) : undefined
        }
      />
      {usernameStatus.suggestions && usernameStatus.suggestions.length > 0 && usernameStatus.available !== true ? (
        <View style={{ gap: 6 }}>
          <Text style={{ fontFamily: authFonts.medium, fontSize: 12, color: usernameStatus.available === false ? '#F04438' : '#667085' }}>
            {usernameStatus.available === false ? 'Username taken. Suggested:' : 'Suggested usernames:'}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {usernameStatus.suggestions.slice(0, 5).map((sugg) => (
              <TouchableOpacity
                key={sugg}
                onPress={() => setUsername(sugg)}
                style={{
                  backgroundColor: '#F4EBFF',
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: '#E9D7FE',
                }}
              >
                <Text style={{ fontFamily: authFonts.medium, fontSize: 12, color: '#5F03FF' }}>@{sugg}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : null}
      <AuthInput
        icon={authIcons.key}
        value={password}
        onChangeText={setPassword}
        placeholder="Password"
        secureTextEntry={!showPassword}
        right={
          <TouchableOpacity
            onPress={() => setShowPassword((v) => !v)}
            hitSlop={8}
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <Eye size={20} color="#667085" /> : <EyeOff size={20} color="#667085" />}
          </TouchableOpacity>
        }
      />
      <AuthInput
        icon={authIcons.key}
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        placeholder="Confirm Password"
        secureTextEntry={!showConfirmPassword}
        onSubmitEditing={handleRegister}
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
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingHorizontal: 2 }}>
        <TouchableOpacity
          onPress={() => setAcceptedPolicies((v) => !v)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: acceptedPolicies }}
          style={{
            width: 20,
            height: 20,
            borderRadius: 6,
            borderWidth: 1.5,
            borderColor: acceptedPolicies ? '#5F03FF' : '#98A2B3',
            backgroundColor: acceptedPolicies ? '#5F03FF' : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 2,
          }}
        >
          {acceptedPolicies ? <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>✓</Text> : null}
        </TouchableOpacity>
        <Text style={{ flex: 1, fontFamily: authFonts.regular, fontSize: 12.5, lineHeight: 18, color: '#667085' }}>
          I confirm I am at least 13 years old and agree to INFLIQ{' '}
          <Text
            onPress={() => router.push('/settings/terms' as never)}
            style={{ color: '#5F03FF', fontFamily: authFonts.semiBold, textDecorationLine: 'underline' }}
          >
            Terms & Conditions
          </Text>
          ,{' '}
          <Text
            onPress={() => router.push('/settings/privacy' as never)}
            style={{ color: '#5F03FF', fontFamily: authFonts.semiBold, textDecorationLine: 'underline' }}
          >
            Privacy Policy
          </Text>
          , and{' '}
          <Text
            onPress={() => router.push('/settings/child-safety' as never)}
            style={{ color: '#5F03FF', fontFamily: authFonts.semiBold, textDecorationLine: 'underline' }}
          >
            Child Safety Standards
          </Text>
          .
        </Text>
      </View>
      <AuthMessage text={errorMsg} kind="error" />
      <AuthMessage text={errorMsg ? null : info} kind="info" />
      <AuthButton label="Register" onPress={handleRegister} loading={loading} />
      <TouchableOpacity
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/login' as never))}
        hitSlop={8}
        style={{ marginTop: 4, alignItems: 'center', paddingVertical: 6 }}
        accessibilityRole="button"
        accessibilityLabel="Login"
      >
        <Text
          style={{
            fontFamily: authFonts.regular,
            fontSize: 15,
            color: '#667085',
          }}
        >
          Already have an account?{' '}
          <Text style={{ fontFamily: authFonts.semiBold, color: '#5F03FF', textDecorationLine: 'underline' }}>
            Login
          </Text>
        </Text>
      </TouchableOpacity>
    </AuthPage>
  );
}

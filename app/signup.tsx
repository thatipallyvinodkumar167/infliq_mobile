import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { KeyRound, Mail, User } from 'lucide-react-native';
import { celebrate } from '../components/ui/Motion';
import { showInfliqToast } from '../components/ui/InfliqToast';
import { AuthLayout } from '../components/web/AuthLayout';
import { Button, Checkbox, Chip, Field, FormError, T, TextLink, useWebColors } from '../components/web/kit';
import {
  OtpInput,
  passwordProblem,
  PasswordStrength,
  PhoneField,
  RESEND_SECONDS,
  ResendRow,
  useCountdown,
  UsernameField,
  useUsernameCheck,
} from '../components/web/signupParts';
import { useAuth } from '../hooks/useAuth';
import { ApiError, authApi } from '../services/api';
import { INDIA, splitPhone, toE164 } from '../services/countries';
import { firebaseOTPService } from '../services/firebaseOTPService';
import { friendlyError } from '../services/http';
import { validateEmail } from '../services/validation';

type Channel = 'email' | 'phone';
type Step = 'contact' | 'code' | 'profile';
/** Proof that the contact is theirs: our server's token for email, Firebase's for a mobile number. */
type Contact = { channel: Channel; target: string; proof?: string };
const STEPS: Step[] = ['contact', 'code', 'profile'];

/** The server puts the useful message for a wrong field in `details`. */
function messageOf(e: unknown): string {
  const details = e instanceof ApiError ? (e.details as { fieldErrors?: Record<string, string[]>; formErrors?: string[] } | undefined) : undefined;
  return Object.values(details?.fieldErrors ?? {}).flat()[0] || details?.formErrors?.[0] || friendlyError(e);
}
/** Seconds to wait when the server says a code was sent a moment ago. */
function cooldownOf(e: unknown): number | null {
  if (!(e instanceof ApiError) || e.code !== 'OTP_COOLDOWN') return null;
  return Number(/(\d+)\s*s/.exec(e.message)?.[1]) || RESEND_SECONDS;
}

export default function SignupScreen() {
  const c = useWebColors();
  const router = useRouter();
  const { checkAuthStatus } = useAuth();
  // The mobile login sends new numbers here already verified.
  const params = useLocalSearchParams<{ phone?: string; firebaseIdToken?: string }>();
  const given = params.phone ? splitPhone(String(params.phone)) : null;
  const verified: Contact | null =
    params.phone && params.firebaseIdToken ? { channel: 'phone', target: String(params.phone), proof: String(params.firebaseIdToken) } : null;

  const [step, setStep] = useState<Step>(verified ? 'profile' : 'contact');
  const [channel, setChannel] = useState<Channel>(given ? 'phone' : 'email');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState(given?.country ?? INDIA);
  const [national, setNational] = useState(given?.national ?? '');
  const [contact, setContact] = useState<Contact | null>(verified);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const resend = useCountdown();
  const check = useUsernameCheck(username);

  const go = (next: Step, message: string | null = null) => {
    setStep(next);
    setError(message);
  };
  const readTarget = (): { target: string } | { error: string } => {
    if (channel === 'email') {
      return validateEmail(email).valid ? { target: email.trim().toLowerCase() } : { error: 'Enter a valid email address.' };
    }
    const r = toE164(country, national);
    return 'phone' in r ? { target: r.phone } : r;
  };

  const send = async () => {
    if (busy) return;
    const t = readTarget();
    if ('error' in t) return setError(t.error);
    // Coming back to a contact that is already verified: carry on where they were.
    if (contact?.proof && contact.target === t.target) return go('profile');
    setBusy(true);
    setError(null);
    try {
      if (channel === 'email') {
        await authApi.sendOtp(t.target, 'register');
      } else {
        // Our server only delivers codes by email; SMS goes through Firebase.
        const sent = await firebaseOTPService.sendOTP(t.target);
        if (!sent.success) return setError(sent.error || 'The code could not be sent. Please try again.');
      }
      setContact({ channel, target: t.target });
      setCode('');
      resend.start(RESEND_SECONDS);
      go('code');
    } catch (e) {
      const wait = cooldownOf(e);
      // A code for this contact is already on its way, so let them enter it.
      if (wait && contact?.target === t.target) {
        resend.start(wait);
        go('code');
      } else setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (value = code) => {
    if (!contact || busy) return;
    if (value.length !== 6) return setError('Enter all 6 digits.');
    setBusy(true);
    setError(null);
    try {
      let proof: string | undefined;
      if (contact.channel === 'email') {
        proof = (await authApi.verifyOtp(contact.target, 'register', value)).verificationToken;
      } else {
        const r = await firebaseOTPService.verifyOTP(value);
        if (!r.success) return setError(r.error || 'That code is not right.');
        proof = r.idToken;
      }
      if (!proof) return setError('That code could not be checked. Please send a new one.');
      setContact({ ...contact, proof });
      go('profile');
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  const bad = {
    name: name.trim() ? (name.trim().length > 120 ? 'Use 120 characters or fewer.' : null) : 'Enter your name.',
    username: username ? null : 'Choose a username.',
    password: passwordProblem(password),
    confirm: password === confirm ? null : 'The passwords do not match.',
  };
  const register = async () => {
    setTried(true);
    setError(null);
    if (!contact?.proof || busy || !agreed || Object.values(bad).some(Boolean) || check.state === 'bad' || check.state === 'checking') return;
    setBusy(true);
    try {
      if (contact.channel === 'phone') {
        await authApi.firebaseVerifyPhone({ idToken: contact.proof, name: name.trim(), username, password, createNew: true });
      } else {
        await authApi.register({ name: name.trim(), username, email: contact.target, verificationToken: contact.proof, password, confirmPassword: confirm });
      }
      await checkAuthStatus();
      celebrate('signup', name);
      showInfliqToast({ title: `Welcome to INFLIQ, ${name.trim().split(/\s+/)[0]}`, message: 'Your account is ready.' });
      router.replace('/(tabs)/explore-screen' as never);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'OTP_INVALID') {
        setContact(null);
        setCode('');
        go('contact', 'Your verification expired. Send a new code to continue.');
      } else setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  const at = STEPS.indexOf(step);
  const progress = (
    <View accessibilityRole="progressbar" accessibilityLabel={`Step ${at + 1} of 3`} style={styles.progress}>
      {STEPS.map((s, i) => <View key={s} style={[styles.bar, { backgroundColor: i <= at ? c.primary : c.hairline }]} />)}
    </View>
  );

  if (step === 'code' && contact) {
    return (
      <AuthLayout
        title="Enter the code"
        subtitle={<T tone="secondary">We sent a 6-digit code to <T weight="semiBold">{contact.target}</T>. It works for a few minutes.</T>}
        onBack={() => go('contact')}
        catchBack
      >
        {progress}
        <View style={styles.form}>
          <OtpInput
            value={code}
            onChange={(v) => {
              setCode(v);
              setError(null);
            }}
            onComplete={(v) => void verify(v)}
            error={error}
            disabled={busy}
          />
          <Button title="Continue" size="lg" full loading={busy} onPress={() => void verify()} />
        </View>
        <ResendRow left={resend.left} busy={busy} onResend={() => void send()} />
        {contact.channel === 'email' ? <T size={13} tone="secondary" align="center">Check your spam folder if it is not in your inbox.</T> : null}
      </AuthLayout>
    );
  }

  if (step === 'profile') {
    return (
      <AuthLayout title="Set up your profile" subtitle="You can change all of this later." onBack={() => go('contact')} catchBack>
        {progress}
        <View style={styles.form}>
          <FormError>{error}</FormError>
          <Field
            label="Full name"
            placeholder="Enter your full name"
            icon={User}
            value={name}
            onChangeText={setName}
            autoComplete="name"
            autoCapitalize="words"
            error={tried ? bad.name : null}
          />
          <UsernameField value={username} onChange={setUsername} check={check} error={tried ? bad.username : null} />
          <View style={styles.password}>
            <Field
              label="Password"
              placeholder="Create a password"
              icon={KeyRound}
              secret
              value={password}
              onChangeText={setPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="new-password"
              error={tried ? bad.password : null}
            />
            <PasswordStrength value={password} quiet={tried} />
          </View>
          <Field
            label="Confirm password"
            placeholder="Enter the password again"
            icon={KeyRound}
            secret
            value={confirm}
            onChangeText={setConfirm}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            error={tried || (confirm && confirm.length >= password.length) ? bad.confirm : null}
            onSubmitEditing={() => void register()}
          />
          <Checkbox checked={agreed} onChange={setAgreed} error={tried && !agreed} label="I am 13 or older and agree to the Terms of Use and Privacy Policy">
            <T size={14} tone="secondary">
              {'I am 13 or older and I agree to the '}
              <TextLink onPress={() => router.push('/legal/policy/terms-of-use' as never)}>Terms of Use</TextLink>
              {' and '}
              <TextLink onPress={() => router.push('/legal/policy/privacy-policy' as never)}>Privacy Policy</TextLink>.
            </T>
            {tried && !agreed ? <T size={13} tone="danger" accessibilityRole="alert">Tick the box to continue.</T> : null}
          </Checkbox>
          <Button title="Create account" size="lg" full loading={busy} onPress={() => void register()} />
        </View>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="We will send a code to check it is you."
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/login' as never))}
    >
      {progress}
      <View style={styles.form}>
        <View style={styles.chips}>
          {([['email', 'Email'], ['phone', 'Mobile number']] as const).map(([key, label]) => (
            <Chip
              key={key}
              label={label}
              active={channel === key}
              onPress={() => {
                setChannel(key);
                setError(null);
              }}
            />
          ))}
        </View>
        {channel === 'email' ? (
          <Field
            label="Email address"
            icon={Mail}
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              setError(null);
            }}
            keyboardType="email-address"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="you@example.com"
            error={error}
            onSubmitEditing={() => void send()}
          />
        ) : (
          <PhoneField
            country={country}
            onCountry={setCountry}
            value={national}
            onChange={(v) => {
              setNational(v);
              setError(null);
            }}
            error={error}
            onSubmit={() => void send()}
          />
        )}
        <Button title="Send code" size="lg" full loading={busy} onPress={() => void send()} />
      </View>
      <View style={styles.login}>
        <T size={14} tone="secondary">Already have an account?</T>
        <TextLink onPress={() => router.dismissTo('/login' as never)}>Log in</TextLink>
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16 },
  progress: { flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 4, borderRadius: 4 },
  chips: { flexDirection: 'row', gap: 8 },
  password: { gap: 8 },
  login: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
});

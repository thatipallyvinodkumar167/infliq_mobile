/** Sign-up pieces that match the website: code boxes, password strength, live username check and country picker. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { AtSign, Check, ChevronDown, CircleAlert, CircleCheck, Search, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COUNTRIES, Country } from '../../services/countries';
import { apiRequest } from '../../services/api/client';
import { Chip, Field, IconButton, T, TextLink, useWebColors } from './kit';

export const RESEND_SECONDS = 45;

export const passwordProblem = (p: string) =>
  p.length < 8
    ? 'Use at least 8 characters.'
    : p.length > 128
      ? 'Use 128 characters or fewer.'
      : !/[A-Za-z]/.test(p) || !/\d/.test(p)
        ? 'Include at least one letter and one number.'
        : null;

/** 0 to 4. Length counts most; repeated characters and very common passwords are held down. */
function passwordScore(p: string): number {
  if (!p) return 0;
  if (passwordProblem(p) || /^(password|qwerty|welcome|abc|iloveyou|admin|infliq)\W*\d*$/i.test(p) || new Set(p).size < 5) return 1;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(p)).length;
  return Math.min(4, 1 + (p.length >= 10 ? 1 : 0) + (p.length >= 14 ? 1 : 0) + (kinds >= 3 ? 1 : 0));
}

/** Counts down from a deadline, so it stays right after the app was in the background. */
export function useCountdown() {
  const [left, setLeft] = useState(0);
  const end = useRef(0);
  const start = (seconds: number) => {
    end.current = Date.now() + seconds * 1000;
    setLeft(seconds);
  };
  useEffect(() => {
    if (left <= 0) return;
    const t = setInterval(() => setLeft(Math.max(0, Math.ceil((end.current - Date.now()) / 1000))), 500);
    return () => clearInterval(t);
  }, [left]);
  return { left, start };
}

export type UsernameState = { state: 'idle' | 'checking' | 'ok' | 'bad' | 'unknown'; message?: string; suggestions: string[] };
/** Live availability of a username, checked shortly after typing stops. */
export function useUsernameCheck(value: string): UsernameState {
  const [found, setFound] = useState<{ name: string } & UsernameState>({ name: '', state: 'idle', suggestions: [] });
  useEffect(() => {
    if (value.length < 3) return;
    let live = true;
    const t = setTimeout(() => {
      apiRequest<{ valid: boolean; available: boolean; reason?: string; suggestions?: string[] }>(
        `/auth/check-username?username=${encodeURIComponent(value)}`,
        { auth: false }
      )
        .then((r) => {
          if (!live) return;
          const ok = r.valid !== false && r.available;
          setFound({
            name: value,
            state: ok ? 'ok' : 'bad',
            message: ok ? `${value} is available` : r.reason || 'This username is not available.',
            suggestions: ok ? [] : (r.suggestions ?? []).map((s) => String(s).replace(/^@/, '')),
          });
        })
        // Registration checks again, so a failed lookup must not block the form.
        .catch(() => {
          if (live) setFound({ name: value, state: 'unknown', message: 'Availability could not be checked. You can still continue.', suggestions: [] });
        });
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [value]);
  if (!value) return { state: 'idle', suggestions: [] };
  if (value.length < 3) return { state: 'bad', message: 'Use at least 3 characters.', suggestions: [] };
  return found.name === value ? found : { state: 'checking', suggestions: [] };
}

/** One real input laid over six boxes, so paste and code autofill work. */
export function OtpInput({ value, onChange, onComplete, error, disabled }: { value: string; onChange: (v: string) => void; onComplete: (v: string) => void; error?: string | null; disabled?: boolean }) {
  const c = useWebColors();
  const [focused, setFocused] = useState(false);
  const change = (raw: string) => {
    const v = raw.replace(/\D/g, '').slice(0, 6);
    onChange(v);
    if (v.length === 6 && v !== value) onComplete(v);
  };
  return (
    <View style={styles.otp}>
      <View style={{ opacity: disabled ? 0.55 : 1 }}>
        <View style={styles.otpRow} importantForAccessibility="no-hide-descendants">
          {Array.from({ length: 6 }, (_, i) => {
            const on = focused && i === Math.min(value.length, 5);
            return (
              <View
                key={i}
                style={[
                  styles.otpBox,
                  {
                    borderWidth: on ? 2 : 1,
                    borderColor: error ? c.danger : on ? c.primaryText : c.border,
                    backgroundColor: value[i] ? c.subtle : c.bg,
                  },
                  on && { boxShadow: `0px 0px 0px 3px ${c.primarySoft}` },
                ]}
              >
                <T size={22} weight="semiBold">{value[i] ?? ''}</T>
              </View>
            );
          })}
        </View>
        <TextInput
          autoFocus
          accessibilityLabel="6-digit code"
          value={value}
          onChangeText={change}
          editable={!disabled}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          caretHidden
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.otpInput}
        />
      </View>
      {error ? <T size={13} tone="danger" accessibilityRole="alert">{error}</T> : null}
    </View>
  );
}

export function ResendRow({ left, busy, onResend }: { left: number; busy: boolean; onResend: () => void }) {
  return (
    <View style={styles.resend}>
      <T size={14} tone="secondary">{left > 0 ? `Didn't get it? Resend in ${left}s` : "Didn't get it?"}</T>
      {left > 0 ? null : <TextLink onPress={() => !busy && onResend()}>{busy ? 'Sending' : 'Resend code'}</TextLink>}
    </View>
  );
}

const WORDS = ['', 'Weak', 'Fair', 'Good', 'Strong'];
/** `quiet` drops the advice when the field above already shows it as an error. */
export function PasswordStrength({ value, quiet }: { value: string; quiet?: boolean }) {
  const c = useWebColors();
  if (!value) return quiet ? null : <T size={13} tone="secondary">At least 8 characters, with a letter and a number.</T>;
  const score = passwordScore(value);
  const color = score <= 1 ? c.danger : score === 2 ? c.warning : c.success;
  const problem = passwordProblem(value);
  const advice = problem ? (quiet ? '' : `  ${problem}`) : score < 3 ? '  A longer phrase is harder to guess.' : '';
  return (
    <View accessibilityLiveRegion="polite" style={styles.strength}>
      <View style={styles.bars}>
        {[1, 2, 3, 4].map((i) => <View key={i} style={[styles.bar, { backgroundColor: i <= score ? color : c.hairline }]} />)}
      </View>
      <T size={13} color={color}>{WORDS[score]}<T size={13} tone="secondary">{advice}</T></T>
    </View>
  );
}

export function UsernameField({ value, onChange, check, error }: { value: string; onChange: (v: string) => void; check: UsernameState; error?: string | null }) {
  const c = useWebColors();
  const right =
    check.state === 'checking' ? <ActivityIndicator size="small" color={c.muted} />
      : check.state === 'ok' ? <CircleCheck size={19} color={c.success} />
        : check.state === 'bad' ? <CircleAlert size={19} color={c.danger} />
          : null;
  return (
    <View style={styles.username}>
      <Field
        label="Username"
        placeholder="Choose a username"
        icon={AtSign}
        value={value}
        onChangeText={(v) => onChange(v.replace(/[^a-zA-Z0-9._]/g, '').toLowerCase().slice(0, 40))}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username-new"
        error={error || (check.state === 'bad' ? check.message : null)}
        hint={check.message || 'Letters, numbers, dots and underscores.'}
        right={right}
      />
      {check.suggestions.length ? (
        <View style={styles.suggestions}>{check.suggestions.slice(0, 4).map((s) => <Chip key={s} label={s} onPress={() => onChange(s)} />)}</View>
      ) : null}
    </View>
  );
}

function CountryPicker({ open, country, onPick, onClose }: { open: boolean; country: Country; onPick: (c: Country) => void; onClose: () => void }) {
  const c = useWebColors();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [text, setText] = useState('');
  const list = useMemo(() => {
    const s = text.trim().toLowerCase().replace(/^\+/, '');
    return COUNTRIES.filter((x) => !s || x.name.toLowerCase().includes(s) || x.dial.startsWith(s) || x.iso.toLowerCase() === s);
  }, [text]);
  const pick = (x: Country) => {
    setText('');
    onPick(x);
  };
  return (
    <Modal visible={open} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={styles.modal}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay }]} />
        <View style={[styles.sheet, { height: height * 0.85, backgroundColor: c.card }]}>
          <View style={[styles.sheetHeader, { borderColor: c.hairline }]}>
            <T size={17} weight="bold" accessibilityRole="header" style={styles.flex}>Choose your country</T>
            <IconButton label="Close" onPress={onClose} icon={<X size={20} color={c.text} />} />
          </View>
          <View style={styles.sheetSearch}>
            <Field
              label="Search"
              icon={Search}
              value={text}
              onChangeText={setText}
              placeholder="Country or code"
              autoCorrect={false}
              onSubmitEditing={() => list[0] && pick(list[0])}
            />
          </View>
          <FlatList
            data={list}
            keyExtractor={(x) => x.iso}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={16}
            getItemLayout={(_, index) => ({ length: 46, offset: 46 * index, index })}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 20 }}
            ListEmptyComponent={<T tone="secondary" align="center" style={styles.none}>No country matches that search.</T>}
            renderItem={({ item }) => (
              <Pressable accessibilityRole="button" accessibilityState={{ selected: item.iso === country.iso }} onPress={() => pick(item)} style={styles.country}>
                <T size={13} weight="semiBold" tone="secondary" style={styles.iso}>{item.iso}</T>
                <T numberOfLines={1} style={styles.flex}>{item.name}</T>
                <T tone="secondary">+{item.dial}</T>
                {item.iso === country.iso ? <Check size={17} color={c.primaryText} /> : null}
              </Pressable>
            )}
          />
        </View>
      </View>
    </Modal>
  );
}

export function PhoneField({ country, onCountry, value, onChange, error, onSubmit }: { country: Country; onCountry: (c: Country) => void; value: string; onChange: (v: string) => void; error?: string | null; onSubmit: () => void }) {
  const c = useWebColors();
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.phone}>
      <View style={styles.countryField}>
        <T size={13} weight="medium" tone="secondary">Country</T>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Country code: ${country.name}, +${country.dial}`}
          onPress={() => setOpen(true)}
          style={[styles.countryButton, { borderColor: c.border }]}
        >
          <T size={13} weight="semiBold" tone="secondary">{country.iso}</T>
          <T weight="medium">+{country.dial}</T>
          <ChevronDown size={16} color={c.muted} />
        </Pressable>
      </View>
      <View style={styles.flex}>
        <Field
          label="Mobile number"
          value={value}
          onChangeText={(v) => onChange(v.replace(/[^\d\s()+-]/g, ''))}
          keyboardType="phone-pad"
          autoComplete="tel-national"
          placeholder={country.iso === 'IN' ? '98765 43210' : 'Enter mobile number'}
          error={error}
          onSubmitEditing={onSubmit}
        />
      </View>
      <CountryPicker
        open={open}
        country={country}
        onClose={() => setOpen(false)}
        onPick={(x) => {
          onCountry(x);
          setOpen(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  otp: { gap: 8 },
  otpRow: { flexDirection: 'row', gap: 8 },
  otpBox: { flex: 1, minWidth: 0, height: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  otpInput: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, color: 'transparent', backgroundColor: 'transparent', fontSize: 16 },
  resend: { minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  strength: { gap: 6 },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 4 },
  username: { gap: 10 },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  phone: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  countryField: { gap: 6 },
  countryButton: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12 },
  modal: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
  sheetHeader: { height: 58, flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 10, borderBottomWidth: 1 },
  sheetSearch: { padding: 20, paddingBottom: 14 },
  country: { height: 46, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10 },
  iso: { width: 26 },
  none: { padding: 24 },
});

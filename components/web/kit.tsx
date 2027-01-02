/** Building blocks that look the same as the website's (infliq_web/src/ui), for the signed-out pages. */
import React, { createContext, useContext, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StatusBar,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Check, ChevronDown, CircleAlert, Eye, EyeOff, Search, X } from 'lucide-react-native';
import { ArrowLeft, ChevronRight } from '../ui/arrows';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { friendlyError } from '../../services/http';
import { infliqFonts, useTheme } from '../../theme';
import { ShakeIn } from '../ui/Motion';

// Same values as infliq_web/src/theme/tokens.ts.
const light = {
  bg: '#FFFFFF', subtle: '#F9FAFB', card: '#FFFFFF', elevated: '#F3F4F6', border: '#D0D5DD', hairline: '#EAECF0',
  text: '#101828', text2: '#667085', muted: '#667085', primary: '#5F03FF', primarySoft: '#F1EAFF', primaryText: '#5F03FF',
  success: '#067647', danger: '#D92D20', dangerBg: '#FEF3F2', warning: '#B54708', overlay: 'rgba(12,14,28,0.62)', skeleton: '#EEF0F4',
};
const dark: typeof light = {
  bg: '#0B0D18', subtle: '#111526', card: '#111526', elevated: '#1C2237', border: '#2D354C', hairline: '#1E2438',
  text: '#F8FAFC', text2: '#A7B0C0', muted: '#8E97A8', primary: '#5F03FF', primarySoft: '#241A4D', primaryText: '#A98BFF',
  success: '#32D583', danger: '#F97066', dangerBg: '#3A1A1F', warning: '#FDB022', overlay: 'rgba(4,5,12,0.76)', skeleton: '#1A2034',
};
export function useWebColors() {
  return useTheme().theme.isDark ? dark : light;
}

export type IconType = React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
type Weight = 'regular' | 'medium' | 'semiBold' | 'bold';
type Tone = 'default' | 'secondary' | 'primary' | 'danger';

type TProps = TextProps & {
  size?: number;
  weight?: Weight;
  tone?: Tone;
  color?: string;
  align?: TextStyle['textAlign'];
  lh?: number;
};
export function T({ size = 15, weight = 'regular', tone = 'default', color, align, lh, style, ...rest }: TProps) {
  const c = useWebColors();
  const tones = { default: c.text, secondary: c.text2, primary: c.primaryText, danger: c.danger };
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: infliqFonts[weight],
          fontSize: size,
          lineHeight: lh ?? size * (size > 22 ? 1.2 : 1.42),
          color: color ?? tones[tone],
          textAlign: align,
          letterSpacing: size >= 22 ? -0.4 : 0,
        },
        style,
      ]}
    />
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  full?: boolean;
  style?: StyleProp<ViewStyle>;
};
export function Button({ title, onPress, variant = 'primary', size = 'md', loading, full, style }: ButtonProps) {
  const c = useWebColors();
  const fg = variant === 'primary' ? '#FFFFFF' : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: !!loading, disabled: !!loading }}
      disabled={loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          height: { sm: 34, md: 42, lg: 50 }[size],
          paddingHorizontal: size === 'sm' ? 14 : 20,
          borderRadius: size === 'lg' ? 12 : 10,
          backgroundColor: variant === 'primary' ? c.primary : c.elevated,
          alignSelf: full ? 'stretch' : 'flex-start',
        },
        style,
        pressed && styles.pressed,
        loading && styles.disabled,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={fg} /> : null}
      <T size={size === 'sm' ? 13.5 : 15} weight="semiBold" color={fg} numberOfLines={1}>{title}</T>
    </Pressable>
  );
}

export function IconButton({ label, icon, onPress, size = 40, bg }: { label: string; icon: React.ReactNode; onPress: () => void; size?: number; bg?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.iconButton, { width: size, height: size, borderRadius: size, backgroundColor: bg }, pressed && styles.pressed]}
    >
      {icon}
    </Pressable>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  const c = useWebColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, { backgroundColor: active ? c.primary : c.elevated }, pressed && styles.pressed]}
    >
      <T size={13.5} weight="medium" color={active ? '#FFFFFF' : c.text} numberOfLines={1}>{label}</T>
    </Pressable>
  );
}

export function TextLink({ children, onPress }: { children: string; onPress: () => void }) {
  return <T size={14} weight="semiBold" tone="primary" accessibilityRole="link" onPress={onPress} suppressHighlighting>{children}</T>;
}

/** Lets a page scroll the focused field above the keyboard. */
export const RevealFieldContext = createContext<() => void>(() => undefined);

type FieldProps = TextInputProps & {
  label: string;
  icon?: IconType;
  error?: string | null;
  hint?: string;
  secret?: boolean;
  right?: React.ReactNode;
  inputRef?: React.Ref<React.ComponentRef<typeof TextInput>>;
};
/** Labelled input with icon, focus ring and error line. */
export function Field({ label, icon: Icon, error, hint, secret, right, inputRef, onFocus, onBlur, ...props }: FieldProps) {
  const c = useWebColors();
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  const reveal = useContext(RevealFieldContext);
  const Toggle = shown ? Eye : EyeOff;
  return (
    <View style={styles.field}>
      <T size={13} weight="medium" tone="secondary">{label}</T>
      <View
        style={[
          styles.inputWrap,
          { backgroundColor: c.bg, borderColor: error ? c.danger : focused ? c.primaryText : c.border },
          focused && { boxShadow: `0px 0px 0px 3px ${c.primarySoft}` },
        ]}
      >
        {Icon ? <Icon size={18} color={c.muted} /> : null}
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          placeholderTextColor={c.muted}
          {...props}
          secureTextEntry={secret && !shown}
          onFocus={(e) => {
            setFocused(true);
            reveal();
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, { color: c.text }]}
        />
        {secret ? (
          <IconButton size={32} label={shown ? 'Hide password' : 'Show password'} onPress={() => setShown((v) => !v)} icon={<Toggle size={18} color={c.muted} />} />
        ) : null}
        {right}
      </View>
      {error || hint ? (
        <T size={13} tone={error ? 'danger' : 'secondary'} accessibilityRole={error ? 'alert' : undefined}>{error || hint}</T>
      ) : null}
    </View>
  );
}

export function FormError({ children }: { children?: string | null }) {
  const c = useWebColors();
  if (!children) return null;
  return (
    <ShakeIn>
      <View accessibilityRole="alert" style={[styles.formError, { backgroundColor: c.dangerBg }]}>
        <CircleAlert size={18} color={c.danger} style={styles.nudge} />
        <T size={14} tone="danger" style={styles.flex}>{children}</T>
      </View>
    </ShakeIn>
  );
}

/** With `children`, only the box is pressable, because the text may hold links. */
export function Checkbox({ checked, onChange, label, error, children }: { checked: boolean; onChange: (v: boolean) => void; label: string; error?: boolean; children?: React.ReactNode }) {
  const c = useWebColors();
  const box = (
    <View
      style={[
        styles.checkbox,
        checked ? { backgroundColor: c.primary } : { backgroundColor: c.bg, borderWidth: 1.5, borderColor: error ? c.danger : c.border },
      ]}
    >
      {checked ? <Check size={15} color="#FFFFFF" strokeWidth={3} /> : null}
    </View>
  );
  const press = {
    accessibilityRole: 'checkbox' as const,
    accessibilityState: { checked },
    accessibilityLabel: label,
    onPress: () => onChange(!checked),
    hitSlop: 8,
  };
  if (!children) return <Pressable {...press} style={styles.checkRow}>{box}<T size={14}>{label}</T></Pressable>;
  return <View style={styles.checkBlock}><Pressable {...press}>{box}</Pressable><View style={styles.flex}>{children}</View></View>;
}

/** Scrolling page with the round back button and title. */
export function Page({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  const c = useWebColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  return (
    <View style={[styles.flex, { backgroundColor: c.bg }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />
      <ScrollView
        style={{ marginTop: insets.top }}
        contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageHeader}>
          <IconButton
            label="Go back"
            bg={c.elevated}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/login' as never))}
            icon={<ArrowLeft size={19} color={c.text} />}
          />
          <View style={styles.flex}>
            <T size={22} weight="bold" accessibilityRole="header">{title}</T>
            {subtitle ? <T size={14} tone="secondary">{subtitle}</T> : null}
          </View>
        </View>
        {children}
      </ScrollView>
    </View>
  );
}

export function SectionTitle({ children }: { children: string }) {
  return <T size={17} weight="bold" accessibilityRole="header" style={styles.sectionTitle}>{children}</T>;
}

/** Card of rows. */
export function Group({ children }: { children: React.ReactNode }) {
  const c = useWebColors();
  return <View style={[styles.group, { backgroundColor: c.card, borderColor: c.hairline }]}>{children}</View>;
}

export function Row({ icon: Icon, title, body, onPress, last }: { icon?: IconType; title: string; body?: string; onPress: () => void; last?: boolean }) {
  const c = useWebColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, { borderBottomWidth: last ? 0 : 1, borderColor: c.hairline }, pressed && styles.pressed]}
    >
      {Icon ? <View style={[styles.rowIcon, { backgroundColor: c.primarySoft }]}><Icon size={19} color={c.primaryText} /></View> : null}
      <View style={styles.flex}>
        <T weight="medium">{title}</T>
        {body ? <T size={13} tone="secondary">{body}</T> : null}
      </View>
      <ChevronRight size={18} color={c.muted} />
    </Pressable>
  );
}

export function Accordion({ title, body, children, last }: { title: string; body?: string; children: string; last?: boolean }) {
  const c = useWebColors();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ borderBottomWidth: last ? 0 : 1, borderColor: c.hairline }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={({ pressed }) => [styles.accordion, pressed && styles.pressed]}
      >
        <View style={styles.flex}>
          <T weight="medium">{title}</T>
          {body ? <T size={13} tone="secondary">{body}</T> : null}
        </View>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><ChevronDown size={18} color={c.muted} /></View>
      </Pressable>
      {open ? <T tone="secondary" style={styles.accordionBody}>{children}</T> : null}
    </View>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const c = useWebColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.search, { backgroundColor: c.elevated }, focused && { boxShadow: `0px 0px 0px 2px ${c.primaryText}` }]}>
      <Search size={18} color={c.muted} />
      <TextInput
        accessibilityLabel={placeholder}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        value={value}
        onChangeText={onChange}
        returnKeyType="search"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, { color: c.text }]}
      />
      {value ? <IconButton size={32} label="Clear search" onPress={() => onChange('')} icon={<X size={16} color={c.muted} />} /> : null}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <View accessibilityRole="alert" style={styles.errorState}>
      <T weight="semiBold" align="center">{friendlyError(error)}</T>
      <Button title="Try again" variant="secondary" size="sm" onPress={onRetry} style={styles.center} />
    </View>
  );
}

export function TextSkeleton() {
  const c = useWebColors();
  return (
    <View style={styles.skeletons} accessibilityLabel="Loading">
      {([96, 100, 88, 94, 60] as const).map((w) => <View key={w} style={{ width: `${w}%`, height: 14, borderRadius: 8, backgroundColor: c.skeleton }} />)}
    </View>
  );
}
export function RowsSkeleton({ rows = 5 }: { rows?: number }) {
  const c = useWebColors();
  return (
    <Group>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} accessibilityLabel="Loading" style={[styles.rowSkeleton, { borderBottomWidth: i === rows - 1 ? 0 : 1, borderColor: c.hairline }]}>
          <View style={{ width: '38%', height: 14, borderRadius: 8, backgroundColor: c.skeleton }} />
          <View style={{ width: '62%', height: 11, borderRadius: 8, backgroundColor: c.skeleton }} />
        </View>
      ))}
    </Group>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  center: { alignSelf: 'center' },
  nudge: { marginTop: 1 },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.45 },
  button: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  iconButton: { alignItems: 'center', justifyContent: 'center' },
  chip: { height: 36, paddingHorizontal: 15, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  field: { gap: 6 },
  inputWrap: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14 },
  input: { flex: 1, minWidth: 0, minHeight: 44, paddingVertical: 0, fontFamily: infliqFonts.regular, fontSize: 15 },
  formError: { flexDirection: 'row', gap: 10, padding: 13, borderRadius: 14 },
  checkbox: { width: 22, height: 22, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  checkRow: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkBlock: { flexDirection: 'row', gap: 10 },
  page: { width: '100%', maxWidth: 688, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 12 },
  pageHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  sectionTitle: { marginTop: 24, marginBottom: 10 },
  group: { borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingHorizontal: 14 },
  rowIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  accordion: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  accordionBody: { paddingHorizontal: 16, paddingBottom: 18 },
  search: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, paddingLeft: 14, paddingRight: 6 },
  errorState: { alignItems: 'center', padding: 40, gap: 12 },
  skeletons: { gap: 12 },
  rowSkeleton: { height: 66, justifyContent: 'center', gap: 8, paddingHorizontal: 14 },
});

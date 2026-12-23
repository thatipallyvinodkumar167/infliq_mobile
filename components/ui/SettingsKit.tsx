// Building blocks shared by the Figma settings sub-pages (Personal Information 4:25097,
// Password & Security 4:25014, Notification Preferences 4:24945, Friends & Social 4:24858,
// Accessibility, Language, Tools, Verified, About, Help, FAQ). Numbers are Figma px.
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fx, infliqFonts } from '../../theme';

const A = {
  back: require('../../assets/figma/settings/nav-back.svg'),
  headerDivider: require('../../assets/figma/settings/header-divider.svg'),
  sectionDivider: require('../../assets/figma/settings/section-divider.png'),
  chevron: require('../../assets/figma/settings/chevron.svg'),
  avatar24: require('../../assets/figma/settings/avatar-24.png'),
  search: require('../../assets/figma/settings/search.svg'),
};

export const settingsIcons = {
  shieldCheck: require('../../assets/figma/settings/shield-check.svg'),
  keyRound: require('../../assets/figma/settings/key-round.svg'),
  lockKeyhole: require('../../assets/figma/settings/lock-keyhole.svg'),
  smartphone: require('../../assets/figma/settings/smartphone.svg'),
  monitor: require('../../assets/figma/settings/monitor.svg'),
};

export const C = {
  primary: '#000000',
  secondary: '#595959',
  border: '#D9D9D9',
  action: '#5F03FF',
  ghost: '#F2EEFD',
  plum: '#200E32',
};

type PageProps = {
  title: string;
  section: string;
  account?: string;
  note?: string;
  children: React.ReactNode;
};

/** Header (gradient #E4E4E4 → white, 40 top + 88 row), divider, scrolling content, footer note. */
export function SettingsPage({ title, section, account = 'John Doe', note, children }: PageProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const top = Math.max(insets.top, fx(40));
  return (
    <View style={s.root}>
      <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />
      <LinearGradient colors={['#E4E4E4', '#FFFFFF']} style={{ paddingTop: top }}>
        <View style={s.navRow}>
          <TouchableOpacity accessibilityLabel="Back" onPress={() => router.back()} hitSlop={6}>
            <Image source={A.back} style={s.navBtn} />
          </TouchableOpacity>
          <Text style={s.navTitle} numberOfLines={1}>
            {title}
          </Text>
          <View style={s.navBtn} />
        </View>
      </LinearGradient>
      <Image source={A.headerDivider} style={s.headerDivider} contentFit="fill" />
      <ScrollView
        style={s.flex}
        contentContainerStyle={[s.scroll, { paddingBottom: insets.bottom }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.content}>
          <View style={s.context}>
            <Text style={s.contextLabel}>{section}</Text>
            <View style={s.account}>
              <Image source={A.avatar24} style={s.avatar24} />
              <Text style={s.accountName}>{account}</Text>
            </View>
          </View>
          {children}
        </View>
        {note ? (
          <View style={s.note}>
            <SectionDivider />
            <Text style={s.noteText}>{note}</Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

export function Intro({ heading, text }: { heading: string; text: string }) {
  return (
    <View style={{ gap: fx(6) }}>
      <Text style={s.h18}>{heading}</Text>
      <Text style={s.body14}>{text}</Text>
    </View>
  );
}

export function Group({ heading, children }: { heading?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: fx(4) }}>
      {heading ? <Text style={s.groupHeading}>{heading}</Text> : null}
      {children}
    </View>
  );
}

export function SectionDivider() {
  return <Image source={A.sectionDivider} style={s.sectionDivider} contentFit="fill" />;
}

type RowProps = {
  icon?: number;
  label: string;
  detail?: string;
  value?: string;
  chevron?: boolean;
  toggle?: { value: boolean; onChange: (v: boolean) => void };
  right?: React.ReactNode;
  onPress?: () => void;
};

/** Setting row: min 64 high, 10 vertical padding, 12 gap, 22px icon, 14/12 text, value + 18px chevron or switch. */
export function Row({ icon, label, detail, value, chevron, toggle, right, onPress }: RowProps) {
  const press = toggle ? () => toggle.onChange(!toggle.value) : onPress;
  return (
    <Pressable onPress={press} style={({ pressed }) => [s.row, pressed && press ? { opacity: 0.6 } : null]}>
      {icon ? <Image source={icon} style={s.icon22} contentFit="contain" /> : null}
      <View style={s.rowText}>
        <Text style={s.rowLabel}>{label}</Text>
        {detail ? <Text style={s.rowDetail}>{detail}</Text> : null}
      </View>
      {right ? (
        right
      ) : toggle ? (
        <Switch value={toggle.value} onChange={toggle.onChange} />
      ) : value || chevron ? (
        <View style={s.value}>
          {value ? <Text style={s.rowDetail}>{value}</Text> : null}
          {chevron ? <Image source={A.chevron} style={s.chevron} contentFit="contain" /> : null}
        </View>
      ) : null}
    </Pressable>
  );
}

/** 52×26 switch: track radius 15.5 (#5F03FF on, #D9D9D9 off), white 27.6×22.6 knob, radius 13. */
export function Switch({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  const anim = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: value ? 1 : 0, duration: 160, useNativeDriver: false }).start();
  }, [value, anim]);
  const travel = fx(52 - 1.58 * 2 - 27.58);
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: value }} onPress={() => onChange(!value)} hitSlop={8}>
      <Animated.View
        style={[s.track, { backgroundColor: anim.interpolate({ inputRange: [0, 1], outputRange: [C.border, C.action] }) }]}
      >
        <Animated.View style={[s.knob, { transform: [{ translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [0, travel] }) }] }]} />
      </Animated.View>
    </Pressable>
  );
}

export function InfoCard({ icon, title, text }: { icon: number; title: string; text: string }) {
  return (
    <View style={s.card}>
      <Image source={icon} style={s.icon22} contentFit="contain" />
      <View style={{ flex: 1, gap: fx(4) }}>
        <Text style={[s.cardText, { fontFamily: infliqFonts.bold, color: C.plum }]}>{title}</Text>
        <Text style={[s.cardText, { color: C.secondary }]}>{text}</Text>
      </View>
    </View>
  );
}

export function PrimaryButton({ label, onPress }: { label: string; onPress?: () => void }) {
  return (
    <TouchableOpacity activeOpacity={0.88} onPress={onPress} style={s.button}>
      <Text style={s.buttonText}>{label}</Text>
    </TouchableOpacity>
  );
}

/** Labelled 48px input, radius 15, border #D9D9D9; optional helper line below. */
export function Field({ label, helper, ...input }: TextInputProps & { label: string; helper?: string }) {
  return (
    <View style={{ gap: fx(7) }}>
      <Text style={s.rowDetail}>{label}</Text>
      <View style={s.field}>
        <TextInput placeholderTextColor={C.secondary} style={s.fieldInput} {...input} />
      </View>
      {helper ? <Text style={s.rowDetail}>{helper}</Text> : null}
    </View>
  );
}

/** 48px search box, #EFEFEF, radius 15, 20px icon, 14px #667085 placeholder. */
export function SearchBox(props: TextInputProps) {
  return (
    <View style={s.search}>
      <Image source={A.search} style={{ width: fx(20), height: fx(20) }} contentFit="contain" />
      <TextInput placeholderTextColor="#667085" style={s.searchInput} autoCorrect={false} {...props} />
    </View>
  );
}

/** Light-grey box, radius 15, 16 padding (text-size preview). */
export function SubtleBox({ children }: { children: React.ReactNode }) {
  return <View style={s.subtle}>{children}</View>;
}

/** Local on/off state for a list of switches, keyed by name. */
export function useToggles(initial: Record<string, boolean>) {
  const [state, setState] = useState(initial);
  const t = (key: string) => ({ value: !!state[key], onChange: (v: boolean) => setState((p) => ({ ...p, [key]: v })) });
  return t;
}

export const settingsStyles = StyleSheet.create({
  h18: { fontFamily: infliqFonts.bold, fontSize: fx(18), lineHeight: fx(24), color: C.primary },
  body14: { fontFamily: infliqFonts.regular, fontSize: fx(14), lineHeight: fx(24), color: C.secondary },
  label12: { fontFamily: infliqFonts.medium, fontSize: fx(12), lineHeight: fx(16), color: C.secondary },
});

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  flex: { flex: 1 },
  navRow: { height: fx(88), flexDirection: 'row', alignItems: 'center', gap: fx(16), paddingHorizontal: fx(24) },
  navBtn: { width: fx(48), height: fx(48) },
  navTitle: { flex: 1, textAlign: 'center', fontFamily: infliqFonts.bold, fontSize: fx(18), color: C.primary },
  headerDivider: { width: '100%', height: 1 },
  scroll: { flexGrow: 1, justifyContent: 'space-between' },
  content: { paddingTop: fx(20), paddingBottom: fx(24), paddingHorizontal: fx(24), gap: fx(20) },
  context: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  contextLabel: { fontFamily: infliqFonts.medium, fontSize: fx(12), lineHeight: fx(16), color: C.secondary },
  account: { flexDirection: 'row', alignItems: 'center', gap: fx(8) },
  avatar24: { width: fx(24), height: fx(24), borderRadius: fx(12) },
  accountName: { fontFamily: infliqFonts.medium, fontSize: fx(12), lineHeight: fx(16), color: C.primary },
  h18: { fontFamily: infliqFonts.bold, fontSize: fx(18), lineHeight: fx(24), color: C.primary },
  body14: { fontFamily: infliqFonts.regular, fontSize: fx(14), lineHeight: fx(24), color: C.secondary },
  groupHeading: { fontFamily: infliqFonts.bold, fontSize: fx(14), lineHeight: fx(24), color: C.primary },
  sectionDivider: { width: '100%', height: 1 },
  row: { minHeight: fx(64), paddingVertical: fx(10), flexDirection: 'row', alignItems: 'center', gap: fx(12) },
  icon22: { width: fx(22), height: fx(22) },
  rowText: { flex: 1, gap: fx(2) },
  rowLabel: { fontFamily: infliqFonts.regular, fontSize: fx(14), lineHeight: fx(24), color: C.primary },
  rowDetail: { fontFamily: infliqFonts.medium, fontSize: fx(12), lineHeight: fx(16), color: C.secondary },
  value: { flexDirection: 'row', alignItems: 'center', gap: fx(4) },
  chevron: { width: fx(18), height: fx(18) },
  track: { width: fx(52), height: fx(26), borderRadius: fx(15.5), justifyContent: 'center' },
  knob: { position: 'absolute', left: fx(1.58), width: fx(27.58), height: fx(22.65), borderRadius: fx(13), backgroundColor: '#FFFFFF' },
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: fx(12), padding: fx(16), borderRadius: fx(15), backgroundColor: C.ghost },
  cardText: { fontFamily: infliqFonts.regular, fontSize: fx(14), lineHeight: fx(24) },
  button: { height: fx(55), borderRadius: fx(10), backgroundColor: C.action, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: infliqFonts.medium, fontSize: fx(16), lineHeight: fx(24), color: '#FFFFFF' },
  field: { height: fx(48), borderWidth: 1, borderColor: C.border, borderRadius: fx(15), paddingHorizontal: fx(14), justifyContent: 'center' },
  fieldInput: { fontFamily: infliqFonts.regular, fontSize: fx(14), color: C.primary, paddingVertical: 0 },
  search: { height: fx(48), borderRadius: fx(15), backgroundColor: '#EFEFEF', flexDirection: 'row', alignItems: 'center', gap: fx(10), paddingHorizontal: fx(14) },
  searchInput: { flex: 1, fontFamily: infliqFonts.regular, fontSize: fx(14), color: C.primary, paddingVertical: 0 },
  subtle: { padding: fx(16), borderRadius: fx(15), backgroundColor: '#EFEFEF', gap: fx(6) },
  note: { paddingTop: fx(16), paddingBottom: fx(28), paddingHorizontal: fx(24), gap: fx(14) },
  noteText: { fontFamily: infliqFonts.regular, fontSize: fx(12), lineHeight: fx(24), color: C.secondary, textAlign: 'center' },
});

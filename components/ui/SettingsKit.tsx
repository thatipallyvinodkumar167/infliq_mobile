// Modern social-media SettingsKit shared across all INFLIQ settings sub-pages.
import { tr } from '../../i18n/app';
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
import { useRouter } from 'expo-router';
import { Search } from 'lucide-react-native';
import { ChevronLeft, ChevronRight, rtl } from './arrows';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fx, infliqFonts, useTheme } from '../../theme';

export const settingsIcons = {
  shieldCheck: require('../../assets/figma/settings/shield-check.svg'),
  keyRound: require('../../assets/figma/settings/key-round.svg'),
  lockKeyhole: require('../../assets/figma/settings/lock-keyhole.svg'),
  smartphone: require('../../assets/figma/settings/smartphone.svg'),
  monitor: require('../../assets/figma/settings/monitor.svg'),
};

export const C = {
  primary: '#101828',
  secondary: '#667085',
  border: '#E4E7EC',
  action: '#5F03FF',
  ghost: '#F4EBFF',
  plum: '#200E32',
};

type PageProps = {
  title: string;
  section?: string;
  account?: string | null;
  note?: string;
  children: React.ReactNode;
};

function useSettingsPalette() {
  const { theme } = useTheme();
  const isDark = theme.isDark;
  return {
    isDark,
    bg: isDark ? '#0B0F19' : '#F7F8FC',
    card: isDark ? '#131926' : '#FFFFFF',
    subtle: isDark ? '#1A2232' : '#F2F4F7',
    inputBg: isDark ? '#101622' : '#F9FAFB',
    border: isDark ? '#1F2937' : '#EAECF0',
    divider: isDark ? '#1F2937' : '#F2F4F7',
    text: isDark ? '#F9FAFB' : '#101828',
    muted: isDark ? '#98A2B3' : '#667085',
    pillBg: isDark ? '#251D3D' : '#F4EBFF',
    pillText: isDark ? '#D6BBFB' : '#5F03FF',
    backBg: isDark ? '#1A2232' : '#FFFFFF',
  };
}

export function SettingsPage({ title, section, note, children }: PageProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const pal = useSettingsPalette();

  return (
    <View style={[s.root, { backgroundColor: pal.bg }]}>
      <StatusBar barStyle={pal.isDark ? 'light-content' : 'dark-content'} />
      <View
        style={[
          s.header,
          {
            paddingTop: Math.max(insets.top + fx(8), fx(16)),
            backgroundColor: pal.bg,
            borderBottomColor: pal.border,
          },
        ]}
      >
        <TouchableOpacity
          accessibilityLabel="Back"
          onPress={() => router.back()}
          hitSlop={8}
          style={[s.backBtn, { backgroundColor: pal.backBg, borderColor: pal.border }]}
        >
          <ChevronLeft size={fx(21)} color={pal.text} />
        </TouchableOpacity>
        <Text style={[s.navTitle, { color: pal.text }]} numberOfLines={1}>
          {title}
        </Text>
        <View style={{ width: fx(40) }} />
      </View>

      <ScrollView
        style={s.flex}
        contentContainerStyle={[s.scroll, { paddingBottom: insets.bottom + fx(28) }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.content}>
          {section ? (
            <View style={s.context}>
              <View style={[s.sectionPill, { backgroundColor: pal.pillBg }]}>
                <Text style={[s.sectionPillText, { color: pal.pillText }]}>{section.toUpperCase()}</Text>
              </View>
            </View>
          ) : null}
          {children}
        </View>
        {note ? (
          <View style={s.note}>
            <SectionDivider />
            <Text style={[s.noteText, { color: pal.muted }]}>{note}</Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

export function Intro({ heading, text }: { heading: string; text: string }) {
  const pal = useSettingsPalette();
  return (
    <View style={{ gap: fx(4) }}>
      <Text style={[s.h18, { color: pal.text }]}>{heading}</Text>
      <Text style={[s.body14, { color: pal.muted }]}>{text}</Text>
    </View>
  );
}

export function Group({ heading, children }: { heading?: string; children: React.ReactNode }) {
  const pal = useSettingsPalette();
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={{ gap: fx(8) }}>
      {heading ? <Text style={[s.groupHeading, { color: pal.muted }]}>{heading.toUpperCase()}</Text> : null}
      <View style={[s.groupCard, { backgroundColor: pal.card, borderColor: pal.border }]}>
        {items.map((child, idx) => (
          <React.Fragment key={idx}>
            {child}
            {idx < items.length - 1 ? <View style={[s.rowDivider, { backgroundColor: pal.divider }]} /> : null}
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

export function SectionDivider() {
  const pal = useSettingsPalette();
  return <View style={[s.sectionDivider, { backgroundColor: pal.border }]} />;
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

export function Row({ icon, label, detail, value, chevron, toggle, right, onPress }: RowProps) {
  const pal = useSettingsPalette();
  const press = toggle ? () => toggle.onChange(!toggle.value) : onPress;
  return (
    <Pressable
      onPress={press}
      style={({ pressed }) => [
        s.row,
        pressed && press ? { backgroundColor: pal.isDark ? '#1E2634' : '#F9FAFB' } : null,
      ]}
    >
      {icon ? (
        <View style={[s.iconBadge, { backgroundColor: pal.pillBg }]}>
          <Image source={icon} style={s.icon20} contentFit="contain" />
        </View>
      ) : null}
      <View style={s.rowText}>
        <Text style={[s.rowLabel, { color: pal.text }]}>{label}</Text>
        {detail ? <Text style={[s.rowDetail, { color: pal.muted }]}>{detail}</Text> : null}
      </View>
      {right ? (
        right
      ) : toggle ? (
        <Switch value={toggle.value} onChange={toggle.onChange} />
      ) : value || chevron ? (
        <View style={s.value}>
          {value ? <Text style={[s.rowValue, { color: pal.muted }]}>{typeof value === 'string' ? tr(value) : value}</Text> : null}
          {chevron ? <ChevronRight size={fx(18)} color={pal.muted} /> : null}
        </View>
      ) : null}
    </Pressable>
  );
}

export function Switch({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  const anim = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: value ? 1 : 0, duration: 160, useNativeDriver: false }).start();
  }, [value, anim]);
  const travel = fx(48 - 2 * 2 - 22);
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: value }} onPress={() => onChange(!value)} hitSlop={8}>
      <Animated.View
        style={[s.track, { backgroundColor: anim.interpolate({ inputRange: [0, 1], outputRange: ['#D0D5DD', C.action] }) }]}
      >
        <Animated.View style={[s.knob, { transform: [{ translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [0, rtl ? -travel : travel] }) }] }]} />
      </Animated.View>
    </Pressable>
  );
}

export function InfoCard({ icon, title, text }: { icon: number; title: string; text: string }) {
  const pal = useSettingsPalette();
  return (
    <View style={[s.card, { backgroundColor: pal.pillBg, borderColor: pal.isDark ? '#3B2D66' : '#E9D7FE' }]}>
      <View style={[s.iconBadge, { backgroundColor: pal.isDark ? '#1A2232' : '#FFFFFF' }]}>
        <Image source={icon} style={s.icon20} contentFit="contain" />
      </View>
      <View style={{ flex: 1, gap: fx(2) }}>
        <Text style={[s.cardTitle, { color: pal.text }]}>{title}</Text>
        <Text style={[s.cardText, { color: pal.muted }]}>{text}</Text>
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

export function Field({ label, helper, ...input }: TextInputProps & { label: string; helper?: string }) {
  const pal = useSettingsPalette();
  return (
    <View style={{ gap: fx(6) }}>
      <Text style={[s.fieldLabel, { color: pal.text }]}>{label}</Text>
      <View style={[s.field, { backgroundColor: pal.inputBg, borderColor: pal.border }]}>
        <TextInput placeholderTextColor={pal.muted} style={[s.fieldInput, { color: pal.text }]} {...input} />
      </View>
      {helper ? <Text style={[s.rowDetail, { color: pal.muted }]}>{helper}</Text> : null}
    </View>
  );
}

export function SearchBox(props: TextInputProps) {
  const pal = useSettingsPalette();
  return (
    <View style={[s.search, { backgroundColor: pal.subtle, borderColor: pal.border }]}>
      <Search size={fx(18)} color={pal.muted} />
      <TextInput placeholderTextColor={pal.muted} style={[s.searchInput, { color: pal.text }]} autoCorrect={false} {...props} />
    </View>
  );
}

export function SubtleBox({ children }: { children: React.ReactNode }) {
  const pal = useSettingsPalette();
  return <View style={[s.subtle, { backgroundColor: pal.subtle, borderColor: pal.border }]}>{children}</View>;
}

export function useToggles(initial: Record<string, boolean>) {
  const [state, setState] = useState(initial);
  const t = (key: string) => ({ value: !!state[key], onChange: (v: boolean) => setState((p) => ({ ...p, [key]: v })) });
  return t;
}

export const settingsStyles = StyleSheet.create({
  h18: { fontFamily: infliqFonts.bold, fontSize: fx(18), lineHeight: fx(24), color: C.primary },
  body14: { fontFamily: infliqFonts.regular, fontSize: fx(14), lineHeight: fx(21), color: C.secondary },
  label12: { fontFamily: infliqFonts.medium, fontSize: fx(12), lineHeight: fx(16), color: C.secondary },
});

const s = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: fx(16),
    paddingBottom: fx(12),
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: fx(40),
    height: fx(40),
    borderRadius: fx(20),
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: {
    flex: 1,
    textAlign: 'center',
    fontFamily: infliqFonts.bold,
    fontSize: fx(17),
    paddingHorizontal: fx(8),
  },
  scroll: { flexGrow: 1, justifyContent: 'space-between' },
  content: { paddingTop: fx(16), paddingBottom: fx(20), paddingHorizontal: fx(16), gap: fx(16) },
  context: { flexDirection: 'row', alignItems: 'center' },
  sectionPill: { paddingHorizontal: fx(10), paddingVertical: fx(4), borderRadius: fx(999) },
  sectionPillText: { fontFamily: infliqFonts.bold, fontSize: fx(10.5), letterSpacing: 0.7 },
  h18: { fontFamily: infliqFonts.bold, fontSize: fx(18), lineHeight: fx(24) },
  body14: { fontFamily: infliqFonts.regular, fontSize: fx(13.5), lineHeight: fx(20) },
  groupHeading: { fontFamily: infliqFonts.bold, fontSize: fx(11.5), letterSpacing: 0.7, paddingHorizontal: fx(4) },
  groupCard: {
    borderRadius: fx(18),
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#101828',
    shadowOpacity: 0.03,
    shadowRadius: fx(6),
    shadowOffset: { width: 0, height: fx(2) },
    elevation: 1,
  },
  rowDivider: { height: StyleSheet.hairlineWidth, marginLeft: fx(16) },
  sectionDivider: { width: '100%', height: StyleSheet.hairlineWidth },
  row: {
    minHeight: fx(58),
    paddingVertical: fx(12),
    paddingHorizontal: fx(14),
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(12),
  },
  iconBadge: {
    width: fx(36),
    height: fx(36),
    borderRadius: fx(10),
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon20: { width: fx(19), height: fx(19) },
  rowText: { flex: 1, gap: fx(2) },
  rowLabel: { fontFamily: infliqFonts.semiBold, fontSize: fx(14.5), lineHeight: fx(20) },
  rowDetail: { fontFamily: infliqFonts.regular, fontSize: fx(12), lineHeight: fx(17) },
  rowValue: { fontFamily: infliqFonts.medium, fontSize: fx(13) },
  value: { flexDirection: 'row', alignItems: 'center', gap: fx(4) },
  track: { width: fx(48), height: fx(26), borderRadius: fx(13), justifyContent: 'center' },
  knob: {
    position: 'absolute',
    left: fx(2),
    width: fx(22),
    height: fx(22),
    borderRadius: fx(11),
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: fx(12),
    padding: fx(14),
    borderRadius: fx(16),
    borderWidth: 1,
  },
  cardTitle: { fontFamily: infliqFonts.bold, fontSize: fx(14), lineHeight: fx(20) },
  cardText: { fontFamily: infliqFonts.regular, fontSize: fx(13), lineHeight: fx(19) },
  button: {
    height: fx(50),
    borderRadius: fx(14),
    backgroundColor: C.action,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#5F03FF',
    shadowOpacity: 0.22,
    shadowRadius: fx(8),
    shadowOffset: { width: 0, height: fx(3) },
    elevation: 3,
  },
  buttonText: { fontFamily: infliqFonts.bold, fontSize: fx(15), color: '#FFFFFF' },
  fieldLabel: { fontFamily: infliqFonts.semiBold, fontSize: fx(12.5), paddingHorizontal: fx(2) },
  field: {
    height: fx(48),
    borderWidth: 1,
    borderRadius: fx(14),
    paddingHorizontal: fx(14),
    justifyContent: 'center',
  },
  fieldInput: { fontFamily: infliqFonts.regular, fontSize: fx(14.5), paddingVertical: 0 },
  search: {
    height: fx(44),
    borderRadius: fx(14),
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(10),
    paddingHorizontal: fx(14),
  },
  searchInput: { flex: 1, fontFamily: infliqFonts.regular, fontSize: fx(14), paddingVertical: 0 },
  subtle: { padding: fx(16), borderRadius: fx(16), borderWidth: 1, gap: fx(6) },
  note: { paddingTop: fx(12), paddingBottom: fx(20), paddingHorizontal: fx(16), gap: fx(12) },
  noteText: { fontFamily: infliqFonts.regular, fontSize: fx(12), lineHeight: fx(18), textAlign: 'center' },
});

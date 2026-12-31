import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, Moon, Sun } from 'lucide-react-native';
import { showInfliqToast } from '../../components/ui/InfliqToast';
import { SettingsPage } from '../../components/ui/SettingsKit';
import { fx, infliqFonts, useTheme } from '../../theme';

export default function AppearanceScreen() {
  const { theme, setMode } = useTheme();
  const isDark = theme.isDark;

  const textPrimary = isDark ? theme.colors.textPrimary : '#101828';
  const textSecondary = isDark ? theme.colors.textSecondary : '#667085';
  const cardBg = isDark ? theme.colors.surfaceCard : '#FFFFFF';
  const borderCol = isDark ? theme.colors.borderDefault : '#EAECF0';

  const selectTheme = (next: 'light' | 'dark') => {
    if ((next === 'dark') === isDark) return;
    setMode(next);
    showInfliqToast({
      title: next === 'dark' ? 'Dark Mode Enabled' : 'Light Mode Enabled',
      message: `INFLIQ switched to ${next === 'dark' ? 'Dark' : 'Light'} Mode.`,
      kind: 'info',
    });
  };

  return (
    <SettingsPage title="Appearance">
      <Text style={[styles.subtitle, { color: textSecondary }]}>
        Choose Light Mode or Dark Mode for your INFLIQ experience. Your preference is saved automatically.
      </Text>

      <View style={styles.optionsList}>
        {/* Option 1: Light Mode */}
        <Pressable
          onPress={() => selectTheme('light')}
          accessibilityRole="radio"
          accessibilityState={{ selected: !isDark }}
          style={[
            styles.optionCard,
            {
              backgroundColor: !isDark ? 'rgba(95, 3, 255, 0.06)' : cardBg,
              borderColor: !isDark ? '#5F03FF' : borderCol,
            },
          ]}
        >
          <View
            style={[
              styles.iconWrap,
              { backgroundColor: !isDark ? '#5F03FF' : theme.colors.surfaceElevated },
            ]}
          >
            <Sun size={fx(22)} color={!isDark ? '#FFFFFF' : '#FDB022'} />
          </View>
          <View style={styles.optionBody}>
            <Text style={[styles.optionTitle, { color: textPrimary }]}>Light Mode</Text>
            <Text style={[styles.optionDesc, { color: textSecondary }]}>
              Clean bright interface for daytime viewing.
            </Text>
          </View>
          <View style={[styles.radioOuter, { borderColor: !isDark ? '#5F03FF' : '#9CA3AF' }]}>
            {!isDark ? <View style={styles.radioInner} /> : null}
          </View>
        </Pressable>

        {/* Option 2: Dark Mode */}
        <Pressable
          onPress={() => selectTheme('dark')}
          accessibilityRole="radio"
          accessibilityState={{ selected: isDark }}
          style={[
            styles.optionCard,
            {
              backgroundColor: isDark ? 'rgba(95, 3, 255, 0.16)' : cardBg,
              borderColor: isDark ? '#5F03FF' : borderCol,
            },
          ]}
        >
          <View
            style={[
              styles.iconWrap,
              { backgroundColor: isDark ? '#5F03FF' : '#F3F4F6' },
            ]}
          >
            <Moon size={fx(22)} color={isDark ? '#FFFFFF' : '#101828'} />
          </View>
          <View style={styles.optionBody}>
            <Text style={[styles.optionTitle, { color: textPrimary }]}>Dark Mode</Text>
            <Text style={[styles.optionDesc, { color: textSecondary }]}>
              Deep navy dark theme comfortable in low light.
            </Text>
          </View>
          <View style={[styles.radioOuter, { borderColor: isDark ? '#5F03FF' : '#9CA3AF' }]}>
            {isDark ? <View style={styles.radioInner} /> : null}
          </View>
        </Pressable>

        <View
          style={[
            styles.statusPill,
            {
              backgroundColor: isDark ? theme.colors.surfaceElevated : '#F8F9FB',
              borderColor: borderCol,
            },
          ]}
        >
          <CheckCircle2 size={fx(16)} color="#5F03FF" />
          <Text style={[styles.statusText, { color: textPrimary }]}>
            Current Theme: {isDark ? 'Dark Mode' : 'Light Mode'}
          </Text>
        </View>
      </View>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  subtitle: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(13.5),
    lineHeight: fx(20),
    marginBottom: fx(18),
  },
  optionsList: {
    gap: fx(14),
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(14),
    padding: fx(16),
    borderRadius: fx(18),
    borderWidth: 1.5,
  },
  iconWrap: {
    width: fx(46),
    height: fx(46),
    borderRadius: fx(14),
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionBody: {
    flex: 1,
    gap: fx(4),
  },
  optionTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(16),
  },
  optionDesc: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(12.5),
    lineHeight: fx(18),
  },
  radioOuter: {
    width: fx(22),
    height: fx(22),
    borderRadius: fx(11),
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: fx(11),
    height: fx(11),
    borderRadius: fx(5.5),
    backgroundColor: '#5F03FF',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(8),
    paddingHorizontal: fx(14),
    paddingVertical: fx(12),
    borderRadius: fx(14),
    borderWidth: 1,
    marginTop: fx(4),
  },
  statusText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(13),
  },
});

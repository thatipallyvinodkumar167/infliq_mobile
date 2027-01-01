import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Bell, BellOff, CheckCircle2 } from 'lucide-react-native';
import { LoadError } from '../../components/ui/LoadError';
import { showInfliqToast } from '../../components/ui/InfliqToast';
import { SettingsPage } from '../../components/ui/SettingsKit';
import { usersV2Api } from '../../services/infliqApi';
import { fx, infliqFonts, useTheme } from '../../theme';

const DND_STORAGE_KEY = 'infliq_dnd_mode_enabled';

export default function DndModeScreen() {
  const { theme } = useTheme();
  const [dndEnabled, setDndEnabled] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const textPrimary = theme.isDark ? theme.colors.textPrimary : '#101828';
  const textSecondary = theme.isDark ? theme.colors.textSecondary : '#667085';
  const cardBg = theme.isDark ? theme.colors.surfaceCard : '#FFFFFF';
  const borderCol = theme.isDark ? theme.colors.borderDefault : '#EAECF0';

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(DND_STORAGE_KEY)
      .then((cached) => {
        if (mounted && cached !== null) setDndEnabled(cached === 'true');
      })
      .catch(() => {});

    setLoading(true);
    setLoadError(null);
    usersV2Api
      .getPreferences()
      .then((res: any) => {
        if (!mounted) return;
        const n = res?.preferences?.notifications ?? res?.notifications;
        if (n && typeof n.pauseAll === 'boolean') {
          setDndEnabled(n.pauseAll);
          AsyncStorage.setItem(DND_STORAGE_KEY, String(n.pauseAll)).catch(() => {});
        }
      })
      .catch((error: unknown) => {
        if (mounted) setLoadError(error);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [reloadKey]);

  const selectMode = async (next: boolean) => {
    if (saving || next === dndEnabled) return;
    const prev = dndEnabled;
    setDndEnabled(next);
    setSaving(true);
    try {
      await usersV2Api.updateNotificationPreferences({ pauseAll: next });
      await AsyncStorage.setItem(DND_STORAGE_KEY, String(next)).catch(() => {});
      showInfliqToast({
        title: next ? 'ON DND Mode' : 'OFF DND Mode',
        message: next
          ? 'Push alerts and sounds are muted. Notifications remain in your inbox.'
          : 'Normal notification delivery has resumed.',
        kind: 'info',
      });
    } catch (err: any) {
      setDndEnabled(prev);
      showInfliqToast({
        title: 'Save Failed',
        message: err?.message || 'Unable to update DND Mode.',
        kind: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsPage title="Do Not Disturb Mode">
      <Text style={[styles.subtitle, { color: textSecondary }]}>
        Manage your notification preferences. When DND Mode is ON, sounds and push alerts are muted while all notifications stay saved in your Notifications inbox.
      </Text>

      {loadError ? <LoadError compact error={loadError} onRetry={() => setReloadKey((k) => k + 1)} /> : null}

      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="small" color="#5F03FF" />
        </View>
      ) : (
        <View style={styles.optionsList}>
          {/* Option 1: ON DND Mode */}
          <Pressable
            disabled={saving}
            onPress={() => selectMode(true)}
            accessibilityRole="radio"
            accessibilityState={{ selected: dndEnabled }}
            style={[
              styles.optionCard,
              {
                backgroundColor: dndEnabled
                  ? theme.isDark
                    ? 'rgba(95, 3, 255, 0.16)'
                    : 'rgba(95, 3, 255, 0.06)'
                  : cardBg,
                borderColor: dndEnabled ? '#5F03FF' : borderCol,
              },
            ]}
          >
            <View
              style={[
                styles.iconWrap,
                { backgroundColor: dndEnabled ? '#5F03FF' : theme.isDark ? theme.colors.surfaceElevated : '#F3F4F6' },
              ]}
            >
              <BellOff size={fx(22)} color={dndEnabled ? '#FFFFFF' : textSecondary} />
            </View>
            <View style={styles.optionBody}>
              <Text style={[styles.optionTitle, { color: textPrimary }]}>ON DND Mode</Text>
              <Text style={[styles.optionDesc, { color: textSecondary }]}>
                Suppress notification sounds, vibration, and push alerts. Likes, comments, and follows still appear in Notifications.
              </Text>
            </View>
            <View style={[styles.radioOuter, { borderColor: dndEnabled ? '#5F03FF' : '#9CA3AF' }]}>
              {dndEnabled ? <View style={styles.radioInner} /> : null}
            </View>
          </Pressable>

          {/* Option 2: OFF DND Mode */}
          <Pressable
            disabled={saving}
            onPress={() => selectMode(false)}
            accessibilityRole="radio"
            accessibilityState={{ selected: !dndEnabled }}
            style={[
              styles.optionCard,
              {
                backgroundColor: !dndEnabled
                  ? theme.isDark
                    ? 'rgba(95, 3, 255, 0.16)'
                    : 'rgba(95, 3, 255, 0.06)'
                  : cardBg,
                borderColor: !dndEnabled ? '#5F03FF' : borderCol,
              },
            ]}
          >
            <View
              style={[
                styles.iconWrap,
                { backgroundColor: !dndEnabled ? '#5F03FF' : theme.isDark ? theme.colors.surfaceElevated : '#F3F4F6' },
              ]}
            >
              <Bell size={fx(22)} color={!dndEnabled ? '#FFFFFF' : textSecondary} />
            </View>
            <View style={styles.optionBody}>
              <Text style={[styles.optionTitle, { color: textPrimary }]}>OFF DND Mode</Text>
              <Text style={[styles.optionDesc, { color: textSecondary }]}>
                Resume normal notification delivery, sounds, and alerts.
              </Text>
            </View>
            <View style={[styles.radioOuter, { borderColor: !dndEnabled ? '#5F03FF' : '#9CA3AF' }]}>
              {!dndEnabled ? <View style={styles.radioInner} /> : null}
            </View>
          </Pressable>

          <View
            style={[
              styles.statusPill,
              {
                backgroundColor: theme.isDark ? theme.colors.surfaceElevated : '#F8F9FB',
                borderColor: borderCol,
              },
            ]}
          >
            <CheckCircle2 size={fx(16)} color="#5F03FF" />
            <Text style={[styles.statusText, { color: textPrimary }]}>
              Current Status: {dndEnabled ? 'DND Mode is ON' : 'DND Mode is OFF'}
            </Text>
          </View>
        </View>
      )}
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
  loader: {
    paddingVertical: fx(48),
    alignItems: 'center',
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

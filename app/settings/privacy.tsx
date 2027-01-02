import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Calendar, Download, FileText, Lock, ShieldCheck, Users } from 'lucide-react-native';
import { ChevronLeft, ChevronRight } from '../../components/ui/arrows';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { contentV2Api } from '../../services/infliqApi';
import {
  getCachedPolicy,
  getCachedSettingsBundle,
  loadSettingsBundle,
  type SettingsPolicy,
} from '../../services/content/settingsContentCache';
import { fx, infliqFonts, useTheme } from '../../theme';
import { tr } from '../../i18n/app';

export default function PrivacyPolicy() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const isDark = theme.isDark;

  const initialBundle = getCachedSettingsBundle();
  const initialPolicy = getCachedPolicy('privacy-policy');
  const [policy, setPolicy] = useState<SettingsPolicy | null>(initialPolicy);
  const [policies, setPolicies] = useState<SettingsPolicy[]>(initialBundle?.policies ?? []);
  const [loading, setLoading] = useState(!initialPolicy);
  const [error, setError] = useState<string | null>(null);

  const colors = useMemo(
    () => ({
      bg: isDark ? '#0B0F17' : '#F6F7FB',
      card: isDark ? '#151B26' : '#FFFFFF',
      border: isDark ? '#242C3A' : '#EAECF0',
      text: isDark ? '#F8FAFC' : '#101828',
      muted: isDark ? '#94A3B8' : '#667085',
      pillBg: isDark ? '#1C2432' : '#EEF0F5',
      divider: isDark ? '#202836' : '#F2F4F7',
    }),
    [isDark],
  );

  useEffect(() => {
    let active = true;
    loadSettingsBundle()
      .then((bundle) => {
        if (!active) return;
        if (bundle?.policies?.length) {
          setPolicies(bundle.policies);
          const match = bundle.policies.find((p) => p.slug === 'privacy-policy');
          if (match) {
            setPolicy(match);
            return;
          }
        }
        return Promise.all([
          contentV2Api.getPolicy('privacy-policy'),
          contentV2Api.getPolicies().catch(() => null),
        ]).then(([privRes, listRes]: [any, any]) => {
          if (!active) return;
          const p = privRes?.policy ?? (privRes?.title ? privRes : null);
          setPolicy(p);
          const list = Array.isArray(listRes?.policies) ? listRes.policies : Array.isArray(listRes) ? listRes : [];
          if (list.length > 0) setPolicies(list);
        });
      })
      .catch((err: any) => {
        if (active && !initialPolicy) {
          setError(err?.message || 'Unable to load Privacy Policy.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const paragraphs = useMemo(() => {
    if (!policy?.content) return [];
    return policy.content
      .split(/\n{2,}/)
      .map((s) => s.trim())
      .filter(Boolean);
  }, [policy?.content]);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top + fx(8), fx(16)),
            backgroundColor: colors.bg,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <Pressable
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={({ pressed }) => [
            styles.backBtn,
            { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <ChevronLeft size={fx(22)} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
          {policy?.title || 'Privacy Policy'}
        </Text>
        <View style={{ width: fx(40) }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: fx(16),
          paddingTop: fx(14),
          paddingBottom: insets.bottom + fx(32),
          gap: fx(16),
        }}
      >
        {loading && !policy ? (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, alignItems: 'center', paddingVertical: fx(40) }]}>
            <ActivityIndicator size="small" color="#5F03FF" />
          </View>
        ) : error && !policy ? (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.bodyText, { color: colors.muted }]}>{error}</Text>
          </View>
        ) : policy ? (
          <>
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, gap: fx(10) }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(12) }}>
                <View style={[styles.heroIcon, { backgroundColor: isDark ? 'rgba(37,99,235,0.2)' : '#EFF6FF' }]}>
                  <Lock size={fx(22)} color="#2563EB" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.heroTitle, { color: colors.text }]}>{policy.title}</Text>
                  {policy.subtitle ? (
                    <Text style={[styles.heroSub, { color: colors.muted }]}>{policy.subtitle}</Text>
                  ) : null}
                </View>
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: fx(8), marginTop: fx(2) }}>
                {policy.version ? (
                  <View style={[styles.metaPill, { backgroundColor: colors.pillBg }]}>
                    <ShieldCheck size={fx(13)} color="#2563EB" />
                    <Text style={[styles.metaText, { color: colors.text }]}>Version {policy.version}</Text>
                  </View>
                ) : null}
                {policy.effectiveDate ? (
                  <View style={[styles.metaPill, { backgroundColor: colors.pillBg }]}>
                    <Calendar size={fx(13)} color={colors.muted} />
                    <Text style={[styles.metaText, { color: colors.muted }]}>
                      Effective {new Date(policy.effectiveDate).toLocaleDateString()}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, gap: fx(12) }]}>
              {paragraphs.map((para, i) => (
                <Text key={i} style={[styles.bodyText, { color: colors.text }]}>
                  {para}
                </Text>
              ))}
            </View>
          </>
        ) : (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.bodyText, { color: colors.muted }]}>No privacy policy published yet.</Text>
          </View>
        )}

        {/* Quick Privacy Controls */}
        <View style={{ gap: fx(8) }}>
          <Text style={[styles.sectionTitle, { color: colors.muted }]}>Your Privacy Controls</Text>
          <View style={[styles.cardGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Pressable
              onPress={() => router.push('/settings/friends' as never)}
              style={({ pressed }) => [
                styles.row,
                { backgroundColor: pressed ? (isDark ? '#1E2634' : '#F9FAFB') : 'transparent' },
              ]}
            >
              <View style={[styles.rowIcon, { backgroundColor: isDark ? 'rgba(95,3,255,0.2)' : '#F3EEFF' }]}>
                <Users size={fx(17)} color="#5F03FF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>Account Privacy & Social</Text>
                <Text style={[styles.rowSub, { color: colors.muted }]}>Private account, tags, mentions & blocked</Text>
              </View>
              <ChevronRight size={fx(18)} color={colors.muted} />
            </Pressable>
            <View style={[styles.divider, { backgroundColor: colors.divider }]} />
            <Pressable
              onPress={() => router.push('/settings/tools' as never)}
              style={({ pressed }) => [
                styles.row,
                { backgroundColor: pressed ? (isDark ? '#1E2634' : '#F9FAFB') : 'transparent' },
              ]}
            >
              <View style={[styles.rowIcon, { backgroundColor: isDark ? 'rgba(16,185,129,0.2)' : '#ECFDF5' }]}>
                <Download size={fx(17)} color="#059669" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>Download Your Information</Text>
                <Text style={[styles.rowSub, { color: colors.muted }]}>Request an archive of your data</Text>
              </View>
              <ChevronRight size={fx(18)} color={colors.muted} />
            </Pressable>
          </View>
        </View>

        {policies.length > 0 ? (
          <View style={{ gap: fx(8) }}>
            <Text style={[styles.sectionTitle, { color: colors.muted }]}>Related Policies</Text>
            <View style={[styles.cardGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {policies.map((p, idx) => {
                const isLast = idx === policies.length - 1;
                return (
                  <React.Fragment key={p.id || p.slug}>
                    <Pressable
                      onPress={() => setPolicy(p)}
                      style={({ pressed }) => [
                        styles.row,
                        { backgroundColor: pressed ? (isDark ? '#1E2634' : '#F9FAFB') : 'transparent' },
                      ]}
                    >
                      <View style={[styles.rowIcon, { backgroundColor: colors.pillBg }]}>
                        <FileText size={fx(16)} color={colors.muted} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>
                          {tr(p.title)}
                        </Text>
                        {p.subtitle ? (
                          <Text style={[styles.rowSub, { color: colors.muted }]} numberOfLines={1}>
                            {tr(p.subtitle)}
                          </Text>
                        ) : null}
                      </View>
                      <ChevronRight size={fx(18)} color={colors.muted} />
                    </Pressable>
                    {!isLast ? <View style={[styles.divider, { backgroundColor: colors.divider }]} /> : null}
                  </React.Fragment>
                );
              })}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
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
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontFamily: infliqFonts.bold,
    fontSize: fx(17),
    paddingHorizontal: fx(8),
  },
  card: {
    padding: fx(16),
    borderRadius: fx(16),
    borderWidth: 1,
  },
  heroIcon: {
    width: fx(44),
    height: fx(44),
    borderRadius: fx(12),
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(17),
  },
  heroSub: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(13),
    marginTop: fx(2),
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(5),
    paddingHorizontal: fx(10),
    paddingVertical: fx(5),
    borderRadius: fx(14),
  },
  metaText: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(12),
  },
  bodyText: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(14.5),
    lineHeight: fx(23),
  },
  sectionTitle: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(12.5),
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingHorizontal: fx(4),
  },
  cardGroup: {
    borderRadius: fx(16),
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: fx(14),
    paddingVertical: fx(12),
    gap: fx(12),
  },
  rowIcon: {
    width: fx(34),
    height: fx(34),
    borderRadius: fx(10),
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(14.5),
  },
  rowSub: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(12),
    marginTop: fx(1),
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: fx(60),
  },
});

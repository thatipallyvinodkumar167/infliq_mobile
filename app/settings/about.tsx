import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { FileText, Globe, Mail, Sparkles } from 'lucide-react-native';
import { ChevronLeft, ChevronRight } from '../../components/ui/arrows';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { contentV2Api } from '../../services/infliqApi';
import {
  getCachedSettingsBundle,
  loadSettingsBundle,
  type SettingsAbout,
  type SettingsPolicy,
} from '../../services/content/settingsContentCache';
import { fx, infliqFonts, useTheme } from '../../theme';

const WORDMARK = require('../../assets/figma/settings/logo-wordmark.svg');

export default function About() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const isDark = theme.isDark;

  const cached = getCachedSettingsBundle();
  const [loading, setLoading] = useState(!cached?.about);
  const [error, setError] = useState<string | null>(null);
  const [about, setAbout] = useState<SettingsAbout | null>(cached?.about ?? null);
  const [policies, setPolicies] = useState<SettingsPolicy[]>(cached?.policies ?? []);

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
        if (bundle?.about) {
          setAbout(bundle.about);
          setPolicies(bundle.policies);
          return;
        }
        return contentV2Api.getAbout().then((res: any) => {
          if (!active) return;
          if (res?.about) setAbout(res.about);
          if (Array.isArray(res?.policies)) setPolicies(res.policies);
        });
      })
      .catch((err: any) => {
        if (active && !about) setError(err?.message || 'Unable to load About information.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const websiteUrl = about?.websiteUrl || '';
  const websiteHost = websiteUrl.replace(/^https?:\/\//, '');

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
        <Text style={[styles.headerTitle, { color: colors.text }]}>About INFLIQ</Text>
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
        {/* Brand Hero Card */}
        <View style={[styles.heroCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Image source={WORDMARK} style={{ width: fx(132), height: fx(34) }} contentFit="contain" />
          {about?.webVersion || about?.mobileVersion ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: fx(8), justifyContent: 'center' }}>
              {about?.webVersion ? (
                <View style={[styles.versionPill, { backgroundColor: colors.pillBg }]}>
                  <Text style={[styles.versionText, { color: colors.muted }]}>Platform {about.webVersion}</Text>
                </View>
              ) : null}
              {about?.mobileVersion ? (
                <View style={[styles.versionPill, { backgroundColor: isDark ? 'rgba(95,3,255,0.2)' : '#F3EEFF' }]}>
                  <Text style={[styles.versionText, { color: '#5F03FF' }]}>App v{about.mobileVersion}</Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {loading && !about ? (
            <ActivityIndicator size="small" color="#5F03FF" style={{ marginTop: fx(8) }} />
          ) : error && !about ? (
            <Text style={[styles.heroDesc, { color: colors.muted }]}>{error}</Text>
          ) : about ? (
            <>
              {about.headline ? <Text style={[styles.heroHeadline, { color: colors.text }]}>{about.headline}</Text> : null}
              {about.description ? <Text style={[styles.heroDesc, { color: colors.muted }]}>{about.description}</Text> : null}
            </>
          ) : null}
        </View>

        {/* Connect & Support Card */}
        <View style={{ gap: fx(8) }}>
          <Text style={[styles.sectionTitle, { color: colors.muted }]}>Platform & Contact</Text>
          <View style={[styles.cardGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Pressable
              onPress={() => router.push('/settings/tools' as never)}
              style={({ pressed }) => [
                styles.row,
                { backgroundColor: pressed ? (isDark ? '#1E2634' : '#F9FAFB') : 'transparent' },
              ]}
            >
              <View style={[styles.rowIcon, { backgroundColor: isDark ? 'rgba(95,3,255,0.2)' : '#F3EEFF' }]}>
                <Sparkles size={fx(17)} color="#5F03FF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>Tools & Updates</Text>
                <Text style={[styles.rowSub, { color: colors.muted }]}>Explore platform tools & data export</Text>
              </View>
              <ChevronRight size={fx(18)} color={colors.muted} />
            </Pressable>

            {about?.supportEmail ? (
              <>
                <View style={[styles.divider, { backgroundColor: colors.divider }]} />
                <Pressable
                  onPress={() => Linking.openURL(`mailto:${about.supportEmail}`)}
                  style={({ pressed }) => [
                    styles.row,
                    { backgroundColor: pressed ? (isDark ? '#1E2634' : '#F9FAFB') : 'transparent' },
                  ]}
                >
                  <View style={[styles.rowIcon, { backgroundColor: isDark ? 'rgba(225,29,72,0.2)' : '#FFF1F2' }]}>
                    <Mail size={fx(17)} color="#E11D48" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: colors.text }]}>Support Email</Text>
                    <Text style={[styles.rowSub, { color: colors.muted }]}>{about.supportEmail}</Text>
                  </View>
                  <ChevronRight size={fx(18)} color={colors.muted} />
                </Pressable>
              </>
            ) : null}

            {websiteUrl ? (
              <>
                <View style={[styles.divider, { backgroundColor: colors.divider }]} />
                <Pressable
                  onPress={() => Linking.openURL(websiteUrl)}
                  style={({ pressed }) => [
                    styles.row,
                    { backgroundColor: pressed ? (isDark ? '#1E2634' : '#F9FAFB') : 'transparent' },
                  ]}
                >
                  <View style={[styles.rowIcon, { backgroundColor: isDark ? 'rgba(37,99,235,0.2)' : '#EFF6FF' }]}>
                    <Globe size={fx(17)} color="#2563EB" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: colors.text }]}>Visit Our Website</Text>
                    <Text style={[styles.rowSub, { color: colors.muted }]}>{websiteHost}</Text>
                  </View>
                  <ChevronRight size={fx(18)} color={colors.muted} />
                </Pressable>
              </>
            ) : null}
          </View>
        </View>

        {/* Legal & Policies Card */}
        {policies.length > 0 ? (
          <View style={{ gap: fx(8) }}>
            <Text style={[styles.sectionTitle, { color: colors.muted }]}>Legal & Policies</Text>
            <View style={[styles.cardGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {policies.map((p, idx) => {
                const isLast = idx === policies.length - 1;
                return (
                  <React.Fragment key={p.id || p.slug}>
                    <Pressable
                      onPress={() =>
                        router.push(
                          (p.slug === 'privacy-policy'
                            ? '/settings/privacy'
                            : `/settings/terms?slug=${encodeURIComponent(p.slug)}`) as never,
                        )
                      }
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
                          {p.title}
                        </Text>
                        {p.subtitle ? (
                          <Text style={[styles.rowSub, { color: colors.muted }]} numberOfLines={1}>
                            {p.subtitle}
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

        <Text style={[styles.footerText, { color: colors.muted }]}>© 2026 INFLIQ. All rights reserved.</Text>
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
    fontFamily: infliqFonts.bold,
    fontSize: fx(17),
  },
  heroCard: {
    padding: fx(20),
    borderRadius: fx(16),
    borderWidth: 1,
    alignItems: 'center',
    gap: fx(10),
  },
  versionPill: {
    paddingHorizontal: fx(10),
    paddingVertical: fx(4),
    borderRadius: fx(12),
  },
  versionText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(12),
  },
  heroHeadline: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(17),
    textAlign: 'center',
    marginTop: fx(4),
  },
  heroDesc: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(14),
    lineHeight: fx(21),
    textAlign: 'center',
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
  footerText: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(12),
    textAlign: 'center',
    marginTop: fx(4),
  },
});

import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import { CheckCircle2, Globe } from 'lucide-react-native';
import { usersV2Api } from '../../services/infliqApi';
import { showInfliqToast } from '../../components/ui/InfliqToast';
import { fx, infliqFonts, useTheme } from '../../theme';
import { C, Group, Intro, SearchBox, SettingsPage } from '../../components/ui/SettingsKit';

type Lang = { code: string; short: string; name: string; detail: string };
const ALL: Lang[] = [
  { code: 'en-US', short: 'EN', name: 'English (US)', detail: 'English · United States' },
  { code: 'es', short: 'ES', name: 'Español', detail: 'Spanish' },
  { code: 'fr', short: 'FR', name: 'Français', detail: 'French' },
  { code: 'de', short: 'DE', name: 'Deutsch', detail: 'German' },
  { code: 'pt-BR', short: 'PT', name: 'Português (Brasil)', detail: 'Portuguese · Brazil' },
  { code: 'hi', short: 'HI', name: 'हिन्दी', detail: 'Hindi' },
  { code: 'ja', short: 'JA', name: '日本語', detail: 'Japanese' },
];

export default function Language() {
  const { theme } = useTheme();
  const isDark = theme.isDark;
  const [currentCode, setCurrentCode] = useState('en-US');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingCode, setSavingCode] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    usersV2Api
      .getPreferences()
      .then((res: any) => {
        if (!mounted) return;
        const code = res?.preferences?.language?.appLanguage;
        if (typeof code === 'string' && code.trim()) {
          setCurrentCode(code.trim());
        }
      })
      .catch((err: any) => {
        if (mounted) Alert.alert('Load Failed', err?.message || 'Unable to load language preference.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const cur = ALL.find((l) => l.code === currentCode || l.name === currentCode) ?? ALL[0];
  const others = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL.filter(
      (l) => l.code !== cur.code && (!q || `${l.name} ${l.detail} ${l.code}`.toLowerCase().includes(q)),
    );
  }, [cur.code, query]);

  const selectLanguage = async (lang: Lang) => {
    if (savingCode) return;
    const prev = currentCode;
    setCurrentCode(lang.code);
    setSavingCode(lang.code);
    try {
      await usersV2Api.updateLanguage(lang.code);
      showInfliqToast({
        title: 'Language Updated',
        message: `App language set to ${lang.name}.`,
        kind: 'info',
      });
    } catch (err: any) {
      setCurrentCode(prev);
      Alert.alert('Update Failed', err?.message || 'Unable to update app language.');
    } finally {
      setSavingCode(null);
    }
  };

  const textPrimary = isDark ? '#F9FAFB' : '#101828';
  const textMuted = isDark ? '#98A2B3' : '#667085';

  return (
    <SettingsPage title="Language" section="Preferences" note="Language changes apply across your account.">
      <Intro heading="Speak your language" text="Choose the language you feel most at home in." />

      {loading ? (
        <View style={{ paddingVertical: fx(8), alignItems: 'center' }}>
          <ActivityIndicator size="small" color={C.action} />
        </View>
      ) : null}

      <SearchBox placeholder="Search languages..." value={query} onChangeText={setQuery} />

      {/* Active Language Highlight Card */}
      <View style={{ gap: fx(8) }}>
        <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(11.5), letterSpacing: 0.7, color: textMuted, paddingHorizontal: fx(4) }}>
          ACTIVE LANGUAGE
        </Text>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: fx(12),
            paddingHorizontal: fx(14),
            paddingVertical: fx(14),
            borderRadius: fx(18),
            backgroundColor: isDark ? '#1A162D' : '#F9F5FF',
            borderWidth: 1.5,
            borderColor: '#5F03FF',
          }}
        >
          <View
            style={{
              width: fx(38),
              height: fx(38),
              borderRadius: fx(11),
              backgroundColor: '#5F03FF',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(12.5), color: '#FFFFFF' }}>{cur.short}</Text>
          </View>
          <View style={{ flex: 1, gap: fx(2) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(8) }}>
              <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(15), color: textPrimary }}>{cur.name}</Text>
              <View style={{ backgroundColor: isDark ? '#2E2252' : '#E9D7FE', paddingHorizontal: fx(8), paddingVertical: fx(2), borderRadius: fx(999) }}>
                <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(10), color: isDark ? '#D6BBFB' : '#5F03FF' }}>ACTIVE</Text>
              </View>
            </View>
            <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(12), color: textMuted }}>{cur.detail}</Text>
          </View>
          <CheckCircle2 size={fx(22)} color="#5F03FF" />
        </View>
      </View>

      {/* Available Languages */}
      {others.length === 0 ? (
        <View
          style={{
            padding: fx(22),
            borderRadius: fx(18),
            backgroundColor: isDark ? '#131926' : '#FFFFFF',
            borderWidth: 1,
            borderColor: isDark ? '#1F2937' : '#EAECF0',
            alignItems: 'center',
            gap: fx(6),
          }}
        >
          <Globe size={fx(22)} color="#5F03FF" />
          <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(14), color: textPrimary }}>
            No matching languages
          </Text>
        </View>
      ) : (
        <Group heading={`All languages (${others.length})`}>
          {others.map((l) => {
            const busy = savingCode === l.code;
            return (
              <Pressable
                key={l.code}
                onPress={() => selectLanguage(l)}
                style={({ pressed }) => ({
                  minHeight: fx(58),
                  paddingVertical: fx(12),
                  paddingHorizontal: fx(14),
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: fx(12),
                  backgroundColor: pressed ? (isDark ? '#1E2634' : '#F9FAFB') : 'transparent',
                })}
              >
                <View
                  style={{
                    width: fx(36),
                    height: fx(36),
                    borderRadius: fx(10),
                    backgroundColor: isDark ? '#251D3D' : '#F4EBFF',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(12), color: isDark ? '#D6BBFB' : '#5F03FF' }}>
                    {l.short}
                  </Text>
                </View>
                <View style={{ flex: 1, gap: fx(2) }}>
                  <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(14.5), color: textPrimary }}>{l.name}</Text>
                  <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(12), color: textMuted }}>{l.detail}</Text>
                </View>
                {busy ? (
                  <ActivityIndicator size="small" color="#5F03FF" />
                ) : (
                  <View
                    style={{
                      width: fx(20),
                      height: fx(20),
                      borderRadius: fx(10),
                      borderWidth: 1.5,
                      borderColor: isDark ? '#475467' : '#D0D5DD',
                    }}
                  />
                )}
              </Pressable>
            );
          })}
        </Group>
      )}
    </SettingsPage>
  );
}

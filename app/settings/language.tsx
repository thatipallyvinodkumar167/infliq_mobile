import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';
import { Image } from 'expo-image';
import { usersV2Api } from '../../services/infliqApi';
import { fx } from '../../theme';
import { C, Group, Intro, Row, SearchBox, SectionDivider, SettingsPage } from '../../components/ui/SettingsKit';

const I = {
  check: require('../../assets/figma/settings/check.svg'),
};

type Lang = { code: string; name: string; detail: string };
const ALL: Lang[] = [
  { code: 'en-US', name: 'English (US)', detail: 'English · United States' },
  { code: 'es', name: 'Español', detail: 'Spanish' },
  { code: 'fr', name: 'Français', detail: 'French' },
  { code: 'de', name: 'Deutsch', detail: 'German' },
  { code: 'pt-BR', name: 'Português (Brasil)', detail: 'Portuguese (Brazil)' },
  { code: 'hi', name: 'हिन्दी', detail: 'Hindi' },
  { code: 'ja', name: '日本語', detail: 'Japanese' },
];

export default function Language() {
  const [currentCode, setCurrentCode] = useState('en-US');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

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
    const prev = currentCode;
    setCurrentCode(lang.code);
    try {
      await usersV2Api.updateLanguage(lang.code);
    } catch (err: any) {
      setCurrentCode(prev);
      Alert.alert('Update Failed', err?.message || 'Unable to update app language.');
    }
  };

  return (
    <SettingsPage title="Language" section="More info & Support" note="Language changes apply across your account.">
      <Intro heading="Speak your language" text="Choose the language you feel most at home in." />
      {loading ? (
        <View style={{ paddingVertical: fx(12), alignItems: 'center' }}>
          <ActivityIndicator size="small" color={C.action} />
        </View>
      ) : null}
      <SearchBox placeholder="Search languages" value={query} onChangeText={setQuery} />
      <Group heading="Current language">
        <Row label={cur.name} detail={cur.detail} right={<Image source={I.check} style={{ width: fx(20), height: fx(20) }} />} />
      </Group>
      <SectionDivider />
      <Group heading="All languages">
        {others.map((l) => (
          <Row
            key={l.code}
            label={l.name}
            detail={l.detail}
            chevron
            onPress={() => selectLanguage(l)}
          />
        ))}
      </Group>
    </SettingsPage>
  );
}

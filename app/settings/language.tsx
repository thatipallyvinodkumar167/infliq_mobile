import React, { useMemo, useState } from 'react';
import { Image } from 'expo-image';
import { fx } from '../../theme';
import { Group, InfoCard, Intro, Row, SearchBox, SectionDivider, SettingsPage, useToggles } from '../../components/ui/SettingsKit';

// Figma: Language 4:24318
const I = {
  check: require('../../assets/figma/settings/check.svg'),
  languages: require('../../assets/figma/settings/languages.svg'),
};

type Lang = { name: string; detail: string };
const ALL: Lang[] = [
  { name: 'English (US)', detail: 'English · United States' },
  { name: 'Español', detail: 'Spanish' },
  { name: 'Français', detail: 'French' },
  { name: 'Deutsch', detail: 'German' },
  { name: 'Português (Brasil)', detail: 'Portuguese (Brazil)' },
  { name: 'हिन्दी', detail: 'Hindi' },
  { name: '日本語', detail: 'Japanese' },
];

export default function Language() {
  const t = useToggles({ translate: true });
  const [current, setCurrent] = useState(ALL[0].name);
  const [query, setQuery] = useState('');
  const cur = ALL.find((l) => l.name === current) ?? ALL[0];
  const others = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL.filter((l) => l.name !== current && (!q || `${l.name} ${l.detail}`.toLowerCase().includes(q)));
  }, [current, query]);

  return (
    <SettingsPage title="Language" section="More info & Support" note="Language changes apply across the app.">
      <Intro heading="Speak your language" text="Choose the language you feel most at home in." />
      <SearchBox placeholder="Search languages" value={query} onChangeText={setQuery} />
      <Group heading="Current language">
        <Row label={cur.name} detail={cur.detail} right={<Image source={I.check} style={{ width: fx(20), height: fx(20) }} />} />
      </Group>
      <SectionDivider />
      <Group heading="All languages">
        {others.map((l) => (
          <Row key={l.name} label={l.name} detail={l.detail} chevron onPress={() => setCurrent(l.name)} />
        ))}
      </Group>
      <SectionDivider />
      <Row label="Translate posts & comments" detail={`Automatically translate into ${cur.detail.split(' ·')[0]}`} toggle={t('translate')} />
      <InfoCard icon={I.languages} title="Your content stays yours" text="Changing your app language won't change the language of the posts you share." />
    </SettingsPage>
  );
}

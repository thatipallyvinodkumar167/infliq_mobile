import React, { useMemo, useState } from 'react';
import { LayoutAnimation, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { fx, infliqFonts } from '../../theme';
import { C, Group, Intro, SearchBox, SectionDivider, SettingsPage } from '../../components/ui/SettingsKit';

// Figma: FAQ 4:24717. The first answer is from Figma; Figma shows the others collapsed.
const chevronRight = require('../../assets/figma/settings/chevron.svg');
const chevronUp = require('../../assets/figma/settings/chevron-up.svg');

type QA = { q: string; a: string };
const SECTIONS: { heading: string; items: QA[] }[] = [
  {
    heading: 'Account & profile',
    items: [
      {
        q: 'How do I update my personal details?',
        a: 'Go to Profile Settings → Personal Information. Edit your name, email or phone number, then tap Save changes. A new email address will need verification.',
      },
      { q: 'How do I reset my password?', a: 'On the login screen tap Forgot Password?, or go to Profile Settings → Password & Security → Change password. We will send you a code to set a new one.' },
      { q: 'Can I make my account private?', a: 'Yes. Go to Profile Settings → Friends & Social and choose who can send you friend requests and messages.' },
    ],
  },
  {
    heading: 'Community & content',
    items: [
      { q: 'How do I manage who can message me?', a: 'Open Profile Settings → Friends & Social → Who can message you, then pick Everyone, Friends or No one.' },
      { q: 'How do I report a post or account?', a: 'Tap the ⋯ menu on the post or profile and choose Report. Our team reviews every report.' },
      { q: 'What happens when I block someone?', a: 'They can no longer see your profile, posts or stories, or message you. They are not told that you blocked them.' },
    ],
  },
  {
    heading: 'Getting more from INFLIQ',
    items: [
      { q: 'How do I get verified?', a: 'Go to Profile Settings → Verified and follow the steps to confirm your identity with a government-issued ID.' },
      { q: 'Where can I find creator tools?', a: 'Open Profile Settings → Tools. Insights and Scheduled posts are under Creator tools.' },
    ],
  },
];

function FaqItem({ item, open, onToggle }: { item: QA; open: boolean; onToggle: () => void }) {
  if (open) {
    // Expanded answer: 14 vertical padding, 10 gap, bold question + 18px chevron-up, answer 14 Regular #595959
    return (
      <Pressable onPress={onToggle} style={{ paddingVertical: fx(14), gap: fx(10) }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: fx(12) }}>
          <Text style={{ flex: 1, fontFamily: infliqFonts.bold, fontSize: fx(14), lineHeight: fx(24), color: C.primary }}>{item.q}</Text>
          <Image source={chevronUp} style={{ width: fx(18), height: fx(18) }} />
        </View>
        <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(14), lineHeight: fx(24), color: C.secondary }}>{item.a}</Text>
      </Pressable>
    );
  }
  return (
    <Pressable onPress={onToggle} style={{ minHeight: fx(64), paddingVertical: fx(10), flexDirection: 'row', alignItems: 'center', gap: fx(12) }}>
      <Text style={{ flex: 1, fontFamily: infliqFonts.regular, fontSize: fx(14), lineHeight: fx(24), color: C.primary }}>{item.q}</Text>
      <Image source={chevronRight} style={{ width: fx(18), height: fx(18) }} />
    </Pressable>
  );
}

export default function Faq() {
  const [openQ, setOpenQ] = useState<string | null>(SECTIONS[0].items[0].q);
  const [query, setQuery] = useState('');
  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SECTIONS;
    return SECTIONS.map((s) => ({ ...s, items: s.items.filter((i) => `${i.q} ${i.a}`.toLowerCase().includes(q)) })).filter((s) => s.items.length);
  }, [query]);

  const toggle = (q: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpenQ((cur) => (cur === q ? null : q));
  };

  return (
    <SettingsPage title="FAQ" section="Other" note="Can't find an answer? Visit Help for personal support.">
      <Intro heading="A little clarity" text="Quick answers to the questions we hear most." />
      <SearchBox placeholder="Search frequently asked questions" value={query} onChangeText={setQuery} />
      {sections.map((s, i) => (
        <React.Fragment key={s.heading}>
          {i > 0 ? <SectionDivider /> : null}
          <Group heading={s.heading}>
            {s.items.map((it) => (
              <FaqItem key={it.q} item={it} open={openQ === it.q} onToggle={() => toggle(it.q)} />
            ))}
          </Group>
        </React.Fragment>
      ))}
    </SettingsPage>
  );
}

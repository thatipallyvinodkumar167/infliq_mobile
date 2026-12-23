import React, { useState } from 'react';
import { Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { Group, InfoCard, Intro, PrimaryButton, Row, SearchBox, SectionDivider, SettingsPage, settingsIcons } from '../../components/ui/SettingsKit';

// Figma: Help 4:24639
const I = {
  shield: require('../../assets/figma/settings/shield.svg'),
  flag: require('../../assets/figma/settings/flag.svg'),
  users: require('../../assets/figma/settings/users.svg'),
  message: require('../../assets/figma/settings/message-circle.svg'),
  headphones: require('../../assets/figma/settings/headphones.svg'),
};

export default function Help() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  return (
    <SettingsPage title="Help" section="Other" note="Support is available Monday–Friday, 9 AM–6 PM.">
      <Intro heading="We're here for you" text="Get help with your account, report an issue or check in on a request." />
      <SearchBox
        placeholder="Search the help center"
        value={query}
        onChangeText={setQuery}
        returnKeyType="search"
        onSubmitEditing={() => router.push('/settings/faq' as never)}
      />
      <Group heading="How can we help?">
        <Row icon={settingsIcons.keyRound} label="Account access & recovery" detail="Login, passwords and security" chevron onPress={() => router.push('/settings/password' as never)} />
        <Row icon={I.shield} label="Privacy & safety" detail="Protect your information and your space" chevron onPress={() => router.push('/settings/friends' as never)} />
        <Row icon={I.flag} label="Report a problem" detail="Tell us what isn't working" chevron />
        <Row icon={I.users} label="Community guidelines" detail="Understand what's welcome here" chevron />
      </Group>
      <SectionDivider />
      <Group heading="Your support requests">
        <Row icon={I.message} label="Profile photo not updating" detail="Request #10482 · Updated yesterday" value="In review" chevron />
        <Row label="View all requests" chevron />
      </Group>
      <InfoCard icon={I.headphones} title="Need a hand?" text="Send our team a message. We usually reply within 24 hours." />
      <PrimaryButton label="Contact support" onPress={() => Linking.openURL('mailto:support@infliq.com')} />
    </SettingsPage>
  );
}

import React from 'react';
import { Share } from 'react-native';
import { useRouter } from 'expo-router';
import { Group, Intro, PrimaryButton, Row, SectionDivider, SettingsPage, useToggles } from '../../components/ui/SettingsKit';

// Figma: Friends & Social 4:24858
const I = {
  users: require('../../assets/figma/settings/users.svg'),
  userPlus: require('../../assets/figma/settings/user-plus.svg'),
  heart: require('../../assets/figma/settings/heart.svg'),
};

export default function FriendsSocial() {
  const router = useRouter();
  const t = useToggles({ sync: false, suggest: true });
  return (
    <SettingsPage title="Friends & Social" section="Community Settings" note="You're in control of who you connect with.">
      <Intro heading="Your people, your space" text="Find friends and choose how others can connect with you." />
      <Group heading="Your connections">
        <Row icon={I.users} label="Friends" detail="People you've connected with" value="128" chevron onPress={() => router.push('/following-list' as never)} />
        <Row icon={I.userPlus} label="Friend requests" detail="Review pending requests" value="3 new" chevron onPress={() => router.push('/notifications' as never)} />
        <Row icon={I.heart} label="Close friends" detail="Your smaller circle" value="12" chevron />
      </Group>
      <SectionDivider />
      <Group heading="How people find you">
        <Row label="Sync contacts" detail="Find people you already know" toggle={t('sync')} />
        <Row label="Suggest your profile" detail="Appear in people recommendations" toggle={t('suggest')} />
        <Row label="Who can send friend requests" value="Everyone" chevron />
        <Row label="Who can message you" value="Friends" chevron />
      </Group>
      <SectionDivider />
      <Group heading="Manage your circle">
        <Row label="Blocked accounts" value="2" chevron />
        <Row label="Restricted accounts" value="0" chevron />
      </Group>
      <PrimaryButton label="Invite a friend" onPress={() => Share.share({ message: 'Join me on INFLIQ!' })} />
    </SettingsPage>
  );
}

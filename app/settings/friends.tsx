import React, { useCallback, useEffect, useState } from 'react';
import { Share } from 'react-native';
import { useRouter } from 'expo-router';
import { LoadError } from '../../components/ui/LoadError';
import { socialV2Api } from '../../services/infliqApi';
import { showInfliqToast } from '../../components/ui/InfliqToast';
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
  const [blockedCount, setBlockedCount] = useState('–');
  const [pendingCount, setPendingCount] = useState('–');
  const [loadError, setLoadError] = useState<unknown>(null);

  const loadCounts = useCallback(() => {
    setLoadError(null);
    socialV2Api
      .getBlocked()
      .then((res: any) => {
        const arr = res?.users || res?.blocked || (Array.isArray(res) ? res : null);
        if (Array.isArray(arr)) setBlockedCount(String(arr.length));
      })
      .catch(setLoadError);
    socialV2Api
      .getIncomingRequests()
      .then((res: any) => {
        const arr = res?.requests || (Array.isArray(res) ? res : null);
        if (Array.isArray(arr)) setPendingCount(arr.length > 0 ? `${arr.length} new` : 'None');
      })
      .catch(setLoadError);
  }, []);

  useEffect(() => {
    loadCounts();
  }, [loadCounts]);

  const syncPrivacy = (key: 'sync' | 'suggest', field: string) => {
    const base = t(key);
    return {
      value: base.value,
      onChange: (next: boolean) => {
        base.onChange(next);
        socialV2Api.updatePrivacy({ [field]: next }).catch((err: any) => {
          base.onChange(!next);
          showInfliqToast({
            title: 'Privacy Update Failed',
            message: err?.status === 503 || err?.code === 'PRIVACY_UPDATE_FAILED' ? 'Please try again.' : (err?.message || 'Unable to update privacy setting.'),
            kind: 'error',
          });
        });
      },
    };
  };

  return (
    <SettingsPage title="Friends & Social" section="Community Settings" note="You're in control of who you connect with.">
      <Intro heading="Your people, your space" text="Find friends and choose how others can connect with you." />
      {loadError ? <LoadError compact error={loadError} onRetry={loadCounts} /> : null}
      <Group heading="Your connections">
        <Row icon={I.users} label="Friends" detail="People you've connected with" value="128" chevron onPress={() => router.push('/following-list' as never)} />
        <Row icon={I.users} label="Communities" detail="Discover, join, or create communities" chevron onPress={() => router.push('/communities' as never)} />
        <Row icon={I.userPlus} label="Friend requests" detail="Review pending requests" value={pendingCount} chevron onPress={() => router.push('/notifications' as never)} />
        <Row icon={I.heart} label="Close friends" detail="Your smaller circle" value="12" chevron />
      </Group>
      <SectionDivider />
      <Group heading="How people find you">
        <Row label="Sync contacts" detail="Find people you already know" toggle={syncPrivacy('sync', 'syncContacts')} />
        <Row label="Suggest your profile" detail="Appear in people recommendations" toggle={syncPrivacy('suggest', 'suggestProfile')} />
        <Row label="Who can send friend requests" value="Everyone" chevron />
        <Row label="Who can message you" value="Friends" chevron />
      </Group>
      <SectionDivider />
      <Group heading="Manage your circle">
        <Row label="Blocked accounts" value={blockedCount} chevron />
        <Row label="Restricted accounts" value="0" chevron />
      </Group>
      <PrimaryButton label="Invite a friend" onPress={() => Share.share({ message: 'Join me on INFLIQ!' })} />
    </SettingsPage>
  );
}

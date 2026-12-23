import React, { useState } from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Group, Intro, Row, SectionDivider, SettingsPage, useToggles } from '../../components/ui/SettingsKit';

// Figma: Tools 4:24397
const I = {
  activity: require('../../assets/figma/settings/activity.svg'),
  bookmark: require('../../assets/figma/settings/bookmark.svg'),
  archive: require('../../assets/figma/settings/archive.svg'),
  clock: require('../../assets/figma/settings/clock.svg'),
  chart: require('../../assets/figma/settings/chart.svg'),
  calendar: require('../../assets/figma/settings/calendar.svg'),
  download: require('../../assets/figma/settings/download.svg'),
  hardDrive: require('../../assets/figma/settings/hard-drive.svg'),
};

export default function Tools() {
  const router = useRouter();
  const t = useToggles({ dataSaver: false });
  const [cache, setCache] = useState('124 MB');

  const clearCache = () =>
    Alert.alert('Clear cache?', 'Images and videos will download again when you need them.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        style: 'destructive',
        onPress: async () => {
          await Promise.all([Image.clearMemoryCache(), Image.clearDiskCache()]);
          setCache('0 MB');
        },
      },
    ]);

  return (
    <SettingsPage title="Tools" section="More info & Support" note="Make INFLIQ work a little better for you.">
      <Intro heading="More ways to make it yours" text="Manage your content, understand your activity and take control of your data." />
      <Group heading="Content & activity">
        <Row icon={I.activity} label="Your activity" detail="Posts, comments and reactions" chevron onPress={() => router.push('/profile' as never)} />
        <Row icon={I.bookmark} label="Saved collections" detail="Everything you've kept for later" value="8" chevron />
        <Row icon={I.archive} label="Archive" detail="Stories and posts only you can see" chevron />
        <Row icon={I.clock} label="Time spent" detail="Daily average this week" value="28 min" chevron />
      </Group>
      <SectionDivider />
      <Group heading="Creator tools">
        <Row icon={I.chart} label="Insights" detail="See how your content is performing" chevron />
        <Row icon={I.calendar} label="Scheduled posts" detail="Your upcoming content" value="2" chevron />
      </Group>
      <SectionDivider />
      <Group heading="Data & storage">
        <Row icon={I.download} label="Download your information" detail="Request a copy of your account data" chevron />
        <Row icon={I.hardDrive} label="Clear cache" detail="Free up space on this device" value={cache} chevron onPress={clearCache} />
        <Row label="Data saver" detail="Use less mobile data for videos" toggle={t('dataSaver')} />
      </Group>
    </SettingsPage>
  );
}

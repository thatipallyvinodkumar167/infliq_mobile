import React from 'react';
import { Group, Intro, Row, SectionDivider, SettingsPage, useToggles } from '../../components/ui/SettingsKit';

// Figma: Notification Preferences 4:24945
export default function NotificationPreferences() {
  const t = useToggles({ pause: false, likes: true, comments: true, messages: true, friends: true, community: false, sounds: false });
  return (
    <SettingsPage title="Notification Preferences" section="Account Settings" note="Changes are saved automatically">
      <Intro heading="Stay in the loop" text="Choose what reaches you and when. Make a little room for what matters." />
      <Row label="Pause all notifications" detail="Temporarily silence push notifications" toggle={t('pause')} />
      <SectionDivider />
      <Group heading="Activity & conversations">
        <Row label="Likes & reactions" detail="Activity on your posts" toggle={t('likes')} />
        <Row label="Comments & mentions" detail="Replies, tags and mentions" toggle={t('comments')} />
        <Row label="Messages" detail="Direct messages and message requests" toggle={t('messages')} />
        <Row label="Friends & followers" detail="Friend requests and new followers" toggle={t('friends')} />
        <Row label="Community updates" detail="Recommendations and announcements" toggle={t('community')} />
      </Group>
      <SectionDivider />
      <Group heading="Delivery preferences">
        <Row label="Email notifications" value="Weekly" chevron />
        <Row label="Quiet hours" value="10 PM – 8 AM" chevron />
        <Row label="Notification sounds" toggle={t('sounds')} />
      </Group>
    </SettingsPage>
  );
}

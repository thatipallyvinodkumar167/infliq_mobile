import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';
import { usersV2Api } from '../../services/infliqApi';
import { fx } from '../../theme';
import { C, Group, Intro, Row, SectionDivider, SettingsPage } from '../../components/ui/SettingsKit';

type NotifKey =
  | 'pauseAll'
  | 'pushLikesComments'
  | 'pushMessagesCalls'
  | 'pushFollowersRequests'
  | 'pushLiveVideo'
  | 'pushRecommendations'
  | 'emailNotifications';

const INITIAL_PREFS: Record<NotifKey, boolean> = {
  pauseAll: false,
  pushLikesComments: true,
  pushMessagesCalls: true,
  pushFollowersRequests: true,
  pushLiveVideo: true,
  pushRecommendations: true,
  emailNotifications: true,
};

export default function NotificationPreferences() {
  const [prefs, setPrefs] = useState<Record<NotifKey, boolean>>(INITIAL_PREFS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    usersV2Api
      .getPreferences()
      .then((res: any) => {
        if (!mounted) return;
        const n = res?.preferences?.notifications ?? res?.notifications;
        if (n && typeof n === 'object') {
          setPrefs((prev) => ({
            pauseAll: typeof n.pauseAll === 'boolean' ? n.pauseAll : prev.pauseAll,
            pushLikesComments: typeof n.pushLikesComments === 'boolean' ? n.pushLikesComments : prev.pushLikesComments,
            pushMessagesCalls: typeof n.pushMessagesCalls === 'boolean' ? n.pushMessagesCalls : prev.pushMessagesCalls,
            pushFollowersRequests:
              typeof n.pushFollowersRequests === 'boolean' ? n.pushFollowersRequests : prev.pushFollowersRequests,
            pushLiveVideo: typeof n.pushLiveVideo === 'boolean' ? n.pushLiveVideo : prev.pushLiveVideo,
            pushRecommendations:
              typeof n.pushRecommendations === 'boolean' ? n.pushRecommendations : prev.pushRecommendations,
            emailNotifications:
              typeof n.emailNotifications === 'boolean' ? n.emailNotifications : prev.emailNotifications,
          }));
        }
      })
      .catch((err: any) => {
        if (mounted) Alert.alert('Load Failed', err?.message || 'Unable to load notification preferences.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const toggle = (key: NotifKey) => ({
    value: prefs[key],
    onChange: async (next: boolean) => {
      const prev = prefs[key];
      setPrefs((p) => ({ ...p, [key]: next }));
      try {
        await usersV2Api.updateNotificationPreferences({ [key]: next });
      } catch (err: any) {
        setPrefs((p) => ({ ...p, [key]: prev }));
        Alert.alert('Update Failed', err?.message || 'Unable to update notification preference.');
      }
    },
  });

  return (
    <SettingsPage title="Notification Preferences" section="Account Settings" note="Changes are saved to your account.">
      <Intro heading="Stay in the loop" text="Choose what reaches you and when. Make a little room for what matters." />
      {loading ? (
        <View style={{ paddingVertical: fx(14), alignItems: 'center' }}>
          <ActivityIndicator size="small" color={C.action} />
        </View>
      ) : null}
      <Row label="Pause all notifications" detail="Temporarily silence push notifications" toggle={toggle('pauseAll')} />
      <SectionDivider />
      <Group heading="Activity & conversations">
        <Row label="Likes & comments" detail="Activity on your posts" toggle={toggle('pushLikesComments')} />
        <Row label="Messages & calls" detail="Direct messages and call alerts" toggle={toggle('pushMessagesCalls')} />
        <Row label="Followers & requests" detail="Follow requests and new followers" toggle={toggle('pushFollowersRequests')} />
        <Row label="Live video" detail="Alerts when creators go live" toggle={toggle('pushLiveVideo')} />
        <Row label="Recommendations" detail="Suggested posts and communities" toggle={toggle('pushRecommendations')} />
      </Group>
      <SectionDivider />
      <Group heading="Delivery preferences">
        <Row label="Email notifications" detail="Receive important updates via email" toggle={toggle('emailNotifications')} />
      </Group>
    </SettingsPage>
  );
}

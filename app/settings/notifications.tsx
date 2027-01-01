import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import { BellOff, Heart, Mail, MessageCircle, Radio, Sparkles, UserPlus } from 'lucide-react-native';
import { usersV2Api } from '../../services/infliqApi';
import { fx, infliqFonts, useTheme } from '../../theme';
import { C, Group, Intro, SettingsPage, Switch } from '../../components/ui/SettingsKit';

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

function NotifToggleRow({
  Icon,
  tint,
  bg,
  label,
  detail,
  value,
  onChange,
  disabled,
}: {
  Icon: React.ComponentType<{ size?: number; color?: string }>;
  tint: string;
  bg: string;
  label: string;
  detail: string;
  value: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  const { theme } = useTheme();
  const isDark = theme.isDark;
  return (
    <Pressable
      onPress={() => onChange(!value)}
      style={({ pressed }) => ({
        minHeight: fx(58),
        paddingVertical: fx(12),
        paddingHorizontal: fx(14),
        flexDirection: 'row',
        alignItems: 'center',
        gap: fx(12),
        opacity: disabled ? 0.5 : 1,
        backgroundColor: pressed ? (isDark ? '#1E2634' : '#F9FAFB') : 'transparent',
      })}
    >
      <View
        style={{
          width: fx(36),
          height: fx(36),
          borderRadius: fx(10),
          backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon size={fx(18)} color={tint} />
      </View>
      <View style={{ flex: 1, gap: fx(2) }}>
        <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(14.5), color: isDark ? '#F9FAFB' : '#101828' }}>
          {label}
        </Text>
        <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(12), color: isDark ? '#98A2B3' : '#667085' }}>
          {detail}
        </Text>
      </View>
      <Switch value={value} onChange={onChange} />
    </Pressable>
  );
}

export default function NotificationPreferences() {
  const { theme } = useTheme();
  const isDark = theme.isDark;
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

  const pauseToggle = toggle('pauseAll');

  return (
    <SettingsPage title="Notification Preferences" section="Account Settings" note="Changes are saved to your account.">
      <Intro heading="Stay in the loop" text="Choose what reaches you and when. Make a little room for what matters." />

      {loading ? (
        <View style={{ paddingVertical: fx(8), alignItems: 'center' }}>
          <ActivityIndicator size="small" color={C.action} />
        </View>
      ) : null}

      {/* Highlighted Pause All Card */}
      <View
        style={{
          borderRadius: fx(18),
          borderWidth: 1,
          borderColor: prefs.pauseAll ? '#5F03FF' : isDark ? '#1F2937' : '#EAECF0',
          backgroundColor: prefs.pauseAll ? (isDark ? '#1A162D' : '#F9F5FF') : isDark ? '#131926' : '#FFFFFF',
          overflow: 'hidden',
        }}
      >
        <NotifToggleRow
          Icon={BellOff}
          tint={prefs.pauseAll ? '#5F03FF' : '#7C3AED'}
          bg="#F5F3FF"
          label="Pause all notifications"
          detail={prefs.pauseAll ? 'All push notifications are currently silenced' : 'Temporarily silence push notifications'}
          {...pauseToggle}
        />
      </View>

      <Group heading="Activity & conversations">
        <NotifToggleRow
          Icon={Heart}
          tint="#E11D48"
          bg="#FFF1F2"
          label="Likes & comments"
          detail="Activity on your posts"
          disabled={prefs.pauseAll}
          {...toggle('pushLikesComments')}
        />
        <NotifToggleRow
          Icon={MessageCircle}
          tint="#0284C7"
          bg="#F0F9FF"
          label="Messages & calls"
          detail="Direct messages and call alerts"
          disabled={prefs.pauseAll}
          {...toggle('pushMessagesCalls')}
        />
        <NotifToggleRow
          Icon={UserPlus}
          tint="#5F03FF"
          bg="#F4EBFF"
          label="Followers & requests"
          detail="Follow requests and new followers"
          disabled={prefs.pauseAll}
          {...toggle('pushFollowersRequests')}
        />
        <NotifToggleRow
          Icon={Radio}
          tint="#DC2626"
          bg="#FEF2F2"
          label="Live video"
          detail="Alerts when creators go live"
          disabled={prefs.pauseAll}
          {...toggle('pushLiveVideo')}
        />
        <NotifToggleRow
          Icon={Sparkles}
          tint="#D97706"
          bg="#FFFBEB"
          label="Recommendations"
          detail="Suggested posts and communities"
          disabled={prefs.pauseAll}
          {...toggle('pushRecommendations')}
        />
      </Group>

      <Group heading="Delivery preferences">
        <NotifToggleRow
          Icon={Mail}
          tint="#059669"
          bg="#ECFDF5"
          label="Email notifications"
          detail="Receive important updates via email"
          {...toggle('emailNotifications')}
        />
      </Group>
    </SettingsPage>
  );
}

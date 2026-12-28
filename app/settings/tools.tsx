import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { useAuth } from '../../hooks/useAuth';
import { engagementV2Api, postsV2Api, usersV2Api, type AccountType } from '../../services/infliqApi';
import { fx, infliqFonts } from '../../theme';
import { C, Group, Intro, Row, SectionDivider, SettingsPage, settingsIcons, useToggles } from '../../components/ui/SettingsKit';

const I = {
  activity: require('../../assets/figma/settings/activity.svg'),
  bookmark: require('../../assets/figma/settings/bookmark.svg'),
  archive: require('../../assets/figma/settings/archive.svg'),
  download: require('../../assets/figma/settings/download.svg'),
  hardDrive: require('../../assets/figma/settings/hard-drive.svg'),
};

interface ExportItem {
  id: string;
  status?: string;
  createdAt?: string;
  created_at?: string;
}

export default function Tools() {
  const router = useRouter();
  const { logout } = useAuth();
  const t = useToggles({ dataSaver: false });

  const [loading, setLoading] = useState(true);
  const [accountType, setAccountType] = useState<AccountType>('personal');
  const [savedCount, setSavedCount] = useState<string>('0');
  const [archivedCount, setArchivedCount] = useState<string>('0');
  const [exports, setExports] = useState<ExportItem[]>([]);
  const [cacheCleared, setCacheCleared] = useState(false);

  const loadToolsData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, expRes, savedRes, archRes]: any = await Promise.all([
        usersV2Api.getMe(),
        usersV2Api.getDataExports(),
        engagementV2Api.getSaved().catch(() => null),
        postsV2Api.listArchived().catch(() => null),
      ]);

      const u = meRes?.user ?? meRes;
      if (u?.accountType === 'personal' || u?.accountType === 'creator' || u?.accountType === 'business') {
        setAccountType(u.accountType);
      }

      const expList: ExportItem[] = Array.isArray(expRes?.exports)
        ? expRes.exports
        : Array.isArray(expRes?.data)
          ? expRes.data
          : Array.isArray(expRes)
            ? expRes
            : [];
      setExports(expList);

      const savedArr = savedRes?.posts || savedRes?.items || (Array.isArray(savedRes) ? savedRes : []);
      setSavedCount(String(Array.isArray(savedArr) ? savedArr.length : 0));

      const archArr = archRes?.posts || archRes?.items || (Array.isArray(archRes) ? archRes : []);
      setArchivedCount(String(Array.isArray(archArr) ? archArr.length : 0));
    } catch (err: any) {
      Alert.alert('Load Failed', err?.message || 'Unable to load account tools.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadToolsData();
  }, [loadToolsData]);

  const switchAccountType = () => {
    const pick = async (next: AccountType) => {
      if (next === accountType) return;
      try {
        await usersV2Api.updateAccountType(next);
        setAccountType(next);
        Alert.alert('Account Type Updated', `Your account is now set to ${next}.`);
      } catch (err: any) {
        Alert.alert('Update Failed', err?.message || 'Unable to switch account type.');
      }
    };

    Alert.alert('Switch Account Type', 'Choose your INFLIQ account type:', [
      { text: 'Personal', onPress: () => pick('personal') },
      { text: 'Creator', onPress: () => pick('creator') },
      { text: 'Business', onPress: () => pick('business') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const requestExport = async () => {
    try {
      await usersV2Api.requestDataExport();
      await loadToolsData();
      Alert.alert('Export Requested', 'Your account data export has been queued.');
    } catch (err: any) {
      Alert.alert('Export Failed', err?.message || 'Unable to request data export.');
    }
  };

  const handleDeactivate = () => {
    Alert.alert(
      'Deactivate Account',
      'Your profile and content will be hidden until you sign back in. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Deactivate',
          style: 'destructive',
          onPress: async () => {
            try {
              await usersV2Api.deactivateAccount();
              await logout();
              router.replace('/login' as never);
            } catch (err: any) {
              Alert.alert('Deactivation Failed', err?.message || 'Unable to deactivate account.');
            }
          },
        },
      ],
    );
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Schedule Permanent Deletion',
      'Your account will be scheduled for permanent deletion after a 30-day grace period. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Schedule Deletion',
          style: 'destructive',
          onPress: async () => {
            try {
              const res: any = await usersV2Api.requestAccountDeletion('User requested deletion');
              const when = res?.scheduledFor ? ` (${new Date(res.scheduledFor).toLocaleDateString()})` : '';
              Alert.alert('Deletion Scheduled', `Your account deletion is scheduled${when}.`, [
                {
                  text: 'OK',
                  onPress: async () => {
                    await logout();
                    router.replace('/login' as never);
                  },
                },
              ]);
            } catch (err: any) {
              Alert.alert('Request Failed', err?.message || 'Unable to schedule account deletion.');
            }
          },
        },
      ],
    );
  };

  const clearCache = () =>
    Alert.alert('Clear cache?', 'Images and videos will download again when you need them.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        style: 'destructive',
        onPress: async () => {
          await Promise.all([Image.clearMemoryCache(), Image.clearDiskCache()]);
          setCacheCleared(true);
        },
      },
    ]);

  return (
    <SettingsPage title="Tools" section="More info & Support" note="Manage your account type, data exports, and account lifecycle.">
      <Intro heading="Account Tools" text="Manage your account type, saved content, data exports, and account status." />

      {loading ? (
        <View style={{ paddingVertical: fx(16), alignItems: 'center' }}>
          <ActivityIndicator size="small" color={C.action} />
        </View>
      ) : null}

      <Group heading="Account & content">
        <Row
          icon={settingsIcons.shieldCheck}
          label="Account type"
          detail="Switch between personal, creator, or business"
          value={accountType.charAt(0).toUpperCase() + accountType.slice(1)}
          chevron
          onPress={switchAccountType}
        />
        <Row
          icon={I.bookmark}
          label="Payments & orders"
          detail="Easebuzz checkout & payment history"
          chevron
          onPress={() => router.push('/payments' as never)}
        />
        <Row
          icon={I.activity}
          label="Your activity"
          detail="Posts, comments and reactions"
          chevron
          onPress={() => router.push('/(tabs)/profile' as never)}
        />
        <Row
          icon={I.bookmark}
          label="Saved collections"
          detail="Posts you saved"
          value={savedCount}
          chevron
          onPress={() => router.push('/(tabs)/profile' as never)}
        />
        <Row
          icon={I.archive}
          label="Archive"
          detail="Archived posts"
          value={archivedCount}
          chevron
        />
      </Group>

      <SectionDivider />

      <Group heading={`Data & storage (${exports.length} exports)`}>
        <Row
          icon={I.download}
          label="Download your information"
          detail="Request a copy of your account data"
          chevron
          onPress={requestExport}
        />
        {exports.map((ex, idx) => {
          const dt = ex.createdAt || ex.created_at;
          return (
            <Row
              key={ex.id || idx}
              label={`Export #${idx + 1}`}
              detail={dt ? new Date(dt).toLocaleString() : 'Requested'}
              value={ex.status || 'pending'}
            />
          );
        })}
        <Row
          icon={I.hardDrive}
          label="Clear cache"
          detail="Free up image & video cache on this device"
          value={cacheCleared ? 'Cleared' : undefined}
          chevron
          onPress={clearCache}
        />
        <Row label="Data saver" detail="Use less mobile data for videos" toggle={t('dataSaver')} />
      </Group>

      <SectionDivider />

      <Group heading="Account status">
        <Row
          label="Temporarily deactivate account"
          detail="Hide your profile until you log back in"
          chevron
          onPress={handleDeactivate}
        />
        <Row
          label="Delete account"
          detail="Schedule permanent deletion (30-day grace)"
          chevron
          onPress={handleDeleteAccount}
        />
      </Group>
    </SettingsPage>
  );
}

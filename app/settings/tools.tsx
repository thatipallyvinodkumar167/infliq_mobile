import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { PauseCircle, RotateCcw, Trash2, Wifi } from 'lucide-react-native';
import { ChevronRight } from '../../components/ui/arrows';
import { useAuth } from '../../hooks/useAuth';
import { engagementV2Api, postsV2Api, usersV2Api, type AccountType } from '../../services/infliqApi';
import { fx, infliqFonts, useTheme } from '../../theme';
import { C, Group, Intro, Row, SettingsPage, settingsIcons, Switch, useToggles } from '../../components/ui/SettingsKit';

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
  const [archivedList, setArchivedList] = useState<any[]>([]);
  const [archivedOpen, setArchivedOpen] = useState(false);
  const [storyArchiveList, setStoryArchiveList] = useState<any[]>([]);
  const [storyArchiveOpen, setStoryArchiveOpen] = useState(false);
  const [exports, setExports] = useState<ExportItem[]>([]);
  const [cacheCleared, setCacheCleared] = useState(false);

  const loadToolsData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, expRes, savedRes, archRes, storyArchRes]: any = await Promise.all([
        usersV2Api.getMe(),
        usersV2Api.getDataExports(),
        engagementV2Api.getSaved().catch(() => null),
        postsV2Api.listArchived().catch(() => null),
        postsV2Api.listStoriesArchive().catch(() => null),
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
      const normalizedArch = Array.isArray(archArr) ? archArr : [];
      setArchivedList(normalizedArch);
      setArchivedCount(String(normalizedArch.length));

      const storyArchArr = storyArchRes?.stories || storyArchRes?.posts || storyArchRes?.data || (Array.isArray(storyArchRes) ? storyArchRes : []);
      setStoryArchiveList(Array.isArray(storyArchArr) ? storyArchArr : []);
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

  const handleCancelDeletion = () => {
    Alert.alert(
      'Cancel Scheduled Deletion',
      'Cancel your pending account deletion request and keep your account active?',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Cancel Deletion',
          onPress: async () => {
            try {
              const res: any = await usersV2Api.cancelAccountDeletion();
              Alert.alert('Deletion Cancelled', res?.message || 'Your account deletion request has been cancelled.');
              await loadToolsData();
            } catch (err: any) {
              Alert.alert('Request Failed', err?.message || 'No pending deletion request found.');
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
    <SettingsPage title="Tools" section="Tools & Data" note="Manage your account type, data exports, and account lifecycle.">
      <Intro heading="Account Tools" text="Manage your account type, saved content, data exports, and account status." />

      {/* Quick Content Summary Strip */}
      <View style={{ flexDirection: 'row', gap: fx(10) }}>
        {[
          { label: 'Saved', value: savedCount, onPress: () => router.push('/(tabs)/profile' as never) },
          { label: 'Archive', value: archivedCount, onPress: () => setArchivedOpen(true) },
          { label: 'Stories', value: String(storyArchiveList.length), onPress: () => setStoryArchiveOpen(true) },
        ].map((stat) => (
          <Pressable
            key={stat.label}
            onPress={stat.onPress}
            style={{
              flex: 1,
              backgroundColor: '#FFFFFF',
              borderRadius: fx(14),
              borderWidth: 1,
              borderColor: '#EAECF0',
              paddingVertical: fx(12),
              alignItems: 'center',
              gap: fx(2),
            }}
          >
            <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(17), color: '#5F03FF' }}>{stat.value}</Text>
            <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(11.5), color: '#667085' }}>{stat.label}</Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <View style={{ paddingVertical: fx(12), alignItems: 'center' }}>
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
          detail="Archived posts, videos & shorts"
          value={archivedCount}
          chevron
          onPress={() => setArchivedOpen(true)}
        />
        <Row
          icon={I.archive}
          label="Story Archive"
          detail="Expired 24h stories"
          value={String(storyArchiveList.length)}
          chevron
          onPress={() => setStoryArchiveOpen(true)}
        />
      </Group>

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
        <Pressable
          onPress={() => t('dataSaver').onChange(!t('dataSaver').value)}
          style={{
            minHeight: fx(58),
            paddingVertical: fx(12),
            paddingHorizontal: fx(14),
            flexDirection: 'row',
            alignItems: 'center',
            gap: fx(12),
          }}
        >
          <View style={{ width: fx(36), height: fx(36), borderRadius: fx(10), backgroundColor: '#FFF7ED', alignItems: 'center', justifyContent: 'center' }}>
            <Wifi size={fx(18)} color="#EA580C" />
          </View>
          <View style={{ flex: 1, gap: fx(2) }}>
            <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(14.5), color: '#101828' }}>Data saver</Text>
            <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(12), color: '#667085' }}>Use less mobile data for videos</Text>
          </View>
          <Switch value={t('dataSaver').value} onChange={t('dataSaver').onChange} />
        </Pressable>
      </Group>

      <Group heading="Account status">
        <Pressable
          onPress={handleDeactivate}
          style={{
            minHeight: fx(58),
            paddingVertical: fx(12),
            paddingHorizontal: fx(14),
            flexDirection: 'row',
            alignItems: 'center',
            gap: fx(12),
          }}
        >
          <View style={{ width: fx(36), height: fx(36), borderRadius: fx(10), backgroundColor: '#FFFBEB', alignItems: 'center', justifyContent: 'center' }}>
            <PauseCircle size={fx(18)} color="#D97706" />
          </View>
          <View style={{ flex: 1, gap: fx(2) }}>
            <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(14.5), color: '#101828' }}>Temporarily deactivate account</Text>
            <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(12), color: '#667085' }}>Hide your profile until you log back in</Text>
          </View>
          <ChevronRight size={fx(18)} color="#667085" />
        </Pressable>
        <Pressable
          onPress={handleDeleteAccount}
          style={{
            minHeight: fx(58),
            paddingVertical: fx(12),
            paddingHorizontal: fx(14),
            flexDirection: 'row',
            alignItems: 'center',
            gap: fx(12),
          }}
        >
          <View style={{ width: fx(36), height: fx(36), borderRadius: fx(10), backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center' }}>
            <Trash2 size={fx(18)} color="#DC2626" />
          </View>
          <View style={{ flex: 1, gap: fx(2) }}>
            <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(14.5), color: '#DC2626' }}>Delete account</Text>
            <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(12), color: '#667085' }}>Schedule permanent deletion (30-day grace)</Text>
          </View>
          <ChevronRight size={fx(18)} color="#DC2626" />
        </Pressable>
        <Pressable
          onPress={handleCancelDeletion}
          style={{
            minHeight: fx(58),
            paddingVertical: fx(12),
            paddingHorizontal: fx(14),
            flexDirection: 'row',
            alignItems: 'center',
            gap: fx(12),
          }}
        >
          <View style={{ width: fx(36), height: fx(36), borderRadius: fx(10), backgroundColor: '#ECFDF5', alignItems: 'center', justifyContent: 'center' }}>
            <RotateCcw size={fx(18)} color="#059669" />
          </View>
          <View style={{ flex: 1, gap: fx(2) }}>
            <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(14.5), color: '#101828' }}>Cancel scheduled deletion</Text>
            <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(12), color: '#667085' }}>Keep your account if deletion is pending</Text>
          </View>
          <ChevronRight size={fx(18)} color="#667085" />
        </Pressable>
      </Group>

      <Modal visible={archivedOpen} transparent animationType="slide" onRequestClose={() => setArchivedOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }} onPress={() => setArchivedOpen(false)}>
          <Pressable style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: fx(22), borderTopRightRadius: fx(22), padding: fx(20), maxHeight: '75%' }} onPress={() => {}}>
            <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(17), color: '#101828', marginBottom: fx(12) }}>
              Archived Content ({archivedList.length})
            </Text>
            {archivedList.length === 0 ? (
              <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(14), color: '#667085', paddingVertical: fx(20), textAlign: 'center' }}>
                No archived posts, videos, or shorts yet.
              </Text>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={{ gap: fx(10) }}>
                  {archivedList.map((post: any, idx: number) => {
                    const pid = String(post?.id || '');
                    const uri = post?.playback?.thumbnailUrl || post?.media?.[0]?.thumbnail_url || post?.media?.[0]?.cdn_url || post?.media?.[0]?.url;
                    return (
                      <View key={pid || idx} style={{ flexDirection: 'row', alignItems: 'center', gap: fx(12), paddingVertical: fx(8), borderBottomWidth: 1, borderBottomColor: '#F2F4F7' }}>
                        <View style={{ width: fx(52), height: fx(52), borderRadius: fx(10), overflow: 'hidden', backgroundColor: '#F3F4F6' }}>
                          {uri ? <Image source={{ uri: String(uri) }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : null}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(13.5), color: '#101828' }} numberOfLines={1}>
                            {String(post?.caption || post?.title || post?.type || 'Post')}
                          </Text>
                          <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(11.5), color: '#667085' }}>
                            {String(post?.type || 'post').toUpperCase()}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => {
                            if (!pid) return;
                            postsV2Api
                              .update(pid, { archived: false })
                              .then(() => {
                                setArchivedList((prev) => {
                                  const next = prev.filter((x) => String(x?.id) !== pid);
                                  setArchivedCount(String(next.length));
                                  return next;
                                });
                              })
                              .catch((e: any) => Alert.alert('Restore Failed', e?.message || 'Unable to restore.'));
                          }}
                          style={{ backgroundColor: '#5F03FF', paddingHorizontal: fx(12), paddingVertical: fx(6), borderRadius: fx(10) }}
                        >
                          <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(12), color: '#FFFFFF' }}>Restore</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            if (!pid) return;
                            postsV2Api
                              .remove(pid)
                              .then(() => {
                                setArchivedList((prev) => {
                                  const next = prev.filter((x) => String(x?.id) !== pid);
                                  setArchivedCount(String(next.length));
                                  return next;
                                });
                              })
                              .catch((e: any) => Alert.alert('Delete Failed', e?.message || 'Unable to delete.'));
                          }}
                          style={{ backgroundColor: '#FEE4E2', paddingHorizontal: fx(10), paddingVertical: fx(6), borderRadius: fx(10) }}
                        >
                          <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(12), color: '#D92D20' }}>Delete</Text>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              </ScrollView>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={storyArchiveOpen} transparent animationType="slide" onRequestClose={() => setStoryArchiveOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }} onPress={() => setStoryArchiveOpen(false)}>
          <Pressable style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: fx(22), borderTopRightRadius: fx(22), padding: fx(20), maxHeight: '70%' }} onPress={() => {}}>
            <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(17), color: '#101828', marginBottom: fx(12) }}>
              Story Archive ({storyArchiveList.length})
            </Text>
            {storyArchiveList.length === 0 ? (
              <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(14), color: '#667085', paddingVertical: fx(20), textAlign: 'center' }}>
                No archived stories yet.
              </Text>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: fx(10) }}>
                  {storyArchiveList.map((st: any, idx: number) => {
                    const uri = st?.media?.[0]?.thumbnail_url || st?.media?.[0]?.cdn_url || st?.media?.[0]?.url || st?.mediaUrl;
                    return (
                      <View key={st?.id || idx} style={{ width: fx(104), height: fx(160), borderRadius: fx(14), overflow: 'hidden', backgroundColor: '#F3F4F6' }}>
                        {uri ? <Image source={{ uri: String(uri) }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : null}
                      </View>
                    );
                  })}
                </View>
              </ScrollView>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </SettingsPage>
  );
}

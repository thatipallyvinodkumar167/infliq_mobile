import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Accessibility,
  AlertCircle,
  BadgePercent,
  ChevronLeft,
  ChevronRight,
  FileText,
  Gamepad2,
  HelpCircle,
  KeyRound,
  Languages,
  MoreVertical,
  Settings,
  TrendingUp,
  User,
  UserPlus,
  Users,
} from 'lucide-react-native';
import { useAuth } from '../hooks/useAuth';
import { useTranslation } from '../hooks/useTranslation';
import { userAPI } from '../services/api';

type DestinationKey =
  | 'personal'
  | 'security'
  | 'notifications'
  | 'friends'
  | 'following'
  | 'faq'
  | 'help'
  | 'about'
  | 'verified'
  | 'tools'
  | 'language'
  | 'accessibility'
  | null;

const SERVER_ORIGIN = (process.env.EXPO_PUBLIC_API_URL || 'https://infliq-backend-goexperts.onrender.com/api').replace(/\/api\/?$/, '');

function resolveAvatar(uri?: string | null): string | null {
  if (!uri || typeof uri !== 'string') return null;
  if (uri.startsWith('/')) return `${SERVER_ORIGIN}${uri}`;
  return uri;
}

export default function AccountSettingsScreen() {
  const router = useRouter();
  const { user, updateUser, logout } = useAuth();
  const { changeLanguage } = useTranslation();

  const [activeModal, setActiveModal] = useState<DestinationKey>(null);
  const [nameInput, setNameInput] = useState(user?.name || '');
  const [bioInput, setBioInput] = useState(user?.bio || '');
  const [pushEnabled, setPushEnabled] = useState(true);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [verifiedAlerts, setVerifiedAlerts] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [followingList, setFollowingList] = useState<any[]>([]);
  const [selectedLang, setSelectedLang] = useState('en');

  const avatarUri = resolveAvatar(user?.avatar);
  const isVerified = Boolean((user as any)?.is_verified || (user as any)?.isVerified);

  useEffect(() => {
    AsyncStorage.getItem('app_language').then((v) => {
      if (v) setSelectedLang(v);
    }).catch(() => {});
  }, []);

  const openDestination = async (key: DestinationKey) => {
    if (key === 'following') {
      router.push('/following-list' as any);
      return;
    }
    setActiveModal(key);
  };

  const handleHeaderMenu = () => {
    Alert.alert('Account', user?.username || 'Account options', [
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          await logout?.();
          router.replace('/login');
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const renderRow = (
    label: string,
    icon: React.ReactNode,
    onPress: () => void
  ) => (
    <Pressable key={label} style={styles.menuRow} onPress={onPress}>
      <View style={styles.menuIconWrap}>{icon}</View>
      <Text style={styles.menuLabel}>{label}</Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.sheetContainer}>
        {/* Rounded light-gray top header */}
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.circleBtn} accessibilityLabel="Back">
            <ChevronLeft size={20} color="#111827" />
          </Pressable>
          <View style={styles.headerIdentity}>
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.headerAvatar} />
            ) : (
              <View style={[styles.headerAvatar, styles.avatarPlaceholder]} />
            )}
            <Text style={styles.headerName} numberOfLines={1}>
              {user?.name || user?.username || 'Account'}
            </Text>
          </View>
          <Pressable onPress={handleHeaderMenu} style={styles.circleBtn} accessibilityLabel="More options">
            <MoreVertical size={18} color="#111827" />
          </Pressable>
        </View>

        <View style={styles.headerDivider} />

        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* SECTION A — Account Settings */}
          <Text style={styles.sectionTitle}>Account Settings</Text>
          {renderRow('Personal Information', <User size={20} color="#4B3F6B" />, () => openDestination('personal'))}
          {renderRow('Password & Security', <KeyRound size={20} color="#6B6280" />, () => openDestination('security'))}
          {renderRow('Notification Preferences', <TrendingUp size={20} color="#1E1038" />, () => openDestination('notifications'))}

          <View style={styles.dottedDivider} />

          {/* SECTION B — Community Settings */}
          <Text style={styles.sectionTitle}>Community Settings</Text>
          {renderRow('Friends & Social', <Users size={20} color="#4B3F6B" />, () => openDestination('friends'))}
          {renderRow('Following List', <UserPlus size={20} color="#2D1B4E" />, () => openDestination('following'))}

          <View style={styles.dottedDivider} />

          {/* SECTION C — Other */}
          <Text style={styles.sectionTitle}>Other</Text>
          {renderRow('FAQ', <FileText size={20} color="#6B6280" />, () => openDestination('faq'))}
          {renderRow('Help', <HelpCircle size={20} color="#6B6280" />, () => openDestination('help'))}

          <View style={styles.dottedDivider} />

          {/* SECTION D — More info & Support */}
          <Text style={styles.sectionTitle}>More info & Support</Text>
          {renderRow('About', <AlertCircle size={20} color="#6B6280" />, () => openDestination('about'))}
          {renderRow('Verified', <BadgePercent size={20} color="#6B6280" />, () => openDestination('verified'))}
          {renderRow('Tools', <Settings size={20} color="#6B6280" />, () => openDestination('tools'))}
          {renderRow('Language', <Languages size={20} color="#6B6280" />, () => openDestination('language'))}
          {renderRow('Accessibility', <Gamepad2 size={20} color="#1E1038" />, () => openDestination('accessibility'))}

          <View style={styles.dottedDivider} />

          <Text style={styles.versionFooter}>Version V.01</Text>
        </ScrollView>
      </View>

      {/* Destination Modals */}
      <Modal visible={activeModal !== null} animationType="slide" onRequestClose={() => setActiveModal(null)}>
        <SafeAreaView style={styles.modalScreen} edges={['top']}>
          <View style={styles.modalHeader}>
            <Pressable onPress={() => setActiveModal(null)} style={styles.circleBtn}>
              <ChevronLeft size={20} color="#111827" />
            </Pressable>
            <Text style={styles.modalTitle}>
              {activeModal === 'personal' && 'Personal Information'}
              {activeModal === 'security' && 'Password & Security'}
              {activeModal === 'notifications' && 'Notification Preferences'}
              {activeModal === 'friends' && 'Friends & Social'}
              {activeModal === 'following' && 'Following List'}
              {activeModal === 'faq' && 'FAQ'}
              {activeModal === 'help' && 'Help'}
              {activeModal === 'about' && 'About'}
              {activeModal === 'verified' && 'Verified'}
              {activeModal === 'tools' && 'Tools'}
              {activeModal === 'language' && 'Language'}
              {activeModal === 'accessibility' && 'Accessibility'}
            </Text>
            <View style={{ width: 40 }} />
          </View>
          <View style={styles.headerDivider} />

          <ScrollView contentContainerStyle={styles.modalBody}>
            {activeModal === 'personal' && (
              <View style={styles.card}>
                <Text style={styles.fieldLabel}>Full Name</Text>
                <TextInput value={nameInput} onChangeText={setNameInput} style={styles.input} placeholder="Name" />
                <Text style={styles.fieldLabel}>Email</Text>
                <Text style={styles.readOnlyVal}>{user?.email || 'Not set'}</Text>
                <Text style={styles.fieldLabel}>Bio</Text>
                <TextInput value={bioInput} onChangeText={setBioInput} style={styles.input} placeholder="Bio" multiline />
                <Pressable
                  style={styles.primaryBtn}
                  onPress={async () => {
                    try {
                      await userAPI.updateProfile({ name: nameInput.trim(), bio: bioInput.trim() });
                      await updateUser?.({ name: nameInput.trim(), bio: bioInput.trim() });
                      Alert.alert('Saved', 'Personal information updated.');
                      setActiveModal(null);
                    } catch (e: any) {
                      Alert.alert('Error', e?.message || 'Failed to update');
                    }
                  }}
                >
                  <Text style={styles.primaryBtnText}>Save Changes</Text>
                </Pressable>
              </View>
            )}

            {activeModal === 'security' && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Account Security</Text>
                <Text style={styles.cardSub}>Signed in as {user?.email || user?.username}</Text>
                <Pressable
                  style={[styles.primaryBtn, { backgroundColor: '#EF4444', marginTop: 18 }]}
                  onPress={async () => {
                    setActiveModal(null);
                    await logout?.();
                    router.replace('/login');
                  }}
                >
                  <Text style={styles.primaryBtnText}>Log Out</Text>
                </Pressable>
              </View>
            )}

            {activeModal === 'notifications' && (
              <View style={styles.card}>
                <View style={styles.toggleRow}>
                  <Text style={styles.toggleLabel}>Push Notifications</Text>
                  <Switch value={pushEnabled} onValueChange={setPushEnabled} trackColor={{ true: '#5F03FF' }} />
                </View>
                <View style={styles.toggleRow}>
                  <Text style={styles.toggleLabel}>Email Notifications</Text>
                  <Switch value={emailEnabled} onValueChange={setEmailEnabled} trackColor={{ true: '#5F03FF' }} />
                </View>
              </View>
            )}

            {activeModal === 'friends' && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Friends & Social</Text>
                <Text style={styles.cardSub}>Followers: {(user as any)?.followers_count ?? 0} • Following: {(user as any)?.following_count ?? 0}</Text>
              </View>
            )}

            {activeModal === 'following' && (
              <View style={styles.card}>
                {followingList.length === 0 ? (
                  <Text style={styles.cardSub}>You are not following anyone yet.</Text>
                ) : (
                  followingList.map((u: any) => (
                    <View key={String(u.id)} style={styles.toggleRow}>
                      <Text style={styles.toggleLabel}>{u.username || u.name}</Text>
                    </View>
                  ))
                )}
              </View>
            )}

            {activeModal === 'faq' && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Frequently Asked Questions</Text>
                <Text style={styles.cardSub}>• How do I edit my profile? Open My Profile → Edit Profile.</Text>
                <Text style={styles.cardSub}>• How do I report a post? Tap ••• on any feed post → Report.</Text>
              </View>
            )}

            {activeModal === 'help' && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Help & Support</Text>
                <Text style={styles.cardSub}>Contact Infliq Support at support@infliq.com for account or verification assistance.</Text>
              </View>
            )}

            {activeModal === 'about' && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>About INFLIQ</Text>
                <Text style={styles.cardSub}>Version V.01 — Social Discovery & Creator Platform.</Text>
              </View>
            )}

            {/* Verified Screen — Figma Node 4:24495 */}
            {activeModal === 'verified' && (
              <View>
                <View style={styles.verifiedProfileRow}>
                  {avatarUri ? (
                    <Image source={{ uri: avatarUri }} style={styles.verifiedAvatar} />
                  ) : (
                    <View style={[styles.verifiedAvatar, styles.avatarPlaceholder]} />
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.verifiedName}>{user?.username || user?.name || 'User'}</Text>
                    <Text style={styles.verifiedStatus}>
                      {isVerified ? 'Verified Account ✓' : 'Not Verified'}
                    </Text>
                  </View>
                </View>

                <View style={styles.verifiedPurpleCard}>
                  <Text style={styles.verifiedCardTitle}>Account Verification</Text>
                  <Text style={styles.verifiedCardText}>
                    {isVerified
                      ? 'Your Infliq account is verified with an authentic badge.'
                      : 'Verified badges confirm authenticity for public figures, creators, and brands.'}
                  </Text>
                </View>

                <View style={styles.card}>
                  <Pressable style={styles.toggleRow} onPress={() => Alert.alert('Verification', isVerified ? 'Already verified.' : 'Verification review is managed by Infliq Admin.')}>
                    <Text style={styles.toggleLabel}>Verification Status & Eligibility</Text>
                    <ChevronRight size={18} color="#6B7280" />
                  </Pressable>
                  <View style={styles.toggleRow}>
                    <Text style={styles.toggleLabel}>Show Verification Badge</Text>
                    <Switch value={verifiedAlerts} onValueChange={setVerifiedAlerts} trackColor={{ true: '#5F03FF' }} />
                  </View>
                </View>
              </View>
            )}

            {activeModal === 'tools' && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Creator & Account Tools</Text>
                <Text style={styles.cardSub}>Manage post insights, media uploads, and saved items from your Profile.</Text>
              </View>
            )}

            {activeModal === 'language' && (
              <View style={styles.card}>
                {[
                  { code: 'en', label: 'English' },
                  { code: 'hi', label: 'हिन्दी (Hindi)' },
                  { code: 'te', label: 'తెలుగు (Telugu)' },
                  { code: 'es', label: 'Español' },
                ].map((lang) => (
                  <Pressable
                    key={lang.code}
                    style={styles.toggleRow}
                    onPress={async () => {
                      setSelectedLang(lang.code);
                      await AsyncStorage.setItem('app_language', lang.code).catch(() => {});
                      await changeLanguage?.(lang.code);
                    }}
                  >
                    <Text style={styles.toggleLabel}>{lang.label}</Text>
                    <Text style={{ color: selectedLang === lang.code ? '#5F03FF' : '#9CA3AF', fontWeight: '700' }}>
                      {selectedLang === lang.code ? '✓' : ''}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}

            {activeModal === 'accessibility' && (
              <View style={styles.card}>
                <View style={styles.toggleRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Accessibility size={18} color="#5F03FF" />
                    <Text style={styles.toggleLabel}>Reduce Motion</Text>
                  </View>
                  <Switch value={reduceMotion} onValueChange={setReduceMotion} trackColor={{ true: '#5F03FF' }} />
                </View>
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#E5E7EB',
  },
  sheetContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  header: {
    backgroundColor: '#F4F4F5',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E4E4E7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: '62%',
  },
  headerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  avatarPlaceholder: {
    backgroundColor: '#D1D5DB',
  },
  headerName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  headerDivider: {
    height: 1,
    backgroundColor: '#E5E7EB',
  },
  scroll: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 36,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#111827',
    marginBottom: 14,
    marginTop: 4,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
  },
  menuIconWrap: {
    width: 30,
    alignItems: 'flex-start',
    marginRight: 12,
  },
  menuLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: '#111827',
  },
  dottedDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    borderStyle: 'dashed',
    marginVertical: 16,
  },
  versionFooter: {
    textAlign: 'center',
    fontSize: 13.5,
    color: '#111827',
    marginTop: 8,
  },
  modalScreen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  modalHeader: {
    backgroundColor: '#F4F4F5',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },
  modalBody: {
    padding: 20,
  },
  card: {
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 8,
  },
  cardSub: {
    fontSize: 14,
    color: '#4B5563',
    marginBottom: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 10,
    marginBottom: 4,
  },
  readOnlyVal: {
    fontSize: 14,
    color: '#111827',
    paddingVertical: 6,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: '#111827',
  },
  primaryBtn: {
    backgroundColor: '#5F03FF',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  toggleLabel: {
    fontSize: 15,
    color: '#111827',
  },
  verifiedProfileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
  },
  verifiedAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  verifiedName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },
  verifiedStatus: {
    fontSize: 13,
    color: '#5F03FF',
    fontWeight: '600',
    marginTop: 2,
  },
  verifiedPurpleCard: {
    backgroundColor: '#F3EEFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  verifiedCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#3B0764',
    marginBottom: 6,
  },
  verifiedCardText: {
    fontSize: 13.5,
    color: '#4C1D95',
    lineHeight: 19,
  },
});

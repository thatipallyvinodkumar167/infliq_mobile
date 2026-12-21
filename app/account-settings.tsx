import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTheme, type ThemeMode } from '../theme';
import { authApi, engagementApi, paymentApi, socialApi, type FullUserProfile } from '../services/api';
import { InfliqButton, InfliqInput } from '../components/ui/InfliqAuthPrimitives';

type SettingsSection =
  | 'hub'
  | 'personal'
  | 'security'
  | 'notifications'
  | 'social'
  | 'verified'
  | 'tools'
  | 'language'
  | 'accessibility'
  | 'faq'
  | 'about';

const LANGUAGES = [
  'English (US)',
  'English (UK)',
  'Hindi',
  'Spanish',
  'French',
  'German',
  'Portuguese',
  'Indonesian',
  'Italian',
  'Japanese',
];

const NOTIFICATION_ITEMS: Array<{ key: string; label: string; desc: string }> = [
  { key: 'likes', label: 'Likes & Reactions', desc: 'When someone likes your post or comment' },
  { key: 'comments', label: 'Comments & Replies', desc: 'New comments on your posts and threads' },
  { key: 'followers', label: 'New Followers', desc: 'When someone starts following you' },
  { key: 'mentions', label: 'Mentions & Tags', desc: 'When someone mentions @you' },
  { key: 'directMessages', label: 'Direct Messages', desc: 'Incoming chat messages and requests' },
  { key: 'liveAndVideos', label: 'Shorts & Vision', desc: 'Uploads from creators you follow' },
  { key: 'marketingAndUpdates', label: 'Product Updates', desc: 'New INFLIQ features and announcements' },
];

const ACCESSIBILITY_ITEMS: Array<{ key: string; label: string; desc: string }> = [
  { key: 'reduceMotion', label: 'Reduce Motion', desc: 'Minimize animations and transitions' },
  { key: 'highContrast', label: 'High Contrast', desc: 'Increase border and text contrast' },
  { key: 'autoCaptions', label: 'Auto Captions', desc: 'Show subtitles on Shorts and Vision videos' },
  { key: 'largerText', label: 'Larger Text', desc: 'Scale body copy for easier reading' },
  { key: 'screenReaderHints', label: 'Screen Reader Hints', desc: 'Extra labels for assistive tools' },
];

const FAQ_ITEMS = [
  {
    q: 'How do I get the INFLIQ Verified badge?',
    a: 'Open Settings → Verified, complete the checklist (verified email/phone & profile photo), and submit your official ID or brand document for review.',
  },
  {
    q: 'What is a Ghost Note?',
    a: 'Ghost Notes let you share short thoughts anonymously with the community while keeping moderation safeguards active.',
  },
  {
    q: 'How do Creator Tips & Boosts work?',
    a: 'INFLIQ uses Easebuzz for secure payments. You can manage orders under Tools & Account Management.',
  },
  {
    q: 'Can I switch between Light Mode and Dark Mode?',
    a: 'Yes! Go to Accessibility & Appearance or tap the sun/moon icon in the top-right corner of your Profile.',
  },
];

export default function AccountSettingsScreen() {
  const { theme, mode, setMode } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ section?: string }>();

  const [section, setSection] = useState<SettingsSection>(
    (params.section as SettingsSection) || 'hub'
  );
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Personal Information
  const [profile, setProfile] = useState<FullUserProfile | null>(null);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [bio, setBio] = useState('');

  // Security
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [loginAlertsEnabled, setLoginAlertsEnabled] = useState(true);
  const [sessions, setSessions] = useState<Array<Record<string, unknown>>>([]);

  // Preferences
  const [notifPrefs, setNotifPrefs] = useState<Record<string, boolean>>({});
  const [selectedLang, setSelectedLang] = useState('English (US)');
  const [a11yPrefs, setA11yPrefs] = useState<Record<string, boolean>>({});

  // Friends & Social privacy
  const [privacy, setPrivacy] = useState<Record<string, boolean>>({
    isPrivate: false,
    showActivityStatus: true,
    allowContactSync: false,
    allowMessagesFromEveryone: true,
    allowCommentsFromEveryone: true,
    allowTagging: true,
  });

  // Verified
  const [isVerified, setIsVerified] = useState(false);
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});
  const [latestRequest, setLatestRequest] = useState<Record<string, unknown> | null>(null);
  const [verFullName, setVerFullName] = useState('');
  const [verCategory, setVerCategory] = useState<'creator' | 'public_figure' | 'brand' | 'media'>('creator');
  const [verDocUrl, setVerDocUrl] = useState('');

  // Tools & Account Management
  const [accountType, setAccountType] = useState<'personal' | 'creator' | 'business'>('personal');
  const [activityCount, setActivityCount] = useState<number | null>(null);
  const [deletePassword, setDeletePassword] = useState('');

  const loadSectionData = useCallback(async (sec: SettingsSection) => {
    setLoading(true);
    try {
      if (sec === 'personal' || sec === 'tools' || sec === 'hub') {
        const res = await authApi.getMe();
        setProfile(res.user);
        setName(res.user.name || '');
        setUsername(res.user.username || '');
        setEmail(res.user.email || '');
        setPhone(res.user.phone || '');
        setLocation(res.user.location || '');
        setBio(res.user.bio || '');
        setAccountType(res.user.accountType || 'personal');
      }
      if (sec === 'security') {
        const res = await authApi.getSecurityOverview();
        setTwoFactorEnabled(Boolean(res.security?.twoFactorEnabled));
        setLoginAlertsEnabled(res.security?.loginAlertsEnabled !== false);
        setSessions(res.sessions || []);
      }
      if (sec === 'notifications' || sec === 'language' || sec === 'accessibility') {
        const res = await authApi.getPreferences();
        const prefs = res.preferences || {};
        if (prefs.notifications && typeof prefs.notifications === 'object') {
          setNotifPrefs(prefs.notifications as Record<string, boolean>);
        }
        if (prefs.language && typeof prefs.language === 'object') {
          const langObj = prefs.language as { appLanguage?: string };
          if (langObj.appLanguage) setSelectedLang(langObj.appLanguage);
        }
        if (prefs.accessibility && typeof prefs.accessibility === 'object') {
          setA11yPrefs(prefs.accessibility as Record<string, boolean>);
        }
      }
      if (sec === 'social') {
        const res = await socialApi.getPrivacy();
        const p = res.privacy || {};
        setPrivacy({
          isPrivate: Boolean(p.isPrivate ?? p.is_private),
          showActivityStatus: p.showActivityStatus !== false && p.show_activity_status !== false,
          allowContactSync: Boolean(p.allowContactSync ?? p.allow_contact_sync),
          allowMessagesFromEveryone: p.allowMessagesFromEveryone !== false,
          allowCommentsFromEveryone: p.allowCommentsFromEveryone !== false,
          allowTagging: p.allowTagging !== false,
        });
      }
      if (sec === 'verified') {
        const res = await authApi.getVerificationStatus();
        setIsVerified(Boolean(res.isVerified));
        setChecklist(res.checklist || {});
        setLatestRequest(res.latestRequest || null);
      }
      if (sec === 'tools') {
        const act = await engagementApi.myActivity().catch(() => null);
        if (act?.activity) {
          const total = Object.values(act.activity).reduce(
            (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
            0
          );
          setActivityCount(total);
        }
      }
    } catch {
      // Keep UI usable even if offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSectionData(section);
  }, [section, loadSectionData]);

  const goBack = () => {
    if (section !== 'hub') {
      setSection('hub');
    } else {
      router.back();
    }
  };

  const titleMap: Record<SettingsSection, string> = {
    hub: 'Profile Settings',
    personal: 'Personal Information',
    security: 'Password & Security',
    notifications: 'Notification Preferences',
    social: 'Friends & Social',
    verified: 'INFLIQ Verified',
    tools: 'Tools & Account Management',
    language: 'Language',
    accessibility: 'Accessibility & Appearance',
    faq: 'Help & FAQ',
    about: 'About INFLIQ',
  };

  const handleSavePersonal = async () => {
    setSaving(true);
    try {
      const res = await authApi.updateMe({ name, username, email, phone, location, bio });
      setProfile(res.user);
      Alert.alert('Saved', 'Personal information updated.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || newPassword !== confirmPassword) {
      Alert.alert('Validation', 'Enter current password and matching new passwords.');
      return;
    }
    setSaving(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword, confirmPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      Alert.alert('Updated', 'Your password has been changed.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to change password');
    } finally {
      setSaving(false);
    }
  };

  const toggleSecurityFlag = async (key: 'twoFactorEnabled' | 'loginAlertsEnabled', val: boolean) => {
    if (key === 'twoFactorEnabled') setTwoFactorEnabled(val);
    else setLoginAlertsEnabled(val);
    try {
      await authApi.updateSecurity({ [key]: val });
    } catch {
      if (key === 'twoFactorEnabled') setTwoFactorEnabled(!val);
      else setLoginAlertsEnabled(!val);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    try {
      await authApi.revokeSession(sessionId);
      setSessions((prev) => prev.filter((s) => String(s.id) !== sessionId));
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not revoke session');
    }
  };

  const toggleNotification = async (key: string, val: boolean) => {
    setNotifPrefs((prev) => ({ ...prev, [key]: val }));
    try {
      await authApi.updateNotificationPreferences({ [key]: val });
    } catch {
      setNotifPrefs((prev) => ({ ...prev, [key]: !val }));
    }
  };

  const togglePrivacy = async (key: string, val: boolean) => {
    setPrivacy((prev) => ({ ...prev, [key]: val }));
    try {
      await socialApi.updatePrivacy({ [key]: val });
    } catch {
      setPrivacy((prev) => ({ ...prev, [key]: !val }));
    }
  };

  const handleSubmitVerification = async () => {
    if (!verFullName.trim() || !verDocUrl.trim()) {
      Alert.alert('Required', 'Please enter your full legal name and document URL.');
      return;
    }
    setSaving(true);
    try {
      const res = await authApi.submitVerificationRequest({
        fullName: verFullName.trim(),
        category: verCategory,
        documentType: 'national_id',
        documentUrl: verDocUrl.trim(),
      });
      setLatestRequest(res.request);
      Alert.alert('Submitted', 'Your verification request is now under review.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to submit request');
    } finally {
      setSaving(false);
    }
  };

  const handleSwitchAccountType = async (nextType: 'personal' | 'creator' | 'business') => {
    setAccountType(nextType);
    try {
      await authApi.updateAccountType(nextType);
      Alert.alert('Updated', `Account switched to ${nextType}.`);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to switch account type');
    }
  };

  const handleEasebuzzBoost = async () => {
    setSaving(true);
    try {
      const res = await paymentApi.createOrder({
        amountMinor: 9900,
        purpose: 'badge',
        firstname: profile?.name || 'INFLIQ User',
        email: profile?.email || 'user@infliq.com',
        phone: profile?.phone || '9999999999',
      });
      if (res.checkout?.paymentUrl) {
        Alert.alert(
          'Easebuzz Checkout Ready',
          `Transaction ${res.checkout.txnid} created. Open payment page?`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open', onPress: () => Linking.openURL(res.checkout.paymentUrl).catch(() => {}) },
          ]
        );
      }
    } catch (err) {
      Alert.alert('Payment Error', err instanceof Error ? err.message : 'Could not initiate Easebuzz order');
    } finally {
      setSaving(false);
    }
  };

  const handleDataExport = async () => {
    try {
      await authApi.requestDataExport('json');
      Alert.alert('Export Requested', 'Your JSON data export has been queued.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to request export');
    }
  };

  const handleDeactivate = () => {
    Alert.alert('Deactivate Account', 'You can reactivate anytime by signing back in. Continue?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Deactivate',
        style: 'destructive',
        onPress: async () => {
          await authApi.deactivateAccount().catch(() => {});
          await authApi.logout();
          router.replace('/login' as never);
        },
      },
    ]);
  };

  const handleDeleteAccount = async () => {
    if (!deletePassword) {
      Alert.alert('Password Required', 'Enter your password to schedule account deletion.');
      return;
    }
    try {
      const res = await authApi.requestAccountDeletion(deletePassword, 'User requested');
      Alert.alert('Scheduled', `Account deletion scheduled for ${res.scheduledFor}.`);
      setDeletePassword('');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to schedule deletion');
    }
  };

  const handleSelectLanguage = async (lang: string) => {
    setSelectedLang(lang);
    try {
      await authApi.updateLanguage(lang);
    } catch {
      // Keep local selection
    }
  };

  const toggleAccessibility = async (key: string, val: boolean) => {
    setA11yPrefs((prev) => ({ ...prev, [key]: val }));
    try {
      await authApi.updateAccessibility({ [key]: val });
    } catch {
      setA11yPrefs((prev) => ({ ...prev, [key]: !val }));
    }
  };

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out of INFLIQ?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          await authApi.logout();
          router.replace('/login' as never);
        },
      },
    ]);
  };

  const renderHubRow = (
    icon: keyof typeof Ionicons.glyphMap,
    label: string,
    subtitle: string,
    onPress: () => void,
    danger = false
  ) => (
    <TouchableOpacity
      key={label}
      onPress={onPress}
      style={[
        styles.rowItem,
        {
          backgroundColor: theme.colors.surfaceCard,
          borderColor: theme.colors.borderSubtle,
        },
      ]}
    >
      <View
        style={[
          styles.rowIconBox,
          {
            backgroundColor: danger ? `${theme.colors.danger}18` : `${theme.colors.primary}15`,
          },
        ]}
      >
        <Ionicons
          name={icon}
          size={20}
          color={danger ? theme.colors.danger : theme.colors.primary}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Text
          style={[
            styles.rowTitle,
            { color: danger ? theme.colors.danger : theme.colors.textPrimary },
          ]}
        >
          {label}
        </Text>
        <Text style={[styles.rowSub, { color: theme.colors.textSecondary }]}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.surfaceDefault }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: theme.colors.borderSubtle }]}>
        <TouchableOpacity onPress={goBack} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.textPrimary }]} numberOfLines={1}>
          {titleMap[section]}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          {section === 'hub' && (
            <View style={{ gap: 10 }}>
              <Text style={[styles.groupLabel, { color: theme.colors.textSecondary }]}>ACCOUNT</Text>
              {renderHubRow('person-outline', 'Personal Information', 'Name, username, email, phone & bio', () => setSection('personal'))}
              {renderHubRow('lock-closed-outline', 'Password & Security', 'Password, 2FA, login alerts & sessions', () => setSection('security'))}
              {renderHubRow('notifications-outline', 'Notification Preferences', 'Push & in-app alert controls', () => setSection('notifications'))}
              {renderHubRow('people-outline', 'Friends & Social', 'Privacy, activity status & interactions', () => setSection('social'))}
              {renderHubRow('person-add-outline', 'Following List', 'Manage accounts you follow', () => router.push('/following-list' as never))}
              {renderHubRow('checkmark-circle-outline', 'INFLIQ Verified', 'Verification badge & application', () => setSection('verified'))}

              <Text style={[styles.groupLabel, { color: theme.colors.textSecondary, marginTop: 12 }]}>
                PREFERENCES & TOOLS
              </Text>
              {renderHubRow('construct-outline', 'Tools & Account Management', 'Account type, data export, Easebuzz & deletion', () => setSection('tools'))}
              {renderHubRow('language-outline', 'Language', selectedLang, () => setSection('language'))}
              {renderHubRow('color-palette-outline', 'Accessibility & Appearance', `Theme: ${mode.toUpperCase()} · Motion & captions`, () => setSection('accessibility'))}

              <Text style={[styles.groupLabel, { color: theme.colors.textSecondary, marginTop: 12 }]}>
                SUPPORT
              </Text>
              {renderHubRow('help-circle-outline', 'Help & FAQ', 'Common questions & guidance', () => setSection('faq'))}
              {renderHubRow('information-circle-outline', 'About INFLIQ', 'Version & platform details', () => setSection('about'))}

              <View style={{ marginTop: 12 }}>
                {renderHubRow('log-out-outline', 'Log Out', 'Sign out on this device', handleLogout, true)}
              </View>
            </View>
          )}

          {section === 'personal' && (
            <View style={{ gap: 14 }}>
              <InfliqInput label="Full Name" value={name} onChangeText={setName} placeholder="Your name" />
              <InfliqInput label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" placeholder="username" />
              <InfliqInput label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="you@example.com" />
              <InfliqInput label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+91 98765 43210" />
              <InfliqInput label="Location" value={location} onChangeText={setLocation} placeholder="City, Country" />
              <InfliqInput label="Bio" value={bio} onChangeText={setBio} placeholder="Tell people about yourself" multiline />
              <InfliqButton title="Save Changes" onPress={handleSavePersonal} loading={saving} />
            </View>
          )}

          {section === 'security' && (
            <View style={{ gap: 16 }}>
              <View style={[styles.card, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle }]}>
                <Text style={[styles.cardTitle, { color: theme.colors.textPrimary }]}>Change Password</Text>
                <InfliqInput label="Current Password" value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry placeholder="••••••••" />
                <InfliqInput label="New Password" value={newPassword} onChangeText={setNewPassword} secureTextEntry placeholder="Min 8 characters" />
                <InfliqInput label="Confirm New Password" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry placeholder="Repeat new password" />
                <InfliqButton title="Update Password" onPress={handleChangePassword} loading={saving} />
              </View>

              <View style={[styles.card, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle }]}>
                <View style={styles.toggleRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: theme.colors.textPrimary }]}>Two-Factor Authentication (2FA)</Text>
                    <Text style={[styles.rowSub, { color: theme.colors.textSecondary }]}>Require OTP verification on new logins</Text>
                  </View>
                  <Switch value={twoFactorEnabled} onValueChange={(v) => toggleSecurityFlag('twoFactorEnabled', v)} trackColor={{ true: theme.colors.primary }} />
                </View>
                <View style={styles.toggleRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: theme.colors.textPrimary }]}>Login Alerts</Text>
                    <Text style={[styles.rowSub, { color: theme.colors.textSecondary }]}>Notify me of unrecognized sign-ins</Text>
                  </View>
                  <Switch value={loginAlertsEnabled} onValueChange={(v) => toggleSecurityFlag('loginAlertsEnabled', v)} trackColor={{ true: theme.colors.primary }} />
                </View>
              </View>

              <View style={[styles.card, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle }]}>
                <Text style={[styles.cardTitle, { color: theme.colors.textPrimary }]}>Active Sessions ({sessions.length})</Text>
                {sessions.length === 0 ? (
                  <Text style={[styles.rowSub, { color: theme.colors.textSecondary }]}>Current device session active.</Text>
                ) : (
                  sessions.map((s, idx) => (
                    <View key={String(s.id ?? idx)} style={styles.sessionRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.rowTitle, { color: theme.colors.textPrimary }]}>
                          {String(s.deviceName ?? s.userAgent ?? 'Mobile Device')}
                        </Text>
                        <Text style={[styles.rowSub, { color: theme.colors.textSecondary }]}>
                          {String(s.ipAddress ?? 'Active session')}
                        </Text>
                      </View>
                      <TouchableOpacity onPress={() => handleRevokeSession(String(s.id))}>
                        <Text style={{ color: theme.colors.danger, fontWeight: '600', fontSize: 13 }}>Revoke</Text>
                      </TouchableOpacity>
                    </View>
                  ))
                )}
              </View>
            </View>
          )}

          {section === 'notifications' && (
            <View style={[styles.card, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle }]}>
              {NOTIFICATION_ITEMS.map((item) => (
                <View key={item.key} style={styles.toggleRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: theme.colors.textPrimary }]}>{item.label}</Text>
                    <Text style={[styles.rowSub, { color: theme.colors.textSecondary }]}>{item.desc}</Text>
                  </View>
                  <Switch
                    value={notifPrefs[item.key] !== false}
                    onValueChange={(v) => toggleNotification(item.key, v)}
                    trackColor={{ true: theme.colors.primary }}
                  />
                </View>
              ))}
            </View>
          )}

          {section === 'social' && (
            <View style={[styles.card, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle }]}>
              {[
                { key: 'isPrivate', label: 'Private Account', desc: 'Only approved followers can see your posts' },
                { key: 'showActivityStatus', label: 'Show Activity Status', desc: 'Let friends see when you were last active' },
                { key: 'allowContactSync', label: 'Connect Contacts', desc: 'Find people you know on INFLIQ' },
                { key: 'allowMessagesFromEveryone', label: 'Messages from Everyone', desc: 'Allow non-followers to send requests' },
                { key: 'allowCommentsFromEveryone', label: 'Comments from Everyone', desc: 'Anyone can comment on public posts' },
                { key: 'allowTagging', label: 'Allow Tagging', desc: 'Let others tag you in photos and shorts' },
              ].map((item) => (
                <View key={item.key} style={styles.toggleRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: theme.colors.textPrimary }]}>{item.label}</Text>
                    <Text style={[styles.rowSub, { color: theme.colors.textSecondary }]}>{item.desc}</Text>
                  </View>
                  <Switch
                    value={Boolean(privacy[item.key])}
                    onValueChange={(v) => togglePrivacy(item.key, v)}
                    trackColor={{ true: theme.colors.primary }}
                  />
                </View>
              ))}
            </View>
          )}

          {section === 'verified' && (
            <View style={{ gap: 14 }}>
              <View style={[styles.card, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Ionicons name="checkmark-circle" size={28} color={theme.colors.accentCyan} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: theme.colors.textPrimary }]}>
                      {isVerified ? 'You are INFLIQ Verified' : 'Apply for INFLIQ Verified'}
                    </Text>
                    <Text style={[styles.rowSub, { color: theme.colors.textSecondary }]}>
                      {latestRequest
                        ? `Latest request status: ${String(latestRequest.status ?? 'pending').toUpperCase()}`
                        : 'Confirm your identity to unlock the Verified feed and badge.'}
                    </Text>
                  </View>
                </View>
                {Object.entries(checklist).map(([k, ok]) => (
                  <View key={k} style={styles.checkRow}>
                    <Ionicons
                      name={ok ? 'checkmark-circle' : 'ellipse-outline'}
                      size={18}
                      color={ok ? theme.colors.success : theme.colors.textMuted}
                    />
                    <Text style={[styles.rowSub, { color: theme.colors.textPrimary }]}>{k}</Text>
                  </View>
                ))}
              </View>

              {!isVerified && (
                <View style={[styles.card, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle }]}>
                  <Text style={[styles.cardTitle, { color: theme.colors.textPrimary }]}>Verification Application</Text>
                  <View style={styles.chipRow}>
                    {(['creator', 'public_figure', 'brand', 'media'] as const).map((cat) => (
                      <TouchableOpacity
                        key={cat}
                        onPress={() => setVerCategory(cat)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: verCategory === cat ? theme.colors.primary : theme.colors.surfaceSubtle,
                            borderColor: verCategory === cat ? theme.colors.primary : theme.colors.borderDefault,
                          },
                        ]}
                      >
                        <Text style={{ color: verCategory === cat ? '#FFF' : theme.colors.textPrimary, fontSize: 12, fontWeight: '600' }}>
                          {cat.replace('_', ' ')}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <InfliqInput label="Full Legal Name" value={verFullName} onChangeText={setVerFullName} placeholder="As on government ID" />
                  <InfliqInput label="Document URL (S3 / Drive)" value={verDocUrl} onChangeText={setVerDocUrl} autoCapitalize="none" placeholder="https://..." />
                  <InfliqButton title="Submit Application" onPress={handleSubmitVerification} loading={saving} />
                </View>
              )}
            </View>
          )}

          {section === 'tools' && (
            <View style={{ gap: 14 }}>
              <View style={[styles.card, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle }]}>
                <Text style={[styles.cardTitle, { color: theme.colors.textPrimary }]}>Account Type</Text>
                <View style={styles.chipRow}>
                  {(['personal', 'creator', 'business'] as const).map((t) => (
                    <TouchableOpacity
                      key={t}
                      onPress={() => handleSwitchAccountType(t)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: accountType === t ? theme.colors.primary : theme.colors.surfaceSubtle,
                          borderColor: accountType === t ? theme.colors.primary : theme.colors.borderDefault,
                        },
                      ]}
                    >
                      <Text style={{ color: accountType === t ? '#FFF' : theme.colors.textPrimary, fontSize: 13, fontWeight: '600' }}>
                        {t.charAt(0).toUpperCase() + t.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={[styles.card, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle }]}>
                <Text style={[styles.cardTitle, { color: theme.colors.textPrimary }]}>Creator & Payments (Easebuzz)</Text>
                <Text style={[styles.rowSub, { color: theme.colors.textSecondary }]}>
                  Activity events logged: {activityCount ?? '—'}
                </Text>
                <InfliqButton title="Creator Badge / Boost (₹99)" onPress={handleEasebuzzBoost} loading={saving} />
                <InfliqButton title="Request My Data Export (JSON)" variant="outline" onPress={handleDataExport} />
              </View>

              <View style={[styles.card, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.danger }]}>
                <Text style={[styles.cardTitle, { color: theme.colors.danger }]}>Danger Zone</Text>
                <InfliqButton title="Temporarily Deactivate Account" variant="outline" onPress={handleDeactivate} />
                <InfliqInput
                  label="Password to Delete Account"
                  value={deletePassword}
                  onChangeText={setDeletePassword}
                  secureTextEntry
                  placeholder="Enter password"
                />
                <TouchableOpacity
                  onPress={handleDeleteAccount}
                  style={[styles.dangerBtn, { backgroundColor: theme.colors.danger }]}
                >
                  <Text style={{ color: '#FFF', fontWeight: '700' }}>Schedule Permanent Deletion</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {section === 'language' && (
            <View style={[styles.card, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle }]}>
              {LANGUAGES.map((lang) => {
                const active = selectedLang === lang;
                return (
                  <TouchableOpacity
                    key={lang}
                    onPress={() => handleSelectLanguage(lang)}
                    style={styles.langRow}
                  >
                    <Text style={[styles.rowTitle, { color: theme.colors.textPrimary }]}>{lang}</Text>
                    {active ? (
                      <Ionicons name="checkmark-circle" size={22} color={theme.colors.primary} />
                    ) : (
                      <Ionicons name="ellipse-outline" size={20} color={theme.colors.borderDefault} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {section === 'accessibility' && (
            <View style={{ gap: 14 }}>
              <View style={[styles.card, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle }]}>
                <Text style={[styles.cardTitle, { color: theme.colors.textPrimary }]}>Appearance (Light / Dark Mode)</Text>
                <View style={styles.chipRow}>
                  {(['light', 'dark', 'system'] as ThemeMode[]).map((m) => (
                    <TouchableOpacity
                      key={m}
                      onPress={() => setMode(m)}
                      style={[
                        styles.chip,
                        {
                          flex: 1,
                          alignItems: 'center',
                          backgroundColor: mode === m ? theme.colors.primary : theme.colors.surfaceSubtle,
                          borderColor: mode === m ? theme.colors.primary : theme.colors.borderDefault,
                        },
                      ]}
                    >
                      <Text style={{ color: mode === m ? '#FFF' : theme.colors.textPrimary, fontWeight: '700', fontSize: 13 }}>
                        {m.charAt(0).toUpperCase() + m.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={[styles.card, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle }]}>
                {ACCESSIBILITY_ITEMS.map((item) => (
                  <View key={item.key} style={styles.toggleRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.rowTitle, { color: theme.colors.textPrimary }]}>{item.label}</Text>
                      <Text style={[styles.rowSub, { color: theme.colors.textSecondary }]}>{item.desc}</Text>
                    </View>
                    <Switch
                      value={Boolean(a11yPrefs[item.key])}
                      onValueChange={(v) => toggleAccessibility(item.key, v)}
                      trackColor={{ true: theme.colors.primary }}
                    />
                  </View>
                ))}
              </View>
            </View>
          )}

          {section === 'faq' && (
            <View style={{ gap: 12 }}>
              {FAQ_ITEMS.map((item) => (
                <View
                  key={item.q}
                  style={[styles.card, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle }]}
                >
                  <Text style={[styles.cardTitle, { color: theme.colors.textPrimary }]}>{item.q}</Text>
                  <Text style={[styles.rowSub, { color: theme.colors.textSecondary, lineHeight: 20 }]}>{item.a}</Text>
                </View>
              ))}
            </View>
          )}

          {section === 'about' && (
            <View style={[styles.card, { backgroundColor: theme.colors.surfaceCard, borderColor: theme.colors.borderSubtle }]}>
              <Text style={[styles.cardTitle, { color: theme.colors.textPrimary }]}>INFLIQ Social Platform</Text>
              <Text style={[styles.rowSub, { color: theme.colors.textSecondary, lineHeight: 20 }]}>
                Version 1.0.0 (Phase 1 Launch){'\n'}
                Built with Light & Dark Figma Design System, real-time feeds, Shorts & Vision, Ghost Notes, and Easebuzz creator payments.
              </Text>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  body: { padding: 16, paddingBottom: 40 },
  groupLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginBottom: 2 },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  rowIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  rowSub: { fontSize: 12, marginTop: 2 },
  card: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 4,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  dangerBtn: {
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

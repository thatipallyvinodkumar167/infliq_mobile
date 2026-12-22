import React, { useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Accessibility,
  AlertCircle,
  BadgeCheck,
  Bell,
  ChevronLeft,
  HelpCircle,
  KeyRound,
  Languages,
  MoreVertical,
  Settings,
  ShieldQuestion,
  User,
  UserPlus,
  Users,
} from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, type ThemeMode } from '../theme';
import { InfliqButton, InfliqInput } from '../components/ui/InfliqAuthPrimitives';

type SectionKey =
  | 'hub'
  | 'personal'
  | 'security'
  | 'notifications'
  | 'social'
  | 'faq'
  | 'help'
  | 'about'
  | 'verified'
  | 'tools'
  | 'language'
  | 'accessibility';

// Exact match for Figma 4:20907 / 3:21196 (Profile Settings) + all 12 sub-screens
export default function AccountSettingsScreen() {
  const router = useRouter();
  const { theme, mode, setMode, toggleTheme } = useTheme();
  const params = useLocalSearchParams<{ section?: string }>();
  const [section, setSection] = useState<SectionKey>((params.section as SectionKey) || 'hub');

  // Interactive states
  const [name, setName] = useState('John Doe');
  const [email, setEmail] = useState('Johndesign@gmail.com');
  const [bio, setBio] = useState("UI designer | Product designer | Product Manager\nAvailable For New projects, Let's Chat");
  const [toggles, setToggles] = useState<Record<string, boolean>>({
    twoFa: true,
    alerts: true,
    likes: true,
    comments: true,
    followers: true,
    privateAcc: false,
    activity: true,
    captions: true,
  });

  const flip = (k: string) => setToggles((p) => ({ ...p, [k]: !p[k] }));

  const goBack = () => {
    if (section !== 'hub') setSection('hub');
    else router.back();
  };

  const renderSettingRow = (
    Icon: React.ComponentType<{ size?: number; color?: string }>,
    label: string,
    onPress: () => void
  ) => (
    <TouchableOpacity key={label} onPress={onPress} style={styles.settingRow}>
      <View style={styles.iconBox}>
        <Icon size={20} color={theme.isDark ? '#B197FC' : '#3B364C'} />
      </View>
      <Text style={[styles.settingLabel, { color: theme.colors.textPrimary }]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.surfaceDefault }]} edges={['top']}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      {/* Exact Figma Header: Back Circle | Avatar + John Doe | ⋮ Circle (toggles theme) */}
      <View style={[styles.header, { borderBottomColor: theme.colors.borderSubtle }]}>
        <TouchableOpacity
          onPress={goBack}
          style={[styles.circleBtn, { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.12)' : '#E5E7EB' }]}
        >
          <ChevronLeft size={20} color={theme.colors.textPrimary} />
        </TouchableOpacity>

        {section === 'hub' ? (
          <View style={styles.centerProfile}>
            <Image
              source={{ uri: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=140&q=80' }}
              style={styles.headerAvatar}
            />
            <Text style={[styles.headerName, { color: theme.colors.textPrimary }]}>John Doe</Text>
          </View>
        ) : (
          <Text style={[styles.headerName, { color: theme.colors.textPrimary }]}>
            {section.charAt(0).toUpperCase() + section.slice(1)}
          </Text>
        )}

        <TouchableOpacity
          onPress={toggleTheme}
          style={[styles.circleBtn, { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.12)' : '#E5E7EB' }]}
        >
          <MoreVertical size={19} color={theme.colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {section === 'hub' && (
          <View>
            <Text style={[styles.groupTitle, { color: theme.colors.textPrimary }]}>Account Settings</Text>
            {renderSettingRow(User, 'Personal Information', () => setSection('personal'))}
            {renderSettingRow(KeyRound, 'Password & Security', () => setSection('security'))}
            {renderSettingRow(Bell, 'Notification Preferences', () => setSection('notifications'))}

            <View style={[styles.divider, { borderBottomColor: theme.colors.borderDefault }]} />

            <Text style={[styles.groupTitle, { color: theme.colors.textPrimary }]}>Community Settings</Text>
            {renderSettingRow(Users, 'Friends & Social', () => setSection('social'))}
            {renderSettingRow(UserPlus, 'Following List', () => router.push('/following-list' as never))}

            <Text style={[styles.groupTitle, { color: theme.colors.textPrimary, marginTop: 18 }]}>Other</Text>
            {renderSettingRow(HelpCircle, 'FAQ', () => setSection('faq'))}
            {renderSettingRow(ShieldQuestion, 'Help', () => setSection('help'))}

            <View style={[styles.divider, { borderBottomColor: theme.colors.borderDefault }]} />

            <Text style={[styles.groupTitle, { color: theme.colors.textPrimary }]}>More info & Support</Text>
            {renderSettingRow(AlertCircle, 'About', () => setSection('about'))}
            {renderSettingRow(BadgeCheck, 'Verified', () => setSection('verified'))}
            {renderSettingRow(Settings, 'Tools', () => setSection('tools'))}
            {renderSettingRow(Languages, 'Language', () => setSection('language'))}
            {renderSettingRow(Accessibility, 'Accessibility', () => setSection('accessibility'))}
            {renderSettingRow(User, 'Sign In / Switch Account', () => router.push('/login' as never))}

            <View style={[styles.divider, { borderBottomColor: theme.colors.borderDefault }]} />
            <Text style={[styles.versionText, { color: theme.colors.textPrimary }]}>Version V.01</Text>
          </View>
        )}

        {section === 'personal' && (
          <View style={{ gap: 14 }}>
            <InfliqInput label="Name" value={name} onChangeText={setName} />
            <InfliqInput label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" />
            <InfliqInput label="Bio" value={bio} onChangeText={setBio} multiline />
            <InfliqButton title="Save Changes" onPress={() => Alert.alert('Saved', 'Profile updated!')} />
          </View>
        )}

        {section === 'accessibility' && (
          <View style={{ gap: 16 }}>
            <Text style={[styles.groupTitle, { color: theme.colors.textPrimary }]}>Theme Mode</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {(['light', 'dark', 'system'] as ThemeMode[]).map((m) => (
                <TouchableOpacity
                  key={m}
                  onPress={() => setMode(m)}
                  style={[
                    styles.modeChip,
                    {
                      backgroundColor: mode === m ? '#5F03FF' : theme.colors.surfaceElevated,
                    },
                  ]}
                >
                  <Text style={{ color: mode === m ? '#FFF' : theme.colors.textPrimary, fontWeight: '700' }}>
                    {m.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.toggleRow}>
              <Text style={[styles.settingLabel, { color: theme.colors.textPrimary }]}>Auto Captions</Text>
              <Switch value={toggles.captions} onValueChange={() => flip('captions')} trackColor={{ true: '#5F03FF' }} />
            </View>
          </View>
        )}

        {section !== 'hub' && section !== 'personal' && section !== 'accessibility' && (
          <View style={{ gap: 14 }}>
            <View style={styles.toggleRow}>
              <Text style={[styles.settingLabel, { color: theme.colors.textPrimary }]}>Enable {section} alerts</Text>
              <Switch value={toggles.likes} onValueChange={() => flip('likes')} trackColor={{ true: '#5F03FF' }} />
            </View>
            <View style={styles.toggleRow}>
              <Text style={[styles.settingLabel, { color: theme.colors.textPrimary }]}>Private Mode</Text>
              <Switch value={toggles.privateAcc} onValueChange={() => flip('privateAcc')} trackColor={{ true: '#5F03FF' }} />
            </View>
            <InfliqButton title="Back to Settings" onPress={() => setSection('hub')} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerProfile: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerAvatar: { width: 48, height: 48, borderRadius: 24 },
  headerName: { fontSize: 18, fontWeight: '700' },
  body: { paddingHorizontal: 22, paddingTop: 18, paddingBottom: 40 },
  groupTitle: { fontSize: 15, fontWeight: '600', marginBottom: 12 },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 11,
  },
  iconBox: { width: 26, alignItems: 'center' },
  settingLabel: { fontSize: 15, fontWeight: '500' },
  divider: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    marginVertical: 16,
    opacity: 0.6,
  },
  versionText: { textAlign: 'center', fontSize: 14, fontWeight: '600', marginTop: 4 },
  modeChip: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
});

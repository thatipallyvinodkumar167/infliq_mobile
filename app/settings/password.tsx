import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Bell, Eye, EyeOff, KeyRound, LogOut, Mail, Monitor, RefreshCw, ShieldAlert, ShieldCheck, Smartphone, X } from 'lucide-react-native';
import { ChevronRight } from '../../components/ui/arrows';
import { showInfliqToast } from '../../components/ui/InfliqToast';
import { useAndroidKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { authV2Api, usersV2Api } from '../../services/infliqApi';
import { validatePassword } from '../../services/validation';
import { fx, infliqFonts, useTheme } from '../../theme';
import {
  C,
  Field,
  Group,
  Intro,
  PrimaryButton,
  SettingsPage,
  Switch,
} from '../../components/ui/SettingsKit';

interface SessionItem {
  id: string;
  device_name?: string;
  deviceName?: string;
  device_type?: string;
  ip_address?: string;
  ipAddress?: string;
  last_active_at?: string;
}

export default function PasswordSecurity() {
  const { theme } = useTheme();
  const isDark = theme.isDark;
  const { height: windowHeight } = useWindowDimensions();
  const keyboardHeight = useAndroidKeyboardHeight();

  const [loading, setLoading] = useState(true);
  const [twoFa, setTwoFa] = useState(false);
  const [loginAlerts, setLoginAlerts] = useState(true);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryPhone, setRecoveryPhone] = useState('');
  const [sessions, setSessions] = useState<SessionItem[]>([]);

  // Change password modal state
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [changingPw, setChangingPw] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  // 2FA & Recovery modals
  const [twoFaModalOpen, setTwoFaModalOpen] = useState(false);
  const [recoveryModalOpen, setRecoveryModalOpen] = useState(false);
  const [draftRecoveryEmail, setDraftRecoveryEmail] = useState('');
  const [draftRecoveryPhone, setDraftRecoveryPhone] = useState('');
  const [savingRecovery, setSavingRecovery] = useState(false);

  const loadSecurity = useCallback(async () => {
    setLoading(true);
    try {
      const [secRes, sesRes]: any = await Promise.all([
        usersV2Api.getSecurity(),
        authV2Api.getSessions(),
      ]);
      const sec = secRes?.security ?? secRes ?? {};
      if (typeof sec.twoFactorEnabled === 'boolean') setTwoFa(sec.twoFactorEnabled);
      if (typeof sec.loginAlertsEnabled === 'boolean') setLoginAlerts(sec.loginAlertsEnabled);
      setRecoveryEmail(sec.recoveryEmail ? String(sec.recoveryEmail) : '');
      setRecoveryPhone(sec.recoveryPhone ? String(sec.recoveryPhone) : '');

      const list: SessionItem[] = Array.isArray(sesRes?.sessions)
        ? sesRes.sessions
        : Array.isArray(secRes?.sessions)
          ? secRes.sessions
          : [];
      setSessions(list);
    } catch (err: any) {
      Alert.alert('Security Load Failed', err?.message || 'Unable to load security settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSecurity();
  }, [loadSecurity]);

  const toggleTwoFa = async (nextVal?: boolean) => {
    const prev = twoFa;
    const next = typeof nextVal === 'boolean' ? nextVal : !prev;
    setTwoFa(next);
    try {
      await usersV2Api.updateSecurity({ twoFactorEnabled: next });
      showInfliqToast({
        title: next ? '2FA Enabled' : '2FA Disabled',
        message: next ? 'Extra verification is now active on new logins.' : 'Two-factor authentication turned off.',
        kind: 'info',
      });
    } catch (err: any) {
      setTwoFa(prev);
      Alert.alert('Update Failed', err?.message || 'Unable to update two-factor authentication.');
    }
  };

  const toggleLoginAlerts = async (next: boolean) => {
    const prev = loginAlerts;
    setLoginAlerts(next);
    try {
      await usersV2Api.updateSecurity({ loginAlertsEnabled: next });
    } catch (err: any) {
      setLoginAlerts(prev);
      Alert.alert('Update Failed', err?.message || 'Unable to update login alerts.');
    }
  };

  const handleChangePassword = async () => {
    setPwError(null);
    if (!currentPassword.trim()) {
      setPwError('Enter your current password.');
      return;
    }
    const pwCheck = validatePassword(newPassword, 8);
    if (!pwCheck.valid) {
      setPwError(pwCheck.error || 'New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New passwords do not match.');
      return;
    }
    setChangingPw(true);
    try {
      await authV2Api.changePassword({ currentPassword, newPassword });
      setPwModalOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showInfliqToast({ title: 'Password Updated', message: 'Your password has been changed.', kind: 'published' });
    } catch (err: any) {
      setPwError(err?.message || 'Unable to update password.');
    } finally {
      setChangingPw(false);
    }
  };

  const openRecoveryModal = () => {
    setDraftRecoveryEmail(recoveryEmail);
    setDraftRecoveryPhone(recoveryPhone);
    setRecoveryModalOpen(true);
  };

  const handleSaveRecovery = async () => {
    const email = draftRecoveryEmail.trim();
    const phone = draftRecoveryPhone.trim();
    if (!email && !phone) {
      Alert.alert('Recovery Contact', 'Enter a recovery email or phone number.');
      return;
    }
    setSavingRecovery(true);
    try {
      await usersV2Api.updateSecurity({
        ...(email ? { recoveryEmail: email } : {}),
        ...(phone ? { recoveryPhone: phone } : {}),
      });
      setRecoveryEmail(email);
      setRecoveryPhone(phone);
      setRecoveryModalOpen(false);
      showInfliqToast({ title: 'Saved', message: 'Recovery contact updated.', kind: 'published' });
    } catch (err: any) {
      Alert.alert('Update Failed', err?.message || 'Unable to update recovery contact.');
    } finally {
      setSavingRecovery(false);
    }
  };

  const handleRevokeSession = (sessionId: string) => {
    Alert.alert('Revoke Session', 'Sign out from this device?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          try {
            await authV2Api.revokeSession(sessionId);
            setSessions((prev) => prev.filter((s) => s.id !== sessionId));
          } catch (err: any) {
            Alert.alert('Failed', err?.message || 'Unable to revoke session.');
          }
        },
      },
    ]);
  };

  const handleRevokeAllOther = () => {
    Alert.alert('Sign Out All Other Sessions', 'This will sign out all devices except this one.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out All',
        style: 'destructive',
        onPress: async () => {
          try {
            await authV2Api.revokeAllOtherSessions();
            await loadSecurity();
            showInfliqToast({ title: 'Signed Out', message: 'All other sessions were signed out.', kind: 'info' });
          } catch (err: any) {
            Alert.alert('Failed', err?.message || 'Unable to sign out other sessions.');
          }
        },
      },
    ]);
  };

  const handleRefreshToken = async () => {
    try {
      const rt =
        (await SecureStore.getItemAsync('refreshToken')) ||
        (await SecureStore.getItemAsync('infliq_refresh_token'));
      if (!rt) {
        showInfliqToast({ title: 'No Refresh Token', message: 'Please sign in again to obtain a refresh token.', kind: 'info' });
        return;
      }
      const res: any = await authV2Api.refresh(rt);
      const newAccess = res?.accessToken ?? res?.token;
      if (newAccess) {
        await AsyncStorage.setItem('auth_token', newAccess);
        await SecureStore.setItemAsync('accessToken', newAccess).catch(() => {});
      }
      if (res?.refreshToken) {
        await SecureStore.setItemAsync('refreshToken', res.refreshToken).catch(() => {});
      }
      await loadSecurity();
      showInfliqToast({ title: 'Token Refreshed', message: 'Your session token has been renewed.', kind: 'info' });
    } catch (err: any) {
      showInfliqToast({ title: 'Refresh Failed', message: err?.message || 'Unable to refresh session token.', kind: 'error' });
    }
  };

  const textPrimary = isDark ? '#F9FAFB' : '#101828';
  const textMuted = isDark ? '#98A2B3' : '#667085';
  const recoveryDisplay = recoveryEmail || recoveryPhone || 'Not configured';
  const modalBg = isDark ? '#131926' : '#FFFFFF';

  return (
    <SettingsPage title="Password & Security" section="Account Settings" note="Your active sessions and security settings sync in real time.">
      <Intro heading="Keep your account safe" text="Manage how you sign in, recovery options, and active devices." />

      {loading ? (
        <View style={{ paddingVertical: fx(8), alignItems: 'center' }}>
          <ActivityIndicator size="small" color={C.action} />
        </View>
      ) : null}

      {/* Security Status Banner */}
      <Pressable
        onPress={() => setTwoFaModalOpen(true)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: fx(12),
          padding: fx(14),
          borderRadius: fx(18),
          borderWidth: 1,
          borderColor: twoFa ? (isDark ? '#065F46' : '#A7F3D0') : (isDark ? '#3B2D66' : '#E9D7FE'),
          backgroundColor: twoFa ? (isDark ? '#0B241D' : '#ECFDF5') : (isDark ? '#1A162D' : '#F4EBFF'),
        }}
      >
        <View
          style={{
            width: fx(40),
            height: fx(40),
            borderRadius: fx(12),
            backgroundColor: twoFa ? '#059669' : '#5F03FF',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {twoFa ? <ShieldCheck size={fx(20)} color="#FFFFFF" /> : <ShieldAlert size={fx(20)} color="#FFFFFF" />}
        </View>
        <View style={{ flex: 1, gap: fx(2) }}>
          <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(14.5), color: textPrimary }}>
            {twoFa ? 'Two-factor authentication is on' : 'Two-factor authentication is off'}
          </Text>
          <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(12), color: textMuted }}>
            {twoFa ? 'Your account has extra login protection.' : 'Tap to enable stronger protection on new logins.'}
          </Text>
        </View>
        <ChevronRight size={fx(18)} color={twoFa ? '#059669' : '#5F03FF'} />
      </Pressable>

      {/* Login & Recovery */}
      <Group heading="Login & recovery">
        <Pressable
          onPress={() => setPwModalOpen(true)}
          style={{ minHeight: fx(58), paddingVertical: fx(12), paddingHorizontal: fx(14), flexDirection: 'row', alignItems: 'center', gap: fx(12) }}
        >
          <View style={{ width: fx(36), height: fx(36), borderRadius: fx(10), backgroundColor: isDark ? '#251D3D' : '#F4EBFF', alignItems: 'center', justifyContent: 'center' }}>
            <KeyRound size={fx(18)} color="#5F03FF" />
          </View>
          <View style={{ flex: 1, gap: fx(2) }}>
            <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(14.5), color: textPrimary }}>Change password</Text>
            <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(12), color: textMuted }}>Update your current password</Text>
          </View>
          <ChevronRight size={fx(18)} color={textMuted} />
        </Pressable>

        <Pressable
          onPress={() => setTwoFaModalOpen(true)}
          style={{ minHeight: fx(58), paddingVertical: fx(12), paddingHorizontal: fx(14), flexDirection: 'row', alignItems: 'center', gap: fx(12) }}
        >
          <View style={{ width: fx(36), height: fx(36), borderRadius: fx(10), backgroundColor: isDark ? '#172554' : '#EFF6FF', alignItems: 'center', justifyContent: 'center' }}>
            <ShieldCheck size={fx(18)} color="#2563EB" />
          </View>
          <View style={{ flex: 1, gap: fx(2) }}>
            <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(14.5), color: textPrimary }}>Two-factor authentication</Text>
            <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(12), color: textMuted }}>Extra verification on new logins</Text>
          </View>
          <Switch value={twoFa} onChange={(v) => toggleTwoFa(v)} />
        </Pressable>

        <Pressable
          onPress={openRecoveryModal}
          style={{ minHeight: fx(58), paddingVertical: fx(12), paddingHorizontal: fx(14), flexDirection: 'row', alignItems: 'center', gap: fx(12) }}
        >
          <View style={{ width: fx(36), height: fx(36), borderRadius: fx(10), backgroundColor: isDark ? '#064E3B' : '#ECFDF5', alignItems: 'center', justifyContent: 'center' }}>
            <Mail size={fx(18)} color="#059669" />
          </View>
          <View style={{ flex: 1, gap: fx(2) }}>
            <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(14.5), color: textPrimary }}>Recovery contact</Text>
            <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(12), color: textMuted }} numberOfLines={1}>
              {recoveryDisplay}
            </Text>
          </View>
          <ChevronRight size={fx(18)} color={textMuted} />
        </Pressable>
      </Group>

      {/* Active Sessions */}
      <Group heading={`Where you're logged in (${sessions.length})`}>
        {sessions.length > 0 ? (
          sessions.slice(0, 8).map((s) => {
            const name = s.device_name || s.deviceName || 'Active Device';
            const ip = s.ip_address || s.ipAddress || '';
            const activeAt = s.last_active_at ? new Date(s.last_active_at).toLocaleString() : 'Active';
            const isMobile = (s.device_type || '').toLowerCase() === 'mobile';
            return (
              <Pressable
                key={s.id}
                onPress={() => handleRevokeSession(s.id)}
                style={{ minHeight: fx(58), paddingVertical: fx(12), paddingHorizontal: fx(14), flexDirection: 'row', alignItems: 'center', gap: fx(12) }}
              >
                <View style={{ width: fx(36), height: fx(36), borderRadius: fx(10), backgroundColor: isDark ? '#1F2937' : '#F2F4F7', alignItems: 'center', justifyContent: 'center' }}>
                  {isMobile ? <Smartphone size={fx(18)} color={textPrimary} /> : <Monitor size={fx(18)} color={textPrimary} />}
                </View>
                <View style={{ flex: 1, gap: fx(2) }}>
                  <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(14.5), color: textPrimary }} numberOfLines={1}>
                    {name}
                  </Text>
                  <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(12), color: textMuted }} numberOfLines={1}>
                    {ip ? `${ip} · ${activeAt}` : activeAt}
                  </Text>
                </View>
                <LogOut size={fx(16)} color="#DC2626" />
              </Pressable>
            );
          })
        ) : (
          <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(13), color: textMuted, padding: fx(14) }}>
            No active sessions found.
          </Text>
        )}
      </Group>

      {sessions.length > 1 ? (
        <PrimaryButton label="Sign out all other sessions" onPress={handleRevokeAllOther} />
      ) : null}

      {/* Security Alerts */}
      <Group heading="Security alerts">
        <Pressable
          onPress={handleRefreshToken}
          style={{ minHeight: fx(58), paddingVertical: fx(12), paddingHorizontal: fx(14), flexDirection: 'row', alignItems: 'center', gap: fx(12) }}
        >
          <View style={{ width: fx(36), height: fx(36), borderRadius: fx(10), backgroundColor: isDark ? '#1E3A8A' : '#EFF6FF', alignItems: 'center', justifyContent: 'center' }}>
            <RefreshCw size={fx(18)} color="#2563EB" />
          </View>
          <View style={{ flex: 1, gap: fx(2) }}>
            <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(14.5), color: textPrimary }}>Refresh session token</Text>
            <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(12), color: textMuted }}>Renew current access token</Text>
          </View>
          <ChevronRight size={fx(18)} color={textMuted} />
        </Pressable>

        <Pressable
          onPress={() => toggleLoginAlerts(!loginAlerts)}
          style={{ minHeight: fx(58), paddingVertical: fx(12), paddingHorizontal: fx(14), flexDirection: 'row', alignItems: 'center', gap: fx(12) }}
        >
          <View style={{ width: fx(36), height: fx(36), borderRadius: fx(10), backgroundColor: isDark ? '#431407' : '#FFF7ED', alignItems: 'center', justifyContent: 'center' }}>
            <Bell size={fx(18)} color="#EA580C" />
          </View>
          <View style={{ flex: 1, gap: fx(2) }}>
            <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(14.5), color: textPrimary }}>Unrecognized login alerts</Text>
            <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(12), color: textMuted }}>Get notified about new devices</Text>
          </View>
          <Switch value={loginAlerts} onChange={toggleLoginAlerts} />
        </Pressable>
      </Group>

      {/* Change Password Modal */}
      <Modal visible={pwModalOpen} transparent animationType="slide" statusBarTranslucent onRequestClose={() => setPwModalOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <View
            style={{
              flex: 1,
              backgroundColor: 'rgba(0,0,0,0.5)',
              justifyContent: 'flex-end',
              paddingBottom: Platform.OS === 'android' ? keyboardHeight : 0,
            }}
          >
            <View
              style={{
                backgroundColor: modalBg,
                borderTopLeftRadius: fx(22),
                borderTopRightRadius: fx(22),
                maxHeight: keyboardHeight > 0 ? Math.max(fx(260), windowHeight - keyboardHeight - fx(48)) : '88%',
              }}
            >
              <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: fx(20), paddingBottom: fx(28), gap: fx(14) }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(8) }}>
                    <KeyRound size={fx(20)} color="#5F03FF" />
                    <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(18), color: textPrimary }}>Change Password</Text>
                  </View>
                  <TouchableOpacity onPress={() => setPwModalOpen(false)} hitSlop={8}>
                    <X size={fx(20)} color={textMuted} />
                  </TouchableOpacity>
                </View>
                <Field
                  label="Current password"
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  secureTextEntry={!showPw}
                  autoCapitalize="none"
                  placeholder="Enter current password"
                />
                <Field
                  label="New password"
                  value={newPassword}
                  onChangeText={(v) => { setNewPassword(v); setPwError(null); }}
                  secureTextEntry={!showPw}
                  autoCapitalize="none"
                  placeholder="8+ chars with letter & number"
                />
                <Field
                  label="Confirm new password"
                  value={confirmPassword}
                  onChangeText={(v) => { setConfirmPassword(v); setPwError(null); }}
                  secureTextEntry={!showPw}
                  autoCapitalize="none"
                  placeholder="Re-enter new password"
                />
                <Pressable onPress={() => setShowPw((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', gap: fx(6), alignSelf: 'flex-start' }}>
                  {showPw ? <EyeOff size={fx(16)} color="#5F03FF" /> : <Eye size={fx(16)} color="#5F03FF" />}
                  <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(12.5), color: '#5F03FF' }}>
                    {showPw ? 'Hide passwords' : 'Show passwords'}
                  </Text>
                </Pressable>
                {pwError ? (
                  <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(13), color: '#EF4444' }}>{pwError}</Text>
                ) : null}
                <PrimaryButton label={changingPw ? 'Updating...' : 'Update Password'} onPress={changingPw ? () => {} : handleChangePassword} />
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Two-Factor Authentication Modal */}
      <Modal visible={twoFaModalOpen} transparent animationType="slide" statusBarTranslucent onRequestClose={() => setTwoFaModalOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }} onPress={() => setTwoFaModalOpen(false)}>
          <Pressable style={{ backgroundColor: modalBg, borderTopLeftRadius: fx(22), borderTopRightRadius: fx(22), padding: fx(20), paddingBottom: fx(28), gap: fx(14) }} onPress={() => {}}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(8) }}>
                <ShieldCheck size={fx(20)} color="#5F03FF" />
                <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(18), color: textPrimary }}>Two-Factor Authentication</Text>
              </View>
              <TouchableOpacity onPress={() => setTwoFaModalOpen(false)} hitSlop={8}>
                <X size={fx(20)} color={textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(13.5), lineHeight: fx(20), color: textMuted }}>
              When enabled, INFLIQ requires an extra 6-digit verification code whenever you sign in from a new device.
            </Text>
            <PrimaryButton
              label={twoFa ? 'Turn Off Two-Factor Auth' : 'Enable Two-Factor Auth'}
              onPress={() => {
                toggleTwoFa(!twoFa);
                setTwoFaModalOpen(false);
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>

      {/* Recovery Contact Modal */}
      <Modal visible={recoveryModalOpen} transparent animationType="slide" statusBarTranslucent onRequestClose={() => setRecoveryModalOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <View
            style={{
              flex: 1,
              backgroundColor: 'rgba(0,0,0,0.5)',
              justifyContent: 'flex-end',
              paddingBottom: Platform.OS === 'android' ? keyboardHeight : 0,
            }}
          >
            <View style={{ backgroundColor: modalBg, borderTopLeftRadius: fx(22), borderTopRightRadius: fx(22), padding: fx(20), paddingBottom: fx(28), gap: fx(14) }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(8) }}>
                  <Mail size={fx(20)} color="#059669" />
                  <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(18), color: textPrimary }}>Recovery Contact</Text>
                </View>
                <TouchableOpacity onPress={() => setRecoveryModalOpen(false)} hitSlop={8}>
                  <X size={fx(20)} color={textMuted} />
                </TouchableOpacity>
              </View>
              <Field
                label="Recovery email"
                value={draftRecoveryEmail}
                onChangeText={setDraftRecoveryEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="recovery@example.com"
              />
              <Field
                label="Recovery phone (optional)"
                value={draftRecoveryPhone}
                onChangeText={setDraftRecoveryPhone}
                keyboardType="phone-pad"
                placeholder="+91 98765 43210"
              />
              <PrimaryButton
                label={savingRecovery ? 'Saving...' : 'Save Recovery Contact'}
                onPress={savingRecovery ? () => {} : handleSaveRecovery}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SettingsPage>
  );
}

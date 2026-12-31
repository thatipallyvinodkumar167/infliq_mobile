import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, ScrollView, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { showInfliqToast } from '../../components/ui/InfliqToast';
import { useAndroidKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { authV2Api, usersV2Api } from '../../services/infliqApi';
import { validatePassword } from '../../services/validation';
import { fx, infliqFonts } from '../../theme';
import {
  C,
  Field,
  Group,
  InfoCard,
  Intro,
  PrimaryButton,
  Row,
  SectionDivider,
  SettingsPage,
  settingsIcons as I,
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
  const { height: windowHeight } = useWindowDimensions();
  const keyboardHeight = useAndroidKeyboardHeight();
  const [loading, setLoading] = useState(true);
  const [twoFa, setTwoFa] = useState(false);
  const [loginAlerts, setLoginAlerts] = useState(true);
  const [recoveryInfo, setRecoveryInfo] = useState<string>('None configured');
  const [sessions, setSessions] = useState<SessionItem[]>([]);

  // Change password modal state
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPw, setChangingPw] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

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
      setRecoveryInfo(sec.recoveryEmail || sec.recoveryPhone || 'None configured');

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

  const toggleTwoFa = async () => {
    const prev = twoFa;
    const next = !prev;
    setTwoFa(next);
    try {
      await usersV2Api.updateSecurity({ twoFactorEnabled: next });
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
    Alert.alert('Sign Out All Other Sessions', 'This will sign out all other active devices.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out All',
        style: 'destructive',
        onPress: async () => {
          try {
            await authV2Api.revokeAllOtherSessions();
            await loadSecurity();
            Alert.alert('Done', 'All other sessions have been signed out.');
          } catch (err: any) {
            Alert.alert('Failed', err?.message || 'Unable to sign out other sessions.');
          }
        },
      },
    ]);
  };

  const handleChangePassword = async () => {
    setPwError(null);
    if (!currentPassword) {
      setPwError('Current password is required.');
      return;
    }
    const pwCheck = validatePassword(newPassword, 8);
    if (!pwCheck.valid) {
      setPwError(pwCheck.error!);
      return;
    }
    if (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setPwError('Password must include at least one letter and one number.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New passwords do not match.');
      return;
    }

    setChangingPw(true);
    try {
      await authV2Api.changePassword({ currentPassword, newPassword, confirmPassword });
      setPwModalOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwError(null);
      Alert.alert('Password Changed', 'Your password has been updated.');
    } catch (err: any) {
      setPwError(err?.message || 'Unable to change password.');
    } finally {
      setChangingPw(false);
    }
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

  return (
    <SettingsPage title="Password & Security" section="Account Settings" note="Never share your password or verification codes.">
      <Intro heading="Keep your account safe" text="Manage how you sign in and where your account is being used." />

      {loading ? (
        <View style={{ paddingVertical: fx(20), alignItems: 'center' }}>
          <ActivityIndicator size="small" color={C.action} />
        </View>
      ) : null}

      <InfoCard
        icon={I.shieldCheck}
        title={twoFa ? 'Your account is protected' : 'Two-factor authentication is off'}
        text={
          twoFa
            ? "Two-factor authentication is on. You're all set."
            : 'Enable two-factor authentication below for stronger account protection.'
        }
      />

      <Group heading="Login & recovery">
        <Row
          icon={I.keyRound}
          label="Change password"
          detail="Update your current password"
          chevron
          onPress={() => setPwModalOpen(true)}
        />
        <Row
          icon={I.shieldCheck}
          label="Two-factor authentication"
          detail="Extra verification on new logins"
          value={twoFa ? 'On' : 'Off'}
          chevron
          onPress={toggleTwoFa}
        />
        <Row
          icon={I.lockKeyhole}
          label="Recovery contact"
          detail={recoveryInfo}
          chevron
        />
      </Group>

      <SectionDivider />

      <Group heading={`Where you're logged in (${sessions.length})`}>
        {sessions.length > 0 ? (
          sessions.map((s) => {
            const name = s.device_name || s.deviceName || 'Active Device';
            const ip = s.ip_address || s.ipAddress || '';
            const activeAt = s.last_active_at ? new Date(s.last_active_at).toLocaleString() : 'Active';
            const icon = (s.device_type || '').toLowerCase() === 'mobile' ? I.smartphone : I.monitor;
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

  return (
              <Row
                key={s.id}
                icon={icon}
                label={name}
                detail={ip ? `${ip} · ${activeAt}` : activeAt}
                chevron
                onPress={() => handleRevokeSession(s.id)}
              />
            );
          })
        ) : (
          <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(13), color: C.secondary, paddingVertical: fx(8) }}>
            No active sessions found.
          </Text>
        )}
      </Group>

      {sessions.length > 1 ? (
        <PrimaryButton label="Sign out all other sessions" onPress={handleRevokeAllOther} />
      ) : null}

      <SectionDivider />

      <Group heading="Security alerts">
        <Row
          icon={I.shieldCheck}
          label="Refresh session token"
          detail="Renew access token via POST /api/auth/refresh"
          chevron
          onPress={handleRefreshToken}
        />
        <Row
          label="Unrecognized login alerts"
          detail="Get notified about new devices"
          toggle={{ value: loginAlerts, onChange: toggleLoginAlerts }}
        />
      </Group>

      <Modal visible={pwModalOpen} transparent animationType="slide" statusBarTranslucent onRequestClose={() => setPwModalOpen(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: 'rgba(0,0,0,0.45)',
              justifyContent: 'flex-end',
              paddingBottom: Platform.OS === 'android' ? keyboardHeight : 0,
            }}
          >
            <View
              style={{
                backgroundColor: '#FFFFFF',
                borderTopLeftRadius: fx(20),
                borderTopRightRadius: fx(20),
                maxHeight: keyboardHeight > 0 ? Math.max(fx(240), windowHeight - keyboardHeight - fx(48)) : '88%',
              }}
            >
              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ padding: fx(20), paddingBottom: fx(28), gap: fx(14) }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(18), color: C.primary }}>Change Password</Text>
                  <TouchableOpacity onPress={() => setPwModalOpen(false)} hitSlop={8}>
                    <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(14), color: C.action }}>Cancel</Text>
                  </TouchableOpacity>
                </View>
                <Field
                  label="Current password"
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  placeholder="Enter current password"
                />
                <Field
                  label="New password"
                  value={newPassword}
                  onChangeText={(v) => { setNewPassword(v); setPwError(null); }}
                  secureTextEntry
                  autoCapitalize="none"
                  placeholder="8+ chars with letter & number"
                />
                <Field
                  label="Confirm new password"
                  value={confirmPassword}
                  onChangeText={(v) => { setConfirmPassword(v); setPwError(null); }}
                  secureTextEntry
                  autoCapitalize="none"
                  placeholder="Re-enter new password"
                />
                {pwError ? (
                  <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(13), color: '#EF4444' }}>
                    {pwError}
                  </Text>
                ) : null}
                <PrimaryButton
                  label={changingPw ? 'Updating...' : 'Update password'}
                  onPress={changingPw ? () => {} : handleChangePassword}
                />
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SettingsPage>
  );
}

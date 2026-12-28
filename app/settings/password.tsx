import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Text, TouchableOpacity, View } from 'react-native';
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
    if (!currentPassword) {
      Alert.alert('Validation Error', 'Current password is required.');
      return;
    }
    const pwCheck = validatePassword(newPassword, 8);
    if (!pwCheck.valid) {
      Alert.alert('Validation Error', pwCheck.error!);
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Validation Error', 'New passwords do not match.');
      return;
    }

    setChangingPw(true);
    try {
      await authV2Api.changePassword({ currentPassword, newPassword });
      setPwModalOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      Alert.alert('Password Changed', 'Your password has been updated.');
    } catch (err: any) {
      Alert.alert('Change Password Failed', err?.message || 'Unable to change password.');
    } finally {
      setChangingPw(false);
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
          label="Unrecognized login alerts"
          detail="Get notified about new devices"
          toggle={{ value: loginAlerts, onChange: toggleLoginAlerts }}
        />
      </Group>

      <Modal visible={pwModalOpen} transparent animationType="slide" onRequestClose={() => setPwModalOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: fx(20), borderTopRightRadius: fx(20), padding: fx(20), gap: fx(14) }}>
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
              onChangeText={setNewPassword}
              secureTextEntry
              autoCapitalize="none"
              placeholder="At least 8 characters"
            />
            <Field
              label="Confirm new password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              autoCapitalize="none"
              placeholder="Re-enter new password"
            />
            <PrimaryButton
              label={changingPw ? 'Updating...' : 'Update password'}
              onPress={changingPw ? () => {} : handleChangePassword}
            />
          </View>
        </View>
      </Modal>
    </SettingsPage>
  );
}

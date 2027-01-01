import React, { useCallback, useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../../hooks/useAuth';
import { authV2Api, type OtpChannel, usersV2Api } from '../../services/infliqApi';
import { validateProfileUpdate } from '../../services/validation';
import { fx, infliqFonts } from '../../theme';
import { C, Field, Intro, PrimaryButton, SettingsPage } from '../../components/ui/SettingsKit';
import { LoadError } from '../../components/ui/LoadError';
import { UserAvatar } from '../../components/ui/UserAvatar';

export default function PersonalInformation() {
  const router = useRouter();
  const { user, updateUser } = useAuth();
  const [fullName, setFullName] = useState(user?.name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phoneNumber || '');
  const [initialEmail, setInitialEmail] = useState(user?.email || '');
  const [initialPhone, setInitialPhone] = useState(user?.phoneNumber || '');
  const [location, setLocation] = useState(user?.location || '');
  const [photo, setPhoto] = useState<string | null>(user?.avatar || null);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<unknown>(null);

  // Contact OTP modal state
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [otpTarget, setOtpTarget] = useState('');
  const [otpChannel, setOtpChannel] = useState<OtpChannel>('phone');
  const [otpCode, setOtpCode] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [pendingPayload, setPendingPayload] = useState<Record<string, string> | null>(null);

  const loadMe = useCallback(() => {
    setLoadError(null);
    usersV2Api
      .getMe()
      .then((res: any) => {
        const u = res?.user ?? res;
        if (!u) return;
        if (u.name !== undefined) setFullName(u.name || '');
        if (u.username !== undefined) setUsername(u.username || '');
        if (u.email !== undefined) {
          setEmail(u.email || '');
          setInitialEmail(u.email || '');
        }
        if (u.phone !== undefined || u.phoneNumber !== undefined) {
          const p = u.phone || u.phoneNumber || '';
          setPhone(p);
          setInitialPhone(p);
        }
        if (u.location !== undefined) setLocation(u.location || '');
        if (u.avatar) setPhoto(u.avatar);
      })
      .catch(setLoadError);
  }, []);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!res.canceled && res.assets[0]) setPhoto(res.assets[0].uri);
  };

  const applySuccessUpdate = async (updated: any, payload: Record<string, string>) => {
    if (payload.email !== undefined) setInitialEmail(updated?.email ?? payload.email);
    if (payload.phone !== undefined) setInitialPhone(updated?.phone ?? updated?.phoneNumber ?? payload.phone);
    if (updated && user) {
      await updateUser({
        ...user,
        name: updated.name ?? payload.name,
        username: updated.username ?? payload.username,
        email: updated.email ?? payload.email ?? user.email ?? '',
        phoneNumber: updated.phone ?? updated.phoneNumber ?? payload.phone ?? user.phoneNumber ?? '',
        location: updated.location ?? payload.location,
        avatar: updated.avatar ?? photo ?? user.avatar ?? '',
      });
    }
    Alert.alert('Saved', 'Your account details were updated.', [
      {
        text: 'OK',
        onPress: () => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace('/account-settings' as never);
          }
        },
      },
    ]);
  };

  const initiateContactOtp = async (channel: OtpChannel, target: string, payload: Record<string, string>) => {
    await authV2Api.sendOtp({ channel, target, purpose: 'verify_contact' });
    setOtpChannel(channel);
    setOtpTarget(target);
    setOtpCode('');
    setPendingPayload(payload);
    setOtpModalOpen(true);
  };

  const handleSave = async () => {
    if (saving) return;
    const check = validateProfileUpdate({
      displayName: fullName,
      username,
      email: email || undefined,
      phone: phone || undefined,
    });
    if (!check.valid) {
      Alert.alert('Validation Error', check.error || 'Please check your account details.');
      return;
    }

    setSaving(true);
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();
    const emailChanged = Boolean(trimmedEmail && trimmedEmail !== initialEmail.trim());
    const phoneChanged = Boolean(trimmedPhone && trimmedPhone !== initialPhone.trim());

    const payload: Record<string, string> = {
      name: fullName.trim(),
      username: username.trim(),
      location: location.trim(),
    };
    if (emailChanged) payload.email = trimmedEmail;
    if (phoneChanged) payload.phone = trimmedPhone;
    if (photo && photo !== user?.avatar) payload.avatar = photo;

    try {
      const res: any = await usersV2Api.updateMe(payload);
      await applySuccessUpdate(res?.user ?? res, payload);
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (/verify_contact|OTP verification is required/i.test(msg)) {
        try {
          const isEmailOtp = /email/i.test(msg) && !/phone/i.test(msg);
          const channel: OtpChannel = isEmailOtp ? 'email' : phoneChanged ? 'phone' : 'email';
          const target = channel === 'phone' ? trimmedPhone : trimmedEmail;
          if (target) {
            await initiateContactOtp(channel, target, payload);
            return;
          }
        } catch (otpErr: any) {
          Alert.alert('OTP Error', otpErr?.message || 'Unable to send verification OTP.');
          return;
        }
      }
      Alert.alert('Update Failed', msg || 'Unable to update account details.');
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyOtpAndSave = async () => {
    if (!pendingPayload || verifyingOtp) return;
    if (otpCode.trim().length < 4) {
      Alert.alert('Invalid OTP', 'Please enter the 6-digit verification code.');
      return;
    }
    setVerifyingOtp(true);
    try {
      await authV2Api.verifyOtp({
        target: otpTarget,
        purpose: 'verify_contact',
        code: otpCode.trim(),
      });
      const res: any = await usersV2Api.updateMe(pendingPayload);
      setOtpModalOpen(false);
      await applySuccessUpdate(res?.user ?? res, pendingPayload);
      setPendingPayload(null);
    } catch (err: any) {
      Alert.alert('Verification Failed', err?.message || 'Invalid or expired OTP code.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  return (
    <SettingsPage title="Personal Information" section="Account Settings" note="Your personal details are never shown on your profile.">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(16) }}>
        <UserAvatar uri={photo} size={fx(64)} />
        <View style={{ gap: fx(4) }}>
          <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(18), lineHeight: fx(24), color: C.primary }}>
            {fullName || (username ? `@${username}` : 'Account')}
          </Text>
          <TouchableOpacity onPress={pickPhoto} hitSlop={6}>
            <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(14), lineHeight: fx(24), color: C.action }}>Change profile photo</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Intro heading="Your account details" text="Keep your information up to date so we can keep your account secure." />
      {loadError ? <LoadError compact error={loadError} onRetry={loadMe} /> : null}

      <View style={{ gap: fx(16) }}>
        <Field label="Full name" value={fullName} onChangeText={setFullName} placeholder="Your full name" />
        <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" placeholder="username" />
        <Field label="Email address" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="you@example.com" />
        <Field label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Mobile number" />
        <Field label="Location" value={location} onChangeText={setLocation} placeholder="City, Country" />
      </View>

      <PrimaryButton label={saving ? 'Saving...' : 'Save changes'} onPress={handleSave} />

      <Modal visible={otpModalOpen} transparent animationType="slide" onRequestClose={() => setOtpModalOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
            <View style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: fx(20), borderTopRightRadius: fx(20), maxHeight: '80%' }}>
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: fx(20), paddingBottom: fx(28), gap: fx(14) }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(18), color: C.primary }}>
                    Verify {otpChannel === 'phone' ? 'Phone Number' : 'Email Address'}
                  </Text>
                  <TouchableOpacity onPress={() => setOtpModalOpen(false)} hitSlop={8}>
                    <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(14), color: C.action }}>Cancel</Text>
                  </TouchableOpacity>
                </View>
                <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(13), color: C.secondary }}>
                  Enter the 6-digit verification code sent to {otpTarget}.
                </Text>
                <Field
                  label="Verification code"
                  value={otpCode}
                  onChangeText={setOtpCode}
                  keyboardType="number-pad"
                  placeholder="Enter 6-digit OTP"
                />
                <PrimaryButton
                  label={verifyingOtp ? 'Verifying...' : 'Verify & Save'}
                  onPress={handleVerifyOtpAndSave}
                />
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SettingsPage>
  );
}

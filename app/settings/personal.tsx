import React, { useEffect, useState } from 'react';
import { Alert, Text, TouchableOpacity, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../../hooks/useAuth';
import { usersV2Api } from '../../services/infliqApi';
import { validateProfileUpdate } from '../../services/validation';
import { fx, infliqFonts } from '../../theme';
import { C, Field, Intro, PrimaryButton, SettingsPage } from '../../components/ui/SettingsKit';
import { UserAvatar } from '../../components/ui/UserAvatar';

export default function PersonalInformation() {
  const { user, updateUser } = useAuth();
  const [fullName, setFullName] = useState(user?.name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phoneNumber || '');
  const [location, setLocation] = useState(user?.location || '');
  const [photo, setPhoto] = useState<string | null>(user?.avatar || null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    usersV2Api
      .getMe()
      .then((res: any) => {
        const u = res?.user ?? res;
        if (!u) return;
        if (u.name !== undefined) setFullName(u.name || '');
        if (u.username !== undefined) setUsername(u.username || '');
        if (u.email !== undefined) setEmail(u.email || '');
        if (u.phone !== undefined || u.phoneNumber !== undefined) {
          setPhone(u.phone || u.phoneNumber || '');
        }
        if (u.location !== undefined) setLocation(u.location || '');
        if (u.avatar) setPhoto(u.avatar);
      })
      .catch(() => {});
  }, []);

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!res.canceled && res.assets[0]) setPhoto(res.assets[0].uri);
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

      <View style={{ gap: fx(16) }}>
        <Field label="Full name" value={fullName} onChangeText={setFullName} placeholder="Your full name" />
        <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" placeholder="username" />
        <Field label="Email address" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="you@example.com" />
        <Field label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Mobile number" />
        <Field label="Location" value={location} onChangeText={setLocation} placeholder="City, Country" />
      </View>

      <PrimaryButton
        label={saving ? 'Saving...' : 'Save changes'}
        onPress={async () => {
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
          try {
            const payload: Record<string, string> = {
              name: fullName.trim(),
              username: username.trim(),
              location: location.trim(),
            };
            if (email.trim()) payload.email = email.trim();
            if (phone.trim()) payload.phone = phone.trim();
            if (photo) payload.avatar = photo;

            const res: any = await usersV2Api.updateMe(payload);
            const updated = res?.user ?? res;
            if (updated && user) {
              await updateUser({
                ...user,
                name: updated.name ?? payload.name,
                username: updated.username ?? payload.username,
                email: updated.email ?? payload.email ?? user.email ?? '',
                location: updated.location ?? payload.location,
                avatar: updated.avatar ?? photo ?? user.avatar ?? '',
              });
            }
            Alert.alert('Saved', 'Your account details were updated.');
          } catch (err: any) {
            Alert.alert('Update Failed', err?.message || 'Unable to update account details.');
          } finally {
            setSaving(false);
          }
        }}
      />
    </SettingsPage>
  );
}

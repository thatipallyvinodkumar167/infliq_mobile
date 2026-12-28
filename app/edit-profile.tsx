import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Text, TouchableOpacity, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useAuth } from '../hooks/useAuth';
import { usersV2Api } from '../services/infliqApi';
import { validateProfileUpdate } from '../services/validation';
import { fx, infliqFonts } from '../theme';
import { C, Field, Intro, PrimaryButton, SettingsPage } from '../components/ui/SettingsKit';
import { UserAvatar } from '../components/ui/UserAvatar';

export default function EditProfileScreen() {
  const router = useRouter();
  const { user, updateUser } = useAuth();
  const [displayName, setDisplayName] = useState(user?.name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phoneNumber || '');
  const [location, setLocation] = useState(user?.location || '');
  const [photoUri, setPhotoUri] = useState<string | null>(user?.avatar || null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let mounted = true;
    usersV2Api
      .getMe()
      .then((res: any) => {
        if (!mounted) return;
        const u = res?.user ?? res;
        if (!u) return;
        if (u.name !== undefined) setDisplayName(u.name || '');
        if (u.username !== undefined) setUsername(u.username || '');
        if (u.bio !== undefined) setBio(u.bio || '');
        if (u.email !== undefined) setEmail(u.email || '');
        if (u.phone !== undefined || u.phoneNumber !== undefined) {
          setPhone(u.phone || u.phoneNumber || '');
        }
        if (u.location !== undefined) setLocation(u.location || '');
        if (u.avatar) setPhotoUri(u.avatar);
      })
      .catch((err: any) => {
        if (!mounted) return;
        Alert.alert('Unable to load profile', err?.message || 'Please check your connection.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!res.canceled && res.assets[0]) {
      setPhotoUri(res.assets[0].uri);
    }
  };

  const handleSave = async () => {
    const check = validateProfileUpdate({
      displayName,
      username,
      email: email || undefined,
      phone: phone || undefined,
    });
    if (!check.valid) {
      Alert.alert('Validation Error', check.error || 'Please check your profile details.');
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, string> = {
        name: displayName.trim(),
        username: username.trim(),
        bio: bio.trim(),
        location: location.trim(),
      };
      if (email.trim()) payload.email = email.trim();
      if (phone.trim()) payload.phone = phone.trim();
      if (photoUri) payload.avatar = photoUri;

      const res: any = await usersV2Api.updateMe(payload);
      const updated = res?.user ?? res;
      if (updated && user) {
        await updateUser({
          ...user,
          name: updated.name ?? payload.name,
          username: updated.username ?? payload.username,
          bio: updated.bio ?? payload.bio,
          email: updated.email ?? payload.email ?? user.email ?? '',
          location: updated.location ?? payload.location,
          avatar: updated.avatar ?? photoUri ?? user.avatar ?? '',
        });
      }
      Alert.alert('Profile Updated', 'Your profile changes have been saved.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (err: any) {
      Alert.alert('Update Failed', err?.message || 'Unable to save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsPage
      title="Edit Profile"
      section="My Profile"
      account={null}
      note="Changes appear on your public INFLIQ profile."
    >
      {loading && !displayName && !username ? (
        <View style={{ paddingVertical: fx(24), alignItems: 'center' }}>
          <ActivityIndicator size="small" color={C.action} />
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(16) }}>
        <UserAvatar uri={photoUri} size={fx(64)} />
        <View style={{ gap: fx(4), flex: 1 }}>
          <Text
            style={{ fontFamily: infliqFonts.bold, fontSize: fx(18), lineHeight: fx(24), color: C.primary }}
            numberOfLines={1}
          >
            {displayName || (username ? `@${username}` : 'My Profile')}
          </Text>
          <TouchableOpacity onPress={pickPhoto} hitSlop={6}>
            <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(14), lineHeight: fx(24), color: C.action }}>
              Change profile photo
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <Intro heading="Public profile details" text="Update how other creators and collaborators see you on INFLIQ." />

      <View style={{ gap: fx(16) }}>
        <Field label="Display name" value={displayName} onChangeText={setDisplayName} placeholder="Your full name" />
        <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" placeholder="username" />
        <Field label="Bio" value={bio} onChangeText={setBio} placeholder="Tell people about yourself" />
        <Field
          label="Contact email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          placeholder="you@example.com"
        />
        <Field
          label="Phone number"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="Mobile number"
        />
        <Field label="Location" value={location} onChangeText={setLocation} placeholder="City, Country" />
      </View>

      <PrimaryButton label={saving ? 'Saving...' : 'Save changes'} onPress={saving ? () => {} : handleSave} />
    </SettingsPage>
  );
}

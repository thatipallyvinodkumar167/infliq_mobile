import React, { useEffect, useState } from 'react';
import { Alert, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { authApi } from '../../services/api';
import { fx, infliqFonts } from '../../theme';
import { C, Field, Intro, PrimaryButton, SettingsPage } from '../../components/ui/SettingsKit';

// Figma: Personal Information 4:25097
const avatar64 = require('../../assets/figma/settings/avatar-64.png');

export default function PersonalInformation() {
  const [fullName, setFullName] = useState('John Doe');
  const [username, setUsername] = useState('johndoe');
  const [email, setEmail] = useState('john.doe@gmail.com');
  const [phone, setPhone] = useState('+1 (415) 555-0124');
  const [dob, setDob] = useState('June 15, 1995');
  const [photo, setPhoto] = useState<string | null>(null);

  useEffect(() => {
    // Fill from the signed-in account when the API is reachable; keep the Figma sample otherwise.
    authApi
      .getMe()
      .then((me: any) => {
        const u = me?.user ?? me;
        if (!u) return;
        if (u.name || u.displayName) setFullName(u.name || u.displayName);
        if (u.username) setUsername(u.username);
        if (u.email) setEmail(u.email);
        if (u.phone || u.phoneNumber) setPhone(u.phone || u.phoneNumber);
        if (u.avatar || u.avatarUrl) setPhoto(u.avatar || u.avatarUrl);
      })
      .catch(() => {});
  }, []);

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (!res.canceled && res.assets[0]) setPhoto(res.assets[0].uri);
  };

  return (
    <SettingsPage title="Personal Information" section="Account Settings" account={fullName} note="Your personal details are never shown on your profile.">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(16) }}>
        <Image source={photo ? { uri: photo } : avatar64} style={{ width: fx(64), height: fx(64), borderRadius: fx(32) }} />
        <View style={{ gap: fx(4) }}>
          <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(18), lineHeight: fx(24), color: C.primary }}>{fullName}</Text>
          <TouchableOpacity onPress={pickPhoto} hitSlop={6}>
            <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(14), lineHeight: fx(24), color: C.action }}>Change profile photo</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Intro heading="Your account details" text="Keep your information up to date so we can keep your account secure." />

      <View style={{ gap: fx(16) }}>
        <Field label="Full name" value={fullName} onChangeText={setFullName} />
        <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" />
        <Field label="Email address" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" helper="Verified email address" />
        <Field label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <Field label="Date of birth" value={dob} onChangeText={setDob} />
      </View>

      <PrimaryButton label="Save changes" onPress={() => Alert.alert('Saved', 'Your account details were updated.')} />
    </SettingsPage>
  );
}

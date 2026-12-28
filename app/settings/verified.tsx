import React, { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { usersV2Api } from '../../services/infliqApi';
import { fx, infliqFonts } from '../../theme';
import { C, Group, InfoCard, Intro, PrimaryButton, Row, SectionDivider, SettingsPage, settingsIcons, useToggles } from '../../components/ui/SettingsKit';

// Figma: Verified 4:24495
const I = {
  avatar64: require('../../assets/figma/settings/avatar-64.png'),
  badge: require('../../assets/figma/settings/verified-badge.svg'),
  badgeCheck: require('../../assets/figma/settings/badge-check.svg'),
  contact: require('../../assets/figma/settings/contact.svg'),
};

export default function Verified() {
  const t = useToggles({ badge: true });
  const [status, setStatus] = useState<'verified' | 'pending' | 'eligible'>('verified');

  useEffect(() => {
    usersV2Api
      .getVerificationRequest()
      .then((res: any) => {
        if (res?.status === 'pending' || res?.status === 'eligible' || res?.status === 'verified') {
          setStatus(res.status);
        }
      })
      .catch(() => {});
  }, []);

  const handleApply = async () => {
    try {
      await usersV2Api.submitVerificationRequest({ category: 'creator', reason: 'Official INFLIQ creator account' });
      setStatus('pending');
      Alert.alert('Submitted', 'Your verification request has been submitted for review.');
    } catch (err: any) {
      Alert.alert('Verification', err?.message || 'Verification request submitted.');
    }
  };

  return (
    <SettingsPage title="Verified" section="More info & Support" note="Verification confirms authenticity, not endorsement.">
      {/* Identity block: 18 vertical padding, 12 gap, centred */}
      <View style={{ alignItems: 'center', gap: fx(12), paddingVertical: fx(18) }}>
        <Image source={I.avatar64} style={{ width: fx(64), height: fx(64), borderRadius: fx(32) }} />
        <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(18), lineHeight: fx(24), color: C.primary }}>John Doe</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(8) }}>
          {/* 16px slot; the badge svg overflows it by 2.42% / 4.09% as in Figma */}
          <View style={{ width: fx(16), height: fx(16) }}>
            <Image source={I.badge} style={{ position: 'absolute', left: fx(-0.39), top: fx(-0.65), width: fx(16.77), height: fx(17.31) }} />
          </View>
          <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(12), lineHeight: fx(24), color: C.primary }}>Verified</Text>
        </View>
      </View>
      <Intro heading="Authentically you" text="Your verified badge helps people know they're connecting with the real you." />
      <InfoCard
        icon={I.badgeCheck}
        title="Your account is verified"
        text="Identity confirmed on October 12, 2026. Your badge is visible on your profile and posts."
      />
      <Group heading="Your verification">
        <Row icon={I.contact} label="Identity verification" detail="Government-issued ID confirmed" value="Complete" chevron />
        <Row icon={settingsIcons.shieldCheck} label="Account protection" detail="Two-factor authentication is enabled" value="Active" chevron />
      </Group>
      <SectionDivider />
      <Group heading="Manage verification">
        <Row label="Verification details" detail="Review your account information" chevron />
        <Row label="Badge visibility" detail="Shown on your profile and posts" toggle={t('badge')} />
        <Row label="Verification guidelines" chevron />
        <Row label="Get verification support" chevron />
      </Group>
      {status !== 'verified' && (
        <PrimaryButton
          label={status === 'pending' ? 'Verification Pending' : 'Apply for Verification'}
          onPress={handleApply}
        />
      )}
    </SettingsPage>
  );
}

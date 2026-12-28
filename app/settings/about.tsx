import React from 'react';
import { Linking, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { fx, infliqFonts } from '../../theme';
import { C, Group, Intro, Row, SectionDivider, SettingsPage } from '../../components/ui/SettingsKit';

// Figma: About 4:24566
const I = {
  wordmark: require('../../assets/figma/settings/logo-wordmark.svg'),
  sparkles: require('../../assets/figma/settings/sparkles.svg'),
  heart: require('../../assets/figma/settings/heart.svg'),
  globe: require('../../assets/figma/settings/globe.svg'),
};

export default function About() {
  const router = useRouter();
  return (
    <SettingsPage title="About" section="More info & Support" note="© 2026 INFLIQ. All rights reserved.">
      {/* Brand block: 24 vertical padding, 10 gap, centred */}
      <View style={{ alignItems: 'center', gap: fx(10), paddingVertical: fx(24) }}>
        <Image source={I.wordmark} style={{ width: fx(127.89), height: fx(33) }} contentFit="contain" />
        <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(14), lineHeight: fx(24), color: C.secondary }}>
          Real people. Meaningful connections.
        </Text>
        <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(12), lineHeight: fx(16), color: C.secondary }}>
          Version V.01 · Build 1.0.24
        </Text>
      </View>
      <Intro
        heading="A place to be yourself"
        text="INFLIQ brings people, ideas and communities together. Share what inspires you and connect over what you love."
      />
      <SectionDivider />
      <Group heading="About INFLIQ">
        <Row icon={I.sparkles} label="What's new" detail="Improvements in this release" chevron />
        <Row icon={I.heart} label="Our story" chevron />
        <Row icon={I.globe} label="Visit our website" value="infliq.com" chevron onPress={() => Linking.openURL('https://infliq.com')} />
      </Group>
      <SectionDivider />
      <Group heading="Legal & policies">
        <Row label="Terms of service" chevron onPress={() => router.push('/settings/terms' as never)} />
        <Row label="Privacy policy" chevron onPress={() => router.push('/settings/privacy' as never)} />
        <Row label="Community guidelines" chevron />
        <Row label="Open-source licenses" chevron />
      </Group>
    </SettingsPage>
  );
}

import React from 'react';
import { Text, View } from 'react-native';
import { fx, infliqFonts } from '../../theme';
import { C, Intro, SectionDivider, SettingsPage } from '../../components/ui/SettingsKit';

const SECTIONS = [
  {
    title: '1. Information We Collect',
    body: 'We collect information you provide directly—such as your display name, username, email address, profile photo, posts, messages, and event bookings—as well as basic device and diagnostic telemetry.',
  },
  {
    title: '2. How We Use Your Data',
    body: 'Your data is used to operate INFLIQ, personalize your feed and Global Pulse recommendations, deliver notifications, and keep the community safe.',
  },
  {
    title: '3. Location & Global Pulse',
    body: 'When you explore continents, countries, and cities on the Global Pulse globe, your selected locations are used to display nearby events without sharing your precise live GPS location publicly.',
  },
  {
    title: '4. Sharing & Security',
    body: 'We do not sell your personal information. Data is protected using industry-standard encryption in transit and at rest, and you can manage visibility in Account Settings.',
  },
  {
    title: '5. Your Rights & Controls',
    body: 'You can update your profile details, change notification preferences, or request account deletion at any time through Settings or by contacting privacy@infliq.com.',
  },
];

export default function PrivacyPolicy() {
  return (
    <SettingsPage
      title="Privacy Policy"
      section="More info & Support"
      note="Last updated: December 2026 · privacy@infliq.com"
    >
      <Intro
        heading="Your Privacy Matters"
        text="This policy explains how INFLIQ collects, uses, and safeguards your personal information."
      />
      <SectionDivider />
      <View style={{ gap: fx(16) }}>
        {SECTIONS.map((sec) => (
          <View key={sec.title} style={{ gap: fx(6) }}>
            <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(15), lineHeight: fx(22), color: C.primary }}>
              {sec.title}
            </Text>
            <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(14), lineHeight: fx(21), color: C.secondary }}>
              {sec.body}
            </Text>
          </View>
        ))}
      </View>
    </SettingsPage>
  );
}

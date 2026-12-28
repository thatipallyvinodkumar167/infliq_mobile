import React from 'react';
import { Text, View } from 'react-native';
import { fx, infliqFonts } from '../../theme';
import { C, Intro, SectionDivider, SettingsPage } from '../../components/ui/SettingsKit';

const SECTIONS = [
  {
    title: '1. Acceptance of Terms',
    body: 'By creating an account or using INFLIQ, you agree to be bound by these Terms and Conditions and our Community Guidelines. If you do not agree, please discontinue use of the platform.',
  },
  {
    title: '2. Eligibility & Accounts',
    body: 'You must be at least 13 years old (or the minimum legal age in your jurisdiction) to use INFLIQ. You are responsible for keeping your account credentials secure and for all activity under your account.',
  },
  {
    title: '3. User Content & Licensing',
    body: 'You retain ownership of the posts, stories, shorts, and events you share on INFLIQ. By publishing content, you grant INFLIQ a non-exclusive, worldwide license to host, display, and distribute it within the service.',
  },
  {
    title: '4. Event Bookings & Conduct',
    body: 'Event listings and bookings made through Global Pulse are subject to organizer availability and venue policies. Harassment, impersonation, spam, or unauthorized scraping are strictly prohibited.',
  },
  {
    title: '5. Termination & Updates',
    body: 'We may suspend or terminate accounts that violate these terms. We may update these Terms from time to time and will notify you of material changes.',
  },
];

export default function TermsAndConditions() {
  return (
    <SettingsPage
      title="Terms & Conditions"
      section="More info & Support"
      note="Last updated: December 2026 · INFLIQ Legal"
    >
      <Intro
        heading="INFLIQ Terms of Service"
        text="Please read these terms carefully before using INFLIQ features, Global Pulse event bookings, and creator tools."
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

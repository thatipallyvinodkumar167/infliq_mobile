import React from 'react';
import { useRouter } from 'expo-router';
import { Group, InfoCard, Intro, Row, SectionDivider, SettingsPage, settingsIcons as I, useToggles } from '../../components/ui/SettingsKit';

// Figma: Password & Security 4:25014
export default function PasswordSecurity() {
  const router = useRouter();
  const t = useToggles({ loginAlerts: true });
  return (
    <SettingsPage title="Password & Security" section="Account Settings" note="Never share your password or verification codes.">
      <Intro heading="Keep your account safe" text="Manage how you sign in and where your account is being used." />
      <InfoCard icon={I.shieldCheck} title="Your account is protected" text="Two-factor authentication is on. You're all set." />
      <Group heading="Login & recovery">
        <Row icon={I.keyRound} label="Change password" detail="Last updated 30 days ago" chevron onPress={() => router.push('/otp/ForgotPasswordScreen' as never)} />
        <Row icon={I.shieldCheck} label="Two-factor authentication" detail="Authentication app" value="On" chevron />
        <Row icon={I.lockKeyhole} label="Recovery codes" detail="8 backup codes available" chevron />
      </Group>
      <SectionDivider />
      <Group heading="Where you're logged in">
        <Row icon={I.smartphone} label="iPhone 15 · San Francisco, US" detail="This device · Active now" chevron />
        <Row icon={I.monitor} label="Chrome · MacBook Pro" detail="San Francisco, US · 2 hours ago" chevron />
      </Group>
      <SectionDivider />
      <Group heading="Security alerts">
        <Row label="Unrecognized login alerts" detail="Get notified about new devices" toggle={t('loginAlerts')} />
        <Row label="Recent security emails" detail="Review official account messages" chevron />
      </Group>
    </SettingsPage>
  );
}

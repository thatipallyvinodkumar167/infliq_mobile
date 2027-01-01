import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Globe, Mail } from 'lucide-react-native';
import { LogoMark, Wordmark } from '../../components/ui/BrandLogo';
import { ErrorState, Group, Page, Row, RowsSkeleton, SectionTitle, T } from '../../components/web/kit';
import { About, useContent } from '../../hooks/useContent';

export default function AboutPage() {
  const router = useRouter();
  const { data, error, retry } = useContent<About>('/content/about');
  const about = data?.about;
  const policies = data?.policies ?? [];
  return (
    <Page title="About INFLIQ">
      {!about ? (error ? <ErrorState error={error} onRetry={retry} /> : <RowsSkeleton rows={6} />) : (
        <>
          <LinearGradient colors={['#001487', '#7040BD']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
            <View style={styles.logo}>
              <LogoMark size={36} color="#FFFFFF" />
              <Wordmark height={21} color="#FFFFFF" />
            </View>
            <T size={24} weight="bold" color="#FFFFFF">{about.headline}</T>
            <T color="rgba(255,255,255,0.88)">{about.description}</T>
            <T size={13} color="rgba(255,255,255,0.78)">Version {about.mobileVersion || about.webVersion}</T>
          </LinearGradient>
          <SectionTitle>Contact</SectionTitle>
          <Group>
            <Row
              icon={Mail}
              title="Support email"
              body={about.supportEmail}
              onPress={() => Linking.openURL(`mailto:${about.supportEmail}`).catch(() => undefined)}
            />
            <Row
              icon={Globe}
              title="Website"
              body={about.websiteUrl.replace(/^https?:\/\//, '')}
              onPress={() => {
                if (/^https?:\/\//.test(about.websiteUrl)) Linking.openURL(about.websiteUrl).catch(() => undefined);
              }}
              last
            />
          </Group>
          <SectionTitle>Policies</SectionTitle>
          <Group>
            {policies.map((p, i) => (
              <Row key={p.id} title={p.title} body={p.subtitle} last={i === policies.length - 1} onPress={() => router.push(`/legal/policy/${p.slug}` as never)} />
            ))}
          </Group>
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, padding: 28, gap: 14 },
  logo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});

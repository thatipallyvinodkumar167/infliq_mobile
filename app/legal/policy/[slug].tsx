import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, ErrorState, Group, Page, Row, SectionTitle, T, TextSkeleton } from '../../../components/web/kit';
import { useAuth } from '../../../hooks/useAuth';
import { About, Policy, useContent } from '../../../hooks/useContent';

export default function PolicyPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const slug = String(useLocalSearchParams<{ slug: string }>().slug ?? '');
  const { data, error, retry } = useContent<{ policy: Policy }>(`/content/policies/${encodeURIComponent(slug)}`);
  const all = useContent<About>('/content/about').data;
  const policy = data?.policy;
  const others = (all?.policies ?? []).filter((p) => p.slug !== slug);
  return (
    <Page title={policy?.title ?? 'Policy'} subtitle={policy?.subtitle}>
      {!policy ? (error ? <ErrorState error={error} onRetry={retry} /> : <TextSkeleton />) : (
        <View style={styles.text}>
          <T size={13.5} tone="secondary">
            {`Version ${policy.version}. In effect from ${new Date(policy.effectiveDate).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}.`}
          </T>
          {policy.content.split(/\n{2,}/).map((paragraph, i) => <T key={i} size={16} lh={26} selectable>{paragraph}</T>)}
        </View>
      )}
      {slug === 'account-deletion-policy' ? (
        <Button
          title={isAuthenticated ? 'Delete my account' : 'Log in to delete my account'}
          variant="secondary"
          style={styles.button}
          onPress={() => (isAuthenticated ? router.push('/settings/tools' as never) : router.dismissTo('/login' as never))}
        />
      ) : null}
      {others.length ? (
        <>
          <SectionTitle>Other policies</SectionTitle>
          <Group>
            {others.map((p, i) => (
              <Row key={p.id} title={p.title} body={p.subtitle} last={i === others.length - 1} onPress={() => router.push(`/legal/policy/${p.slug}` as never)} />
            ))}
          </Group>
        </>
      ) : null}
    </Page>
  );
}

const styles = StyleSheet.create({ text: { gap: 16 }, button: { marginTop: 16 } });

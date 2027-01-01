import React, { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { CircleHelp, LifeBuoy, Mail } from 'lucide-react-native';
import { Accordion, Button, ErrorState, Group, Page, Row, RowsSkeleton, SearchBox, SectionTitle, T, useWebColors } from '../../components/web/kit';
import { useAuth } from '../../hooks/useAuth';
import { About, HelpTopic, useContent } from '../../hooks/useContent';

export default function HelpPage() {
  const c = useWebColors();
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [text, setText] = useState('');
  const { data, error, retry } = useContent<{ topics: HelpTopic[] }>('/content/help-topics');
  const email = useContent<About>('/content/about').data?.about.supportEmail;
  const query = text.trim().toLowerCase();
  const topics = (data?.topics ?? []).filter((t) => `${t.title} ${t.description} ${t.content}`.toLowerCase().includes(query));
  return (
    <Page title="Help" subtitle="Find an answer, or ask our team.">
      <SearchBox value={text} onChange={setText} placeholder="Search help" />
      <SectionTitle>Topics</SectionTitle>
      {!data ? (error ? <ErrorState error={error} onRetry={retry} /> : <RowsSkeleton rows={4} />) : topics.length === 0 ? (
        <T tone="secondary" align="center" style={styles.none}>{`No topics match "${text.trim()}". Try the questions below or contact us.`}</T>
      ) : (
        <Group>
          {topics.map((t, i) => <Accordion key={t.id} title={t.title} body={t.description} last={i === topics.length - 1}>{t.content}</Accordion>)}
        </Group>
      )}
      <View style={styles.gap} />
      <Group>
        <Row icon={CircleHelp} title="Common questions" body="Short answers to what people ask most" onPress={() => router.push('/legal/faq' as never)} last />
      </Group>
      <SectionTitle>Contact us</SectionTitle>
      <View style={[styles.note, { backgroundColor: c.primarySoft }]}>
        <LifeBuoy size={20} color={c.primaryText} />
        <View style={styles.noteBody}>
          <T weight="semiBold">Still need a hand?</T>
          <T size={14} tone="secondary">Tell us what happened and our team will reply on this page.</T>
          <Button
            title={isAuthenticated ? 'Contact support' : 'Log in to contact support'}
            style={styles.noteButton}
            onPress={() => (isAuthenticated ? router.push('/settings/help' as never) : router.dismissTo('/login' as never))}
          />
        </View>
      </View>
      {email ? (
        <>
          <View style={styles.gap} />
          <Group><Row icon={Mail} title="Email" body={email} onPress={() => Linking.openURL(`mailto:${email}`).catch(() => undefined)} last /></Group>
        </>
      ) : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  none: { padding: 24 },
  gap: { height: 12 },
  note: { flexDirection: 'row', gap: 13, padding: 16, borderRadius: 18 },
  noteBody: { flex: 1, gap: 3 },
  noteButton: { marginTop: 10 },
});

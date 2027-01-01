import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LifeBuoy } from 'lucide-react-native';
import { Accordion, ErrorState, Group, Page, Row, RowsSkeleton, SearchBox, SectionTitle, T } from '../../components/web/kit';
import { Faq, useContent } from '../../hooks/useContent';

export default function FaqPage() {
  const router = useRouter();
  const [text, setText] = useState('');
  const { data, error, retry } = useContent<{ faqs: Faq[] }>('/content/faqs');
  const query = text.trim().toLowerCase();
  const list = (data?.faqs ?? []).filter((f) => `${f.question} ${f.answer} ${f.category}`.toLowerCase().includes(query));
  const categories = [...new Set(list.map((f) => f.category))];
  return (
    <Page title="Questions" subtitle="Quick answers to what we hear most.">
      <SearchBox value={text} onChange={setText} placeholder="Search questions" />
      {!data ? (error ? <ErrorState error={error} onRetry={retry} /> : <View style={styles.loading}><RowsSkeleton /></View>) : (
        <>
          {categories.map((category) => {
            const items = list.filter((f) => f.category === category);
            return (
              <View key={category}>
                <SectionTitle>{category}</SectionTitle>
                <Group>{items.map((f, i) => <Accordion key={f.id} title={f.question} last={i === items.length - 1}>{f.answer}</Accordion>)}</Group>
              </View>
            );
          })}
          {list.length === 0 ? <T tone="secondary" align="center" style={styles.none}>{`No questions match "${text.trim()}".`}</T> : null}
          <SectionTitle>Not here?</SectionTitle>
          <Group>
            <Row icon={LifeBuoy} title="Go to help" body="Browse topics or contact support" onPress={() => router.dismissTo('/legal/help' as never)} last />
          </Group>
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({ loading: { marginTop: 24 }, none: { padding: 32 } });

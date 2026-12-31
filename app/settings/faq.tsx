import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, LayoutAnimation, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { fx, infliqFonts } from '../../theme';
import { C, Group, Intro, SearchBox, SectionDivider, SettingsPage } from '../../components/ui/SettingsKit';
import { contentV2Api } from '../../services/infliqApi';
import { getCachedSettingsBundle, loadSettingsBundle } from '../../services/content/settingsContentCache';

// Figma: FAQ 4:24717
const chevronRight = require('../../assets/figma/settings/chevron.svg');
const chevronUp = require('../../assets/figma/settings/chevron-up.svg');

type QA = { id: string; q: string; a: string; category: string };

function FaqItem({ item, open, onToggle }: { item: QA; open: boolean; onToggle: () => void }) {
  if (open) {
    return (
      <Pressable onPress={onToggle} style={{ paddingVertical: fx(14), gap: fx(10) }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: fx(12) }}>
          <Text style={{ flex: 1, fontFamily: infliqFonts.bold, fontSize: fx(14), lineHeight: fx(24), color: C.primary }}>{item.q}</Text>
          <Image source={chevronUp} style={{ width: fx(18), height: fx(18) }} />
        </View>
        <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(14), lineHeight: fx(24), color: C.secondary }}>{item.a}</Text>
      </Pressable>
    );
  }
  return (
    <Pressable onPress={onToggle} style={{ minHeight: fx(64), paddingVertical: fx(10), flexDirection: 'row', alignItems: 'center', gap: fx(12) }}>
      <Text style={{ flex: 1, fontFamily: infliqFonts.regular, fontSize: fx(14), lineHeight: fx(24), color: C.primary }}>{item.q}</Text>
      <Image source={chevronRight} style={{ width: fx(18), height: fx(18) }} />
    </Pressable>
  );
}

export default function Faq() {
  const cached = getCachedSettingsBundle();
  const initialFaqs: QA[] = (cached?.faqs ?? []).map((r: any) => ({
    id: String(r.id || r.question),
    q: String(r.question || ''),
    a: String(r.answer || ''),
    category: String(r.category || 'General'),
  }));
  const [faqs, setFaqs] = useState<QA[]>(initialFaqs);
  const [loading, setLoading] = useState(initialFaqs.length === 0);
  const [openQ, setOpenQ] = useState<string | null>(initialFaqs[0]?.q ?? null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    const trimmed = query.trim();
    if (!trimmed && initialFaqs.length > 0) {
      setLoading(false);
    } else if (faqs.length === 0) {
      setLoading(true);
    }
    const req = trimmed
      ? contentV2Api.getFaqs({ q: trimmed })
      : loadSettingsBundle().then((b) => (b?.faqs?.length ? { faqs: b.faqs } : contentV2Api.getFaqs()));
    req
      .then((res: any) => {
        if (!active) return;
        const rows = Array.isArray(res?.faqs) ? res.faqs : Array.isArray(res) ? res : [];
        const mapped: QA[] = rows.map((r: any) => ({
          id: String(r.id || r.question),
          q: String(r.question || ''),
          a: String(r.answer || ''),
          category: String(r.category || 'General'),
        }));
        setFaqs(mapped);
        if (mapped.length > 0 && !openQ) setOpenQ(mapped[0].q);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query]);

  const sections = useMemo(() => {
    const map = new Map<string, QA[]>();
    faqs.forEach((f) => {
      const list = map.get(f.category) || [];
      list.push(f);
      map.set(f.category, list);
    });
    return Array.from(map.entries()).map(([heading, items]) => ({ heading, items }));
  }, [faqs]);

  const toggle = (q: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpenQ((cur) => (cur === q ? null : q));
  };

  return (
    <SettingsPage title="FAQ" section="Other" note="Can't find an answer? Visit Help for personal support.">
      <Intro heading="A little clarity" text="Quick answers to the questions we hear most." />
      <SearchBox placeholder="Search frequently asked questions" value={query} onChangeText={setQuery} />
      {loading && faqs.length === 0 ? (
        <View style={{ paddingVertical: fx(24), alignItems: 'center' }}>
          <ActivityIndicator size="small" color="#7D3CF8" />
        </View>
      ) : null}
      {sections.map((s, i) => (
        <React.Fragment key={s.heading}>
          {i > 0 ? <SectionDivider /> : null}
          <Group heading={s.heading}>
            {s.items.map((it) => (
              <FaqItem key={it.id} item={it} open={openQ === it.q} onToggle={() => toggle(it.q)} />
            ))}
          </Group>
        </React.Fragment>
      ))}
    </SettingsPage>
  );
}

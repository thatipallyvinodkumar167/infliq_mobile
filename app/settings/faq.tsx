import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, LayoutAnimation, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronDown, ChevronUp, HelpCircle, LifeBuoy } from 'lucide-react-native';
import { fx, infliqFonts, useTheme } from '../../theme';
import { Group, Intro, PrimaryButton, SearchBox, SettingsPage } from '../../components/ui/SettingsKit';
import { LoadError } from '../../components/ui/LoadError';
import { contentV2Api } from '../../services/infliqApi';
import { getCachedSettingsBundle, loadSettingsBundle } from '../../services/content/settingsContentCache';

type QA = { id: string; q: string; a: string; category: string };

function FaqItem({
  item,
  open,
  onToggle,
}: {
  item: QA;
  open: boolean;
  onToggle: () => void;
}) {
  const { theme } = useTheme();
  const isDark = theme.isDark;
  const textColor = isDark ? '#F9FAFB' : '#101828';
  const mutedColor = isDark ? '#98A2B3' : '#667085';
  const answerBg = isDark ? '#1A2232' : '#F9F5FF';
  const iconBg = open ? '#5F03FF' : isDark ? '#251D3D' : '#F4EBFF';
  const iconColor = open ? '#FFFFFF' : '#5F03FF';

  return (
    <Pressable
      onPress={onToggle}
      style={({ pressed }) => ({
        paddingHorizontal: fx(16),
        paddingVertical: fx(14),
        backgroundColor: pressed ? (isDark ? '#1E2634' : '#F9FAFB') : 'transparent',
        gap: fx(10),
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(12) }}>
        <View
          style={{
            width: fx(32),
            height: fx(32),
            borderRadius: fx(10),
            backgroundColor: iconBg,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <HelpCircle size={fx(17)} color={iconColor} />
        </View>
        <View style={{ flex: 1, gap: fx(2) }}>
          <Text
            style={{
              fontFamily: open ? infliqFonts.bold : infliqFonts.semiBold,
              fontSize: fx(14.5),
              lineHeight: fx(20),
              color: textColor,
            }}
          >
            {item.q}
          </Text>
          <Text
            style={{
              fontFamily: infliqFonts.medium,
              fontSize: fx(11),
              color: '#5F03FF',
            }}
          >
            {item.category}
          </Text>
        </View>
        {open ? <ChevronUp size={fx(18)} color="#5F03FF" /> : <ChevronDown size={fx(18)} color={mutedColor} />}
      </View>

      {open ? (
        <View
          style={{
            marginLeft: fx(44),
            padding: fx(12),
            borderRadius: fx(12),
            backgroundColor: answerBg,
          }}
        >
          <Text
            style={{
              fontFamily: infliqFonts.regular,
              fontSize: fx(13.5),
              lineHeight: fx(20),
              color: isDark ? '#D0D5DD' : '#344054',
            }}
          >
            {item.a}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export default function Faq() {
  const router = useRouter();
  const { theme } = useTheme();
  const isDark = theme.isDark;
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
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [loadError, setLoadError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    const trimmed = query.trim();
    if (!trimmed && initialFaqs.length > 0) {
      setLoading(false);
    } else if (faqs.length === 0) {
      setLoading(true);
    }
    setLoadError(null);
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
      .catch((error: unknown) => {
        if (active) setLoadError(error);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query, reloadKey]);

  const categories = useMemo(() => {
    const uniq = Array.from(new Set(faqs.map((f) => f.category).filter(Boolean)));
    return ['All', ...uniq];
  }, [faqs]);

  const visibleFaqs = useMemo(() => {
    if (selectedCategory === 'All') return faqs;
    return faqs.filter((f) => f.category === selectedCategory);
  }, [faqs, selectedCategory]);

  const toggle = (q: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpenQ((cur) => (cur === q ? null : q));
  };

  return (
    <SettingsPage
      title="FAQ"
      section="Support & Help"
      note="Can't find what you need? Reach out via Help Center anytime."
    >
      <Intro
        heading="Frequently asked questions"
        text="Tap any question to view the full answer or filter by topic."
      />

      <SearchBox
        placeholder="Search frequently asked questions..."
        value={query}
        onChangeText={setQuery}
      />

      {categories.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: fx(8), paddingVertical: fx(2) }}
        >
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => setSelectedCategory(cat)}
                style={{
                  paddingHorizontal: fx(14),
                  paddingVertical: fx(8),
                  borderRadius: fx(999),
                  backgroundColor: active ? '#5F03FF' : isDark ? '#131926' : '#FFFFFF',
                  borderWidth: 1,
                  borderColor: active ? '#5F03FF' : isDark ? '#1F2937' : '#EAECF0',
                }}
              >
                <Text
                  style={{
                    fontFamily: infliqFonts.semiBold,
                    fontSize: fx(12.5),
                    color: active ? '#FFFFFF' : isDark ? '#D0D5DD' : '#344054',
                  }}
                >
                  {cat}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {loadError && faqs.length > 0 ? (
        <LoadError compact error={loadError} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : null}

      {loading && faqs.length === 0 ? (
        <View style={{ paddingVertical: fx(28), alignItems: 'center' }}>
          <ActivityIndicator size="small" color="#5F03FF" />
        </View>
      ) : loadError && faqs.length === 0 ? (
        <LoadError error={loadError} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : visibleFaqs.length === 0 ? (
        <View
          style={{
            padding: fx(24),
            borderRadius: fx(18),
            backgroundColor: isDark ? '#131926' : '#FFFFFF',
            borderWidth: 1,
            borderColor: isDark ? '#1F2937' : '#EAECF0',
            alignItems: 'center',
            gap: fx(6),
          }}
        >
          <LifeBuoy size={fx(24)} color="#5F03FF" />
          <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(14), color: isDark ? '#F9FAFB' : '#101828' }}>
            No matching questions found
          </Text>
          <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(12.5), color: '#667085', textAlign: 'center' }}>
            Try another keyword or open Help Center to message our support team.
          </Text>
        </View>
      ) : (
        <Group heading={`Questions (${visibleFaqs.length})`}>
          {visibleFaqs.map((it) => (
            <FaqItem
              key={it.id}
              item={it}
              open={openQ === it.q}
              onToggle={() => toggle(it.q)}
            />
          ))}
        </Group>
      )}

      <PrimaryButton
        label="Open Help Center"
        onPress={() => router.push('/settings/help' as never)}
      />
    </SettingsPage>
  );
}

import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Text, View } from 'react-native';
import { usersV2Api } from '../../services/infliqApi';
import { fx, infliqFonts } from '../../theme';
import { C, Group, Intro, Row, SectionDivider, SettingsPage, SubtleBox } from '../../components/ui/SettingsKit';

type A11yKey = 'increaseContrast' | 'reduceMotion' | 'autoplayVideos' | 'showCaptions' | 'imageDescriptions';

const INITIAL_A11Y: Record<A11yKey, boolean> = {
  increaseContrast: false,
  reduceMotion: false,
  autoplayVideos: true,
  showCaptions: false,
  imageDescriptions: false,
};

const SIZES = ['Small', 'Default', 'Large', 'Extra large'];
const PREVIEW_PX: Record<string, number> = { Small: 12, Default: 14, Large: 16, 'Extra large': 18 };

export default function Accessibility() {
  const [a11y, setA11y] = useState<Record<A11yKey, boolean>>(INITIAL_A11Y);
  const [loading, setLoading] = useState(true);
  const [size, setSize] = useState('Default');
  const nextSize = () => setSize((s) => SIZES[(SIZES.indexOf(s) + 1) % SIZES.length]);
  const px = PREVIEW_PX[size];

  useEffect(() => {
    let mounted = true;
    usersV2Api
      .getPreferences()
      .then((res: any) => {
        if (!mounted) return;
        const a = res?.preferences?.accessibility ?? res?.accessibility;
        if (a && typeof a === 'object') {
          setA11y((prev) => ({
            increaseContrast: typeof a.increaseContrast === 'boolean' ? a.increaseContrast : prev.increaseContrast,
            reduceMotion: typeof a.reduceMotion === 'boolean' ? a.reduceMotion : prev.reduceMotion,
            autoplayVideos: typeof a.autoplayVideos === 'boolean' ? a.autoplayVideos : prev.autoplayVideos,
            showCaptions: typeof a.showCaptions === 'boolean' ? a.showCaptions : prev.showCaptions,
            imageDescriptions:
              typeof a.imageDescriptions === 'boolean' ? a.imageDescriptions : prev.imageDescriptions,
          }));
        }
      })
      .catch((err: any) => {
        if (mounted) Alert.alert('Load Failed', err?.message || 'Unable to load accessibility preferences.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const toggle = (key: A11yKey) => ({
    value: a11y[key],
    onChange: async (next: boolean) => {
      const prev = a11y[key];
      setA11y((p) => ({ ...p, [key]: next }));
      try {
        await usersV2Api.updateAccessibility({ [key]: next });
      } catch (err: any) {
        setA11y((p) => ({ ...p, [key]: prev }));
        Alert.alert('Update Failed', err?.message || 'Unable to update accessibility setting.');
      }
    },
  });

  return (
    <SettingsPage title="Accessibility" section="More info & Support" note="Preferences are saved to your account.">
      <Intro heading="A more comfortable experience" text="Adjust how INFLIQ looks, sounds and moves to suit your needs." />
      {loading ? (
        <View style={{ paddingVertical: fx(12), alignItems: 'center' }}>
          <ActivityIndicator size="small" color={C.action} />
        </View>
      ) : null}
      <Group heading="Vision & readability">
        <Row label="Text size" value={size} chevron onPress={nextSize} />
        <SubtleBox>
          <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(12), lineHeight: fx(16), color: C.secondary }}>PREVIEW</Text>
          <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(px), lineHeight: fx(px + 10), color: C.primary }}>
            A space for every voice, including yours.
          </Text>
        </SubtleBox>
        <Row label="Increase contrast" detail="Make text and controls easier to see" toggle={toggle('increaseContrast')} />
        <Row label="Image descriptions" detail="Read image descriptions when available" toggle={toggle('imageDescriptions')} />
      </Group>
      <SectionDivider />
      <Group heading="Motion & media">
        <Row label="Reduce motion" detail="Limit animations and moving effects" toggle={toggle('reduceMotion')} />
        <Row label="Autoplay videos" detail="Play videos as you scroll" toggle={toggle('autoplayVideos')} />
        <Row label="Always show captions" detail="Display captions when available" toggle={toggle('showCaptions')} />
      </Group>
    </SettingsPage>
  );
}

import React, { useState } from 'react';
import { Text } from 'react-native';
import { fx, infliqFonts } from '../../theme';
import { C, Group, Intro, Row, SectionDivider, SettingsPage, SubtleBox, useToggles } from '../../components/ui/SettingsKit';

// Figma: Accessibility 4:24248
const SIZES = ['Small', 'Default', 'Large', 'Extra large'];
const PREVIEW_PX: Record<string, number> = { Small: 12, Default: 14, Large: 16, 'Extra large': 18 };

export default function Accessibility() {
  const t = useToggles({ contrast: false, reader: true, motion: true, autoplay: false, captions: true, sounds: false });
  const [size, setSize] = useState('Default');
  const nextSize = () => setSize((s) => SIZES[(SIZES.indexOf(s) + 1) % SIZES.length]);
  const px = PREVIEW_PX[size];

  return (
    <SettingsPage title="Accessibility" section="More info & Support" note="Some preferences also follow your device settings.">
      <Intro heading="A more comfortable experience" text="Adjust how INFLIQ looks, sounds and moves to suit your needs." />
      <Group heading="Vision & readability">
        <Row label="Text size" value={size} chevron onPress={nextSize} />
        <SubtleBox>
          <Text style={{ fontFamily: infliqFonts.medium, fontSize: fx(12), lineHeight: fx(16), color: C.secondary }}>PREVIEW</Text>
          <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(px), lineHeight: fx(px + 10), color: C.primary }}>
            A space for every voice, including yours.
          </Text>
        </SubtleBox>
        <Row label="Increase contrast" detail="Make text and controls easier to see" toggle={t('contrast')} />
        <Row label="Screen reader descriptions" detail="Read image descriptions when available" toggle={t('reader')} />
      </Group>
      <SectionDivider />
      <Group heading="Motion & media">
        <Row label="Reduce motion" detail="Limit animations and moving effects" toggle={t('motion')} />
        <Row label="Autoplay videos" detail="Play videos as you scroll" toggle={t('autoplay')} />
        <Row label="Always show captions" detail="Display captions when available" toggle={t('captions')} />
      </Group>
      <SectionDivider />
      <Group heading="Audio">
        <Row label="Sound effects" detail="Play sounds for in-app actions" toggle={t('sounds')} />
        <Row label="Accessibility feedback" detail="Tell us how we can improve" chevron />
      </Group>
    </SettingsPage>
  );
}

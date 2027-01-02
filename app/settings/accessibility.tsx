import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import { setReduceMotion } from '../../components/ui/Motion';
import { Captions, Contrast, Image as ImageIcon, PlayCircle, Sparkles, Type } from 'lucide-react-native';
import { usersV2Api } from '../../services/infliqApi';
import { fx, infliqFonts, useTheme } from '../../theme';
import { C, Group, Intro, SettingsPage, Switch } from '../../components/ui/SettingsKit';

type A11yKey = 'increaseContrast' | 'reduceMotion' | 'autoplayVideos' | 'showCaptions' | 'imageDescriptions';

const INITIAL_A11Y: Record<A11yKey, boolean> = {
  increaseContrast: false,
  reduceMotion: false,
  autoplayVideos: true,
  showCaptions: false,
  imageDescriptions: false,
};

const SIZE_OPTIONS: { label: string; api: 'small' | 'medium' | 'large' | 'xlarge'; px: number }[] = [
  { label: 'Small', api: 'small', px: 12 },
  { label: 'Default', api: 'medium', px: 14 },
  { label: 'Large', api: 'large', px: 16 },
  { label: 'XL', api: 'xlarge', px: 18 },
];

function A11yToggleRow({
  Icon,
  tint,
  bg,
  label,
  detail,
  value,
  onChange,
}: {
  Icon: React.ComponentType<{ size?: number; color?: string }>;
  tint: string;
  bg: string;
  label: string;
  detail: string;
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  const { theme } = useTheme();
  const isDark = theme.isDark;
  return (
    <Pressable
      onPress={() => onChange(!value)}
      style={({ pressed }) => ({
        minHeight: fx(58),
        paddingVertical: fx(12),
        paddingHorizontal: fx(14),
        flexDirection: 'row',
        alignItems: 'center',
        gap: fx(12),
        backgroundColor: pressed ? (isDark ? '#1E2634' : '#F9FAFB') : 'transparent',
      })}
    >
      <View
        style={{
          width: fx(36),
          height: fx(36),
          borderRadius: fx(10),
          backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon size={fx(18)} color={tint} />
      </View>
      <View style={{ flex: 1, gap: fx(2) }}>
        <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(14.5), color: isDark ? '#F9FAFB' : '#101828' }}>
          {label}
        </Text>
        <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(12), color: isDark ? '#98A2B3' : '#667085' }}>
          {detail}
        </Text>
      </View>
      <Switch value={value} onChange={onChange} />
    </Pressable>
  );
}

export default function Accessibility() {
  const { theme } = useTheme();
  const isDark = theme.isDark;
  const [a11y, setA11y] = useState<Record<A11yKey, boolean>>(INITIAL_A11Y);
  const [loading, setLoading] = useState(true);
  const [sizeApi, setSizeApi] = useState<'small' | 'medium' | 'large' | 'xlarge'>('medium');

  const activeSize = SIZE_OPTIONS.find((s) => s.api === sizeApi) ?? SIZE_OPTIONS[1];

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
          if (typeof a.reduceMotion === 'boolean') setReduceMotion(a.reduceMotion);
          if (a.textSize && SIZE_OPTIONS.some((s) => s.api === a.textSize)) {
            setSizeApi(a.textSize);
          }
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
        if (key === 'reduceMotion') setReduceMotion(next);
      } catch (err: any) {
        setA11y((p) => ({ ...p, [key]: prev }));
        Alert.alert('Update Failed', err?.message || 'Unable to update accessibility setting.');
      }
    },
  });

  const selectTextSize = async (next: 'small' | 'medium' | 'large' | 'xlarge') => {
    const prev = sizeApi;
    setSizeApi(next);
    try {
      await usersV2Api.updateAccessibility({ textSize: next });
    } catch (err: any) {
      setSizeApi(prev);
      Alert.alert('Update Failed', err?.message || 'Unable to update text size.');
    }
  };

  return (
    <SettingsPage title="Accessibility" section="Display & Media" note="Preferences are saved to your account.">
      <Intro heading="A more comfortable experience" text="Adjust how INFLIQ looks, sounds and moves to suit your needs." />

      {loading ? (
        <View style={{ paddingVertical: fx(8), alignItems: 'center' }}>
          <ActivityIndicator size="small" color={C.action} />
        </View>
      ) : null}

      <Group heading="Text size">
        <View style={{ padding: fx(14), gap: fx(12) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(10) }}>
            <View
              style={{
                width: fx(34),
                height: fx(34),
                borderRadius: fx(10),
                backgroundColor: isDark ? '#251D3D' : '#F4EBFF',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Type size={fx(17)} color="#5F03FF" />
            </View>
            <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(14.5), color: isDark ? '#F9FAFB' : '#101828', flex: 1 }}>
              Reading size
            </Text>
            <Text style={{ fontFamily: infliqFonts.semiBold, fontSize: fx(12.5), color: '#5F03FF' }}>
              {activeSize.label}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', gap: fx(8) }}>
            {SIZE_OPTIONS.map((opt) => {
              const active = opt.api === sizeApi;
              return (
                <Pressable
                  key={opt.api}
                  onPress={() => selectTextSize(opt.api)}
                  style={{
                    flex: 1,
                    paddingVertical: fx(8),
                    borderRadius: fx(10),
                    alignItems: 'center',
                    backgroundColor: active ? '#5F03FF' : isDark ? '#1A2232' : '#F2F4F7',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: infliqFonts.semiBold,
                      fontSize: fx(12.5),
                      color: active ? '#FFFFFF' : isDark ? '#D0D5DD' : '#344054',
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View
            style={{
              padding: fx(14),
              borderRadius: fx(14),
              backgroundColor: isDark ? '#1A2232' : '#F9F5FF',
              borderWidth: 1,
              borderColor: isDark ? '#2E2252' : '#E9D7FE',
              gap: fx(4),
            }}
          >
            <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(10.5), letterSpacing: 0.7, color: '#5F03FF' }}>
              LIVE PREVIEW
            </Text>
            <Text
              style={{
                fontFamily: infliqFonts.regular,
                fontSize: fx(activeSize.px),
                lineHeight: fx(activeSize.px + 8),
                color: isDark ? '#F9FAFB' : '#101828',
              }}
            >
              A space for every voice, including yours.
            </Text>
          </View>
        </View>
      </Group>

      <Group heading="Vision & readability">
        <A11yToggleRow
          Icon={Contrast}
          tint="#2563EB"
          bg="#EFF6FF"
          label="Increase contrast"
          detail="Make text and controls easier to see"
          {...toggle('increaseContrast')}
        />
        <A11yToggleRow
          Icon={ImageIcon}
          tint="#059669"
          bg="#ECFDF5"
          label="Image descriptions"
          detail="Read image descriptions when available"
          {...toggle('imageDescriptions')}
        />
      </Group>

      <Group heading="Motion & media">
        <A11yToggleRow
          Icon={Sparkles}
          tint="#7C3AED"
          bg="#F5F3FF"
          label="Reduce motion"
          detail="Limit animations and moving effects"
          {...toggle('reduceMotion')}
        />
        <A11yToggleRow
          Icon={PlayCircle}
          tint="#EA580C"
          bg="#FFF7ED"
          label="Autoplay videos"
          detail="Play videos as you scroll"
          {...toggle('autoplayVideos')}
        />
        <A11yToggleRow
          Icon={Captions}
          tint="#0891B2"
          bg="#ECFEFF"
          label="Always show captions"
          detail="Display captions when available"
          {...toggle('showCaptions')}
        />
      </Group>
    </SettingsPage>
  );
}

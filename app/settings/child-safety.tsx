import React, { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { Clock, ExternalLink, Mail, ShieldAlert, UserCheck } from 'lucide-react-native';
import { ChevronRight } from '../../components/ui/arrows';
import { useAuth } from '../../hooks/useAuth';
import { ReportModal } from '../../components/safety/ReportModal';
import { Group, Intro, PrimaryButton, SettingsPage } from '../../components/ui/SettingsKit';
import { fx, infliqFonts, useTheme } from '../../theme';

const CHILD_SAFETY_URL = 'https://www.infliq.in/child-safety';

function SafetyRow({
  Icon,
  tint,
  bg,
  label,
  detail,
  onPress,
  showChevron = true,
}: {
  Icon: React.ComponentType<{ size?: number; color?: string }>;
  tint: string;
  bg: string;
  label: string;
  detail: string;
  onPress?: () => void;
  showChevron?: boolean;
}) {
  const { theme } = useTheme();
  const isDark = theme.isDark;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: fx(58),
        paddingVertical: fx(12),
        paddingHorizontal: fx(14),
        flexDirection: 'row',
        alignItems: 'center',
        gap: fx(12),
        backgroundColor: pressed && onPress ? (isDark ? '#1E2634' : '#F9FAFB') : 'transparent',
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
      {showChevron && onPress ? <ChevronRight size={fx(18)} color={isDark ? '#98A2B3' : '#667085'} /> : null}
    </Pressable>
  );
}

export default function ChildSafetyScreen() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const isDark = theme.isDark;
  const [reportOpen, setReportOpen] = useState(false);

  return (
    <SettingsPage
      title="Child Safety Standards"
      section="Safety & Compliance"
      note="INFLIQ has zero tolerance for child sexual abuse and exploitation (CSAE)."
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: fx(12),
          padding: fx(14),
          borderRadius: fx(18),
          backgroundColor: isDark ? '#2A1215' : '#FEF2F2',
          borderWidth: 1,
          borderColor: isDark ? '#7F1D1D' : '#FECACA',
        }}
      >
        <View
          style={{
            width: fx(40),
            height: fx(40),
            borderRadius: fx(12),
            backgroundColor: '#DC2626',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ShieldAlert size={fx(20)} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1, gap: fx(2) }}>
          <Text style={{ fontFamily: infliqFonts.bold, fontSize: fx(14.5), color: isDark ? '#F9FAFB' : '#101828' }}>
            Zero tolerance for child harm
          </Text>
          <Text style={{ fontFamily: infliqFonts.regular, fontSize: fx(12), color: isDark ? '#FCA5A5' : '#7F1D1D' }}>
            Any CSAE content, messages, or accounts are removed immediately and escalated.
          </Text>
        </View>
      </View>

      <Intro
        heading="Protection & reporting"
        text="Report suspected child safety violations directly to our moderation team or review our public standards."
      />

      <Group heading="Standards & reporting">
        <SafetyRow
          Icon={ShieldAlert}
          tint="#DC2626"
          bg="#FEF2F2"
          label="Report a child safety concern"
          detail="Submit an urgent safety report to our moderation team"
          onPress={() => setReportOpen(true)}
        />
        <SafetyRow
          Icon={ExternalLink}
          tint="#5F03FF"
          bg="#F4EBFF"
          label="Public Child Safety Standards"
          detail={CHILD_SAFETY_URL}
          onPress={() => Linking.openURL(CHILD_SAFETY_URL).catch(() => {})}
        />
        <SafetyRow
          Icon={Mail}
          tint="#0284C7"
          bg="#F0F9FF"
          label="Safety contact email"
          detail="safety@infliq.in"
          onPress={() => Linking.openURL('mailto:safety@infliq.in?subject=Child%20Safety%20Report').catch(() => {})}
        />
      </Group>

      <Group heading="How INFLIQ protects minors">
        <SafetyRow
          Icon={UserCheck}
          tint="#059669"
          bg="#ECFDF5"
          label="Minimum age requirement"
          detail="Users must meet the minimum age requirement (13+) at sign-up."
          showChevron={false}
        />
        <SafetyRow
          Icon={Clock}
          tint="#EA580C"
          bg="#FFF7ED"
          label="24/7 Moderation & Escalation"
          detail="Reported CSAE content is removed immediately and escalated to relevant authorities."
          showChevron={false}
        />
      </Group>

      <PrimaryButton label="Report Child Safety Concern" onPress={() => setReportOpen(true)} />

      <ReportModal
        visible={reportOpen}
        targetType="user"
        targetId={user?.id || 'child-safety-report'}
        targetLabel="Child Safety Concern"
        initialReason="Child safety or exploitation (CSAE)"
        onClose={() => setReportOpen(false)}
      />
    </SettingsPage>
  );
}

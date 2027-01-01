import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ShieldAlert, X } from 'lucide-react-native';
import { engagementV2Api } from '../../services/infliqApi';
import { showInfliqToast } from '../ui/InfliqToast';
import { fx, infliqFonts } from '../../theme';

export type ReportTargetType = 'post' | 'comment' | 'user' | 'short' | 'story' | 'live' | 'chat';

export const REPORT_REASONS = [
  { key: 'child_safety', label: 'Child safety or exploitation (CSAE)' },
  { key: 'harassment', label: 'Harassment, bullying or threats' },
  { key: 'hate_speech', label: 'Hate speech or discrimination' },
  { key: 'nudity', label: 'Nudity or sexual content' },
  { key: 'violence', label: 'Violence or self-harm' },
  { key: 'spam', label: 'Spam, scam or fraud' },
  { key: 'impersonation', label: 'Impersonation or fake account' },
  { key: 'other', label: 'Other policy violation' },
] as const;

interface Props {
  visible: boolean;
  targetType: ReportTargetType;
  targetId: string;
  targetLabel?: string;
  initialReason?: string;
  onClose: () => void;
  onSubmitted?: () => void;
}

export function ReportModal({
  visible,
  targetType,
  targetId,
  targetLabel,
  initialReason,
  onClose,
  onSubmitted,
}: Props) {
  const [selectedReason, setSelectedReason] = useState<string>(initialReason || REPORT_REASONS[0].label);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!targetId) {
      setErrorMsg('Unable to identify the item to report.');
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await engagementV2Api.report({
        targetType,
        targetId,
        reason: selectedReason,
        details: details.trim() || undefined,
      });
      showInfliqToast({
        title: 'Report Submitted',
        message: 'Thank you. Our moderation team will review this report.',
        kind: 'published',
      });
      setDetails('');
      onSubmitted?.();
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to submit report right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: fx(8), flex: 1 }}>
              <ShieldAlert size={20} color="#DC2626" />
              <Text style={styles.title} numberOfLines={1}>
                Report {targetLabel || targetType}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={10} accessibilityLabel="Close report dialog">
              <X size={20} color="#667085" />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: fx(360) }} showsVerticalScrollIndicator={false}>
            <Text style={styles.subtitle}>
              Why are you reporting this? Reports are reviewed by our safety team.
            </Text>
            <View style={{ gap: fx(8), marginTop: fx(10) }}>
              {REPORT_REASONS.map((item) => {
                const active = selectedReason === item.label;
                return (
                  <TouchableOpacity
                    key={item.key}
                    onPress={() => setSelectedReason(item.label)}
                    style={[styles.reasonRow, active && styles.reasonRowActive]}
                  >
                    <View style={[styles.radio, active && styles.radioActive]} />
                    <Text style={[styles.reasonText, active && styles.reasonTextActive]}>{item.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.detailsLabel}>Additional details (optional)</Text>
            <TextInput
              value={details}
              onChangeText={setDetails}
              placeholder="Share any context that helps our team review..."
              placeholderTextColor="#98A2B3"
              multiline
              maxLength={500}
              style={styles.input}
            />
          </ScrollView>

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

          <View style={styles.footer}>
            <TouchableOpacity onPress={onClose} style={styles.cancelBtn} disabled={submitting}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleSubmit}
              style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.submitText}>Submit Report</Text>
              )}
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 24, 40, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: fx(22),
    borderTopRightRadius: fx(22),
    padding: fx(20),
    paddingBottom: fx(28),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: fx(8),
  },
  title: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(17),
    color: '#101828',
    textTransform: 'capitalize',
  },
  subtitle: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(13),
    color: '#667085',
    lineHeight: fx(18),
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(10),
    paddingVertical: fx(10),
    paddingHorizontal: fx(12),
    borderRadius: fx(12),
    borderWidth: 1,
    borderColor: '#E4E7EC',
    backgroundColor: '#FFFFFF',
  },
  reasonRowActive: {
    borderColor: '#5F03FF',
    backgroundColor: '#F9F5FF',
  },
  radio: {
    width: fx(16),
    height: fx(16),
    borderRadius: fx(8),
    borderWidth: 2,
    borderColor: '#98A2B3',
  },
  radioActive: {
    borderColor: '#5F03FF',
    backgroundColor: '#5F03FF',
  },
  reasonText: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(13.5),
    color: '#344054',
    flex: 1,
  },
  reasonTextActive: {
    color: '#5F03FF',
    fontFamily: infliqFonts.semiBold,
  },
  detailsLabel: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(12.5),
    color: '#344054',
    marginTop: fx(14),
    marginBottom: fx(6),
  },
  input: {
    borderWidth: 1,
    borderColor: '#D0D5DD',
    borderRadius: fx(12),
    padding: fx(10),
    minHeight: fx(72),
    textAlignVertical: 'top',
    fontFamily: infliqFonts.regular,
    fontSize: fx(13),
    color: '#101828',
  },
  errorText: {
    fontFamily: infliqFonts.medium,
    fontSize: fx(12.5),
    color: '#DC2626',
    marginTop: fx(8),
  },
  footer: {
    flexDirection: 'row',
    gap: fx(10),
    marginTop: fx(16),
  },
  cancelBtn: {
    flex: 1,
    height: fx(44),
    borderRadius: fx(12),
    borderWidth: 1,
    borderColor: '#D0D5DD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(14),
    color: '#344054',
  },
  submitBtn: {
    flex: 1.5,
    height: fx(44),
    borderRadius: fx(12),
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(14),
    color: '#FFFFFF',
  },
});

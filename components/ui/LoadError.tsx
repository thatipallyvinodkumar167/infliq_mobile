import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { friendlyError } from '../../services/http';
import { fx, infliqFonts, useTheme } from '../../theme';

type LoadErrorProps = {
  error: unknown;
  onRetry: () => void;
  /** Short strip above content that is still usable, instead of a full empty-state block. */
  compact?: boolean;
  /** For screens that are always dark, such as Shorts. */
  dark?: boolean;
};

/** Shown when content could not be loaded, so a failure never looks like an empty account. */
export function LoadError({ error, onRetry, compact = false, dark = false }: LoadErrorProps) {
  const { theme } = useTheme();
  const onDark = dark || theme.isDark;
  return (
    <View
      accessibilityRole="alert"
      style={[
        compact ? styles.compact : styles.full,
        compact && { backgroundColor: onDark ? 'rgba(255,255,255,0.08)' : '#FEF3F2' },
      ]}
    >
      {compact ? null : <Text style={[styles.title, { color: onDark ? '#FFFFFF' : '#101828' }]}>Couldn't load this</Text>}
      <Text
        style={[
          styles.message,
          { color: onDark ? 'rgba(255,255,255,0.78)' : '#475467' },
          compact ? { flex: 1 } : { textAlign: 'center' },
        ]}
      >
        {typeof error === 'string' ? error : friendlyError(error)}
      </Text>
      <TouchableOpacity onPress={onRetry} accessibilityRole="button" accessibilityLabel="Retry" style={styles.button}>
        <Text style={styles.buttonText}>Retry</Text>
      </TouchableOpacity>
    </View>
  );
}

type ListFooterProps = { loading: boolean; error: unknown; onRetry: () => void; dark?: boolean };

/** End of an endless list: a spinner while the next page loads, or Retry if that page failed. */
export function LoadMoreFooter({ loading, error, onRetry, dark }: ListFooterProps) {
  if (loading) return <ActivityIndicator color="#5F03FF" style={{ paddingVertical: fx(18) }} />;
  if (error) return <LoadError compact error={error} onRetry={onRetry} dark={dark} />;
  return null;
}

const styles = StyleSheet.create({
  full: { alignItems: 'center', justifyContent: 'center', paddingVertical: fx(48), paddingHorizontal: fx(28), gap: fx(10) },
  compact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(12),
    marginVertical: fx(10),
    paddingVertical: fx(10),
    paddingHorizontal: fx(14),
    borderRadius: fx(12),
  },
  title: { fontFamily: infliqFonts.bold, fontSize: fx(16) },
  message: { fontFamily: infliqFonts.medium, fontSize: fx(13), lineHeight: fx(19) },
  button: { backgroundColor: '#5F03FF', paddingHorizontal: fx(18), paddingVertical: fx(9), borderRadius: fx(18) },
  buttonText: { fontFamily: infliqFonts.semiBold, fontSize: fx(13), color: '#FFFFFF' },
});

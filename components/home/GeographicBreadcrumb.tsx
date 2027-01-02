import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Globe } from 'lucide-react-native';
import { ChevronRight } from '../ui/arrows';
import { fx, infliqFonts, useTheme } from '../../theme';

export interface BreadcrumbCrumb {
  key: string;
  label: string;
  onPress: () => void;
}

export function GeographicBreadcrumb({ crumbs }: { crumbs: BreadcrumbCrumb[] }) {
  const { theme } = useTheme();
  const chipBg = theme.isDark ? '#161B2E' : '#F4F4F6';
  const textPrimary = theme.isDark ? theme.colors.textPrimary : '#101828';
  const textMuted = theme.isDark ? theme.colors.textSecondary : '#667085';

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {crumbs.map((c, idx) => {
        const isLast = idx === crumbs.length - 1;
        return (
          <View key={c.key} style={styles.item}>
            <Pressable
              onPress={c.onPress}
              style={[
                styles.pill,
                { backgroundColor: isLast ? '#5F03FF' : chipBg },
              ]}
            >
              {idx === 0 && (
                <Globe size={12} color={isLast ? '#FFFFFF' : '#5F03FF'} />
              )}
              <Text
                style={[
                  styles.label,
                  { color: isLast ? '#FFFFFF' : textPrimary },
                ]}
              >
                {c.label}
              </Text>
            </Pressable>
            {!isLast && <ChevronRight size={14} color={textMuted} />}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: fx(16),
    paddingVertical: fx(6),
    alignItems: 'center',
    gap: fx(4),
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(4),
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fx(5),
    paddingHorizontal: fx(10),
    paddingVertical: fx(5),
    borderRadius: fx(14),
  },
  label: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(11.5),
  },
});

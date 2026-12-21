import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

export type MapSection = 'verified' | 'pulse' | 'hashtags';

const OPTIONS: { id: MapSection; label: string }[] = [
  { id: 'verified', label: 'Verified Voice' },
  { id: 'pulse', label: 'Global Pulse' },
  { id: 'hashtags', label: 'Hashtags' },
];

type Props = {
  value: MapSection;
  onChange: (section: MapSection) => void;
};

export function MapSectionSelector({ value, onChange }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.row}
    >
      {OPTIONS.map((option) => {
        const active = option.id === value;
        return (
          <Pressable
            key={option.id}
            onPress={() => onChange(option.id)}
            style={[styles.pill, active && styles.pillActive]}
          >
            <Text style={[styles.label, active && styles.labelActive]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1 },
  row: {
    gap: 8,
  },
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(12, 16, 24, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  pillActive: {
    backgroundColor: '#F8FAFC',
    borderColor: '#F8FAFC',
  },
  label: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
  },
  labelActive: {
    color: '#0F172A',
  },
});

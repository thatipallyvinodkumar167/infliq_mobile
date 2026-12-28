import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fx, infliqFonts } from '../../theme';

interface Props {
  total: number;
  activeIndex: number;
}

export function ImagePositionIndicator({ total, activeIndex }: Props) {
  if (total <= 1) return null;

  return (
    <>
      {/* Top-right counter badge: e.g. 2/5 */}
      <View style={styles.counterPill} pointerEvents="none">
        <Text style={styles.counterText}>
          {activeIndex + 1}/{total}
        </Text>
      </View>

      {/* Bottom-center dots: ● ○ ○ ○ ○ */}
      <View style={styles.dotsRow} pointerEvents="none">
        {Array.from({ length: total }).map((_, i) => {
          const active = i === activeIndex;
          return (
            <View
              key={i}
              style={[
                styles.dot,
                active ? styles.dotActive : styles.dotInactive,
              ]}
            />
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  counterPill: {
    position: 'absolute',
    top: fx(14),
    right: fx(14),
    backgroundColor: 'rgba(16, 24, 40, 0.72)',
    paddingHorizontal: fx(10),
    paddingVertical: fx(4),
    borderRadius: fx(999),
  },
  counterText: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(11.5),
    color: '#FFFFFF',
  },
  dotsRow: {
    position: 'absolute',
    bottom: fx(15),
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: fx(6),
  },
  dot: {
    height: fx(6.5),
    borderRadius: fx(3.25),
  },
  dotActive: {
    width: fx(14),
    backgroundColor: '#FFFFFF',
  },
  dotInactive: {
    width: fx(6.5),
    backgroundColor: 'rgba(255,255,255,0.48)',
  },
});

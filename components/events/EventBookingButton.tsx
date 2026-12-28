import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text } from 'react-native';
import { Check } from 'lucide-react-native';
import { infliqFonts } from '../../theme';

interface Props {
  booked: boolean;
  onPress: () => void;
  compact?: boolean;
}

export function EventBookingButton({ booked, onPress, compact }: Props) {
  const scale = useRef(new Animated.Value(1)).current;
  const checkPop = useRef(new Animated.Value(booked ? 1 : 0)).current;

  useEffect(() => {
    if (booked) {
      Animated.sequence([
        Animated.timing(scale, { toValue: 0.94, duration: 90, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }),
      ]).start();
      Animated.spring(checkPop, { toValue: 1, friction: 5, useNativeDriver: true }).start();
    } else {
      checkPop.setValue(0);
    }
  }, [booked, scale, checkPop]);

  const handlePress = () => {
    if (booked) return;
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.95, duration: 80, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 5, useNativeDriver: true }),
    ]).start();
    onPress();
  };

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        onPress={handlePress}
        disabled={booked}
        accessibilityRole="button"
        accessibilityLabel={booked ? 'Booked' : 'Book Event'}
        style={({ pressed }) => [
          styles.btn,
          compact && styles.btnCompact,
          booked ? styles.btnBooked : styles.btnPrimary,
          pressed && !booked && { opacity: 0.88 },
        ]}
      >
        {booked ? (
          <Animated.View style={[styles.row, { transform: [{ scale: checkPop }] }]}>
            <Check size={16} color="#FFFFFF" strokeWidth={2.8} />
            <Text style={styles.text}>Booked</Text>
          </Animated.View>
        ) : (
          <Text style={styles.text}>Book Event</Text>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  btn: {
    height: 46,
    paddingHorizontal: 22,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnCompact: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  btnPrimary: {
    backgroundColor: '#5F03FF',
    shadowColor: '#5F03FF',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 5,
  },
  btnBooked: {
    backgroundColor: '#12B76A',
    shadowColor: '#12B76A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 3,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  text: {
    fontFamily: infliqFonts.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
});

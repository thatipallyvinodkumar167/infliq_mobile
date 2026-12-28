import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import type { EventItem } from '../../data/events';
import { EventCardFront } from './EventCardFront';

interface Props {
  event: EventItem;
  backEvents?: EventItem[];
  booked?: boolean;
  onBook?: () => void;
  onCycleNext?: () => void;
  width?: number;
  height?: number;
}

export function EventCard({ event, backEvents = [], onCycleNext, width = 264, height = 342 }: Props) {
  const deckAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    deckAnim.setValue(1);
    Animated.spring(deckAnim, {
      toValue: 0,
      friction: 7,
      tension: 65,
      useNativeDriver: true,
    }).start();
  }, [event.id, deckAnim]);

  const deckScale = deckAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.92],
  });
  const deckTranslateY = deckAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 14],
  });
  const deckRotate = deckAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '-3deg'],
  });

  const back2 = backEvents[1];
  const back1 = backEvents[0];

  return (
    <View style={[styles.stage, { width: width + 28, height: height + 40 }]}>
      {/* Stacked back/side cards with real event previews (tap to bring to front) */}
      {onCycleNext && (
        <>
          <Pressable
            onPress={onCycleNext}
            accessibilityLabel="Show next event card"
            hitSlop={10}
            style={[
              styles.stackCard,
              styles.stackBack2,
              { width: width - 16, height: height - 10 },
            ]}
          >
            {back2 ? <Image source={back2.image} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
          </Pressable>
          <Pressable
            onPress={onCycleNext}
            accessibilityLabel="Show next event card"
            hitSlop={10}
            style={[
              styles.stackCard,
              styles.stackBack1,
              { width: width - 8, height: height - 4 },
            ]}
          >
            {back1 ? <Image source={back1.image} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
          </Pressable>
        </>
      )}

      {/* Active Front Card (tap to advance to next card in stack) */}
      <Animated.View
        style={[
          styles.cardBox,
          {
            width,
            height,
            transform: [
              { perspective: 1200 },
              { scale: deckScale },
              { translateY: deckTranslateY },
              { rotate: deckRotate },
            ],
          },
        ]}
      >
        <EventCardFront event={event} onFlip={() => onCycleNext?.()} />
      </Animated.View>

      {/* Overlapping attendee avatars at bottom center (matching Figma/design) */}
      <View style={styles.avatarsRow} pointerEvents="none">
        {event.attendeeAvatars.map((src, i) => (
          <Image
            key={i}
            source={src}
            style={[styles.avatar, i > 0 && { marginLeft: -10 }]}
            contentFit="cover"
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 18,
  },
  stackCard: {
    position: 'absolute',
    borderRadius: 22,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
  },
  stackBack2: {
    top: 2,
    backgroundColor: '#A5C9EC',
    transform: [{ rotate: '4deg' }, { translateX: 12 }],
  },
  stackBack1: {
    top: 9,
    backgroundColor: '#69ACE9',
    transform: [{ rotate: '-3.5deg' }, { translateX: -10 }],
  },
  cardBox: {
    position: 'relative',
  },
  face: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backfaceVisibility: 'hidden',
  },
  avatarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: -18,
    zIndex: 10,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
});

import React, { useMemo, useRef } from 'react';
import { Animated, PanResponder, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { X } from 'lucide-react-native';
import { infliqFonts } from '../../theme';

export interface TextOverlayItem {
  id: string;
  text: string;
  color: string;
  bgColor: string;
  fontFamily: string;
  fontSize: number;
  align: 'left' | 'center' | 'right';
  xRatio: number; // 0..1 relative to canvas width
  yRatio: number; // 0..1 relative to canvas height
  scale: number;
  rotation: number; // degrees
}

interface Props {
  item: TextOverlayItem;
  canvasSize: { width: number; height: number };
  selected: boolean;
  onSelect: (id: string) => void;
  onDoubleTap: (id: string) => void;
  onChange: (id: string, patch: Partial<TextOverlayItem>) => void;
  onDragStateChange?: (dragging: boolean, inTrashZone: boolean) => void;
  onDelete: (id: string) => void;
}

function touchDistance(t0: { pageX: number; pageY: number }, t1: { pageX: number; pageY: number }): number {
  const dx = t1.pageX - t0.pageX;
  const dy = t1.pageY - t0.pageY;
  return Math.sqrt(dx * dx + dy * dy);
}

function touchAngle(t0: { pageX: number; pageY: number }, t1: { pageX: number; pageY: number }): number {
  return (Math.atan2(t1.pageY - t0.pageY, t1.pageX - t0.pageX) * 180) / Math.PI;
}

export function DraggableTextOverlay({
  item,
  canvasSize,
  selected,
  onSelect,
  onDoubleTap,
  onChange,
  onDragStateChange,
  onDelete,
}: Props) {
  const itemRef = useRef(item);
  itemRef.current = item;
  const canvasRef = useRef(canvasSize);
  canvasRef.current = canvasSize;
  const lastTapRef = useRef(0);
  const startPosRef = useRef({ xRatio: item.xRatio, yRatio: item.yRatio });
  const pinchStartRef = useRef<{ dist: number; angle: number; scale: number; rotation: number } | null>(null);
  const movedRef = useRef(false);
  const dragOffset = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const lastTrashRef = useRef(false);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 2 || Math.abs(g.dy) > 2,
        onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 3 || Math.abs(g.dy) > 3,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt) => {
          movedRef.current = false;
          lastTrashRef.current = false;
          dragOffset.setValue({ x: 0, y: 0 });
          startPosRef.current = {
            xRatio: itemRef.current.xRatio,
            yRatio: itemRef.current.yRatio,
          };
          const touches = evt.nativeEvent.touches;
          if (touches.length >= 2) {
            pinchStartRef.current = {
              dist: Math.max(1, touchDistance(touches[0], touches[1])),
              angle: touchAngle(touches[0], touches[1]),
              scale: itemRef.current.scale,
              rotation: itemRef.current.rotation,
            };
          } else {
            pinchStartRef.current = null;
          }
          onSelect(itemRef.current.id);
        },
        onPanResponderMove: (evt, g) => {
          const touches = evt.nativeEvent.touches;
          if (touches.length >= 2) {
            movedRef.current = true;
            if (!pinchStartRef.current) {
              pinchStartRef.current = {
                dist: Math.max(1, touchDistance(touches[0], touches[1])),
                angle: touchAngle(touches[0], touches[1]),
                scale: itemRef.current.scale,
                rotation: itemRef.current.rotation,
              };
            }
            const dist = touchDistance(touches[0], touches[1]);
            const angle = touchAngle(touches[0], touches[1]);
            const nextScale = Math.max(0.5, Math.min(3.2, pinchStartRef.current.scale * (dist / pinchStartRef.current.dist)));
            const nextRot = pinchStartRef.current.rotation + (angle - pinchStartRef.current.angle);
            onChange(itemRef.current.id, { scale: nextScale, rotation: nextRot });
            return;
          }

          if (Math.abs(g.dx) > 2 || Math.abs(g.dy) > 2) {
            movedRef.current = true;
          } else {
            return;
          }

          const cw = Math.max(1, canvasRef.current.width);
          const ch = Math.max(1, canvasRef.current.height);
          const minDx = (0.06 - startPosRef.current.xRatio) * cw;
          const maxDx = (0.94 - startPosRef.current.xRatio) * cw;
          const minDy = (0.06 - startPosRef.current.yRatio) * ch;
          const maxDy = (0.94 - startPosRef.current.yRatio) * ch;
          const clampedDx = Math.max(minDx, Math.min(maxDx, g.dx));
          const clampedDy = Math.max(minDy, Math.min(maxDy, g.dy));

          // Update Animated.ValueXY directly for 60fps lag-free movement
          dragOffset.setValue({ x: clampedDx, y: clampedDy });

          const currentYRatio = startPosRef.current.yRatio + clampedDy / ch;
          const inTrash = currentYRatio >= 0.85;
          if (inTrash !== lastTrashRef.current) {
            lastTrashRef.current = inTrash;
            onDragStateChange?.(true, inTrash);
          } else if (!lastTrashRef.current) {
            onDragStateChange?.(true, false);
          }
        },
        onPanResponderRelease: (_, g) => {
          const cw = Math.max(1, canvasRef.current.width);
          const ch = Math.max(1, canvasRef.current.height);
          const finalX = Math.max(0.06, Math.min(0.94, startPosRef.current.xRatio + g.dx / cw));
          const finalY = Math.max(0.06, Math.min(0.94, startPosRef.current.yRatio + g.dy / ch));

          dragOffset.setValue({ x: 0, y: 0 });
          onDragStateChange?.(false, false);

          if (movedRef.current) {
            if (finalY >= 0.85) {
              onDelete(itemRef.current.id);
            } else {
              onChange(itemRef.current.id, { xRatio: finalX, yRatio: finalY });
            }
          } else {
            const now = Date.now();
            if (now - lastTapRef.current < 280) {
              lastTapRef.current = 0;
              onDoubleTap(itemRef.current.id);
            } else {
              lastTapRef.current = now;
            }
          }
          pinchStartRef.current = null;
          lastTrashRef.current = false;
        },
        onPanResponderTerminate: () => {
          dragOffset.setValue({ x: 0, y: 0 });
          onDragStateChange?.(false, false);
          pinchStartRef.current = null;
          lastTrashRef.current = false;
        },
      }),
    [dragOffset, onSelect, onDoubleTap, onChange, onDragStateChange, onDelete],
  );

  if (!canvasSize.width || !canvasSize.height || !item.text.trim()) return null;

  const left = item.xRatio * canvasSize.width;
  const top = item.yRatio * canvasSize.height;

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        styles.wrap,
        {
          left,
          top,
          transform: [
            { translateX: Animated.add(-120, dragOffset.x) },
            { translateY: Animated.add(-22, dragOffset.y) },
            { scale: item.scale },
            { rotate: `${item.rotation}deg` },
          ],
        },
      ]}
    >
      <View
        style={[
          styles.bubble,
          { backgroundColor: item.bgColor },
          selected && styles.bubbleSelected,
        ]}
      >
        <Text
          style={[
            styles.text,
            {
              color: item.color,
              fontFamily: item.fontFamily || infliqFonts.bold,
              fontSize: item.fontSize,
              textAlign: item.align,
            },
          ]}
        >
          {item.text}
        </Text>
        {selected ? (
          <TouchableOpacity
            onPress={() => onDelete(item.id)}
            hitSlop={10}
            accessibilityLabel="Delete text"
            style={styles.deleteBtn}
          >
            <X size={11} color="#FFFFFF" strokeWidth={3} />
          </TouchableOpacity>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    width: 240,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 15,
  },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    maxWidth: 230,
  },
  bubbleSelected: {
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    borderStyle: 'dashed',
  },
  text: {
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  deleteBtn: {
    position: 'absolute',
    top: -9,
    right: -9,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
});

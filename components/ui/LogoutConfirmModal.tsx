import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { LogOut } from 'lucide-react-native';
import { fx, infliqFonts, useTheme } from '../../theme';

interface Props {
  visible: boolean;
  username?: string | null;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function LogoutConfirmModal({ visible, username, loading, onCancel, onConfirm }: Props) {
  const { theme } = useTheme();
  const scale = useRef(new Animated.Value(0.86)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const iconBounce = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) {
      scale.setValue(0.86);
      opacity.setValue(0);
      iconBounce.setValue(0);
      return;
    }
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
    ]).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(iconBounce, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(iconBounce, { toValue: 0, duration: 900, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [visible, scale, opacity, iconBounce]);

  const iconTranslateX = iconBounce.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onCancel}>
      <View style={styles.root}>
        <Pressable style={StyleSheet.absoluteFill} onPress={loading ? undefined : onCancel}>
          <BlurView intensity={18} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10, 12, 24, 0.56)' }]} />
        </Pressable>

        <Animated.View
          style={[
            styles.card,
            {
              backgroundColor: theme.isDark ? theme.colors.surfaceCard : '#FFFFFF',
              borderColor: theme.isDark ? 'rgba(139, 92, 246, 0.35)' : 'rgba(95, 3, 255, 0.12)',
              opacity,
              transform: [{ scale }],
            },
          ]}
        >
          <LinearGradient
            colors={['#FF3B5C', '#5F03FF']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.badge}
          >
            <Animated.View style={{ transform: [{ translateX: iconTranslateX }] }}>
              <LogOut size={fx(26)} color="#FFFFFF" strokeWidth={2.2} />
            </Animated.View>
          </LinearGradient>

          <Text style={[styles.title, { color: theme.isDark ? '#FFFFFF' : '#101828' }]}>
            Log Out of INFLIQ?
          </Text>
          <Text style={[styles.subtitle, { color: theme.isDark ? '#94A3B8' : '#667085' }]}>
            {username
              ? `You are signed in as @${username}. You can sign back in anytime.`
              : 'You can sign back into your account anytime.'}
          </Text>

          <View style={styles.actions}>
            <TouchableOpacity
              activeOpacity={0.85}
              disabled={loading}
              onPress={onCancel}
              style={[
                styles.cancelBtn,
                {
                  backgroundColor: theme.isDark ? theme.colors.surfaceElevated : '#F3F4F6',
                },
              ]}
            >
              <Text style={[styles.cancelText, { color: theme.isDark ? '#FFFFFF' : '#101828' }]}>
                Stay
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.88}
              disabled={loading}
              onPress={onConfirm}
              style={styles.confirmWrap}
            >
              <LinearGradient
                colors={['#FF3B5C', '#E11D48']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.confirmBtn}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.confirmText}>Log Out</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: fx(26),
  },
  card: {
    width: '100%',
    maxWidth: fx(350),
    borderRadius: fx(28),
    borderWidth: 1,
    paddingHorizontal: fx(24),
    paddingVertical: fx(26),
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 18,
  },
  badge: {
    width: fx(64),
    height: fx(64),
    borderRadius: fx(22),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: fx(16),
  },
  title: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(20),
    textAlign: 'center',
    marginBottom: fx(8),
  },
  subtitle: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(14),
    lineHeight: fx(20),
    textAlign: 'center',
    marginBottom: fx(22),
  },
  actions: {
    flexDirection: 'row',
    gap: fx(12),
    width: '100%',
  },
  cancelBtn: {
    flex: 1,
    height: fx(48),
    borderRadius: fx(16),
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(15),
  },
  confirmWrap: {
    flex: 1,
    borderRadius: fx(16),
    overflow: 'hidden',
  },
  confirmBtn: {
    height: fx(48),
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(15),
    color: '#FFFFFF',
  },
});

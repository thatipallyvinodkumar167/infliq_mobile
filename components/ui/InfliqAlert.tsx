import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  type AlertButton,
  type AlertOptions,
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AlertTriangle, CheckCircle2, ShieldAlert, Sparkles } from 'lucide-react-native';
import { fx, infliqFonts, useTheme } from '../../theme';

export interface InfliqAlertPayload {
  title: string;
  message?: string;
  buttons?: AlertButton[];
  options?: AlertOptions;
}

type Listener = (payload: InfliqAlertPayload) => void;
const listeners = new Set<Listener>();

export function showInfliqAlert(
  title: string,
  message?: string,
  buttons?: AlertButton[],
  options?: AlertOptions,
) {
  if (listeners.size > 0) {
    listeners.forEach((fn) => fn({ title, message, buttons, options }));
  }
}

function getAlertTone(title: string, buttons: AlertButton[]) {
  const hasDestructive = buttons.some((b) => b.style === 'destructive');
  const lower = title.toLowerCase();
  if (hasDestructive || /delete|revoke|sign out|log out|remove|block|terminate/.test(lower)) {
    return 'destructive' as const;
  }
  if (/fail|error|invalid|unable|warning|expired|denied/.test(lower)) {
    return 'error' as const;
  }
  if (/success|done|verified|saved|published|activated|submitted|complete/.test(lower)) {
    return 'success' as const;
  }
  return 'info' as const;
}

export function InfliqAlertHost() {
  const { theme } = useTheme();
  const [queue, setQueue] = useState<InfliqAlertPayload[]>([]);
  const current = queue[0] ?? null;

  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const cardScale = useRef(new Animated.Value(0.86)).current;
  const cardTranslateY = useRef(new Animated.Value(18)).current;
  const iconScale = useRef(new Animated.Value(0.5)).current;
  const pulseRing = useRef(new Animated.Value(0)).current;
  const closingRef = useRef(false);

  useEffect(() => {
    const onShow: Listener = (payload) => {
      setQueue((prev) => [...prev, payload]);
    };
    listeners.add(onShow);

    // Bridge React Native's Alert.alert globally to INFLIQ's animated alert modal
    const originalAlert = Alert.alert.bind(Alert);
    Alert.alert = (title, message, buttons, options) => {
      if (listeners.size > 0) {
        showInfliqAlert(title, message, buttons, options);
      } else {
        originalAlert(title, message, buttons, options);
      }
    };

    return () => {
      listeners.delete(onShow);
      Alert.alert = originalAlert;
    };
  }, []);

  useEffect(() => {
    if (!current) return;
    closingRef.current = false;
    backdropOpacity.setValue(0);
    cardScale.setValue(0.86);
    cardTranslateY.setValue(18);
    iconScale.setValue(0.5);
    pulseRing.setValue(0);

    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.spring(cardScale, {
        toValue: 1,
        friction: 7,
        tension: 85,
        useNativeDriver: true,
      }),
      Animated.spring(cardTranslateY, {
        toValue: 0,
        friction: 7,
        tension: 85,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(70),
        Animated.spring(iconScale, {
          toValue: 1,
          friction: 5,
          tension: 120,
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseRing, {
          toValue: 1,
          duration: 1500,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulseRing, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ]),
    );
    pulseLoop.start();
    return () => pulseLoop.stop();
  }, [current, backdropOpacity, cardScale, cardTranslateY, iconScale, pulseRing]);

  const dismiss = (after?: () => void) => {
    if (closingRef.current) return;
    closingRef.current = true;
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(cardScale, {
        toValue: 0.9,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(cardTranslateY, {
        toValue: 10,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setQueue((prev) => prev.slice(1));
      if (after) setTimeout(after, 10);
    });
  };

  if (!current) return null;

  const buttons: AlertButton[] =
    current.buttons && current.buttons.length > 0 ? current.buttons : [{ text: 'OK', style: 'default' }];
  const tone = getAlertTone(current.title || '', buttons);

  const gradColors: readonly [string, string] =
    tone === 'destructive'
      ? ['#EF4444', '#DC2626']
      : tone === 'error'
        ? ['#F97316', '#EF4444']
        : tone === 'success'
          ? ['#10B981', '#059669']
          : ['#7D3CF8', '#EC4899'];

  const pulseColor =
    tone === 'destructive' || tone === 'error'
      ? 'rgba(239,68,68,0.28)'
      : tone === 'success'
        ? 'rgba(16,185,129,0.28)'
        : 'rgba(125,60,248,0.28)';

  const ringScale = pulseRing.interpolate({ inputRange: [0, 1], outputRange: [1, 1.48] });
  const ringOpacity = pulseRing.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.65, 0.15, 0] });

  const cardBg = theme.isDark ? '#181820' : '#FFFFFF';
  const titleColor = theme.isDark ? '#F9FAFB' : '#101828';
  const msgColor = theme.isDark ? '#9CA3AF' : '#475467';
  const cancelBg = theme.isDark ? '#262632' : '#F2F4F7';
  const cancelText = theme.isDark ? '#E5E7EB' : '#344054';

  const handleRequestClose = () => {
    if (current.options?.cancelable === false) return;
    const cancelBtn = buttons.find((b) => b.style === 'cancel');
    dismiss(() => {
      cancelBtn?.onPress?.();
      current.options?.onDismiss?.();
    });
  };

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={handleRequestClose}>
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleRequestClose}
        >
          <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]} />
        </Pressable>

        <Animated.View
          style={[
            styles.card,
            {
              backgroundColor: cardBg,
              opacity: backdropOpacity,
              transform: [{ scale: cardScale }, { translateY: cardTranslateY }],
            },
          ]}
        >
          <View style={styles.iconStage}>
            <Animated.View
              style={[
                styles.pulseRing,
                {
                  backgroundColor: pulseColor,
                  opacity: ringOpacity,
                  transform: [{ scale: ringScale }],
                },
              ]}
            />
            <Animated.View style={{ transform: [{ scale: iconScale }] }}>
              <LinearGradient colors={gradColors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.iconBadge}>
                {tone === 'destructive' ? (
                  <ShieldAlert size={fx(24)} color="#FFFFFF" />
                ) : tone === 'error' ? (
                  <AlertTriangle size={fx(24)} color="#FFFFFF" />
                ) : tone === 'success' ? (
                  <CheckCircle2 size={fx(24)} color="#FFFFFF" />
                ) : (
                  <Sparkles size={fx(24)} color="#FFFFFF" />
                )}
              </LinearGradient>
            </Animated.View>
          </View>

          <Text style={[styles.title, { color: titleColor }]}>{current.title}</Text>
          {current.message ? <Text style={[styles.message, { color: msgColor }]}>{current.message}</Text> : null}

          <View style={[styles.btnRow, buttons.length > 2 && styles.btnCol]}>
            {buttons.map((btn, idx) => {
              const isCancel = btn.style === 'cancel';
              const isDestructive = btn.style === 'destructive';
              return (
                <TouchableOpacity
                  key={`${btn.text || 'btn'}-${idx}`}
                  activeOpacity={0.85}
                  onPress={() => dismiss(() => btn.onPress?.())}
                  style={[
                    styles.btn,
                    buttons.length <= 2 ? { flex: 1 } : { width: '100%' },
                    isCancel
                      ? { backgroundColor: cancelBg }
                      : isDestructive
                        ? { backgroundColor: '#EF4444' }
                        : { backgroundColor: '#7D3CF8' },
                  ]}
                >
                  <Text style={[styles.btnText, isCancel && { color: cancelText }]}>
                    {btn.text || 'OK'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: fx(24),
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(10, 12, 24, 0.56)',
  },
  card: {
    width: '100%',
    maxWidth: fx(340),
    borderRadius: fx(24),
    paddingHorizontal: fx(22),
    paddingTop: fx(24),
    paddingBottom: fx(20),
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 18,
  },
  iconStage: {
    width: fx(62),
    height: fx(62),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: fx(14),
  },
  pulseRing: {
    position: 'absolute',
    width: fx(52),
    height: fx(52),
    borderRadius: fx(26),
  },
  iconBadge: {
    width: fx(52),
    height: fx(52),
    borderRadius: fx(26),
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: infliqFonts.bold,
    fontSize: fx(18),
    lineHeight: fx(24),
    textAlign: 'center',
    marginBottom: fx(6),
  },
  message: {
    fontFamily: infliqFonts.regular,
    fontSize: fx(14),
    lineHeight: fx(20),
    textAlign: 'center',
    marginBottom: fx(18),
  },
  btnRow: {
    flexDirection: 'row',
    gap: fx(10),
    width: '100%',
    marginTop: fx(4),
  },
  btnCol: {
    flexDirection: 'column',
  },
  btn: {
    height: fx(44),
    borderRadius: fx(14),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: fx(14),
  },
  btnText: {
    fontFamily: infliqFonts.semiBold,
    fontSize: fx(14),
    color: '#FFFFFF',
  },
});


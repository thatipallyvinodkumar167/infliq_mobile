import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '../../theme';

export function InfliqLogoTile({ size = 96 }: { size?: number }) {
  const { theme } = useTheme();
  const borderRadius = Math.round((size / 96) * 30);
  const iconSize = Math.round(size * 0.56);

  return (
    <LinearGradient
      colors={theme.colors.brandGradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.logoTile, { width: size, height: size, borderRadius }]}
    >
      <Svg width={iconSize} height={iconSize} viewBox="0 0 64 64" fill="none">
        <Circle cx="28" cy="36" r="16" stroke="#FFFFFF" strokeWidth="6" />
        <Path d="M40 48L46 54" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
        <Path
          d="M46 10L48.5 17.5L56 20L48.5 22.5L46 30L43.5 22.5L36 20L43.5 17.5L46 10Z"
          fill="#FFFFFF"
        />
      </Svg>
    </LinearGradient>
  );
}

export function InfliqWordmark({ size = 28 }: { size?: number }) {
  return (
    <View style={styles.wordmarkRow}>
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <Circle cx="28" cy="36" r="16" stroke="#FFFFFF" strokeWidth="6" />
        <Path d="M40 48L46 54" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
        <Path
          d="M46 10L48.5 17.5L56 20L48.5 22.5L46 30L43.5 22.5L36 20L43.5 17.5L46 10Z"
          fill="#FFFFFF"
        />
      </Svg>
      <Text style={styles.wordmarkText}>INFLIQ</Text>
    </View>
  );
}

interface InfliqInputProps extends TextInputProps {
  label?: string;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
  containerStyle?: ViewStyle;
}

export function InfliqInput({ label, leftIcon, rightElement, containerStyle, style, ...rest }: InfliqInputProps) {
  const { theme } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {label ? (
        <Text style={{ fontSize: 13, fontWeight: '600', color: theme.colors.textSecondary }}>
          {label}
        </Text>
      ) : null}
      <View
        style={[
          styles.inputBox,
          {
            backgroundColor: theme.colors.surfaceSubtle,
            borderColor: theme.colors.borderDefault,
          },
          containerStyle,
        ]}
      >
        {leftIcon ? <View style={styles.leftIcon}>{leftIcon}</View> : null}
        <TextInput
          placeholderTextColor={theme.colors.textSecondary}
          style={[styles.inputText, { color: theme.colors.textPrimary }, style]}
          {...rest}
        />
        {rightElement ? <View style={styles.rightElement}>{rightElement}</View> : null}
      </View>
    </View>
  );
}

interface InfliqButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'outline';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}

export function InfliqButton({ title, onPress, variant = 'primary', loading, disabled, style }: InfliqButtonProps) {
  const { theme } = useTheme();
  const isDisabled = Boolean(disabled || loading);
  const isOutline = variant === 'outline';
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      disabled={isDisabled}
      onPress={onPress}
      style={[
        styles.primaryBtn,
        isOutline
          ? {
              backgroundColor: 'transparent',
              borderWidth: 1,
              borderColor: theme.colors.borderDefault,
              opacity: isDisabled ? 0.65 : 1,
            }
          : { backgroundColor: theme.colors.primary, opacity: isDisabled ? 0.65 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={isOutline ? theme.colors.primary : theme.colors.textOnPrimary} />
      ) : (
        <Text
          style={[
            styles.primaryBtnText,
            { color: isOutline ? theme.colors.textPrimary : theme.colors.textOnPrimary },
          ]}
        >
          {title}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  logoTile: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 6,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  wordmarkText: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  inputBox: {
    height: 55,
    borderRadius: 15,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  leftIcon: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputText: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 0,
  },
  rightElement: {
    marginLeft: 6,
  },
  primaryBtn: {
    height: 55,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '600',
  },
});

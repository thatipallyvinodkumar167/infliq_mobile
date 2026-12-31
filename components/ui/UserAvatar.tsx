import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { User } from 'lucide-react-native';
import { useTheme } from '../../theme';

interface UserAvatarProps {
  uri?: string | null;
  size: number;
  ringColor?: string;
  ringWidth?: number;
}

/**
 * Renders the logged-in user's uploaded profile photo when available,
 * or an Instagram-style neutral silhouette thumbnail when no photo is uploaded.
 */
export function UserAvatar({ uri, size, ringColor, ringWidth = 0 }: UserAvatarProps) {
  const { theme } = useTheme();
  const hasPhoto = typeof uri === 'string' && uri.trim().length > 0;
  const radius = size / 2;
  const bg = theme.isDark ? '#262D40' : '#E5E7EB';
  const iconColor = theme.isDark ? '#94A3B8' : '#9CA3AF';

  return (
    <View
      style={[
        styles.wrap,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: bg,
          ...(ringColor && ringWidth > 0 ? { borderColor: ringColor, borderWidth: ringWidth } : {}),
        },
      ]}
    >
      {hasPhoto ? (
        <Image
          source={{ uri: uri!.trim() }}
          style={{ width: size - ringWidth * 2, height: size - ringWidth * 2, borderRadius: radius }}
          contentFit="cover"
          contentPosition="top"
        />
      ) : (
        <User size={Math.round(size * 0.52)} color={iconColor} strokeWidth={1.8} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

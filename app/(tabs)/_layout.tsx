import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Tabs } from 'expo-router';
import { Globe, Play, Plus, Rss } from 'lucide-react-native';
import { useTheme } from '../../theme';

const USER_AVATAR = 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&q=80';

// Exact 5-icon Figma Bottom Navigation Bar (Globe, Feed Waves, Plus, Play, User Avatar — no text labels)
export default function TabsLayout() {
  const { theme } = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarActiveTintColor: theme.isDark ? '#FFFFFF' : '#101828',
        tabBarInactiveTintColor: theme.isDark ? '#9CA3AF' : '#667085',
        tabBarStyle: {
          backgroundColor: theme.isDark ? '#0B0F1A' : '#FFFFFF',
          borderTopColor: theme.isDark ? '#1F2937' : '#EAECF0',
          borderTopWidth: 1,
          height: 64,
          paddingTop: 10,
          paddingBottom: 10,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Map',
          tabBarIcon: ({ color, focused }) => (
            <Globe color={color} size={24} strokeWidth={focused ? 2.4 : 1.9} />
          ),
        }}
      />
      <Tabs.Screen
        name="explore-screen"
        options={{
          title: 'Feed',
          tabBarIcon: ({ color, focused }) => (
            <Rss color={color} size={24} strokeWidth={focused ? 2.4 : 1.9} />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create',
          tabBarIcon: ({ color, focused }) => (
            <Plus color={color} size={28} strokeWidth={focused ? 2.4 : 1.9} />
          ),
        }}
      />
      <Tabs.Screen
        name="shorts"
        options={{
          title: 'Videos',
          tabBarIcon: ({ color, focused }) => (
            <Play
              color={color}
              fill={focused ? color : 'transparent'}
              size={23}
              strokeWidth={focused ? 2.2 : 1.9}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ focused }) => (
            <View
              style={[
                styles.avatarWrap,
                focused && { borderColor: theme.colors.primary, borderWidth: 2 },
              ]}
            >
              <Image source={{ uri: USER_AVATAR }} style={styles.avatarImg} />
            </View>
          ),
        }}
      />
      <Tabs.Screen name="feed" options={{ href: null }} />
      <Tabs.Screen name="feed-legacy" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  avatarWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
});

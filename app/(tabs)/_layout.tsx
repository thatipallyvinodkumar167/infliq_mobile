import React from 'react';
import { Tabs } from 'expo-router';
import { ScreenBoundary } from '../../components/ui/ScreenBoundary';
import InfliqTabBar from '../../components/ui/InfliqTabBar';

// Home is the tab underneath when the app opens straight on another screen, so Back leads there.
export const unstable_settings = {
  anchor: 'explore-screen',
};

// Figma bottom navigation: globe · feed · plus · play · profile photo (no labels).
// The bar is drawn by InfliqTabBar and floats over the screen, as in Figma.
export default function TabsLayout() {
  return (
    <Tabs
      initialRouteName="explore-screen"
      // Back returns to the tab that was open before.
      backBehavior="history"
      tabBar={(props) => <InfliqTabBar {...props} />}
      screenOptions={{ headerShown: false }}
      screenLayout={({ children }) => <ScreenBoundary>{children}</ScreenBoundary>}
    >
      <Tabs.Screen name="index" options={{ title: 'Map', lazy: true }} />
      <Tabs.Screen name="explore-screen" options={{ title: 'Feed', lazy: false }} />
      <Tabs.Screen name="create" options={{ title: 'Create', lazy: true }} />
      <Tabs.Screen name="shorts" options={{ title: 'Videos', lazy: true }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', lazy: false }} />
      <Tabs.Screen name="feed" options={{ href: null }} />
      <Tabs.Screen name="feed-legacy" options={{ href: null }} />
    </Tabs>
  );
}

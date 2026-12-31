import React from 'react';
import { Tabs } from 'expo-router';
import InfliqTabBar from '../../components/ui/InfliqTabBar';

// Figma bottom navigation: globe · feed · plus · play · profile photo (no labels).
// The bar is drawn by InfliqTabBar and floats over the screen, as in Figma.
export default function TabsLayout() {
  return (
    <Tabs
      initialRouteName="explore-screen"
      backBehavior="initialRoute"
      tabBar={(props) => <InfliqTabBar {...props} />}
      screenOptions={{ headerShown: false }}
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

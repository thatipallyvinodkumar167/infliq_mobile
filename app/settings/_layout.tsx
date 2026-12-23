import { Stack } from 'expo-router';

// Settings sub-pages draw their own Figma header.
export default function SettingsLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}

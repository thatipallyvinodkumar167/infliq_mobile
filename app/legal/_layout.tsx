import { Stack } from 'expo-router';

/** Help and legal pages anyone can open, signed in or not. Same content and look as the website. */
export default function LegalLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}

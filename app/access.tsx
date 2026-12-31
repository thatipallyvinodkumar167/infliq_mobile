import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UserAvatar } from '../components/ui/UserAvatar';
import { useAuth } from '../hooks/useAuth';
import { usersV2Api } from '../services/infliqApi';
import { requestCreateAccess } from '../services/createPermissions';
import { fx, infliqFonts } from '../theme';

/* Access — Figma 4:20802. Shown before Create when gallery, camera or microphone access is missing.
   "Grant Access" opens the system prompts (Figma "Permissions" 4:21296 is the phone's own settings page). */

const A = {
  bg: require('../assets/figma/access/bg.jpg'),
  close: require('../assets/figma/access/close.svg'),
  image: require('../assets/figma/access/image-icon.svg'),
};

export default function AccessScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const initialName = user?.name || user?.username || '';
  const [firstName, setFirstName] = useState(initialName ? initialName.split(' ')[0] : 'there');
  const [avatarUri, setAvatarUri] = useState<string | null>(user?.avatar ?? null);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const shift = Math.max(insets.top, fx(30)) - fx(30);

  useEffect(() => {
    if (user?.name || user?.username) {
      setFirstName(String(user.name || user.username).split(' ')[0]);
    }
    if (user?.avatar) {
      setAvatarUri(user.avatar);
    }
    usersV2Api
      .getMe()
      .then((me: any) => {
        const u = me?.user ?? me;
        const name: string | undefined = u?.name || u?.displayName || u?.username;
        if (name) setFirstName(name.split(' ')[0]);
        if (u?.avatar) setAvatarUri(String(u.avatar));
      })
      .catch(() => {});
  }, [user?.name, user?.username, user?.avatar]);

  const grant = async () => {
    if (blocked) {
      Linking.openSettings();
      return;
    }
    setBusy(true);
    const res = await requestCreateAccess();
    setBusy(false);
    if (res === 'granted') router.replace('/create-menu' as never);
    else if (res === 'blocked') setBlocked(true);
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      {/* Photo collage: 430 × 595, 20% opacity */}
      <Image source={A.bg} style={{ position: 'absolute', left: 0, top: 0, width: fx(430), height: fx(595) + shift, opacity: 0.2 }} contentFit="cover" />
      {/* Fade to black: 661 tall, transparent at top → black at bottom */}
      <LinearGradient colors={['rgba(0,0,0,0)', '#000000']} style={{ position: 'absolute', left: 0, top: 0, width: fx(430), height: fx(661) + shift }} />

      {/* Close: 48 button at (360, 30); its svg includes a shadow, drawn 84 at (342, 12) */}
      <Pressable accessibilityLabel="Close" onPress={() => router.back()} style={{ position: 'absolute', left: fx(360), top: shift + fx(30), width: fx(48), height: fx(48) }}>
        <Image source={A.close} style={{ position: 'absolute', left: fx(-18), top: fx(-18), width: fx(84), height: fx(84) }} />
      </Pressable>

      <View style={{ position: 'absolute', left: fx(186), top: shift + fx(357), width: fx(61), height: fx(61), borderRadius: fx(30.5), overflow: 'hidden' }}>
        <UserAvatar uri={avatarUri} size={fx(61)} />
      </View>
      <Text style={[styles.copy, { top: shift + fx(434) }]}>
        {`Hey ${firstName}!\nAllow me access your\nGallery, camera & Microphone?`}
      </Text>

      {/* Grant Access: 208 × 55, centred on x 216, y 551, #5F03FF, radius 10 */}
      <Pressable onPress={grant} disabled={busy} style={({ pressed }) => [styles.button, { top: shift + fx(551), opacity: pressed || busy ? 0.85 : 1 }]}>
        {busy ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <>
            <Image source={A.image} style={{ width: fx(24), height: fx(24) }} />
            <Text style={styles.buttonText}>{blocked ? 'Open Settings' : 'Grant Access'}</Text>
          </>
        )}
      </Pressable>
      {blocked ? (
        <Text style={[styles.hint, { top: shift + fx(620) }]}>Access was turned off. Allow it in your phone settings to continue.</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  copy: { position: 'absolute', left: 0, width: fx(432), textAlign: 'center', fontFamily: infliqFonts.regular, fontSize: fx(22), lineHeight: fx(30), color: '#FFFFFF' },
  button: {
    position: 'absolute',
    left: fx(112),
    width: fx(208),
    height: fx(55),
    borderRadius: fx(10),
    backgroundColor: '#5F03FF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: fx(10),
  },
  buttonText: { fontFamily: infliqFonts.medium, fontSize: fx(16), color: '#FFFFFF' },
  hint: { position: 'absolute', left: fx(40), width: fx(350), textAlign: 'center', fontFamily: infliqFonts.regular, fontSize: fx(13), lineHeight: fx(18), color: 'rgba(255,255,255,0.7)' },
});

import React, { useState } from 'react';
import { Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { ChevronLeft } from '../components/ui/arrows';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CommunitiesView } from '../components/chat/CommunitiesView';
import { fx, infliqFonts, useTheme } from '../theme';

export default function CommunitiesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const [createOpen, setCreateOpen] = useState(false);

  const bg = theme.isDark ? theme.colors.surfaceDefault : '#FFFFFF';
  const textPrimary = theme.isDark ? theme.colors.textPrimary : '#101828';

  return (
    <View style={[styles.root, { backgroundColor: bg, paddingTop: Math.max(insets.top, fx(16)) }]}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />

      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn} accessibilityLabel="Back">
          <ChevronLeft size={22} color={textPrimary} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: textPrimary }]}>Communities</Text>
        <Pressable
          onPress={() => setCreateOpen(true)}
          style={[styles.iconBtn, { backgroundColor: '#5F03FF' }]}
          accessibilityLabel="Create community"
        >
          <Plus size={20} color="#FFFFFF" />
        </Pressable>
      </View>

      <CommunitiesView
        createOpen={createOpen}
        onCreateOpenChange={setCreateOpen}
        showInlineCreate={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: fx(16),
    paddingBottom: fx(12),
  },
  iconBtn: {
    width: fx(40),
    height: fx(40),
    borderRadius: fx(20),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.06)',
  },
  headerTitle: { fontFamily: infliqFonts.bold, fontSize: fx(18) },
});

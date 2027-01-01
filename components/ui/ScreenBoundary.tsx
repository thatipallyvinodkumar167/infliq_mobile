import React, { Component, type ReactNode } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';

/** Keeps a fault in one screen on that screen: the rest of the app stays open and usable. */
export class ScreenBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.error('[screen]', error?.message, error?.stack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={styles.box} accessibilityRole="alert">
        <Text style={styles.title}>This screen hit a problem</Text>
        <Text style={styles.body}>Try again, or go back. Your account and posts are not affected.</Text>
        <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={() => this.setState({ failed: false })}>
          <Text style={styles.buttonText}>Try again</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/explore-screen' as never))}
          style={{ padding: 10 }}
        >
          <Text style={styles.link}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  box: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10, backgroundColor: '#FFFFFF' },
  title: { color: '#101828', fontSize: 18, fontWeight: '700' },
  body: { color: '#667085', fontSize: 14, textAlign: 'center' },
  button: { marginTop: 8, backgroundColor: '#5F03FF', paddingHorizontal: 22, paddingVertical: 12, borderRadius: 22 },
  buttonText: { color: '#FFFFFF', fontWeight: '700' },
  link: { color: '#5F03FF', fontWeight: '600' },
});

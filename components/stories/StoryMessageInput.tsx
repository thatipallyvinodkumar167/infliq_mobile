import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Heart, Send } from 'lucide-react-native';
import { infliqFonts } from '../../theme';

interface Props {
  liked: boolean;
  onToggleLike: () => void;
  onFocusInput: () => void;
  onBlurInput: () => void;
  onSendMessage: (msg: string) => void;
}

export function StoryMessageInput({
  liked,
  onToggleLike,
  onFocusInput,
  onBlurInput,
  onSendMessage,
}: Props) {
  const [text, setText] = useState('');
  const [sentTip, setSentTip] = useState(false);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setText('');
    setSentTip(true);
    setTimeout(() => setSentTip(false), 1600);
  };

  return (
    <View style={styles.wrap}>
      {sentTip && (
        <View style={styles.sentPill}>
          <Text style={styles.sentPillText}>Reply sent</Text>
        </View>
      )}
      <View style={styles.row}>
        <TextInput
          value={text}
          onChangeText={setText}
          onFocus={onFocusInput}
          onBlur={onBlurInput}
          placeholder="Send message..."
          placeholderTextColor="rgba(255,255,255,0.68)"
          style={styles.input}
          returnKeyType="send"
          onSubmitEditing={handleSend}
        />
        <Pressable onPress={onToggleLike} hitSlop={8} style={styles.iconBtn} accessibilityLabel="Like story">
          <Heart
            size={24}
            color={liked ? '#FF3B5C' : '#FFFFFF'}
            fill={liked ? '#FF3B5C' : 'transparent'}
          />
        </Pressable>
        <Pressable onPress={handleSend} hitSlop={8} style={styles.iconBtn} accessibilityLabel="Send reply">
          <Send size={22} color="#FFFFFF" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  sentPill: {
    alignSelf: 'center',
    backgroundColor: '#5F03FF',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 8,
  },
  sentPillText: {
    fontFamily: infliqFonts.bold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  input: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
    paddingHorizontal: 16,
    fontFamily: infliqFonts.regular,
    fontSize: 14,
    color: '#FFFFFF',
  },
  iconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

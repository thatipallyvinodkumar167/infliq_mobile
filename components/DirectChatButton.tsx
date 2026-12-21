import React, { useState } from 'react';
import { TouchableOpacity, Text, StyleSheet, Alert } from 'react-native';
import { MessageCircle } from 'lucide-react-native';
import { chatAPI } from '../services/api';
import { useRouter } from 'expo-router';

interface DirectChatButtonProps {
  userId: string;
  userName: string;
  style?: any;
  compact?: boolean;
}

const DirectChatButton: React.FC<DirectChatButtonProps> = ({ 
  userId, 
  userName, 
  style,
  compact = false 
}) => {
  const [isCreating, setIsCreating] = useState(false);
  const router = useRouter();

  const startChat = async () => {
    try {
      setIsCreating(true);
      const response = await chatAPI.createChat(userId);
      
      if (response && ((response as any)._id || (response as any).id)) {
        const chatId = (response as any)._id || (response as any).id;
        // Navigate to chat screen with the chat ID
        router.push(`/chat/${chatId}`);
      } else {
        Alert.alert('Error', 'Failed to start conversation');
      }
    } catch (error) {
      console.error('Error starting chat:', error);
      Alert.alert('Error', 'Failed to start conversation. Please try again.');
    } finally {
      setIsCreating(false);
    }
  };

  if (compact) {
    return (
      <TouchableOpacity 
        style={[styles.compactButton, style]}
        onPress={startChat}
        disabled={isCreating}
        activeOpacity={0.7}
      >
        <MessageCircle size={20} color="#3797F0" />
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity 
      style={[styles.button, style]}
      onPress={startChat}
      disabled={isCreating}
      activeOpacity={0.7}
    >
      <MessageCircle size={18} color="#fff" style={styles.icon} />
      <Text style={styles.buttonText}>
        {isCreating ? 'Starting...' : 'Message'}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    backgroundColor: '#3797F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 6,
    minWidth: 100,
  },
  compactButton: {
    backgroundColor: 'transparent',
    padding: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#3797F0',
  },
  icon: {
    marginRight: 6,
  },
  buttonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default DirectChatButton;
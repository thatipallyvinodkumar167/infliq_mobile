import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, Alert, Linking, Share, ActivityIndicator } from 'react-native';
import { 
  Share2, 
  Copy, 
  MessageCircle, 
  Twitter, 
  Facebook, 
  Instagram, 
  Mail,
  Download,
  ExternalLink
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Clipboard } from 'react-native';

interface ShareHandlerProps {
  postId: string;
  postTitle: string;
  postContent: string;
  postImageUrl?: string;
  authorName: string;
  onShareComplete: (platform: string) => void;
  onClose: () => void;
}

interface ShareOption {
  id: string;
  name: string;
  icon: React.ReactNode;
  colors: [string, string];
  action: () => void;
}

const ShareHandler: React.FC<ShareHandlerProps> = ({
  postId,
  postTitle,
  postContent,
  postImageUrl,
  authorName,
  onShareComplete,
  onClose,
}) => {
  const [isSharing, setIsSharing] = useState<string | null>(null);

  // Generate share content
  const shareContent = {
    title: postTitle || `Post by ${authorName}`,
    message: `${postContent}\n\nShared from Infliq App`,
    url: `https://infliq.app/post/${postId}`,
  };

  // Copy link to clipboard
  const copyLink = async () => {
    try {
      await Clipboard.setString(shareContent.url);
      Alert.alert('✅ Copied!', 'Link copied to clipboard');
      onShareComplete('clipboard');
      onClose();
    } catch (error) {
      Alert.alert('Error', 'Failed to copy link');
    }
  };

  // Share via native share
  const shareNative = async () => {
    try {
      setIsSharing('native');
      const result = await Share.share({
        message: shareContent.message,
        url: shareContent.url,
        title: shareContent.title,
      });

      if (result.action === Share.sharedAction) {
        onShareComplete('native');
        Alert.alert('✅ Shared!', 'Post shared successfully');
        onClose();
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to share');
    } finally {
      setIsSharing(null);
    }
  };

  // Share to WhatsApp
  const shareToWhatsApp = async () => {
    try {
      setIsSharing('whatsapp');
      const message = encodeURIComponent(`${shareContent.message}\n${shareContent.url}`);
      const whatsappUrl = `whatsapp://send?text=${message}`;
      
      const canOpen = await Linking.canOpenURL(whatsappUrl);
      if (canOpen) {
        await Linking.openURL(whatsappUrl);
        onShareComplete('whatsapp');
        onClose();
      } else {
        Alert.alert('WhatsApp Not Found', 'Please install WhatsApp to share');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to share to WhatsApp');
    } finally {
      setIsSharing(null);
    }
  };

  // Share to Twitter
  const shareToTwitter = async () => {
    try {
      setIsSharing('twitter');
      const text = encodeURIComponent(shareContent.message);
      const url = encodeURIComponent(shareContent.url);
      const twitterUrl = `twitter://post?message=${text}&url=${url}`;
      
      const canOpen = await Linking.canOpenURL(twitterUrl);
      if (canOpen) {
        await Linking.openURL(twitterUrl);
        onShareComplete('twitter');
        onClose();
      } else {
        // Fallback to web
        const webUrl = `https://twitter.com/intent/tweet?text=${text}&url=${url}`;
        await Linking.openURL(webUrl);
        onShareComplete('twitter');
        onClose();
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to share to Twitter');
    } finally {
      setIsSharing(null);
    }
  };

  // Share via email
  const shareViaEmail = async () => {
    try {
      setIsSharing('email');
      const subject = encodeURIComponent(shareContent.title);
      const body = encodeURIComponent(`${shareContent.message}\n\n${shareContent.url}`);
      const emailUrl = `mailto:?subject=${subject}&body=${body}`;
      
      await Linking.openURL(emailUrl);
      onShareComplete('email');
      onClose();
    } catch (error) {
      Alert.alert('Error', 'Failed to open email');
    } finally {
      setIsSharing(null);
    }
  };

  const shareOptions: ShareOption[] = [
    {
      id: 'native',
      name: 'Share',
      icon: <Share2 size={24} color="#fff" />,
      colors: ['#6b7280', '#4b5563'],
      action: shareNative,
    },
    {
      id: 'whatsapp',
      name: 'WhatsApp',
      icon: <MessageCircle size={24} color="#fff" />,
      colors: ['#25d366', '#128c7e'],
      action: shareToWhatsApp,
    },
    {
      id: 'twitter',
      name: 'Twitter',
      icon: <Twitter size={24} color="#fff" />,
      colors: ['#1da1f2', '#0d8bd9'],
      action: shareToTwitter,
    },
    {
      id: 'email',
      name: 'Email',
      icon: <Mail size={24} color="#fff" />,
      colors: ['#ef4444', '#dc2626'],
      action: shareViaEmail,
    },
    {
      id: 'copy',
      name: 'Copy Link',
      icon: <Copy size={24} color="#fff" />,
      colors: ['#8b5cf6', '#7c3aed'],
      action: copyLink,
    },
  ];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.shareHeader}>
        <Text style={styles.shareTitle}>Share Post</Text>
        <Text style={styles.shareSubtitle}>Choose how you'd like to share this post</Text>
      </View>

      {/* Share Options */}
      <View style={styles.shareOptions}>
        {shareOptions.map((option) => (
          <Pressable
            key={option.id}
            style={styles.shareOption}
            onPress={option.action}
            disabled={isSharing === option.id}
          >
            <LinearGradient
              colors={option.colors}
              style={styles.shareOptionGradient}
            >
              {isSharing === option.id ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                option.icon
              )}
            </LinearGradient>
            <Text style={styles.shareOptionText}>{option.name}</Text>
          </Pressable>
        ))}
      </View>

      {/* Post Preview */}
      <View style={styles.postPreview}>
        <Text style={styles.previewTitle}>Preview</Text>
        <View style={styles.previewContent}>
          <Text style={styles.previewText} numberOfLines={3}>
            {shareContent.message}
          </Text>
          <Text style={styles.previewUrl}>{shareContent.url}</Text>
        </View>
      </View>

      {/* Cancel Button */}
      <Pressable style={styles.cancelButton} onPress={onClose}>
        <Text style={styles.cancelText}>Cancel</Text>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 16,
  },
  shareHeader: {
    alignItems: 'center',
    marginBottom: 32,
  },
  shareTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    marginBottom: 8,
  },
  shareSubtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  shareOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 32,
    gap: 16,
  },
  shareOption: {
    alignItems: 'center',
    width: '30%',
  },
  shareOptionGradient: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  shareOptionText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#374151',
    textAlign: 'center',
  },
  postPreview: {
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  previewTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  previewContent: {
    gap: 8,
  },
  previewText: {
    fontSize: 14,
    color: '#4b5563',
    lineHeight: 18,
  },
  previewUrl: {
    fontSize: 12,
    color: '#3b82f6',
    fontWeight: '500',
  },
  cancelButton: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 16,
    color: '#6b7280',
    fontWeight: '500',
  },
});

export default ShareHandler; 
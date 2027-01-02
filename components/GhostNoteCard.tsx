import { tr } from '../i18n/app';
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, AppState } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ghost } from 'lucide-react-native';
import { ghostNoteAPI } from '../services/api';
import { enableScreenshotProtection, disableScreenshotProtection } from '../services/screenshotProtection';

const ALLOWED_EMOJIS = ['👍', '❤️', '😮', '😂', '😢', '👀'];

interface GhostNoteCardProps {
  ghostNote: {
    id: string;
    content: string;
    anonymous_name: string;
    lat: number;
    lng: number;
    reaction_counts?: Record<string, number>;
    created_at: string;
    expires_at: string;
  };
  onReact?: (ghostnoteId: string, emoji: string) => void;
}

export const GhostNoteCard: React.FC<GhostNoteCardProps> = ({
  ghostNote,
  onReact,
}) => {
  const [reactionCounts, setReactionCounts] = useState<Record<string, number>>(
    ghostNote.reaction_counts || {}
  );
  const [reacting, setReacting] = useState<string | null>(null);

  // Enable screenshot protection when component mounts
  useEffect(() => {
    enableScreenshotProtection().catch(console.error);
    
    const handleAppStateChange = (nextAppState: string) => {
      if (nextAppState === 'active') {
        enableScreenshotProtection().catch(console.error);
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      disableScreenshotProtection().catch(console.error);
      subscription.remove();
    };
  }, []);

  const handleReact = async (emoji: string) => {
    if (reacting) return;
    
    setReacting(emoji);
    try {
      await ghostNoteAPI.react(ghostNote.id, emoji);
      setReactionCounts((prev) => ({
        ...prev,
        [emoji]: (prev[emoji] || 0) + 1,
      }));
      onReact?.(ghostNote.id, emoji);
    } catch (error) {
      console.error('Reaction error:', error);
    } finally {
      setReacting(null);
    }
  };

  // Calculate time remaining
  const getTimeRemaining = () => {
    const expiresAt = new Date(ghostNote.expires_at);
    const now = new Date();
    const diff = expiresAt.getTime() - now.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 0) return tr('{0}h', [hours]);
    if (minutes > 0) return tr('{0}m', [minutes]);
    return 'Expiring soon';
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['rgba(139, 92, 246, 0.1)', 'rgba(139, 92, 246, 0.05)']}
        style={styles.gradient}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.identityContainer}>
            <Ghost size={16} color="#8B5CF6" />
            <Text style={styles.anonymousName}>{ghostNote.anonymous_name}</Text>
          </View>
          <View style={styles.tagContainer}>
            <Ghost size={12} color="#8B5CF6" />
            <Text style={styles.tagText}>GhostNote</Text>
          </View>
        </View>

        {/* Content */}
        <Text style={styles.content}>{ghostNote.content}</Text>

        {/* Reactions */}
        <View style={styles.reactionsContainer}>
          {ALLOWED_EMOJIS.map((emoji) => {
            const count = reactionCounts[emoji] || 0;
            return (
              <Pressable
                key={emoji}
                style={[
                  styles.reactionButton,
                  reacting === emoji && styles.reactionButtonActive,
                ]}
                onPress={() => handleReact(emoji)}
                disabled={reacting !== null}
              >
                <Text style={styles.reactionEmoji}>{emoji}</Text>
                {count > 0 && (
                  <Text style={styles.reactionCount}>{count}</Text>
                )}
              </Pressable>
            );
          })}
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.timeRemaining}>{getTimeRemaining()}</Text>
        </View>
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 12,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.2)',
  },
  gradient: {
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  identityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  anonymousName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8B5CF6',
  },
  tagContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(139, 92, 246, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#8B5CF6',
  },
  content: {
    fontSize: 16,
    color: '#000',
    lineHeight: 22,
    marginBottom: 12,
  },
  reactionsContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  reactionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  reactionButtonActive: {
    backgroundColor: 'rgba(139, 92, 246, 0.2)',
  },
  reactionEmoji: {
    fontSize: 16,
  },
  reactionCount: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  timeRemaining: {
    fontSize: 11,
    color: '#999',
    fontStyle: 'italic',
  },
});


import React, { useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Dimensions } from 'react-native';
import { Image } from 'expo-image';
import { BottomSheetModal, BottomSheetBackdrop, BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import { Zap, Users, MessageCircle, Share2, ThumbsUp, Clock } from 'lucide-react-native';
import { ArrowRight } from './ui/arrows';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';

const { width } = Dimensions.get('window');

interface Debate {
  id: string;
  title: string;
  description: string;
  host: {
    id: string;
    name: string;
    avatar: string;
    verified: boolean;
  };
  location: {
    latitude: number;
    longitude: number;
    city: string;
    country: string;
  };
  poll: {
    question: string;
    options: Array<{
      id: string;
      text: string;
      votes: number;
      percentage: number;
    }>;
  };
  engagement: {
    votes: number;
    comments: number;
  };
  createdAt: string;
  category: string;
}

interface DebateBottomSheetProps {
  debate: Debate | null;
  bottomSheetRef: React.RefObject<BottomSheetModal | null>;
  onVote?: (debateId: string, optionId: string) => void;
  onJoin?: (debateId: string) => void;
}

export const DebateBottomSheet: React.FC<DebateBottomSheetProps> = ({
  debate,
  bottomSheetRef,
  onVote,
  onJoin,
}) => {
  const router = useRouter();
  const snapPoints = useMemo(() => ['60%', '85%'], []);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.5}
      />
    ),
    []
  );

  if (!bottomSheetRef.current) {
    return null;
  }

  const handleViewFull = () => {
    if (debate) {
      bottomSheetRef.current?.dismiss();
      router.push({
        pathname: '/debate/[id]',
        params: { id: debate.id },
      });
    }
  };

  if (!debate) return null;

  const totalVotes = debate.poll.options.reduce((sum, opt) => sum + opt.votes, 0);

  return (
    <BottomSheetModal
      ref={bottomSheetRef}
      index={0}
      snapPoints={snapPoints}
      backdropComponent={renderBackdrop}
      enablePanDownToClose
      backgroundStyle={styles.bottomSheetBackground}
    >
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <Text style={styles.categoryBadge}>{debate.category}</Text>
            <Text style={styles.title}>{debate.title}</Text>
          </View>
        </View>

        {/* Host Info */}
        <View style={styles.hostSection}>
          <View style={styles.hostInfo}>
            {debate.host.avatar ? (
              <Image
                source={{ uri: debate.host.avatar }}
                style={styles.hostAvatar}
                contentFit="cover"
              />
            ) : (
              <View style={[styles.hostAvatar, styles.hostAvatarPlaceholder]}>
                <Users size={20} color="#ccc" />
              </View>
            )}
            <View style={styles.hostDetails}>
              <View style={styles.hostNameRow}>
                <Text style={styles.hostName}>{debate.host.name}</Text>
                {debate.host.verified && (
                  <View style={styles.verifiedBadge}>
                    <Zap size={10} color="#fff" />
                  </View>
                )}
              </View>
              <Text style={styles.hostLocation}>
                {debate.location.city}, {debate.location.country}
              </Text>
            </View>
          </View>
        </View>

        {/* Description */}
        <View style={styles.descriptionSection}>
          <Text style={styles.description}>{debate.description}</Text>
        </View>

        {/* Poll Section */}
        <View style={styles.pollSection}>
          <Text style={styles.pollQuestion}>{debate.poll.question}</Text>
          <View style={styles.pollOptions}>
            {debate.poll.options.map((option) => (
              <Pressable
                key={option.id}
                style={styles.pollOption}
                onPress={() => onVote?.(debate.id, option.id)}
              >
                <View style={styles.pollOptionContent}>
                  <Text style={styles.pollOptionText}>{option.text}</Text>
                  <View style={styles.pollStats}>
                    <Text style={styles.pollVotes}>{option.votes.toLocaleString()} votes</Text>
                    <Text style={styles.pollPercentage}>{option.percentage}%</Text>
                  </View>
                </View>
                <View style={styles.pollBarContainer}>
                  <LinearGradient
                    colors={['#3B82F6', '#8B5CF6']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.pollBar, { width: `${option.percentage}%` }]}
                  />
                </View>
              </Pressable>
            ))}
          </View>
          <Text style={styles.totalVotes}>{totalVotes.toLocaleString()} total votes</Text>
        </View>

        {/* Engagement Stats */}
        <View style={styles.engagementSection}>
          <View style={styles.engagementItem}>
            <ThumbsUp size={18} color="#3B82F6" />
            <Text style={styles.engagementText}>
              {debate.engagement.votes.toLocaleString()} votes
            </Text>
          </View>
          <View style={styles.engagementItem}>
            <MessageCircle size={18} color="#3B82F6" />
            <Text style={styles.engagementText}>
              {debate.engagement.comments.toLocaleString()} comments
            </Text>
          </View>
          <View style={styles.engagementItem}>
            <Clock size={18} color="#666" />
            <Text style={styles.engagementText}>{debate.createdAt}</Text>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionsSection}>
          <Pressable
            style={styles.joinButton}
            onPress={() => {
              onJoin?.(debate.id);
              handleViewFull();
            }}
          >
            <Text style={styles.joinButtonText}>Join Debate</Text>
          </Pressable>
          <Pressable style={styles.viewFullButton} onPress={handleViewFull}>
            <Text style={styles.viewFullButtonText}>View Full Debate</Text>
            <ArrowRight size={18} color="#3B82F6" />
          </Pressable>
        </View>
      </ScrollView>
    </BottomSheetModal>
  );
};

const styles = StyleSheet.create({
  bottomSheetBackground: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  container: {
    flex: 1,
    padding: 20,
  },
  header: {
    marginBottom: 16,
  },
  headerContent: {
    gap: 8,
  },
  categoryBadge: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3B82F6',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
    lineHeight: 32,
  },
  hostSection: {
    marginBottom: 20,
  },
  hostInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  hostAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 12,
  },
  hostAvatarPlaceholder: {
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  hostDetails: {
    flex: 1,
  },
  hostNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  hostName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  verifiedBadge: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  hostLocation: {
    fontSize: 14,
    color: '#666',
  },
  descriptionSection: {
    marginBottom: 24,
  },
  description: {
    fontSize: 15,
    color: '#333',
    lineHeight: 22,
  },
  pollSection: {
    marginBottom: 24,
    padding: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
  },
  pollQuestion: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 16,
  },
  pollOptions: {
    gap: 12,
    marginBottom: 12,
  },
  pollOption: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    overflow: 'hidden',
  },
  pollOptionContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  pollOptionText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    color: '#000',
  },
  pollStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pollVotes: {
    fontSize: 12,
    color: '#666',
  },
  pollPercentage: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3B82F6',
  },
  pollBarContainer: {
    height: 4,
    backgroundColor: '#e9ecef',
    borderRadius: 2,
    overflow: 'hidden',
  },
  pollBar: {
    height: '100%',
    borderRadius: 2,
  },
  totalVotes: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginTop: 8,
  },
  engagementSection: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e9ecef',
    marginBottom: 20,
  },
  engagementItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  engagementText: {
    fontSize: 14,
    color: '#666',
  },
  actionsSection: {
    gap: 12,
    marginBottom: 20,
  },
  joinButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  joinButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  viewFullButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#3B82F6',
    borderRadius: 12,
  },
  viewFullButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#3B82F6',
  },
});


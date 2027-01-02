import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Dimensions,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Zap, Users, MessageCircle, Share2, ThumbsUp, Clock, MapPin, Send, User } from 'lucide-react-native';
import { ArrowLeft } from '../../components/ui/arrows';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { debatesAPI } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';

const { width } = Dimensions.get('window');

interface DebateComment {
  id: string;
  content: string;
  user: {
    id: string;
    name: string;
    avatar: string;
    verified?: boolean;
  };
  createdAt: string;
}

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
  comments?: DebateComment[];
  userVote?: string;
}

export default function DebateDetailsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { user: currentUser } = useAuth();
  const debateId = params.id as string;

  const [debate, setDebate] = useState<Debate | null>(null);
  const [comments, setComments] = useState<DebateComment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [userVote, setUserVote] = useState<string | null>(null);

  // Mock debate data (replace with API call)
  useEffect(() => {
    loadDebate();
  }, [debateId]);

  const loadDebate = async () => {
    try {
      setIsLoading(true);
      // TODO: Replace with actual API call
      // const debateData = await debatesAPI.getById(debateId);
      
      // Mock data for now
      const mockDebate: Debate = {
        id: debateId,
        title: 'Should AI Development Be Regulated?',
        description: 'Join the discussion on whether artificial intelligence development needs stricter regulations to ensure safety and ethical use. This debate explores the balance between innovation and safety in AI development.',
        host: {
          id: 'elon_musk',
          name: 'Elon Musk',
          avatar: 'https://images.unsplash.com/photo-1568602471122-7832951cc4c5?q=80&w=150',
          verified: true,
        },
        location: {
          latitude: 37.7749,
          longitude: -122.4194,
          city: 'San Francisco',
          country: 'USA',
        },
        poll: {
          question: 'Do you support AI regulation?',
          options: [
            { id: 'opt1', text: 'Yes, strict regulation needed', votes: 12500, percentage: 45 },
            { id: 'opt2', text: 'No, let innovation thrive', votes: 15200, percentage: 55 },
          ],
        },
        engagement: {
          votes: 27700,
          comments: 1240,
        },
        createdAt: '2h ago',
        category: 'Technology',
        comments: [
          {
            id: 'comment_1',
            content: 'I think regulation is necessary to prevent misuse of AI technology.',
            user: {
              id: 'user1',
              name: 'Sarah Chen',
              avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=150',
            },
            createdAt: '1h ago',
          },
          {
            id: 'comment_2',
            content: 'Innovation should not be stifled by excessive regulation.',
            user: {
              id: 'user2',
              name: 'Alex Rodriguez',
              avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=150',
            },
            createdAt: '45m ago',
          },
        ],
      };
      
      setDebate(mockDebate);
      setComments(mockDebate.comments || []);
    } catch (error) {
      console.error('Error loading debate:', error);
      Alert.alert('Error', 'Failed to load debate details');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await loadDebate();
    setIsRefreshing(false);
  }, [debateId]);

  const handleVote = async (optionId: string) => {
    if (!debate) return;
    
    try {
      // TODO: Call API
      // await debatesAPI.vote(debateId, optionId);
      
      // Update local state
      const updatedOptions = debate.poll.options.map(opt => {
        if (opt.id === optionId) {
          return { ...opt, votes: opt.votes + 1 };
        }
        return opt;
      });
      
      const totalVotes = updatedOptions.reduce((sum, opt) => sum + opt.votes, 0);
      const updatedOptionsWithPercentages = updatedOptions.map(opt => ({
        ...opt,
        percentage: Math.round((opt.votes / totalVotes) * 100),
      }));
      
      setDebate({
        ...debate,
        poll: { ...debate.poll, options: updatedOptionsWithPercentages },
        engagement: { ...debate.engagement, votes: debate.engagement.votes + 1 },
      });
      
      setUserVote(optionId);
      Alert.alert('Success', 'Your vote has been recorded!');
    } catch (error) {
      console.error('Error voting:', error);
      Alert.alert('Error', 'Failed to record vote');
    }
  };

  const handleComment = async () => {
    if (!newComment.trim() || !debate) return;
    
    try {
      // TODO: Call API
      // const result = await debatesAPI.comment(debateId, newComment);
      
      const newCommentObj: DebateComment = {
        id: `comment_${Date.now()}`,
        content: newComment,
        user: {
          id: currentUser?.id || 'current_user',
          name: currentUser?.name || 'You',
          avatar: currentUser?.avatar || '',
        },
        createdAt: 'Just now',
      };
      
      setComments(prev => [newCommentObj, ...prev]);
      setNewComment('');
      setDebate({
        ...debate,
        engagement: { ...debate.engagement, comments: debate.engagement.comments + 1 },
      });
    } catch (error) {
      console.error('Error commenting:', error);
      Alert.alert('Error', 'Failed to post comment');
    }
  };

  const handleFollow = () => {
    setIsFollowing(!isFollowing);
    Alert.alert(
      isFollowing ? 'Unfollowed' : 'Following',
      `You ${isFollowing ? 'unfollowed' : 'are now following'} ${debate?.host.name}`
    );
  };

  const handleShare = () => {
    Alert.alert('Share', 'Debate shared successfully!');
  };

  if (isLoading || !debate) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading debate...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const totalVotes = debate.poll.options.reduce((sum, opt) => sum + opt.votes, 0);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <ArrowLeft size={24} color="#000" />
        </Pressable>
        <Text style={styles.headerTitle}>Debate</Text>
        <Pressable onPress={handleShare} style={styles.shareButton}>
          <Share2 size={24} color="#000" />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Host Profile Section */}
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
                <User size={30} color="#ccc" />
              </View>
            )}
            <View style={styles.hostDetails}>
              <View style={styles.hostNameRow}>
                <Text style={styles.hostName}>{debate.host.name}</Text>
                {debate.host.verified && (
                  <View style={styles.verifiedBadge}>
                    <Zap size={12} color="#fff" />
                  </View>
                )}
              </View>
              <View style={styles.hostLocationRow}>
                <MapPin size={14} color="#666" />
                <Text style={styles.hostLocation}>
                  {debate.location.city}, {debate.location.country}
                </Text>
              </View>
            </View>
          </View>
          <Pressable
            style={[styles.followButton, isFollowing && styles.followingButton]}
            onPress={handleFollow}
          >
            <Text style={[styles.followButtonText, isFollowing && styles.followingButtonText]}>
              {isFollowing ? 'Following' : 'Follow'}
            </Text>
          </Pressable>
        </View>

        {/* Debate Title & Category */}
        <View style={styles.titleSection}>
          <Text style={styles.categoryBadge}>{debate.category}</Text>
          <Text style={styles.title}>{debate.title}</Text>
          <Text style={styles.createdAt}>{debate.createdAt}</Text>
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
                style={[
                  styles.pollOption,
                  userVote === option.id && styles.pollOptionSelected,
                ]}
                onPress={() => !userVote && handleVote(option.id)}
                disabled={!!userVote}
              >
                <View style={styles.pollOptionContent}>
                  <Text style={[
                    styles.pollOptionText,
                    userVote === option.id && styles.pollOptionTextSelected,
                  ]}>
                    {option.text}
                  </Text>
                  <View style={styles.pollStats}>
                    <Text style={[
                      styles.pollVotes,
                      userVote === option.id && styles.pollVotesSelected,
                    ]}>
                      {option.votes.toLocaleString()} votes
                    </Text>
                    <Text style={[
                      styles.pollPercentage,
                      userVote === option.id && styles.pollPercentageSelected,
                    ]}>
                      {option.percentage}%
                    </Text>
                  </View>
                </View>
                <View style={styles.pollBarContainer}>
                  <LinearGradient
                    colors={userVote === option.id ? ['#3B82F6', '#8B5CF6'] : ['#e9ecef', '#e9ecef']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.pollBar, { width: `${option.percentage}%` }]}
                  />
                </View>
              </Pressable>
            ))}
          </View>
          <Text style={styles.totalVotes}>{totalVotes.toLocaleString()} total votes</Text>
          {userVote && (
            <Text style={styles.voteConfirmation}>✓ Your vote has been recorded</Text>
          )}
        </View>

        {/* Engagement Stats */}
        <View style={styles.engagementSection}>
          <View style={styles.engagementItem}>
            <ThumbsUp size={20} color="#3B82F6" />
            <Text style={styles.engagementNumber}>
              {debate.engagement.votes.toLocaleString()}
            </Text>
            <Text style={styles.engagementLabel}>Votes</Text>
          </View>
          <View style={styles.engagementItem}>
            <MessageCircle size={20} color="#3B82F6" />
            <Text style={styles.engagementNumber}>
              {debate.engagement.comments.toLocaleString()}
            </Text>
            <Text style={styles.engagementLabel}>Comments</Text>
          </View>
          <View style={styles.engagementItem}>
            <Users size={20} color="#3B82F6" />
            <Text style={styles.engagementNumber}>
              {(debate.engagement.votes + debate.engagement.comments).toLocaleString()}
            </Text>
            <Text style={styles.engagementLabel}>Engaged</Text>
          </View>
        </View>

        {/* Comments Section */}
        <View style={styles.commentsSection}>
          <Text style={styles.commentsTitle}>
            Comments ({comments.length})
          </Text>
          
          {comments.map((comment) => (
            <View key={comment.id} style={styles.commentItem}>
              {comment.user.avatar ? (
                <Image
                  source={{ uri: comment.user.avatar }}
                  style={styles.commentAvatar}
                  contentFit="cover"
                />
              ) : (
                <View style={[styles.commentAvatar, styles.commentAvatarPlaceholder]}>
                  <User size={18} color="#ccc" />
                </View>
              )}
              <View style={styles.commentContent}>
                <View style={styles.commentHeader}>
                  <Text style={styles.commentUserName}>{comment.user.name}</Text>
                  {comment.user.verified && (
                    <View style={styles.commentVerifiedBadge}>
                      <Zap size={8} color="#fff" />
                    </View>
                  )}
                  <Text style={styles.commentTime}>{comment.createdAt}</Text>
                </View>
                <Text style={styles.commentText}>{comment.content}</Text>
              </View>
            </View>
          ))}

          {comments.length === 0 && (
            <View style={styles.emptyComments}>
              <MessageCircle size={40} color="#ccc" />
              <Text style={styles.emptyCommentsText}>No comments yet</Text>
              <Text style={styles.emptyCommentsSubtext}>
                Be the first to share your thoughts!
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Comment Input */}
      <View style={styles.commentInputContainer}>
        <View style={styles.commentInputWrapper}>
          <TextInput
            style={styles.commentInput}
            placeholder="Add a comment..."
            placeholderTextColor="#999"
            value={newComment}
            onChangeText={setNewComment}
            multiline
          />
          <Pressable
            style={[styles.sendButton, !newComment.trim() && styles.sendButtonDisabled]}
            onPress={handleComment}
            disabled={!newComment.trim()}
          >
            <Send size={20} color={newComment.trim() ? "#3B82F6" : "#ccc"} />
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
  },
  shareButton: {
    padding: 8,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  hostSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  hostInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  hostAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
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
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
  },
  verifiedBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  hostLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  hostLocation: {
    fontSize: 14,
    color: '#666',
  },
  followButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#3B82F6',
  },
  followingButton: {
    backgroundColor: '#e9ecef',
  },
  followButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  followingButtonText: {
    color: '#666',
  },
  titleSection: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  categoryBadge: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3B82F6',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#000',
    lineHeight: 36,
    marginBottom: 8,
  },
  createdAt: {
    fontSize: 14,
    color: '#666',
  },
  descriptionSection: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  description: {
    fontSize: 16,
    color: '#333',
    lineHeight: 24,
  },
  pollSection: {
    padding: 20,
    backgroundColor: '#f8f9fa',
    margin: 20,
    borderRadius: 16,
  },
  pollQuestion: {
    fontSize: 20,
    fontWeight: '600',
    color: '#000',
    marginBottom: 20,
  },
  pollOptions: {
    gap: 12,
    marginBottom: 16,
  },
  pollOption: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    overflow: 'hidden',
  },
  pollOptionSelected: {
    borderWidth: 2,
    borderColor: '#3B82F6',
  },
  pollOptionContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  pollOptionText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    color: '#000',
  },
  pollOptionTextSelected: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  pollStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pollVotes: {
    fontSize: 14,
    color: '#666',
  },
  pollVotesSelected: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  pollPercentage: {
    fontSize: 16,
    fontWeight: '600',
    color: '#3B82F6',
  },
  pollPercentageSelected: {
    color: '#3B82F6',
  },
  pollBarContainer: {
    height: 6,
    backgroundColor: '#e9ecef',
    borderRadius: 3,
    overflow: 'hidden',
  },
  pollBar: {
    height: '100%',
    borderRadius: 3,
  },
  totalVotes: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginTop: 8,
  },
  voteConfirmation: {
    fontSize: 14,
    color: '#10B981',
    textAlign: 'center',
    marginTop: 8,
    fontWeight: '600',
  },
  engagementSection: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 24,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e9ecef',
    marginHorizontal: 20,
    marginTop: 20,
  },
  engagementItem: {
    alignItems: 'center',
    gap: 8,
  },
  engagementNumber: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
  },
  engagementLabel: {
    fontSize: 12,
    color: '#666',
  },
  commentsSection: {
    padding: 20,
  },
  commentsTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    marginBottom: 16,
  },
  commentItem: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  commentAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  commentAvatarPlaceholder: {
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  commentContent: {
    flex: 1,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  commentUserName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
  },
  commentVerifiedBadge: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  commentTime: {
    fontSize: 12,
    color: '#999',
    marginLeft: 'auto',
  },
  commentText: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
  },
  emptyComments: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyCommentsText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
    marginTop: 12,
  },
  emptyCommentsSubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 4,
  },
  commentInputContainer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    backgroundColor: '#fff',
  },
  commentInputWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
  },
  commentInput: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 14,
    color: '#000',
    maxHeight: 100,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
});


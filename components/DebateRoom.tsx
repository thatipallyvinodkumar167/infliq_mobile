import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Dimensions,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Mic, MicOff, Video, VideoOff, Users, MessageCircle, BarChart3, HelpCircle, Hand, X } from 'lucide-react-native';
import { ArrowLeft } from './ui/arrows';
import { useRouter } from 'expo-router';
import { useDebate } from '../hooks/useDebate';
import { useAuth } from '../hooks/useAuth';
import { RTCView } from 'react-native-webrtc';

const { width, height } = Dimensions.get('window');

interface DebateRoomProps {
  debateId: string;
}

export const DebateRoom: React.FC<DebateRoomProps> = ({ debateId }) => {
  const router = useRouter();
  const { user } = useAuth();
  const {
    debate,
    speakers,
    viewerCount,
    comments,
    polls,
    questions,
    isConnected,
    role,
    isLoading,
    joinAsSpeaker,
    raiseHand,
    sendComment,
    voteInPoll,
    submitQuestion,
    toggleMute,
    toggleVideo,
  } = useDebate(debateId);

  const [activeTab, setActiveTab] = useState<'comments' | 'polls' | 'qa'>('comments');
  const [newComment, setNewComment] = useState('');
  const [newQuestion, setNewQuestion] = useState('');

  const handleJoinAsSpeaker = useCallback(async () => {
    if (!user?.isVerified) {
      Alert.alert('Verification Required', 'Only verified users can join as speakers.');
      return;
    }

    const success = await joinAsSpeaker();
    if (!success) {
      Alert.alert('Error', 'Failed to join as speaker. Maximum speakers may have been reached.');
    }
  }, [user, joinAsSpeaker]);

  const handleSendComment = useCallback(() => {
    if (!newComment.trim()) return;
    sendComment(newComment);
    setNewComment('');
  }, [newComment, sendComment]);

  const handleSubmitQuestion = useCallback(() => {
    if (!newQuestion.trim()) return;
    submitQuestion(newQuestion);
    setNewQuestion('');
    Alert.alert('Success', 'Your question has been submitted for approval.');
  }, [newQuestion, submitQuestion]);

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading debate...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <ArrowLeft size={24} color="#000" />
        </Pressable>
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {debate?.title || 'Live Debate'}
          </Text>
          <View style={styles.headerStats}>
            <View style={styles.statItem}>
              <Users size={14} color="#666" />
              <Text style={styles.statText}>{viewerCount.toLocaleString()} viewers</Text>
            </View>
            <View style={styles.statItem}>
              <Users size={14} color="#666" />
              <Text style={styles.statText}>{speakers.length} speakers</Text>
            </View>
          </View>
        </View>
        {!isConnected && (
          <View style={styles.connectionBadge}>
            <Text style={styles.connectionText}>Connecting...</Text>
          </View>
        )}
      </View>

      <View style={styles.content}>
        {/* Speaker Grid */}
        <View style={styles.speakerGrid}>
          {speakers.length === 0 ? (
            <View style={styles.emptySpeakers}>
              <Text style={styles.emptySpeakersText}>No speakers yet</Text>
              {role !== 'speaker' && user?.isVerified && (
                <Pressable style={styles.joinSpeakerButton} onPress={handleJoinAsSpeaker}>
                  <Text style={styles.joinSpeakerButtonText}>Join as Speaker</Text>
                </Pressable>
              )}
            </View>
          ) : (
            speakers.map((speaker, index) => (
              <View key={speaker.userId} style={styles.speakerTile}>
                {speaker.isVideoEnabled ? (
                  <View style={styles.videoContainer}>
                    {/* RTCView would go here for actual video stream */}
                    <View style={styles.videoPlaceholder}>
                      <Text style={styles.videoPlaceholderText}>{speaker.name}</Text>
                    </View>
                  </View>
                ) : (
                  <View style={styles.avatarContainer}>
                    {speaker.avatar ? (
                      <Image
                        source={{ uri: speaker.avatar }}
                        style={styles.speakerAvatar}
                        contentFit="cover"
                      />
                    ) : (
                      <View style={styles.avatarPlaceholder}>
                        <Text style={styles.avatarInitial}>
                          {speaker.name.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    )}
                  </View>
                )}
                <View style={styles.speakerInfo}>
                  <Text style={styles.speakerName} numberOfLines={1}>
                    {speaker.name}
                  </Text>
                  {speaker.isVerified && (
                    <View style={styles.verifiedBadge}>
                      <Text style={styles.verifiedText}>✓</Text>
                    </View>
                  )}
                </View>
                {speaker.isMuted && (
                  <View style={styles.mutedIndicator}>
                    <MicOff size={16} color="#fff" />
                  </View>
                )}
              </View>
            ))
          )}

          {/* Add speaker slot if not full */}
          {speakers.length < 8 && role !== 'speaker' && user?.isVerified && (
            <Pressable style={styles.addSpeakerSlot} onPress={handleJoinAsSpeaker}>
              <Hand size={24} color="#3B82F6" />
              <Text style={styles.addSpeakerText}>Join as Speaker</Text>
            </Pressable>
          )}

          {/* Raise hand button for non-verified users */}
          {!user?.isVerified && (
            <Pressable style={styles.raiseHandButton} onPress={raiseHand}>
              <Hand size={24} color="#3B82F6" />
              <Text style={styles.raiseHandText}>Raise Hand</Text>
            </Pressable>
          )}
        </View>

        {/* Controls for speakers */}
        {role === 'speaker' && (
          <View style={styles.speakerControls}>
            <Pressable
              style={[styles.controlButton, speakers.find(s => s.userId === user?.id)?.isMuted && styles.controlButtonActive]}
              onPress={() => toggleMute(!speakers.find(s => s.userId === user?.id)?.isMuted)}
            >
              {speakers.find(s => s.userId === user?.id)?.isMuted ? (
                <MicOff size={20} color="#fff" />
              ) : (
                <Mic size={20} color="#fff" />
              )}
            </Pressable>
            <Pressable
              style={[styles.controlButton, speakers.find(s => s.userId === user?.id)?.isVideoEnabled && styles.controlButtonActive]}
              onPress={() => toggleVideo(!speakers.find(s => s.userId === user?.id)?.isVideoEnabled)}
            >
              {speakers.find(s => s.userId === user?.id)?.isVideoEnabled ? (
                <Video size={20} color="#fff" />
              ) : (
                <VideoOff size={20} color="#fff" />
              )}
            </Pressable>
          </View>
        )}

        {/* Tabs */}
        <View style={styles.tabs}>
          <Pressable
            style={[styles.tab, activeTab === 'comments' && styles.tabActive]}
            onPress={() => setActiveTab('comments')}
          >
            <MessageCircle size={18} color={activeTab === 'comments' ? '#3B82F6' : '#666'} />
            <Text style={[styles.tabText, activeTab === 'comments' && styles.tabTextActive]}>
              Comments
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tab, activeTab === 'polls' && styles.tabActive]}
            onPress={() => setActiveTab('polls')}
          >
            <BarChart3 size={18} color={activeTab === 'polls' ? '#3B82F6' : '#666'} />
            <Text style={[styles.tabText, activeTab === 'polls' && styles.tabTextActive]}>
              Polls
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tab, activeTab === 'qa' && styles.tabActive]}
            onPress={() => setActiveTab('qa')}
          >
            <HelpCircle size={18} color={activeTab === 'qa' ? '#3B82F6' : '#666'} />
            <Text style={[styles.tabText, activeTab === 'qa' && styles.tabTextActive]}>
              Q&A
            </Text>
          </Pressable>
        </View>

        {/* Tab Content */}
        <ScrollView style={styles.tabContent} showsVerticalScrollIndicator={false}>
          {activeTab === 'comments' && (
            <View style={styles.commentsSection}>
              {comments.map((comment) => (
                <View key={comment.id} style={styles.commentItem}>
                  {comment.userAvatar ? (
                    <Image
                      source={{ uri: comment.userAvatar }}
                      style={styles.commentAvatar}
                      contentFit="cover"
                    />
                  ) : (
                    <View style={styles.commentAvatarPlaceholder}>
                      <Text style={styles.commentAvatarInitial}>
                        {comment.userName.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <View style={styles.commentContent}>
                    <Text style={styles.commentUserName}>{comment.userName}</Text>
                    <Text style={styles.commentText}>{comment.content}</Text>
                  </View>
                </View>
              ))}
              {comments.length === 0 && (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyStateText}>No comments yet</Text>
                </View>
              )}
            </View>
          )}

          {activeTab === 'polls' && (
            <View style={styles.pollsSection}>
              {polls.map((poll) => (
                <View key={poll.id} style={styles.pollCard}>
                  <Text style={styles.pollQuestion}>{poll.question}</Text>
                  {poll.options.map((option) => (
                    <Pressable
                      key={option.id}
                      style={styles.pollOption}
                      onPress={() => voteInPoll(poll.id, option.id)}
                    >
                      <Text style={styles.pollOptionText}>{option.text}</Text>
                      <Text style={styles.pollOptionVotes}>
                        {option.votes} votes ({Math.round((option.votes / poll.totalVotes) * 100)}%)
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ))}
              {polls.length === 0 && (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyStateText}>No active polls</Text>
                </View>
              )}
            </View>
          )}

          {activeTab === 'qa' && (
            <View style={styles.qaSection}>
              {questions.map((question) => (
                <View key={question.id} style={styles.questionCard}>
                  <Text style={styles.questionText}>{question.question}</Text>
                  <Text style={styles.questionStatus}>Status: {question.status}</Text>
                  {question.answer && (
                    <View style={styles.answerCard}>
                      <Text style={styles.answerLabel}>Answer:</Text>
                      <Text style={styles.answerText}>{question.answer}</Text>
                    </View>
                  )}
                </View>
              ))}
              {questions.length === 0 && (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyStateText}>No questions yet</Text>
                </View>
              )}
            </View>
          )}
        </ScrollView>

        {/* Input Section */}
        <View style={styles.inputSection}>
          {activeTab === 'comments' && (
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                placeholder="Add a comment..."
                placeholderTextColor="#999"
                value={newComment}
                onChangeText={setNewComment}
                multiline
              />
              <Pressable
                style={[styles.sendButton, !newComment.trim() && styles.sendButtonDisabled]}
                onPress={handleSendComment}
                disabled={!newComment.trim()}
              >
                <MessageCircle size={20} color={newComment.trim() ? '#3B82F6' : '#ccc'} />
              </Pressable>
            </View>
          )}

          {activeTab === 'qa' && (
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                placeholder="Ask a question..."
                placeholderTextColor="#999"
                value={newQuestion}
                onChangeText={setNewQuestion}
                multiline
              />
              <Pressable
                style={[styles.sendButton, !newQuestion.trim() && styles.sendButtonDisabled]}
                onPress={handleSubmitQuestion}
                disabled={!newQuestion.trim()}
              >
                <HelpCircle size={20} color={newQuestion.trim() ? '#3B82F6' : '#ccc'} />
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
};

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
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  headerInfo: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  headerStats: {
    flexDirection: 'row',
    gap: 12,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 12,
    color: '#666',
  },
  connectionBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#fef3c7',
    borderRadius: 12,
  },
  connectionText: {
    fontSize: 10,
    color: '#92400e',
  },
  content: {
    flex: 1,
  },
  speakerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 8,
    gap: 8,
    minHeight: 200,
    backgroundColor: '#f8f9fa',
  },
  speakerTile: {
    width: (width - 48) / 2,
    aspectRatio: 16 / 9,
    backgroundColor: '#fff',
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  videoContainer: {
    flex: 1,
  },
  videoPlaceholder: {
    flex: 1,
    backgroundColor: '#e9ecef',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoPlaceholderText: {
    fontSize: 14,
    color: '#666',
  },
  avatarContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#e9ecef',
  },
  speakerAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  avatarPlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    fontSize: 24,
    fontWeight: '600',
    color: '#fff',
  },
  speakerInfo: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  speakerName: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
    color: '#fff',
  },
  verifiedBadge: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifiedText: {
    fontSize: 10,
    color: '#fff',
  },
  mutedIndicator: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(239, 68, 68, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptySpeakers: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptySpeakersText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
  },
  joinSpeakerButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#3B82F6',
    borderRadius: 20,
  },
  joinSpeakerButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  addSpeakerSlot: {
    width: (width - 48) / 2,
    aspectRatio: 16 / 9,
    backgroundColor: '#fff',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#3B82F6',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  addSpeakerText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#3B82F6',
  },
  raiseHandButton: {
    width: (width - 48) / 2,
    aspectRatio: 16 / 9,
    backgroundColor: '#fff',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  raiseHandText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#3B82F6',
  },
  speakerControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#f0f0f0',
  },
  controlButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlButtonActive: {
    backgroundColor: '#ef4444',
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    backgroundColor: '#fff',
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: '#3B82F6',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  tabTextActive: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  tabContent: {
    flex: 1,
    backgroundColor: '#fff',
  },
  commentsSection: {
    padding: 16,
  },
  commentItem: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  commentAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 8,
  },
  commentAvatarPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  commentAvatarInitial: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  commentContent: {
    flex: 1,
  },
  commentUserName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  commentText: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
  },
  pollsSection: {
    padding: 16,
  },
  pollCard: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  pollQuestion: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 12,
  },
  pollOption: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  pollOptionText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#000',
    marginBottom: 4,
  },
  pollOptionVotes: {
    fontSize: 12,
    color: '#666',
  },
  qaSection: {
    padding: 16,
  },
  questionCard: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  questionText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#000',
    marginBottom: 8,
  },
  questionStatus: {
    fontSize: 12,
    color: '#666',
  },
  answerCard: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#fff',
    borderRadius: 8,
  },
  answerLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3B82F6',
    marginBottom: 4,
  },
  answerText: {
    fontSize: 14,
    color: '#333',
  },
  emptyState: {
    padding: 40,
    alignItems: 'center',
  },
  emptyStateText: {
    fontSize: 14,
    color: '#999',
  },
  inputSection: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    backgroundColor: '#fff',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  input: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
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


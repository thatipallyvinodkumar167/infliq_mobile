import { tr } from '../i18n/app';
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TextInput, 
  Pressable, 
  FlatList, 
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { Image } from 'expo-image';
import { 
  Heart, 
  MessageCircle, 
  Reply, 
  MoreHorizontal, 
  Edit, 
  Trash2, 
  Send,
  ChevronDown,
  ChevronUp
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

interface Comment {
  id: string;
  userId: string;
  userName: string;
  userAvatar: string;
  text: string;
  likes: number;
  isLiked: boolean;
  createdAt: string;
  replies: Comment[];
  isEditing?: boolean;
}

interface CommentsSystemProps {
  postId: string;
  comments: Comment[];
  totalComments: number;
  onAddComment: (text: string, parentId?: string) => Promise<void>;
  onEditComment: (commentId: string, newText: string) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
  onLikeComment: (commentId: string) => Promise<void>;
  currentUserId: string;
  currentUserAvatar: string;
  currentUserName: string;
}

const CommentsSystem: React.FC<CommentsSystemProps> = ({
  postId,
  comments,
  totalComments,
  onAddComment,
  onEditComment,
  onDeleteComment,
  onLikeComment,
  currentUserId,
  currentUserAvatar,
  currentUserName,
}) => {
  const [newComment, setNewComment] = useState('');
  const [replyToComment, setReplyToComment] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [editingComment, setEditingComment] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [expandedComments, setExpandedComments] = useState<Set<string>>(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);

  const commentInputRef = useRef<TextInput>(null);
  const replyInputRef = useRef<TextInput>(null);
  const editInputRef = useRef<TextInput>(null);

  // Format time ago
  const formatTimeAgo = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
    
    if (diffInMinutes < 1) return tr('now');
    if (diffInMinutes < 60) return tr('{0}m', [diffInMinutes]);
    if (diffInMinutes < 1440) return tr('{0}h', [Math.floor(diffInMinutes / 60)]);
    if (diffInMinutes < 10080) return tr('{0}d', [Math.floor(diffInMinutes / 1440)]);
    return date.toLocaleDateString();
  };

  // Handle add comment
  const handleAddComment = async () => {
    if (!newComment.trim()) return;
    
    setIsSubmitting(true);
    try {
      await onAddComment(newComment.trim());
      setNewComment('');
      commentInputRef.current?.blur();
    } catch (error) {
      Alert.alert('Error', 'Failed to add comment');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle add reply
  const handleAddReply = async (parentId: string) => {
    if (!replyText.trim()) return;
    
    setIsSubmitting(true);
    try {
      await onAddComment(replyText.trim(), parentId);
      setReplyText('');
      setReplyToComment(null);
      replyInputRef.current?.blur();
    } catch (error) {
      Alert.alert('Error', 'Failed to add reply');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle edit comment
  const handleEditComment = async (commentId: string) => {
    if (!editText.trim()) return;
    
    setIsSubmitting(true);
    try {
      await onEditComment(commentId, editText.trim());
      setEditingComment(null);
      setEditText('');
      editInputRef.current?.blur();
    } catch (error) {
      Alert.alert('Error', 'Failed to edit comment');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle delete comment
  const handleDeleteComment = (commentId: string) => {
    Alert.alert(
      'Delete Comment',
      'Are you sure you want to delete this comment?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            try {
              await onDeleteComment(commentId);
            } catch (error) {
              Alert.alert('Error', 'Failed to delete comment');
            }
          }
        }
      ]
    );
  };

  // Toggle comment expansion
  const toggleCommentExpansion = (commentId: string) => {
    setExpandedComments(prev => {
      const newSet = new Set(prev);
      if (newSet.has(commentId)) {
        newSet.delete(commentId);
      } else {
        newSet.add(commentId);
      }
      return newSet;
    });
  };

  // Render comment item
  const renderComment = ({ item, depth = 0 }: { item: Comment; depth?: number }) => {
    const isExpanded = expandedComments.has(item.id);
    const isOwner = item.userId === currentUserId;
    const isEditing = editingComment === item.id;
    const hasReplies = item.replies && item.replies.length > 0;

    return (
      <Animated.View 
        entering={FadeIn.duration(300)}
        style={[styles.commentContainer, { marginLeft: depth * 20 }]}
      >
        {/* Comment Header */}
        <View style={styles.commentHeader}>
          <Image 
            source={{ uri: item.userAvatar }}
            style={styles.commentAvatar}
            contentFit="cover"
          />
          <View style={styles.commentInfo}>
            <Text style={styles.commentUserName}>{item.userName}</Text>
            <Text style={styles.commentTime}>{formatTimeAgo(item.createdAt)}</Text>
          </View>
          
          {isOwner && (
            <Pressable style={styles.commentMenu}>
              <MoreHorizontal size={16} color="#666" />
            </Pressable>
          )}
        </View>

        {/* Comment Content */}
        <View style={styles.commentContent}>
          {isEditing ? (
            <View style={styles.editContainer}>
              <TextInput
                ref={editInputRef}
                style={styles.editInput}
                value={editText}
                onChangeText={setEditText}
                placeholder="Edit your comment..."
                multiline
                autoFocus
              />
              <View style={styles.editActions}>
                <Pressable 
                  style={styles.editCancelButton}
                  onPress={() => {
                    setEditingComment(null);
                    setEditText('');
                  }}
                >
                  <Text style={styles.editCancelText}>Cancel</Text>
                </Pressable>
                <Pressable 
                  style={styles.editSaveButton}
                  onPress={() => handleEditComment(item.id)}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.editSaveText}>Save</Text>
                  )}
                </Pressable>
              </View>
            </View>
          ) : (
            <Text style={styles.commentText}>{item.text}</Text>
          )}
        </View>

        {/* Comment Actions */}
        {!isEditing && (
          <View style={styles.commentActions}>
            <Pressable 
              style={styles.commentAction}
              onPress={() => onLikeComment(item.id)}
            >
              <Heart 
                size={14} 
                color={item.isLiked ? '#ef4444' : '#666'} 
                fill={item.isLiked ? '#ef4444' : 'none'}
              />
              <Text style={[styles.actionText, item.isLiked && styles.actionTextLiked]}>
                {item.likes}
              </Text>
            </Pressable>

            <Pressable 
              style={styles.commentAction}
              onPress={() => setReplyToComment(item.id)}
            >
              <Reply size={14} color="#666" />
              <Text style={styles.actionText}>Reply</Text>
            </Pressable>

            {isOwner && (
              <>
                <Pressable 
                  style={styles.commentAction}
                  onPress={() => {
                    setEditingComment(item.id);
                    setEditText(item.text);
                  }}
                >
                  <Edit size={14} color="#666" />
                  <Text style={styles.actionText}>Edit</Text>
                </Pressable>

                <Pressable 
                  style={styles.commentAction}
                  onPress={() => handleDeleteComment(item.id)}
                >
                  <Trash2 size={14} color="#ef4444" />
                  <Text style={[styles.actionText, styles.deleteText]}>Delete</Text>
                </Pressable>
              </>
            )}
          </View>
        )}

        {/* Reply Input */}
        {replyToComment === item.id && (
          <Animated.View entering={FadeIn.duration(200)} style={styles.replyContainer}>
            <Image 
              source={{ uri: currentUserAvatar }}
              style={styles.replyAvatar}
              contentFit="cover"
            />
            <View style={styles.replyInputContainer}>
              <TextInput
                ref={replyInputRef}
                style={styles.replyInput}
                value={replyText}
                onChangeText={setReplyText}
                placeholder={`Reply to ${item.userName}...`}
                multiline
                autoFocus
              />
              <View style={styles.replyActions}>
                <Pressable 
                  style={styles.replyCancelButton}
                  onPress={() => {
                    setReplyToComment(null);
                    setReplyText('');
                  }}
                >
                  <Text style={styles.replyCancelText}>Cancel</Text>
                </Pressable>
                <Pressable 
                  style={styles.replySubmitButton}
                  onPress={() => handleAddReply(item.id)}
                  disabled={isSubmitting || !replyText.trim()}
                >
                  {isSubmitting ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Send size={14} color="#fff" />
                  )}
                </Pressable>
              </View>
            </View>
          </Animated.View>
        )}

        {/* Replies */}
        {hasReplies && (
          <View style={styles.repliesSection}>
            <Pressable 
              style={styles.repliesToggle}
              onPress={() => toggleCommentExpansion(item.id)}
            >
              {isExpanded ? (
                <ChevronUp size={16} color="#666" />
              ) : (
                <ChevronDown size={16} color="#666" />
              )}
              <Text style={styles.repliesToggleText}>
                {isExpanded ? 'Hide' : 'View'} {item.replies.length} {item.replies.length === 1 ? 'reply' : 'replies'}
              </Text>
            </Pressable>

            {isExpanded && (
              <View style={styles.repliesList}>
                {item.replies.map((reply) => <View key={reply.id}>{renderComment({ item: reply, depth: depth + 1 })}</View>)}
              </View>
            )}
          </View>
        )}
      </Animated.View>
    );
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Comments Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Comments</Text>
        <Text style={styles.commentCount}>{totalComments}</Text>
      </View>

      {/* Comments List */}
      <FlatList
        data={comments}
        renderItem={({ item }) => renderComment({ item })}
        keyExtractor={(item) => item.id}
        style={styles.commentsList}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.commentsContent}
      />

      {/* Add Comment Input */}
      <View style={styles.addCommentContainer}>
        <Image 
          source={{ uri: currentUserAvatar }}
          style={styles.inputAvatar}
          contentFit="cover"
        />
        <View style={styles.inputContainer}>
          <TextInput
            ref={commentInputRef}
            style={styles.commentInput}
            value={newComment}
            onChangeText={setNewComment}
            placeholder="Add a comment..."
            multiline
            maxLength={500}
          />
          <Pressable 
            style={[styles.submitButton, !newComment.trim() && styles.submitButtonDisabled]}
            onPress={handleAddComment}
            disabled={isSubmitting || !newComment.trim()}
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Send size={16} color="#fff" />
            )}
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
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
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
  },
  commentCount: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  commentsList: {
    flex: 1,
  },
  commentsContent: {
    paddingBottom: 20,
  },
  commentContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#f0f0f0',
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  commentAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 12,
  },
  commentInfo: {
    flex: 1,
  },
  commentUserName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    marginBottom: 2,
  },
  commentTime: {
    fontSize: 12,
    color: '#666',
  },
  commentMenu: {
    padding: 4,
  },
  commentContent: {
    marginLeft: 44,
    marginBottom: 8,
  },
  commentText: {
    fontSize: 14,
    color: '#000',
    lineHeight: 18,
  },
  editContainer: {
    gap: 8,
  },
  editInput: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    minHeight: 60,
    textAlignVertical: 'top',
  },
  editActions: {
    flexDirection: 'row',
    gap: 8,
  },
  editCancelButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    borderRadius: 6,
  },
  editCancelText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  editSaveButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    backgroundColor: '#3b82f6',
    borderRadius: 6,
  },
  editSaveText: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '600',
  },
  commentActions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 44,
    gap: 16,
  },
  commentAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  actionTextLiked: {
    color: '#ef4444',
  },
  deleteText: {
    color: '#ef4444',
  },
  replyContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginLeft: 44,
    marginTop: 8,
    gap: 8,
  },
  replyAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  replyInputContainer: {
    flex: 1,
    gap: 8,
  },
  replyInput: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    minHeight: 40,
    textAlignVertical: 'top',
  },
  replyActions: {
    flexDirection: 'row',
    gap: 8,
  },
  replyCancelButton: {
    flex: 1,
    paddingVertical: 6,
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    borderRadius: 6,
  },
  replyCancelText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  replySubmitButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#3b82f6',
    borderRadius: 6,
    alignItems: 'center',
  },
  repliesSection: {
    marginLeft: 44,
    marginTop: 8,
  },
  repliesToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  repliesToggleText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  repliesList: {
    marginTop: 8,
  },
  addCommentContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    backgroundColor: '#fff',
    gap: 12,
  },
  inputAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  inputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  commentInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    fontSize: 14,
    maxHeight: 100,
  },
  submitButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#3b82f6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonDisabled: {
    backgroundColor: '#d1d5db',
  },
});

export default CommentsSystem; 
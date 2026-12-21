import { useState, useCallback, useEffect } from 'react';
import { postsAPI } from '../services/api';
import { uploadMultipart } from '../services/mediaUpload';
import { Post } from '../types';

export const usePosts = () => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasNextPage, setHasNextPage] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);

  // Load initial posts
  const loadPosts = useCallback(async (page = 1, refresh = false) => {
    try {
      if (refresh) {
        setIsRefreshing(true);
        setError(null);
      } else {
        setIsLoading(true);
      }

      const response = await postsAPI.getFeed(10, (page - 1) * 10);
      
      if (page === 1 || refresh) {
        setPosts(response as Post[]);
        setCurrentPage(1);
      } else {
        setPosts(prev => [...prev, ...(response as Post[])]);
      }
      
      setHasNextPage((response as Post[]).length === 10);
      setCurrentPage(page);
      
    } catch (error: any) {
      // Only set error for user-facing issues, not network failures
      if (error.message && !error.message.includes('fetch')) {
        setError('Working offline - your content is safe locally');
      } else {
        setError(null); // Clear error for network issues
      }
      
      // Set empty array for API posts when API fails - local posts will still work
      if (page === 1 || refresh) {
        setPosts([]);
        setCurrentPage(1);
      }
      setHasNextPage(false);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // Load more posts (pagination)
  const loadMorePosts = useCallback(async () => {
    if (!hasNextPage || isLoading) return;
    await loadPosts(currentPage + 1);
  }, [currentPage, hasNextPage, isLoading, loadPosts]);

  // Refresh posts
  const refreshPosts = useCallback(async () => {
    await loadPosts(1, true);
  }, [loadPosts]);

  // Like a post
  const likePost = useCallback(async (postId: string) => {
    try {
      // Check if it's a local post (starts with 'local_')
      if (postId.startsWith('local_')) {

        // For local posts, just return success - the feed handles local storage
        return { success: true };
      }
      
      // Only call API for remote posts
      const response = await postsAPI.likePost(postId);
      
      setPosts(prev => prev.map(post => 
        post.id === postId 
          ? { 
              ...post, 
              liked: (response as any).isLiked,
              stats: {
                ...(post.stats || { likes: 0, comments: 0, shares: 0 }),
                likes: (response as any).likesCount || 0
              }
            }
          : post
      ));
      
      return { success: true };
    } catch (error: any) {
      return { 
        success: false, 
        error: error.message || 'Failed to like post' 
      };
    }
  }, []);

  // Comment on a post
  const commentOnPost = useCallback(async (postId: string, text: string) => {
    try {
      // Check if it's a local post (starts with 'local_')
      if (postId.startsWith('local_')) {

        // For local posts, just return success - the feed handles local storage
        return { success: true };
      }
      
      const response = await postsAPI.commentPost(postId, text);
      
      setPosts(prev => prev.map(post => 
        post.id === postId 
          ? { 
              ...post,
              stats: {
                ...(post.stats || { likes: 0, comments: 0, shares: 0 }),
                comments: (post.stats?.comments || 0) + 1
              }
            }
          : post
      ));
      
      return { success: true, comment: response };
    } catch (error: any) {
      return { 
        success: false, 
        error: error.message || 'Failed to comment on post' 
      };
    }
  }, []);

  // Create a new post
  const createPost = useCallback(async (postData: {
    caption?: string;
    text?: string;
    media?: any;
    location?: string;
    latitude?: number;
    longitude?: number;
    taggedUsers?: string[];
    category?: string;
    hashtags?: string[];
    mentions?: string[];
    filter?: string;
    isReel?: boolean;
    isFliq?: boolean;
    type?: string;
    onProgress?: (fraction: number) => void;
  }) => {
    try {
      const fields: Record<string, string> = {
        caption: postData.text || postData.caption || '',
        location: postData.location || '',
        category: postData.category || 'general',
        filter: postData.filter || 'original',
        isReel: postData.isReel ? 'true' : 'false',
        isFliq: postData.isFliq ? 'true' : 'false',
        type: postData.type || 'post',
      };
      if (postData.latitude) fields.latitude = String(postData.latitude);
      if (postData.longitude) fields.longitude = String(postData.longitude);
      if (postData.taggedUsers) fields.taggedUsers = JSON.stringify(postData.taggedUsers);
      if (postData.hashtags) fields.hashtags = JSON.stringify(postData.hashtags);

      const file = Array.isArray(postData.media) ? postData.media.find((item) => item?.uri) : postData.media;
      if (!file?.uri) {
        throw new Error('Choose a photo or video before sharing.');
      }
      const response = await uploadMultipart<any>({
        path: '/posts/create',
        file,
        fields,
        onProgress: postData.onProgress,
      });

      // Only add to posts list if it's NOT a Fliq or Verified Voice
      if (!postData.isFliq && postData.type !== 'fliq' && postData.type !== 'verified-voice' && !(postData as any).isMapFeed) {
        setPosts(prev => [(response as any), ...prev]);
      }

      return { success: true, post: response };
    } catch (error: any) {
      return {
        success: false,
        error: error?.message || 'The upload server did not accept this file',
      };
    }
  }, []);

  // Delete a post
  const deletePost = useCallback(async (postId: string) => {
    try {
      // Try to delete from API first
      let apiDeleteSuccess = false;
      try {
        await postsAPI.deletePost(postId);
        apiDeleteSuccess = true;
        setPosts(prev => prev.filter(post => post.id !== postId));
      } catch (apiError) {

      }
      
      // Also try to delete from local storage (for local posts)
      let localDeleteSuccess = false;
      try {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        const localPosts = await AsyncStorage.getItem('local_posts');
        if (localPosts) {
          const postsArray = JSON.parse(localPosts);
          const filteredPosts = postsArray.filter((post: any) => post.id !== postId);
          if (filteredPosts.length !== postsArray.length) {
            await AsyncStorage.setItem('local_posts', JSON.stringify(filteredPosts));
            localDeleteSuccess = true;

          }
        }
      } catch (localError) {
        
      }
      
      if (apiDeleteSuccess || localDeleteSuccess) {
        return { success: true };
      } else {
        throw new Error('Failed to delete from both API and local storage');
      }
      
    } catch (error: any) {
      return { 
        success: false, 
        error: error.message || 'Failed to delete post' 
      };
    }
  }, []);

  // Edit a post
  const editPost = useCallback(async (postId: string, updateData: {
    caption?: string;
    location?: string;
    taggedUsers?: string[];
    category?: string;
    hashtags?: string[];
  }) => {
    try {
      // Note: The new postsAPI doesn't have an edit method, so we'll skip this for now
      // const response = await postsAPI.edit(postId, updateData);
      const response = { ...updateData, id: postId };
      
      setPosts(prev => prev.map(post => 
        post.id === postId ? (response as any) : post
      ));
      
      return { success: true, post: response };
    } catch (error: any) {
      return { 
        success: false, 
        error: error.message || 'Failed to edit post' 
      };
    }
  }, []);

  // Load posts on mount
  useEffect(() => {
    loadPosts(1);
  }, [loadPosts]);

  return {
    posts,
    isLoading,
    isRefreshing,
    error,
    hasNextPage,
    loadPosts,
    loadMorePosts,
    refreshPosts,
    likePost,
    commentOnPost,
    createPost,
    deletePost,
    editPost,
  };
};
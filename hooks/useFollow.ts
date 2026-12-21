import { useState, useCallback, useEffect } from 'react';
import { DeviceEventEmitter } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { userAPI } from '../services/api';

interface FollowData {
  following: string[];
  followers: string[];
  followingUsers: any[];
  followerUsers: any[];
}

interface UseFollowReturn {
  followData: FollowData;
  isFollowing: (userId: string) => boolean;
  followUser: (userId: string, userInfo?: any) => Promise<boolean>;
  unfollowUser: (userId: string) => Promise<boolean>;
  getFollowStats: () => { followingCount: number; followersCount: number };
  refreshFollowData: () => Promise<void>;
  isLoading: boolean;
}

const FOLLOW_STORAGE_KEY = 'infliq_follow_data';

export const useFollow = (currentUserId?: string): UseFollowReturn => {
  const [followData, setFollowData] = useState<FollowData>({
    following: [],
    followers: [],
    followingUsers: [],
    followerUsers: []
  });
  const [isLoading, setIsLoading] = useState(false);

  // Load follow data from storage and API
  const loadFollowData = useCallback(async () => {
    try {
      setIsLoading(true);
      
      // Load from AsyncStorage first for immediate UI update
      const storedData = await AsyncStorage.getItem(FOLLOW_STORAGE_KEY);
      if (storedData) {
        const parsedData = JSON.parse(storedData);
        setFollowData(parsedData);
      }

      // Then load from API for up-to-date information
      if (currentUserId) {
        try {
          const [followingResponse, followersResponse] = await Promise.all([
            userAPI.getFollowing(currentUserId),
            userAPI.getFollowers(currentUserId)
          ]);

          const newFollowData: FollowData = {
            following: (followingResponse as any).following || [],
            followers: (followersResponse as any).followers || [],
            followingUsers: (followingResponse as any).followingUsers || [],
            followerUsers: (followersResponse as any).followerUsers || []
          };

          setFollowData(newFollowData);
          await AsyncStorage.setItem(FOLLOW_STORAGE_KEY, JSON.stringify(newFollowData));
        } catch (apiError) {
          // Keep existing local data if API fails
        }
      }
    } catch (error) {
      // Silently handle error
    } finally {
      setIsLoading(false);
    }
  }, [currentUserId]);

  // Check if current user is following a specific user
  const isFollowing = useCallback((userId: string): boolean => {
    return followData.following.includes(userId);
  }, [followData.following]);

  // Follow a user
  const followUser = useCallback(async (userId: string, userInfo?: any): Promise<boolean> => {
    try {
      setIsLoading(true);

      // Optimistic update using functional update to ensure we have latest state
      setFollowData(currentData => {
        if (currentData.following.includes(userId)) {
          return currentData; // Already following
        }

        const newFollowData = {
          ...currentData,
          following: [...currentData.following, userId],
          followingUsers: userInfo ? [...currentData.followingUsers, userInfo] : currentData.followingUsers
        };

        // Save to local storage
        AsyncStorage.setItem(FOLLOW_STORAGE_KEY, JSON.stringify(newFollowData)).catch(() => {});

        // Emit real-time event
        DeviceEventEmitter.emit('user-followed', {
          userId: currentUserId,
          targetUserId: userId,
          action: 'follow',
          userInfo
        });

        DeviceEventEmitter.emit('follow-data-updated', newFollowData);

        // Try API call (don't await, fire and forget)
        userAPI.follow(userId).catch(() => {
          // Keep local state if API fails
        });

        return newFollowData;
      });

      return true;
    } catch (error) {
      // Revert optimistic update on error
      await loadFollowData();
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [currentUserId, loadFollowData]);

  // Unfollow a user
  const unfollowUser = useCallback(async (userId: string): Promise<boolean> => {
    try {
      setIsLoading(true);

      // Optimistic update using functional update to ensure we have latest state
      setFollowData(currentData => {
        if (!currentData.following.includes(userId)) {
          return currentData; // Already not following
        }

        const newFollowData = {
          ...currentData,
          following: currentData.following.filter(id => id !== userId),
          followingUsers: currentData.followingUsers.filter(user => user.id !== userId && user._id !== userId)
        };

        // Save to local storage
        AsyncStorage.setItem(FOLLOW_STORAGE_KEY, JSON.stringify(newFollowData)).catch(() => {});

        // Emit real-time event
        DeviceEventEmitter.emit('user-unfollowed', {
          userId: currentUserId,
          targetUserId: userId,
          action: 'unfollow'
        });

        DeviceEventEmitter.emit('follow-data-updated', newFollowData);

        // Try API call (don't await, fire and forget)
        userAPI.unfollow(userId).catch(() => {
          // Keep local state if API fails
        });

        return newFollowData;
      });

      return true;
    } catch (error) {
      // Revert optimistic update on error
      await loadFollowData();
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [currentUserId, loadFollowData]);

  // Get follow statistics
  const getFollowStats = useCallback(() => {
    return {
      followingCount: followData.following.length,
      followersCount: followData.followers.length
    };
  }, [followData]);

  // Refresh follow data
  const refreshFollowData = useCallback(async () => {
    await loadFollowData();
  }, [loadFollowData]);

  // Load data on mount
  useEffect(() => {
    loadFollowData();
  }, [loadFollowData]);

  // Listen for real-time follow updates from other parts of the app
  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener('follow-data-updated', (newData: FollowData) => {
      setFollowData(newData);
    });

    return () => {
      subscription.remove();
    };
  }, []);

  return {
    followData,
    isFollowing,
    followUser,
    unfollowUser,
    getFollowStats,
    refreshFollowData,
    isLoading
  };
}; 
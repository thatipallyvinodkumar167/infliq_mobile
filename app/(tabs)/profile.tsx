import React, { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  FlatList,
  Dimensions,
  RefreshControl,
  StatusBar,
  TextInput,
  Alert,
  Switch,
  ActivityIndicator,
  DeviceEventEmitter,
  KeyboardAvoidingView,
  Platform,
  Modal
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Video as VideoComponent, ResizeMode, posterFor } from '../../components/media/ExpoVideo';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Settings,
  Grid,
  Bookmark,
  Video,
  Tag,
  MapPin,
  Calendar,
  Link,
  Edit,
  Heart,
  MessageCircle,
  Instagram,
  Twitter,
  Linkedin,
  Mail,
  Plus,
  ChevronDown,
  Filter,
  ChevronRight,
  User,
  Bell,
  Shield,
  HelpCircle,
  LogOut,
  Camera,
  X,
  Check,
  Globe,
  Lock,
  Eye,
  EyeOff,
  Menu,
  UserPlus,
  Share,
  Clock,
  Archive,
  Star,
  Repeat2,
  Play,
  Film,
  Users,
  Phone,
  Building2,
  ArrowLeft,
  MoreVertical,
  AlertTriangle,
  Info,
  FileText
} from 'lucide-react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
  Extrapolate,
  FadeIn,
  FadeOut,
  SlideInRight,
  SlideOutRight
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../../hooks/useAuth';
import { usePosts } from '../../hooks/usePosts';
import { useFollow } from '../../hooks/useFollow';
import { useTranslation } from '../../hooks/useTranslation';
import { userAPI, postsAPI, getImageUrl } from '../../services/api';
import { appendUploadPart } from '../../services/mediaUpload';
import LanguageService from '../../services/languageService';
import { BottomSheetModal, BottomSheetModalProvider, BottomSheetBackdrop, BottomSheetBackdropProps, BottomSheetView, BottomSheetScrollView } from '@gorhom/bottom-sheet';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { NotificationModal } from '../../components/NotificationModal';

const { width, height } = Dimensions.get('window');

// Design tokens - Instagram colors
const COLORS = {
  primary: '#3B82F6',
  secondary: '#10B981',
  accent: '#8B5CF6',
  background: '#fff',
  card: '#f8f9fa',
  text: '#000',
  textLight: '#666',
  border: '#dbdbdb',
  danger: '#EF4444',
  warning: '#F59E0B',
  success: '#10B981',
  instagramBlue: '#0095f6'
};

type TabType = 'grid' | 'fliqs' | 'shorts' | 'saved' | 'brands';
type ModalType = 'edit' | 'settings' | null;

const ProfileScreen = () => {
  const { t, changeLanguage } = useTranslation();
  const [activeTab, setActiveTab] = useState<'grid' | 'shorts' | 'saved' | 'liked' | 'tagged'>('grid');
  const [postOptionsItem, setPostOptionsItem] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [userPosts, setUserPosts] = useState<any[]>([]);
  const [userFliqs, setUserFliqs] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [userStats, setUserStats] = useState({
    posts: 0,
    followers: 0,
    following: 0
  });

  // Edit profile states
  const [editName, setEditName] = useState('');
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editWebsite, setEditWebsite] = useState('');
  const [tempAvatar, setTempAvatar] = useState<string | null>(null);

  // Settings states
  const [isPrivateAccount, setIsPrivateAccount] = useState(false);
  const [pushNotifications, setPushNotifications] = useState(true);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [smsNotifications, setSmsNotifications] = useState(false);

  // Personal Information states
  const [editEmail, setEditEmail] = useState('');
  const [editPhoneNumber, setEditPhoneNumber] = useState('');
  const [editDateOfBirth, setEditDateOfBirth] = useState('');
  const [editGender, setEditGender] = useState<'male' | 'female' | 'other' | 'prefer-not-to-say'>('prefer-not-to-say');
  const [editNationality, setEditNationality] = useState('');
  const [editOccupation, setEditOccupation] = useState('');
  const [editEducation, setEditEducation] = useState('');
  const [editRelationshipStatus, setEditRelationshipStatus] = useState<'single' | 'in-relationship' | 'married' | 'divorced' | 'widowed' | 'prefer-not-to-say'>('prefer-not-to-say');

  // Privacy settings states
  const [showEmail, setShowEmail] = useState(true);
  const [showPhoneNumber, setShowPhoneNumber] = useState(false);
  const [showDateOfBirth, setShowDateOfBirth] = useState(false);
  const [showLocation, setShowLocation] = useState(true);

  // Account settings states
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [showVerifiedOptions, setShowVerifiedOptions] = useState(false);
  const [showLanguages, setShowLanguages] = useState(false);

  // Password change states
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Email change states
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [emailVerificationCode, setEmailVerificationCode] = useState('');
  const [showEmailVerification, setShowEmailVerification] = useState(false);

  // Phone change states
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [newPhoneNumber, setNewPhoneNumber] = useState('');
  const [phoneVerificationCode, setPhoneVerificationCode] = useState('');
  const [showPhoneVerification, setShowPhoneVerification] = useState(false);

  // Forgot password states
  const [showForgotPasswordModal, setShowForgotPasswordModal] = useState(false);
  const [forgotPasswordEmail, setForgotPasswordEmail] = useState('');
  const [forgotPasswordCode, setForgotPasswordCode] = useState('');
  const [newPasswordReset, setNewPasswordReset] = useState('');
  const [confirmPasswordReset, setConfirmPasswordReset] = useState('');
  const [showForgotPasswordStep, setShowForgotPasswordStep] = useState<'email' | 'code' | 'password'>('email');
  const [showNewPasswordReset, setShowNewPasswordReset] = useState(false);
  const [showConfirmPasswordReset, setShowConfirmPasswordReset] = useState(false);

  // Image viewer states
  const [selectedImageIndex, setSelectedImageIndex] = useState<number | null>(null);
  const [isImageViewerVisible, setIsImageViewerVisible] = useState(false);

  // Follow list states
  const [showFollowersList, setShowFollowersList] = useState(false);
  const [showFollowingList, setShowFollowingList] = useState(false);

  // Verified modal states
  const [showVerifiedModal, setShowVerifiedModal] = useState(false);

  const { user, updateUser, isLoading: authLoading, logout } = useAuth();
  const { posts, refreshPosts } = usePosts();
  const { followData, getFollowStats, refreshFollowData, unfollowUser } = useFollow(user?.id);
  const router = useRouter();

  // Gold Badge status
  const [hasGoldBadge, setHasGoldBadge] = useState(false);

  // Bottom sheet refs
  const editSheetRef = useRef<BottomSheetModal>(null);
  const settingsSheetRef = useRef<BottomSheetModal>(null);
  const editSnapPoints = useMemo(() => ['90%'], []);
  const settingsSnapPoints = useMemo(() => ['95%'], []);
  const [showNotifications, setShowNotifications] = useState(false);

  // Load user posts and stats
  const loadUserData = useCallback(async () => {
    try {
      if (!user) return;

      // FORCE RELOAD - Load local posts and combine with API posts
      const localPosts = await AsyncStorage.getItem('local_posts');
      const localPostsArray = localPosts ? JSON.parse(localPosts) : [];


      console.log('📱 User ID:', user.id);
      console.log('📱 Raw Local Posts:', localPostsArray);

      // PRIORITY: Show local posts first, then API posts (deduplicated by id)
      const seenPostIds = new Set<string>();
      const allPosts = [...localPostsArray, ...posts].filter((p: any) => {
        const pid = String(p?.id || '');
        if (!pid || seenPostIds.has(pid)) return false;
        seenPostIds.add(pid);
        return true;
      });

      // Filter posts by current user - CHECK MULTIPLE ID FORMATS
      const myPosts = allPosts.filter(post => {
        const postUserId = post.user?.id || post.userId || post.user_id || post.user;
        const match = postUserId === user.id || postUserId === user.username;
        console.log('📱 Checking post:', post.id, 'PostUser:', postUserId, 'CurrentUser:', user.id, 'Match:', match);
        return match;
      });

      console.log('📱 My Posts Found:', myPosts.length);
      console.log('📱 My Posts:', myPosts.map(p => ({ id: p.id, userId: p.user?.id, type: p.type })));

      setUserPosts(myPosts);

      // FORCE UI UPDATE
      setTimeout(() => {
        setUserPosts([...myPosts]);
      }, 100);
      const followStats = getFollowStats();
      setUserStats({
        posts: myPosts.length,
        followers: followStats.followersCount,
        following: followStats.followingCount
      });

      // Initialize edit form with user data
      setEditName(user.name || '');
      setEditUsername(user.username || '');
      setEditBio(user.bio || '');
      setEditWebsite(user.website || '');
      setIsPrivateAccount(user.isPrivate || false);

      // Initialize personal information
      setEditEmail(user.email || '');
      setEditPhoneNumber(user.phoneNumber || '');
      setEditDateOfBirth(user.dateOfBirth || '');
      setEditGender(user.gender || 'prefer-not-to-say');
      setEditNationality(user.nationality || '');
      setEditOccupation(user.occupation || '');
      setEditEducation(user.education || '');
      setEditRelationshipStatus(user.relationshipStatus || 'prefer-not-to-say');

      // Initialize privacy settings
      setShowEmail(user.showEmail !== false);
      setShowPhoneNumber(user.showPhoneNumber || false);
      setShowDateOfBirth(user.showDateOfBirth || false);
      setShowLocation(user.showLocation !== false);

      // Initialize notification settings
      setPushNotifications(user.pushNotifications !== false);
      setEmailNotifications(user.emailNotifications !== false);
      setSmsNotifications(user.smsNotifications || false);

      // Initialize account settings
      setTwoFactorEnabled(user.twoFactorEnabled || false);

      // Check Gold Badge status
      const goldBadgeStatus = user.hasGoldBadge || false;
      if (goldBadgeStatus && user.goldBadgeExpiresAt) {
        // Check if badge is still valid (not expired)
        const expiresAt = new Date(user.goldBadgeExpiresAt).getTime();
        const now = new Date().getTime();
        setHasGoldBadge(expiresAt > now);
      } else {
        setHasGoldBadge(goldBadgeStatus);
      }

      // Load user's Fliqs from AsyncStorage
      await loadUserFliqs();

    } catch (error) {
      console.error('Error loading user data:', error);
    }
  }, [user, posts]);

  // Load user's Fliqs from AsyncStorage
  const loadUserFliqs = useCallback(async () => {
    try {
      const storedFliqs = await AsyncStorage.getItem('local_fliqs');
      if (storedFliqs) {
        const allFliqs = JSON.parse(storedFliqs);
        // Filter to show only current user's Fliqs
        const myFliqs = allFliqs.filter((fliq: any) =>
          fliq.user?.id === user?.id
        );
        setUserFliqs(myFliqs);

      }
    } catch (error) {
      // Silently handle error
    }
  }, [user?.id]);

  // Load data on mount and when posts/user changes
  useEffect(() => {
    loadUserData();
  }, [loadUserData]);

  // Check Gold Badge status from AsyncStorage as fallback
  useEffect(() => {
    const checkGoldBadgeStatus = async () => {
      try {
        // Check from user object first
        if (user?.hasGoldBadge) {
          if (user.goldBadgeExpiresAt) {
            const expiresAt = new Date(user.goldBadgeExpiresAt).getTime();
            const now = new Date().getTime();
            setHasGoldBadge(expiresAt > now);
          } else {
            setHasGoldBadge(true);
          }
        } else {
          // Fallback to AsyncStorage
          const userData = await AsyncStorage.getItem('user_data');
          if (userData) {
            const parsedUser = JSON.parse(userData);
            if (parsedUser.hasGoldBadge) {
              if (parsedUser.goldBadgeExpiresAt) {
                const expiresAt = new Date(parsedUser.goldBadgeExpiresAt).getTime();
                const now = new Date().getTime();
                setHasGoldBadge(expiresAt > now);
              } else {
                setHasGoldBadge(true);
              }
            }
          }
        }
      } catch (error) {
        console.error('Error checking gold badge status:', error);
      }
    };

    if (user) {
      checkGoldBadgeStatus();
    }
  }, [user]);

  // Listen for post updates and deletions
  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener('infliq-posts-updated', () => {
      loadUserData();
    });
    const deleteSubscription = DeviceEventEmitter.addListener('infliq-post-deleted', () => {
      loadUserData();
    });
    const followSubscription = DeviceEventEmitter.addListener('follow-data-updated', () => {
      loadUserData();
      refreshFollowData();
    });
    const fliqsSubscription = DeviceEventEmitter.addListener('infliq-fliqs-updated', () => {
      loadUserFliqs();
    });
    return () => {
      subscription.remove();
      deleteSubscription.remove();
      followSubscription.remove();
      fliqsSubscription.remove();
    };
  }, [loadUserData, refreshFollowData, loadUserFliqs]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadUserData();
    await refreshPosts();
    setRefreshing(false);
  }, [loadUserData, refreshPosts]);

  // Handle image picker for profile photo
  const handleImagePicker = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please grant camera roll permissions to change your photo.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets && result.assets[0]) {
      const asset = result.assets[0];
      // Set temporary avatar for immediate UI update
      setTempAvatar(asset.uri);

      try {
        setIsLoading(true);

        // Create FormData for avatar upload
        // React Native FormData format
        const formData = new FormData();
        const uri = asset.uri;
        const fileExtension = uri.split('.').pop()?.toLowerCase() || 'jpg';
        const mimeType = fileExtension === 'png' ? 'image/png' : 'image/jpeg';
        const fileName = `avatar_${Date.now()}.${fileExtension}`;
        await appendUploadPart(formData, 'avatar', { uri, name: fileName, type: mimeType });

        // Upload avatar to server
        const response = await userAPI.updateAvatar(formData);

        // Extract avatar URL from response
        let avatarUrl = response?.avatar || response?.avatarUrl || response?.data?.avatar || response?.data?.avatarUrl;

        // If no URL from server response, check if it's a mock response or use local URI
        if (!avatarUrl) {
          // In mock mode or if server doesn't return URL, we'll use the local URI
          // This is a fallback - ideally server should return the uploaded URL
          console.warn('No avatar URL in response, using local URI as fallback');
          avatarUrl = asset.uri;
        }

        // Update user data in auth context
        if (updateUser && user && user.id) {
          const updatedUser = {
            ...user,
            id: user.id,
            avatar: avatarUrl,
          };
          await updateUser(updatedUser);
        }

        // Update AsyncStorage
        const userData = await AsyncStorage.getItem('user_data');
        if (userData) {
          const parsedUser = JSON.parse(userData);
          parsedUser.avatar = avatarUrl;
          await AsyncStorage.setItem('user_data', JSON.stringify(parsedUser));
        }

        // CRITICAL FIX: Update avatar AND user info in ALL existing posts
        try {
          const updatedUserInfo = {
            avatar: avatarUrl,
            name: user?.name, // Keep current name
            username: user?.username, // Keep current username
          };

          // Update local_posts
          const localPosts = await AsyncStorage.getItem('local_posts');
          if (localPosts) {
            const posts = JSON.parse(localPosts);
            const updatedPosts = posts.map((post: any) => {
              if (post.user?.id === user?.id) {
                return {
                  ...post,
                  user: {
                    ...post.user,
                    ...updatedUserInfo
                  }
                };
              }
              return post;
            });
            await AsyncStorage.setItem('local_posts', JSON.stringify(updatedPosts));
            console.log('✅ Updated avatar in local_posts');
          }

          // Update local_fliqs
          const localFliqs = await AsyncStorage.getItem('local_fliqs');
          if (localFliqs) {
            const fliqs = JSON.parse(localFliqs);
            const updatedFliqs = fliqs.map((fliq: any) => {
              if (fliq.user?.id === user?.id) {
                return {
                  ...fliq,
                  user: {
                    ...fliq.user,
                    ...updatedUserInfo
                  }
                };
              }
              return fliq;
            });
            await AsyncStorage.setItem('local_fliqs', JSON.stringify(updatedFliqs));
            console.log('✅ Updated avatar in local_fliqs');
          }

          // Update local_map_feed_posts
          const localMapPosts = await AsyncStorage.getItem('local_map_feed_posts');
          if (localMapPosts) {
            const mapPosts = JSON.parse(localMapPosts);
            const updatedMapPosts = mapPosts.map((post: any) => {
              if (post.user?.id === user?.id) {
                return {
                  ...post,
                  user: {
                    ...post.user,
                    ...updatedUserInfo
                  }
                };
              }
              return post;
            });
            await AsyncStorage.setItem('local_map_feed_posts', JSON.stringify(updatedMapPosts));
            console.log('✅ Updated avatar in local_map_feed_posts');
          }
        } catch (updateError) {
          console.error('Error updating avatars in posts:', updateError);
        }

        Alert.alert('Success', 'Profile photo updated successfully!');

        // Keep tempAvatar until user.avatar is confirmed in auth state
        // setTempAvatar(null);

        // Refresh posts to update avatar in feed
        await refreshPosts();

        // Emit events to refresh all screens
        DeviceEventEmitter.emit('infliq-posts-updated');
        DeviceEventEmitter.emit('infliq-reels-updated');
        DeviceEventEmitter.emit('infliq-fliqs-updated');
        DeviceEventEmitter.emit('user-avatar-updated', { avatarUrl, userId: user?.id });

      } catch (error: any) {
        console.error('Error updating avatar:', error);
        setTempAvatar(null); // Reset on error
        const errorMessage = error?.message || 'Failed to update profile photo. Please try again.';
        Alert.alert('Error', errorMessage);
      } finally {
        setIsLoading(false);
      }
    }
  };

  // Handle opening image viewer
  const openImageViewer = (index: number) => {
    console.log('📱 Opening image viewer for index:', index, 'Total posts:', userPosts.length);
    console.log('📱 Post at index:', userPosts[index]);
    setSelectedImageIndex(index);
    setIsImageViewerVisible(true);
  };

  // Close image viewer
  const closeImageViewer = () => {
    setIsImageViewerVisible(false);
    setSelectedImageIndex(null);
  };

  // Save profile changes
  const saveProfile = async () => {
    if (!editName.trim()) {
      Alert.alert('Error', 'Name is required.');
      return;
    }

    if (!editUsername.trim()) {
      Alert.alert('Error', 'Username is required.');
      return;
    }

    // Check if username contains spaces or special characters
    const usernameRegex = /^[a-zA-Z0-9_]+$/;
    if (!usernameRegex.test(editUsername)) {
      Alert.alert('Error', 'Username can only contain letters, numbers, and underscores.');
      return;
    }

    setIsLoading(true);
    try {
      const profileData = {
        name: editName.trim(),
        username: editUsername.trim().toLowerCase(),
        bio: editBio.trim(),
        website: editWebsite.trim(),
      };

      // Update profile on server
      const response = await userAPI.updateProfile(profileData);

      // Update user data in auth context
      if (updateUser && user && user.id) {
        const updatedUser = {
          ...user,
          id: user.id,
          name: profileData.name,
          username: profileData.username,
          bio: profileData.bio,
          website: profileData.website,
        };
        await updateUser(updatedUser);
      }

      // Update AsyncStorage
      const userData = await AsyncStorage.getItem('user_data');
      if (userData) {
        const parsedUser = JSON.parse(userData);
        Object.assign(parsedUser, profileData);
        await AsyncStorage.setItem('user_data', JSON.stringify(parsedUser));
      }

      // CRITICAL: Update ALL existing posts with new name/username
      try {
        const updatedUserInfo = {
          name: profileData.name,
          username: profileData.username,
          avatar: user?.avatar, // Keep existing avatar
        };

        // Update local_posts
        const localPosts = await AsyncStorage.getItem('local_posts');
        if (localPosts) {
          const posts = JSON.parse(localPosts);
          const updatedPosts = posts.map((post: any) => {
            if (post.user?.id === user?.id) {
              return {
                ...post,
                user: {
                  ...post.user,
                  ...updatedUserInfo
                }
              };
            }
            return post;
          });
          await AsyncStorage.setItem('local_posts', JSON.stringify(updatedPosts));
          console.log('✅ Updated name/username in local_posts');
        }

        // Update local_fliqs
        const localFliqs = await AsyncStorage.getItem('local_fliqs');
        if (localFliqs) {
          const fliqs = JSON.parse(localFliqs);
          const updatedFliqs = fliqs.map((fliq: any) => {
            if (fliq.user?.id === user?.id) {
              return {
                ...fliq,
                user: {
                  ...fliq.user,
                  ...updatedUserInfo
                }
              };
            }
            return fliq;
          });
          await AsyncStorage.setItem('local_fliqs', JSON.stringify(updatedFliqs));
          console.log('✅ Updated name/username in local_fliqs');
        }

        // Update local_map_feed_posts
        const localMapPosts = await AsyncStorage.getItem('local_map_feed_posts');
        if (localMapPosts) {
          const mapPosts = JSON.parse(localMapPosts);
          const updatedMapPosts = mapPosts.map((post: any) => {
            if (post.user?.id === user?.id) {
              return {
                ...post,
                user: {
                  ...post.user,
                  ...updatedUserInfo
                }
              };
            }
            return post;
          });
          await AsyncStorage.setItem('local_map_feed_posts', JSON.stringify(updatedMapPosts));
          console.log('✅ Updated name/username in local_map_feed_posts');
        }
      } catch (updateError) {
        console.error('Error updating posts with new profile info:', updateError);
      }

      editSheetRef.current?.dismiss();
      Alert.alert('Success', 'Profile updated successfully!');

      // Refresh posts to update user info in feed
      await refreshPosts();

      // Emit events to refresh all screens
      DeviceEventEmitter.emit('infliq-posts-updated');
      DeviceEventEmitter.emit('infliq-reels-updated');
      DeviceEventEmitter.emit('infliq-fliqs-updated');
      DeviceEventEmitter.emit('user-profile-updated');
      DeviceEventEmitter.emit('user-avatar-updated', {
        avatarUrl: user?.avatar,
        userId: user?.id,
        name: profileData.name,
        username: profileData.username
      });

    } catch (error: any) {
      console.error('Error updating profile:', error);
      const errorMessage = error.message || 'Failed to update profile. Please try again.';

      if (errorMessage.includes('username') && errorMessage.includes('already')) {
        Alert.alert('Error', 'This username is already taken. Please choose a different one.');
      } else {
        Alert.alert('Error', errorMessage);
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Save settings
  const saveSettings = async () => {
    // Validation
    if (!editName.trim()) {
      Alert.alert('Error', 'Name is required.');
      return;
    }

    if (!editUsername.trim()) {
      Alert.alert('Error', 'Username is required.');
      return;
    }

    if (!editEmail.trim()) {
      Alert.alert('Error', 'Email is required.');
      return;
    }

    // Check if username contains spaces or special characters
    const usernameRegex = /^[a-zA-Z0-9_]+$/;
    if (!usernameRegex.test(editUsername)) {
      Alert.alert('Error', 'Username can only contain letters, numbers, and underscores.');
      return;
    }

    // Check email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(editEmail)) {
      Alert.alert('Error', 'Please enter a valid email address.');
      return;
    }

    // Check phone number format if provided
    if (editPhoneNumber.trim() && !/^[\+]?[1-9][\d]{0,15}$/.test(editPhoneNumber.replace(/\s/g, ''))) {
      Alert.alert('Error', 'Please enter a valid phone number.');
      return;
    }

    // Check date of birth format if provided
    if (editDateOfBirth.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(editDateOfBirth)) {
      Alert.alert('Error', 'Please enter date of birth in YYYY-MM-DD format.');
      return;
    }

    setIsLoading(true);
    try {
      const settingsData = {
        // Basic profile
        name: editName.trim(),
        username: editUsername.trim().toLowerCase(),
        bio: editBio.trim(),
        website: editWebsite.trim(),
        // Personal Information
        email: editEmail.trim(),
        phoneNumber: editPhoneNumber.trim(),
        dateOfBirth: editDateOfBirth.trim(),
        gender: editGender,
        nationality: editNationality.trim(),
        occupation: editOccupation.trim(),
        education: editEducation.trim(),
        relationshipStatus: editRelationshipStatus,
        // Privacy Settings
        isPrivate: isPrivateAccount,
        showEmail,
        showPhoneNumber,
        showDateOfBirth,
        showLocation,
        // Notification Settings
        pushNotifications,
        emailNotifications,
        smsNotifications,
        // Account Settings
        twoFactorEnabled,
      };

      // Update settings on server
      await userAPI.updateProfile(settingsData);

      // Update user data in auth context
      if (updateUser && user && user.id) {
        const updatedUser = {
          ...user,
          id: user.id,
          ...settingsData,
        };
        await updateUser(updatedUser);
      }

      // Update AsyncStorage
      const userData = await AsyncStorage.getItem('user_data');
      if (userData) {
        const parsedUser = JSON.parse(userData);
        Object.assign(parsedUser, settingsData);
        await AsyncStorage.setItem('user_data', JSON.stringify(parsedUser));
      }

      // CRITICAL: Update ALL existing posts with new name/username/avatar
      try {
        const updatedUserInfo = {
          name: editName.trim() || user?.name,
          username: editUsername.trim().toLowerCase() || user?.username,
          avatar: user?.avatar || '', // Keep current avatar
        };

        // ALWAYS update posts to ensure consistency (even if values are the same)
        // Update local_posts
        const localPosts = await AsyncStorage.getItem('local_posts');
        if (localPosts) {
          const posts = JSON.parse(localPosts);
          const updatedPosts = posts.map((post: any) => {
            if (post.user?.id === user?.id) {
              return {
                ...post,
                user: {
                  ...post.user,
                  name: updatedUserInfo.name,
                  username: updatedUserInfo.username,
                  avatar: updatedUserInfo.avatar,
                }
              };
            }
            return post;
          });
          await AsyncStorage.setItem('local_posts', JSON.stringify(updatedPosts));
          console.log('✅ Updated user info in local_posts (from settings)');
        }

        // Update local_fliqs
        const localFliqs = await AsyncStorage.getItem('local_fliqs');
        if (localFliqs) {
          const fliqs = JSON.parse(localFliqs);
          const updatedFliqs = fliqs.map((fliq: any) => {
            if (fliq.user?.id === user?.id) {
              return {
                ...fliq,
                user: {
                  ...fliq.user,
                  name: updatedUserInfo.name,
                  username: updatedUserInfo.username,
                  avatar: updatedUserInfo.avatar,
                }
              };
            }
            return fliq;
          });
          await AsyncStorage.setItem('local_fliqs', JSON.stringify(updatedFliqs));
          console.log('✅ Updated user info in local_fliqs (from settings)');
        }

        // Update local_map_feed_posts
        const localMapPosts = await AsyncStorage.getItem('local_map_feed_posts');
        if (localMapPosts) {
          const mapPosts = JSON.parse(localMapPosts);
          const updatedMapPosts = mapPosts.map((post: any) => {
            if (post.user?.id === user?.id) {
              return {
                ...post,
                user: {
                  ...post.user,
                  name: updatedUserInfo.name,
                  username: updatedUserInfo.username,
                  avatar: updatedUserInfo.avatar,
                }
              };
            }
            return post;
          });
          await AsyncStorage.setItem('local_map_feed_posts', JSON.stringify(updatedMapPosts));
          console.log('✅ Updated user info in local_map_feed_posts (from settings)');
        }
      } catch (updateError) {
        console.error('Error updating posts with new settings:', updateError);
      }

      settingsSheetRef.current?.dismiss();
      Alert.alert('Success', 'Settings updated successfully!');

      // Emit events to refresh all screens
      DeviceEventEmitter.emit('infliq-posts-updated');
      DeviceEventEmitter.emit('infliq-reels-updated');
      DeviceEventEmitter.emit('infliq-fliqs-updated');
      DeviceEventEmitter.emit('user-profile-updated');

    } catch (error: any) {
      console.error('Error updating settings:', error);
      Alert.alert('Error', error.message || 'Failed to update settings. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Password change functionality
  const changePassword = async () => {
    if (!currentPassword.trim()) {
      Alert.alert('Error', 'Current password is required.');
      return;
    }

    if (!newPassword.trim()) {
      Alert.alert('Error', 'New password is required.');
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert('Error', 'New password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert('Error', 'New passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      // Call API to change password
      await userAPI.changePassword({
        currentPassword: currentPassword.trim(),
        newPassword: newPassword.trim()
      });

      Alert.alert('Success', 'Password changed successfully!');
      setShowPasswordModal(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');

    } catch (error: any) {
      console.error('Error changing password:', error);
      Alert.alert('Error', error.message || 'Failed to change password. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Email change functionality
  const changeEmail = async () => {
    if (!newEmail.trim()) {
      Alert.alert('Error', 'New email is required.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newEmail)) {
      Alert.alert('Error', 'Please enter a valid email address.');
      return;
    }

    setIsLoading(true);
    try {
      // Send verification email
      await userAPI.sendEmailVerification(newEmail.trim());

      setShowEmailVerification(true);
      Alert.alert('Verification Sent', 'Please check your email for verification code.');

    } catch (error: any) {
      console.error('Error sending email verification:', error);
      Alert.alert('Error', error.message || 'Failed to send verification email. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Verify email change
  const verifyEmailChange = async () => {
    if (!emailVerificationCode.trim()) {
      Alert.alert('Error', 'Verification code is required.');
      return;
    }

    setIsLoading(true);
    try {
      await userAPI.verifyEmailChange({
        newEmail: newEmail.trim(),
        verificationCode: emailVerificationCode.trim()
      });

      // Update user data
      if (updateUser && user && user.id) {
        const updatedUser = {
          ...user,
          id: user.id,
          email: newEmail.trim(),
        };
        await updateUser(updatedUser);
      }

      // Update AsyncStorage
      const userData = await AsyncStorage.getItem('user_data');
      if (userData) {
        const parsedUser = JSON.parse(userData);
        parsedUser.email = newEmail.trim();
        await AsyncStorage.setItem('user_data', JSON.stringify(parsedUser));
      }

      Alert.alert('Success', 'Email changed successfully!');
      setShowEmailModal(false);
      setNewEmail('');
      setEmailVerificationCode('');
      setShowEmailVerification(false);

    } catch (error: any) {
      console.error('Error verifying email change:', error);
      Alert.alert('Error', error.message || 'Failed to verify email change. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Phone change functionality
  const changePhoneNumber = async () => {
    if (!newPhoneNumber.trim()) {
      Alert.alert('Error', 'New phone number is required.');
      return;
    }

    if (!/^[\+]?[1-9][\d]{0,15}$/.test(newPhoneNumber.replace(/\s/g, ''))) {
      Alert.alert('Error', 'Please enter a valid phone number.');
      return;
    }

    setIsLoading(true);
    try {
      // Send verification SMS
      await userAPI.sendPhoneVerification(newPhoneNumber.trim());

      setShowPhoneVerification(true);
      Alert.alert('Verification Sent', 'Please check your phone for verification code.');

    } catch (error: any) {
      console.error('Error sending phone verification:', error);
      Alert.alert('Error', error.message || 'Failed to send verification SMS. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Verify phone change
  const verifyPhoneChange = async () => {
    if (!phoneVerificationCode.trim()) {
      Alert.alert('Error', 'Verification code is required.');
      return;
    }

    setIsLoading(true);
    try {
      await userAPI.verifyPhoneChange({
        newPhoneNumber: newPhoneNumber.trim(),
        verificationCode: phoneVerificationCode.trim()
      });

      // Update user data
      if (updateUser && user && user.id) {
        const updatedUser = {
          ...user,
          id: user.id,
          phoneNumber: newPhoneNumber.trim(),
        };
        await updateUser(updatedUser);
      }

      // Update AsyncStorage
      const userData = await AsyncStorage.getItem('user_data');
      if (userData) {
        const parsedUser = JSON.parse(userData);
        parsedUser.phoneNumber = newPhoneNumber.trim();
        await AsyncStorage.setItem('user_data', JSON.stringify(parsedUser));
      }

      Alert.alert('Success', 'Phone number changed successfully!');
      setShowPhoneModal(false);
      setNewPhoneNumber('');
      setPhoneVerificationCode('');
      setShowPhoneVerification(false);

    } catch (error: any) {
      console.error('Error verifying phone change:', error);
      Alert.alert('Error', error.message || 'Failed to verify phone change. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Forgot password functionality
  const sendForgotPasswordEmail = async () => {
    if (!forgotPasswordEmail.trim()) {
      Alert.alert('Error', 'Email address is required.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(forgotPasswordEmail)) {
      Alert.alert('Error', 'Please enter a valid email address.');
      return;
    }

    setIsLoading(true);
    try {
      await userAPI.sendForgotPasswordEmail(forgotPasswordEmail.trim());

      setShowForgotPasswordStep('code');
      Alert.alert('Verification Sent', 'Please check your email for the reset code.');

    } catch (error: any) {
      console.error('Error sending forgot password email:', error);
      Alert.alert('Error', error.message || 'Failed to send reset email. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Verify forgot password code
  const verifyForgotPasswordCode = async () => {
    if (!forgotPasswordCode.trim()) {
      Alert.alert('Error', 'Verification code is required.');
      return;
    }

    setIsLoading(true);
    try {
      await userAPI.verifyForgotPasswordCode({
        email: forgotPasswordEmail.trim(),
        code: forgotPasswordCode.trim()
      });

      setShowForgotPasswordStep('password');
      Alert.alert('Code Verified', 'Please enter your new password.');

    } catch (error: any) {
      console.error('Error verifying forgot password code:', error);
      Alert.alert('Error', error.message || 'Invalid verification code. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Reset password
  const resetPassword = async () => {
    if (!newPasswordReset.trim()) {
      Alert.alert('Error', 'New password is required.');
      return;
    }

    if (newPasswordReset.length < 6) {
      Alert.alert('Error', 'New password must be at least 6 characters long.');
      return;
    }

    if (newPasswordReset !== confirmPasswordReset) {
      Alert.alert('Error', 'Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      await userAPI.resetPassword({
        email: forgotPasswordEmail.trim(),
        code: forgotPasswordCode.trim(),
        newPassword: newPasswordReset.trim()
      });

      Alert.alert('Success', 'Password reset successfully! You can now login with your new password.');
      setShowForgotPasswordModal(false);
      setForgotPasswordEmail('');
      setForgotPasswordCode('');
      setNewPasswordReset('');
      setConfirmPasswordReset('');
      setShowForgotPasswordStep('email');

    } catch (error: any) {
      console.error('Error resetting password:', error);
      Alert.alert('Error', error.message || 'Failed to reset password. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.5}
        pressBehavior="close"
      />
    ),
    []
  );

  // Render post grid item
  const renderPostItem = ({ item, index }: { item: any; index: number }) => {
    // Get the image URL from the post
    let imageSource = '';

    console.log('📱 Profile renderPostItem:', item.id, 'Type:', item.type, 'isReel:', item.isReel);
    console.log('📱 Media type check:', item.content?.media?.[0]?.type);
    console.log('📱 Is video?', (item.type === 'video' || item.isVideo || item.isReel || item.content?.media?.[0]?.type === 'video'));

    if (item.content?.media && Array.isArray(item.content.media) && item.content.media[0]) {
      // Backend post format
      const mediaItem = item.content.media[0];
      if (typeof mediaItem === 'string') {
        // Handle local file URLs vs remote URLs
        imageSource = mediaItem.startsWith('file://') ? mediaItem : getImageUrl(mediaItem);
      } else if (mediaItem.url) {
        // Handle local file URLs vs remote URLs
        imageSource = mediaItem.url.startsWith('file://') ? mediaItem.url : getImageUrl(mediaItem.url);
      }
    } else if (item.media) {
      // Direct media URL
      if (typeof item.media === 'string') {
        imageSource = item.media.startsWith('file://') ? item.media : getImageUrl(item.media);
      } else {
        imageSource = item.media;
      }
    } else if (item.image) {
      // Image field
      imageSource = item.image.startsWith('file://') ? item.image : getImageUrl(item.image);
    }

    console.log('📱 Profile imageSource for', item.id, ':', imageSource);

    const rawUri = Array.isArray(imageSource)
      ? imageSource[0]?.url || imageSource[0]
      : typeof imageSource === 'object' && imageSource !== null
      ? (imageSource as any).url
      : imageSource;
    const finalImageUri = typeof rawUri === 'string' && rawUri.startsWith('/') ? `https://infliq-backend-goexperts.onrender.com${rawUri}` : rawUri;

    if (!finalImageUri || typeof finalImageUri !== 'string') {
      return null; // Don't render if no image
    }

    return (
      <Pressable
        style={styles.gridItem}
        onPress={() => {
          const realIndex = userPosts.findIndex((p) => p.id === item.id);
          openImageViewer(realIndex >= 0 ? realIndex : index);
        }}
      >
        {(item.type === 'video' || item.isVideo || item.isReel ||
          item.content?.media?.[0]?.type === 'video' ||
          imageSource.includes('.mp4') || imageSource.includes('.mov') ||
          imageSource.includes('video')) ? (
          <View style={[styles.gridImage, { backgroundColor: '#111' }]}>
            {posterFor(imageSource) ? (
              <Image source={{ uri: posterFor(imageSource) }} style={styles.gridImage} contentFit="cover" />
            ) : null}
          </View>
        ) : (
          <Image
            source={{ uri: finalImageUri }}
            style={styles.gridImage}
            contentFit="cover"
          />
        )}
        {(item.type === 'video' || item.isVideo || item.isReel ||
          item.content?.media?.[0]?.type === 'video' ||
          imageSource.includes('.mp4') || imageSource.includes('.mov') ||
          imageSource.includes('video')) && (
            <View style={styles.videoIcon}>
              <Video size={16} color="#fff" />
            </View>
          )}
        {item.isCarousel && (
          <View style={styles.carouselIcon}>
            <View style={styles.carouselDots}>
              <View style={styles.carouselDot} />
              <View style={styles.carouselDot} />
            </View>
          </View>
        )}
      </Pressable>
    );
  };

  // Render empty state
  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <View style={styles.emptyIconContainer}>
        <Camera size={80} color="#dbdbdb" strokeWidth={1} />
      </View>
      <Text style={styles.emptyTitle}>No Posts Yet</Text>
      <Text style={styles.emptySubtitle}>When you share photos and videos, they'll appear on your profile.</Text>
      <Pressable
        style={styles.shareFirstPhotoButton}
        onPress={() => router.push('/(tabs)/create')}
      >
        <Text style={styles.shareFirstPhotoText}>Share your first photo</Text>
      </Pressable>
    </View>
  );

  // Render highlights section
  const renderHighlights = () => (
    <View style={styles.highlightsContainer}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.highlightsContent}>
        {/* New highlight */}
        <Pressable
          style={styles.highlightItem}
          onPress={() => router.push('/(tabs)/create' as any)}
        >
          <View style={styles.newHighlightCircle}>
            <Plus size={24} color="#dbdbdb" />
          </View>
          <Text style={styles.highlightText}>New</Text>
        </Pressable>
      </ScrollView>
    </View>
  );

  // Format numbers for display
  const formatNumber = (num: number): string => {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + 'M';
    } else if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
  };

  if (authLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#0095f6" />
          <Text style={styles.loadingText}>Loading profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <User size={48} color="#000" />
          <Text style={styles.guestTitle}>Your profile</Text>
          <Text style={styles.guestCopy}>Sign in to view your profile, posts, and settings.</Text>
          <Pressable style={styles.guestButton} onPress={() => router.push('/login')}>
            <Text style={styles.guestButtonText}>Log in</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <BottomSheetModalProvider>
        <SafeAreaView style={styles.container} edges={['top']}>
          <StatusBar barStyle="dark-content" />

          {/* Header */}
          <View style={[styles.header, { backgroundColor: '#F4F4F5', paddingVertical: 14, paddingHorizontal: 18 }]}>
            <Pressable
              style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#E4E4E7', alignItems: 'center', justifyContent: 'center', position: 'relative' }}
              onPress={() => router.push('/notifications' as any)}
              accessibilityLabel="Notifications"
            >
              <Bell size={20} color="#111827" />
              <View style={{ position: 'absolute', top: 9, right: 10, width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#EF4444' }} />
            </Pressable>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Lock size={14} color="#000" style={{ opacity: isPrivateAccount ? 1 : 0 }} />
              <Text style={styles.username}>{user.username}</Text>
              {user.isVerified && <Check size={15} color="#5F03FF" />}
              <ChevronDown size={16} color="#111827" />
            </View>
            <Pressable
              style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#E4E4E7', alignItems: 'center', justifyContent: 'center' }}
              onPress={() => router.push('/account-settings' as any)}
              accessibilityLabel="Account Settings Menu"
            >
              <Text style={{ fontSize: 18, fontWeight: '700', color: '#111827' }}>≡</Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
            showsVerticalScrollIndicator={false}
          >
            {/* Profile Info Section */}
            <View style={styles.profileSection}>
              {/* Profile Picture and Stats Row */}
              <View style={styles.profileTopRow}>
                <Pressable onPress={handleImagePicker} style={[styles.avatarContainer, { padding: 3, borderRadius: 46, borderWidth: 2.5, borderColor: '#5F03FF' }]}>
                  {tempAvatar || user.avatar ? (
                    <Image
                      source={{
                        uri: tempAvatar || (user.avatar?.startsWith('/') ? `https://infliq-backend-goexperts.onrender.com${user.avatar}` : user.avatar)
                      }}
                      style={styles.avatar}
                      contentFit="cover"
                    />
                  ) : (
                    <View style={[styles.avatar, styles.avatarPlaceholder]}>
                      <User size={40} color="#ccc" />
                    </View>
                  )}
                  {isLoading && (
                    <View style={styles.avatarLoading}>
                      <ActivityIndicator size="small" color="#0095f6" />
                    </View>
                  )}
                </Pressable>

                <View style={styles.statsRow}>
                  <Pressable style={styles.statItem} onPress={() => router.push('/following-list' as any)}>
                    <Text style={styles.statNumber}>{formatNumber(userStats.following)}</Text>
                    <Text style={styles.statLabel}>Following</Text>
                  </Pressable>
                  <Pressable style={styles.statItem} onPress={() => setShowFollowersList(true)}>
                    <Text style={styles.statNumber}>{formatNumber(userStats.followers)}</Text>
                    <Text style={styles.statLabel}>Followers</Text>
                  </Pressable>
                  <View style={styles.statItem}>
                    <Text style={styles.statNumber}>{userStats.posts}</Text>
                    <Text style={styles.statLabel}>Posts</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statNumber}>
                      {userPosts.filter((p) => p.type === 'video' || p.isVideo || p.isReel || JSON.stringify(p.media || '').includes('"type":"video"')).length}
                    </Text>
                    <Text style={styles.statLabel}>Shorts</Text>
                  </View>
                </View>
              </View>

              {/* Name and Bio */}
              <View style={styles.bioSection}>
                <Text style={styles.displayName}>{user.name}</Text>
                {user.bio && <Text style={styles.bio}>{user.bio}</Text>}

                {/* Personal Information Display */}
                <View style={styles.personalInfoContainer}>
                  {user.showEmail && user.email && (
                    <View style={styles.personalInfoItem}>
                      <Mail size={14} color="#666" />
                      <Text style={styles.personalInfoText}>{user.email}</Text>
                    </View>
                  )}

                  {user.showPhoneNumber && user.phoneNumber && (
                    <View style={styles.personalInfoItem}>
                      <Phone size={14} color="#666" />
                      <Text style={styles.personalInfoText}>{user.phoneNumber}</Text>
                    </View>
                  )}

                  {user.showDateOfBirth && user.dateOfBirth && (
                    <View style={styles.personalInfoItem}>
                      <Calendar size={14} color="#666" />
                      <Text style={styles.personalInfoText}>
                        {(() => {
                          const birthDate = new Date(user.dateOfBirth);
                          const today = new Date();
                          const age = today.getFullYear() - birthDate.getFullYear();
                          const monthDiff = today.getMonth() - birthDate.getMonth();
                          if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
                            return `${age - 1} years old`;
                          }
                          return `${age} years old`;
                        })()}
                      </Text>
                    </View>
                  )}

                  {user.showLocation && user.location && (
                    <View style={styles.personalInfoItem}>
                      <MapPin size={14} color="#666" />
                      <Text style={styles.personalInfoText}>{user.location}</Text>
                    </View>
                  )}

                  {user.occupation && (
                    <View style={styles.personalInfoItem}>
                      <User size={14} color="#666" />
                      <Text style={styles.personalInfoText}>{user.occupation}</Text>
                    </View>
                  )}

                  {user.education && (
                    <View style={styles.personalInfoItem}>
                      <Bookmark size={14} color="#666" />
                      <Text style={styles.personalInfoText}>{user.education}</Text>
                    </View>
                  )}
                </View>

                {user.email ? (
                  <Text style={[styles.website, { color: '#5F03FF' }]}>{user.email}</Text>
                ) : user.website ? (
                  <Text style={[styles.website, { color: '#5F03FF' }]}>{user.website}</Text>
                ) : null}
              </View>

              {/* Action Buttons */}
              <View style={[styles.actionButtonsContainer, { gap: 12 }]}>
                <Pressable
                  style={[styles.editProfileButton, { backgroundColor: '#EFEFEF', borderRadius: 22, paddingVertical: 11 }]}
                  onPress={() => setShowEditProfileModal(true)}
                >
                  <Text style={[styles.editProfileText, { fontWeight: '600' }]}>Edit Profile</Text>
                </Pressable>
                <Pressable
                  style={[styles.shareProfileButton, { backgroundColor: '#1F1F1F', borderRadius: 22, paddingVertical: 11 }]}
                  onPress={() => {
                    if (user?.email) {
                      Linking.openURL(`mailto:${user.email}`).catch(() => {
                        Alert.alert('Contact', user.email);
                      });
                    } else {
                      Alert.alert('Contact', `@${user?.username || 'user'}`);
                    }
                  }}
                >
                  <Text style={[styles.shareProfileText, { color: '#FFFFFF', fontWeight: '600' }]}>Contact</Text>
                </Pressable>
              </View>
            </View>

            {/* Highlights */}
            {renderHighlights()}

            {/* 5 Icon Tabs */}
            <View style={styles.tabsContainer}>
              <Pressable
                style={[styles.tab, activeTab === 'grid' && styles.activeTab]}
                onPress={() => setActiveTab('grid')}
              >
                <Grid size={22} color={activeTab === 'grid' ? '#5F03FF' : '#6B7280'} />
              </Pressable>
              <Pressable
                style={[styles.tab, activeTab === 'shorts' && styles.activeTab]}
                onPress={() => setActiveTab('shorts')}
              >
                <Play size={22} color={activeTab === 'shorts' ? '#5F03FF' : '#6B7280'} />
              </Pressable>
              <Pressable
                style={[styles.tab, activeTab === 'saved' && styles.activeTab]}
                onPress={() => setActiveTab('saved')}
              >
                <Bookmark size={22} color={activeTab === 'saved' ? '#5F03FF' : '#6B7280'} />
              </Pressable>
              <Pressable
                style={[styles.tab, activeTab === 'liked' && styles.activeTab]}
                onPress={() => setActiveTab('liked')}
              >
                <Heart size={22} color={activeTab === 'liked' ? '#5F03FF' : '#6B7280'} />
              </Pressable>
              <Pressable
                style={[styles.tab, activeTab === 'tagged' && styles.activeTab]}
                onPress={() => setActiveTab('tagged')}
              >
                <UserPlus size={22} color={activeTab === 'tagged' ? '#5F03FF' : '#6B7280'} />
              </Pressable>
            </View>

            {/* Content */}
            <View style={styles.contentContainer}>
              {activeTab === 'grid' ? (() => {
                const imagePosts = userPosts.filter((p) => {
                  const mediaStr = JSON.stringify(p.media || p.content?.media || p.image || '');
                  return !(p.type === 'video' || p.isVideo || p.isReel || mediaStr.includes('"type":"video"') || mediaStr.includes('.mp4') || mediaStr.includes('.mov'));
                });
                return imagePosts.length > 0 ? (
                  <View style={styles.gridWrapper}>
                    {imagePosts.map((item, index) => <View key={item.id}>{renderPostItem({ item, index })}</View>)}
                  </View>
                ) : (
                  renderEmptyState()
                );
              })() : activeTab === 'shorts' ? (() => {
                const videoPosts = userPosts.filter((p) => {
                  const mediaStr = JSON.stringify(p.media || p.content?.media || p.image || '');
                  return p.type === 'video' || p.isVideo || p.isReel || mediaStr.includes('"type":"video"') || mediaStr.includes('.mp4') || mediaStr.includes('.mov');
                });
                return videoPosts.length > 0 ? (
                  <FlatList
                    data={videoPosts}
                    renderItem={renderPostItem}
                    keyExtractor={(item, idx) => `${item.id || idx}-video`}
                    numColumns={2}
                    columnWrapperStyle={{ gap: 12, marginBottom: 12 }}
                    scrollEnabled={false}
                    contentContainerStyle={styles.gridContainer}
                  />
                ) : (
                  <View style={styles.taggedEmptyState}>
                    <View style={styles.taggedIcon}>
                      <Play size={80} color="#dbdbdb" strokeWidth={1} />
                    </View>
                    <Text style={styles.taggedTitle}>Your Shorts</Text>
                    <Text style={styles.taggedSubtitle}>Your short-form videos will appear here.</Text>
                  </View>
                );
              })() : activeTab === 'saved' ? (() => {
                const savedPosts = (posts || []).filter((p: any) => p.saved || p.isSaved || p.isBookmarked);
                return savedPosts.length > 0 ? (
                  <FlatList
                    data={savedPosts}
                    renderItem={renderPostItem}
                    keyExtractor={(item, idx) => `${item.id || idx}-saved`}
                    numColumns={2}
                    columnWrapperStyle={{ gap: 12, marginBottom: 12 }}
                    scrollEnabled={false}
                    contentContainerStyle={styles.gridContainer}
                  />
                ) : (
                  <View style={styles.taggedEmptyState}>
                    <View style={styles.taggedIcon}>
                      <Bookmark size={80} color="#dbdbdb" strokeWidth={1} />
                    </View>
                    <Text style={styles.taggedTitle}>Saved Posts</Text>
                    <Text style={styles.taggedSubtitle}>Posts you've saved will appear here.</Text>
                  </View>
                );
              })() : activeTab === 'liked' ? (() => {
                const likedPosts = (posts || []).filter((p: any) => p.liked || p.isLiked);
                return likedPosts.length > 0 ? (
                  <View style={styles.gridWrapper}>
                    {likedPosts.map((item: any, index: number) => <View key={`${item.id}-liked`}>{renderPostItem({ item, index })}</View>)}
                  </View>
                ) : (
                  <View style={styles.taggedEmptyState}>
                    <View style={styles.taggedIcon}>
                      <Heart size={80} color="#dbdbdb" strokeWidth={1} />
                    </View>
                    <Text style={styles.taggedTitle}>Liked Posts</Text>
                    <Text style={styles.taggedSubtitle}>Posts you've liked will appear here.</Text>
                  </View>
                );
              })() : activeTab === 'tagged' ? (
                <View style={styles.taggedEmptyState}>
                  <View style={styles.taggedIcon}>
                    <UserPlus size={80} color="#dbdbdb" strokeWidth={1} />
                  </View>
                  <Text style={styles.taggedTitle}>Tagged Posts</Text>
                  <Text style={styles.taggedSubtitle}>Photos and videos you're tagged in will appear here.</Text>
                </View>
              ) : null}
            </View>
          </ScrollView>

          {/* Edit Profile Bottom Sheet */}
          <BottomSheetModal
            ref={editSheetRef}
            snapPoints={editSnapPoints}
            enableDynamicSizing={false}
            backdropComponent={renderBackdrop}
            handleIndicatorStyle={{ backgroundColor: '#dbdbdb' }}
            enablePanDownToClose={true}
            keyboardBehavior="interactive"
            keyboardBlurBehavior="restore"
            android_keyboardInputMode="adjustResize"
          >
            <BottomSheetView style={styles.bottomSheetContent}>
              <View style={styles.bottomSheetHeader}>
                <Pressable onPress={() => editSheetRef.current?.dismiss()}>
                  <X size={24} color="#000" />
                </Pressable>
                <Text style={styles.bottomSheetTitle}>Edit profile</Text>
                <Pressable
                  onPress={saveProfile}
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <ActivityIndicator size="small" color="#0095f6" />
                  ) : (
                    <Text style={styles.doneButton}>Done</Text>
                  )}
                </Pressable>
              </View>

              <BottomSheetScrollView
                style={styles.editForm}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.editFormContent}
              >
                <View style={styles.editAvatarSection}>
                  <Image
                    source={{
                      uri: tempAvatar || user.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=150'
                    }}
                    style={styles.editAvatar}
                    contentFit="cover"
                  />
                  <Pressable onPress={handleImagePicker} disabled={isLoading}>
                    <Text style={[styles.changePhotoText, isLoading && styles.disabledText]}>
                      {isLoading ? 'Uploading...' : 'Change profile photo'}
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Name</Text>
                  <TextInput
                    style={styles.input}
                    value={editName}
                    onChangeText={setEditName}
                    placeholder="Name"
                    maxLength={50}
                  />
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Username</Text>
                  <TextInput
                    style={styles.input}
                    value={editUsername}
                    onChangeText={(text) => setEditUsername(text.toLowerCase().replace(/[^a-zA-Z0-9_]/g, ''))}
                    placeholder="Username"
                    autoCapitalize="none"
                    maxLength={30}
                  />
                  <Text style={styles.helperText}>Username can only contain letters, numbers and underscores</Text>
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Bio</Text>
                  <TextInput
                    style={[styles.input, styles.textArea]}
                    value={editBio}
                    onChangeText={setEditBio}
                    placeholder="Bio"
                    multiline
                    numberOfLines={4}
                    textAlignVertical="top"
                    maxLength={150}
                  />
                  <Text style={styles.characterCount}>{editBio.length}/150</Text>
                </View>

                <View style={[styles.formGroup, styles.lastFormGroup]}>
                  <Text style={styles.label}>Website</Text>
                  <TextInput
                    style={styles.input}
                    value={editWebsite}
                    onChangeText={setEditWebsite}
                    placeholder="Website"
                    autoCapitalize="none"
                    keyboardType="url"
                    maxLength={100}
                  />
                </View>
              </BottomSheetScrollView>
            </BottomSheetView>
          </BottomSheetModal>

          {/* Settings Bottom Sheet */}
          <BottomSheetModal
            ref={settingsSheetRef}
            snapPoints={settingsSnapPoints}
            backdropComponent={renderBackdrop}
            handleIndicatorStyle={{ backgroundColor: '#dbdbdb' }}
            enablePanDownToClose={true}
            keyboardBehavior="interactive"
            keyboardBlurBehavior="restore"
            android_keyboardInputMode="adjustResize"
            enableDynamicSizing={false}
            enableHandlePanningGesture={true}
          >
            <View style={styles.settingsContainer}>
              <View style={styles.settingsHeader}>
                <Pressable onPress={() => settingsSheetRef.current?.dismiss()}>
                  <ArrowLeft size={24} color="#000" />
                </Pressable>
                <Text style={styles.settingsTitle}>{t('settings.title')}</Text>
                <View style={{ width: 24 }} />
              </View>

              <ScrollView
                style={styles.settingsScrollView}
                contentContainerStyle={styles.settingsContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                nestedScrollEnabled={true}
                bounces={true}
                scrollEnabled={true}
              >
                {/* ACCOUNT Section */}
                <View style={styles.newSettingsSection}>
                  <Text style={styles.newSectionTitle}>{t('settings.account').toUpperCase()}</Text>

                  <Pressable
                    style={styles.newSettingItem}
                    onPress={() => {
                      Alert.alert('Your Activity', 'View your account activity');
                    }}
                  >
                    <View style={styles.settingItemLeft}>
                      <MoreVertical size={20} color="#000" />
                      <Text style={styles.newSettingText}>{t('settings.yourActivity')}</Text>
                    </View>
                    <ChevronRight size={20} color="#000" />
                  </Pressable>

                  <Pressable
                    style={styles.newSettingItem}
                    onPress={() => {
                      Alert.alert('Privacy and Safety', 'Manage your privacy settings');
                    }}
                  >
                    <View style={styles.settingItemLeft}>
                      <Lock size={20} color="#000" />
                      <Text style={styles.newSettingText}>{t('settings.privacyAndSafety')}</Text>
                    </View>
                    <ChevronRight size={20} color="#000" />
                  </Pressable>

                  <Pressable
                    style={styles.newSettingItem}
                    onPress={() => {
                      Alert.alert('Notification Settings', 'Manage your notifications');
                    }}
                  >
                    <View style={styles.settingItemLeft}>
                      <Bell size={20} color="#000" />
                      <Text style={styles.newSettingText}>{t('settings.notificationSettings')}</Text>
                    </View>
                    <ChevronRight size={20} color="#000" />
                  </Pressable>

                  <Pressable
                    style={styles.newSettingItem}
                    onPress={() => {
                      Alert.alert('Account Management', 'Manage your account');
                    }}
                  >
                    <View style={styles.settingItemLeft}>
                      <Users size={20} color="#000" />
                      <Text style={styles.newSettingText}>{t('settings.accountManagement')}</Text>
                    </View>
                    <ChevronRight size={20} color="#000" />
                  </Pressable>
                </View>

                {/* CHATS Section */}
                <View style={styles.newSettingsSection}>
                  <Text style={styles.newSectionTitle}>{t('settings.chats').toUpperCase()}</Text>

                  <Pressable
                    style={styles.newSettingItem}
                    onPress={() => {
                      Alert.alert('Chats Settings', 'Manage your chat settings');
                    }}
                  >
                    <View style={styles.settingItemLeft}>
                      <HelpCircle size={20} color="#000" />
                      <Text style={styles.newSettingText}>{t('settings.chats')} {t('settings.title')}</Text>
                    </View>
                    <ChevronRight size={20} color="#000" />
                  </Pressable>
                </View>

                {/* SUPPORT Section */}
                <View style={styles.newSettingsSection}>
                  <Text style={styles.newSectionTitle}>{t('settings.support').toUpperCase()}</Text>

                  <Pressable
                    style={styles.newSettingItem}
                    onPress={() => {
                      Alert.alert(t('settings.reportProblem'), t('settings.reportProblem'));
                    }}
                  >
                    <View style={styles.settingItemLeft}>
                      <AlertTriangle size={20} color="#000" />
                      <Text style={styles.newSettingText}>{t('settings.reportProblem')}</Text>
                    </View>
                    <ChevronRight size={20} color="#000" />
                  </Pressable>
                </View>

                {/* INFLIQ VERIFIED Section */}
                <View style={styles.newSettingsSection}>
                  <Pressable
                    style={styles.newSettingItem}
                    onPress={() => setShowVerifiedOptions(!showVerifiedOptions)}
                  >
                    <View style={styles.settingItemLeft}>
                      <Star size={20} color="#000" />
                      <Text style={styles.newSettingText}>Infliq Verified</Text>
                    </View>
                    <ChevronRight
                      size={20}
                      color="#000"
                      style={{ transform: [{ rotate: showVerifiedOptions ? '90deg' : '0deg' }] }}
                    />
                  </Pressable>

                  {showVerifiedOptions && (
                    <>
                      <Pressable
                        style={[styles.newSettingItem, styles.nestedItem]}
                        onPress={() => {
                          Alert.alert(
                            'Blue Badge – Official Public Figure',
                            'For high-profile personalities & major organizations.\nPremium Trust ✓\n\n₹999/month or ₹9999/year',
                            [{ text: 'OK' }]
                          );
                        }}
                      >
                        <View style={styles.verifiedOptionContentNew}>
                          <Text style={styles.newSettingText}>🟦 Blue Badge – Official Public Figure</Text>
                          <Text style={styles.verifiedSubtext}>For high-profile personalities & major organizations. Premium Trust ✓</Text>
                          <Text style={styles.verifiedPriceNew}>₹999/month or ₹9999/year</Text>
                        </View>
                        <ChevronRight size={20} color="#000" />
                      </Pressable>

                      <Pressable
                        style={[styles.newSettingItem, styles.nestedItem]}
                        onPress={() => {
                          Alert.alert(
                            'Purple Badge – Creator Verified',
                            'For influencers, YouTubers, entertainers, models, etc.\nCreator Category ✓\n\n₹999/month or ₹9999/year',
                            [{ text: 'OK' }]
                          );
                        }}
                      >
                        <View style={styles.verifiedOptionContentNew}>
                          <Text style={styles.newSettingText}>🟪 Purple Badge – Creator Verified</Text>
                          <Text style={styles.verifiedSubtext}>For influencers, YouTubers, entertainers, models, etc. Creator Category ✓</Text>
                          <Text style={styles.verifiedPriceNew}>₹999/month or ₹9999/year</Text>
                        </View>
                        <ChevronRight size={20} color="#000" />
                      </Pressable>

                      <Pressable
                        style={[styles.newSettingItem, styles.nestedItem]}
                        onPress={() => {
                          Alert.alert(
                            'Gold Badge – Business Verified',
                            'For brands, shops, services, sellers, SMBs.\nCommerce Category ✓\n\n₹999/month or ₹9999/year',
                            [{ text: 'OK' }]
                          );
                        }}
                      >
                        <View style={styles.verifiedOptionContentNew}>
                          <Text style={styles.newSettingText}>🟨 Gold Badge – Business Verified</Text>
                          <Text style={styles.verifiedSubtext}>For brands, shops, services, sellers, SMBs. Commerce Category ✓</Text>
                          <Text style={styles.verifiedPriceNew}>₹999/month or ₹9999/year</Text>
                        </View>
                        <ChevronRight size={20} color="#000" />
                      </Pressable>
                    </>
                  )}
                </View>

                {/* LANGUAGES Section */}
                <View style={styles.newSettingsSection}>
                  <Pressable
                    style={styles.newSettingItem}
                    onPress={() => setShowLanguages(!showLanguages)}
                  >
                    <View style={styles.settingItemLeft}>
                      <Globe size={20} color="#000" />
                      <Text style={styles.newSettingText}>{t('common.languages')}</Text>
                    </View>
                    <ChevronRight
                      size={20}
                      color="#000"
                      style={{ transform: [{ rotate: showLanguages ? '90deg' : '0deg' }] }}
                    />
                  </Pressable>

                  {showLanguages && (
                    <>
                      {[
                        'English',
                        'Mandarin Chinese',
                        'Hindi',
                        'Spanish',
                        'French',
                        'Arabic',
                        'Bengali',
                        'Portuguese',
                        'Russian',
                        'Urdu',
                        'Indonesian / Malay',
                        'German',
                        'Japanese',
                        'Swahili',
                        'Marathi',
                        'Telugu',
                        'Turkish',
                        'Tamil',
                        'Vietnamese',
                        'Korean',
                        'Thai',
                        'Italian',
                        'Dutch',
                        'Filipino (Tagalog)',
                        'Persian (Farsi)'
                      ].map((language, index) => {
                        const isSelected = LanguageService.getCurrentLanguageName() === language;

                        return (
                          <Pressable
                            key={index}
                            style={[styles.newSettingItem, styles.nestedItem]}
                            onPress={async () => {
                              try {
                                await changeLanguage(language);
                                Alert.alert(t('success.updated'), t('settings.language') + ' ' + t('success.updated'));
                              } catch (error) {
                                Alert.alert(t('common.error'), t('errors.generic'));
                              }
                            }}
                          >
                            <View style={styles.settingItemLeft}>
                              <Globe size={20} color="#000" />
                              <Text style={styles.newSettingText}>{language}</Text>
                            </View>
                            {isSelected && <Check size={20} color="#3B82F6" />}
                            {!isSelected && <ChevronRight size={20} color="#000" />}
                          </Pressable>
                        );
                      })}
                    </>
                  )}
                </View>

                {/* About Section */}
                <View style={styles.newSettingsSection}>
                  <Text style={styles.newSectionTitle}>{t('settings.about').toUpperCase()}</Text>

                  <Pressable
                    style={styles.newSettingItem}
                    onPress={() => {
                      Alert.alert('FAQs', 'Frequently asked questions');
                    }}
                  >
                    <View style={styles.settingItemLeft}>
                      <HelpCircle size={20} color="#000" />
                      <Text style={styles.newSettingText}>FAQs</Text>
                    </View>
                    <ChevronRight size={20} color="#000" />
                  </Pressable>

                  <Pressable
                    style={styles.newSettingItem}
                    onPress={() => {
                      Alert.alert('Privacy Policy', 'View our privacy policy');
                    }}
                  >
                    <View style={styles.settingItemLeft}>
                      <Info size={20} color="#000" />
                      <Text style={styles.newSettingText}>Privacy Policy</Text>
                    </View>
                    <ChevronRight size={20} color="#000" />
                  </Pressable>

                  <Pressable
                    style={styles.newSettingItem}
                    onPress={() => {
                      Alert.alert('Terms & Conditions', 'View terms and conditions');
                    }}
                  >
                    <View style={styles.settingItemLeft}>
                      <Shield size={20} color="#000" />
                      <Text style={styles.newSettingText}>Terms & Conditions</Text>
                    </View>
                    <ChevronRight size={20} color="#000" />
                  </Pressable>

                  <Pressable
                    style={[styles.newSettingItem, styles.logoutItem]}
                    onPress={() => {
                      Alert.alert(
                        'Logout',
                        'Are you sure you want to logout?',
                        [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Logout',
                            style: 'destructive',
                            onPress: async () => {
                              try {
                                setIsLoading(true);
                                const result = await logout();
                                if (result.success) {
                                  router.replace('/(tabs)');
                                } else {
                                  Alert.alert('Logout', 'Logged out successfully');
                                  router.replace('/(tabs)');
                                }
                              } catch (error: any) {
                                console.error('Logout error:', error);
                                router.replace('/(tabs)');
                              } finally {
                                setIsLoading(false);
                              }
                            }
                          }
                        ]
                      );
                    }}
                  >
                    <View style={styles.settingItemLeft}>
                      <LogOut size={20} color="#000" />
                      <Text style={styles.logoutText}>Logout</Text>
                    </View>
                    <ChevronRight size={20} color="#000" />
                  </Pressable>
                </View>
              </ScrollView>
            </View>
          </BottomSheetModal>

          {/* Infliq Verified Modal */}
          <Modal
            visible={showVerifiedModal}
            transparent={true}
            animationType="slide"
            onRequestClose={() => setShowVerifiedModal(false)}
          >
            <View style={styles.verifiedModalContainer}>
              <View style={styles.verifiedModalContent}>
                <View style={styles.verifiedModalHeader}>
                  <Text style={styles.verifiedModalTitle}>Infliq Verified</Text>
                  <Pressable
                    onPress={() => setShowVerifiedModal(false)}
                    style={styles.verifiedModalClose}
                  >
                    <X size={24} color="#000" />
                  </Pressable>
                </View>

                <Text style={styles.verifiedModalSubtitle}>
                  Get verified and show your authenticity to the world
                </Text>

                <ScrollView style={styles.verifiedOptionsList} showsVerticalScrollIndicator={false}>
                  {/* Blue Badge - Celebrities */}
                  <Pressable style={styles.verifiedOption}>
                    <View style={styles.verifiedOptionHeader}>
                      <View style={[styles.verifiedBadgeIcon, { backgroundColor: '#3B82F6' }]}>
                        <Star size={20} color="#fff" />
                      </View>
                      <View style={styles.verifiedOptionInfo}>
                        <Text style={styles.verifiedOptionTitle}>Blue Badge</Text>
                        <Text style={styles.verifiedOptionSubtitle}>Celebrities & Public Figures</Text>
                      </View>
                    </View>
                    <View style={styles.verifiedOptionContent}>
                      <Text style={styles.verifiedOptionDescription}>
                        For actors, politicians, entrepreneurs, and public figures with Wikipedia pages, media coverage, and significant public presence.
                      </Text>
                      <View style={styles.verifiedPricing}>
                        <Text style={styles.verifiedPrice}>$999/month</Text>
                        <Text style={styles.verifiedPriceYear}>$9,999/year</Text>
                      </View>
                    </View>
                  </Pressable>

                  {/* Gold Badge - Business */}
                  <Pressable style={styles.verifiedOption}>
                    <View style={styles.verifiedOptionHeader}>
                      <View style={[styles.verifiedBadgeIcon, { backgroundColor: '#F59E0B' }]}>
                        <Star size={20} color="#fff" />
                      </View>
                      <View style={styles.verifiedOptionInfo}>
                        <Text style={styles.verifiedOptionTitle}>Gold Badge</Text>
                        <Text style={styles.verifiedOptionSubtitle}>Business Pages</Text>
                      </View>
                    </View>
                    <View style={styles.verifiedOptionContent}>
                      <Text style={styles.verifiedOptionDescription}>
                        For businesses with apps in app stores, established companies, brands, and organizations with verified business presence.
                      </Text>
                      <View style={styles.verifiedPricing}>
                        <Text style={styles.verifiedPrice}>$999/month</Text>
                        <Text style={styles.verifiedPriceYear}>$9,999/year</Text>
                      </View>
                    </View>
                  </Pressable>

                  {/* Purple Badge - Influencers */}
                  <Pressable style={styles.verifiedOption}>
                    <View style={styles.verifiedOptionHeader}>
                      <View style={[styles.verifiedBadgeIcon, { backgroundColor: '#8B5CF6' }]}>
                        <Star size={20} color="#fff" />
                      </View>
                      <View style={styles.verifiedOptionInfo}>
                        <Text style={styles.verifiedOptionTitle}>Purple Badge</Text>
                        <Text style={styles.verifiedOptionSubtitle}>Influencers & Creators</Text>
                      </View>
                    </View>
                    <View style={styles.verifiedOptionContent}>
                      <Text style={styles.verifiedOptionDescription}>
                        For YouTubers, content creators, travelers, influencers, and creators with significant following and engagement.
                      </Text>
                      <View style={styles.verifiedPricing}>
                        <Text style={styles.verifiedPrice}>$999/month</Text>
                        <Text style={styles.verifiedPriceYear}>$9,999/year</Text>
                      </View>
                    </View>
                  </Pressable>
                </ScrollView>

                <View style={styles.verifiedModalFooter}>
                  <Pressable
                    style={styles.verifiedApplyButton}
                    onPress={() => {
                      Alert.alert(
                        'Apply for Verification',
                        'Verification applications are currently being reviewed. You will be contacted within 7-10 business days.',
                        [{ text: 'OK', onPress: () => setShowVerifiedModal(false) }]
                      );
                    }}
                  >
                    <Text style={styles.verifiedApplyButtonText}>Apply for Verification</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>

          <Modal
            visible={!!postOptionsItem}
            transparent
            animationType="slide"
            onRequestClose={() => setPostOptionsItem(null)}
          >
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' }}>
              <Pressable style={{ flex: 1 }} onPress={() => setPostOptionsItem(null)} />
              <View style={{ backgroundColor: '#1C1C1E', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24, maxHeight: '85%' }}>
                <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: '#52525B', alignSelf: 'center', marginBottom: 14 }} />
                <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
                  <Pressable
                    style={{ flex: 1, backgroundColor: '#2C2C2E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', gap: 6 }}
                    onPress={async () => {
                      const it = postOptionsItem;
                      setPostOptionsItem(null);
                      if (!it) return;
                      const saved = !(it.isSaved || it.saved);
                      setUserPosts((prev) => prev.map((p) => (p.id === it.id ? { ...p, isSaved: saved, saved } : p)));
                      await fetch(`https://infliq-backend-goexperts.onrender.com/api/posts/${it.id}/save`, { method: 'POST' }).catch(() => {});
                    }}
                  >
                    <Bookmark size={22} color="#FFFFFF" fill={postOptionsItem?.isSaved || postOptionsItem?.saved ? '#FFFFFF' : 'none'} />
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '500' }}>{postOptionsItem?.isSaved || postOptionsItem?.saved ? 'Unsave' : 'Save'}</Text>
                  </Pressable>
                  <Pressable
                    style={{ flex: 1, backgroundColor: '#2C2C2E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', gap: 6 }}
                    onPress={() => { setPostOptionsItem(null); Alert.alert('Remix', 'Remix opened for this post.'); }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 18 }}>🔁</Text>
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '500' }}>Remix</Text>
                  </Pressable>
                  <Pressable
                    style={{ flex: 1, backgroundColor: '#2C2C2E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', gap: 6 }}
                    onPress={() => { setPostOptionsItem(null); Alert.alert('QR code', `Post ID: ${postOptionsItem?.id}`); }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 18 }}>⊞</Text>
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '500' }}>QR code</Text>
                  </Pressable>
                </View>
                <ScrollView showsVerticalScrollIndicator={false}>
                  {[
                    { label: 'Create a cutout sticker', action: () => Alert.alert('Cutout Sticker', 'Sticker editor opened.') },
                    { label: 'Share to Facebook', action: () => Alert.alert('Share', 'Shared to Facebook.') },
                    { label: 'Archive', action: () => { setUserPosts((prev) => prev.filter((p) => p.id !== postOptionsItem?.id)); setImageViewerVisible(false); } },
                    { label: postOptionsItem?.hideLikes ? 'Unhide like count' : 'Hide like count', action: () => setUserPosts((prev) => prev.map((p) => (p.id === postOptionsItem?.id ? { ...p, hideLikes: !p.hideLikes } : p))) },
                    { label: postOptionsItem?.hideShares ? 'Hide share count' : 'Unhide share count', action: () => setUserPosts((prev) => prev.map((p) => (p.id === postOptionsItem?.id ? { ...p, hideShares: !p.hideShares } : p))) },
                    { label: postOptionsItem?.commentsDisabled ? 'Turn on commenting' : 'Turn off commenting', action: () => setUserPosts((prev) => prev.map((p) => (p.id === postOptionsItem?.id ? { ...p, commentsDisabled: !p.commentsDisabled } : p))) },
                    { label: 'Suggested products', action: () => Alert.alert('Suggested products', 'Tag products from your catalog.') },
                    { label: 'Edit', action: () => Alert.alert('Edit post', 'Edit caption and tags.') },
                    { label: 'Adjust preview', action: () => Alert.alert('Adjust preview', 'Crop or adjust grid preview.') },
                    { label: 'View Insights', action: () => Alert.alert('Insights', `Likes: ${postOptionsItem?.likes_count || 0} • Comments: ${postOptionsItem?.comments_count || 0}`) },
                    { label: 'Partnership label and ads', action: () => Alert.alert('Partnership', 'Add paid partnership label.') },
                    { label: 'Turn off reuse', action: () => Alert.alert('Reuse', 'Reuse settings updated.') },
                    { label: 'Pin to your main grid', action: () => Alert.alert('Pinned', 'Post pinned to your main grid.') },
                    {
                      label: 'Delete',
                      danger: true,
                      action: async () => {
                        const id = postOptionsItem?.id;
                        setUserPosts((prev) => {
                          const next = prev.filter((p) => p.id !== id);
                          setUserStats((s) => ({ ...s, posts: next.length }));
                          return next;
                        });
                        setImageViewerVisible(false);
                        if (id) {
                          const token = await require('expo-secure-store').getItemAsync('accessToken');
                          await fetch(`https://infliq-backend-goexperts.onrender.com/api/posts/${id}`, {
                            method: 'DELETE',
                            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                          }).catch(() => {});
                          await refreshPosts?.();
                        }
                      },
                    },
                  ].map((opt) => (
                    <Pressable
                      key={opt.label}
                      onPress={() => {
                        setPostOptionsItem(null);
                        opt.action();
                      }}
                      style={{ paddingVertical: 13, borderBottomWidth: 0.5, borderBottomColor: '#2C2C2E' }}
                    >
                      <Text style={{ fontSize: 15, color: opt.danger ? '#EF4444' : '#FFFFFF', fontWeight: opt.danger ? '600' : '400' }}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            </View>
          </Modal>

          {/* Image Viewer Modal */}
          <Modal
            visible={isImageViewerVisible}
            transparent={true}
            animationType="fade"
            onRequestClose={closeImageViewer}
          >
            <View style={styles.imageViewerContainer}>

              {selectedImageIndex !== null && userPosts[selectedImageIndex] && (
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' }}>
                  {(() => {
                    const item = userPosts[selectedImageIndex];
                    let imageSource = '';
                    console.log('📱 Image viewer rendering:', item.id, item);

                    if (item.content?.media && Array.isArray(item.content.media) && item.content.media[0]) {
                      const mediaItem = item.content.media[0];
                      if (typeof mediaItem === 'string') {
                        // Handle local file URLs vs remote URLs
                        imageSource = mediaItem.startsWith('file://') ? mediaItem : getImageUrl(mediaItem);
                      } else if (mediaItem.url) {
                        // Handle local file URLs vs remote URLs  
                        imageSource = mediaItem.url.startsWith('file://') ? mediaItem.url : getImageUrl(mediaItem.url);
                      }
                    } else if (item.media) {
                      if (typeof item.media === 'string') {
                        imageSource = item.media.startsWith('file://') ? item.media : getImageUrl(item.media);
                      } else {
                        imageSource = item.media;
                      }
                    } else if (item.image) {
                      imageSource = item.image.startsWith('file://') ? item.image : getImageUrl(item.image);
                    }

                    console.log('📱 Image viewer imageSource:', imageSource);

                    if (!imageSource) {
                      return (
                        <Text style={{ color: '#fff', textAlign: 'center', fontSize: 18 }}>
                          Image not available
                        </Text>
                      );
                    }

                    const rawUri = Array.isArray(imageSource)
                      ? imageSource[0]?.url || imageSource[0]
                      : typeof imageSource === 'object' && imageSource !== null
                      ? (imageSource as any).url
                      : imageSource;
                    const finalUri = typeof rawUri === 'string' && rawUri.startsWith('/') ? `https://infliq-backend-goexperts.onrender.com${rawUri}` : rawUri;
                    const avatarUri = user?.avatar?.startsWith('/') ? `https://infliq-backend-goexperts.onrender.com${user.avatar}` : user?.avatar;

                    // Check if it's a video
                    const isVideo = item.type === 'video' || item.isVideo || item.isReel ||
                      item.content?.media?.[0]?.type === 'video' ||
                      (typeof finalUri === 'string' && (finalUri.includes('.mp4') || finalUri.includes('.mov')));

                    return (
                      <View style={{ width, flex: 1, backgroundColor: '#0B0F14', overflow: 'hidden' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingTop: 44, paddingBottom: 10, borderBottomWidth: 0.5, borderBottomColor: '#27272A', zIndex: 20 }}>
                          <Pressable onPress={closeImageViewer} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }} style={{ paddingRight: 16, paddingVertical: 4 }}>
                            <Text style={{ fontSize: 22, color: '#FFFFFF', fontWeight: '600' }}>←</Text>
                          </Pressable>
                          <Text style={{ fontSize: 18, fontWeight: '700', color: '#FFFFFF' }}>Posts</Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10 }}>
                          {avatarUri ? (
                            <Image source={{ uri: avatarUri }} style={{ width: 32, height: 32, borderRadius: 16, marginRight: 10 }} contentFit="cover" />
                          ) : (
                            <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#27272A', marginRight: 10 }} />
                          )}
                          <Text style={{ fontSize: 14, fontWeight: '600', color: '#FFFFFF', flex: 1 }}>{user?.username || 'alice_test'}</Text>
                          <Pressable onPress={() => setPostOptionsItem(item)}>
                            <Text style={{ fontSize: 18, fontWeight: '700', color: '#FFFFFF' }}>•••</Text>
                          </Pressable>
                        </View>
                        {isVideo ? (
                          <VideoComponent
                            source={{ uri: finalUri }}
                            style={{ width, height: height * 0.45, backgroundColor: '#000' }}
                            resizeMode={ResizeMode.CONTAIN}
                            shouldPlay={true}
                            isLooping={true}
                            isMuted={false}
                            useNativeControls={true}
                          />
                        ) : typeof finalUri === 'string' && finalUri.length > 0 ? (
                          <Image
                            source={{ uri: finalUri }}
                            style={{ width, height: height * 0.45, backgroundColor: '#000' }}
                            contentFit="contain"
                          />
                        ) : null}
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 0.5, borderBottomColor: '#27272A' }}>
                          <Pressable onPress={() => Alert.alert('Insights', `Likes: ${item.likes_count || 0} • Comments: ${item.comments_count || 0}`)}>
                            <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '500' }}>👁 {item.views_count || 0} • View Insights</Text>
                          </Pressable>
                          <Pressable
                            style={{ backgroundColor: '#4F46E5', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8 }}
                            onPress={() => Alert.alert('Boost Post', 'Promotion options opened.')}
                          >
                            <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '600' }}>Boost Post</Text>
                          </Pressable>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 10 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                            <Pressable
                              onPress={async () => {
                                try {
                                  const liked = !(item.isLiked || item.liked);
                                  setUserPosts((prev) =>
                                    prev.map((p) =>
                                      p.id === item.id
                                        ? { ...p, isLiked: liked, liked, likes_count: Math.max(0, (p.likes_count || p.likes || 0) + (liked ? 1 : -1)) }
                                        : p
                                    )
                                  );
                                  const token = await require('expo-secure-store').getItemAsync('accessToken');
                                  await fetch(`https://infliq-backend-goexperts.onrender.com/api/posts/${item.id}/like`, {
                                    method: 'POST',
                                    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                                  });
                                } catch {}
                              }}
                            >
                              <Heart size={22} color={item.isLiked || item.liked ? '#EF4444' : '#FFFFFF'} fill={item.isLiked || item.liked ? '#EF4444' : 'none'} />
                            </Pressable>
                            <Pressable onPress={() => Alert.alert('Comments', `${item.comments_count || 0} comments`)}>
                              <MessageCircle size={22} color="#FFFFFF" />
                            </Pressable>
                            <Pressable
                              onPress={() => {
                                const { Share: RNShare } = require('react-native');
                                RNShare.share({ message: `${user?.username || 'alice_test'}: ${item.caption || 'Check out this post on Infliq'}` }).catch(() => {});
                              }}
                            >
                              <Share size={22} color="#FFFFFF" />
                            </Pressable>
                          </View>
                          <Pressable
                            onPress={async () => {
                              try {
                                const saved = !(item.isSaved || item.saved);
                                setUserPosts((prev) =>
                                  prev.map((p) => (p.id === item.id ? { ...p, isSaved: saved, saved } : p))
                                );
                                const token = await require('expo-secure-store').getItemAsync('accessToken');
                                await fetch(`https://infliq-backend-goexperts.onrender.com/api/posts/${item.id}/save`, {
                                  method: 'POST',
                                  headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                                });
                              } catch {}
                            }}
                          >
                            <Bookmark size={22} color="#FFFFFF" fill={item.isSaved || item.saved ? '#FFFFFF' : 'none'} />
                          </Pressable>
                        </View>
                        <View style={{ paddingHorizontal: 12, paddingBottom: 14 }}>
                          {!item.hideLikes && (
                            <Text style={{ fontSize: 13, fontWeight: '600', color: '#FFFFFF', marginBottom: 4 }}>{item.likes_count || item.likes || 0} likes</Text>
                          )}
                          <Text style={{ fontSize: 13, color: '#FFFFFF' }}>
                            <Text style={{ fontWeight: '600' }}>{user?.username || 'alice_test'} </Text>
                            {item.caption || item.content?.text || (isVideo ? 'Video from Infliq' : 'Photo from Infliq')}
                          </Text>
                          <Text style={{ fontSize: 11, color: '#9CA3AF', marginTop: 4 }}>
                            {item.created_at ? new Date(item.created_at).toDateString() : 'Just now'}
                          </Text>
                        </View>
                      </View>
                    );
                  })()}
                </View>
              )}
            </View>
          </Modal>

          <Modal
            visible={!!postOptionsItem}
            transparent
            animationType="slide"
            onRequestClose={() => setPostOptionsItem(null)}
          >
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' }}>
              <Pressable style={{ flex: 1 }} onPress={() => setPostOptionsItem(null)} />
              <View style={{ backgroundColor: '#1C1C1E', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24, maxHeight: '85%' }}>
                <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: '#52525B', alignSelf: 'center', marginBottom: 14 }} />
                <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
                  <Pressable
                    style={{ flex: 1, backgroundColor: '#2C2C2E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', gap: 6 }}
                    onPress={async () => {
                      const it = postOptionsItem;
                      setPostOptionsItem(null);
                      if (!it) return;
                      const saved = !(it.isSaved || it.saved);
                      setUserPosts((prev) => prev.map((p) => (p.id === it.id ? { ...p, isSaved: saved, saved } : p)));
                      await fetch(`https://infliq-backend-goexperts.onrender.com/api/posts/${it.id}/save`, { method: 'POST' }).catch(() => {});
                    }}
                  >
                    <Bookmark size={22} color="#FFFFFF" fill={postOptionsItem?.isSaved || postOptionsItem?.saved ? '#FFFFFF' : 'none'} />
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '500' }}>{postOptionsItem?.isSaved || postOptionsItem?.saved ? 'Unsave' : 'Save'}</Text>
                  </Pressable>
                  <Pressable
                    style={{ flex: 1, backgroundColor: '#2C2C2E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', gap: 6 }}
                    onPress={() => { setPostOptionsItem(null); Alert.alert('Remix', 'Remix opened for this post.'); }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 18 }}>🔁</Text>
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '500' }}>Remix</Text>
                  </Pressable>
                  <Pressable
                    style={{ flex: 1, backgroundColor: '#2C2C2E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', gap: 6 }}
                    onPress={() => { setPostOptionsItem(null); Alert.alert('QR code', `Post ID: ${postOptionsItem?.id}`); }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 18 }}>⊞</Text>
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '500' }}>QR code</Text>
                  </Pressable>
                </View>
                <ScrollView showsVerticalScrollIndicator={false}>
                  {[
                    { label: 'Create a cutout sticker', action: () => Alert.alert('Cutout Sticker', 'Sticker editor opened.') },
                    { label: 'Share to Facebook', action: () => Alert.alert('Share', 'Shared to Facebook.') },
                    { label: 'Archive', action: () => { setUserPosts((prev) => prev.filter((p) => p.id !== postOptionsItem?.id)); setImageViewerVisible(false); } },
                    { label: postOptionsItem?.hideLikes ? 'Unhide like count' : 'Hide like count', action: () => setUserPosts((prev) => prev.map((p) => (p.id === postOptionsItem?.id ? { ...p, hideLikes: !p.hideLikes } : p))) },
                    { label: postOptionsItem?.hideShares ? 'Hide share count' : 'Unhide share count', action: () => setUserPosts((prev) => prev.map((p) => (p.id === postOptionsItem?.id ? { ...p, hideShares: !p.hideShares } : p))) },
                    { label: postOptionsItem?.commentsDisabled ? 'Turn on commenting' : 'Turn off commenting', action: () => setUserPosts((prev) => prev.map((p) => (p.id === postOptionsItem?.id ? { ...p, commentsDisabled: !p.commentsDisabled } : p))) },
                    { label: 'Suggested products', action: () => Alert.alert('Suggested products', 'Tag products from your catalog.') },
                    { label: 'Edit', action: () => Alert.alert('Edit post', 'Edit caption and tags.') },
                    { label: 'Adjust preview', action: () => Alert.alert('Adjust preview', 'Crop or adjust grid preview.') },
                    { label: 'View Insights', action: () => Alert.alert('Insights', `Likes: ${postOptionsItem?.likes_count || 0} • Comments: ${postOptionsItem?.comments_count || 0}`) },
                    { label: 'Partnership label and ads', action: () => Alert.alert('Partnership', 'Add paid partnership label.') },
                    { label: 'Turn off reuse', action: () => Alert.alert('Reuse', 'Reuse settings updated.') },
                    { label: 'Pin to your main grid', action: () => Alert.alert('Pinned', 'Post pinned to your main grid.') },
                    {
                      label: 'Delete',
                      danger: true,
                      action: async () => {
                        const id = postOptionsItem?.id;
                        setUserPosts((prev) => {
                          const next = prev.filter((p) => p.id !== id);
                          setUserStats((s) => ({ ...s, posts: next.length }));
                          return next;
                        });
                        setImageViewerVisible(false);
                        if (id) {
                          const token = await require('expo-secure-store').getItemAsync('accessToken');
                          await fetch(`https://infliq-backend-goexperts.onrender.com/api/posts/${id}`, {
                            method: 'DELETE',
                            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                          }).catch(() => {});
                          await refreshPosts?.();
                        }
                      },
                    },
                  ].map((opt) => (
                    <Pressable
                      key={opt.label}
                      onPress={() => {
                        setPostOptionsItem(null);
                        opt.action();
                      }}
                      style={{ paddingVertical: 13, borderBottomWidth: 0.5, borderBottomColor: '#2C2C2E' }}
                    >
                      <Text style={{ fontSize: 15, color: opt.danger ? '#EF4444' : '#FFFFFF', fontWeight: opt.danger ? '600' : '400' }}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            </View>
          </Modal>

          {/* Followers List Modal */}
          <Modal
            visible={showFollowersList}
            animationType="slide"
            presentationStyle="pageSheet"
          >
            <SafeAreaView style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <Pressable onPress={() => setShowFollowersList(false)}>
                  <X size={24} color="#000" />
                </Pressable>
                <Text style={styles.modalTitle}>Followers</Text>
                <View style={{ width: 24 }} />
              </View>

              <FlatList
                data={followData.followerUsers}
                keyExtractor={(item) => item.id || item._id}
                renderItem={({ item }) => (
                  <View style={styles.userListItem}>
                    <Image
                      source={{ uri: item.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde' }}
                      style={styles.userListAvatar}
                      contentFit="cover"
                    />
                    <View style={styles.userListInfo}>
                      <Text style={styles.userListName}>{item.name}</Text>
                      <Text style={styles.userListUsername}>@{item.username}</Text>
                    </View>
                  </View>
                )}
                ListEmptyComponent={() => (
                  <View style={styles.emptyListContainer}>
                    <Users size={48} color="#ccc" />
                    <Text style={styles.emptyListTitle}>No followers yet</Text>
                    <Text style={styles.emptyListSubtitle}>When people follow you, they'll appear here</Text>
                  </View>
                )}
                contentContainerStyle={styles.listContent}
              />
            </SafeAreaView>
          </Modal>

          {/* Following List Modal */}
          <Modal
            visible={showFollowingList}
            animationType="slide"
            presentationStyle="pageSheet"
          >
            <SafeAreaView style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <Pressable onPress={() => setShowFollowingList(false)}>
                  <X size={24} color="#000" />
                </Pressable>
                <Text style={styles.modalTitle}>Following</Text>
                <View style={{ width: 24 }} />
              </View>

              <FlatList
                data={followData.followingUsers}
                keyExtractor={(item) => item.id || item._id}
                renderItem={({ item }) => (
                  <View style={styles.userListItem}>
                    <Image
                      source={{ uri: item.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde' }}
                      style={styles.userListAvatar}
                      contentFit="cover"
                    />
                    <View style={styles.userListInfo}>
                      <Text style={styles.userListName}>{item.name}</Text>
                      <Text style={styles.userListUsername}>@{item.username}</Text>
                    </View>
                    <Pressable
                      style={styles.unfollowButton}
                      onPress={() => {
                        Alert.alert(
                          "Unfollow",
                          `Are you sure you want to unfollow ${item.name}?`,
                          [
                            { text: "Cancel", style: "cancel" },
                            {
                              text: "Unfollow",
                              style: "destructive",
                              onPress: async () => {
                                await unfollowUser(item.id || item._id);
                              }
                            }
                          ]
                        );
                      }}
                    >
                      <Text style={styles.unfollowButtonText}>Unfollow</Text>
                    </Pressable>
                  </View>
                )}
                ListEmptyComponent={() => (
                  <View style={styles.emptyListContainer}>
                    <UserPlus size={48} color="#ccc" />
                    <Text style={styles.emptyListTitle}>Not following anyone yet</Text>
                    <Text style={styles.emptyListSubtitle}>When you follow people, they'll appear here</Text>
                  </View>
                )}
                contentContainerStyle={styles.listContent}
              />
            </SafeAreaView>
          </Modal>

          {/* Password Change Modal */}
          <Modal
            visible={showPasswordModal}
            transparent={true}
            animationType="slide"
            onRequestClose={() => setShowPasswordModal(false)}
          >
            <View style={styles.modalOverlay}>
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Change Password</Text>
                  <Pressable onPress={() => setShowPasswordModal(false)}>
                    <X size={24} color="#000" />
                  </Pressable>
                </View>

                <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Current Password *</Text>
                    <View style={styles.passwordInputContainer}>
                      <TextInput
                        style={styles.passwordInput}
                        value={currentPassword}
                        onChangeText={setCurrentPassword}
                        placeholder="Enter current password"
                        secureTextEntry={!showCurrentPassword}
                        autoCapitalize="none"
                      />
                      <Pressable onPress={() => setShowCurrentPassword(!showCurrentPassword)}>
                        {showCurrentPassword ? <EyeOff size={20} color="#666" /> : <Eye size={20} color="#666" />}
                      </Pressable>
                    </View>
                  </View>

                  <View style={styles.formGroup}>
                    <Text style={styles.label}>New Password *</Text>
                    <View style={styles.passwordInputContainer}>
                      <TextInput
                        style={styles.passwordInput}
                        value={newPassword}
                        onChangeText={setNewPassword}
                        placeholder="Enter new password"
                        secureTextEntry={!showNewPassword}
                        autoCapitalize="none"
                      />
                      <Pressable onPress={() => setShowNewPassword(!showNewPassword)}>
                        {showNewPassword ? <EyeOff size={20} color="#666" /> : <Eye size={20} color="#666" />}
                      </Pressable>
                    </View>
                    <Text style={styles.helperText}>Password must be at least 6 characters long</Text>
                  </View>

                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Confirm New Password *</Text>
                    <View style={styles.passwordInputContainer}>
                      <TextInput
                        style={styles.passwordInput}
                        value={confirmPassword}
                        onChangeText={setConfirmPassword}
                        placeholder="Confirm new password"
                        secureTextEntry={!showConfirmPassword}
                        autoCapitalize="none"
                      />
                      <Pressable onPress={() => setShowConfirmPassword(!showConfirmPassword)}>
                        {showConfirmPassword ? <EyeOff size={20} color="#666" /> : <Eye size={20} color="#666" />}
                      </Pressable>
                    </View>
                  </View>
                </ScrollView>

                <View style={styles.modalFooter}>
                  <Pressable
                    style={[styles.modalButton, styles.cancelButton]}
                    onPress={() => setShowPasswordModal(false)}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.modalButton, styles.saveButton]}
                    onPress={changePassword}
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.saveButtonText}>Change Password</Text>
                    )}
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>

          <Modal
            visible={!!postOptionsItem}
            transparent
            animationType="slide"
            onRequestClose={() => setPostOptionsItem(null)}
          >
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' }}>
              <Pressable style={{ flex: 1 }} onPress={() => setPostOptionsItem(null)} />
              <View style={{ backgroundColor: '#1C1C1E', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24, maxHeight: '85%' }}>
                <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: '#52525B', alignSelf: 'center', marginBottom: 14 }} />
                <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
                  <Pressable
                    style={{ flex: 1, backgroundColor: '#2C2C2E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', gap: 6 }}
                    onPress={async () => {
                      const it = postOptionsItem;
                      setPostOptionsItem(null);
                      if (!it) return;
                      const saved = !(it.isSaved || it.saved);
                      setUserPosts((prev) => prev.map((p) => (p.id === it.id ? { ...p, isSaved: saved, saved } : p)));
                      await fetch(`https://infliq-backend-goexperts.onrender.com/api/posts/${it.id}/save`, { method: 'POST' }).catch(() => {});
                    }}
                  >
                    <Bookmark size={22} color="#FFFFFF" fill={postOptionsItem?.isSaved || postOptionsItem?.saved ? '#FFFFFF' : 'none'} />
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '500' }}>{postOptionsItem?.isSaved || postOptionsItem?.saved ? 'Unsave' : 'Save'}</Text>
                  </Pressable>
                  <Pressable
                    style={{ flex: 1, backgroundColor: '#2C2C2E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', gap: 6 }}
                    onPress={() => { setPostOptionsItem(null); Alert.alert('Remix', 'Remix opened for this post.'); }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 18 }}>🔁</Text>
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '500' }}>Remix</Text>
                  </Pressable>
                  <Pressable
                    style={{ flex: 1, backgroundColor: '#2C2C2E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', gap: 6 }}
                    onPress={() => { setPostOptionsItem(null); Alert.alert('QR code', `Post ID: ${postOptionsItem?.id}`); }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 18 }}>⊞</Text>
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '500' }}>QR code</Text>
                  </Pressable>
                </View>
                <ScrollView showsVerticalScrollIndicator={false}>
                  {[
                    { label: 'Create a cutout sticker', action: () => Alert.alert('Cutout Sticker', 'Sticker editor opened.') },
                    { label: 'Share to Facebook', action: () => Alert.alert('Share', 'Shared to Facebook.') },
                    { label: 'Archive', action: () => { setUserPosts((prev) => prev.filter((p) => p.id !== postOptionsItem?.id)); setImageViewerVisible(false); } },
                    { label: postOptionsItem?.hideLikes ? 'Unhide like count' : 'Hide like count', action: () => setUserPosts((prev) => prev.map((p) => (p.id === postOptionsItem?.id ? { ...p, hideLikes: !p.hideLikes } : p))) },
                    { label: postOptionsItem?.hideShares ? 'Hide share count' : 'Unhide share count', action: () => setUserPosts((prev) => prev.map((p) => (p.id === postOptionsItem?.id ? { ...p, hideShares: !p.hideShares } : p))) },
                    { label: postOptionsItem?.commentsDisabled ? 'Turn on commenting' : 'Turn off commenting', action: () => setUserPosts((prev) => prev.map((p) => (p.id === postOptionsItem?.id ? { ...p, commentsDisabled: !p.commentsDisabled } : p))) },
                    { label: 'Suggested products', action: () => Alert.alert('Suggested products', 'Tag products from your catalog.') },
                    { label: 'Edit', action: () => Alert.alert('Edit post', 'Edit caption and tags.') },
                    { label: 'Adjust preview', action: () => Alert.alert('Adjust preview', 'Crop or adjust grid preview.') },
                    { label: 'View Insights', action: () => Alert.alert('Insights', `Likes: ${postOptionsItem?.likes_count || 0} • Comments: ${postOptionsItem?.comments_count || 0}`) },
                    { label: 'Partnership label and ads', action: () => Alert.alert('Partnership', 'Add paid partnership label.') },
                    { label: 'Turn off reuse', action: () => Alert.alert('Reuse', 'Reuse settings updated.') },
                    { label: 'Pin to your main grid', action: () => Alert.alert('Pinned', 'Post pinned to your main grid.') },
                    {
                      label: 'Delete',
                      danger: true,
                      action: async () => {
                        const id = postOptionsItem?.id;
                        setUserPosts((prev) => {
                          const next = prev.filter((p) => p.id !== id);
                          setUserStats((s) => ({ ...s, posts: next.length }));
                          return next;
                        });
                        setImageViewerVisible(false);
                        if (id) {
                          const token = await require('expo-secure-store').getItemAsync('accessToken');
                          await fetch(`https://infliq-backend-goexperts.onrender.com/api/posts/${id}`, {
                            method: 'DELETE',
                            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                          }).catch(() => {});
                          await refreshPosts?.();
                        }
                      },
                    },
                  ].map((opt) => (
                    <Pressable
                      key={opt.label}
                      onPress={() => {
                        setPostOptionsItem(null);
                        opt.action();
                      }}
                      style={{ paddingVertical: 13, borderBottomWidth: 0.5, borderBottomColor: '#2C2C2E' }}
                    >
                      <Text style={{ fontSize: 15, color: opt.danger ? '#EF4444' : '#FFFFFF', fontWeight: opt.danger ? '600' : '400' }}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            </View>
          </Modal>

          {/* Email Change Modal */}
          <Modal
            visible={showEmailModal}
            transparent={true}
            animationType="slide"
            onRequestClose={() => setShowEmailModal(false)}
          >
            <View style={styles.modalOverlay}>
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Change Email</Text>
                  <Pressable onPress={() => setShowEmailModal(false)}>
                    <X size={24} color="#000" />
                  </Pressable>
                </View>

                <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Current Email</Text>
                    <Text style={styles.currentValue}>{editEmail}</Text>
                  </View>

                  {!showEmailVerification ? (
                    <View style={styles.formGroup}>
                      <Text style={styles.label}>New Email Address *</Text>
                      <TextInput
                        style={styles.input}
                        value={newEmail}
                        onChangeText={setNewEmail}
                        placeholder="Enter new email address"
                        keyboardType="email-address"
                        autoCapitalize="none"
                      />
                    </View>
                  ) : (
                    <View style={styles.formGroup}>
                      <Text style={styles.label}>Verification Code *</Text>
                      <TextInput
                        style={styles.input}
                        value={emailVerificationCode}
                        onChangeText={setEmailVerificationCode}
                        placeholder="Enter verification code"
                        keyboardType="numeric"
                        maxLength={6}
                      />
                      <Text style={styles.helperText}>Check your email for the verification code</Text>
                    </View>
                  )}
                </ScrollView>

                <View style={styles.modalFooter}>
                  <Pressable
                    style={[styles.modalButton, styles.cancelButton]}
                    onPress={() => {
                      setShowEmailModal(false);
                      setNewEmail('');
                      setEmailVerificationCode('');
                      setShowEmailVerification(false);
                    }}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.modalButton, styles.saveButton]}
                    onPress={showEmailVerification ? verifyEmailChange : changeEmail}
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.saveButtonText}>
                        {showEmailVerification ? 'Verify Email' : 'Send Verification'}
                      </Text>
                    )}
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>

          <Modal
            visible={!!postOptionsItem}
            transparent
            animationType="slide"
            onRequestClose={() => setPostOptionsItem(null)}
          >
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' }}>
              <Pressable style={{ flex: 1 }} onPress={() => setPostOptionsItem(null)} />
              <View style={{ backgroundColor: '#1C1C1E', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24, maxHeight: '85%' }}>
                <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: '#52525B', alignSelf: 'center', marginBottom: 14 }} />
                <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
                  <Pressable
                    style={{ flex: 1, backgroundColor: '#2C2C2E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', gap: 6 }}
                    onPress={async () => {
                      const it = postOptionsItem;
                      setPostOptionsItem(null);
                      if (!it) return;
                      const saved = !(it.isSaved || it.saved);
                      setUserPosts((prev) => prev.map((p) => (p.id === it.id ? { ...p, isSaved: saved, saved } : p)));
                      await fetch(`https://infliq-backend-goexperts.onrender.com/api/posts/${it.id}/save`, { method: 'POST' }).catch(() => {});
                    }}
                  >
                    <Bookmark size={22} color="#FFFFFF" fill={postOptionsItem?.isSaved || postOptionsItem?.saved ? '#FFFFFF' : 'none'} />
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '500' }}>{postOptionsItem?.isSaved || postOptionsItem?.saved ? 'Unsave' : 'Save'}</Text>
                  </Pressable>
                  <Pressable
                    style={{ flex: 1, backgroundColor: '#2C2C2E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', gap: 6 }}
                    onPress={() => { setPostOptionsItem(null); Alert.alert('Remix', 'Remix opened for this post.'); }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 18 }}>🔁</Text>
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '500' }}>Remix</Text>
                  </Pressable>
                  <Pressable
                    style={{ flex: 1, backgroundColor: '#2C2C2E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', gap: 6 }}
                    onPress={() => { setPostOptionsItem(null); Alert.alert('QR code', `Post ID: ${postOptionsItem?.id}`); }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 18 }}>⊞</Text>
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '500' }}>QR code</Text>
                  </Pressable>
                </View>
                <ScrollView showsVerticalScrollIndicator={false}>
                  {[
                    { label: 'Create a cutout sticker', action: () => Alert.alert('Cutout Sticker', 'Sticker editor opened.') },
                    { label: 'Share to Facebook', action: () => Alert.alert('Share', 'Shared to Facebook.') },
                    { label: 'Archive', action: () => { setUserPosts((prev) => prev.filter((p) => p.id !== postOptionsItem?.id)); setImageViewerVisible(false); } },
                    { label: postOptionsItem?.hideLikes ? 'Unhide like count' : 'Hide like count', action: () => setUserPosts((prev) => prev.map((p) => (p.id === postOptionsItem?.id ? { ...p, hideLikes: !p.hideLikes } : p))) },
                    { label: postOptionsItem?.hideShares ? 'Hide share count' : 'Unhide share count', action: () => setUserPosts((prev) => prev.map((p) => (p.id === postOptionsItem?.id ? { ...p, hideShares: !p.hideShares } : p))) },
                    { label: postOptionsItem?.commentsDisabled ? 'Turn on commenting' : 'Turn off commenting', action: () => setUserPosts((prev) => prev.map((p) => (p.id === postOptionsItem?.id ? { ...p, commentsDisabled: !p.commentsDisabled } : p))) },
                    { label: 'Suggested products', action: () => Alert.alert('Suggested products', 'Tag products from your catalog.') },
                    { label: 'Edit', action: () => Alert.alert('Edit post', 'Edit caption and tags.') },
                    { label: 'Adjust preview', action: () => Alert.alert('Adjust preview', 'Crop or adjust grid preview.') },
                    { label: 'View Insights', action: () => Alert.alert('Insights', `Likes: ${postOptionsItem?.likes_count || 0} • Comments: ${postOptionsItem?.comments_count || 0}`) },
                    { label: 'Partnership label and ads', action: () => Alert.alert('Partnership', 'Add paid partnership label.') },
                    { label: 'Turn off reuse', action: () => Alert.alert('Reuse', 'Reuse settings updated.') },
                    { label: 'Pin to your main grid', action: () => Alert.alert('Pinned', 'Post pinned to your main grid.') },
                    {
                      label: 'Delete',
                      danger: true,
                      action: async () => {
                        const id = postOptionsItem?.id;
                        setUserPosts((prev) => {
                          const next = prev.filter((p) => p.id !== id);
                          setUserStats((s) => ({ ...s, posts: next.length }));
                          return next;
                        });
                        setImageViewerVisible(false);
                        if (id) {
                          const token = await require('expo-secure-store').getItemAsync('accessToken');
                          await fetch(`https://infliq-backend-goexperts.onrender.com/api/posts/${id}`, {
                            method: 'DELETE',
                            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                          }).catch(() => {});
                          await refreshPosts?.();
                        }
                      },
                    },
                  ].map((opt) => (
                    <Pressable
                      key={opt.label}
                      onPress={() => {
                        setPostOptionsItem(null);
                        opt.action();
                      }}
                      style={{ paddingVertical: 13, borderBottomWidth: 0.5, borderBottomColor: '#2C2C2E' }}
                    >
                      <Text style={{ fontSize: 15, color: opt.danger ? '#EF4444' : '#FFFFFF', fontWeight: opt.danger ? '600' : '400' }}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            </View>
          </Modal>

          {/* Phone Change Modal */}
          <Modal
            visible={showPhoneModal}
            transparent={true}
            animationType="slide"
            onRequestClose={() => setShowPhoneModal(false)}
          >
            <View style={styles.modalOverlay}>
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Change Phone Number</Text>
                  <Pressable onPress={() => setShowPhoneModal(false)}>
                    <X size={24} color="#000" />
                  </Pressable>
                </View>

                <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Current Phone Number</Text>
                    <Text style={styles.currentValue}>{editPhoneNumber || 'Not set'}</Text>
                  </View>

                  {!showPhoneVerification ? (
                    <View style={styles.formGroup}>
                      <Text style={styles.label}>New Phone Number *</Text>
                      <TextInput
                        style={styles.input}
                        value={newPhoneNumber}
                        onChangeText={setNewPhoneNumber}
                        placeholder="Enter new phone number"
                        keyboardType="phone-pad"
                      />
                    </View>
                  ) : (
                    <View style={styles.formGroup}>
                      <Text style={styles.label}>Verification Code *</Text>
                      <TextInput
                        style={styles.input}
                        value={phoneVerificationCode}
                        onChangeText={setPhoneVerificationCode}
                        placeholder="Enter verification code"
                        keyboardType="numeric"
                        maxLength={6}
                      />
                      <Text style={styles.helperText}>Check your phone for the verification code</Text>
                    </View>
                  )}
                </ScrollView>

                <View style={styles.modalFooter}>
                  <Pressable
                    style={[styles.modalButton, styles.cancelButton]}
                    onPress={() => {
                      setShowPhoneModal(false);
                      setNewPhoneNumber('');
                      setPhoneVerificationCode('');
                      setShowPhoneVerification(false);
                    }}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.modalButton, styles.saveButton]}
                    onPress={showPhoneVerification ? verifyPhoneChange : changePhoneNumber}
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.saveButtonText}>
                        {showPhoneVerification ? 'Verify Phone' : 'Send Verification'}
                      </Text>
                    )}
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>

          <Modal
            visible={!!postOptionsItem}
            transparent
            animationType="slide"
            onRequestClose={() => setPostOptionsItem(null)}
          >
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' }}>
              <Pressable style={{ flex: 1 }} onPress={() => setPostOptionsItem(null)} />
              <View style={{ backgroundColor: '#1C1C1E', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24, maxHeight: '85%' }}>
                <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: '#52525B', alignSelf: 'center', marginBottom: 14 }} />
                <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
                  <Pressable
                    style={{ flex: 1, backgroundColor: '#2C2C2E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', gap: 6 }}
                    onPress={async () => {
                      const it = postOptionsItem;
                      setPostOptionsItem(null);
                      if (!it) return;
                      const saved = !(it.isSaved || it.saved);
                      setUserPosts((prev) => prev.map((p) => (p.id === it.id ? { ...p, isSaved: saved, saved } : p)));
                      await fetch(`https://infliq-backend-goexperts.onrender.com/api/posts/${it.id}/save`, { method: 'POST' }).catch(() => {});
                    }}
                  >
                    <Bookmark size={22} color="#FFFFFF" fill={postOptionsItem?.isSaved || postOptionsItem?.saved ? '#FFFFFF' : 'none'} />
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '500' }}>{postOptionsItem?.isSaved || postOptionsItem?.saved ? 'Unsave' : 'Save'}</Text>
                  </Pressable>
                  <Pressable
                    style={{ flex: 1, backgroundColor: '#2C2C2E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', gap: 6 }}
                    onPress={() => { setPostOptionsItem(null); Alert.alert('Remix', 'Remix opened for this post.'); }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 18 }}>🔁</Text>
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '500' }}>Remix</Text>
                  </Pressable>
                  <Pressable
                    style={{ flex: 1, backgroundColor: '#2C2C2E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', gap: 6 }}
                    onPress={() => { setPostOptionsItem(null); Alert.alert('QR code', `Post ID: ${postOptionsItem?.id}`); }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 18 }}>⊞</Text>
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '500' }}>QR code</Text>
                  </Pressable>
                </View>
                <ScrollView showsVerticalScrollIndicator={false}>
                  {[
                    { label: 'Create a cutout sticker', action: () => Alert.alert('Cutout Sticker', 'Sticker editor opened.') },
                    { label: 'Share to Facebook', action: () => Alert.alert('Share', 'Shared to Facebook.') },
                    { label: 'Archive', action: () => { setUserPosts((prev) => prev.filter((p) => p.id !== postOptionsItem?.id)); setImageViewerVisible(false); } },
                    { label: postOptionsItem?.hideLikes ? 'Unhide like count' : 'Hide like count', action: () => setUserPosts((prev) => prev.map((p) => (p.id === postOptionsItem?.id ? { ...p, hideLikes: !p.hideLikes } : p))) },
                    { label: postOptionsItem?.hideShares ? 'Hide share count' : 'Unhide share count', action: () => setUserPosts((prev) => prev.map((p) => (p.id === postOptionsItem?.id ? { ...p, hideShares: !p.hideShares } : p))) },
                    { label: postOptionsItem?.commentsDisabled ? 'Turn on commenting' : 'Turn off commenting', action: () => setUserPosts((prev) => prev.map((p) => (p.id === postOptionsItem?.id ? { ...p, commentsDisabled: !p.commentsDisabled } : p))) },
                    { label: 'Suggested products', action: () => Alert.alert('Suggested products', 'Tag products from your catalog.') },
                    { label: 'Edit', action: () => Alert.alert('Edit post', 'Edit caption and tags.') },
                    { label: 'Adjust preview', action: () => Alert.alert('Adjust preview', 'Crop or adjust grid preview.') },
                    { label: 'View Insights', action: () => Alert.alert('Insights', `Likes: ${postOptionsItem?.likes_count || 0} • Comments: ${postOptionsItem?.comments_count || 0}`) },
                    { label: 'Partnership label and ads', action: () => Alert.alert('Partnership', 'Add paid partnership label.') },
                    { label: 'Turn off reuse', action: () => Alert.alert('Reuse', 'Reuse settings updated.') },
                    { label: 'Pin to your main grid', action: () => Alert.alert('Pinned', 'Post pinned to your main grid.') },
                    {
                      label: 'Delete',
                      danger: true,
                      action: async () => {
                        const id = postOptionsItem?.id;
                        setUserPosts((prev) => {
                          const next = prev.filter((p) => p.id !== id);
                          setUserStats((s) => ({ ...s, posts: next.length }));
                          return next;
                        });
                        setImageViewerVisible(false);
                        if (id) {
                          const token = await require('expo-secure-store').getItemAsync('accessToken');
                          await fetch(`https://infliq-backend-goexperts.onrender.com/api/posts/${id}`, {
                            method: 'DELETE',
                            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                          }).catch(() => {});
                          await refreshPosts?.();
                        }
                      },
                    },
                  ].map((opt) => (
                    <Pressable
                      key={opt.label}
                      onPress={() => {
                        setPostOptionsItem(null);
                        opt.action();
                      }}
                      style={{ paddingVertical: 13, borderBottomWidth: 0.5, borderBottomColor: '#2C2C2E' }}
                    >
                      <Text style={{ fontSize: 15, color: opt.danger ? '#EF4444' : '#FFFFFF', fontWeight: opt.danger ? '600' : '400' }}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            </View>
          </Modal>

          {/* Forgot Password Modal */}
          <Modal
            visible={showForgotPasswordModal}
            transparent={true}
            animationType="slide"
            onRequestClose={() => setShowForgotPasswordModal(false)}
          >
            <View style={styles.modalOverlay}>
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Reset Password</Text>
                  <Pressable onPress={() => {
                    setShowForgotPasswordModal(false);
                    setForgotPasswordEmail('');
                    setForgotPasswordCode('');
                    setNewPasswordReset('');
                    setConfirmPasswordReset('');
                    setShowForgotPasswordStep('email');
                  }}>
                    <X size={24} color="#000" />
                  </Pressable>
                </View>

                <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                  {showForgotPasswordStep === 'email' && (
                    <View style={styles.formGroup}>
                      <Text style={styles.label}>Email Address *</Text>
                      <TextInput
                        style={styles.input}
                        value={forgotPasswordEmail}
                        onChangeText={setForgotPasswordEmail}
                        placeholder="Enter your email address"
                        keyboardType="email-address"
                        autoCapitalize="none"
                      />
                      <Text style={styles.helperText}>We'll send a reset code to this email</Text>
                    </View>
                  )}

                  {showForgotPasswordStep === 'code' && (
                    <View style={styles.formGroup}>
                      <Text style={styles.label}>Verification Code *</Text>
                      <TextInput
                        style={styles.input}
                        value={forgotPasswordCode}
                        onChangeText={setForgotPasswordCode}
                        placeholder="Enter verification code"
                        keyboardType="numeric"
                        maxLength={6}
                      />
                      <Text style={styles.helperText}>Check your email for the verification code</Text>
                    </View>
                  )}

                  {showForgotPasswordStep === 'password' && (
                    <>
                      <View style={styles.formGroup}>
                        <Text style={styles.label}>New Password *</Text>
                        <View style={styles.passwordInputContainer}>
                          <TextInput
                            style={styles.passwordInput}
                            value={newPasswordReset}
                            onChangeText={setNewPasswordReset}
                            placeholder="Enter new password"
                            secureTextEntry={!showNewPasswordReset}
                            autoCapitalize="none"
                          />
                          <Pressable onPress={() => setShowNewPasswordReset(!showNewPasswordReset)}>
                            {showNewPasswordReset ? <EyeOff size={20} color="#666" /> : <Eye size={20} color="#666" />}
                          </Pressable>
                        </View>
                        <Text style={styles.helperText}>Password must be at least 6 characters long</Text>
                      </View>

                      <View style={styles.formGroup}>
                        <Text style={styles.label}>Confirm New Password *</Text>
                        <View style={styles.passwordInputContainer}>
                          <TextInput
                            style={styles.passwordInput}
                            value={confirmPasswordReset}
                            onChangeText={setConfirmPasswordReset}
                            placeholder="Confirm new password"
                            secureTextEntry={!showConfirmPasswordReset}
                            autoCapitalize="none"
                          />
                          <Pressable onPress={() => setShowConfirmPasswordReset(!showConfirmPasswordReset)}>
                            {showConfirmPasswordReset ? <EyeOff size={20} color="#666" /> : <Eye size={20} color="#666" />}
                          </Pressable>
                        </View>
                      </View>
                    </>
                  )}
                </ScrollView>

                <View style={styles.modalFooter}>
                  <Pressable
                    style={[styles.modalButton, styles.cancelButton]}
                    onPress={() => {
                      setShowForgotPasswordModal(false);
                      setForgotPasswordEmail('');
                      setForgotPasswordCode('');
                      setNewPasswordReset('');
                      setConfirmPasswordReset('');
                      setShowForgotPasswordStep('email');
                    }}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.modalButton, styles.saveButton]}
                    onPress={() => {
                      if (showForgotPasswordStep === 'email') {
                        sendForgotPasswordEmail();
                      } else if (showForgotPasswordStep === 'code') {
                        verifyForgotPasswordCode();
                      } else if (showForgotPasswordStep === 'password') {
                        resetPassword();
                      }
                    }}
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.saveButtonText}>
                        {showForgotPasswordStep === 'email' && 'Send Code'}
                        {showForgotPasswordStep === 'code' && 'Verify Code'}
                        {showForgotPasswordStep === 'password' && 'Reset Password'}
                      </Text>
                    )}
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>

          <Modal
            visible={!!postOptionsItem}
            transparent
            animationType="slide"
            onRequestClose={() => setPostOptionsItem(null)}
          >
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' }}>
              <Pressable style={{ flex: 1 }} onPress={() => setPostOptionsItem(null)} />
              <View style={{ backgroundColor: '#1C1C1E', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24, maxHeight: '85%' }}>
                <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: '#52525B', alignSelf: 'center', marginBottom: 14 }} />
                <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
                  <Pressable
                    style={{ flex: 1, backgroundColor: '#2C2C2E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', gap: 6 }}
                    onPress={async () => {
                      const it = postOptionsItem;
                      setPostOptionsItem(null);
                      if (!it) return;
                      const saved = !(it.isSaved || it.saved);
                      setUserPosts((prev) => prev.map((p) => (p.id === it.id ? { ...p, isSaved: saved, saved } : p)));
                      await fetch(`https://infliq-backend-goexperts.onrender.com/api/posts/${it.id}/save`, { method: 'POST' }).catch(() => {});
                    }}
                  >
                    <Bookmark size={22} color="#FFFFFF" fill={postOptionsItem?.isSaved || postOptionsItem?.saved ? '#FFFFFF' : 'none'} />
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '500' }}>{postOptionsItem?.isSaved || postOptionsItem?.saved ? 'Unsave' : 'Save'}</Text>
                  </Pressable>
                  <Pressable
                    style={{ flex: 1, backgroundColor: '#2C2C2E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', gap: 6 }}
                    onPress={() => { setPostOptionsItem(null); Alert.alert('Remix', 'Remix opened for this post.'); }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 18 }}>🔁</Text>
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '500' }}>Remix</Text>
                  </Pressable>
                  <Pressable
                    style={{ flex: 1, backgroundColor: '#2C2C2E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', gap: 6 }}
                    onPress={() => { setPostOptionsItem(null); Alert.alert('QR code', `Post ID: ${postOptionsItem?.id}`); }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 18 }}>⊞</Text>
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '500' }}>QR code</Text>
                  </Pressable>
                </View>
                <ScrollView showsVerticalScrollIndicator={false}>
                  {[
                    { label: 'Create a cutout sticker', action: () => Alert.alert('Cutout Sticker', 'Sticker editor opened.') },
                    { label: 'Share to Facebook', action: () => Alert.alert('Share', 'Shared to Facebook.') },
                    { label: 'Archive', action: () => { setUserPosts((prev) => prev.filter((p) => p.id !== postOptionsItem?.id)); setImageViewerVisible(false); } },
                    { label: postOptionsItem?.hideLikes ? 'Unhide like count' : 'Hide like count', action: () => setUserPosts((prev) => prev.map((p) => (p.id === postOptionsItem?.id ? { ...p, hideLikes: !p.hideLikes } : p))) },
                    { label: postOptionsItem?.hideShares ? 'Hide share count' : 'Unhide share count', action: () => setUserPosts((prev) => prev.map((p) => (p.id === postOptionsItem?.id ? { ...p, hideShares: !p.hideShares } : p))) },
                    { label: postOptionsItem?.commentsDisabled ? 'Turn on commenting' : 'Turn off commenting', action: () => setUserPosts((prev) => prev.map((p) => (p.id === postOptionsItem?.id ? { ...p, commentsDisabled: !p.commentsDisabled } : p))) },
                    { label: 'Suggested products', action: () => Alert.alert('Suggested products', 'Tag products from your catalog.') },
                    { label: 'Edit', action: () => Alert.alert('Edit post', 'Edit caption and tags.') },
                    { label: 'Adjust preview', action: () => Alert.alert('Adjust preview', 'Crop or adjust grid preview.') },
                    { label: 'View Insights', action: () => Alert.alert('Insights', `Likes: ${postOptionsItem?.likes_count || 0} • Comments: ${postOptionsItem?.comments_count || 0}`) },
                    { label: 'Partnership label and ads', action: () => Alert.alert('Partnership', 'Add paid partnership label.') },
                    { label: 'Turn off reuse', action: () => Alert.alert('Reuse', 'Reuse settings updated.') },
                    { label: 'Pin to your main grid', action: () => Alert.alert('Pinned', 'Post pinned to your main grid.') },
                    {
                      label: 'Delete',
                      danger: true,
                      action: async () => {
                        const id = postOptionsItem?.id;
                        setUserPosts((prev) => {
                          const next = prev.filter((p) => p.id !== id);
                          setUserStats((s) => ({ ...s, posts: next.length }));
                          return next;
                        });
                        setImageViewerVisible(false);
                        if (id) {
                          const token = await require('expo-secure-store').getItemAsync('accessToken');
                          await fetch(`https://infliq-backend-goexperts.onrender.com/api/posts/${id}`, {
                            method: 'DELETE',
                            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                          }).catch(() => {});
                          await refreshPosts?.();
                        }
                      },
                    },
                  ].map((opt) => (
                    <Pressable
                      key={opt.label}
                      onPress={() => {
                        setPostOptionsItem(null);
                        opt.action();
                      }}
                      style={{ paddingVertical: 13, borderBottomWidth: 0.5, borderBottomColor: '#2C2C2E' }}
                    >
                      <Text style={{ fontSize: 15, color: opt.danger ? '#EF4444' : '#FFFFFF', fontWeight: opt.danger ? '600' : '400' }}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            </View>
          </Modal>

          {/* Notification Modal */}
          <NotificationModal
            visible={showNotifications}
            onClose={() => setShowNotifications(false)}
          />
        </SafeAreaView>
      </BottomSheetModalProvider>

      <Modal
        visible={showEditProfileModal}
        animationType="slide"
        onRequestClose={() => setShowEditProfileModal(false)}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#EFEFEF' }}>
            <Pressable onPress={() => setShowEditProfileModal(false)}>
              <Text style={{ fontSize: 16, color: '#262626' }}>Cancel</Text>
            </Pressable>
            <Text style={{ fontSize: 17, fontWeight: '700', color: '#000000' }}>Edit profile</Text>
            <Pressable
              onPress={async () => {
                try {
                  const nextName = editName.trim();
                  const nextBio = editBio.trim();
                  await userAPI.updateProfile({ name: nextName, bio: nextBio });
                  await updateUser?.({ name: nextName, bio: nextBio });
                  setShowEditProfileModal(false);
                } catch (e: any) {
                  Alert.alert('Error', e?.message || 'Could not update profile');
                }
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: '700', color: '#5F03FF' }}>Done</Text>
            </Pressable>
          </View>
          <ScrollView style={{ flex: 1, padding: 16 }} keyboardShouldPersistTaps="handled">
            <View style={{ alignItems: 'center', marginBottom: 24 }}>
              <Pressable onPress={handleImagePicker} style={{ alignItems: 'center' }}>
                <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: '#EFEFEF', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
                  <User size={40} color="#8E8E8E" />
                </View>
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#5F03FF' }}>Edit picture or avatar</Text>
              </Pressable>
            </View>
            <Text style={{ fontSize: 13, color: '#8E8E8E', marginBottom: 6 }}>Name</Text>
            <TextInput
              value={editName}
              onChangeText={setEditName}
              placeholder="Name"
              style={{ borderBottomWidth: 1, borderBottomColor: '#DBDBDB', paddingVertical: 10, fontSize: 16, marginBottom: 20, color: '#000' }}
            />
            <Text style={{ fontSize: 13, color: '#8E8E8E', marginBottom: 6 }}>Username</Text>
            <TextInput
              value={user?.username || ''}
              editable={false}
              style={{ borderBottomWidth: 1, borderBottomColor: '#EFEFEF', paddingVertical: 10, fontSize: 16, marginBottom: 20, color: '#8E8E8E' }}
            />
            <Text style={{ fontSize: 13, color: '#8E8E8E', marginBottom: 6 }}>Bio</Text>
            <TextInput
              value={editBio}
              onChangeText={setEditBio}
              placeholder="Bio"
              multiline
              style={{ borderBottomWidth: 1, borderBottomColor: '#DBDBDB', paddingVertical: 10, fontSize: 16, minHeight: 70, color: '#000' }}
            />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </GestureHandlerRootView>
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
    marginTop: 16,
    fontSize: 16,
    color: '#8e8e8e',
  },
  guestTitle: {
    marginTop: 16,
    fontSize: 20,
    fontWeight: '600',
    color: '#000',
  },
  guestCopy: {
    marginTop: 8,
    fontSize: 15,
    color: '#8e8e8e',
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  guestButton: {
    marginTop: 20,
    backgroundColor: '#0095f6',
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 8,
  },
  guestButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: '#dbdbdb',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  username: {
    fontSize: 22,
    fontWeight: '600',
    color: '#000',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  headerButton: {
    padding: 4,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  profileSection: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarContainer: {
    marginRight: 28,
    position: 'relative',
  },
  avatar: {
    width: 86,
    height: 86,
    borderRadius: 43,
  },
  avatarPlaceholder: {
    backgroundColor: '#efefef',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarLoading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 43,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsRow: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
  },
  statLabel: {
    fontSize: 13,
    color: '#8e8e8e',
    marginTop: 2,
  },
  bioSection: {
    marginBottom: 12,
  },
  displayName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    marginBottom: 2,
  },
  bio: {
    fontSize: 14,
    color: '#000',
    lineHeight: 18,
    marginBottom: 2,
  },
  website: {
    fontSize: 14,
    color: '#00376b',
    marginBottom: 2,
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  editProfileButton: {
    flex: 1,
    backgroundColor: '#efefef',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  editProfileText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
  },
  shareProfileButton: {
    flex: 1,
    backgroundColor: '#efefef',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  shareProfileText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
  },
  suggestPeopleButton: {
    backgroundColor: '#efefef',
    padding: 6,
    borderRadius: 6,
  },
  highlightsContainer: {
    borderBottomWidth: 0.5,
    borderBottomColor: '#dbdbdb',
    paddingVertical: 12,
  },
  highlightsContent: {
    paddingHorizontal: 16,
  },
  highlightItem: {
    alignItems: 'center',
    marginRight: 16,
  },
  newHighlightCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1.5,
    borderColor: '#dbdbdb',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  highlightText: {
    fontSize: 12,
    color: '#000',
  },
  tabsContainer: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    borderBottomColor: '#dbdbdb',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: '#5F03FF',
  },
  contentContainer: {
    flex: 1,
  },
  gridContainer: {
    paddingTop: 8,
    paddingHorizontal: 14,
  },
  gridWrapper: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingTop: 8,
    paddingHorizontal: 14,
    gap: 12,
  },
  gridItem: {
    width: (width - 40) / 2,
    height: ((width - 40) / 2) * 1.15,
    position: 'relative',
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#F3F4F6',
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  videoIcon: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  carouselIcon: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  carouselDots: {
    flexDirection: 'row',
    gap: 2,
  },
  carouselDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#fff',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  emptyIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: '#dbdbdb',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 28,
    fontWeight: '300',
    color: '#000',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#8e8e8e',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 24,
  },
  shareFirstPhotoButton: {
    backgroundColor: '#0095f6',
    paddingVertical: 8,
    paddingHorizontal: 24,
    borderRadius: 6,
  },
  shareFirstPhotoText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  taggedEmptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  taggedIcon: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: '#dbdbdb',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  taggedTitle: {
    fontSize: 28,
    fontWeight: '300',
    color: '#000',
    marginBottom: 8,
  },
  taggedSubtitle: {
    fontSize: 14,
    color: '#8e8e8e',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 24,
  },
  brandActionButton: {
    backgroundColor: '#F59E0B',
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 8,
    marginTop: 16,
    minWidth: 200,
    alignItems: 'center',
  },
  brandActionButtonSecondary: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    marginTop: 12,
  },
  brandActionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  brandActionButtonTextSecondary: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F59E0B',
  },
  bottomSheetContent: {
    flex: 1,
    backgroundColor: '#fff',
  },
  bottomSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#dbdbdb',
  },
  bottomSheetTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  doneButton: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0095f6',
  },
  editForm: {
    flex: 1,
  },
  editAvatarSection: {
    alignItems: 'center',
    paddingVertical: 24,
    borderBottomWidth: 0.5,
    borderBottomColor: '#dbdbdb',
  },
  editAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    marginBottom: 12,
  },
  changePhotoText: {
    fontSize: 14,
    color: '#0095f6',
    fontWeight: '600',
  },
  disabledText: {
    color: '#8e8e8e',
  },
  formGroup: {
    borderBottomWidth: 0.5,
    borderBottomColor: '#dbdbdb',
    paddingHorizontal: 16,
    paddingVertical: 6,
    marginBottom: 2,
  },
  label: {
    fontSize: 16,
    color: '#8e8e8e',
    marginBottom: 4,
  },
  input: {
    fontSize: 16,
    color: '#000',
    paddingVertical: 4,
  },
  textArea: {
    minHeight: 60,
    textAlignVertical: 'top',
  },
  helperText: {
    fontSize: 12,
    color: '#8e8e8e',
    marginTop: 4,
  },
  characterCount: {
    fontSize: 12,
    color: '#8e8e8e',
    textAlign: 'right',
    marginTop: 4,
  },
  settingsList: {
    flex: 1,
  },
  settingsItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 16,
  },
  settingItemWithSwitch: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  settingsText: {
    fontSize: 16,
    color: '#000',
  },
  divider: {
    height: 0.5,
    backgroundColor: '#dbdbdb',
    marginVertical: 8,
  },
  editFormContent: {
    paddingBottom: 50,
  },
  lastFormGroup: {
    marginBottom: 30,
  },
  imageViewerContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageViewerHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 100,
    paddingTop: 50,
    paddingHorizontal: 16,
    zIndex: 10,
  },
  closeImageViewer: {
    alignSelf: 'flex-end',
    padding: 8,
  },
  imageViewerSlide: {
    width: width,
    height: height,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullImage: {
    width: width,
    height: width,
    maxHeight: height * 0.8,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
  },
  userListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#f0f0f0',
  },
  userListAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
  },
  userListInfo: {
    flex: 1,
  },
  userListName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 2,
  },
  userListUsername: {
    fontSize: 14,
    color: '#666',
  },
  emptyListContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  emptyListTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyListSubtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
  },
  unfollowButton: {
    backgroundColor: '#f5f5f5',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  unfollowButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  listContent: {
    flexGrow: 1,
  },
  fliqProfileItem: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  fliqProfileText: {
    fontSize: 16,
    lineHeight: 22,
    color: '#000',
    marginBottom: 12,
  },
  fliqProfileStats: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 8,
  },
  fliqProfileStat: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  fliqProfileTime: {
    fontSize: 12,
    color: '#999',
  },
  // Verified Modal Styles
  verifiedModalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  verifiedModalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    width: '100%',
    maxHeight: '80%',
    padding: 20,
  },
  verifiedModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  verifiedModalTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
  },
  verifiedModalClose: {
    padding: 4,
  },
  verifiedModalSubtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 20,
    textAlign: 'center',
  },
  verifiedOptionsList: {
    maxHeight: 400,
  },
  verifiedOption: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  verifiedOptionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  verifiedBadgeIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  verifiedOptionInfo: {
    flex: 1,
  },
  verifiedOptionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    marginBottom: 4,
  },
  verifiedOptionSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  verifiedOptionContent: {
    marginLeft: 52,
  },
  verifiedOptionDescription: {
    fontSize: 14,
    color: '#000',
    lineHeight: 20,
    marginBottom: 12,
  },
  verifiedPricing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  verifiedPrice: {
    fontSize: 16,
    fontWeight: '600',
    color: '#3B82F6',
  },
  verifiedPriceYear: {
    fontSize: 16,
    fontWeight: '600',
    color: '#10B981',
  },
  verifiedModalFooter: {
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  verifiedApplyButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  verifiedApplyButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  // New Settings Styles
  settingsContainer: {
    flex: 1,
    backgroundColor: '#fff',
    height: '100%',
  },
  settingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#dbdbdb',
    backgroundColor: '#fff',
    zIndex: 10,
  },
  settingsTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
  },
  settingsScrollView: {
    flex: 1,
    backgroundColor: '#fff',
  },
  settingsContent: {
    paddingBottom: 300,
    paddingHorizontal: 16,
    paddingTop: 16,
    minHeight: '100%',
  },
  settingsSection: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 12,
    paddingHorizontal: 0, // Removed duplicate padding since parent has padding
  },
  newSettingsSection: {
    marginTop: 24,
    paddingHorizontal: 0,
  },
  newSectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#000',
    textTransform: 'uppercase',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  newSettingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: '#e5e7eb',
  },
  settingItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  newSettingText: {
    fontSize: 16,
    color: '#000',
    fontWeight: '400',
  },
  logoutItem: {
    marginTop: 8,
  },
  logoutText: {
    fontSize: 16,
    color: '#000',
    fontWeight: '400',
  },
  badgeIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginRight: 4,
  },
  verifiedOptionContentNew: {
    flex: 1,
  },
  verifiedSubtext: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  verifiedPriceNew: {
    fontSize: 13,
    color: '#000',
    fontWeight: '600',
    marginTop: 4,
  },
  nestedItem: {
    paddingLeft: 32,
  },
  settingTextContainer: {
    flex: 1,
    marginLeft: 12,
  },
  settingsSubtext: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  radioGroup: {
    marginTop: 8,
  },
  radioOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#dbdbdb',
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#0095f6',
  },
  radioLabel: {
    fontSize: 16,
    color: '#000',
  },
  dangerItem: {
    borderLeftWidth: 3,
    borderLeftColor: '#EF4444',
  },
  dangerText: {
    color: '#EF4444',
  },
  // Personal Information Display Styles
  personalInfoContainer: {
    marginTop: 8,
    marginBottom: 8,
  },
  personalInfoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    gap: 8,
  },
  personalInfoText: {
    fontSize: 14,
    color: '#666',
    flex: 1,
  },
  // Clickable Field Styles
  clickableField: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  clickableInput: {
    flex: 1,
    color: '#000',
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    width: '100%',
    maxHeight: '80%',
    maxWidth: 400,
  },
  modalBody: {
    maxHeight: 400,
    paddingHorizontal: 20,
  },
  modalFooter: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  saveButton: {
    backgroundColor: '#0095f6',
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  currentValue: {
    fontSize: 16,
    color: '#666',
    paddingVertical: 8,
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  passwordInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#dbdbdb',
    borderRadius: 8,
    paddingHorizontal: 12,
    backgroundColor: '#fff',
  },
  passwordInput: {
    flex: 1,
    fontSize: 16,
    color: '#000',
    paddingVertical: 12,
  },
});

export default ProfileScreen;


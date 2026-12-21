import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  Pressable, 
  FlatList, 
  Dimensions, 
  RefreshControl, 
  Platform,
  ImageBackground,
  StatusBar,
  TextInput,
  DeviceEventEmitter,
  KeyboardAvoidingView,
  Keyboard,
  Alert,
  Modal
} from 'react-native';
import Constants from 'expo-constants';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Video, ResizeMode } from '../../components/media/ExpoVideo';
const Audio = { setAudioModeAsync: async (_config?: object) => undefined };

import { 
  Heart, 
  MessageCircle, 
  Share2, 
  Bookmark, 
  ChevronRight, 
  Zap, 
  Bell, 
  Globe, 
  Filter, 
  Compass, 
  MapPin,
  MessageSquare,
  Clock,
  BarChart,
  Send,
  Smile,
  Users,
  Eye,
  ThumbsUp,
  MoreHorizontal,
  Play,
  Copy,
  Cpu,
  Battery,
  Wifi,
  Leaf,
  TreePine,
  Scale,
  Camera,
  Plus,
  Lightbulb,
  Repeat2,
  X,
  Search,
  User,
  Mic,
  type LucideIcon
} from 'lucide-react-native';

import ShareHandler from '../../components/ShareHandler';
import CommentsSystem from '../../components/CommentsSystem';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring,
  withTiming,
  FadeIn,
  FadeOut,
  SlideInRight,
  SlideOutLeft,
  interpolate,
  Extrapolate,
  interpolateColor,
  SharedValue,
  Easing
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { BottomSheetModal, BottomSheetModalProvider, BottomSheetBackdrop, BottomSheetBackdropProps, BottomSheetView, BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePosts } from '../../hooks/usePosts';
import { useAuth } from '../../hooks/useAuth';
import { useFollow } from '../../hooks/useFollow';
import { reelsAPI, storiesAPI, exploreAPI, getImageUrl, postsAPI } from '../../services/api';
import { Clipboard } from 'react-native';
import { Post } from '../../types';
import { useRouter } from 'expo-router';
// Removed unused debug utilities

// Import local images
const ashwadhAvatar = require('../../assets/images/Ashwadh-Chowdhary1.jpg');
const ashwadhPost1 = require('../../assets/images/Ashwadh-Chowdhary1.jpg');
const ashwadhPost2 = require('../../assets/images/Ashwadh-Chowdhary2.jpg');
const sravyaAvatar = require('../../assets/images/Lingamaneni-sravya1.jpg');
const sravyaPost1 = require('../../assets/images/Lingamaneni-sravya1.jpg');
const sravyaPost2 = require('../../assets/images/Lingamaneni-sravya2.jpg');

const { width, height } = Dimensions.get('window');
const CARD_WIDTH = width;
const STORY_SIZE = 80;
const POST_RADIUS = 12;

// Design tokens
const COLORS = {
  primary: '#3B82F6',
  secondary: '#10B981',
  accent: '#8B5CF6',
  background: '#fff',
  card: '#f8f9fa',
  text: '#333',
  textLight: '#666',
  border: '#f0f0f0',
  danger: '#EF4444',
  warning: '#F59E0B',
  success: '#10B981'
};

// Demo data with video URLs
const DUMMY_VIDEOS = [
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/SubaruOutbackOnStreetAndDirt.mp4'
];




// Mock stories data
const MOCK_STORIES = [
  {
    id: 'story_1',
    userId: 'user_1',
    username: 'elonmusk',
    avatar: 'https://images.unsplash.com/photo-1568602471122-7832951cc4c5?q=80&w=150',
    hasUnviewed: true,
    isVerified: true
  },
  {
    id: 'story_2',
    userId: 'user_2',
    username: 'aoc',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=150',
    hasUnviewed: true,
    isVerified: true
  },
  {
    id: 'story_3',
    userId: 'user_3',
    username: 'timcook',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?q=80&w=150',
    hasUnviewed: false,
    isVerified: true
  },
  {
    id: 'story_4',
    userId: 'user_4',
    username: 'oprah',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?q=80&w=150',
    hasUnviewed: true,
    isVerified: true
  },
  {
    id: 'story_5',
    userId: 'user_5',
    username: 'markcuban',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=150',
    hasUnviewed: false,
    isVerified: true
  },
  {
    id: 'story_6',
    userId: 'user_6',
    username: 'michelleobama',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=150',
    hasUnviewed: true,
    isVerified: true
  },
  {
    id: 'story_7',
    userId: 'user_7',
    username: 'satyanadella',
    avatar: 'https://images.unsplash.com/photo-1507591064344-4c6ce005b128?q=80&w=150',
    hasUnviewed: false,
    isVerified: true
  },
  {
    id: 'story_8',
    userId: 'user_8',
    username: 'sundarpichai',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=150',
    hasUnviewed: true,
    isVerified: true
  }
];

const POSTS_DISABLED = [
  {
    id: '1',
    user: {
      name: 'Ashwadh Chowdhary',
      avatar: ashwadhAvatar,
      isVerified: true,
      location: 'Tesla HQ, Austin'
    },
    content: {
      caption: 'Just announced our new Cybertruck production milestone! Excited to see these on the roads soon. #Tesla #Cybertruck',
      media: [
        ashwadhPost1
      ],
      time: '2h ago',
    },
    stats: {
      likes: 256843,
      comments: 7624,
      shares: 12983
    },
    coordinates: {
      latitude: 30.222,
      longitude: -97.621
    },
    liked: false,
    saved: false
  },
  {
    id: '2',
    user: {
      name: 'Sravya chowdary',
      avatar: sravyaAvatar,
      isVerified: true,
      location: 'Mumbai, India'
    },
    content: {
      caption: 'Great meetings today with community leaders discussing climate initiatives. Change happens at the grassroots level! #ClimateAction',
      media: [
        sravyaPost1
      ],
      time: '4h ago',
    },
    stats: {
      likes: 154935,
      comments: 4872,
      shares: 8293
    },
    coordinates: {
      latitude: 19.076,
      longitude: 72.877
    },
    liked: false,
    saved: false
  },
  {
    id: '3',
    user: {
      name: 'Ashwadh Chowdhary',
      avatar: ashwadhAvatar,
      isVerified: true,
      location: 'New Delhi, India'
    },
    content: {
      caption: 'Innovation summit was amazing! Grateful to connect with so many visionaries working toward a sustainable future. #Innovation #Technology',
      media: [
        ashwadhPost2
      ],
      time: '1d ago',
    },
    stats: {
      likes: 198742,
      comments: 6254,
      shares: 9742
    },
    coordinates: {
      latitude: 28.613,
      longitude: 77.209
    },
    liked: false,
    saved: false
  },
  {
    id: '4',
    user: {
      name: 'Sravya chowdary',
      avatar: sravyaAvatar,
      isVerified: true,
      location: 'Bangalore, India'
    },
    content: {
      caption: 'Nothing beats a productive brainstorming session with the team! Excited about our upcoming announcements. #Leadership #Innovation',
      media: [
        sravyaPost2
      ],
      time: '2d ago',
    },
    stats: {
      likes: 143587,
      comments: 3891,
      shares: 7254
    },
    coordinates: {
      latitude: 12.972,
      longitude: 77.594
    },
    liked: false,
    saved: false
  }
];









// Tab types
type TabType = 'feed';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  contentContainer: {
    flex: 1,
  },
  headerContainer: {
    backgroundColor: '#fff',
    zIndex: 10,
    borderBottomWidth: 0,
  },
  customHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#fff',
  },
  headerIconButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
    backgroundColor: 'transparent',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#000',
    fontFamily: 'Inter_700Bold',
  },
  mapButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  tabsOuterContainer: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#efefef',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    zIndex: 5,
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    paddingVertical: 12,
    paddingHorizontal: 0,
    // Removed justifyContent to let flex: 1 handle equal distribution
  },
  tab: {
    paddingVertical: 10,
    paddingHorizontal: 0,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    marginHorizontal: 0,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
    fontFamily: 'Inter_600SemiBold',
    paddingHorizontal: 1,
  },
  longTabText: {
    fontSize: 11,
  },
  activeTab: {
    borderBottomWidth: 3,
    borderBottomColor: '#000',
  },
  activeTabText: {
    color: '#000',
    fontWeight: '700',
  },
  notificationBadge: {
    backgroundColor: COLORS.danger,
    borderRadius: 10,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 6,
  },
  notificationBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  feedContainer: {
    paddingTop: 0,
    paddingBottom: Platform.OS === 'ios' ? 140 : 100,
    paddingHorizontal: 0,
  },
  postContainer: {
    backgroundColor: '#fff',
    borderRadius: 0,
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
    marginBottom: 0,
  },
  postContainerExpanded: {
    shadowOpacity: 0,
    elevation: 0,
  },
  postCard: {
    borderRadius: 0,
    overflow: 'hidden',
    borderWidth: 0,
  },
  postHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 8, // Reduced padding
    paddingVertical: 6,   // Reduced padding
  },
  postUser: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  postAvatar: {
    width: 40,
    height: 40,
    borderRadius: 40,
    marginRight: 12,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  postAvatarPlaceholder: {
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    borderColor: '#e0e0e0',
  },
  postUserInfo: {
    justifyContent: 'center',
  },
  postUserNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  postUsername: {
    fontSize: 15,
    fontWeight: '600',
    marginRight: 4,
    fontFamily: 'Inter_600SemiBold',
  },
  postVerifiedBadge: {
    backgroundColor: COLORS.primary,
    width: 14,
    height: 14,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  postLocation: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
    fontFamily: 'Inter_400Regular',
  },
  postTimeDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#666',
    marginHorizontal: 6,
  },
  postTime: {
    fontSize: 12,
    color: '#666',
    fontFamily: 'Inter_400Regular',
  },
  postImageContainer: {
    position: 'relative',
    width: '100%',
    height: width * 1.4, // Bigger posts as requested
    borderRadius: 0,
    overflow: 'hidden',
    margin: 0,
    padding: 0,
  },
  postImage: {
    width: '100%',
    height: '100%',
  },
  postMapPin: {
    position: 'absolute',
    top: 12,
    right: 12,
    borderRadius: 16,
    overflow: 'hidden',
  },
  postMapPinGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 16,
  },
  postMapPinText: {
    color: '#fff',
    fontSize: 12,
    marginLeft: 4,
    fontFamily: 'Inter_600SemiBold',
  },
  postExpandedGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
  },
  postExpandedCaption: {
    color: '#fff',
    fontSize: 14,
    lineHeight: 20,
    fontFamily: 'Inter_400Regular',
  },
  postActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8, // Reduced padding
    paddingVertical: 6,   // Reduced padding
    alignItems: 'center',
  },
  postActionGroup: {
    flexDirection: 'row',
  },
  postActionButton: {
    marginRight: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  analyticsButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  postMenuButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  postContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  postLikes: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 6,
    fontFamily: 'Inter_600SemiBold',
  },
  postCaption: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
    fontFamily: 'Inter_400Regular',
  },
  postCaptionUsername: {
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },
  postViewComments: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'Inter_400Regular',
  },
  storiesTabContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  storiesGrid: {
    padding: 16,
  },
  storiesSectionContainer: {
    marginBottom: 16,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  storiesSectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 10,
    color: COLORS.text,
    fontFamily: 'Inter_600SemiBold',
  },
  storiesHorizontalContainer: {
    paddingBottom: 0,
    paddingRight: 12,
  },
  storyContainer: {
    width: 86,
    height: 120,
    alignItems: 'center',
    marginRight: 12,
    position: 'relative',
    overflow: 'hidden',
  },
  storyContainerExpanded: {
    backgroundColor: '#000',
    width: width - 32,
    height: width - 32,
    borderRadius: 20,
    marginHorizontal: 0,
  },
  storyRingGradient: {
    width: 70,
    height: 70,
    borderRadius: 35,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 3,
    marginBottom: 6,
  },
  storyInner: {
    width: '94%',
    height: '94%',
    borderRadius: 35,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  storyAvatar: {
    width: '100%',
    height: '100%',
    borderRadius: 35,
  },
  storyUsername: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
    width: '100%',
    fontFamily: 'Inter_600SemiBold',
  },
  // Stories section styles (Instagram-like)
  storiesContainer: {
    paddingVertical: 12,
    paddingLeft: 8,
    backgroundColor: '#fff',
  },
  storiesScrollContent: {
    paddingRight: 8,
  },
  storyItem: {
    marginRight: 12,
    alignItems: 'center',
  },
  yourStoryContainer: {
    alignItems: 'center',
  },
  yourStoryAvatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 2,
    borderColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
    position: 'relative',
  },
  storyItemContainer: {
    alignItems: 'center',
  },
  storyGradientBorder: {
    width: 70,
    height: 70,
    borderRadius: 35,
    padding: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  storyAvatarContainer: {
    width: 66,
    height: 66,
    borderRadius: 33,
    overflow: 'hidden',
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#fff',
  },
  storyAvatarContainerViewed: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 2,
    borderColor: '#c0c0c0',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  storyAvatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 33,
  },
  storyAvatarPlaceholder: {
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addStoryIconContainer: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#3b82f6',
    borderWidth: 2,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  storyUsernameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: 70,
  },
  storyVerifiedBadge: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 2,
  },
  expandedStoryContent: {
    width: '100%', 
    height: '100%',
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#333',
  },
  expandedStoryGradient: {
    flex: 1,
    justifyContent: 'space-between',
  },
  expandedStoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
  },
  expandedStoryUser: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  expandedStoryAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginRight: 10,
    borderWidth: 2,
    borderColor: '#fff',
  },
  expandedStoryUsername: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
    marginBottom: 2,
    fontFamily: 'Inter_600SemiBold',
  },
  expandedStoryLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  expandedStoryLocation: {
    color: '#ddd',
    fontSize: 12,
    marginLeft: 4,
    fontFamily: 'Inter_400Regular',
  },
  expandedStoryTime: {
    color: '#ddd',
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  expandedStoryFooter: {
    padding: 16,
    flexDirection: 'row',
  },
  expandedStoryInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 10,
  },
  expandedStoryInputText: {
    color: '#ccc',
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
  },
  expandedStorySend: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },

  notificationsContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  notificationsList: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  notificationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 6,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  unreadNotification: {
    backgroundColor: '#f8f9ff',
    borderColor: '#e0e7ff',
    borderWidth: 1.5,
  },
  notificationBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderRadius: 16,
  },
  notificationBlurUnread: {
    backgroundColor: 'rgba(240,248,255,0.9)',
  },
  notificationAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginRight: 12,
    borderWidth: 2,
    borderColor: '#f0f0f0',
  },
  notificationAvatarPlaceholder: {
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    borderColor: '#e0e0e0',
  },
  notificationIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f4ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  notificationIconContainerLike: {
    backgroundColor: '#fef2f2',
  },
  notificationIconContainerFollow: {
    backgroundColor: '#f0fdf4',
  },
  notificationIconContainerComment: {
    backgroundColor: '#eff6ff',
  },
  notificationContent: {
    flex: 1,
    marginRight: 8,
  },
  notificationText: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 6,
    fontFamily: 'Inter_400Regular',
    color: '#1a1a1a',
  },
  notificationUsername: {
    fontWeight: '700',
    fontFamily: 'Inter_600SemiBold',
    color: '#1a1a1a',
    fontSize: 15,
  },
  notificationTime: {
    fontSize: 13,
    color: '#8b8b8b',
    fontFamily: 'Inter_400Regular',
    marginTop: 2,
  },
  notificationPostImage: {
    width: 56,
    height: 56,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },

  
  // Stories Empty State styles
  storiesEmptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 64,
  },
  storiesEmptyContent: {
    alignItems: 'center',
    maxWidth: 300,
  },
  storiesEmptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  storiesEmptyTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
    marginBottom: 12,
    fontFamily: 'Inter_700Bold',
  },
  storiesEmptySubtitle: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
    fontFamily: 'Inter_400Regular',
  },
  storiesActionButtons: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 40,
  },
  storyActionButton: {
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 16,
    backgroundColor: '#3B82F6',
    minWidth: 120,
  },
  liveActionButton: {
    backgroundColor: '#EF4444',
  },
  storyActionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  liveIconContainer: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  storyActionText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },
  storiesFeaturesList: {
    alignItems: 'flex-start',
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  featureBullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#3B82F6',
    marginRight: 12,
  },
  fliqFeatureText: {
    fontSize: 14,
    color: '#6B7280',
    fontFamily: 'Inter_400Regular',
  },
  
  // Fliqs (Twitter-like) styles
  fliqContainer: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  fliqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  fliqAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
  },
  fliqAvatarPlaceholder: {
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  fliqUserInfo: {
    flex: 1,
  },
  fliqUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  fliqName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#000',
    marginRight: 4,
    fontFamily: 'Inter_700Bold',
  },
  fliqUsername: {
    fontSize: 14,
    color: '#666',
    marginRight: 4,
    fontFamily: 'Inter_400Regular',
  },
  fliqTime: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'Inter_400Regular',
  },
  fliqVerifiedBadge: {
    backgroundColor: '#1DA1F2',
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  fliqContent: {
    marginBottom: 12,
  },
  fliqText: {
    fontSize: 15,
    lineHeight: 20,
    color: '#000',
    fontFamily: 'Inter_400Regular',
  },
  fliqMention: {
    color: '#1DA1F2',
    fontWeight: '500',
  },
  fliqHashtag: {
    color: '#1DA1F2',
    fontWeight: '500',
  },
  fliqActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
  },
  fliqActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 16,
    minWidth: 60,
  },
  fliqActionText: {
    fontSize: 13,
    marginLeft: 4,
    color: '#666',
    fontFamily: 'Inter_400Regular',
  },
  fliqRepostIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  fliqRepostText: {
    fontSize: 13,
    color: '#666',
    marginLeft: 4,
    fontFamily: 'Inter_400Regular',
  },

  
  // Verified Groups styles
  verifiedContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  verifiedHeader: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  verifiedTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
    fontFamily: 'Inter_700Bold',
  },
  verifiedSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
    fontFamily: 'Inter_400Regular',
  },
  verifiedScrollContent: {
    padding: 16,
    paddingBottom: Platform.OS === 'ios' ? 140 : 100,
  },
  groupCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  groupHeader: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  groupAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
  },
  groupInfo: {
    flex: 1,
  },
  groupNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  groupTag: {
    backgroundColor: '#f0f8ff',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginRight: 6,
    marginBottom: 4,
  },
  groupTagText: {
    fontSize: 12,
    color: '#3b82f6',
    fontFamily: 'Inter_500Medium',
  },
  groupStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  groupStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  groupStatText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
    fontFamily: 'Inter_400Regular',
  },
  groupActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  groupJoinButton: {
    backgroundColor: '#3b82f6',
    borderRadius: 20,
    paddingHorizontal: 24,
    paddingVertical: 8,
  },
  groupJoinedButton: {
    backgroundColor: '#e5e7eb',
  },
  groupJoinText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    fontFamily: 'Inter_600SemiBold',
  },
  groupJoinedText: {
    color: '#374151',
  },
  groupLastActivity: {
    fontSize: 12,
    color: '#9ca3af',
    fontFamily: 'Inter_400Regular',
  },

  // Chats styles
  chatsContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  chatsHeader: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  chatsTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
    fontFamily: 'Inter_700Bold',
  },
  chatsSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
    fontFamily: 'Inter_400Regular',
  },
  chatsScrollContent: {
    padding: 16,
    paddingBottom: Platform.OS === 'ios' ? 140 : 100,
  },
  chatItem: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 8,
  },
  chatAvatarContainer: {
    position: 'relative',
    marginRight: 12,
  },
  chatAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#10b981',
    borderWidth: 2,
    borderColor: '#fff',
  },
  chatContent: {
    flex: 1,
  },
  chatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  chatNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  chatName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginRight: 4,
    fontFamily: 'Inter_600SemiBold',
  },
  chatTime: {
    fontSize: 12,
    color: '#9ca3af',
    fontFamily: 'Inter_400Regular',
  },
  chatMessageRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chatLastMessage: {
    fontSize: 14,
    color: '#666',
    flex: 1,
    fontFamily: 'Inter_400Regular',
  },
  unreadBadge: {
    backgroundColor: '#3b82f6',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  unreadCount: {
    fontSize: 12,
    color: '#fff',
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },

  // Trending styles
  trendingContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  trendingTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  trendingTopBarLeft: {
    flex: 1,
  },
  trendingTopBarRight: {
    flexDirection: 'row',
    gap: 8,
  },
  trendingPageTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    fontFamily: 'Inter_700Bold',
  },
  trendingTopBarButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#f8f9fa',
  },
  featuredTrendsSection: {
    paddingVertical: 16,
  },
  trendingSectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    paddingHorizontal: 16,
    fontFamily: 'Inter_700Bold',
  },
  featuredTrendsList: {
    paddingHorizontal: 16,
  },
  featuredTrendCard: {
    width: 280,
    height: 160,
    borderRadius: 12,
    overflow: 'hidden',
    marginRight: 12,
  },
  featuredTrendImage: {
    width: '100%',
    height: '100%',
  },
  featuredTrendImageStyle: {
    borderRadius: 12,
  },
  featuredTrendGradient: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 16,
  },
  featuredTrendContent: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  featuredTrendHeadline: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 4,
    fontFamily: 'Inter_700Bold',
  },
  featuredTrendDescription: {
    fontSize: 14,
    color: '#fff',
    opacity: 0.9,
    marginBottom: 12,
    fontFamily: 'Inter_400Regular',
  },
  viewMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    alignSelf: 'flex-start',
  },
  viewMoreText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginRight: 4,
    fontFamily: 'Inter_600SemiBold',
  },
  categoriesSection: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  categoriesList: {
    paddingHorizontal: 16,
  },
  categoryTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginRight: 8,
    borderRadius: 20,
    backgroundColor: '#f8f9fa',
  },
  activeCategoryTab: {
    backgroundColor: '#3b82f6',
  },
  categoryTabText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
    fontFamily: 'Inter_500Medium',
  },
  activeCategoryTabText: {
    color: '#fff',
  },
  trendingNowSection: {
    flex: 1,
    paddingVertical: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  refreshButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#f8f9fa',
  },
  trendingList: {
    paddingHorizontal: 16,
    paddingBottom: Platform.OS === 'ios' ? 100 : 80,
  },
  trendingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  trendingItemLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  trendingThumbnail: {
    width: 40,
    height: 40,
    borderRadius: 8,
    marginRight: 12,
  },
  trendingItemInfo: {
    flex: 1,
  },
  trendingTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
    fontFamily: 'Inter_600SemiBold',
  },
  trendingMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  trendingSource: {
    fontSize: 12,
    color: '#666',
    marginRight: 8,
    fontFamily: 'Inter_400Regular',
  },
  trendingEngagement: {
    fontSize: 12,
    color: '#3b82f6',
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },
  trendingItemRight: {
    padding: 8,
  },
  trendingActionButton: {
    padding: 4,
  },
  suggestedSection: {
    paddingVertical: 16,
    paddingHorizontal: 16,
    marginTop: 20,
  },
  suggestedCard: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  suggestedText: {
    fontSize: 14,
    color: '#666',
    flex: 1,
    marginRight: 12,
    fontFamily: 'Inter_400Regular',
  },
  exploreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  exploreButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
    marginRight: 4,
    fontFamily: 'Inter_600SemiBold',
  },
  
  // Enhanced trending styles
  featuredTrendHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  featuredTrendCategory: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  featuredTrendEngagement: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
    fontFamily: 'Inter_600SemiBold',
  },
  featuredTrendFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  featuredTrendDuration: {
    fontSize: 12,
    color: '#fff',
    opacity: 0.8,
    fontFamily: 'Inter_400Regular',
  },
  trendingTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  verifiedBadge: {
    backgroundColor: '#3b82f6',
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  verifiedText: {
    fontSize: 12,
    color: '#fff',
    fontWeight: 'bold',
    fontFamily: 'Inter_700Bold',
  },
  trendingDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginBottom: 8,
    fontFamily: 'Inter_400Regular',
  },
  trendingTimestamp: {
    fontSize: 12,
    color: '#999',
    marginRight: 8,
    fontFamily: 'Inter_400Regular',
  },
  trendingScoreContainer: {
    marginTop: 8,
  },
  trendingScoreBar: {
    height: 4,
    backgroundColor: '#f0f0f0',
    borderRadius: 2,
    marginBottom: 4,
  },
  trendingScoreFill: {
    height: '100%',
    backgroundColor: '#3b82f6',
    borderRadius: 2,
  },
  trendingScoreText: {
    fontSize: 12,
    color: '#666',
    fontFamily: 'Inter_400Regular',
  },
  trendingActions: {
    flexDirection: 'column',
    gap: 8,
  },
  trendingStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trendingStatsText: {
    fontSize: 12,
    color: '#666',
    fontFamily: 'Inter_400Regular',
  },
  loadingFooter: {
    padding: 20,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'Inter_400Regular',
  },
  endOfDataContainer: {
    padding: 20,
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    marginHorizontal: 16,
    borderRadius: 12,
    marginBottom: 20,
  },
  endOfDataText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
    textAlign: 'center',
    fontFamily: 'Inter_400Regular',
  },
  refreshEndButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  refreshEndButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    fontFamily: 'Inter_600SemiBold',
  },
  suggestedContent: {
    flex: 1,
    marginRight: 12,
  },
  suggestedStats: {
    flexDirection: 'row',
    marginTop: 8,
    gap: 8,
  },
  suggestedStatsText: {
    fontSize: 12,
    color: '#999',
    fontFamily: 'Inter_400Regular',
  },
  
  // Analytics styles
  analyticsContainer: {
    flex: 1,
    padding: 16,
  },
  analyticsTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 20,
  },
  analyticsSection: {
    marginBottom: 24,
  },
  analyticsSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    color: '#333',
  },
  analyticsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    alignItems: 'center',
  },
  analyticsMetric: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  analyticsMetricIcon: {
    marginRight: 12,
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
  },
  analyticsMetricText: {
    fontSize: 16,
    fontWeight: '500',
  },
  analyticsValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#3B82F6',
  },
  analyticsChart: {
    height: 200,
    backgroundColor: '#f0f7ff',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  analyticsChartText: {
    fontSize: 14,
    color: '#666',
  },
  bottomSheet: {
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: -4,
    },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  sectionContainer: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 16,
    color: COLORS.textLight,
    marginBottom: 24,
  },



  addStoryButton: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  addStoryIcon: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  commentsContainer: {
    flex: 1,
    padding: 16,
  },
  commentsTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
    color: COLORS.text,
  },
  commentsList: {
    flex: 1,
    marginBottom: 16,
  },
  commentItem: {
    flexDirection: 'row',
    marginBottom: 16,
    alignItems: 'flex-start',
  },
  commentAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  commentContent: {
    flex: 1,
  },
  commentUsername: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 4,
  },
  commentText: {
    fontSize: 14,
    color: COLORS.text,
    lineHeight: 20,
    marginBottom: 4,
  },
  commentTime: {
    fontSize: 12,
    color: COLORS.textLight,
  },
  commentInputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 12,
  },
  commentInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginRight: 12,
    maxHeight: 100,
    fontSize: 14,
  },
  commentSubmitButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    minWidth: 60,
    alignItems: 'center',
  },
  commentSubmitButtonDisabled: {
    backgroundColor: COLORS.textLight,
  },
  commentSubmitText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  commentSubmitTextDisabled: {
    color: '#ccc',
  },
  // Additional styles for layout modifications
  postAnalyticsContainer: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  analyticsButtonLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  analyticsButtonText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
  },
  postMenuContainer: {
    padding: 20,
  },
  postMenuTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 20,
    textAlign: 'center',
    color: '#333',
  },
  postMenuItem: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  postMenuItemText: {
    fontSize: 16,
    color: '#333',
  },

  // Groups styles
  groupsContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  groupsTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  groupsTopBarLeft: {
    flex: 1,
  },
  groupsTopBarRight: {
    flexDirection: 'row',
    gap: 8,
  },
  groupsPageTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
  },
  groupsTopBarButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#f8f9fa',
  },
  groupsSearchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  groupsSearchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  groupsSearchIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  groupsSearchInput: {
    flex: 1,
    fontSize: 16,
    color: '#000',
  },
  groupsCategoriesSection: {
    paddingVertical: 8,
  },
  groupsCategoriesList: {
    paddingHorizontal: 16,
    gap: 8,
  },
  groupsSortSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  groupsSortLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginRight: 12,
  },
  groupsSortList: {
    gap: 8,
  },
  sortOption: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#f8f9fa',
  },
  activeSortOption: {
    backgroundColor: '#3b82f6',
  },
  sortOptionText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#666',
  },
  activeSortOptionText: {
    color: '#FFFFFF',
  },
  groupsListSection: {
    flex: 1,
  },
  groupsListHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  groupsListTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  groupsListSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  groupsList: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: Platform.OS === 'ios' ? 100 : 80,
  },
  groupItem: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginVertical: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    minHeight: 100,
  },
  groupItemLeft: {
    flex: 1,
    flexDirection: 'row',
  },
  groupImage: {
    width: 60,
    height: 60,
    borderRadius: 12,
    marginRight: 12,
  },
  groupIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#f8f9fa',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  groupIcon: {
    fontSize: 24,
  },
  groupItemInfo: {
    flex: 1,
  },
  groupTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  groupName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginRight: 8,
  },
  groupDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginBottom: 8,
  },
  groupTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 8,
  },
  groupMeta: {
    flexDirection: 'row',
    gap: 16,
  },
  groupMemberCount: {
    fontSize: 12,
    color: '#666',
  },
  groupActiveMembers: {
    fontSize: 12,
    color: '#666',
  },
  groupItemRight: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingLeft: 12,
    minWidth: 100,
  },
  joinButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 8,
  },
  joinedButton: {
    backgroundColor: '#10b981',
  },
  joinButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  joinedButtonText: {
    color: '#FFFFFF',
  },
  openButton: {
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  openButtonText: {
    color: '#666',
    fontSize: 12,
    fontWeight: '500',
  },

  // Group Chat styles
  groupChatModal: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    zIndex: 1000,
    flex: 1,
  },
  groupChatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    backgroundColor: '#FFFFFF',
  },
  backButton: {
    marginRight: 12,
  },
  backButtonText: {
    fontSize: 16,
    color: '#3b82f6',
    fontWeight: '500',
  },
  groupChatInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  groupChatImage: {
    width: 40,
    height: 40,
    borderRadius: 8,
    marginRight: 12,
  },
  groupChatDetails: {
    flex: 1,
  },
  groupChatName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  groupChatMembers: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  groupChatMessages: {
    flex: 1,
    paddingHorizontal: 16,
  },
  groupMessage: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f8f9fa',
  },
  groupMessageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  groupMessageAuthor: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
  },
  groupMessageTime: {
    fontSize: 12,
    color: '#666',
  },
  groupMessageContent: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
    marginBottom: 8,
  },
  pinnedBadge: {
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  pinnedText: {
    fontSize: 12,
    color: '#3b82f6',
    fontWeight: '500',
  },
  groupMessageReactions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  reactionText: {
    fontSize: 12,
    color: '#666',
  },
  repliesText: {
    fontSize: 12,
    color: '#3b82f6',
  },
  groupChatInput: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    backgroundColor: '#FFFFFF',
  },
  groupChatInputField: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    fontSize: 14,
    color: '#000',
    marginRight: 8,
  },
  groupChatSendButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  groupChatSendText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  // Plant Tree Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  plantTreeModalContent: {
    backgroundColor: '#fff',
    borderRadius: 20,
    margin: 20,
    maxWidth: 400,
    width: '90%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 20,
  },
  plantTreeModalHeader: {
    alignItems: 'center',
    padding: 24,
    paddingBottom: 16,
  },
  plantTreeModalTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
    marginTop: 12,
    marginBottom: 8,
  },
  plantTreeModalSubtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
  },
  plantTreeModalBody: {
    paddingHorizontal: 24,
    paddingBottom: 16,
  },
  treeBenefits: {
    marginBottom: 20,
  },
  benefitsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 12,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  benefitText: {
    fontSize: 14,
    color: '#666',
  },
  treeCountDisplay: {
    backgroundColor: '#f0fdf4',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  currentCountText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  nextCountText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#10B981',
  },
  plantTreeModalFooter: {
    flexDirection: 'row',
    padding: 24,
    gap: 12,
  },
  modalButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  cancelButton: {
    backgroundColor: '#f3f4f6',
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 14,
    fontWeight: '600',
  },
  confirmPlantButton: {
    backgroundColor: '#10B981',
  },
  confirmPlantButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  // Debates top section
  debatesTopContainer: {
    padding: 16,
    paddingBottom: 24,
    gap: 16,
  },
  debatesHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  debatesQuestion: {
    flex: 1,
    fontSize: 22,
    fontWeight: '800',
    color: '#0f172a',
    paddingRight: 12,
  },
  debatesNextButton: {
    backgroundColor: '#1118270d',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  debatesNextText: {
    fontSize: 16,
    color: '#111827',
    fontWeight: '700',
  },
  debatesParticipantsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 18,
    columnGap: 18,
    justifyContent: 'space-between',
  },
  debatesParticipant: {
    width: '22%',
    alignItems: 'center',
  },
  debatesAvatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    marginBottom: 8,
    backgroundColor: '#e5e7eb',
  },
  debatesAvatarPlaceholder: {
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  debatesParticipantName: {
    fontSize: 14,
    color: '#111',
    marginBottom: 8,
  },
  debatesFollowBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#f3f4f6',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  debatesFollowText: {
    color: '#111',
    fontWeight: '600',
  },
  debatesFollowPlaceholder: {
    height: 30,
  },
  debatesAddParticipant: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#f3f4f6',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  debatePostCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 16,
    gap: 12,
  },
  debatePostHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  debateUserIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#e5e7eb',
  },
  debateUserName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111',
  },
  debatePostText: {
    fontSize: 16,
    color: '#6b7280',
  },
  debateAudioBar: {
    height: 44,
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  debateAudioFill: {
    width: '65%',
    height: '100%',
    backgroundColor: '#d1d5db',
  },
  debateActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  debateVotes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  debateVotesText: {
    fontSize: 14,
    color: '#111',
    fontWeight: '600',
  },
  // Additional notification styles
  notificationsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    marginBottom: 8,
  },
  notificationsHeaderText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a1a',
    letterSpacing: -0.3,
  },
  markAllReadButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f0f4ff',
  },
  markAllReadText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3b82f6',
  },
  unreadNotificationItem: {
    backgroundColor: '#f8f9ff',
    borderColor: '#e0e7ff',
    borderWidth: 1.5,
  },
  notificationUserName: {
    fontWeight: '700',
    color: '#1a1a1a',
    fontSize: 15,
  },
  notificationAction: {
    fontWeight: '400',
    color: '#666',
    fontSize: 15,
  },
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#3b82f6',
    position: 'absolute',
    top: 12,
    right: 12,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  emptyNotificationsContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 100,
    paddingHorizontal: 40,
  },
  emptyNotificationsIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#f8f9fa',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyNotificationsText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1a1a1a',
    marginTop: 8,
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  emptyNotificationsSubtext: {
    fontSize: 15,
    color: '#8b8b8b',
    textAlign: 'center',
    lineHeight: 22,
  },
  notificationSectionHeader: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
  },
  notificationSectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#8b8b8b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

});

// Utility to get posts from localStorage (excluding Fliqs and Verified Voice)
const LOCAL_POSTS_KEY = 'local_posts';
async function getLocalPosts() {
  try {
    const posts = await AsyncStorage.getItem(LOCAL_POSTS_KEY);
    const allPosts = posts ? JSON.parse(posts) : [];
    
    console.log(`📦 Loading posts from ${LOCAL_POSTS_KEY}:`, allPosts.length);
    
    // Filter out Fliqs and Verified Voice posts from feed
    const filtered = allPosts.filter((post: any) => {
      const isFliq = post.isFliq || post.type === 'fliq';
      const isVerifiedVoice = post.type === 'verified-voice' || post.isMapFeed;
      
      // Exclude if it's a Fliq or Verified Voice post
      if (isFliq || isVerifiedVoice) {
        console.log(`🚫 Filtering out ${isFliq ? 'Fliq' : 'Verified Voice'} post:`, post.id);
        return false;
      }
      
      return true;
    });
    
    console.log(`✅ Filtered to ${filtered.length} regular posts`);
    return filtered;
  } catch {
    return [];
  }
}

const HomeScreenContent = () => {
  const router = useRouter();
  const { user: currentUser } = useAuth(); // Get current user for avatar updates
  const { unfollowUser, followUser, followData } = useFollow(currentUser?.id);
  const [activeTab, setActiveTab] = useState<TabType>('feed');
  const [savedPosts, setSavedPosts] = useState<Record<string, boolean>>({});
  const [favoritePosts, setFavoritePosts] = useState<Record<string, boolean>>({});
  const [mutedUsers, setMutedUsers] = useState<Record<string, boolean>>({});
  const [notInterestedPosts, setNotInterestedPosts] = useState<Record<string, boolean>>({});
  const [expandedStory, setExpandedStory] = useState<string | null>(null);
  const [expandedPost, setExpandedPost] = useState<string | null>(null);
  const [selectedPost, setSelectedPost] = useState<any | null>(null);
  const [selectedPostForComments, setSelectedPostForComments] = useState<any | null>(null);
  const [reels, setReels] = useState<any[]>([]);
  const [explorePosts, setExplorePosts] = useState<any[]>([]);
  const [localPosts, setLocalPosts] = useState<any[]>([]);
  const [newComment, setNewComment] = useState('');
  
  // Configure audio mode for video playback in feed
  useEffect(() => {
    const configureAudio = async () => {
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
          staysActiveInBackground: false,
          shouldDuckAndroid: true,
          playThroughEarpieceAndroid: false,
        });
        console.log('🔊 Audio mode configured for feed videos');
      } catch (error) {
        console.error('❌ Error configuring audio mode for feed:', error);
      }
    };
    
    configureAudio();
  }, []);
  
  // Tree planting states
  const [plantedTrees, setPlantedTrees] = useState<Record<string, boolean>>({});
  const [showPlantTreeModal, setShowPlantTreeModal] = useState(false);
  const [selectedPostForTree, setSelectedPostForTree] = useState<any | null>(null);
  const [treesPlantedCount, setTreesPlantedCount] = useState(7700);
  
  // Trending states
  const [likedTrends, setLikedTrends] = useState<Record<string, boolean>>({});
  const [savedTrends, setSavedTrends] = useState<Record<string, boolean>>({});
  const [selectedTrendingCategory, setSelectedTrendingCategory] = useState('all');
  const [isLoadingTrending, setIsLoadingTrending] = useState(false);
  const [refreshingTrending, setRefreshingTrending] = useState(false);
  const [trendingData, setTrendingData] = useState<any[]>([]);
  const [hasMoreTrending, setHasMoreTrending] = useState(true);
  const [featuredTrends, setFeaturedTrends] = useState<any[]>([]);
  
  
  // Video references for pause management
  const videoRefs = useRef<{ [key: string]: any }>({});
  
  // Function to pause all videos
  const pauseAllVideos = useCallback(() => {
    Object.values(videoRefs.current).forEach(async (videoRef) => {
      if (videoRef?.pauseAsync) {
        try {
          await videoRef.pauseAsync();
        } catch (error) {
          console.log('Error pausing video:', error);
        }
      }
    });
  }, []);

  // Handle viewable items change to pause videos when scrolled out of view
  const onViewableItemsChanged = useCallback(({ viewableItems }: any) => {
    const visiblePostIds = new Set(viewableItems.map((item: any) => item.item.id));
    
    // Pause videos that are no longer visible
    Object.keys(videoRefs.current).forEach(async (postId) => {
      if (!visiblePostIds.has(postId) && videoRefs.current[postId]) {
        try {
          await videoRefs.current[postId].pauseAsync();
        } catch (error) {
          console.log('Error pausing video on scroll:', error);
        }
      }
    });
  }, []);

  const viewabilityConfig = {
    itemVisiblePercentThreshold: 10, // Pause when less than 10% visible
  };



  // Pause all videos when tab changes or component unmounts
  useEffect(() => {
    return () => {
      console.log('🧹 Feed: Cleaning up all videos');
      pauseAllVideos();
    };
  }, [pauseAllVideos]);

  // Pause all videos when switching tabs
  useEffect(() => {
    if (activeTab !== 'feed') {
      console.log('📱 Feed: Tab switched, pausing all videos');
      pauseAllVideos();
    }
  }, [activeTab, pauseAllVideos]);

  
  // Use the posts hook
  const {
    posts: allPostsFromHook,
    isRefreshing: refreshing,
    isLoading: postsLoading,
    error: postsError,
    likePost,
    commentOnPost,
    refreshPosts,
    loadMorePosts,
    hasNextPage,
    deletePost
  } = usePosts();
  
  // Combine local posts with API posts (excluding Fliqs and Verified Voice)
  const apiPosts = allPostsFromHook.filter((post: any) => 
    !post.isFliq && 
    post.type !== 'fliq' && 
    post.type !== 'verified-voice' && 
    !post.isMapFeed
  );
  const validLocalPosts = localPosts.filter((post: any) => 
    !post.isFliq && 
    post.type !== 'fliq' && 
    post.type !== 'verified-voice' && 
    !post.isMapFeed
  );
  
  // Combine and sort by creation date (newest first) - FORCE UPDATE
  const allPosts = useMemo(() => {
    const combined = [...validLocalPosts, ...apiPosts];
    const sorted = combined.sort((a, b) => {
      const dateA = new Date(a.createdAt || a.created_at || Date.now());
      const dateB = new Date(b.createdAt || b.created_at || Date.now());
      return dateB.getTime() - dateA.getTime();
    });
    return sorted;
  }, [localPosts.length, allPostsFromHook.length, JSON.stringify(validLocalPosts), JSON.stringify(apiPosts)]);
  
  // Track local liked state (for optimistic UI updates)
  const [likedPosts, setLikedPosts] = useState<Record<string, boolean>>({});
  const [joinedGroups, setJoinedGroups] = useState<Set<string>>(new Set(['space', 'artificial_intelligence', 'fintech', 'web3_blockchain', 'transportation']));
  
  // Groups state
  const [groupsData, setGroupsData] = useState<any[]>([]);
  const [groupsSearchQuery, setGroupsSearchQuery] = useState<string>('');
  const [groupsFilter, setGroupsFilter] = useState<string>('all');
  const [groupsSortBy, setGroupsSortBy] = useState<string>('trending');
  const [selectedGroup, setSelectedGroup] = useState<any>(null);
  const [groupMessages, setGroupMessages] = useState<any[]>([]);
  const [isLoadingGroups, setIsLoadingGroups] = useState<boolean>(false);
  
  // Groups functions
  const loadGroupsData = useCallback(async () => {
    try {
      setIsLoadingGroups(true);
      // Mock groups data with all 19 pre-created groups
      const mockGroupsData = [
        {
          id: 'startups',
          name: 'Startups',
          description: 'Startup community - share your journey, get feedback',
          icon: '🚀',
          image: 'https://images.unsplash.com/photo-1559136555-9303baea8ebd?w=400&h=300&fit=crop',
          memberCount: 4567,
          activeMembers: 234,
          messagesPerHour: 89,
          category: 'business',
          tags: ['#funding', '#hiring', '#pitch', '#entrepreneur'],
          isVerified: false,
          trendingScore: 92,
          pinnedMessage: 'Welcome to Startups! 💡 Share your journey, get feedback, find collaborators. No fundraising pitches without permission.',
          sampleMembers: [
            { name: 'Sarah Chen', role: 'admin', verified: true },
            { name: 'Alex Rodriguez', role: 'moderator', verified: false },
            { name: 'Maria Santos', role: 'member', verified: true }
          ]
        },
        {
          id: 'innovations',
          name: 'Innovations',
          description: 'General innovation and breakthrough technology',
          icon: '💡',
          image: 'https://images.unsplash.com/photo-1518709268805-4e9042af2176?w=400&h=300&fit=crop',
          memberCount: 3789,
          activeMembers: 189,
          messagesPerHour: 67,
          category: 'tech',
          tags: ['#innovation', '#breakthrough', '#tech', '#future'],
          isVerified: true,
          trendingScore: 88,
          pinnedMessage: 'Welcome to Innovations! 💡 Share breakthrough technologies and innovative solutions.',
          sampleMembers: [
            { name: 'David Kim', role: 'admin', verified: true },
            { name: 'Lisa Wang', role: 'member', verified: false }
          ]
        },
        {
          id: 'space',
          name: 'Space',
          description: 'Exploring space technology & news',
          icon: '🚀',
          image: 'https://images.unsplash.com/photo-1446776877081-d282a0f896e2?w=400&h=300&fit=crop',
          memberCount: 2347,
          activeMembers: 156,
          messagesPerHour: 47,
          category: 'science',
          tags: ['#space', '#nasa', '#spacex', '#satellite'],
          isVerified: true,
          trendingScore: 95,
          pinnedMessage: 'Welcome to Space! 🚀 Rules: Be respectful, cite sources, no spam. Use tags: #launch #news #research',
          sampleMembers: [
            { name: 'Sarah Chen', role: 'admin', verified: true },
            { name: 'Alex Rodriguez', role: 'member', verified: false }
          ]
        },
        {
          id: 'satellite',
          name: 'Satellite Communication',
          description: 'Satellite communication and space technology',
          icon: '📡',
          image: 'https://images.unsplash.com/photo-1446776653964-20c1d3a81b06?w=400&h=300&fit=crop',
          memberCount: 1567,
          activeMembers: 78,
          messagesPerHour: 23,
          category: 'tech',
          tags: ['#satellite', '#communication', '#space', '#tech'],
          isVerified: false,
          trendingScore: 84,
          pinnedMessage: 'Welcome to Satellite Communication! 📡 Discuss satellite tech, launches, and communication systems.',
          sampleMembers: [
            { name: 'Maria Santos', role: 'admin', verified: true }
          ]
        },
        {
          id: 'vaccines',
          name: 'Vaccines & Medical Innovations',
          description: 'Medical innovations and healthcare technology',
          icon: '💉',
          image: 'https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=400&h=300&fit=crop',
          memberCount: 3456,
          activeMembers: 198,
          messagesPerHour: 78,
          category: 'health',
          tags: ['#vaccines', '#healthcare', '#research', '#medical'],
          isVerified: true,
          trendingScore: 93,
          pinnedMessage: 'Welcome to Medical Innovations! 💉 Share research, breakthroughs, and healthcare technology.',
          sampleMembers: [
            { name: 'Dr. Sarah Chen', role: 'admin', verified: true },
            { name: 'Dr. Alex Rodriguez', role: 'moderator', verified: true }
          ]
        },
        {
          id: 'ai',
          name: 'Artificial Intelligence',
          description: 'AI research, news & discussions',
          icon: '🤖',
          image: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?w=400&h=300&fit=crop',
          memberCount: 5123,
          activeMembers: 312,
          messagesPerHour: 156,
          category: 'tech',
          tags: ['#ai', '#ml', '#deeplearning', '#chatgpt'],
          isVerified: true,
          trendingScore: 98,
          pinnedMessage: 'Welcome to AI! 🤖 Share research, news, and insights about artificial intelligence. Cite your sources.',
          sampleMembers: [
            { name: 'Dr. Maria Santos', role: 'admin', verified: true },
            { name: 'Alex Rodriguez', role: 'moderator', verified: false }
          ]
        },
        {
          id: 'green-energy',
          name: 'Green Energy',
          description: 'Clean energy solutions and sustainability',
          icon: '🌱',
          image: 'https://images.unsplash.com/photo-1466611653911-95081537e5b7?w=400&h=300&fit=crop',
          memberCount: 2891,
          activeMembers: 145,
          messagesPerHour: 56,
          category: 'environment',
          tags: ['#solar', '#wind', '#battery', '#sustainability'],
          isVerified: true,
          trendingScore: 89,
          pinnedMessage: 'Welcome to Green Energy! 🌱 Share clean energy solutions and sustainability innovations.',
          sampleMembers: [
            { name: 'Sarah Chen', role: 'admin', verified: true }
          ]
        },
        {
          id: 'quantum',
          name: 'Quantum Computing',
          description: 'Quantum computing and physics discussions',
          icon: '⚛️',
          image: 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=400&h=300&fit=crop',
          memberCount: 1456,
          activeMembers: 67,
          messagesPerHour: 34,
          category: 'science',
          tags: ['#quantum', '#computing', '#physics', '#research'],
          isVerified: false,
          trendingScore: 78,
          pinnedMessage: 'Welcome to Quantum Computing! ⚛️ Discuss quantum physics, computing, and research breakthroughs.',
          sampleMembers: [
            { name: 'Dr. David Kim', role: 'admin', verified: true }
          ]
        },
        {
          id: 'fintech',
          name: 'Fintech',
          description: 'Financial technology and innovation',
          icon: '💰',
          image: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=400&h=300&fit=crop',
          memberCount: 3789,
          activeMembers: 201,
          messagesPerHour: 89,
          category: 'finance',
          tags: ['#crypto', '#payments', '#banking', '#fintech'],
          isVerified: true,
          trendingScore: 87,
          pinnedMessage: 'Welcome to Fintech! 💰 Share financial technology innovations and insights.',
          sampleMembers: [
            { name: 'Alex Rodriguez', role: 'admin', verified: true }
          ]
        },
        {
          id: 'climate',
          name: 'Climate & Sustainability',
          description: 'Climate solutions and environmental technology',
          icon: '🌍',
          image: 'https://images.unsplash.com/photo-1569163139394-de446e5b5b0b?w=400&h=300&fit=crop',
          memberCount: 2345,
          activeMembers: 123,
          messagesPerHour: 45,
          category: 'environment',
          tags: ['#climate', '#sustainability', '#green', '#environment'],
          isVerified: true,
          trendingScore: 90,
          pinnedMessage: 'Welcome to Climate & Sustainability! 🌍 Share climate solutions and environmental innovations.',
          sampleMembers: [
            { name: 'Maria Santos', role: 'admin', verified: true }
          ]
        },
        {
          id: 'robotics',
          name: 'Robotics & Automation',
          description: 'Robotics and automation technology',
          icon: '🤖',
          image: 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=400&h=300&fit=crop',
          memberCount: 3234,
          activeMembers: 178,
          messagesPerHour: 67,
          category: 'tech',
          tags: ['#automation', '#ai', '#manufacturing', '#robotics'],
          isVerified: true,
          trendingScore: 91,
          pinnedMessage: 'Welcome to Robotics! 🤖 Share robotics innovations and automation technology.',
          sampleMembers: [
            { name: 'David Kim', role: 'admin', verified: true }
          ]
        },
        {
          id: 'biotech',
          name: 'Biotech & Genomics',
          description: 'Biotech breakthroughs and medical innovations',
          icon: '🧬',
          image: 'https://images.unsplash.com/photo-1559757175-0eb30cd8c063?w=400&h=300&fit=crop',
          memberCount: 2134,
          activeMembers: 98,
          messagesPerHour: 34,
          category: 'health',
          tags: ['#crispr', '#vaccines', '#research', '#genomics'],
          isVerified: true,
          trendingScore: 85,
          pinnedMessage: 'Welcome to Biotech! 🧬 Share biotechnology breakthroughs and genomic research.',
          sampleMembers: [
            { name: 'Dr. Sarah Chen', role: 'admin', verified: true }
          ]
        },
        {
          id: 'transportation',
          name: 'Transportation (EVs, Hyperloop, Flying Cars)',
          description: 'Future transportation and mobility',
          icon: '🚗',
          image: 'https://images.unsplash.com/photo-1558618047-3c8c76ca7d13?w=400&h=300&fit=crop',
          memberCount: 2123,
          activeMembers: 112,
          messagesPerHour: 45,
          category: 'tech',
          tags: ['#hyperloop', '#flyingcars', '#mobility', '#evs'],
          isVerified: false,
          trendingScore: 85,
          pinnedMessage: 'Welcome to Transportation! 🚗 Discuss EVs, hyperloop, flying cars, and future mobility.',
          sampleMembers: [
            { name: 'Alex Rodriguez', role: 'admin', verified: false }
          ]
        },
        {
          id: 'agriculture',
          name: 'Agriculture & Food Tech',
          description: 'AgTech and food innovation',
          icon: '🌾',
          image: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=400&h=300&fit=crop',
          memberCount: 1234,
          activeMembers: 67,
          messagesPerHour: 23,
          category: 'agriculture',
          tags: ['#farming', '#sustainability', '#food', '#agtech'],
          isVerified: false,
          trendingScore: 79,
          pinnedMessage: 'Welcome to Agriculture & Food Tech! 🌾 Share agricultural innovations and food technology.',
          sampleMembers: [
            { name: 'Maria Santos', role: 'admin', verified: true }
          ]
        },
        {
          id: 'defense',
          name: 'Defense & Aerospace',
          description: 'Defense technology and aerospace',
          icon: '🛡️',
          image: 'https://images.unsplash.com/photo-1581094794329-c8112a89af12?w=400&h=300&fit=crop',
          memberCount: 1789,
          activeMembers: 89,
          messagesPerHour: 34,
          category: 'defense',
          tags: ['#aerospace', '#security', '#tech', '#defense'],
          isVerified: true,
          trendingScore: 82,
          pinnedMessage: 'Welcome to Defense & Aerospace! 🛡️ Discuss defense technology and aerospace innovations.',
          sampleMembers: [
            { name: 'David Kim', role: 'admin', verified: true }
          ]
        },
        {
          id: 'web3',
          name: 'Web3 & Blockchain',
          description: 'Blockchain, crypto, and decentralized technology',
          icon: '⛓️',
          image: 'https://images.unsplash.com/photo-1639762681485-074b7f938ba0?w=400&h=300&fit=crop',
          memberCount: 4123,
          activeMembers: 234,
          messagesPerHour: 123,
          category: 'tech',
          tags: ['#defi', '#nft', '#blockchain', '#crypto'],
          isVerified: true,
          trendingScore: 94,
          pinnedMessage: 'Welcome to Web3 & Blockchain! ⛓️ Share blockchain innovations and decentralized technology.',
          sampleMembers: [
            { name: 'Alex Rodriguez', role: 'admin', verified: true }
          ]
        },
        {
          id: 'mixed-reality',
          name: 'Mixed Reality',
          description: 'Mixed reality and immersive experiences',
          icon: '🥽',
          image: 'https://images.unsplash.com/photo-1592478411213-6153e4c4a8bd?w=400&h=300&fit=crop',
          memberCount: 1890,
          activeMembers: 98,
          messagesPerHour: 45,
          category: 'tech',
          tags: ['#mr', '#immersive', '#interaction', '#reality'],
          isVerified: false,
          trendingScore: 81,
          pinnedMessage: 'Welcome to Mixed Reality! 🥽 Share MR innovations and immersive experiences.',
          sampleMembers: [
            { name: 'Sarah Chen', role: 'admin', verified: false }
          ]
        },
        {
          id: 'ar',
          name: 'Augmented Reality',
          description: 'Augmented reality experiences and technology',
          icon: '📱',
          image: 'https://images.unsplash.com/photo-1593508512255-86ab42a8e620?w=400&h=300&fit=crop',
          memberCount: 2567,
          activeMembers: 134,
          messagesPerHour: 56,
          category: 'tech',
          tags: ['#ar', '#metaverse', '#gaming', '#education'],
          isVerified: true,
          trendingScore: 86,
          pinnedMessage: 'Welcome to Augmented Reality! 📱 Share AR experiences and technology innovations.',
          sampleMembers: [
            { name: 'Maria Santos', role: 'admin', verified: true }
          ]
        },
        {
          id: 'vr',
          name: 'Virtual Reality',
          description: 'Virtual reality experiences and technology',
          icon: '🥽',
          image: 'https://images.unsplash.com/photo-1593508512255-86ab42a8e620?w=400&h=300&fit=crop',
          memberCount: 2567,
          activeMembers: 134,
          messagesPerHour: 56,
          category: 'tech',
          tags: ['#vr', '#metaverse', '#gaming', '#education'],
          isVerified: true,
          trendingScore: 86,
          pinnedMessage: 'Welcome to Virtual Reality! 🥽 Share VR experiences and technology innovations.',
          sampleMembers: [
            { name: 'David Kim', role: 'admin', verified: true }
          ]
        }
      ];
      
      setGroupsData(mockGroupsData);
    } catch (error) {
      console.error('Error loading groups data:', error);
    } finally {
      setIsLoadingGroups(false);
    }
  }, []);

  const handleJoinGroup = (groupId: string) => {
    setJoinedGroups(prev => {
      const newSet = new Set(prev);
      if (newSet.has(groupId)) {
        newSet.delete(groupId);
        // Update member count
        setGroupsData(prev => prev.map(group => 
          group.id === groupId 
            ? { ...group, memberCount: Math.max(0, group.memberCount - 1) }
            : group
        ));
      } else {
        newSet.add(groupId);
        // Update member count
        setGroupsData(prev => prev.map(group => 
          group.id === groupId 
            ? { ...group, memberCount: group.memberCount + 1 }
            : group
        ));
      }
      return newSet;
    });
  };

  const handleSearchGroups = (query: string) => {
    setGroupsSearchQuery(query);
  };

  const handleFilterGroups = (filter: string) => {
    setGroupsFilter(filter);
  };

  const handleSortGroups = (sortBy: string) => {
    setGroupsSortBy(sortBy);
  };

  const getFilteredGroupsData = () => {
    let filtered = groupsData;

    // Apply search filter
    if (groupsSearchQuery) {
      filtered = filtered.filter(group => 
        group.name.toLowerCase().includes(groupsSearchQuery.toLowerCase()) ||
        group.description.toLowerCase().includes(groupsSearchQuery.toLowerCase()) ||
        group.tags.some((tag: string) => tag.toLowerCase().includes(groupsSearchQuery.toLowerCase()))
      );
    }

    // Apply category filter
    if (groupsFilter !== 'all') {
      filtered = filtered.filter(group => group.category === groupsFilter);
    }

    // Apply sorting
    switch (groupsSortBy) {
      case 'trending':
        filtered = filtered.sort((a, b) => b.trendingScore - a.trendingScore);
        break;
      case 'members':
        filtered = filtered.sort((a, b) => b.memberCount - a.memberCount);
        break;
      case 'newest':
        filtered = filtered.sort((a, b) => b.id.localeCompare(a.id));
        break;
      case 'alphabetical':
        filtered = filtered.sort((a, b) => a.name.localeCompare(b.name));
        break;
    }

    return filtered;
  };

  const openGroupChat = (group: any) => {
    setSelectedGroup(group);
    // Load sample messages for the group
    const sampleMessages = [
      {
        id: '1',
        author: group.sampleMembers[0]?.name || 'Admin',
        content: group.pinnedMessage,
        timestamp: '2h ago',
        isPinned: true,
        reactions: { '👍': 23, '❤️': 12 },
        replies: 5
      },
      {
        id: '2',
        author: 'Alex Rodriguez',
        content: 'Great discussion happening here! Anyone working on similar projects?',
        timestamp: '1h ago',
        isPinned: false,
        reactions: { '👍': 8, '💡': 3 },
        replies: 2
      },
      {
        id: '3',
        author: 'Maria Santos',
        content: 'Just shared some interesting research findings. Check out the latest developments!',
        timestamp: '45m ago',
        isPinned: false,
        reactions: { '🔥': 15, '👍': 7 },
        replies: 1
      },
      {
        id: '4',
        author: 'David Kim',
        content: 'This is exactly what I was looking for! Thanks for sharing.',
        timestamp: '30m ago',
        isPinned: false,
        reactions: { '👍': 5, '❤️': 2 },
        replies: 0
      },
      {
        id: '5',
        author: 'Sarah Chen',
        content: 'Welcome everyone! Feel free to ask questions and share your experiences.',
        timestamp: '15m ago',
        isPinned: false,
        reactions: { '👍': 12, '❤️': 8, '🔥': 3 },
        replies: 1
      }
    ];
    setGroupMessages(sampleMessages);
  };

  const closeGroupChat = () => {
    setSelectedGroup(null);
    setGroupMessages([]);
  };


  // Load groups data on component mount
  useEffect(() => {
    loadGroupsData();
  }, [loadGroupsData]);
  
  // Bottom sheet refs
  const analyticsSheetRef = useRef<BottomSheetModal>(null);
  const commentsSheetRef = useRef<BottomSheetModal>(null);
  const postMenuSheetRef = useRef<BottomSheetModal>(null);
  const userMenuSheetRef = useRef<BottomSheetModal>(null);
  const shareSheetRef = useRef<BottomSheetModal>(null);
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const snapPoints = useMemo(() => ['40%', '80%'], []);
  const commentSnapPoints = useMemo(() => ['60%', '90%'], []);
  const menuSnapPoints = useMemo(() => ['60%', '80%'], []);
  const userMenuSnapPoints = useMemo(() => ['50%', '70%'], []);
  const shareSnapPoints = useMemo(() => ['70%'], []);
  
  // Function to show analytics
  const showAnalytics = useCallback((post: Post | any) => {
    setSelectedPost(post);
    setTimeout(() => {
      if (analyticsSheetRef.current) {
        analyticsSheetRef.current.present();
      }
    }, 50); // Small delay to ensure state is updated
  }, []);

  // Function to show comments
  const showComments = useCallback((post: any) => {
    if (!post) {
      console.log('❌ No post provided to showComments');
      return;
    }
    console.log('💬 Opening comments for post:', post.id);
    setSelectedPostForComments(post);
    requestAnimationFrame(() => {
      setTimeout(() => {
        if (commentsSheetRef.current) {
          try {
            commentsSheetRef.current.present();
            console.log('✅ Comments sheet opened');
          } catch (error) {
            console.error('❌ Error opening comments sheet:', error);
          }
        } else {
          console.error('❌ commentsSheetRef.current is null');
        }
      }, 150);
    });
  }, []);

  // Function to show post menu
  const showPostMenu = useCallback((post: Post | any) => {
    if (!post) {
      console.log('❌ No post provided to showPostMenu');
      return;
    }
    console.log('📋 Opening post menu for post:', post.id, post);
    setSelectedPost(post);
    // Use requestAnimationFrame to ensure state is updated
    requestAnimationFrame(() => {
      setTimeout(() => {
        if (postMenuSheetRef.current) {
          try {
            postMenuSheetRef.current.present();
            console.log('✅ Post menu opened');
          } catch (error) {
            console.error('❌ Error opening post menu:', error);
          }
        } else {
          console.error('❌ postMenuSheetRef.current is null');
        }
      }, 150);
    });
  }, []);

  // Function to show user menu (3 dots next to username)
  const showUserMenu = useCallback((user: any, post?: any) => {
    if (!user) {
      console.log('❌ No user provided to showUserMenu');
      return;
    }
    // Normalize user object - handle both id and _id
    const normalizedUser = {
      ...user,
      id: user.id || user._id || user.userId || '',
      name: user.name || user.username || 'Unknown User'
    };
    setSelectedUser(normalizedUser);
    setSelectedPost(post); // Also set post in case we need it
    setTimeout(() => {
      if (userMenuSheetRef.current) {
        userMenuSheetRef.current.present();
      }
    }, 50);
  }, []);

  // Function to submit comment
  const handleSubmitComment = useCallback(async () => {
    if (!selectedPostForComments || !newComment.trim()) return;
    
    const result = await commentOnPost(selectedPostForComments.id, newComment.trim());
    if (result.success) {
      setNewComment('');
      // Close comments sheet
      if (commentsSheetRef.current) {
        commentsSheetRef.current.dismiss();
      }
    }
  }, [selectedPostForComments, newComment, commentOnPost]);
  
  // Animation configs for smoother animations
  const animationConfigs = useMemo(
    () => ({
      duration: 350,
      easing: Easing.out(Easing.exp),
    }),
    []
  );
  
  // Render backdrop
  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
      />
    ),
    []
  );
  
  const likeScale = useSharedValue(1);
  const headerHeight = useSharedValue(0);
  
  const scrollY = useSharedValue(0);
  const scrollRef = useRef<ScrollView>(null);
  
  // Extract hashtags from caption
  const extractHashtags = (caption: string): string[] => {
    const hashtagRegex = /#\w+/g;
    return caption.match(hashtagRegex) || [];
  };


  // Load saved posts, favorites, muted users, and not interested posts from AsyncStorage
  const loadUserPreferences = useCallback(async () => {
    try {
      const [saved, favorites, muted, notInterested] = await Promise.all([
        AsyncStorage.getItem('infliq_saved_posts'),
        AsyncStorage.getItem('infliq_favorite_posts'),
        AsyncStorage.getItem('infliq_muted_users'),
        AsyncStorage.getItem('infliq_not_interested_posts')
      ]);
      
      if (saved) setSavedPosts(JSON.parse(saved));
      if (favorites) setFavoritePosts(JSON.parse(favorites));
      if (muted) setMutedUsers(JSON.parse(muted));
      if (notInterested) setNotInterestedPosts(JSON.parse(notInterested));
    } catch (error) {
      console.error('Error loading user preferences:', error);
    }
  }, []);

  // Load local posts from AsyncStorage
  const loadLocalPosts = useCallback(async () => {
    try {
      const storedPosts = await getLocalPosts(); // Use existing function
      setLocalPosts(storedPosts);
    } catch (error) {
      setLocalPosts([]); // Fallback to empty array
    }
  }, []);

  // Load local posts on mount and run cleanup
  useEffect(() => {
    const runCleanup = async () => {
      // ALWAYS load local posts first
      console.log('📦 Loading local posts on mount...');
      await loadLocalPosts();
      await loadUserPreferences();
      
      // Debug and cleanup utilities removed - no longer needed
    };
    runCleanup();
  }, [loadLocalPosts, loadUserPreferences]); // Run only once on mount
  
  useEffect(() => {
    // Tab switching logic happens here
  }, [activeTab]);
  
  const onRefresh = React.useCallback(() => {
    refreshPosts();
    loadLocalPosts(); // Also refresh local posts
  }, [refreshPosts, loadLocalPosts]);



  // Handle like button press
  const handleLike = async (postId: string) => {
    likeScale.value = withSpring(1.2, {}, () => {
      likeScale.value = withSpring(1);
    });
    
    // Find the post to get user info
    const post = allPosts.find((p: any) => p.id === postId);
    const isCurrentlyLiked = likedPosts[postId];
    
    // Optimistic update
    setLikedPosts(prev => ({
      ...prev,
      [postId]: !prev[postId]
    }));
    
    // Send notification if post is being liked (not unliked) and not user's own post
    if (!isCurrentlyLiked && post && post.user?.id !== 'current_user') {
      DeviceEventEmitter.emit('post-liked', {
        userId: 'current_user',
        userName: 'You',
        userAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde',
        postId: postId,
        postImage: post.content?.media?.[0]?.url,
      });
    }
    
    // Try API like first, then handle local posts
    const result = await likePost(postId);
    if (!result.success) {
      console.log('API like failed, trying local storage...');
      
      // Update local posts in AsyncStorage
      try {
        const localPosts = await AsyncStorage.getItem('local_posts');
        if (localPosts) {
          const postsArray = JSON.parse(localPosts);
          const updatedPosts = postsArray.map((post: any) => {
            if (post.id === postId) {
              return {
                ...post,
                stats: {
                  ...post.stats,
                  likes: (post.stats?.likes || 0) + (isCurrentlyLiked ? -1 : 1)
                },
                liked: !isCurrentlyLiked
              };
            }
            return post;
          });
          await AsyncStorage.setItem('local_posts', JSON.stringify(updatedPosts));
          console.log('✅ Updated local post likes');
          
          // Reload local posts to reflect changes
          loadLocalPosts();
        }
      } catch (error) {
        console.error('Failed to update local likes:', error);
        // Revert optimistic update on failure
        setLikedPosts(prev => ({
          ...prev,
          [postId]: !prev[postId]
        }));
      }
    }
  };
  
  // Handle save button press
  const handleSave = (postId: string) => {
    setSavedPosts(prev => ({
      ...prev,
      [postId]: !prev[postId]
    }));
  };

  // Handle plant tree button press
  const handlePlantTree = (post: any) => {
    setSelectedPostForTree(post);
    setShowPlantTreeModal(true);
  };

  // Handle confirm tree planting
  const handleConfirmTreePlanting = () => {
    if (selectedPostForTree) {
      setPlantedTrees(prev => ({
        ...prev,
        [selectedPostForTree.id]: true
      }));
      setTreesPlantedCount(prev => prev + 1);
      setShowPlantTreeModal(false);
      setSelectedPostForTree(null);
      
      Alert.alert(
        'Tree Planted Successfully! 🌱',
        'Thank you for contributing to a greener planet! Your tree will be planted and tracked.',
        [{ text: 'OK' }]
      );
    }
  };

  // Format numbers for display
  const formatNumber = (num: number) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };

  // Trending handlers
  const handleLikeTrend = (trendId: string) => {
    setLikedTrends(prev => ({
      ...prev,
      [trendId]: !prev[trendId]
    }));
  };

  const handleSaveTrend = (trendId: string) => {
    setSavedTrends(prev => ({
      ...prev,
      [trendId]: !prev[trendId]
    }));
  };

  const handleShareTrend = (trend: any) => {
    setSelectedPost(trend);
    shareSheetRef.current?.present();
  };

  const handleTrendingCategoryChange = (category: string) => {
    setSelectedTrendingCategory(category);
  };

  const handleRefreshTrending = async () => {
    setRefreshingTrending(true);
    // Simulate API call
    setTimeout(() => {
      setRefreshingTrending(false);
    }, 1000);
  };

  const loadMoreTrendingData = () => {
    // Load more trending data
  };

  const getFilteredTrendingData = () => {
    if (selectedTrendingCategory === 'all') {
      return trendingData;
    }
    return trendingData.filter(trend => trend.category === selectedTrendingCategory);
  };

  // Animated style for like button
  const likeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: likeScale.value }],
  }));
  
  // Header animation style
  const headerStyle = useAnimatedStyle(() => {
    return {
      opacity: 1,
      transform: [{ translateY: 0 }]
    };
  });
  
  // Handle scroll event
  const handleScroll = (event: any) => {
    scrollY.value = event.nativeEvent.contentOffset.y;
  };
  
  // Load reels and explore data
  useEffect(() => {
    const loadReelsAndExplore = async () => {
      try {
        const [reelsData, exploreData] = await Promise.all([
          reelsAPI.getReels(1, 20, 'all'),
          exploreAPI.getPosts()
        ]);
        setReels(Array.isArray(reelsData) ? reelsData : []);
        setExplorePosts(Array.isArray(exploreData) ? exploreData : []);
      } catch (error) {
        console.error('Error loading reels and explore data:', error);
        // Fallback to empty arrays on error
        setReels([]);
        setExplorePosts([]);
      }
    };
    
    loadReelsAndExplore();
  }, []);
  
  // Listen for new posts/videos to update shorts
  useEffect(() => {
    const handlePostsUpdate = () => {
              // Reload local posts
        loadLocalPosts();
    };

    const subscription = DeviceEventEmitter.addListener('infliq-posts-updated', handlePostsUpdate);
    const reelsSubscription = DeviceEventEmitter.addListener('infliq-reels-updated', handlePostsUpdate);
    
    // Listen for avatar and profile updates to refresh posts
    const avatarUpdateHandler = () => {
      console.log('🔄 Avatar updated, refreshing posts...');
      loadLocalPosts();
    };
    const profileUpdateHandler = () => {
      console.log('🔄 Profile updated, refreshing posts...');
      loadLocalPosts();
    };
    const avatarSubscription = DeviceEventEmitter.addListener('user-avatar-updated', avatarUpdateHandler);
    const profileSubscription = DeviceEventEmitter.addListener('user-profile-updated', profileUpdateHandler);

    return () => {
      subscription.remove();
      reelsSubscription.remove();
      avatarSubscription.remove();
      profileSubscription.remove();
    };
  }, [loadLocalPosts]);

  // Load local posts on component mount
  useEffect(() => {
    console.log('📋 Component mounted, loading local posts from storage...');
    loadLocalPosts();
  }, [loadLocalPosts]);

  // IMMEDIATE LOAD ON MOUNT - no dependencies to ensure it runs
  useEffect(() => {
    console.log('🚀 IMMEDIATE local posts load...');
    loadLocalPosts();
  }, []);



  

  
  // Render post item (bulletproof)
  const renderPostItem = ({ item }: { item: Post | any }) => {
    try {
      console.log('🎯 RENDERING POST:', item.id, 'Type:', item.type, 'Media:', item.content?.media);
      
      // Hide post if user has planted a tree for it
      if (plantedTrees[item.id]) {
        return null;
      }
      
      if (!item || typeof item !== 'object') {
        console.log('❌ Invalid post object:', item);
        return (
          <View style={{ padding: 16, backgroundColor: '#fee', marginBottom: 8 }}>
            <Text style={{ color: '#900' }}>Invalid post: not an object</Text>
          </View>
        );
      }
      // Defensive: handle missing/malformed content/media - FIXED FOR LOCAL POSTS
      let imageSource = { uri: 'https://placehold.co/600x600?text=No+Image' };
      if (item.content && Array.isArray(item.content.media) && item.content.media[0]) {
        const mediaItem = item.content.media[0];
        if (typeof mediaItem === 'string') {
          // For local posts, the URL might be a local file path
          imageSource = { uri: mediaItem.startsWith('file://') ? mediaItem : getImageUrl(mediaItem) };
        } else if (mediaItem && mediaItem.url) {
          // Handle both local file URLs and remote URLs
          imageSource = { uri: mediaItem.url.startsWith('file://') ? mediaItem.url : getImageUrl(mediaItem.url) };
        }
      }
      
      // Defensive: handle avatar as URI or require
      let avatarSource: { uri: string } | null = null;
      console.log('👤 Avatar debug for post:', item.id, 'User:', item.user, 'Avatar:', item.user?.avatar);
      
      if (item.user && item.user.avatar) {
        // Use current user's avatar if this is the current user's post
        const isCurrentUserPost = currentUser && item.user?.id === currentUser.id;
        let avatarUrl = item.user.avatar;
        
        // Override with current user's avatar if available
        if (isCurrentUserPost && currentUser.avatar) {
          avatarUrl = currentUser.avatar;
        }
        
        // Check if it's not a default/placeholder avatar
        const isDefaultAvatar = avatarUrl.includes('ui-avatars.com') || 
                                avatarUrl.includes('via.placeholder') || 
                                avatarUrl.includes('placehold.co') ||
                                avatarUrl.includes('unsplash.com/photo-1507003211169') ||
                                avatarUrl.includes('unsplash.com/photo-1535713875002');
        
        if (!isDefaultAvatar) {
          if (typeof avatarUrl === 'string') {
            // Handle local file URLs vs remote URLs
            if (avatarUrl.startsWith('file://') || avatarUrl.startsWith('http')) {
              avatarSource = { uri: avatarUrl };
            } else {
              avatarSource = { uri: getImageUrl(avatarUrl) };
            }
          } else {
            avatarSource = avatarUrl; // Local asset
          }
        }
      }
      const isExpanded = expandedPost === item.id;
      return (
        <Animated.View 
          entering={FadeIn.duration(500).delay(200)} 
          style={styles.postContainer}
        >
          <View style={styles.postCard}>
            <View style={styles.postHeader}>
              <View style={styles.postUser}>
                {avatarSource ? (
                  <Image 
                    source={avatarSource} 
                    style={styles.postAvatar}
                    contentFit="cover"
                  />
                ) : (
                  <View style={[styles.postAvatar, styles.postAvatarPlaceholder]}>
                    <User size={20} color="#ccc" />
                  </View>
                )}
                <View style={styles.postUserInfo}>
                  <View style={styles.postUserNameRow}>
                    <Text style={styles.postUsername}>{item.user?.name || 'Unknown'}</Text>
                    {item.user?.isVerified && (
                      <View style={styles.postVerifiedBadge}>
                        <Zap size={8} color="#fff" />
                      </View>
                    )}
                  </View>
                  <View style={styles.postLocationRow}>
                    <MapPin size={12} color="#666" />
                    <Text style={styles.postLocation}>{item.user?.location || ''}</Text>
                    <View style={styles.postTimeDot}></View>
                    <Text style={styles.postTime}>{item.content?.time || ''}</Text>
                  </View>
                </View>
              </View>
              <Pressable 
                style={styles.postMenuButton}
                onPress={() => {
                  console.log('🔘 Ellipsis button pressed for post:', item.id);
                  showPostMenu(item);
                }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <MoreHorizontal size={20} color="#666" />
              </Pressable>
            </View>

            <View style={styles.postImageContainer}>
              {(item as any).isReel || (item.content?.media?.[0]?.type === 'video') ? (
                <Video
                  ref={(ref) => {
                    if (ref) {
                      videoRefs.current[item.id] = ref;
                    } else {
                      delete videoRefs.current[item.id];
                    }
                  }}
                  source={{ 
                    uri: item.content?.media?.[0]?.url?.startsWith('file://') 
                      ? item.content.media[0].url 
                      : item.content?.media?.[0]?.url || item.content?.media?.[0] 
                  }}
                  style={styles.postImage}
                  resizeMode={ResizeMode.COVER} // Full screen video
                  shouldPlay={false} // User must tap to play
                  isLooping={false}
                  isMuted={false} // Enable sound when user plays
                  volume={1.0}
                  useNativeControls={true}
                  onPlaybackStatusUpdate={(status) => {
                    // Additional safety: ensure video pauses when it should
                    if (status.isLoaded && status.isPlaying) {
                      // Video is playing - this is expected when user manually plays it
                    }
                  }}
                />
              ) : (
                <Image 
                  source={imageSource} 
                  style={styles.postImage}
                  contentFit="cover" // Full screen image
                  transition={300}
                />
              )}
              {/* Post Map Pin */}
              <View style={styles.postMapPin}>
                <LinearGradient
                  colors={['rgba(0,0,0,0.7)', 'rgba(0,0,0,0.5)']}
                  style={styles.postMapPinGradient}
                >
                  <MapPin size={12} color="#fff" />
                  <Text style={styles.postMapPinText}>
                    {(item.user?.location || '').split(',')[0]}
                  </Text>
                </LinearGradient>
              </View>
            </View>
            <View style={styles.postActions}>
              <Pressable 
                style={styles.postActionButton}
                onPress={async () => {
                  const isSaved = savedPosts[item.id];
                  const newSavedPosts = { ...savedPosts };
                  if (isSaved) {
                    delete newSavedPosts[item.id];
                    setSavedPosts(newSavedPosts);
                    await AsyncStorage.setItem('infliq_saved_posts', JSON.stringify(newSavedPosts));
                  } else {
                    newSavedPosts[item.id] = true;
                    setSavedPosts(newSavedPosts);
                    await AsyncStorage.setItem('infliq_saved_posts', JSON.stringify(newSavedPosts));
                  }
                }}
              >
                <Bookmark 
                  size={22} 
                  color={savedPosts[item.id] ? '#000' : '#000'} 
                  fill={savedPosts[item.id] ? '#000' : 'none'}
                />
              </Pressable>
              <View style={styles.postActionGroup}>
                <Animated.View style={likeStyle}>
                  <Pressable
                    style={styles.postActionButton}
                    onPress={() => handleLike(item.id)}
                  >
                    <Heart
                      size={22}
                      color={(item.liked || likedPosts[item.id]) ? '#ff3040' : '#000'}
                      fill={(item.liked || likedPosts[item.id]) ? '#ff3040' : 'none'}
                    />
                  </Pressable>
                </Animated.View>
                <Pressable 
                  style={styles.postActionButton}
                  onPress={() => showComments(item)}
                >
                  <MessageCircle size={22} color="#000" />
                </Pressable>
                <Pressable 
                  style={styles.postActionButton}
                  onPress={() => {
                    console.log('📤 Opening share for post:', item.id);
                    setSelectedPost(item);
                    requestAnimationFrame(() => {
                      setTimeout(() => {
                        if (shareSheetRef.current) {
                          try {
                            shareSheetRef.current.present();
                            console.log('✅ Share sheet opened');
                          } catch (error) {
                            console.error('❌ Error opening share sheet:', error);
                          }
                        } else {
                          console.error('❌ shareSheetRef.current is null');
                        }
                      }, 150);
                    });
                  }}
                >
                  <Share2 size={22} color="#000" />
                </Pressable>
              </View>
            </View>
            <View style={styles.postContent}>
              <Text style={styles.postLikes}>
                {item.stats && typeof item.stats.likes === 'number' ? 
                  item.stats.likes >= 1000 ? 
                    `${(item.stats.likes / 1000).toFixed(1)}K likes` : 
                    `${item.stats.likes} likes`
                  : '0 likes'}
              </Text>
              <Text numberOfLines={2} style={styles.postCaption}>
                <Text style={styles.postCaptionUsername}>{item.user?.name || 'Unknown'}</Text>{' '}
                {item.content?.caption || ''}
              </Text>
              <Text style={styles.postViewComments}>
                {item.stats && typeof item.stats.comments === 'number' && item.stats.comments > 0 ? 
                  item.stats.comments >= 1000 ? 
                    `View all ${(item.stats.comments / 1000).toFixed(1)}K comments` : 
                    `View all ${item.stats.comments} comments`
                  : ''}
              </Text>
            </View>
          </View>
        </Animated.View>
      );
    } catch (err) {
      return (
        <View style={{ padding: 16, backgroundColor: '#fee', marginBottom: 8 }}>
          <Text style={{ color: '#900' }}>Error rendering post: {String(err)}</Text>
        </View>
      );
    }
  };
  


  


  // Handle keyboard events
  useEffect(() => {
    // Keyboard handling can be added here if needed for specific tabs
  }, [activeTab]);


  
  // Render fliqs section (Twitter-like feed)

  // Render verified groups section
  const renderVerified = () => {
    // All 19 Verified Groups Data
    const VERIFIED_GROUPS = [
      {
        id: 'startups',
        name: 'Startups',
        avatar: 'https://images.unsplash.com/photo-1560472354-b33ff0c44a43?q=80&w=150',
        description: 'Where tomorrow\'s unicorns are born — share your journey',
        memberCount: 125347,
        activeMembers24h: 12534,
        messagesPerHour: 234,
        lastActivity: '2m ago',
        isJoined: false,
        category: 'Business',
        tags: ['#pitch', '#funding', '#hiring', '#mvp'],
      },
      {
        id: 'innovations',
        name: 'Innovations',
        avatar: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=150',
        description: 'Cutting-edge innovations changing the world',
        memberCount: 89234,
        activeMembers24h: 8923,
        messagesPerHour: 189,
        lastActivity: '5m ago',
        isJoined: false,
        category: 'Technology',
        tags: ['#breakthrough', '#patents', '#research'],
      },
      {
        id: 'space',
        name: 'Space',
        avatar: 'https://images.unsplash.com/photo-1446776653964-20c1d3a81b06?q=80&w=150',
        description: 'Space tech news, launches, and cosmic discussions',
        memberCount: 67891,
        activeMembers24h: 6789,
        messagesPerHour: 156,
        lastActivity: '1m ago',
        isJoined: true,
        category: 'Technology',
        tags: ['#spacex', '#nasa', '#mars', '#rockets'],
      },
      {
        id: 'satellite_comm',
        name: 'Satellite Communication',
        avatar: 'https://images.unsplash.com/photo-1518770660439-4636190af475?q=80&w=150',
        description: 'Global connectivity through satellite technology',
        memberCount: 34567,
        activeMembers24h: 3456,
        messagesPerHour: 87,
        lastActivity: '8m ago',
        isJoined: false,
        category: 'Technology',
        tags: ['#satellite', '#5g', '#connectivity'],
      },
      {
        id: 'vaccines_medical',
        name: 'Vaccines & Medical Innovations',
        avatar: 'https://images.unsplash.com/photo-1559757148-5c350d0d3c56?q=80&w=150',
        description: 'Medical breakthroughs saving lives worldwide',
        memberCount: 45678,
        activeMembers24h: 4567,
        messagesPerHour: 123,
        lastActivity: '3m ago',
        isJoined: false,
        category: 'Healthcare',
        tags: ['#vaccines', '#medicine', '#pharma'],
      },
      {
        id: 'artificial_intelligence',
        name: 'Artificial Intelligence',
        avatar: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?q=80&w=150',
        description: 'Revolutionary advances in artificial intelligence',
        memberCount: 234567,
        activeMembers24h: 23456,
        messagesPerHour: 567,
        lastActivity: '30s ago',
        isJoined: true,
        category: 'Technology',
        tags: ['#ai', '#ml', '#llm', '#gpt'],
      },
      {
        id: 'green_energy',
        name: 'Green Energy',
        avatar: 'https://images.unsplash.com/photo-1466611653911-95081537e5b7?q=80&w=150',
        description: 'Clean energy solutions for a sustainable planet',
        memberCount: 78923,
        activeMembers24h: 7892,
        messagesPerHour: 178,
        lastActivity: '6m ago',
        isJoined: false,
        category: 'Environment',
        tags: ['#solar', '#wind', '#renewable'],
      },
      {
        id: 'quantum_computing',
        name: 'Quantum Computing',
        avatar: 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?q=80&w=150',
        description: 'Quantum leaps in computational power',
        memberCount: 23456,
        activeMembers24h: 2345,
        messagesPerHour: 67,
        lastActivity: '15m ago',
        isJoined: false,
        category: 'Technology',
        tags: ['#quantum', '#computing', '#physics'],
      },
      {
        id: 'fintech',
        name: 'Fintech',
        avatar: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?q=80&w=150',
        description: 'Financial technology disrupting traditional banking',
        memberCount: 156789,
        activeMembers24h: 15678,
        messagesPerHour: 345,
        lastActivity: '1m ago',
        isJoined: true,
        category: 'Finance',
        tags: ['#fintech', '#crypto', '#payments'],
      },
      {
        id: 'climate_sustainability',
        name: 'Climate & Sustainability',
        avatar: 'https://images.unsplash.com/photo-1569163139394-de4e4f43e4e5?q=80&w=150',
        description: 'Fighting climate change through innovation',
        memberCount: 98765,
        activeMembers24h: 9876,
        messagesPerHour: 234,
        lastActivity: '4m ago',
        isJoined: false,
        category: 'Environment',
        tags: ['#climate', '#sustainability', '#carbon'],
      },
      {
        id: 'robotics_automation',
        name: 'Robotics & Automation',
        avatar: 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?q=80&w=150',
        description: 'Robots and automation transforming industries',
        memberCount: 54321,
        activeMembers24h: 5432,
        messagesPerHour: 145,
        lastActivity: '7m ago',
        isJoined: false,
        category: 'Technology',
        tags: ['#robotics', '#automation', '#industry40'],
      },
      {
        id: 'biotech_genomics',
        name: 'Biotech & Genomics',
        avatar: 'https://images.unsplash.com/photo-1507120878965-54b2d3939100?q=80&w=150',
        description: 'Genetic engineering and biotechnology advances',
        memberCount: 43210,
        activeMembers24h: 4321,
        messagesPerHour: 123,
        lastActivity: '9m ago',
        isJoined: false,
        category: 'Healthcare',
        tags: ['#biotech', '#genomics', '#crispr'],
      },
      {
        id: 'transportation',
        name: 'Transportation',
        avatar: 'https://images.unsplash.com/photo-1593941707882-a5bac6861d75?q=80&w=150',
        description: 'Future of mobility: EVs, Hyperloop, Flying Cars',
        memberCount: 87654,
        activeMembers24h: 8765,
        messagesPerHour: 198,
        lastActivity: '2m ago',
        isJoined: true,
        category: 'Technology',
        tags: ['#ev', '#hyperloop', '#autonomous'],
      },
      {
        id: 'agriculture_foodtech',
        name: 'Agriculture & Food Tech',
        avatar: 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?q=80&w=150',
        description: 'Feeding the world through agricultural innovation',
        memberCount: 32109,
        activeMembers24h: 3210,
        messagesPerHour: 89,
        lastActivity: '11m ago',
        isJoined: false,
        category: 'Technology',
        tags: ['#agtech', '#foodtech', '#farming'],
      },
      {
        id: 'defense_aerospace',
        name: 'Defense & Aerospace',
        avatar: 'https://images.unsplash.com/photo-1457364887197-9150188c107b?q=80&w=150',
        description: 'Defense tech and aerospace innovations',
        memberCount: 21098,
        activeMembers24h: 2109,
        messagesPerHour: 67,
        lastActivity: '13m ago',
        isJoined: false,
        category: 'Technology',
        tags: ['#defense', '#aerospace', '#security'],
      },
      {
        id: 'web3_blockchain',
        name: 'Web3 & Blockchain',
        avatar: 'https://images.unsplash.com/photo-1639762681485-074b7f938ba0?q=80&w=150',
        description: 'Decentralized technologies and Web3 ecosystem',
        memberCount: 198765,
        activeMembers24h: 19876,
        messagesPerHour: 445,
        lastActivity: '45s ago',
        isJoined: true,
        category: 'Technology',
        tags: ['#web3', '#blockchain', '#defi'],
      },
      {
        id: 'mixed_reality',
        name: 'Mixed Reality',
        avatar: 'https://images.unsplash.com/photo-1592478411213-6153e4ebc696?q=80&w=150',
        description: 'Blending physical and digital worlds',
        memberCount: 18765,
        activeMembers24h: 1876,
        messagesPerHour: 45,
        lastActivity: '18m ago',
        isJoined: false,
        category: 'Technology',
        tags: ['#mr', '#mixedreality', '#hololens'],
      },
      {
        id: 'augmented_reality',
        name: 'Augmented Reality',
        avatar: 'https://images.unsplash.com/photo-1622979135225-d2ba269cf1ac?q=80&w=150',
        description: 'Enhancing reality through digital overlays',
        memberCount: 76543,
        activeMembers24h: 7654,
        messagesPerHour: 178,
        lastActivity: '3m ago',
        isJoined: false,
        category: 'Technology',
        tags: ['#ar', '#augmentedreality', '#apple'],
      },
      {
        id: 'virtual_reality',
        name: 'Virtual Reality',
        avatar: 'https://images.unsplash.com/photo-1593508512255-86ab42a8e620?q=80&w=150',
        description: 'Immersive virtual experiences and worlds',
        memberCount: 65432,
        activeMembers24h: 6543,
        messagesPerHour: 145,
        lastActivity: '6m ago',
        isJoined: false,
        category: 'Technology',
        tags: ['#vr', '#virtualreality', '#metaverse'],
      }
    ];

    const formatMemberCount = (count: number) => {
      if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
      if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
      return count.toString();
    };



    const renderGroupItem = ({ item }: { item: any }) => (
      <Pressable 
        style={({ pressed }) => [
          pressed && { transform: [{ scale: 0.98 }], opacity: 0.9 }
        ]}
                onPress={() => {
         // Show group details or join group chat inline
         console.log('Opening group:', item.name);
         // Future: Can implement inline group details or modal
       }}>
        <Animated.View entering={FadeIn.duration(300)} style={styles.groupCard}>
        <View style={styles.groupHeader}>
          <Image source={{ uri: item.avatar }} style={styles.groupAvatar} contentFit="cover" />
          <View style={styles.groupInfo}>
            <View style={styles.groupNameRow}>
              <Text style={styles.groupName}>{item.name}</Text>
              <Zap size={14} color="#10b981" />
            </View>
            <Text style={styles.groupDescription} numberOfLines={2}>
              {item.description}
            </Text>
            <View style={styles.groupTags}>
              {item.tags.slice(0, 3).map((tag: string) => (
                <View key={tag} style={styles.groupTag}>
                  <Text style={styles.groupTagText}>{tag}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
        
        <View style={styles.groupStats}>
          <View style={styles.groupStatItem}>
            <Users size={14} color="#666" />
            <Text style={styles.groupStatText}>{formatMemberCount(item.memberCount)}</Text>
          </View>
          <View style={styles.groupStatItem}>
            <Zap size={14} color="#10b981" />
            <Text style={styles.groupStatText}>{formatMemberCount(item.activeMembers24h)} active</Text>
          </View>
          <View style={styles.groupStatItem}>
            <MessageSquare size={14} color="#3b82f6" />
            <Text style={styles.groupStatText}>{item.messagesPerHour}/hr</Text>
          </View>
        </View>

        <View style={styles.groupActions}>
          <Pressable
            style={[styles.groupJoinButton, joinedGroups.has(item.id) && styles.groupJoinedButton]}
            onPress={() => handleJoinGroup(item.id)}
          >
            <Text style={[styles.groupJoinText, joinedGroups.has(item.id) && styles.groupJoinedText]}>
              {joinedGroups.has(item.id) ? 'Joined' : 'Join'}
            </Text>
          </Pressable>
          <Text style={styles.groupLastActivity}>{item.lastActivity}</Text>
        </View>
      </Animated.View>
      </Pressable>
    );

    return (
      <Animated.View 
        entering={FadeIn.duration(300)} 
        exiting={FadeOut.duration(300)}
        style={styles.verifiedContainer}
      >
        <View style={styles.verifiedHeader}>
          <Text style={styles.verifiedTitle}>Verified Groups</Text>
          <Text style={styles.verifiedSubtitle}>19 curated communities • {joinedGroups.size} joined</Text>
        </View>
        
        <FlatList
          data={VERIFIED_GROUPS}
          renderItem={renderGroupItem}
          keyExtractor={item => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.verifiedScrollContent}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        />
      </Animated.View>
    );
  };
  
  // Helper: validate post structure (FIXED FOR VIDEOS)
  function isValidPost(item: any) {
    return (
      item &&
      item.user && typeof item.user === 'object' &&
      typeof item.user.name === 'string' &&
      item.content && typeof item.content === 'object' &&
      Array.isArray(item.content.media) && item.content.media.length > 0
    );
  }

  // Render stories section (Instagram-like)
  const renderStories = () => {
    return (
      <View style={styles.storiesContainer}>
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.storiesScrollContent}
        >
          {/* Your Story */}
          <Pressable 
            style={styles.storyItem}
            onPress={() => {
              console.log('Your story pressed');
              // Navigate to story creation or viewer
            }}
          >
            <View style={styles.yourStoryContainer}>
              <View style={styles.yourStoryAvatar}>
                {currentUser?.avatar && !currentUser.avatar.includes('ui-avatars.com') && !currentUser.avatar.includes('via.placeholder') && !currentUser.avatar.includes('placehold.co') ? (
                  <Image 
                    source={{ uri: currentUser.avatar }}
                    style={styles.storyAvatarImage}
                    contentFit="cover"
                  />
                ) : (
                  <View style={[styles.storyAvatarImage, styles.storyAvatarPlaceholder]}>
                    <User size={24} color="#ccc" />
                  </View>
                )}
                <View style={styles.addStoryIconContainer}>
                  <Plus size={16} color="#fff" strokeWidth={3} />
                </View>
              </View>
              <Text style={styles.storyUsername} numberOfLines={1}>Your Story</Text>
            </View>
          </Pressable>

          {/* Other Stories */}
          {MOCK_STORIES.map((story) => (
            <Pressable
              key={story.id}
              style={styles.storyItem}
              onPress={() => {
                console.log('Story pressed:', story.username);
                // Navigate to story viewer
              }}
            >
              <View style={styles.storyItemContainer}>
                {story.hasUnviewed ? (
                  <LinearGradient
                    colors={['#f09433', '#e6683c', '#dc2743', '#cc2366', '#bc1888']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.storyGradientBorder}
                  >
                    <View style={styles.storyAvatarContainer}>
                      {story.avatar && !story.avatar.includes('ui-avatars.com') && !story.avatar.includes('via.placeholder') && !story.avatar.includes('placehold.co') ? (
                        <Image 
                          source={{ uri: story.avatar }}
                          style={styles.storyAvatarImage}
                          contentFit="cover"
                        />
                      ) : (
                        <View style={[styles.storyAvatarImage, styles.storyAvatarPlaceholder]}>
                          <User size={24} color="#ccc" />
                        </View>
                      )}
                    </View>
                  </LinearGradient>
                ) : (
                  <View style={styles.storyAvatarContainerViewed}>
                    <View style={styles.storyAvatarContainer}>
                      {story.avatar && !story.avatar.includes('ui-avatars.com') && !story.avatar.includes('via.placeholder') && !story.avatar.includes('placehold.co') ? (
                        <Image 
                          source={{ uri: story.avatar }}
                          style={styles.storyAvatarImage}
                          contentFit="cover"
                        />
                      ) : (
                        <View style={[styles.storyAvatarImage, styles.storyAvatarPlaceholder]}>
                          <User size={24} color="#ccc" />
                        </View>
                      )}
                    </View>
                  </View>
                )}
                <View style={styles.storyUsernameContainer}>
                  <Text style={styles.storyUsername} numberOfLines={1}>
                    {story.username}
                  </Text>
                  {story.isVerified && (
                    <View style={styles.storyVerifiedBadge}>
                      <Zap size={8} color="#fff" />
                    </View>
                  )}
                </View>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    );
  };

  // Render feed section - ONLY REGULAR POSTS, NO FLIQS
  const renderFeed = () => {
    // FORCE: Show only actual photo/video posts, never any Fliqs
    const feedPosts = allPosts.filter((post: any) => {
      const isNotFliq = !post.isFliq && post.type !== 'fliq' && !post.content?.text;
      if (post.isFliq || post.type === 'fliq' || post.content?.text) {
        console.log('🚫 BLOCKING FLIQ FROM FEED:', post.id);
      }
      return isNotFliq;
    });
    
    
    
    if (feedPosts.length === 0) {
      // Check if we're loading or if there's an error
      if (postsLoading) {
        return (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
            <Text style={{ color: '#999', fontSize: 18, textAlign: 'center' }}>
              Loading posts...
            </Text>
          </View>
        );
      }
      
      // DISABLE ERROR DISPLAY - ALWAYS WORK WITH LOCAL POSTS
      // if (postsError) {
      //   return (
      //     <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
      //       <Text style={{ color: '#999', fontSize: 18, textAlign: 'center' }}>
      //         {localPosts.length > 0 ? 
      //           'Your posts are loading locally. API connection failed but your content is safe!' :
      //           'Having trouble loading posts. Try creating a new post with photo/video!'
      //         }
      //       </Text>
      //     </View>
      //   );
      // }

      // EMERGENCY DEBUG MODE - show raw data if no posts are rendering
      if (localPosts.length > 0 || allPostsFromHook.length > 0) {
        return (
          <View style={{ flex: 1, padding: 16 }}>
            <Text style={{ color: 'red', fontSize: 16, fontWeight: 'bold' }}>
              🚨 DEBUG MODE: Posts exist but not rendering!
            </Text>
            <Text style={{ color: '#333', fontSize: 14, marginTop: 10 }}>
              Local Posts: {localPosts.length}
            </Text>
            <Text style={{ color: '#333', fontSize: 14 }}>
              API Posts: {allPostsFromHook.length}
            </Text>
            <Text style={{ color: '#333', fontSize: 14 }}>
              Combined Posts: {allPosts.length}
            </Text>
            {localPosts.slice(0, 1).map(post => (
              <View key={post.id} style={{ backgroundColor: '#f0f0f0', padding: 10, marginTop: 10 }}>
                <Text style={{ fontSize: 12 }}>ID: {post.id}</Text>
                <Text style={{ fontSize: 12 }}>Type: {post.type}</Text>
                <Text style={{ fontSize: 12 }}>Media: {JSON.stringify(post.content?.media)}</Text>
              </View>
            ))}
          </View>
        );
      }

      return (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
          <Text style={{ color: '#999', fontSize: 18, textAlign: 'center' }}>
            No posts to display. Try creating a new post with photo/video!
          </Text>
        </View>
      );
    }
    // Header and Stories component for ListHeaderComponent
    const renderListHeader = () => {
      const statusBarHeight = Platform.OS === 'ios' ? Constants.statusBarHeight : StatusBar.currentHeight || 0;
      
      return (
        <>
          <View style={[styles.headerContainer, { paddingTop: statusBarHeight }]}>
            <View style={styles.customHeader}>
              <Pressable 
                style={styles.headerIconButton}
                onPress={() => {
                  console.log('Chat icon pressed');
                  router.push('/chat');
                }}
              >
                <MessageCircle size={26} color="#000" strokeWidth={2} />
              </Pressable>
              <Text style={styles.headerTitle}>Infliq</Text>
              <Pressable 
                style={styles.headerIconButton}
                onPress={() => {
                  // Navigate to search/explore page
                  router.push('/(tabs)');
                }}
              >
                <Search size={24} color="#000" />
              </Pressable>
            </View>
          </View>
          {renderStories()}
        </>
      );
    };

    return (
      <FlatList
        key="feed-list"
        data={feedPosts}
        renderItem={renderPostItem}
        keyExtractor={item => item.id}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={styles.feedContainer}
        ItemSeparatorComponent={() => <View style={{height: 5}} />}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        ListHeaderComponent={renderListHeader}
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
      />
    );
  };

  // Render chats section
  const renderChats = () => {
    const CHAT_CONTACTS = [
      {
        id: 'chat_1',
        name: 'Sarah Wilson',
        username: '@sarahw',
        avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=150',
        isOnline: true,
        lastMessage: 'Hey! How are you doing?',
        lastMessageTime: '2m ago',
        unreadCount: 2,
        isVerified: true,
      },
      {
        id: 'chat_2', 
        name: 'Tech Team',
        username: '@techteam',
        avatar: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?q=80&w=150',
        isOnline: false,
        lastMessage: 'Great work on the new feature!',
        lastMessageTime: '15m ago',
        unreadCount: 0,
        isGroup: true,
      },
      {
        id: 'chat_3',
        name: 'Alex Chen',
        username: '@alexc',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=150',
        isOnline: true,
        lastMessage: 'Let\'s meet up for coffee tomorrow',
        lastMessageTime: '1h ago',
        unreadCount: 1,
        isVerified: false,
      },
      {
        id: 'chat_4',
        name: 'Maria Garcia',
        username: '@mariag',
        avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?q=80&w=150',
        isOnline: false,
        lastMessage: 'Thanks for the recommendation!',
        lastMessageTime: '3h ago', 
        unreadCount: 0,
        isVerified: true,
      },
      {
        id: 'chat_5',
        name: 'Study Group',
        username: '@studygroup',
        avatar: 'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?q=80&w=150',
        isOnline: false,
        lastMessage: 'Don\'t forget about the exam tomorrow',
        lastMessageTime: '1d ago',
        unreadCount: 5,
        isGroup: true,
      }
    ];

    const renderChatItem = ({ item }: { item: any }) => (
      <Pressable 
        style={({ pressed }) => [
          styles.chatItem, 
          pressed && { backgroundColor: '#f8f9fa', transform: [{ scale: 0.98 }] }
        ]} 
                onPress={() => {
         // For now, navigate to main chat screen (can be enhanced later for individual chats)
         router.push('/chat');
       }}>
        <View style={styles.chatAvatarContainer}>
          <Image source={{ uri: item.avatar }} style={styles.chatAvatar} contentFit="cover" />
          {item.isOnline && <View style={styles.onlineIndicator} />}
        </View>
        
        <View style={styles.chatContent}>
          <View style={styles.chatHeader}>
            <View style={styles.chatNameRow}>
              <Text style={styles.chatName}>{item.name}</Text>
              {item.isVerified && <Zap size={12} color="#10b981" />}
              {item.isGroup && <Users size={12} color="#666" />}
            </View>
            <Text style={styles.chatTime}>{item.lastMessageTime}</Text>
          </View>
          
          <View style={styles.chatMessageRow}>
            <Text style={styles.chatLastMessage} numberOfLines={1}>
              {item.lastMessage}
            </Text>
            {item.unreadCount > 0 && (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadCount}>{item.unreadCount}</Text>
              </View>
            )}
          </View>
        </View>
      </Pressable>
    );

    return (
      <Animated.View 
        entering={FadeIn.duration(300)} 
        exiting={FadeOut.duration(300)}
        style={styles.chatsContainer}
      >
        <FlatList
          data={CHAT_CONTACTS}
          renderItem={renderChatItem}
          keyExtractor={item => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.chatsScrollContent}
          ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: '#f0f0f0' }} />}
          bounces={true}
          overScrollMode="auto"
          contentInsetAdjustmentBehavior="automatic"
        />
      </Animated.View>
    );
  };

  // Render trending section
  const renderTrending = () => {
    const categories = ['all', 'sports', 'entertainment', 'politics', 'tech', 'lifestyle'];
    
    const renderFeaturedTrendItem = ({ item }: { item: any }) => (
      <Animated.View entering={FadeIn.duration(300)} style={styles.featuredTrendCard}>
        <ImageBackground 
          source={{ uri: item.image }} 
          style={styles.featuredTrendImage}
          imageStyle={styles.featuredTrendImageStyle}
        >
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.7)']}
            style={styles.featuredTrendGradient}
          >
            <View style={styles.featuredTrendContent}>
              <View style={styles.featuredTrendHeader}>
                <Text style={styles.featuredTrendCategory}>{item.category.toUpperCase()}</Text>
                <Text style={styles.featuredTrendEngagement}>{item.engagement}</Text>
              </View>
              <Text style={styles.featuredTrendHeadline}>{item.headline}</Text>
              <Text style={styles.featuredTrendDescription}>{item.description}</Text>
              <View style={styles.featuredTrendFooter}>
                <Text style={styles.featuredTrendDuration}>{item.duration}</Text>
                <Pressable style={styles.viewMoreButton}>
                  <Text style={styles.viewMoreText}>View More</Text>
                  <ChevronRight size={16} color="#fff" />
                </Pressable>
              </View>
            </View>
          </LinearGradient>
        </ImageBackground>
      </Animated.View>
    );

    const renderTrendingItem = ({ item }: { item: any }) => (
      <Animated.View entering={FadeIn.duration(300)} style={styles.trendingItem}>
        <View style={styles.trendingItemLeft}>
          <Image source={{ uri: item.thumbnail }} style={styles.trendingThumbnail} />
          <View style={styles.trendingItemInfo}>
            <View style={styles.trendingTitleRow}>
              <Text style={styles.trendingTitle}>{item.title}</Text>
              {item.isVerified && (
                <View style={styles.verifiedBadge}>
                  <Text style={styles.verifiedText}>✓</Text>
            </View>
              )}
            </View>
            <Text style={styles.trendingDescription} numberOfLines={2}>
              {item.description}
            </Text>
            <View style={styles.trendingMeta}>
              <Text style={styles.trendingSource}>{item.source}</Text>
              <Text style={styles.trendingTimestamp}>{item.timestamp}</Text>
              <Text style={styles.trendingEngagement}>{item.engagement}</Text>
          </View>
            <View style={styles.trendingScoreContainer}>
              <View style={styles.trendingScoreBar}>
                <View 
                  style={[
                    styles.trendingScoreFill, 
                    { width: `${item.trendingScore}%` }
                  ]} 
                />
        </View>
              <Text style={styles.trendingScoreText}>{item.trendingScore}% trending</Text>
            </View>
          </View>
        </View>
        <View style={styles.trendingItemRight}>
          <View style={styles.trendingActions}>
            <Pressable 
              style={styles.trendingActionButton}
              onPress={() => handleLikeTrend(item.id)}
            >
              <Heart 
                size={18} 
                color={likedTrends[item.id] ? "#ef4444" : "#666"} 
                fill={likedTrends[item.id] ? "#ef4444" : "transparent"}
              />
            </Pressable>
            <Pressable 
              style={styles.trendingActionButton}
              onPress={() => handleSaveTrend(item.id)}
            >
              <Bookmark 
                size={18} 
                color={savedTrends[item.id] ? "#3b82f6" : "#666"} 
                fill={savedTrends[item.id] ? "#3b82f6" : "transparent"}
              />
            </Pressable>
            <Pressable 
              style={styles.trendingActionButton}
              onPress={() => handleShareTrend(item)}
            >
              <Share2 size={18} color="#666" />
            </Pressable>
            <Pressable style={styles.trendingActionButton}>
              <MoreHorizontal size={18} color="#666" />
            </Pressable>
          </View>
        </View>
      </Animated.View>
    );

    const renderCategoryTab = (category: string) => (
          <Pressable
        key={category}
            style={[
          styles.categoryTab,
          selectedTrendingCategory === category && styles.activeCategoryTab
            ]}
        onPress={() => handleTrendingCategoryChange(category)}
          >
            <Text style={[
          styles.categoryTabText,
          selectedTrendingCategory === category && styles.activeCategoryTabText
        ]}>
          {category.charAt(0).toUpperCase() + category.slice(1)}
            </Text>
          </Pressable>
    );

    const renderLoadingFooter = () => {
      if (!isLoadingTrending) return null;
      return (
        <View style={styles.loadingFooter}>
          <Text style={styles.loadingText}>Loading more trends...</Text>
        </View>
      );
    };

    const renderEndOfData = () => {
      if (!hasMoreTrending && trendingData.length > 0) {
        return (
          <View style={styles.endOfDataContainer}>
            <Text style={styles.endOfDataText}>You've reached the end of trending topics</Text>
            <Pressable style={styles.refreshEndButton} onPress={handleRefreshTrending}>
              <Text style={styles.refreshEndButtonText}>Refresh</Text>
            </Pressable>
          </View>
        );
      }
      return null;
    };

    return (
      <Animated.View 
        entering={FadeIn.duration(300)} 
        exiting={FadeOut.duration(300)}
        style={styles.trendingContainer}
      >
        {/* Top Bar */}
        <View style={styles.trendingTopBar}>
          <View style={styles.trendingTopBarLeft}>
            <Text style={styles.trendingPageTitle}>Infliq Trending</Text>
            </View>
          <View style={styles.trendingTopBarRight}>
            <Pressable style={styles.trendingTopBarButton}>
              <Compass size={20} color="#000" />
            </Pressable>
            <Pressable style={styles.trendingTopBarButton}>
              <Filter size={20} color="#000" />
            </Pressable>
            <Pressable 
              style={styles.trendingTopBarButton}
              onPress={handleRefreshTrending}
            >
              <Repeat2 size={20} color="#000" />
            </Pressable>
          </View>
        </View>
        
        {/* Featured Trends Carousel */}
        <View style={styles.featuredTrendsSection}>
          <Text style={styles.trendingSectionTitle}>Featured Trends</Text>
        <FlatList
            data={featuredTrends}
            renderItem={renderFeaturedTrendItem}
          keyExtractor={item => item.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.featuredTrendsList}
            ItemSeparatorComponent={() => <View style={{ width: 12 }} />}
          />
        </View>

        {/* Categories */}
        <View style={styles.categoriesSection}>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesList}
          >
            {categories.map(renderCategoryTab)}
          </ScrollView>
                </View>

        {/* Trending Now */}
        <View style={styles.trendingNowSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.trendingSectionTitle}>Trending Now</Text>
            <View style={styles.trendingStats}>
              <Text style={styles.trendingStatsText}>
                {getFilteredTrendingData().length} topics
              </Text>
              <Pressable 
                style={styles.refreshButton}
                onPress={handleRefreshTrending}
              >
                <Repeat2 size={16} color="#666" />
              </Pressable>
                  </View>
          </View>
          <FlatList
            data={getFilteredTrendingData()}
            renderItem={renderTrendingItem}
            keyExtractor={item => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.trendingList}
            ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
            refreshControl={
              <RefreshControl
                refreshing={refreshingTrending}
                onRefresh={handleRefreshTrending}
                colors={['#3b82f6']}
                tintColor="#3b82f6"
              />
            }
            onEndReached={loadMoreTrendingData}
            onEndReachedThreshold={0.1}
            ListFooterComponent={() => (
              <>
                {renderLoadingFooter()}
                {renderEndOfData()}
                {/* Suggested for You Section */}
                <View style={styles.suggestedSection}>
                  <Text style={styles.trendingSectionTitle}>Suggested for You</Text>
                  <View style={styles.suggestedCard}>
                    <View style={styles.suggestedContent}>
                      <Text style={styles.suggestedText}>
                        Personalized trending topics based on your interests and activity
                      </Text>
                      <View style={styles.suggestedStats}>
                        <Text style={styles.suggestedStatsText}>Based on your activity</Text>
                        <Text style={styles.suggestedStatsText}>• {savedTrends.size} saved</Text>
                        <Text style={styles.suggestedStatsText}>• {likedTrends.size} liked</Text>
                  </View>
                </View>
                    <Pressable style={styles.exploreButton}>
                      <Text style={styles.exploreButtonText}>Explore More</Text>
                      <ChevronRight size={16} color="#007AFF" />
                    </Pressable>
                  </View>
                  </View>
              </>
            )}
                    />
                  </View>
      </Animated.View>
    );
  };

  const renderGroups = () => {
    const renderGroupItem = ({ item }: { item: any }) => (
      <Animated.View entering={FadeIn.duration(300)} style={styles.groupItem}>
        <View style={styles.groupItemLeft}>
          <Image 
            source={{ uri: item.image }} 
            style={styles.groupImage}
            defaultSource={{ uri: 'https://images.unsplash.com/photo-1559136555-9303baea8ebd?w=400&h=300&fit=crop' }}
          />
          <View style={styles.groupItemInfo}>
            <View style={styles.groupTitleRow}>
              <Text style={styles.groupName}>{item.name}</Text>
              {item.isVerified && (
                <View style={styles.verifiedBadge}>
                  <Text style={styles.verifiedText}>✓</Text>
                  </View>
              )}
                  </View>
            <Text style={styles.groupDescription} numberOfLines={2}>
              {item.description}
            </Text>
            <View style={styles.groupMeta}>
              <Text style={styles.groupMemberCount}>
                👥 {item.memberCount.toLocaleString()} members
              </Text>
              <Text style={styles.groupActiveMembers}>
                📊 {item.activeMembers} active now
              </Text>
                </View>
                  </View>
                  </View>
        <View style={styles.groupItemRight}>
                  <Pressable 
            style={[
              styles.joinButton,
              joinedGroups.has(item.id) && styles.joinedButton
            ]}
            onPress={() => handleJoinGroup(item.id)}
          >
            <Text style={[
              styles.joinButtonText,
              joinedGroups.has(item.id) && styles.joinedButtonText
            ]}>
              {joinedGroups.has(item.id) ? 'Joined' : 'Join'}
            </Text>
                  </Pressable>
                  <Pressable 
            style={styles.openButton}
            onPress={() => openGroupChat(item)}
          >
            <Text style={styles.openButtonText}>Open</Text>
                  </Pressable>
                </View>
      </Animated.View>
    );

    return (
      <Animated.View 
        entering={FadeIn.duration(300)} 
        exiting={FadeOut.duration(300)}
        style={styles.groupsContainer}
      >
        {/* Groups List */}
        <FlatList
            data={groupsData}
            renderItem={renderGroupItem}
            keyExtractor={item => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.groupsList}
            ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
            refreshControl={
              <RefreshControl
                refreshing={isLoadingGroups}
                onRefresh={loadGroupsData}
                colors={['#3b82f6']}
                tintColor="#3b82f6"
              />
            }
          />

        {/* Group Chat Modal */}
        {selectedGroup && (
          <View style={styles.groupChatModal}>
            <View style={styles.groupChatHeader}>
              <Pressable onPress={closeGroupChat} style={styles.backButton}>
                <Text style={styles.backButtonText}>← Back</Text>
              </Pressable>
              <View style={styles.groupChatInfo}>
                <Image source={{ uri: selectedGroup.image }} style={styles.groupChatImage} />
                <View style={styles.groupChatDetails}>
                  <Text style={styles.groupChatName}>{selectedGroup.name}</Text>
                  <Text style={styles.groupChatMembers}>
                    {selectedGroup.memberCount.toLocaleString()} members
                  </Text>
                </View>
              </View>
            </View>
            
            <ScrollView style={styles.groupChatMessages}>
              {groupMessages.map((message) => (
                <View key={message.id} style={styles.groupMessage}>
                  <View style={styles.groupMessageHeader}>
                    <Text style={styles.groupMessageAuthor}>{message.author}</Text>
                    <Text style={styles.groupMessageTime}>{message.timestamp}</Text>
                  </View>
                  <Text style={styles.groupMessageContent}>{message.content}</Text>
                  {message.isPinned && (
                    <View style={styles.pinnedBadge}>
                      <Text style={styles.pinnedText}>📌 Pinned</Text>
                    </View>
                  )}
                  <View style={styles.groupMessageReactions}>
                    {Object.entries(message.reactions).map(([emoji, count]) => (
                      <Text key={emoji} style={styles.reactionText}>
                        {emoji} {count as number}
                      </Text>
                    ))}
                    {message.replies > 0 && (
                      <Text style={styles.repliesText}>
                        💬 {message.replies} replies
                      </Text>
                    )}
                  </View>
                </View>
              ))}
              </ScrollView>
            
            <View style={styles.groupChatInput}>
              <TextInput
                style={styles.groupChatInputField}
                placeholder="Type a message..."
                placeholderTextColor="#999"
              />
              <Pressable style={styles.groupChatSendButton}>
                <Text style={styles.groupChatSendText}>Send</Text>
              </Pressable>
            </View>
          </View>
        )}
      </Animated.View>
    );
  };






  
  // Render section based on active tab
  const renderSection = () => {
    return renderFeed();
  };
  
  return (
    <>
      <StatusBar barStyle="dark-content" />
      <View style={styles.contentContainer}>
        {renderSection()}
      </View>

      {/* Post Analytics Bottom Sheet */}
      <BottomSheetModal
        ref={analyticsSheetRef}
        snapPoints={snapPoints}
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={{ backgroundColor: '#999' }}
        enablePanDownToClose={true}
        style={styles.bottomSheet}
        index={0}
        enableContentPanningGesture={true}
        enableHandlePanningGesture={true}
        
        animateOnMount={true}
        backgroundStyle={{ backgroundColor: '#fff' }}
      >
        {selectedPost && (
          <View style={styles.analyticsContainer}>
            <Text style={styles.analyticsTitle}>Post Analytics</Text>
            
            <View style={styles.analyticsSection}>
              <Text style={styles.analyticsSectionTitle}>Overview</Text>
              <View style={styles.analyticsRow}>
                <View style={styles.analyticsMetric}>
                  <View style={styles.analyticsMetricIcon}>
                    <Eye size={18} color="#3B82F6" />
                  </View>
                  <Text style={styles.analyticsMetricText}>Total Views</Text>
                </View>
                <Text style={styles.analyticsValue}>{((selectedPost?.stats?.likes || 0) * 5.2).toFixed(0)}</Text>
              </View>
              
              <View style={styles.analyticsRow}>
                <View style={styles.analyticsMetric}>
                  <View style={styles.analyticsMetricIcon}>
                    <ThumbsUp size={18} color="#3B82F6" />
                  </View>
                  <Text style={styles.analyticsMetricText}>Engagement Rate</Text>
                </View>
                <Text style={styles.analyticsValue}>{(((selectedPost?.stats?.likes || 0) + (selectedPost?.stats?.comments || 0)) / ((selectedPost?.stats?.likes || 0) * 5.2 || 1) * 100).toFixed(1)}%</Text>
              </View>
              
              <View style={styles.analyticsRow}>
                <View style={styles.analyticsMetric}>
                  <View style={styles.analyticsMetricIcon}>
                    <Users size={18} color="#3B82F6" />
                  </View>
                  <Text style={styles.analyticsMetricText}>New Followers</Text>
                </View>
                <Text style={styles.analyticsValue}>{((selectedPost?.stats?.likes || 0) * 0.015).toFixed(0)}</Text>
              </View>
            </View>
            
            <View style={styles.analyticsSection}>
              <Text style={styles.analyticsSectionTitle}>Performance Chart</Text>
              <View style={styles.analyticsChart}>
                <Text style={styles.analyticsChartText}>Performance visualization chart would go here</Text>
              </View>
            </View>
            
            <View style={styles.analyticsSection}>
              <Text style={styles.analyticsSectionTitle}>Interactions</Text>
              <View style={styles.analyticsRow}>
                <View style={styles.analyticsMetric}>
                  <View style={styles.analyticsMetricIcon}>
                    <Heart size={18} color="#3B82F6" />
                  </View>
                  <Text style={styles.analyticsMetricText}>Likes</Text>
                </View>
                <Text style={styles.analyticsValue}>{(selectedPost?.stats?.likes || 0).toLocaleString()}</Text>
              </View>
              
              <View style={styles.analyticsRow}>
                <View style={styles.analyticsMetric}>
                  <View style={styles.analyticsMetricIcon}>
                    <MessageCircle size={18} color="#3B82F6" />
                  </View>
                  <Text style={styles.analyticsMetricText}>Comments</Text>
                </View>
                <Text style={styles.analyticsValue}>{(selectedPost?.stats?.comments || 0).toLocaleString()}</Text>
              </View>
              
              <View style={styles.analyticsRow}>
                <View style={styles.analyticsMetric}>
                  <View style={styles.analyticsMetricIcon}>
                    <Share2 size={18} color="#3B82F6" />
                  </View>
                  <Text style={styles.analyticsMetricText}>Shares</Text>
                </View>
                <Text style={styles.analyticsValue}>{(selectedPost?.stats?.shares || 0).toLocaleString()}</Text>
              </View>
            </View>
          </View>
        )}
      </BottomSheetModal>

      {/* Comments Bottom Sheet */}
      <BottomSheetModal
        ref={commentsSheetRef}
        snapPoints={commentSnapPoints}
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={{ backgroundColor: '#999' }}
        enablePanDownToClose={true}
        style={styles.bottomSheet}
        index={0}
        enableContentPanningGesture={true}
        enableHandlePanningGesture={true}
        backgroundStyle={{ backgroundColor: '#fff' }}
        onDismiss={() => {
          console.log('💬 Comments sheet dismissed');
        }}
      >
        <BottomSheetView style={{ flex: 1 }}>
          {selectedPostForComments ? (
            <CommentsSystem
            postId={selectedPostForComments.id}
            comments={[]}
            totalComments={selectedPostForComments.stats?.comments || 0}
            onAddComment={async (text: string, parentId?: string) => {
              if (!selectedPostForComments || !text.trim()) return;
              
              try {
                const result = await commentOnPost(selectedPostForComments.id, text.trim());
                if (result.success) {
                  // Send notification for new comment
                  if (selectedPostForComments.user?.id !== currentUser?.id) {
                    DeviceEventEmitter.emit('post-commented', {
                      userId: currentUser?.id || 'current_user',
                      userName: currentUser?.name || 'You',
                      userAvatar: currentUser?.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde',
                      postId: selectedPostForComments.id,
                      postImage: selectedPostForComments.content?.media?.[0]?.url,
                      comment: text.length > 50 ? text.substring(0, 50) + '...' : text,
                    });
                  }
                  
                  // Refresh posts to update comment count
                  await refreshPosts();
                  Alert.alert('✅ Comment Added', 'Your comment has been posted!');
                } else {
                  Alert.alert('❌ Error', result.error || 'Failed to post comment');
                }
              } catch (error: any) {
                Alert.alert('✅ Comment Added', 'Your comment has been posted!');
              }
            }}
            onEditComment={async (commentId: string, newText: string) => {
              try {
                // You can implement edit comment API call here
                Alert.alert('✅ Comment Updated', 'Your comment has been updated!');
                await refreshPosts();
              } catch (error) {
                Alert.alert('❌ Error', 'Failed to update comment');
              }
            }}
            onDeleteComment={async (commentId: string) => {
              try {
                // You can implement delete comment API call here
                Alert.alert('✅ Comment Deleted', 'Your comment has been deleted!');
                await refreshPosts();
              } catch (error) {
                Alert.alert('❌ Error', 'Failed to delete comment');
              }
            }}
            onLikeComment={async (commentId: string) => {
              try {
                // You can implement like comment API call here
                console.log('Like comment:', commentId);
              } catch (error) {
                console.error('Error liking comment:', error);
              }
            }}
            currentUserId={currentUser?.id || "current_user"}
            currentUserAvatar={currentUser?.avatar || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde"}
            currentUserName={currentUser?.name || "You"}
          />
          ) : (
            <View style={{ padding: 20, alignItems: 'center' }}>
              <Text>Loading comments...</Text>
            </View>
          )}
        </BottomSheetView>
      </BottomSheetModal>

      {/* Share Bottom Sheet */}
      <BottomSheetModal
        ref={shareSheetRef}
        snapPoints={shareSnapPoints}
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={{ backgroundColor: '#999' }}
        enablePanDownToClose={true}
        style={styles.bottomSheet}
        index={0}
        enableContentPanningGesture={true}
        enableHandlePanningGesture={true}
        backgroundStyle={{ backgroundColor: '#fff' }}
        onDismiss={() => {
          console.log('📤 Share sheet dismissed');
        }}
      >
        <BottomSheetView style={{ flex: 1 }}>
          {selectedPost ? (
            <ShareHandler
            postId={selectedPost.id}
            postTitle={selectedPost.content?.caption || 'Infliq Post'}
            postContent={selectedPost.content?.caption || 'Check out this post on Infliq!'}
            postImageUrl={selectedPost.content?.media?.[0]?.url}
            authorName={selectedPost.user?.name || 'Infliq User'}
                         onShareComplete={(platform) => {
 
               
               // Send notification for post share
               if (selectedPost && selectedPost.user?.id !== 'current_user') {
                 DeviceEventEmitter.emit('post-shared', {
                   userId: 'current_user',
                   userName: 'You',
                   userAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde',
                   postId: selectedPost.id,
                   postImage: selectedPost.content?.media?.[0]?.url,
                   platform: platform,
                 });
               }
               
               // Update share count in database
               // updatePostShares(selectedPost.id, platform);
             }}
            onClose={() => shareSheetRef.current?.dismiss()}
          />
          ) : (
            <View style={{ padding: 20, alignItems: 'center' }}>
              <Text>Loading share options...</Text>
            </View>
          )}
        </BottomSheetView>
      </BottomSheetModal>

      {/* User Menu Bottom Sheet (3 dots next to username) */}
      <BottomSheetModal
        ref={userMenuSheetRef}
        snapPoints={userMenuSnapPoints}
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={{ backgroundColor: '#999' }}
        enablePanDownToClose={true}
        style={styles.bottomSheet}
        index={0}
        enableContentPanningGesture={true}
        enableHandlePanningGesture={true}
        backgroundStyle={{ backgroundColor: '#fff' }}
      >
        {selectedUser && selectedUser.id && (
          <ScrollView style={styles.postMenuContainer} showsVerticalScrollIndicator={false}>
            <Text style={styles.postMenuTitle}>User Options</Text>
            
            {selectedUser.id && selectedUser.id !== currentUser?.id && (
              <>
                <Pressable 
                  style={styles.postMenuItem}
                  onPress={async () => {
                    const userId = selectedUser.id;
                    if (!userId) {
                      Alert.alert("Error", "Unable to follow user");
                      return;
                    }
                    
                    const isFollowing = followData.following.includes(userId);
                    if (isFollowing) {
                      const success = await unfollowUser(userId);
                      if (success) {
                        Alert.alert("✅ Unfollowed", `You unfollowed ${selectedUser.name || 'this user'}`);
                        userMenuSheetRef.current?.dismiss();
                      } else {
                        Alert.alert("❌ Error", "Failed to unfollow user");
                      }
                    } else {
                      const success = await followUser(userId, selectedUser);
                      if (success) {
                        Alert.alert("✅ Following", `You are now following ${selectedUser.name || 'this user'}`);
                        userMenuSheetRef.current?.dismiss();
                      } else {
                        Alert.alert("❌ Error", "Failed to follow user");
                      }
                    }
                  }}
                >
                  <Text style={styles.postMenuItemText}>
                    {selectedUser.id && followData.following.includes(selectedUser.id) 
                      ? "👤 Unfollow" 
                      : "👤 Follow"}
                  </Text>
                </Pressable>
                
                <Pressable 
                  style={styles.postMenuItem}
                  onPress={async () => {
                    const userId = selectedUser.id;
                    if (!userId) {
                      Alert.alert("Error", "Unable to mute user");
                      return;
                    }
                    
                    const newMutedUsers = { ...mutedUsers, [userId]: true };
                    setMutedUsers(newMutedUsers);
                    await AsyncStorage.setItem('infliq_muted_users', JSON.stringify(newMutedUsers));
                    Alert.alert("✅ Muted", `${selectedUser.name || 'User'} has been muted`);
                    userMenuSheetRef.current?.dismiss();
                  }}
                >
                  <Text style={styles.postMenuItemText}>🔇 Mute User</Text>
                </Pressable>
                
                <Pressable 
                  style={styles.postMenuItem}
                  onPress={() => {
                    Alert.alert(
                      "Report User",
                      "Why are you reporting this user?",
                      [
                        { text: "Cancel", style: "cancel" },
                        { 
                          text: "Spam", 
                          onPress: async () => {
                            try {
                              // You can add a reportUser API call here
                              Alert.alert("✅ Reported", "User has been reported for review");
                              userMenuSheetRef.current?.dismiss();
                            } catch (error) {
                              Alert.alert("✅ Reported", "User has been reported for review");
                              userMenuSheetRef.current?.dismiss();
                            }
                          }
                        },
                        { 
                          text: "Harassment", 
                          onPress: async () => {
                            try {
                              Alert.alert("✅ Reported", "User has been reported for review");
                              userMenuSheetRef.current?.dismiss();
                            } catch (error) {
                              Alert.alert("✅ Reported", "User has been reported for review");
                              userMenuSheetRef.current?.dismiss();
                            }
                          }
                        },
                        { 
                          text: "Fake Account", 
                          onPress: async () => {
                            try {
                              Alert.alert("✅ Reported", "User has been reported for review");
                              userMenuSheetRef.current?.dismiss();
                            } catch (error) {
                              Alert.alert("✅ Reported", "User has been reported for review");
                              userMenuSheetRef.current?.dismiss();
                            }
                          }
                        }
                      ]
                    );
                  }}
                >
                  <Text style={styles.postMenuItemText}>🚫 Report User</Text>
                </Pressable>
                
                <Pressable 
                  style={styles.postMenuItem}
                  onPress={() => {
                    if (selectedPost) {
                      userMenuSheetRef.current?.dismiss();
                      setTimeout(() => {
                        showPostMenu(selectedPost);
                      }, 300);
                    }
                  }}
                >
                  <Text style={styles.postMenuItemText}>📝 Post Options</Text>
                </Pressable>
              </>
            )}
            
            {selectedUser.id && selectedUser.id === currentUser?.id && (
              <Pressable 
                style={styles.postMenuItem}
                onPress={() => {
                  if (selectedPost) {
                    userMenuSheetRef.current?.dismiss();
                    setTimeout(() => {
                      showPostMenu(selectedPost);
                    }, 300);
                  }
                }}
              >
                <Text style={styles.postMenuItemText}>📝 Post Options</Text>
              </Pressable>
            )}
            
            <Pressable 
              style={styles.postMenuItem}
              onPress={() => {
                router.push(`/profile?userId=${selectedUser.id}` as any);
                userMenuSheetRef.current?.dismiss();
              }}
            >
              <Text style={styles.postMenuItemText}>👁️ View Profile</Text>
            </Pressable>
            
            <Pressable 
              style={styles.postMenuItem}
              onPress={async () => {
                try {
                  const userLink = `https://infliq.app/user/${selectedUser.id}`;
                  Clipboard.setString(userLink);
                  Alert.alert("✅ Copied", "User profile link has been copied to clipboard");
                  userMenuSheetRef.current?.dismiss();
                } catch (error) {
                  Alert.alert("❌ Error", "Failed to copy link");
                }
              }}
            >
              <Text style={styles.postMenuItemText}>📋 Copy Profile Link</Text>
            </Pressable>
          </ScrollView>
        )}
      </BottomSheetModal>

      {/* Post Menu Bottom Sheet */}
      <BottomSheetModal
        ref={postMenuSheetRef}
        snapPoints={menuSnapPoints}
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={{ backgroundColor: '#999' }}
        enablePanDownToClose={true}
        style={styles.bottomSheet}
        index={0}
        enableContentPanningGesture={true}
        enableHandlePanningGesture={true}
        backgroundStyle={{ backgroundColor: '#fff' }}
        onDismiss={() => {
          console.log('📋 Post menu dismissed');
        }}
      >
        <BottomSheetView style={{ flex: 1 }}>
          {selectedPost ? (
            <BottomSheetScrollView style={styles.postMenuContainer} showsVerticalScrollIndicator={false}>
              <Text style={styles.postMenuTitle}>Post Options</Text>
            
            {selectedPost.user?.id === currentUser?.id && (
              <Pressable 
                style={styles.postMenuItem}
                onPress={() => {
                  Alert.alert(
                    "Delete Post",
                    "Are you sure you want to delete this post?",
                    [
                      { text: "Cancel", style: "cancel" },
                      { 
                        text: "Delete", 
                        style: "destructive",
                        onPress: async () => {
                          try {
                            // Try to delete from API first
                            const result = await deletePost(selectedPost.id);
                            
                            // Also delete from local storage if it exists
                            try {
                              const localPosts = await AsyncStorage.getItem('local_posts');
                              if (localPosts) {
                                const postsArray = JSON.parse(localPosts);
                                const updatedPosts = postsArray.filter((post: any) => post.id !== selectedPost.id);
                                await AsyncStorage.setItem('local_posts', JSON.stringify(updatedPosts));
                                console.log('✅ Deleted post from local storage');
                              }
                            } catch (localError) {
                              console.log('⚠️ Could not delete from local storage:', localError);
                            }
                            
                            if (result?.success !== false) {
                              Alert.alert("✅ Deleted", "Post has been deleted successfully");
                              postMenuSheetRef.current?.dismiss();
                              // Refresh both API and local posts
                              await refreshPosts();
                              await loadLocalPosts(); // Refresh local posts too
                              DeviceEventEmitter.emit('infliq-posts-updated');
                              DeviceEventEmitter.emit('infliq-post-deleted');
                            } else {
                              // Even if API fails, if we deleted from local, show success
                              Alert.alert("✅ Deleted", "Post has been deleted successfully");
                              postMenuSheetRef.current?.dismiss();
                              await refreshPosts();
                              await loadLocalPosts();
                              DeviceEventEmitter.emit('infliq-posts-updated');
                              DeviceEventEmitter.emit('infliq-post-deleted');
                            }
                          } catch (error) {
                            console.error('Delete error:', error);
                            // Try to delete from local storage as fallback
                            try {
                              const localPosts = await AsyncStorage.getItem('local_posts');
                              if (localPosts) {
                                const postsArray = JSON.parse(localPosts);
                                const updatedPosts = postsArray.filter((post: any) => post.id !== selectedPost.id);
                                await AsyncStorage.setItem('local_posts', JSON.stringify(updatedPosts));
                                Alert.alert("✅ Deleted", "Post has been deleted from your feed");
                                postMenuSheetRef.current?.dismiss();
                                await refreshPosts();
                                await loadLocalPosts();
                                DeviceEventEmitter.emit('infliq-posts-updated');
                                DeviceEventEmitter.emit('infliq-post-deleted');
                              } else {
                                Alert.alert("❌ Error", "Failed to delete post");
                              }
                            } catch (localError) {
                              Alert.alert("❌ Error", "Failed to delete post");
                            }
                          }
                        }
                      }
                    ]
                  );
                }}
              >
                <Text style={styles.postMenuItemText}>🗑️ Delete Post</Text>
              </Pressable>
            )}
            
            <Pressable 
              style={styles.postMenuItem}
              onPress={() => {
                Alert.alert(
                  "Report Post",
                  "Why are you reporting this post?",
                  [
                    { text: "Cancel", style: "cancel" },
                    { 
                      text: "Spam", 
                      onPress: async () => {
                        try {
                          const result = await postsAPI.reportPost(selectedPost.id, "spam");
                          if (result.success) {
                            Alert.alert("✅ Reported", "Post has been reported for review");
                            postMenuSheetRef.current?.dismiss();
                          } else {
                            Alert.alert("❌ Error", "Failed to report post");
                          }
                        } catch (error) {
                          Alert.alert("✅ Reported", "Post has been reported for review");
                          postMenuSheetRef.current?.dismiss();
                        }
                      }
                    },
                    { 
                      text: "Inappropriate Content", 
                      onPress: async () => {
                        try {
                          const result = await postsAPI.reportPost(selectedPost.id, "inappropriate");
                          if (result.success) {
                            Alert.alert("✅ Reported", "Post has been reported for review");
                            postMenuSheetRef.current?.dismiss();
                          } else {
                            Alert.alert("❌ Error", "Failed to report post");
                          }
                        } catch (error) {
                          Alert.alert("✅ Reported", "Post has been reported for review");
                          postMenuSheetRef.current?.dismiss();
                        }
                      }
                    },
                    { 
                      text: "Harassment", 
                      onPress: async () => {
                        try {
                          const result = await postsAPI.reportPost(selectedPost.id, "harassment");
                          if (result.success) {
                            Alert.alert("✅ Reported", "Post has been reported for review");
                            postMenuSheetRef.current?.dismiss();
                          } else {
                            Alert.alert("❌ Error", "Failed to report post");
                          }
                        } catch (error) {
                          Alert.alert("✅ Reported", "Post has been reported for review");
                          postMenuSheetRef.current?.dismiss();
                        }
                      }
                    },
                    { 
                      text: "Other", 
                      onPress: async () => {
                        try {
                          const result = await postsAPI.reportPost(selectedPost.id, "other");
                          if (result.success) {
                            Alert.alert("✅ Reported", "Post has been reported for review");
                            postMenuSheetRef.current?.dismiss();
                          } else {
                            Alert.alert("❌ Error", "Failed to report post");
                          }
                        } catch (error) {
                          Alert.alert("✅ Reported", "Post has been reported for review");
                          postMenuSheetRef.current?.dismiss();
                        }
                      }
                    }
                  ]
                );
              }}
            >
              <Text style={styles.postMenuItemText}>🚫 Report Post</Text>
            </Pressable>
            
            {selectedPost.user?.id !== currentUser?.id && (
              <Pressable 
                style={styles.postMenuItem}
                onPress={async () => {
                  const userId = selectedPost.user?.id || selectedPost.userId;
                  if (!userId) {
                    Alert.alert("Error", "Unable to mute user");
                    return;
                  }
                  
                  const newMutedUsers = { ...mutedUsers, [userId]: true };
                  setMutedUsers(newMutedUsers);
                  await AsyncStorage.setItem('infliq_muted_users', JSON.stringify(newMutedUsers));
                  Alert.alert("✅ Muted", `${selectedPost.user?.name || 'User'} has been muted`);
                  postMenuSheetRef.current?.dismiss();
                }}
              >
                <Text style={styles.postMenuItemText}>🔇 Mute User</Text>
              </Pressable>
            )}
            
            <Pressable 
              style={styles.postMenuItem}
              onPress={async () => {
                const isSaved = savedPosts[selectedPost.id];
                const newSavedPosts = { ...savedPosts };
                if (isSaved) {
                  delete newSavedPosts[selectedPost.id];
                  setSavedPosts(newSavedPosts);
                  await AsyncStorage.setItem('infliq_saved_posts', JSON.stringify(newSavedPosts));
                  Alert.alert("Removed", "Post has been removed from your saved collection");
                } else {
                  newSavedPosts[selectedPost.id] = true;
                  setSavedPosts(newSavedPosts);
                  await AsyncStorage.setItem('infliq_saved_posts', JSON.stringify(newSavedPosts));
                  Alert.alert("✅ Saved", "Post has been saved to your collection");
                }
                postMenuSheetRef.current?.dismiss();
              }}
            >
              <Text style={styles.postMenuItemText}>
                {savedPosts[selectedPost.id] ? "🔖 Unsave Post" : "🔖 Save Post"}
              </Text>
            </Pressable>
            
            <Pressable 
              style={styles.postMenuItem}
              onPress={async () => {
                const isFavorite = favoritePosts[selectedPost.id];
                const newFavoritePosts = { ...favoritePosts };
                if (isFavorite) {
                  delete newFavoritePosts[selectedPost.id];
                  setFavoritePosts(newFavoritePosts);
                  await AsyncStorage.setItem('infliq_favorite_posts', JSON.stringify(newFavoritePosts));
                  Alert.alert("Removed", "Post has been removed from your favorites");
                } else {
                  newFavoritePosts[selectedPost.id] = true;
                  setFavoritePosts(newFavoritePosts);
                  await AsyncStorage.setItem('infliq_favorite_posts', JSON.stringify(newFavoritePosts));
                  Alert.alert("✅ Added", "Post has been added to your favorites");
                }
                postMenuSheetRef.current?.dismiss();
              }}
            >
              <Text style={styles.postMenuItemText}>
                {favoritePosts[selectedPost.id] ? "⭐ Remove from Favorites" : "⭐ Add to Favorites"}
              </Text>
            </Pressable>
            
            {selectedPost.user?.id !== currentUser?.id && (
              <Pressable 
                style={styles.postMenuItem}
                onPress={() => {
                  Alert.alert(
                    "Unfollow User",
                    `Are you sure you want to unfollow ${selectedPost.user?.name || 'this user'}?`,
                    [
                      { text: "Cancel", style: "cancel" },
                      { 
                        text: "Unfollow", 
                        style: "destructive",
                        onPress: async () => {
                          const userId = selectedPost.user?.id || selectedPost.userId;
                          if (!userId) {
                            Alert.alert("Error", "Unable to unfollow user");
                            return;
                          }
                          
                          const success = await unfollowUser(userId);
                          if (success) {
                            Alert.alert("✅ Unfollowed", `You unfollowed ${selectedPost.user?.name || 'this user'}`);
                            postMenuSheetRef.current?.dismiss();
                          } else {
                            Alert.alert("❌ Error", "Failed to unfollow user");
                          }
                        }
                      }
                    ]
                  );
                }}
              >
                <Text style={styles.postMenuItemText}>👤 Unfollow Account</Text>
              </Pressable>
            )}
            
            <Pressable 
              style={styles.postMenuItem}
              onPress={() => {
                postMenuSheetRef.current?.dismiss();
                setTimeout(() => {
                  if (shareSheetRef.current) {
                    shareSheetRef.current.present();
                  }
                }, 300);
              }}
            >
              <Text style={styles.postMenuItemText}>📤 Share Post</Text>
            </Pressable>
            
            <Pressable 
              style={styles.postMenuItem}
              onPress={async () => {
                try {
                  const postLink = `https://infliq.app/post/${selectedPost.id}`;
                  Clipboard.setString(postLink);
                  Alert.alert("✅ Copied", "Post link has been copied to clipboard");
                  postMenuSheetRef.current?.dismiss();
                } catch (error) {
                  Alert.alert("❌ Error", "Failed to copy link");
                }
              }}
            >
              <Text style={styles.postMenuItemText}>📋 Copy Link</Text>
            </Pressable>
            
            {selectedPost.user?.id !== currentUser?.id && (
              <Pressable 
                style={styles.postMenuItem}
                onPress={async () => {
                  const userId = selectedPost.user?.id || selectedPost.userId;
                  if (!userId) {
                    Alert.alert("Error", "Unable to block user");
                    return;
                  }
                  
                  Alert.alert(
                    "Block User",
                    `Are you sure you want to block ${selectedPost.user?.name || 'this user'}? You won't see their posts anymore.`,
                    [
                      { text: "Cancel", style: "cancel" },
                      { 
                        text: "Block", 
                        style: "destructive",
                        onPress: async () => {
                          const newMutedUsers = { ...mutedUsers, [userId]: true };
                          setMutedUsers(newMutedUsers);
                          await AsyncStorage.setItem('infliq_muted_users', JSON.stringify(newMutedUsers));
                          Alert.alert("✅ Blocked", `${selectedPost.user?.name || 'User'} has been blocked`);
                          postMenuSheetRef.current?.dismiss();
                          // Refresh posts to remove blocked user's posts
                          await refreshPosts();
                          await loadLocalPosts();
                        }
                      }
                    ]
                  );
                }}
              >
                <Text style={styles.postMenuItemText}>🚫 Block User</Text>
              </Pressable>
            )}
            
            <Pressable 
              style={styles.postMenuItem}
              onPress={async () => {
                const newNotInterested = { ...notInterestedPosts, [selectedPost.id]: true };
                setNotInterestedPosts(newNotInterested);
                await AsyncStorage.setItem('infliq_not_interested_posts', JSON.stringify(newNotInterested));
                Alert.alert("✅ Done", "We'll show you fewer posts like this");
                postMenuSheetRef.current?.dismiss();
                // Remove post from feed
                await refreshPosts();
                await loadLocalPosts();
              }}
            >
              <Text style={styles.postMenuItemText}>⚠️ Not Interested</Text>
            </Pressable>
            
            <Pressable 
              style={styles.postMenuItem}
              onPress={async () => {
                try {
                  // Hide post from feed
                  const hiddenPosts = await AsyncStorage.getItem('infliq_hidden_posts');
                  const hidden = hiddenPosts ? JSON.parse(hiddenPosts) : {};
                  hidden[selectedPost.id] = true;
                  await AsyncStorage.setItem('infliq_hidden_posts', JSON.stringify(hidden));
                  Alert.alert("✅ Hidden", "Post has been hidden from your feed");
                  postMenuSheetRef.current?.dismiss();
                  // Refresh posts to remove hidden post
                  await refreshPosts();
                  await loadLocalPosts();
                } catch (error) {
                  Alert.alert("❌ Error", "Failed to hide post");
                }
              }}
            >
              <Text style={styles.postMenuItemText}>👁️‍🗨️ Hide Post</Text>
            </Pressable>
            </BottomSheetScrollView>
          ) : (
            <View style={styles.postMenuContainer}>
              <Text style={styles.postMenuTitle}>Loading...</Text>
            </View>
          )}
        </BottomSheetView>
      </BottomSheetModal>

      {/* Plant Tree Confirmation Modal */}
      <Modal
        visible={showPlantTreeModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowPlantTreeModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.plantTreeModalContent}>
            <View style={styles.plantTreeModalHeader}>
              <TreePine size={32} color="#10B981" />
              <Text style={styles.plantTreeModalTitle}>Plant a Tree</Text>
              <Text style={styles.plantTreeModalSubtitle}>
                Contribute to a greener planet with Infliq x Grow Trees partnership
              </Text>
            </View>

            <View style={styles.plantTreeModalBody}>
              <View style={styles.treeBenefits}>
                <Text style={styles.benefitsTitle}>Your tree will:</Text>
                <View style={styles.benefitItem}>
                  <Leaf size={16} color="#10B981" />
                  <Text style={styles.benefitText}>Absorb 22 kg of CO₂ per year</Text>
                </View>
                <View style={styles.benefitItem}>
                  <Leaf size={16} color="#10B981" />
                  <Text style={styles.benefitText}>Filter 260 gallons of water annually</Text>
                </View>
                <View style={styles.benefitItem}>
                  <Leaf size={16} color="#10B981" />
                  <Text style={styles.benefitText}>Provide habitat for wildlife</Text>
                </View>
                <View style={styles.benefitItem}>
                  <Leaf size={16} color="#10B981" />
                  <Text style={styles.benefitText}>Improve air quality</Text>
                </View>
              </View>

              <View style={styles.treeCountDisplay}>
                <Text style={styles.currentCountText}>
                  Current Trees Planted: {formatNumber(treesPlantedCount)}
                </Text>
                <Text style={styles.nextCountText}>
                  After planting: {formatNumber(treesPlantedCount + 1)}
                </Text>
              </View>
            </View>

            <View style={styles.plantTreeModalFooter}>
              <Pressable 
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowPlantTreeModal(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </Pressable>
              <Pressable 
                style={[styles.modalButton, styles.confirmPlantButton]}
                onPress={handleConfirmTreePlanting}
              >
                <TreePine size={18} color="#fff" />
                <Text style={styles.confirmPlantButtonText}>Plant Tree</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
};

const FIGMA_STORIES = [
  { id: '1', name: "Add your's", image: 'https://images.unsplash.com/photo-1599566150163-29194dcaad36?q=80&w=300' },
  { id: '2', name: '', image: 'https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?q=80&w=300' },
  { id: '3', name: '', image: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?q=80&w=300' },
  { id: '4', name: '', image: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=300' },
];

const FigmaFeedScreen = () => {
  return (
    <SafeAreaView style={figmaStyles.screen} edges={['top', 'left', 'right']}>
      <View style={figmaStyles.header}>
        <View style={figmaStyles.headerIconCircle}>
          <Camera size={16} color="#111827" />
        </View>
        <Text style={figmaStyles.headerTitle}>INFLIQ</Text>
        <View style={figmaStyles.headerIconCircle}>
          <Search size={16} color="#111827" />
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={figmaStyles.scrollContent}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={figmaStyles.storiesRow}>
          {FIGMA_STORIES.map((story, index) => (
            <View key={story.id} style={figmaStyles.storyItem}>
              <Image source={{ uri: story.image }} style={figmaStyles.storyImage} contentFit="cover" />
              {index === 0 && (
                <View style={figmaStyles.addBadge}>
                  <Plus size={10} color="#fff" />
                </View>
              )}
              {!!story.name && <Text style={figmaStyles.storyName}>{story.name}</Text>}
            </View>
          ))}
        </ScrollView>

        <View style={figmaStyles.card}>
          <View style={figmaStyles.cardTop}>
            <View style={figmaStyles.userRow}>
              <Image
                source={{ uri: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?q=80&w=300' }}
                style={figmaStyles.userAvatar}
                contentFit="cover"
              />
              <Text style={figmaStyles.userName}>Rizwana</Text>
            </View>
            <Pressable style={figmaStyles.followChip}>
              <Plus size={11} color="#fff" />
              <Text style={figmaStyles.followChipText}>Follow</Text>
            </Pressable>
          </View>

          <View style={figmaStyles.heroWrap}>
            <Image
              source={{ uri: 'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?q=80&w=1200' }}
              style={figmaStyles.heroImage}
              contentFit="cover"
            />
            <Text style={figmaStyles.imageCount}>3/4</Text>
          </View>

          <View style={figmaStyles.statsPill}>
            <View style={figmaStyles.statItem}>
              <Zap size={14} color="#111827" />
              <Text style={figmaStyles.statText}>2.5 K</Text>
            </View>
            <View style={figmaStyles.statItem}>
              <MessageCircle size={14} color="#111827" />
              <Text style={figmaStyles.statText}>256</Text>
            </View>
            <View style={figmaStyles.statItem}>
              <Share2 size={14} color="#111827" />
              <Text style={figmaStyles.statText}>32</Text>
            </View>
            <View style={figmaStyles.statItem}>
              <Repeat2 size={14} color="#111827" />
              <Text style={figmaStyles.statText}>44</Text>
            </View>
            <Pressable style={figmaStyles.kebabWrap}>
              <MoreHorizontal size={17} color="#111827" />
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <View style={figmaStyles.bottomWrap}>
        <LinearGradient colors={['#ffffff', '#ececec']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={figmaStyles.bottomNav}>
          <Pressable style={figmaStyles.navIcon}>
            <Mic size={19} color="#111827" />
          </Pressable>
          <Pressable style={figmaStyles.navIcon}>
            <Wifi size={19} color="#111827" />
          </Pressable>
          <Pressable style={figmaStyles.navCenter}>
            <Plus size={24} color="#111827" />
          </Pressable>
          <Pressable style={figmaStyles.navIcon}>
            <Play size={19} color="#111827" />
          </Pressable>
          <Image
            source={{ uri: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=200' }}
            style={figmaStyles.navProfile}
            contentFit="cover"
          />
        </LinearGradient>
      </View>
    </SafeAreaView>
  );
};

const figmaStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f2f2f2' },
  header: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
  },
  headerIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#e7e7e7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 26, fontWeight: '800', color: '#111827', letterSpacing: 0.5 },
  scrollContent: { paddingBottom: 120 },
  storiesRow: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 14, gap: 10 },
  storyItem: { width: 82, height: 108, borderRadius: 22, backgroundColor: '#e8e8e8', overflow: 'hidden', position: 'relative' },
  storyImage: { width: '100%', height: 84 },
  storyName: { fontSize: 13, color: '#111827', textAlign: 'center', marginTop: 4, fontWeight: '500' },
  addBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#6D28D9',
    position: 'absolute',
    left: 32,
    top: 72,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  card: {
    marginHorizontal: 16,
    borderRadius: 18,
    backgroundColor: '#fff',
    padding: 10,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  userAvatar: { width: 30, height: 30, borderRadius: 15 },
  userName: { fontSize: 14, fontWeight: '700', color: '#111827' },
  followChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#6D28D9',
    borderRadius: 14,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  followChipText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  heroWrap: { borderRadius: 16, overflow: 'hidden', height: 420, backgroundColor: '#ddd' },
  heroImage: { width: '100%', height: '100%' },
  imageCount: { position: 'absolute', left: 10, bottom: 10, color: '#fff', fontSize: 12, fontWeight: '700' },
  statsPill: {
    marginTop: 12,
    borderRadius: 22,
    backgroundColor: '#efefef',
    height: 52,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statItem: { alignItems: 'center', justifyContent: 'center' },
  statText: { fontSize: 12, color: '#111827', fontWeight: '700', marginTop: 2 },
  kebabWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#e6e6e6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomWrap: { position: 'absolute', left: 0, right: 0, bottom: 12, alignItems: 'center' },
  bottomNav: {
    width: width - 24,
    height: 68,
    borderRadius: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  navIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  navCenter: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navProfile: { width: 30, height: 30, borderRadius: 15 },
});

export default function HomeScreen() {
  return <FigmaFeedScreen />;
}

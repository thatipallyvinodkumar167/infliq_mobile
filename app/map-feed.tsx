import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Dimensions,
  Alert,
  ScrollView,
  Platform,
  StatusBar,
  DeviceEventEmitter,
  Modal,
  TextInput,
  ActivityIndicator
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Video, ResizeMode } from '../components/media/ExpoVideo';
import {
  ArrowLeft,
  MapPin,
  Filter,
  User,
  Briefcase,
  Film,
  Flag,
  Heart,
  MessageCircle,
  Share2,
  Eye,
  Clock,
  Calendar,
  ExternalLink,
  TrendingUp,
  Users,
  Leaf,
  TreePine,
  Globe,
  Zap,
  Scale,
  AlertCircle,
  Target,
  Plus,
  X,
  Camera,
  Image as ImageIcon,
  Video as VideoIcon,
  Check
} from 'lucide-react-native';
import MapView, { Marker, Region } from 'react-native-maps';
import { LinearGradient } from 'expo-linear-gradient';
import {
  BottomSheetModal,
  BottomSheetModalProvider,
  BottomSheetView,
  BottomSheetBackdrop,
  BottomSheetBackdropProps
} from '@gorhom/bottom-sheet';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  FadeIn,
  SlideInUp
} from 'react-native-reanimated';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { DebateBottomSheet } from '../components/DebateBottomSheet';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../hooks/useAuth';

const { width, height } = Dimensions.get('window');

// User Categories
const CATEGORIES = [
  { id: 'all', name: 'All', icon: User, color: '#3B82F6' },
  { id: 'celebrity', name: 'Celebrities', icon: Film, color: '#9C27B0' },
  { id: 'politician', name: 'Politicians', icon: Flag, color: '#EF4444' },
  { id: 'entrepreneur', name: 'Entrepreneurs', icon: TrendingUp, color: '#10B981' },
  { id: 'business', name: 'Businesses', icon: Briefcase, color: '#F59E0B' }
];

// Main Tabs
const MAIN_TABS = [
  { id: 'follow-regions', name: 'Follow Regions', icon: MapPin, color: '#3B82F6' },
  { id: 'global-pulse', name: 'Global Pulse', icon: Globe, color: '#8B5CF6' },
  { id: 'plant-tree', name: 'Plant a Tree', icon: TreePine, color: '#10B981' }
];

// Tree planting locations data
const TREE_LOCATIONS = [
  {
    id: 'tree_1',
    location: {
      latitude: 17.3850,
      longitude: 78.4867,
      city: 'Hyderabad',
      state: 'Telangana',
      country: 'India'
    },
    treesPlanted: 1250,
    plantedBy: 'Infliq Community',
    datePlanted: '2024-01-15',
    type: 'Neem Tree',
    status: 'Growing'
  },
  {
    id: 'tree_2',
    location: {
      latitude: 19.0760,
      longitude: 72.8777,
      city: 'Mumbai',
      state: 'Maharashtra',
      country: 'India'
    },
    treesPlanted: 2100,
    plantedBy: 'Infliq Community',
    datePlanted: '2024-02-20',
    type: 'Banyan Tree',
    status: 'Growing'
  },
  {
    id: 'tree_3',
    location: {
      latitude: 12.9716,
      longitude: 77.5946,
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India'
    },
    treesPlanted: 1800,
    plantedBy: 'Infliq Community',
    datePlanted: '2024-03-10',
    type: 'Peepal Tree',
    status: 'Growing'
  },
  {
    id: 'tree_4',
    location: {
      latitude: 28.6139,
      longitude: 77.2090,
      city: 'New Delhi',
      state: 'Delhi',
      country: 'India'
    },
    treesPlanted: 950,
    plantedBy: 'Infliq Community',
    datePlanted: '2024-04-05',
    type: 'Mango Tree',
    status: 'Growing'
  },
  {
    id: 'tree_5',
    location: {
      latitude: 22.5726,
      longitude: 88.3639,
      city: 'Kolkata',
      state: 'West Bengal',
      country: 'India'
    },
    treesPlanted: 1600,
    plantedBy: 'Infliq Community',
    datePlanted: '2024-05-12',
    type: 'Jamun Tree',
    status: 'Growing'
  }
];

// Extensive Mock Data for Map Posts
const MAP_POSTS = [
  // Celebrities
  {
    id: 'post_celebrity_1',
    user: {
      id: 'prabhas',
      name: 'Prabhas',
      category: 'celebrity',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=150',
      verified: true,
      followers: '15.2M'
    },
    location: {
      latitude: 17.3850,
      longitude: 78.4867,
      city: 'Hyderabad',
      state: 'Telangana',
      country: 'India'
    },
    content: {
      type: 'image',
      text: 'New movie poster released! Can\'t wait for you all to see this epic adventure. #Salaar #PrabhasArmy',
      media: 'https://images.unsplash.com/photo-1440404653325-ab127d49abc1?q=80&w=400',
      timestamp: '2h ago'
    },
    stats: {
      likes: 1200000,
      comments: 45000,
      shares: 10000,
      views: 5500000
    }
  },
  {
    id: 'post_celebrity_2',
    user: {
      id: 'priyanka',
      name: 'Priyanka Chopra',
      category: 'celebrity',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=150',
      verified: true,
      followers: '83.2M'
    },
    location: {
      latitude: 40.7589,
      longitude: -73.9851,
      city: 'New York',
      state: 'New York',
      country: 'USA'
    },
    content: {
      type: 'video',
      text: 'Behind the scenes from my latest photoshoot in NYC! ✨ #NYC #Photoshoot #BehindTheScenes',
      media: 'https://images.unsplash.com/photo-1518770660439-4636190af475?q=80&w=400',
      timestamp: '5h ago'
    },
    stats: {
      likes: 2800000,
      comments: 125000,
      shares: 35000,
      views: 8200000
    }
  },
  {
    id: 'post_celebrity_3',
    user: {
      id: 'shah_rukh',
      name: 'Shah Rukh Khan',
      category: 'celebrity',
      avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?q=80&w=150',
      verified: true,
      followers: '45.8M'
    },
    location: {
      latitude: 19.0760,
      longitude: 72.8777,
      city: 'Mumbai',
      state: 'Maharashtra',
      country: 'India'
    },
    content: {
      type: 'image',
      text: 'Grateful for all the love! Mumbai will always be home. ❤️ #Mumbai #Bollywood #KingKhan',
      media: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?q=80&w=400',
      timestamp: '1d ago'
    },
    stats: {
      likes: 3200000,
      comments: 180000,
      shares: 65000,
      views: 12000000
    }
  },

  // Politicians
  {
    id: 'post_politician_1',
    user: {
      id: 'joe_biden',
      name: 'Joe Biden',
      category: 'politician',
      avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?q=80&w=150',
      verified: true,
      followers: '32.1M'
    },
    location: {
      latitude: 38.9072,
      longitude: -77.0369,
      city: 'Washington DC',
      state: 'DC',
      country: 'USA'
    },
    content: {
      type: 'image',
      text: 'Today we announced new infrastructure policies that will create millions of jobs. Building back better! 🇺🇸 #Infrastructure #JobsFirst',
      media: 'https://images.unsplash.com/photo-1529107386315-e1a2ed48a620?q=80&w=400',
      timestamp: '3h ago'
    },
    stats: {
      likes: 500000,
      comments: 20000,
      shares: 5000,
      views: 2100000
    }
  },
  {
    id: 'post_politician_2',
    user: {
      id: 'modi',
      name: 'Narendra Modi',
      category: 'politician',
      avatar: 'https://images.unsplash.com/photo-1566492031773-4f4e44671d66?q=80&w=150',
      verified: true,
      followers: '78.5M'
    },
    location: {
      latitude: 28.6139,
      longitude: 77.2090,
      city: 'New Delhi',
      state: 'Delhi',
      country: 'India'
    },
    content: {
      type: 'image',
      text: 'Digital India initiative reaches new milestones! Technology for every citizen. 🇮🇳 #DigitalIndia #Technology',
      media: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=400',
      timestamp: '6h ago'
    },
    stats: {
      likes: 1800000,
      comments: 75000,
      shares: 25000,
      views: 6800000
    }
  },

  // Entrepreneurs
  {
    id: 'post_entrepreneur_1',
    user: {
      id: 'elon_musk',
      name: 'Elon Musk',
      category: 'entrepreneur',
      avatar: 'https://images.unsplash.com/photo-1568602471122-7832951cc4c5?q=80&w=150',
      verified: true,
      followers: '150.2M'
    },
    location: {
      latitude: 30.2672,
      longitude: -97.7431,
      city: 'Austin',
      state: 'Texas',
      country: 'USA'
    },
    content: {
      type: 'video',
      text: 'Launching our new AI project that will revolutionize transportation! The future is here. 🚀 #AI #Tesla #Innovation',
      media: 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?q=80&w=400',
      timestamp: '4h ago'
    },
    stats: {
      likes: 2000000,
      comments: 100000,
      shares: 50000,
      views: 8500000
    }
  },
  {
    id: 'post_entrepreneur_2',
    user: {
      id: 'sundar_pichai',
      name: 'Sundar Pichai',
      category: 'entrepreneur',
      avatar: 'https://images.unsplash.com/photo-1507591064344-4c6ce005b128?q=80&w=150',
      verified: true,
      followers: '12.8M'
    },
    location: {
      latitude: 37.4221,
      longitude: -122.0841,
      city: 'Mountain View',
      state: 'California',
      country: 'USA'
    },
    content: {
      type: 'image',
      text: 'Google AI making breakthrough progress in healthcare. Technology serving humanity! 🧠 #GoogleAI #Healthcare #Innovation',
      media: 'https://images.unsplash.com/photo-1559757148-5c350d0d3c56?q=80&w=400',
      timestamp: '8h ago'
    },
    stats: {
      likes: 850000,
      comments: 35000,
      shares: 15000,
      views: 3200000
    }
  },

  // Businesses
  {
    id: 'post_business_1',
    user: {
      id: 'infosys',
      name: 'Infosys',
      category: 'business',
      avatar: 'https://images.unsplash.com/photo-1486312338219-ce68e2c6a4d6?q=80&w=150',
      verified: true,
      followers: '2.1M'
    },
    location: {
      latitude: 12.9716,
      longitude: 77.5946,
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India'
    },
    content: {
      type: 'image',
      text: 'Q3 FY24 results announced! Revenue growth of 15% YoY. Proud of our global teams! 📈 #Infosys #QuarterlyResults #Growth',
      media: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?q=80&w=400',
      timestamp: '12h ago'
    },
    stats: {
      likes: 300000,
      comments: 15000,
      shares: 8000,
      views: 1200000
    }
  },
  {
    id: 'post_business_2',
    user: {
      id: 'apple',
      name: 'Apple',
      category: 'business',
      avatar: 'https://images.unsplash.com/photo-1611532736597-de2d4265fba3?q=80&w=150',
      verified: true,
      followers: '25.8M'
    },
    location: {
      latitude: 37.3382,
      longitude: -122.0113,
      city: 'Cupertino',
      state: 'California',
      country: 'USA'
    },
    content: {
      type: 'video',
      text: 'iPhone 15 Pro Max - Shot on iPhone campaign results are incredible! Creativity unleashed. 📱 #ShotOniPhone #iPhone15',
      media: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?q=80&w=400',
      timestamp: '1d ago'
    },
    stats: {
      likes: 1500000,
      comments: 85000,
      shares: 30000,
      views: 6200000
    }
  },

  // More Celebrities
  {
    id: 'post_celebrity_4',
    user: {
      id: 'deepika',
      name: 'Deepika Padukone',
      category: 'celebrity',
      avatar: 'https://images.unsplash.com/photo-1494790108755-2616b612b786?q=80&w=150',
      verified: true,
      followers: '68.7M'
    },
    location: {
      latitude: 19.0760,
      longitude: 72.8777,
      city: 'Mumbai',
      state: 'Maharashtra',
      country: 'India'
    },
    content: {
      type: 'image',
      text: 'Mental health awareness is so important. Let\'s break the stigma together. 💚 #MentalHealth #Awareness',
      media: 'https://images.unsplash.com/photo-1559757175-0eb30cd8c063?q=80&w=400',
      timestamp: '18h ago'
    },
    stats: {
      likes: 950000,
      comments: 42000,
      shares: 18000,
      views: 4100000
    }
  },
  {
    id: 'post_celebrity_5',
    user: {
      id: 'the_rock',
      name: 'Dwayne Johnson',
      category: 'celebrity',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=150',
      verified: true,
      followers: '390M'
    },
    location: {
      latitude: 34.0522,
      longitude: -118.2437,
      city: 'Los Angeles',
      state: 'California',
      country: 'USA'
    },
    content: {
      type: 'video',
      text: 'Iron Paradise session complete! Remember, success is earned through sweat and dedication. 💪 #IronParadise #Motivation',
      media: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?q=80&w=400',
      timestamp: '10h ago'
    },
    stats: {
      likes: 4200000,
      comments: 280000,
      shares: 120000,
      views: 15000000
    }
  },

  // More Politicians
  {
    id: 'post_politician_3',
    user: {
      id: 'trudeau',
      name: 'Justin Trudeau',
      category: 'politician',
      avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?q=80&w=150',
      verified: true,
      followers: '8.2M'
    },
    location: {
      latitude: 45.4215,
      longitude: -75.6972,
      city: 'Ottawa',
      state: 'Ontario',
      country: 'Canada'
    },
    content: {
      type: 'image',
      text: 'Climate change action starts with each of us. Canada leading the way in green energy! 🌱 #ClimateAction #GreenCanada',
      media: 'https://images.unsplash.com/photo-1473773508845-188df298d2d1?q=80&w=400',
      timestamp: '14h ago'
    },
    stats: {
      likes: 420000,
      comments: 18000,
      shares: 8500,
      views: 1800000
    }
  },

  // More Entrepreneurs
  {
    id: 'post_entrepreneur_3',
    user: {
      id: 'mukesh_ambani',
      name: 'Mukesh Ambani',
      category: 'entrepreneur',
      avatar: 'https://images.unsplash.com/photo-1556157382-97eda2d62296?q=80&w=150',
      verified: true,
      followers: '1.2M'
    },
    location: {
      latitude: 19.0760,
      longitude: 72.8777,
      city: 'Mumbai',
      state: 'Maharashtra',
      country: 'India'
    },
    content: {
      type: 'image',
      text: 'Jio 5G network now covers 95% of India! Connecting every corner of our nation. 📶 #Jio5G #DigitalIndia',
      media: 'https://images.unsplash.com/photo-1558618047-3c8c76ca7d13?q=80&w=400',
      timestamp: '1d ago'
    },
    stats: {
      likes: 680000,
      comments: 28000,
      shares: 12000,
      views: 2500000
    }
  },
  {
    id: 'post_entrepreneur_4',
    user: {
      id: 'jeff_bezos',
      name: 'Jeff Bezos',
      category: 'entrepreneur',
      avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?q=80&w=150',
      verified: true,
      followers: '4.8M'
    },
    location: {
      latitude: 47.6062,
      longitude: -122.3321,
      city: 'Seattle',
      state: 'Washington',
      country: 'USA'
    },
    content: {
      type: 'image',
      text: 'Blue Origin\'s latest mission successful! Space tourism is becoming reality. 🚀 #BlueOrigin #SpaceTourism',
      media: 'https://images.unsplash.com/photo-1446776653964-20c1d3a81b06?q=80&w=400',
      timestamp: '2d ago'
    },
    stats: {
      likes: 1100000,
      comments: 55000,
      shares: 22000,
      views: 4200000
    }
  },

  // More Businesses
  {
    id: 'post_business_3',
    user: {
      id: 'microsoft',
      name: 'Microsoft',
      category: 'business',
      avatar: 'https://images.unsplash.com/photo-1633409361618-c73427e4e206?q=80&w=150',
      verified: true,
      followers: '15.5M'
    },
    location: {
      latitude: 47.6441,
      longitude: -122.1306,
      city: 'Redmond',
      state: 'Washington',
      country: 'USA'
    },
    content: {
      type: 'video',
      text: 'Microsoft Copilot is transforming how teams work together. AI-powered productivity for everyone! 🤖 #Copilot #AI #Productivity',
      media: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=400',
      timestamp: '16h ago'
    },
    stats: {
      likes: 750000,
      comments: 32000,
      shares: 18000,
      views: 3100000
    }
  },
  {
    id: 'post_business_4',
    user: {
      id: 'tata_group',
      name: 'Tata Group',
      category: 'business',
      avatar: 'https://images.unsplash.com/photo-1549924231-f129b911e442?q=80&w=150',
      verified: true,
      followers: '3.8M'
    },
    location: {
      latitude: 19.0760,
      longitude: 72.8777,
      city: 'Mumbai',
      state: 'Maharashtra',
      country: 'India'
    },
    content: {
      type: 'image',
      text: '155 years of innovation and excellence. Building the nation, empowering communities. 🏗️ #TataGroup #Innovation #Heritage',
      media: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=400',
      timestamp: '1d ago'
    },
    stats: {
      likes: 520000,
      comments: 22000,
      shares: 9500,
      views: 1900000
    }
  },

  // International Mix
  {
    id: 'post_celebrity_6',
    user: {
      id: 'leonardo',
      name: 'Leonardo DiCaprio',
      category: 'celebrity',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=150',
      verified: true,
      followers: '56.2M'
    },
    location: {
      latitude: 34.0522,
      longitude: -118.2437,
      city: 'Los Angeles',
      state: 'California',
      country: 'USA'
    },
    content: {
      type: 'image',
      text: 'Ocean conservation efforts showing real results! Every action matters for our planet. 🌊 #OceanConservation #ClimateAction',
      media: 'https://images.unsplash.com/photo-1559827260-dc66d52bef19?q=80&w=400',
      timestamp: '20h ago'
    },
    stats: {
      likes: 1800000,
      comments: 65000,
      shares: 35000,
      views: 7200000
    }
  },
  {
    id: 'post_entrepreneur_5',
    user: {
      id: 'jack_ma',
      name: 'Jack Ma',
      category: 'entrepreneur',
      avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?q=80&w=150',
      verified: true,
      followers: '8.9M'
    },
    location: {
      latitude: 31.2304,
      longitude: 121.4737,
      city: 'Shanghai',
      state: 'Shanghai',
      country: 'China'
    },
    content: {
      type: 'image',
      text: 'Education is the key to future success. Investing in young entrepreneurs across Asia! 🎓 #Education #Entrepreneurship #Asia',
      media: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?q=80&w=400',
      timestamp: '1d ago'
    },
    stats: {
      likes: 620000,
      comments: 28000,
      shares: 14000,
      views: 2400000
    }
  }
];

// Initial map region
// Mock Debates Data
const MOCK_DEBATES = [
  {
    id: 'debate_1',
    title: 'Should AI Development Be Regulated?',
    description: 'Join the discussion on whether artificial intelligence development needs stricter regulations to ensure safety and ethical use.',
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
  },
  {
    id: 'debate_2',
    title: 'Climate Action: Government vs Individual Responsibility',
    description: 'Debate on whether climate change solutions should be driven by government policies or individual actions.',
    host: {
      id: 'greta_thunberg',
      name: 'Greta Thunberg',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=150',
      verified: true,
    },
    location: {
      latitude: 59.3293,
      longitude: 18.0686,
      city: 'Stockholm',
      country: 'Sweden',
    },
    poll: {
      question: 'Who should lead climate action?',
      options: [
        { id: 'opt1', text: 'Government policies', votes: 18900, percentage: 52 },
        { id: 'opt2', text: 'Individual actions', votes: 17400, percentage: 48 },
      ],
    },
    engagement: {
      votes: 36300,
      comments: 2150,
    },
    createdAt: '5h ago',
    category: 'Environment',
  },
  {
    id: 'debate_3',
    title: 'Remote Work: Future of Employment?',
    description: 'Discussing whether remote work will become the standard or if offices will make a comeback.',
    host: {
      id: 'satya_nadella',
      name: 'Satya Nadella',
      avatar: 'https://images.unsplash.com/photo-1507591064344-4c6ce005b128?q=80&w=150',
      verified: true,
    },
    location: {
      latitude: 47.6062,
      longitude: -122.3321,
      city: 'Seattle',
      country: 'USA',
    },
    poll: {
      question: 'What is the future of work?',
      options: [
        { id: 'opt1', text: 'Fully remote', votes: 11200, percentage: 28 },
        { id: 'opt2', text: 'Hybrid model', votes: 23400, percentage: 58 },
        { id: 'opt3', text: 'Back to office', votes: 5400, percentage: 14 },
      ],
    },
    engagement: {
      votes: 40000,
      comments: 1890,
    },
    createdAt: '1d ago',
    category: 'Business',
  },
  {
    id: 'debate_4',
    title: 'Universal Basic Income: Solution or Problem?',
    description: 'Exploring whether UBI can solve economic inequality or create dependency.',
    host: {
      id: 'andrew_yang',
      name: 'Andrew Yang',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=150',
      verified: true,
    },
    location: {
      latitude: 40.7128,
      longitude: -74.0060,
      city: 'New York',
      country: 'USA',
    },
    poll: {
      question: 'Do you support Universal Basic Income?',
      options: [
        { id: 'opt1', text: 'Yes, it\'s necessary', votes: 15600, percentage: 48 },
        { id: 'opt2', text: 'No, it creates dependency', votes: 16800, percentage: 52 },
      ],
    },
    engagement: {
      votes: 32400,
      comments: 1450,
    },
    createdAt: '3h ago',
    category: 'Politics',
  },
];

const INITIAL_REGION: Region = {
  latitude: 20.5937,
  longitude: 78.9629,
  latitudeDelta: 60,
  longitudeDelta: 60,
};

export default function MapFeedScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [activeTab, setActiveTab] = useState('follow-regions');
  const [selectedCategory, setSelectedCategory] = useState(params.category as string || 'all');
  
  // Set debates category if passed from home page
  useEffect(() => {
    if (params.category === 'debates') {
      setSelectedCategory('debates');
    }
  }, [params.category]);
  const [selectedPost, setSelectedPost] = useState<any>(null);
  const [selectedTreeLocation, setSelectedTreeLocation] = useState<any>(null);
  const [selectedDebate, setSelectedDebate] = useState<any>(null);
  const [isMapReady, setIsMapReady] = useState(false);
  const [verifiedVoicePosts, setVerifiedVoicePosts] = useState<any[]>([]);
  const [treesPlantedCount, setTreesPlantedCount] = useState(7700); // Live count
  const [showPlantTreeModal, setShowPlantTreeModal] = useState(false);
  

  // Refs
  const mapRef = useRef<MapView>(null);
  const postBottomSheetRef = useRef<BottomSheetModal>(null);
  const treeBottomSheetRef = useRef<BottomSheetModal>(null);
  const debateBottomSheetRef = useRef<BottomSheetModal>(null);
  const { user } = useAuth();

  // Load Verified Voice posts from AsyncStorage
  const loadVerifiedVoicePosts = useCallback(async () => {
    try {
      const storedPosts = await AsyncStorage.getItem('local_map_feed_posts');
      if (storedPosts) {
        const parsedPosts = JSON.parse(storedPosts);
        console.log(`📍 Loaded ${parsedPosts.length} Verified Voice posts`);
        setVerifiedVoicePosts(parsedPosts);
      }
    } catch (error) {
      console.error('Error loading Verified Voice posts:', error);
    }
  }, []);


  // Listen for map feed updates
  useEffect(() => {
    loadVerifiedVoicePosts();

    const subscription = DeviceEventEmitter.addListener(
      'infliq-map-feed-updated',
      loadVerifiedVoicePosts
    );

    return () => {
      subscription.remove();
    };
  }, [loadVerifiedVoicePosts]);


  // Filter posts based on selected category - now includes verified voice posts
  const filteredPosts = useMemo(() => {
    // Combine verified voice posts with MAP_POSTS
    const allPosts = [...verifiedVoicePosts, ...MAP_POSTS];
    
    if (selectedCategory === 'all') {
      return allPosts;
    }
    // Verified voice posts are category 'verified'
    return allPosts.filter(post => 
      post.user.category === selectedCategory || 
      (selectedCategory === 'celebrity' && post.type === 'verified-voice')
    );
  }, [selectedCategory, verifiedVoicePosts]);

  // Handle category selection
  const handleCategorySelect = useCallback((categoryId: string) => {
    setSelectedCategory(categoryId);
    
    // Animate to appropriate region based on category
    if (categoryId === 'all') {
      mapRef.current?.animateToRegion(INITIAL_REGION, 1000);
    } else {
      // Focus on regions with posts from this category
      const categoryPosts = MAP_POSTS.filter(post => post.user.category === categoryId);
      if (categoryPosts.length > 0) {
        const firstPost = categoryPosts[0];
        mapRef.current?.animateToRegion({
          latitude: firstPost.location.latitude,
          longitude: firstPost.location.longitude,
          latitudeDelta: 20,
          longitudeDelta: 20,
        }, 1000);
      }
    }
  }, []);

  // Handle post marker press
  const handlePostPress = useCallback((post: any) => {
    setSelectedPost(post);
    postBottomSheetRef.current?.present();
  }, []);

  // Handle tree location marker press
  const handleTreeLocationPress = useCallback((treeLocation: any) => {
    setSelectedTreeLocation(treeLocation);
    treeBottomSheetRef.current?.present();
  }, []);

  // Handle debate marker press
  const handleDebatePress = useCallback((debate: any) => {
    setSelectedDebate(debate);
    debateBottomSheetRef.current?.present();
  }, []);

  // Handle debate vote
  const handleDebateVote = useCallback(async (debateId: string, optionId: string) => {
    // TODO: Call API
    console.log('Voting on debate:', debateId, optionId);
  }, []);

  // Handle join debate
  const handleJoinDebate = useCallback((debateId: string) => {
    console.log('Joining debate:', debateId);
  }, []);

  // Handle plant tree action
  const handlePlantTree = useCallback(() => {
    setShowPlantTreeModal(true);
  }, []);

  // Handle confirm tree planting
  const handleConfirmTreePlanting = useCallback(() => {
    setTreesPlantedCount(prev => prev + 1);
    setShowPlantTreeModal(false);
    Alert.alert(
      'Tree Planted Successfully! 🌱',
      'Thank you for contributing to a greener planet! Your tree will be planted and tracked.',
      [{ text: 'OK' }]
    );
  }, []);

  // Format numbers for display
  const formatNumber = (num: number) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };

  // Render backdrop for bottom sheet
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

  // Get marker style based on category
  const getMarkerStyle = (category: string) => {
    const categoryConfig = CATEGORIES.find(cat => cat.id === category);
    return {
      backgroundColor: categoryConfig?.color || '#3B82F6',
    };
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <BottomSheetModalProvider>
        <SafeAreaView style={styles.container}>
          <StatusBar barStyle="dark-content" />
          
          {/* Header */}
          <View style={styles.header}>
            <Pressable onPress={() => router.back()} style={styles.backButton}>
              <ArrowLeft size={24} color="#000" />
            </Pressable>
            <Text style={styles.headerTitle}>Map Feed</Text>
            <View style={styles.backButton} />
          </View>

          {/* Main Tabs */}
          <View style={styles.mainTabsContainer}>
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.mainTabsContent}
            >
              {MAIN_TABS.map((tab) => {
                const Icon = tab.icon;
                const isSelected = activeTab === tab.id;
                
                return (
                  <Pressable
                    key={tab.id}
                    style={[
                      styles.mainTab,
                      isSelected && { backgroundColor: tab.color }
                    ]}
                    onPress={() => setActiveTab(tab.id)}
                  >
                    <Icon 
                      size={20} 
                      color={isSelected ? '#fff' : '#666'} 
                    />
                    <Text style={[
                      styles.mainTabText,
                      isSelected && { color: '#fff' }
                    ]}>
                      {tab.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>


          {/* Partnership Card - Show only for Plant a Tree tab */}
          {activeTab === 'plant-tree' && (
            <Animated.View 
              entering={FadeIn.duration(500)}
              style={styles.partnershipCard}
            >
              <LinearGradient
                colors={['#10B981', '#059669']}
                style={styles.partnershipGradient}
              >
                <View style={styles.partnershipContent}>
                  <View style={styles.partnershipHeader}>
                    <TreePine size={24} color="#fff" />
                    <Text style={styles.partnershipTitle}>Infliq x Grow Trees</Text>
                  </View>
                  <Text style={styles.partnershipDescription}>
                    Infliq has partnered with Grow Trees to create a greener ecosystem for our planet. 
                    Join us in planting trees and making a positive environmental impact.
                  </Text>
                  <View style={styles.partnershipStats}>
                    <View style={styles.partnershipStat}>
                      <Text style={styles.partnershipStatNumber}>{formatNumber(treesPlantedCount)}</Text>
                      <Text style={styles.partnershipStatLabel}>Trees Planted</Text>
                    </View>
                    <View style={styles.partnershipStat}>
                      <Text style={styles.partnershipStatNumber}>5</Text>
                      <Text style={styles.partnershipStatLabel}>Cities</Text>
                    </View>
                    <View style={styles.partnershipStat}>
                      <Text style={styles.partnershipStatNumber}>Live</Text>
                      <Text style={styles.partnershipStatLabel}>Tracking</Text>
                    </View>
                  </View>
                </View>
              </LinearGradient>
            </Animated.View>
          )}

          {/* Category Filter Tabs - Show only for Follow Regions tab */}
          {activeTab === 'follow-regions' && (
            <View style={styles.filterContainer}>
              <ScrollView 
                horizontal 
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterContent}
              >
                {CATEGORIES.map((category) => {
                  const Icon = category.icon;
                  const isSelected = selectedCategory === category.id;
                  
                  return (
                    <Pressable
                      key={category.id}
                      style={[
                        styles.categoryTab,
                        isSelected && { backgroundColor: category.color }
                      ]}
                      onPress={() => handleCategorySelect(category.id)}
                    >
                      <Icon 
                        size={18} 
                        color={isSelected ? '#fff' : '#666'} 
                      />
                      <Text style={[
                        styles.categoryText,
                        isSelected && { color: '#fff' }
                      ]}>
                        {category.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {/* Map */}
          <View style={styles.mapContainer}>
            <MapView
              ref={mapRef}
              style={styles.map}
              initialRegion={INITIAL_REGION}
              onMapReady={() => setIsMapReady(true)}
              onRegionChangeComplete={(region) => {
                // Handle region change if needed
              }}
              showsUserLocation={true}
              showsMyLocationButton={true}
              showsCompass={true}
              showsScale={true}
              mapType="standard"
              clusterColor="#3B82F6"
              clusterTextColor="#fff"
              clusterFontFamily="Inter_600SemiBold"
            >
              {/* Show user posts for Follow Regions tab */}
              {activeTab === 'follow-regions' && filteredPosts.map((post) => (
                <Marker
                  key={post.id}
                  coordinate={{
                    latitude: post.location.latitude,
                    longitude: post.location.longitude,
                  }}
                  title={post.user.name}
                  description={post.content.text.substring(0, 100) + '...'}
                  onPress={() => handlePostPress(post)}
                >
                  <View style={styles.markerContainer}>
                    <View style={[
                      styles.marker,
                      getMarkerStyle(post.user.category)
                    ]}>
                      <Image
                        source={{ uri: post.user.avatar }}
                        style={styles.markerAvatar}
                        contentFit="cover"
                      />
                    </View>
                    <View style={[styles.markerCategory, getMarkerStyle(post.user.category)]} />
                  </View>
                </Marker>
              ))}

              {/* Show tree locations for Plant a Tree tab */}
              {activeTab === 'plant-tree' && TREE_LOCATIONS.map((treeLocation) => (
                <Marker
                  key={treeLocation.id}
                  coordinate={{
                    latitude: treeLocation.location.latitude,
                    longitude: treeLocation.location.longitude,
                  }}
                  title={`${treeLocation.treesPlanted} Trees Planted`}
                  description={`${treeLocation.type} - ${treeLocation.location.city}`}
                  onPress={() => handleTreeLocationPress(treeLocation)}
                >
                  <View style={styles.treeMarkerContainer}>
                    <View style={styles.treeMarker}>
                      <Leaf size={24} color="#fff" />
                    </View>
                    <View style={styles.treeMarkerCount}>
                      <Text style={styles.treeMarkerCountText}>{formatNumber(treeLocation.treesPlanted)}</Text>
                    </View>
                  </View>
                </Marker>
              ))}

              {/* Show global pulse data for Global Pulse tab */}
              {activeTab === 'global-pulse' && MAP_POSTS.map((post) => (
                <Marker
                  key={post.id}
                  coordinate={{
                    latitude: post.location.latitude,
                    longitude: post.location.longitude,
                  }}
                  title={post.user.name}
                  description={`${formatNumber(post.stats.views)} views`}
                  onPress={() => handlePostPress(post)}
                >
                  <View style={styles.markerContainer}>
                    <View style={styles.globalPulseMarker}>
                      <Zap size={20} color="#fff" />
                    </View>
                    <View style={styles.globalPulseIndicator} />
                  </View>
                </Marker>
              ))}

              {/* Show debates for Debates category */}
              {selectedCategory === 'debates' && MOCK_DEBATES.map((debate) => (
                <Marker
                  key={debate.id}
                  coordinate={{
                    latitude: debate.location.latitude,
                    longitude: debate.location.longitude,
                  }}
                  title={debate.title}
                  description={`${debate.host.name} • ${debate.engagement.votes.toLocaleString()} votes`}
                  onPress={() => handleDebatePress(debate)}
                >
                  <View style={styles.markerContainer}>
                    <View style={styles.debateMarker}>
                      <Scale size={20} color="#fff" />
                    </View>
                    <View style={styles.debateMarkerIndicator} />
                  </View>
                </Marker>
              ))}
            </MapView>
          </View>

          {/* Stats Bar */}
          <Animated.View 
            entering={SlideInUp.duration(500)}
            style={styles.statsContainer}
          >
            <View style={styles.statsContent}>
              {activeTab === 'follow-regions' && (
                <>
                  <View style={styles.statItem}>
                    <MapPin size={16} color="#666" />
                    <Text style={styles.statText}>{filteredPosts.length} Posts</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Users size={16} color="#666" />
                    <Text style={styles.statText}>
                      {new Set(filteredPosts.map(p => p.user.id)).size} Users
                    </Text>
                  </View>
                  <View style={styles.statItem}>
                    <Eye size={16} color="#666" />
                    <Text style={styles.statText}>
                      {formatNumber(filteredPosts.reduce((sum, p) => sum + p.stats.views, 0))} Views
                    </Text>
                  </View>
                </>
              )}
              
              {activeTab === 'global-pulse' && (
                <>
                  <View style={styles.statItem}>
                    <Zap size={16} color="#8B5CF6" />
                    <Text style={styles.statText}>Global Activity</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Eye size={16} color="#666" />
                    <Text style={styles.statText}>
                      {formatNumber(MAP_POSTS.reduce((sum, p) => sum + p.stats.views, 0))} Views
                    </Text>
                  </View>
                  <View style={styles.statItem}>
                    <Heart size={16} color="#666" />
                    <Text style={styles.statText}>
                      {formatNumber(MAP_POSTS.reduce((sum, p) => sum + p.stats.likes, 0))} Likes
                    </Text>
                  </View>
                </>
              )}
              
              {activeTab === 'plant-tree' && (
                <>
                  <View style={styles.statItem}>
                    <TreePine size={16} color="#10B981" />
                    <Text style={styles.statText}>{formatNumber(treesPlantedCount)} Trees</Text>
                  </View>
                  <View style={styles.statItem}>
                    <MapPin size={16} color="#666" />
                    <Text style={styles.statText}>{TREE_LOCATIONS.length} Locations</Text>
                  </View>
                  <Pressable style={styles.plantTreeButton} onPress={handlePlantTree}>
                    <Leaf size={16} color="#fff" />
                    <Text style={styles.plantTreeButtonText}>Plant Tree</Text>
                  </Pressable>
                </>
              )}
            </View>
          </Animated.View>

          {/* Post Details Bottom Sheet */}
          <BottomSheetModal
            ref={postBottomSheetRef}
            snapPoints={['70%', '95%']}
            backdropComponent={renderBackdrop}
            handleIndicatorStyle={{ backgroundColor: '#999' }}
            enablePanDownToClose={true}
            index={0}
            enableContentPanningGesture={true}
            enableHandlePanningGesture={true}
            backgroundStyle={{ backgroundColor: '#fff' }}
          >
            {selectedPost && (
              <BottomSheetView style={styles.postDetailContainer}>
                <ScrollView showsVerticalScrollIndicator={false}>
                  {/* User Header */}
                  <View style={styles.postHeader}>
                    <View style={styles.userInfo}>
                      <Image
                        source={{ uri: selectedPost.user.avatar }}
                        style={styles.userAvatar}
                        contentFit="cover"
                      />
                      <View style={styles.userDetails}>
                        <View style={styles.userNameRow}>
                          <Text style={styles.userName}>{selectedPost.user.name}</Text>
                          {selectedPost.user.verified && (
                            <View style={styles.verifiedBadge}>
                              <Text style={styles.verifiedText}>✓</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.userCategory}>
                          {CATEGORIES.find(cat => cat.id === selectedPost.user.category)?.name}
                        </Text>
                        <Text style={styles.userFollowers}>
                          {selectedPost.user.followers} followers
                        </Text>
                      </View>
                    </View>
                    <View style={styles.locationInfo}>
                      <MapPin size={14} color="#666" />
                      <Text style={styles.locationText}>
                        {selectedPost.location.city}, {selectedPost.location.country}
                      </Text>
                    </View>
                  </View>

                  {/* Post Content */}
                  <View style={styles.postContent}>
                    <Text style={styles.postText}>{selectedPost.content.text}</Text>
                    
                    {selectedPost.content.media && (
                      <View style={styles.mediaContainer}>
                        {selectedPost.content.type === 'video' ? (
                          <Video
                            source={{ uri: selectedPost.content.media }}
                            style={styles.mediaPreview}
                            resizeMode={ResizeMode.COVER}
                            shouldPlay={false}
                            isLooping={false}
                            isMuted={true}
                            useNativeControls={true}
                          />
                        ) : (
                          <Image
                            source={{ uri: selectedPost.content.media }}
                            style={styles.mediaPreview}
                            contentFit="cover"
                          />
                        )}
                      </View>
                    )}
                  </View>

                  {/* Engagement Stats */}
                  <View style={styles.engagementContainer}>
                    <Text style={styles.engagementTitle}>Engagement Stats</Text>
                    
                    <View style={styles.statsGrid}>
                      <View style={styles.statCard}>
                        <Heart size={20} color="#FF3040" />
                        <Text style={styles.statNumber}>
                          {formatNumber(selectedPost.stats.likes)}
                        </Text>
                        <Text style={styles.statLabel}>Likes</Text>
                      </View>
                      
                      <View style={styles.statCard}>
                        <MessageCircle size={20} color="#3B82F6" />
                        <Text style={styles.statNumber}>
                          {formatNumber(selectedPost.stats.comments)}
                        </Text>
                        <Text style={styles.statLabel}>Comments</Text>
                      </View>
                      
                      <View style={styles.statCard}>
                        <Share2 size={20} color="#10B981" />
                        <Text style={styles.statNumber}>
                          {formatNumber(selectedPost.stats.shares)}
                        </Text>
                        <Text style={styles.statLabel}>Shares</Text>
                      </View>
                      
                      <View style={styles.statCard}>
                        <Eye size={20} color="#8B5CF6" />
                        <Text style={styles.statNumber}>
                          {formatNumber(selectedPost.stats.views)}
                        </Text>
                        <Text style={styles.statLabel}>Views</Text>
                      </View>
                    </View>
                  </View>

                  {/* Action Buttons */}
                  <View style={styles.actionButtons}>
                    <Pressable style={[styles.actionButton, styles.likeButton]}>
                      <Heart size={18} color="#fff" />
                      <Text style={styles.actionButtonText}>Like</Text>
                    </Pressable>
                    
                    <Pressable style={[styles.actionButton, styles.commentButton]}>
                      <MessageCircle size={18} color="#fff" />
                      <Text style={styles.actionButtonText}>Comment</Text>
                    </Pressable>
                    
                    <Pressable style={[styles.actionButton, styles.shareButton]}>
                      <Share2 size={18} color="#fff" />
                      <Text style={styles.actionButtonText}>Share</Text>
                    </Pressable>
                  </View>
                </ScrollView>
              </BottomSheetView>
            )}
          </BottomSheetModal>

          {/* Tree Location Details Bottom Sheet */}
          <BottomSheetModal
            ref={treeBottomSheetRef}
            snapPoints={['60%', '90%']}
            backdropComponent={renderBackdrop}
            handleIndicatorStyle={{ backgroundColor: '#10B981' }}
            enablePanDownToClose={true}
            index={0}
            enableContentPanningGesture={true}
            enableHandlePanningGesture={true}
            backgroundStyle={{ backgroundColor: '#fff' }}
          >
            {selectedTreeLocation && (
              <BottomSheetView style={styles.treeDetailContainer}>
                <ScrollView showsVerticalScrollIndicator={false}>
                  {/* Tree Location Header */}
                  <View style={styles.treeHeader}>
                    <View style={styles.treeIconContainer}>
                      <TreePine size={32} color="#10B981" />
                    </View>
                    <View style={styles.treeDetails}>
                      <Text style={styles.treeLocationTitle}>
                        {selectedTreeLocation.location.city}, {selectedTreeLocation.location.country}
                      </Text>
                      <Text style={styles.treeType}>{selectedTreeLocation.type}</Text>
                      <Text style={styles.treeStatus}>{selectedTreeLocation.status}</Text>
                    </View>
                  </View>

                  {/* Tree Stats */}
                  <View style={styles.treeStatsContainer}>
                    <Text style={styles.treeStatsTitle}>Tree Planting Stats</Text>
                    
                    <View style={styles.treeStatsGrid}>
                      <View style={styles.treeStatCard}>
                        <Leaf size={24} color="#10B981" />
                        <Text style={styles.treeStatNumber}>
                          {formatNumber(selectedTreeLocation.treesPlanted)}
                        </Text>
                        <Text style={styles.treeStatLabel}>Trees Planted</Text>
                      </View>
                      
                      <View style={styles.treeStatCard}>
                        <Calendar size={24} color="#10B981" />
                        <Text style={styles.treeStatNumber}>
                          {selectedTreeLocation.datePlanted}
                        </Text>
                        <Text style={styles.treeStatLabel}>Date Planted</Text>
                      </View>
                    </View>
                  </View>

                  {/* Environmental Impact */}
                  <View style={styles.environmentalImpact}>
                    <Text style={styles.impactTitle}>Environmental Impact</Text>
                    <View style={styles.impactStats}>
                      <View style={styles.impactItem}>
                        <Text style={styles.impactNumber}>
                          {(selectedTreeLocation.treesPlanted * 22).toLocaleString()} kg
                        </Text>
                        <Text style={styles.impactLabel}>CO₂ Absorbed/Year</Text>
                      </View>
                      <View style={styles.impactItem}>
                        <Text style={styles.impactNumber}>
                          {(selectedTreeLocation.treesPlanted * 260).toLocaleString()} gallons
                        </Text>
                        <Text style={styles.impactLabel}>Water Filtered/Year</Text>
                      </View>
                    </View>
                  </View>

                  {/* Action Buttons */}
                  <View style={styles.treeActionButtons}>
                    <Pressable style={[styles.treeActionButton, styles.plantMoreButton]} onPress={handlePlantTree}>
                      <TreePine size={18} color="#fff" />
                      <Text style={styles.treeActionButtonText}>Plant More Trees</Text>
                    </Pressable>
                    
                    <Pressable style={[styles.treeActionButton, styles.shareButton]}>
                      <Share2 size={18} color="#fff" />
                      <Text style={styles.treeActionButtonText}>Share Impact</Text>
                    </Pressable>
                  </View>
                </ScrollView>
              </BottomSheetView>
            )}
          </BottomSheetModal>

          {/* Debate Bottom Sheet */}
          <DebateBottomSheet
            debate={selectedDebate}
            bottomSheetRef={debateBottomSheetRef}
            onVote={handleDebateVote}
            onJoin={handleJoinDebate}
          />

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

        </SafeAreaView>
      </BottomSheetModalProvider>
    </GestureHandlerRootView>
  );
}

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
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
  },
  filterContainer: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    paddingVertical: 12,
  },
  filterContent: {
    paddingHorizontal: 16,
    gap: 12,
  },
  categoryTab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f5f5f5',
    gap: 8,
  },
  categoryText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  mapContainer: {
    flex: 1,
  },
  map: {
    width: '100%',
    height: '100%',
  },
  markerContainer: {
    alignItems: 'center',
    position: 'relative',
  },
  marker: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 8,
  },
  markerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  markerCategory: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#fff',
  },
  statsContainer: {
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  statsContent: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  postDetailContainer: {
    flex: 1,
    padding: 20,
  },
  postHeader: {
    marginBottom: 16,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  userAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginRight: 12,
  },
  userDetails: {
    flex: 1,
  },
  userNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  userName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    marginRight: 8,
  },
  verifiedBadge: {
    backgroundColor: '#3B82F6',
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifiedText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  userCategory: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
    marginBottom: 2,
  },
  userFollowers: {
    fontSize: 12,
    color: '#999',
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    fontSize: 12,
    color: '#666',
  },
  postContent: {
    marginBottom: 20,
  },
  postText: {
    fontSize: 16,
    lineHeight: 22,
    color: '#000',
    marginBottom: 12,
  },
  mediaContainer: {
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
  },
  mediaPreview: {
    width: '100%',
    height: 200,
    backgroundColor: '#f5f5f5',
  },
  engagementContainer: {
    marginBottom: 20,
  },
  engagementTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    gap: 4,
  },
  statNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    paddingBottom: 20,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  likeButton: {
    backgroundColor: '#FF3040',
  },
  commentButton: {
    backgroundColor: '#3B82F6',
  },
  shareButton: {
    backgroundColor: '#10B981',
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  // Main Tabs Styles
  mainTabsContainer: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    paddingVertical: 12,
  },
  mainTabsContent: {
    paddingHorizontal: 16,
    gap: 12,
  },
  mainTab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
    backgroundColor: '#f5f5f5',
    gap: 8,
  },
  mainTabText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  // Partnership Card Styles
  partnershipCard: {
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 8,
  },
  partnershipGradient: {
    padding: 20,
  },
  partnershipContent: {
    alignItems: 'center',
  },
  partnershipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  partnershipTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },
  partnershipDescription: {
    fontSize: 14,
    color: '#fff',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 16,
    opacity: 0.9,
  },
  partnershipStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
  },
  partnershipStat: {
    alignItems: 'center',
  },
  partnershipStatNumber: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 4,
  },
  partnershipStatLabel: {
    fontSize: 12,
    color: '#fff',
    opacity: 0.8,
  },
  // Tree Marker Styles
  treeMarkerContainer: {
    alignItems: 'center',
    position: 'relative',
  },
  treeMarker: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#10B981',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 8,
  },
  treeMarkerCount: {
    position: 'absolute',
    bottom: -8,
    backgroundColor: '#059669',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#fff',
  },
  treeMarkerCountText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#fff',
  },
  // Global Pulse Marker Styles
  globalPulseMarker: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#8B5CF6',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 8,
  },
  globalPulseIndicator: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#A855F7',
    borderWidth: 2,
    borderColor: '#fff',
  },
  universeLayerToggles: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  universeLayerToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    gap: 4,
  },
  universeLayerToggleActiveGreen: {
    backgroundColor: '#10B981',
    borderColor: '#10B981',
  },
  universeLayerToggleActiveRed: {
    backgroundColor: '#EF4444',
    borderColor: '#EF4444',
  },
  universeLayerToggleActiveBlue: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  universeLayerToggleText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#666',
  },
  universeLayerToggleTextActive: {
    color: '#fff',
  },
  universeAddButton: {
    backgroundColor: '#10B981',
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 'auto',
  },
  universePinContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  universePinCount: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: '#fff',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  universePinCountText: {
    fontSize: 9,
    fontWeight: '600',
    color: '#000',
  },
  universeUploadSheet: {
    flex: 1,
    padding: 20,
  },
  universeUploadHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  universeUploadTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#000',
  },
  universeUploadCloseButton: {
    padding: 4,
  },
  universeUploadTypeSelection: {
    gap: 16,
  },
  universeUploadSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 12,
  },
  universeUploadTypeButton: {
    padding: 20,
    borderRadius: 12,
    gap: 8,
  },
  universeUploadTypeGreen: {
    backgroundColor: '#10B981',
  },
  universeUploadTypeRed: {
    backgroundColor: '#EF4444',
  },
  universeUploadTypeBlue: {
    backgroundColor: '#3B82F6',
  },
  universeUploadTypeText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  universeUploadTypeDescription: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  universeUploadForm: {
    flex: 1,
  },
  universeUploadFormHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  universeUploadBackButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  universeUploadBackText: {
    fontSize: 16,
    color: '#666',
  },
  universeTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  universeTypeBadgeGreen: {
    backgroundColor: '#10B981',
  },
  universeTypeBadgeRed: {
    backgroundColor: '#EF4444',
  },
  universeTypeBadgeBlue: {
    backgroundColor: '#3B82F6',
  },
  universeTypeBadgeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  universeFormLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    marginTop: 16,
    marginBottom: 8,
  },
  universeFormInput: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#000',
    backgroundColor: '#f8f9fa',
  },
  universeFormTextArea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  universeMediaButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  universeMediaButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    gap: 8,
  },
  universeMediaButtonText: {
    fontSize: 14,
    color: '#666',
  },
  universeMediaPreview: {
    marginTop: 12,
    position: 'relative',
  },
  universeMediaPreviewImage: {
    width: '100%',
    height: 200,
    borderRadius: 8,
  },
  universeMediaPreviewVideo: {
    width: '100%',
    height: 200,
    borderRadius: 8,
  },
  universeRemoveMediaButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 20,
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  universeSubmitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    marginTop: 24,
    gap: 8,
  },
  universeSubmitButtonGreen: {
    backgroundColor: '#10B981',
  },
  universeSubmitButtonRed: {
    backgroundColor: '#EF4444',
  },
  universeSubmitButtonBlue: {
    backgroundColor: '#3B82F6',
  },
  universeSubmitButtonDisabled: {
    opacity: 0.6,
  },
  universeSubmitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  debateMarker: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 8,
  },
  debateMarkerIndicator: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#3B82F6',
    borderWidth: 2,
    borderColor: '#fff',
  },
  // Plant Tree Button Styles
  plantTreeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10B981',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  plantTreeButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  // Tree Detail Styles
  treeDetailContainer: {
    flex: 1,
    padding: 20,
  },
  treeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  treeIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#f0fdf4',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  treeDetails: {
    flex: 1,
  },
  treeLocationTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    marginBottom: 4,
  },
  treeType: {
    fontSize: 16,
    color: '#10B981',
    fontWeight: '600',
    marginBottom: 2,
  },
  treeStatus: {
    fontSize: 14,
    color: '#666',
  },
  treeStatsContainer: {
    marginBottom: 20,
  },
  treeStatsTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    marginBottom: 16,
  },
  treeStatsGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  treeStatCard: {
    flex: 1,
    backgroundColor: '#f0fdf4',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    gap: 8,
  },
  treeStatNumber: {
    fontSize: 18,
    fontWeight: '700',
    color: '#10B981',
  },
  treeStatLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  environmentalImpact: {
    marginBottom: 20,
  },
  impactTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    marginBottom: 16,
  },
  impactStats: {
    flexDirection: 'row',
    gap: 12,
  },
  impactItem: {
    flex: 1,
    backgroundColor: '#f0fdf4',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  impactNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: '#10B981',
    marginBottom: 4,
  },
  impactLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  treeActionButtons: {
    flexDirection: 'row',
    gap: 12,
    paddingBottom: 20,
  },
  treeActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  plantMoreButton: {
    backgroundColor: '#10B981',
  },
  treeActionButtonText: {
    color: '#fff',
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
}); 
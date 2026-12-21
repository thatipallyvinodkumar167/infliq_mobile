import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, Pressable, TextInput, Dimensions, ScrollView, Platform, ViewStyle, TextStyle, ImageStyle, Image, KeyboardAvoidingView, Keyboard, Alert, Modal, TouchableOpacity, Animated, DeviceEventEmitter, ActivityIndicator } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Search, MapPin, Filter, User, Briefcase, Film, Flag, ChevronDown, UserRound, MessageCircle, Bell, Trophy, Calendar, Clock, MapPin as LocationIcon, ExternalLink, Ticket, Heart, Share2, Eye, TrendingUp, Leaf, TreePine, Globe, Zap, MoreVertical, FileText, Ghost, X, AlertCircle, Target, Plus, Camera, Image as ImageIcon, Video as VideoIcon, Check, ArrowLeft } from 'lucide-react-native';
// Temporarily stubbed for local Android testing without Google Maps API key
const MapView = ({ children, style }: any) => <View style={style}>{children}</View>;
const Marker = ({ children }: any) => <>{children}</>;
import { GestureHandlerRootView, GestureDetector, Gesture } from 'react-native-gesture-handler';
import { BottomSheetModal, BottomSheetModalProvider, BottomSheetView, BottomSheetBackdrop, BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { exploreAPI, searchAPI, userAPI, ghostNoteAPI } from '../../services/api';
import { DebateBottomSheet } from '../../components/DebateBottomSheet';
import { NotificationModal } from '../../components/NotificationModal';
import { useAuth } from '../../hooks/useAuth';
import { useFollow } from '../../hooks/useFollow';
import { GhostNoteCreator } from '../../components/GhostNoteCreator';
import { GhostNoteCard } from '../../components/GhostNoteCard';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FlatList } from 'react-native';

// Day/Night Mode Configuration
const DAY_NIGHT_CONFIG = {
  NIGHT_START_HOUR: 20, // 8:00 PM
  DAY_START_HOUR: 6,    // 6:00 AM
  TRANSITION_DURATION: 2000, // 2 seconds
};

// Enhanced City Light System for Realistic Earth-from-Space Effect
const CITY_LIGHT_REGIONS = [
  // Europe - Dense interconnected networks
  {
    name: 'Western Europe',
    cities: [
      { name: 'London', lat: 51.5074, lng: -0.1278, intensity: 0.95, size: 'mega' },
      { name: 'Paris', lat: 48.8566, lng: 2.3522, intensity: 0.9, size: 'mega' },
      { name: 'Berlin', lat: 52.5200, lng: 13.4050, intensity: 0.85, size: 'large' },
      { name: 'Madrid', lat: 40.4168, lng: -3.7038, intensity: 0.8, size: 'large' },
      { name: 'Rome', lat: 41.9028, lng: 12.4964, intensity: 0.75, size: 'large' },
      { name: 'Amsterdam', lat: 52.3676, lng: 4.9041, intensity: 0.7, size: 'medium' },
      { name: 'Brussels', lat: 50.8503, lng: 4.3517, intensity: 0.7, size: 'medium' },
      { name: 'Vienna', lat: 48.2082, lng: 16.3738, intensity: 0.65, size: 'medium' },
      { name: 'Prague', lat: 50.0755, lng: 14.4378, intensity: 0.6, size: 'medium' },
      { name: 'Warsaw', lat: 52.2297, lng: 21.0122, intensity: 0.6, size: 'medium' },
    ],
    color: '#FFD700',
    networkDensity: 0.8,
    atmosphericGlow: 0.3,
  },
  
  // Asia - Massive metropolitan areas
  {
    name: 'East Asia',
    cities: [
      { name: 'Tokyo', lat: 35.6762, lng: 139.6503, intensity: 1.0, size: 'mega' },
      { name: 'Shanghai', lat: 31.2304, lng: 121.4737, intensity: 0.95, size: 'mega' },
      { name: 'Beijing', lat: 39.9042, lng: 116.4074, intensity: 0.9, size: 'mega' },
      { name: 'Seoul', lat: 37.5665, lng: 126.9780, intensity: 0.85, size: 'large' },
      { name: 'Hong Kong', lat: 22.3193, lng: 114.1694, intensity: 0.8, size: 'large' },
      { name: 'Osaka', lat: 34.6937, lng: 135.5023, intensity: 0.75, size: 'large' },
      { name: 'Guangzhou', lat: 23.1291, lng: 113.2644, intensity: 0.7, size: 'large' },
      { name: 'Shenzhen', lat: 22.5431, lng: 114.0579, intensity: 0.7, size: 'large' },
    ],
    color: '#FF6B6B',
    networkDensity: 0.9,
    atmosphericGlow: 0.4,
  },
  
  // North America - Coastal concentrations
  {
    name: 'North America',
    cities: [
      { name: 'New York', lat: 40.7128, lng: -74.0060, intensity: 0.95, size: 'mega' },
      { name: 'Los Angeles', lat: 34.0522, lng: -118.2437, intensity: 0.9, size: 'mega' },
      { name: 'Chicago', lat: 41.8781, lng: -87.6298, intensity: 0.8, size: 'large' },
      { name: 'Toronto', lat: 43.6532, lng: -79.3832, intensity: 0.75, size: 'large' },
      { name: 'Miami', lat: 25.7617, lng: -80.1918, intensity: 0.7, size: 'medium' },
      { name: 'Houston', lat: 29.7604, lng: -95.3698, intensity: 0.65, size: 'medium' },
      { name: 'Phoenix', lat: 33.4484, lng: -112.0740, intensity: 0.6, size: 'medium' },
    ],
    color: '#87CEEB',
    networkDensity: 0.7,
    atmosphericGlow: 0.25,
  },
  
  // Middle East - Concentrated coastal areas
  {
    name: 'Middle East',
    cities: [
      { name: 'Dubai', lat: 25.2048, lng: 55.2708, intensity: 0.8, size: 'large' },
      { name: 'Tehran', lat: 35.6892, lng: 51.3890, intensity: 0.7, size: 'large' },
      { name: 'Istanbul', lat: 41.0082, lng: 28.9784, intensity: 0.75, size: 'large' },
      { name: 'Cairo', lat: 30.0444, lng: 31.2357, intensity: 0.6, size: 'medium' },
      { name: 'Riyadh', lat: 24.7136, lng: 46.6753, intensity: 0.5, size: 'medium' },
    ],
    color: '#FFA500',
    networkDensity: 0.4,
    atmosphericGlow: 0.2,
  },
  
  // South America - Coastal concentrations
  {
    name: 'South America',
    cities: [
      { name: 'São Paulo', lat: -23.5505, lng: -46.6333, intensity: 0.8, size: 'large' },
      { name: 'Rio de Janeiro', lat: -22.9068, lng: -43.1729, intensity: 0.7, size: 'large' },
      { name: 'Buenos Aires', lat: -34.6118, lng: -58.3960, intensity: 0.6, size: 'medium' },
      { name: 'Lima', lat: -12.0464, lng: -77.0428, intensity: 0.5, size: 'medium' },
    ],
    color: '#32CD32',
    networkDensity: 0.3,
    atmosphericGlow: 0.15,
  },
  
  // Africa - Sparse but distinct patterns
  {
    name: 'Africa',
    cities: [
      { name: 'Lagos', lat: 6.5244, lng: 3.3792, intensity: 0.6, size: 'medium' },
      { name: 'Johannesburg', lat: -26.2041, lng: 28.0473, intensity: 0.5, size: 'medium' },
      { name: 'Cape Town', lat: -33.9249, lng: 18.4241, intensity: 0.4, size: 'small' },
      { name: 'Nairobi', lat: -1.2921, lng: 36.8219, intensity: 0.4, size: 'small' },
    ],
    color: '#9370DB',
    networkDensity: 0.2,
    atmosphericGlow: 0.1,
  },
];

// Helper function to generate city light clusters
const generateCityLightCluster = (city: any, region: any) => {
  const cluster = [];
  
  // Main city center
  cluster.push({
    x: 0, y: 0,
    size: city.size === 'mega' ? 20 : city.size === 'large' ? 16 : city.size === 'medium' ? 12 : 8,
    intensity: city.intensity,
    color: region.color,
    type: 'center'
  });
  
  // Generate satellite cities and suburbs
  const satelliteCount = city.size === 'mega' ? 8 : city.size === 'large' ? 6 : city.size === 'medium' ? 4 : 2;
  
  for (let i = 0; i < satelliteCount; i++) {
    const angle = (i * 2 * Math.PI) / satelliteCount;
    const distance = 15 + Math.random() * 25;
    const size = 4 + Math.random() * 8;
    
    cluster.push({
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance,
      size: size,
      intensity: city.intensity * (0.3 + Math.random() * 0.4),
      color: region.color,
      type: 'satellite'
    });
  }
  
  // Generate highway connections
  if (region.networkDensity > 0.5) {
    for (let i = 0; i < 3; i++) {
      const angle = Math.random() * 2 * Math.PI;
      const length = 30 + Math.random() * 40;
      
      cluster.push({
        x: Math.cos(angle) * length,
        y: Math.sin(angle) * length,
        size: 2 + Math.random() * 3,
        intensity: city.intensity * 0.2,
        color: region.color,
        type: 'highway'
      });
    }
  }
  
  return cluster;
};

// Map Theme Definitions
const MAP_THEMES = {
  day: {
    mapType: 'hybrid' as const,
    backgroundColor: '#f0f8ff',
    markerGlow: false,
    overlayOpacity: 0,
    showCityLights: false,
    style: {
      backgroundColor: '#f0f8ff',
    },
  },
  night: {
    mapType: 'hybrid' as const, // Changed from 'satellite' to 'hybrid' for better night view
    backgroundColor: '#0a0a0a',
    markerGlow: true,
    overlayOpacity: 0.2, // Reduced opacity for better satellite visibility
    showCityLights: true,
    style: {
      backgroundColor: '#0a0a0a',
    },
  },
} as const;

type MapTheme = typeof MAP_THEMES.day | typeof MAP_THEMES.night;

// Helper function to convert lat/lng to screen coordinates
const convertLatLngToScreen = (lat: number, lng: number, mapRegion: any) => {
  const { latitude, longitude, latitudeDelta, longitudeDelta } = mapRegion;
  
  // Calculate the map's bounds
  const mapMinLat = latitude - latitudeDelta / 2;
  const mapMaxLat = latitude + latitudeDelta / 2;
  const mapMinLng = longitude - longitudeDelta / 2;
  const mapMaxLng = longitude + longitudeDelta / 2;
  
  // Check if the city is within the visible map bounds
  if (lat < mapMinLat || lat > mapMaxLat || lng < mapMinLng || lng > mapMaxLng) {
    return { x: -1000, y: -1000 }; // Off-screen position
  }
  
  // Convert to screen coordinates
  const x = ((lng - mapMinLng) / (mapMaxLng - mapMinLng)) * width;
  const y = ((mapMaxLat - lat) / (mapMaxLat - mapMinLat)) * height;
  
  return { x, y };
};

// Demo data for map profiles
const DEMO_PROFILES = [
  {
    id: '3',
    name: 'Priyanka Chopra',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb',
    category: 'entertainment',
    location: {
      latitude: 19.0760,
      longitude: 72.8777,
      city: 'Mumbai',
      country: 'India'
    },
    bio: 'Actress, producer, and UNICEF Goodwill Ambassador. Bridging the gap between East and West.',
    followers: '83.2M',
    posts: [
      {
        id: '301',
        image: 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c',
        caption: 'On set for my new movie! Can\'t wait for you all to see it  #NewProject',
        likes: 925000,
        comments: 32400,
        timeAgo: '1d'
      }
    ]
  }
];

// Sporting Events Data
const SPORTING_EVENTS = [
  {
    id: 'cricket_1',
    sport: 'Cricket',
    icon: '🏏',
    title: 'India vs Pakistan T20',
    teams: ['India', 'Pakistan'],
    venue: 'Dubai International Cricket Stadium',
    location: {
      latitude: 25.2084,
      longitude: 55.2719,
      city: 'Dubai',
      country: 'UAE'
    },
    date: 'Tomorrow',
    time: '7:30 PM IST',
    ticketPrice: '$45 - $200',
    status: 'upcoming',
    description: 'High-voltage T20 match between cricket giants India and Pakistan.',
    bookingUrl: 'https://tickets.example.com/cricket-india-pakistan'
  },
  {
    id: 'football_1',
    sport: 'Football',
    icon: '⚽',
    title: 'El Clasico: Real Madrid vs Barcelona',
    teams: ['Real Madrid', 'Barcelona'],
    venue: 'Santiago Bernabéu Stadium',
    location: {
      latitude: 40.4530,
      longitude: -3.6883,
      city: 'Madrid',
      country: 'Spain'
    },
    date: 'Saturday',
    time: '9:00 PM CET',
    ticketPrice: '€80 - €400',
    status: 'upcoming',
    description: 'The most anticipated football match - El Clasico!',
    bookingUrl: 'https://tickets.example.com/el-clasico'
  },
  {
    id: 'tennis_1',
    sport: 'Tennis',
    icon: '🎾',
    title: 'Wimbledon Final',
    teams: ['Novak Djokovic', 'Carlos Alcaraz'],
    venue: 'All England Lawn Tennis Club',
    location: {
      latitude: 51.4348,
      longitude: -0.2141,
      city: 'London',
      country: 'UK'
    },
    date: 'Sunday',
    time: '2:00 PM GMT',
    ticketPrice: '£150 - £2000',
    status: 'live',
    description: 'Wimbledon Men\'s Singles Final - Championship point!',
    bookingUrl: 'https://tickets.example.com/wimbledon'
  },
  {
    id: 'basketball_1',
    sport: 'Basketball',
    icon: '🏀',
    title: 'Lakers vs Warriors',
    teams: ['Los Angeles Lakers', 'Golden State Warriors'],
    venue: 'Crypto.com Arena',
    location: {
      latitude: 34.0430,
      longitude: -118.2673,
      city: 'Los Angeles',
      country: 'USA'
    },
    date: 'Friday',
    time: '10:30 PM EST',
    ticketPrice: '$50 - $500',
    status: 'upcoming',
    description: 'Western Conference showdown between Lakers and Warriors.',
    bookingUrl: 'https://tickets.example.com/lakers-warriors'
  },
  {
    id: 'hockey_1',
    sport: 'Hockey',
    icon: '🏒',
    title: 'Stanley Cup Final Game 7',
    teams: ['Boston Bruins', 'Florida Panthers'],
    venue: 'TD Garden',
    location: {
      latitude: 42.3662,
      longitude: -71.0621,
      city: 'Boston',
      country: 'USA'
    },
    date: 'Today',
    time: '8:00 PM EST',
    ticketPrice: '$200 - $1500',
    status: 'live',
    description: 'Winner takes all - Stanley Cup Final decisive game!',
    bookingUrl: 'https://tickets.example.com/stanley-cup'
  },
  {
    id: 'soccer_1',
    sport: 'Soccer',
    icon: '⚽',
    title: 'Manchester United vs Manchester City',
    teams: ['Manchester United', 'Manchester City'],
    venue: 'Old Trafford',
    location: {
      latitude: 53.4631,
      longitude: -2.2913,
      city: 'Manchester',
      country: 'UK'
    },
    date: 'Sunday',
    time: '4:30 PM GMT',
    ticketPrice: '£45 - £300',
    status: 'upcoming',
    description: 'Manchester Derby - City rivalry at its peak!',
    bookingUrl: 'https://tickets.example.com/man-derby'
  }
];

// Map Posts Data for Feed-over-Map feature
export const MAP_POSTS = [
  // ===== CELEBRITIES =====
  {
    id: 'post_celebrity_1',
    user: {
      id: 'prabhas',
      name: 'Prabhas',
      category: 'celebrity',
      avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?q=80&w=150',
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
      id: 'shah_rukh',
      name: 'Shah Rukh Khan',
      category: 'celebrity',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=150',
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
      type: 'video',
      text: 'Grateful for all the love! Mumbai will always be home. ❤️ #Mumbai #Bollywood #KingKhan',
      media: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?q=80&w=400',
      timestamp: '5h ago'
    },
    stats: {
      likes: 3200000,
      comments: 180000,
      shares: 65000,
      views: 12000000
    }
  },
  {
    id: 'post_celebrity_3',
    user: {
      id: 'priyanka',
      name: 'Priyanka Chopra',
      category: 'celebrity',
      avatar: 'https://images.unsplash.com/photo-1494790108755-2616b612b786?q=80&w=150',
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
      type: 'image',
      text: 'Behind the scenes from my latest photoshoot in NYC! ✨ #NYC #Photoshoot #BehindTheScenes',
      media: 'https://images.unsplash.com/photo-1518770660439-4636190af475?q=80&w=400',
      timestamp: '8h ago'
    },
    stats: {
      likes: 2800000,
      comments: 125000,
      shares: 35000,
      views: 8200000
    }
  },
  {
    id: 'post_celebrity_4',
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
  {
    id: 'post_celebrity_5',
    user: {
      id: 'leonardo',
      name: 'Leonardo DiCaprio',
      category: 'celebrity',
      avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?q=80&w=150',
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
      timestamp: '1d ago'
    },
    stats: {
      likes: 1800000,
      comments: 65000,
      shares: 35000,
      views: 7200000
    }
  },
  {
    id: 'post_celebrity_6',
    user: {
      id: 'deepika',
      name: 'Deepika Padukone',
      category: 'celebrity',
      avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?q=80&w=150',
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

  // ===== POLITICIANS =====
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
  {
    id: 'post_politician_3',
    user: {
      id: 'aoc',
      name: 'Alexandria Ocasio-Cortez',
      category: 'politician',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=150',
      verified: true,
      followers: '13.2M'
    },
    location: {
      latitude: 40.7589,
      longitude: -73.9851,
      city: 'New York',
      state: 'New York',
      country: 'USA'
    },
    content: {
      type: 'image',
      text: 'Climate change action cannot wait. We need bold policies now to protect our planet. 🌍 #ClimateAction #GreenNewDeal',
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
  {
    id: 'post_politician_4',
    user: {
      id: 'trudeau',
      name: 'Justin Trudeau',
      category: 'politician',
      avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?q=80&w=150',
      verified: true,
      followers: '5.8M'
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
      text: 'Canada leading the way in renewable energy! 🍁 Together we can build a sustainable future. #RenewableEnergy #Canada',
      media: 'https://images.unsplash.com/photo-1464207687429-7505649dae38?q=80&w=400',
      timestamp: '1d ago'
    },
    stats: {
      likes: 280000,
      comments: 12000,
      shares: 6500,
      views: 950000
    }
  },
  {
    id: 'post_politician_5',
    user: {
      id: 'zelensky',
      name: 'Volodymyr Zelenskyy',
      category: 'politician',
      avatar: 'https://images.unsplash.com/photo-1566492031773-4f4e44671d66?q=80&w=150',
      verified: true,
      followers: '15.6M'
    },
    location: {
      latitude: 50.4501,
      longitude: 30.5234,
      city: 'Kyiv',
      state: 'Kyiv Oblast',
      country: 'Ukraine'
    },
    content: {
      type: 'video',
      text: 'Ukraine continues to rebuild and innovate. Our spirit remains unbroken. 🇺🇦 #Ukraine #Resilience #Innovation',
      media: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?q=80&w=400',
      timestamp: '8h ago'
    },
    stats: {
      likes: 1200000,
      comments: 85000,
      shares: 45000,
      views: 4500000
    }
  },

  // ===== ENTREPRENEURS =====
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
      text: 'Just launched another Starship test! Mars, here we come! 🚀 The future of humanity is multiplanetary. #SpaceX #Mars #Starship',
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
      id: 'bill_gates',
      name: 'Bill Gates',
      category: 'entrepreneur',
      avatar: 'https://images.unsplash.com/photo-1507591064344-4c6ce005b128?q=80&w=150',
      verified: true,
      followers: '12.8M'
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
      text: 'Our foundation\'s work in global health is showing incredible results. Technology saving lives! 🏥 #GlobalHealth #Foundation #Innovation',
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
      text: 'Jio 5G network now covers 95% of India! Connecting every corner of our nation. 📶 #Jio5G #DigitalIndia #RelianceJio',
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
      id: 'mark_cuban',
      name: 'Mark Cuban',
      category: 'entrepreneur',
      avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?q=80&w=150',
      verified: true,
      followers: '8.4M'
    },
    location: {
      latitude: 32.7767,
      longitude: -96.7970,
      city: 'Dallas',
      state: 'Texas',
      country: 'USA'
    },
    content: {
      type: 'image',
      text: 'Entrepreneurs: Your biggest competition is your own self-doubt. Believe in your vision! 📈 #Entrepreneurship #SharkTank #Business',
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
  {
    id: 'post_entrepreneur_5',
    user: {
      id: 'richard_branson',
      name: 'Richard Branson',
      category: 'entrepreneur',
      avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?q=80&w=150',
      verified: true,
      followers: '4.9M'
    },
    location: {
      latitude: 51.5074,
      longitude: -0.1278,
      city: 'London',
      state: 'England',
      country: 'UK'
    },
    content: {
      type: 'image',
      text: 'Virgin Galactic taking space tourism to new heights! Adventure awaits beyond the stars. 🚀 #VirginGalactic #SpaceTourism #Adventure',
      media: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?q=80&w=400',
      timestamp: '1d ago'
    },
    stats: {
      likes: 620000,
      comments: 28000,
      shares: 14000,
      views: 2400000
    }
  },

  // ===== BUSINESSES =====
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
      text: 'iPhone 15 Pro Max - Shot on iPhone campaign results are incredible! Creativity unleashed. 📱 #ShotOniPhone #iPhone15Pro',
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
      text: 'Microsoft Copilot is transforming how teams work together. Powerful productivity for everyone! 🤖 #Copilot #Microsoft #Productivity',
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
  {
    id: 'post_business_5',
    user: {
      id: 'tesla',
      name: 'Tesla',
      category: 'business',
      avatar: 'https://images.unsplash.com/photo-1523474253046-8cd2748b5fd2?q=80&w=150',
      verified: true,
      followers: '12.3M'
    },
    location: {
      latitude: 30.2672,
      longitude: -97.7431,
      city: 'Austin',
      state: 'Texas',
      country: 'USA'
    },
    content: {
      type: 'image',
      text: 'Cybertruck production milestone reached! The future of electric vehicles is here. ⚡ #Cybertruck #ElectricVehicles #Tesla',
      media: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=400',
      timestamp: '20h ago'
    },
    stats: {
      likes: 890000,
      comments: 38000,
      shares: 19000,
      views: 3800000
    }
  },
  {
    id: 'post_business_6',
    user: {
      id: 'google',
      name: 'Google',
      category: 'business',
      avatar: 'https://images.unsplash.com/photo-1573804633927-bfcbcd909acd?q=80&w=150',
      verified: true,
      followers: '28.9M'
    },
    location: {
      latitude: 37.4221,
      longitude: -122.0841,
      city: 'Mountain View',
      state: 'California',
      country: 'USA'
    },
    content: {
      type: 'video',
      text: 'Google Search celebrates 25 years of organizing world\'s information. Here\'s to the next 25! 🔍 #Google25 #Search #Information',
      media: 'https://images.unsplash.com/photo-1573804633927-bfcbcd909acd?q=80&w=400',
      timestamp: '2d ago'
    },
    stats: {
      likes: 1300000,
      comments: 72000,
      shares: 28000,
      views: 5200000
    }
  }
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

// Categories for filtering
const CATEGORIES = [
  { id: 'verified', name: 'Verified Voice', icon: User },
  { id: 'sports', name: 'Sports', icon: Trophy },
  { id: 'global-pulse', name: 'Global Pulse', icon: Globe }
];

// Trending Hotspots for Global Pulse
export const TRENDING_HOTSPOTS = [
  {
    id: 'india_elections',
    title: 'India General Elections 2024',
    type: 'election',
    location: { latitude: 20.5937, longitude: 78.9629 },
    country: 'India',
    intensity: 'high',
    description: 'Major democratic exercise with 900+ million eligible voters',
    posts: 1250000,
    trendingScore: 95,
    icon: '🗳️',
    color: '#FF6B6B'
  },
  {
    id: 'olympics_2024',
    title: 'Paris Olympics 2024',
    type: 'sports',
    location: { latitude: 48.8566, longitude: 2.3522 },
    country: 'France',
    intensity: 'high',
    description: 'Summer Olympics featuring 10,500 athletes from 206 countries',
    posts: 890000,
    trendingScore: 92,
    icon: '🏅',
    color: '#4ECDC4'
  },
  {
    id: 'climate_summit',
    title: 'COP28 Climate Summit',
    type: 'climate',
    location: { latitude: 25.2048, longitude: 55.2708 },
    country: 'UAE',
    intensity: 'medium',
    description: 'Global climate action and renewable energy commitments',
    posts: 450000,
    trendingScore: 78,
    icon: '🌍',
    color: '#45B7D1'
  },
  {
    id: 'spacex_launch',
    title: 'SpaceX Starship Test',
    type: 'innovation',
    location: { latitude: 25.9969, longitude: -97.1550 },
    country: 'USA',
    intensity: 'high',
    description: 'Revolutionary rocket technology testing',
    posts: 320000,
    trendingScore: 85,
    icon: '🚀',
    color: '#96CEB4'
  },
  {
    id: 'ai_breakthrough',
    title: 'AI Breakthrough in Healthcare',
    type: 'innovation',
    location: { latitude: 37.7749, longitude: -122.4194 },
    country: 'USA',
    intensity: 'medium',
    description: 'AI system detects diseases with 99% accuracy',
    posts: 280000,
    trendingScore: 72,
    icon: '🤖',
    color: '#FECA57'
  },
  {
    id: 'wildfire_canada',
    title: 'Canadian Wildfires',
    type: 'disaster',
    location: { latitude: 56.1304, longitude: -106.3468 },
    country: 'Canada',
    intensity: 'high',
    description: 'Massive wildfires affecting air quality across North America',
    posts: 180000,
    trendingScore: 88,
    icon: '🔥',
    color: '#FF9F43'
  },
  {
    id: 'euro_championship',
    title: 'UEFA Euro 2024',
    type: 'sports',
    location: { latitude: 52.5200, longitude: 13.4050 },
    country: 'Germany',
    intensity: 'high',
    description: 'European football championship with 24 teams',
    posts: 750000,
    trendingScore: 90,
    icon: '⚽',
    color: '#6C5CE7'
  },
  {
    id: 'crypto_regulation',
    title: 'Global Crypto Regulation',
    type: 'finance',
    location: { latitude: 40.7128, longitude: -74.0060 },
    country: 'USA',
    intensity: 'medium',
    description: 'New cryptocurrency regulations across major economies',
    posts: 150000,
    trendingScore: 65,
    icon: '₿',
    color: '#A29BFE'
  }
];

// Mock Trending Hashtags Data (Country and State-wise) with coordinates
export const TRENDING_HASHTAGS = [
  // India - National (New Delhi)
  { id: 'trend_1', hashtag: '#IndiaElections2024', country: 'India', state: 'National', posts: 1250000, trend: 'up', category: 'politics', location: { latitude: 28.6139, longitude: 77.2090 } },
  { id: 'trend_2', hashtag: '#CricketWorldCup', country: 'India', state: 'National', posts: 980000, trend: 'up', category: 'sports', location: { latitude: 28.6139, longitude: 77.2090 } },
  { id: 'trend_3', hashtag: '#TechIndia', country: 'India', state: 'National', posts: 750000, trend: 'up', category: 'technology', location: { latitude: 28.6139, longitude: 77.2090 } },
  { id: 'trend_4', hashtag: '#Bollywood', country: 'India', state: 'National', posts: 2100000, trend: 'up', category: 'entertainment', location: { latitude: 19.0760, longitude: 72.8777 } },
  { id: 'trend_5', hashtag: '#StartupIndia', country: 'India', state: 'National', posts: 450000, trend: 'up', category: 'business', location: { latitude: 28.6139, longitude: 77.2090 } },
  
  // India - Maharashtra (Mumbai)
  { id: 'trend_6', hashtag: '#MumbaiRains', country: 'India', state: 'Maharashtra', posts: 320000, trend: 'up', category: 'weather', location: { latitude: 19.0760, longitude: 72.8777 } },
  { id: 'trend_7', hashtag: '#MumbaiTech', country: 'India', state: 'Maharashtra', posts: 180000, trend: 'up', category: 'technology', location: { latitude: 19.0760, longitude: 72.8777 } },
  { id: 'trend_8', hashtag: '#PuneStartups', country: 'India', state: 'Maharashtra', posts: 95000, trend: 'up', category: 'business', location: { latitude: 18.5204, longitude: 73.8567 } },
  
  // India - Karnataka (Bengaluru)
  { id: 'trend_9', hashtag: '#BengaluruTech', country: 'India', state: 'Karnataka', posts: 280000, trend: 'up', category: 'technology', location: { latitude: 12.9716, longitude: 77.5946 } },
  { id: 'trend_10', hashtag: '#ITCapital', country: 'India', state: 'Karnataka', posts: 150000, trend: 'up', category: 'business', location: { latitude: 12.9716, longitude: 77.5946 } },
  { id: 'trend_11', hashtag: '#SiliconValleyIndia', country: 'India', state: 'Karnataka', posts: 120000, trend: 'up', category: 'technology', location: { latitude: 12.9716, longitude: 77.5946 } },
  
  // India - Telangana (Hyderabad)
  { id: 'trend_12', hashtag: '#HyderabadTech', country: 'India', state: 'Telangana', posts: 195000, trend: 'up', category: 'technology', location: { latitude: 17.3850, longitude: 78.4867 } },
  { id: 'trend_13', hashtag: '#HyderabadFood', country: 'India', state: 'Telangana', posts: 145000, trend: 'up', category: 'food', location: { latitude: 17.3850, longitude: 78.4867 } },
  { id: 'trend_14', hashtag: '#Cyberabad', country: 'India', state: 'Telangana', posts: 110000, trend: 'up', category: 'technology', location: { latitude: 17.3850, longitude: 78.4867 } },
  
  // India - Delhi
  { id: 'trend_15', hashtag: '#DelhiPollution', country: 'India', state: 'Delhi', posts: 250000, trend: 'up', category: 'environment', location: { latitude: 28.6139, longitude: 77.2090 } },
  { id: 'trend_16', hashtag: '#DelhiPolitics', country: 'India', state: 'Delhi', posts: 180000, trend: 'up', category: 'politics', location: { latitude: 28.6139, longitude: 77.2090 } },
  { id: 'trend_17', hashtag: '#DelhiFood', country: 'India', state: 'Delhi', posts: 165000, trend: 'up', category: 'food', location: { latitude: 28.6139, longitude: 77.2090 } },
  
  // USA - National (Washington DC)
  { id: 'trend_18', hashtag: '#USAElections', country: 'USA', state: 'National', posts: 3200000, trend: 'up', category: 'politics', location: { latitude: 38.9072, longitude: -77.0369 } },
  { id: 'trend_19', hashtag: '#TechInnovation', country: 'USA', state: 'National', posts: 1850000, trend: 'up', category: 'technology', location: { latitude: 37.7749, longitude: -122.4194 } },
  { id: 'trend_20', hashtag: '#SiliconValley', country: 'USA', state: 'National', posts: 1450000, trend: 'up', category: 'technology', location: { latitude: 37.7749, longitude: -122.4194 } },
  
  // USA - California (San Francisco / Los Angeles)
  { id: 'trend_21', hashtag: '#CaliforniaWildfires', country: 'USA', state: 'California', posts: 450000, trend: 'up', category: 'environment', location: { latitude: 34.0522, longitude: -118.2437 } },
  { id: 'trend_22', hashtag: '#LAEntertainment', country: 'USA', state: 'California', posts: 380000, trend: 'up', category: 'entertainment', location: { latitude: 34.0522, longitude: -118.2437 } },
  { id: 'trend_23', hashtag: '#SFStartups', country: 'USA', state: 'California', posts: 290000, trend: 'up', category: 'business', location: { latitude: 37.7749, longitude: -122.4194 } },
  
  // USA - New York
  { id: 'trend_24', hashtag: '#NYCFashion', country: 'USA', state: 'New York', posts: 420000, trend: 'up', category: 'fashion', location: { latitude: 40.7128, longitude: -74.0060 } },
  { id: 'trend_25', hashtag: '#WallStreet', country: 'USA', state: 'New York', posts: 310000, trend: 'up', category: 'business', location: { latitude: 40.7128, longitude: -74.0060 } },
  { id: 'trend_26', hashtag: '#NYCFood', country: 'USA', state: 'New York', posts: 275000, trend: 'up', category: 'food', location: { latitude: 40.7128, longitude: -74.0060 } },
  
  // UK - National (London)
  { id: 'trend_27', hashtag: '#UKPolitics', country: 'UK', state: 'National', posts: 680000, trend: 'up', category: 'politics', location: { latitude: 51.5074, longitude: -0.1278 } },
  { id: 'trend_28', hashtag: '#LondonTech', country: 'UK', state: 'National', posts: 420000, trend: 'up', category: 'technology', location: { latitude: 51.5074, longitude: -0.1278 } },
  { id: 'trend_29', hashtag: '#Brexit', country: 'UK', state: 'National', posts: 350000, trend: 'up', category: 'politics', location: { latitude: 51.5074, longitude: -0.1278 } },
  
  // UK - England (London / Manchester)
  { id: 'trend_30', hashtag: '#LondonLife', country: 'UK', state: 'England', posts: 520000, trend: 'up', category: 'lifestyle', location: { latitude: 51.5074, longitude: -0.1278 } },
  { id: 'trend_31', hashtag: '#ManchesterUnited', country: 'UK', state: 'England', posts: 380000, trend: 'up', category: 'sports', location: { latitude: 53.4808, longitude: -2.2426 } },
  
  // Canada - National (Toronto)
  { id: 'trend_32', hashtag: '#CanadaTech', country: 'Canada', state: 'National', posts: 280000, trend: 'up', category: 'technology', location: { latitude: 43.6532, longitude: -79.3832 } },
  { id: 'trend_33', hashtag: '#TorontoLife', country: 'Canada', state: 'National', posts: 195000, trend: 'up', category: 'lifestyle', location: { latitude: 43.6532, longitude: -79.3832 } },
  
  // Australia - National (Sydney)
  { id: 'trend_34', hashtag: '#AustraliaWildlife', country: 'Australia', state: 'National', posts: 320000, trend: 'up', category: 'nature', location: { latitude: -33.8688, longitude: 151.2093 } },
  { id: 'trend_35', hashtag: '#SydneyTech', country: 'Australia', state: 'National', posts: 180000, trend: 'up', category: 'technology', location: { latitude: -33.8688, longitude: 151.2093 } },
];

// Mock Debates Data (same as in map-feed.tsx)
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

// Add missing profile interface
interface ProfileLocation {
  latitude: number;
  longitude: number;
  city: string;
  country: string;
}

interface ProfilePost {
  id: string;
  image: string;
  caption: string;
  likes: number;
  comments: number;
  timeAgo: string;
}

interface Profile {
  id: string;
  name: string;
  avatar: string;
  category: string;
  location: ProfileLocation;
  bio: string;
  followers: string;
  posts: ProfilePost[];
}

// API Response interfaces
interface FollowResponse {
  isFollowing: boolean;
}

interface SearchResponse {
  users?: any[];
  locations?: any[];
}

// Header Component
interface HeaderProps {
  onNotificationsPress?: () => void;
  onSearchPress: () => void;
}

const Header: React.FC<HeaderProps> = ({ onSearchPress, onNotificationsPress }) => {
  const router = useRouter();
  
  const handleChatPress = () => {
    router.push('/chat');
  };

  return (
    <View style={styles.header}>
      <Pressable onPress={handleChatPress} style={styles.chatButton}>
        <MessageCircle size={24} color="#333" />
      </Pressable>
      <Text style={styles.headerTitle}>Infliq</Text>
      <Pressable onPress={onSearchPress} style={styles.searchButton}>
        <Search size={24} color="#333" />
      </Pressable>
    </View>
  );
};

type Style = {
  container: ViewStyle;
  header: ViewStyle;
  headerTitle: TextStyle;
  screenModeContainer: ViewStyle;
  screenModeContent: ViewStyle;
  screenModeItem: ViewStyle;
  screenModeItemActive: ViewStyle;
  screenModeText: TextStyle;
  screenModeTextActive: TextStyle;
  searchButtonContainer: ViewStyle;
  searchButton: ViewStyle;
  searchButtonBlur: ViewStyle;
  searchButtonIcon: ViewStyle;
  searchButtonText: TextStyle;
  filterContainer: ViewStyle;
  categoryFilter: ViewStyle;
  categoryItem: ViewStyle;
  selectedCategory: ViewStyle;
  categoryText: TextStyle;
  selectedCategoryText: TextStyle;
  searchAndOptionsContainer: ViewStyle;
  searchBarContainer: ViewStyle;
  searchIcon: ViewStyle;
  searchInput: TextStyle;
  clearSearchButton: ViewStyle;
  clearSearchText: TextStyle;
  moreOptionsButton: ViewStyle;
  moreOptionsModal: ViewStyle;
  moreOptionItem: ViewStyle;
  moreOptionText: TextStyle;
  filterTitle: TextStyle;
  selectedFilterItem: ViewStyle;
  selectedFilterText: TextStyle;
  filterIndicator: ViewStyle;
  filterIndicatorText: TextStyle;
  closeButton: TextStyle;
  unfollowButton: TextStyle;
  partnershipDismissButton: ViewStyle;
  partnershipDismissText: TextStyle;
  mapOptionsOverlay: ViewStyle;
  mapOption: ViewStyle;
  mapOptionActive: ViewStyle;
  mapOptionText: TextStyle;
  mapOptionTextActive: TextStyle;
  searchResultItem: ViewStyle;
  searchResultContent: ViewStyle;
  searchResultName: TextStyle;
  searchResultCountry: TextStyle;
  searchResultType: TextStyle;
  followButtonInline: TextStyle;
  hotspotMarkerContainer: ViewStyle;
  hotspotMarker: ViewStyle;
  hotspotIcon: TextStyle;
  hotspotPulse: ViewStyle;
  hotspotScore: TextStyle;
  mapContainer: ViewStyle;
  map: ViewStyle;
  markerContainer: ViewStyle;
  markerImage: ImageStyle;
  markerCategory: ViewStyle;
  businessMarker: ViewStyle;
  politicsMarker: ViewStyle;
  entertainmentMarker: ViewStyle;
  marketMarker: ViewStyle;
  eventsMarker: ViewStyle;
  // Day/Night Mode Glow Styles
  markerContainerGlow: ViewStyle;
  markerImageGlow: ImageStyle;
  markerCategoryGlow: ViewStyle;
  hotspotMarkerContainerGlow: ViewStyle;
  hotspotMarkerGlow: ViewStyle;
  hotspotPulseGlow: ViewStyle;
  hotspotScoreGlow: TextStyle;
  nightModeOverlay: ViewStyle;
  star: ViewStyle;
  cityLight: ViewStyle;
  cityLightGlow: ViewStyle;
  secondaryCityLight: ViewStyle;
  atmosphericGlow: ViewStyle;
  cityDebugLabel: TextStyle;
  testCityLight: ViewStyle;
  realisticCityLight: ViewStyle;
  realisticCityLightGlow: ViewStyle;
  lightPollution: ViewStyle;
  regionalAtmosphericGlow: ViewStyle;
  globalAtmosphericGlow: ViewStyle;
  hashtagsMarker: ViewStyle;
  debugIndicator: ViewStyle;
  debugText: TextStyle;
  testButton: ViewStyle;
  testButtonText: TextStyle;
  profileContainer: ViewStyle;
  profileHeader: ViewStyle;
  profileAvatar: ImageStyle;
  profileInfo: ViewStyle;
  profileName: TextStyle;
  profileLocation: ViewStyle;
  profileLocationText: TextStyle;
  profileCategory: ViewStyle;
  profileCategoryText: TextStyle;
  followButton: ViewStyle;
  followButtonText: TextStyle;
  followingButton: ViewStyle;
  followingButtonText: TextStyle;
  buttonDisabled: ViewStyle;
  profileBio: TextStyle;
  profileStats: ViewStyle;
  profileStat: ViewStyle;
  profileStatValue: TextStyle;
  profileStatLabel: TextStyle;
  profileStatDivider: ViewStyle;
  recentPostsTitle: TextStyle;
  postCard: ViewStyle;
  postImage: ImageStyle;
  postContent: ViewStyle;
  postCaption: TextStyle;
  postStats: ViewStyle;
  postLikes: TextStyle;
  postComments: TextStyle;
  postTime: TextStyle;
  searchSheetContainer: ViewStyle;
  searchSheetTitle: TextStyle;
  searchTabs: ViewStyle;
  searchTab: ViewStyle;
  activeSearchTab: ViewStyle;
  searchTabText: TextStyle;
  activeSearchTabText: TextStyle;
  searchInputContainer: ViewStyle;
  searchSheetInput: TextStyle;
  searchHint: TextStyle;
  searchResults: ViewStyle;
  searchResultAvatar: ImageStyle;
  searchResultLocationIcon: ViewStyle;
  searchResultInfo: ViewStyle;
  searchResultBio: TextStyle;
  searchHintContainer: ViewStyle;
  searchResultsContent: ViewStyle;
  bottomSheet: ViewStyle;
  searchContent: ViewStyle;
  chatButton: ViewStyle;
  sportsMarkerContainer: ViewStyle;
  sportsMarker: ViewStyle;
  sportsIcon: TextStyle;
  liveIndicator: ViewStyle;
  liveText: TextStyle;
  sportsEventContainer: ViewStyle;
  sportsEventHeader: ViewStyle;
  sportsEventTitle: TextStyle;
  sportsEventTeams: TextStyle;
  sportsEventVenue: TextStyle;
  sportsEventDateTime: ViewStyle;
  sportsEventPrice: TextStyle;
  sportsEventDescription: TextStyle;
  ticketButton: ViewStyle;
  ticketButtonText: TextStyle;
  statusBadge: ViewStyle;
  statusText: TextStyle;
  liveBadge: ViewStyle;
  upcomingBadge: ViewStyle;
  mapPostContainer: ViewStyle;
  mapPostHeader: ViewStyle;
  mapUserInfo: ViewStyle;
  mapUserAvatar: ImageStyle;
  mapUserDetails: ViewStyle;
  mapUserNameRow: ViewStyle;
  mapUserName: TextStyle;
  mapVerifiedBadge: ViewStyle;
  mapVerifiedText: TextStyle;
  mapUserCategory: TextStyle;
  mapUserFollowers: TextStyle;
  mapLocationInfo: ViewStyle;
  mapLocationText: TextStyle;
  mapPostContent: ViewStyle;
  mapPostText: TextStyle;
  mapMediaContainer: ViewStyle;
  mapMediaPreview: ImageStyle;
  mapEngagementContainer: ViewStyle;
  mapEngagementTitle: TextStyle;
  mapStatsGrid: ViewStyle;
  mapStatCard: ViewStyle;
  mapStatNumber: TextStyle;
  mapStatLabel: TextStyle;
  mapPostActions: ViewStyle;
  partnershipCard: ViewStyle;
  partnershipGradient: ViewStyle;
  partnershipContent: ViewStyle;
  partnershipHeader: ViewStyle;
  partnershipTitle: TextStyle;
  partnershipDescription: TextStyle;
  partnershipStats: ViewStyle;
  partnershipStat: ViewStyle;
  partnershipStatNumber: TextStyle;
  partnershipStatLabel: TextStyle;
  ghostNoteMarkerContainer: ViewStyle;
  ghostNoteMarker: ViewStyle;
  ghostNotePulse: ViewStyle;
  ghostNoteFloatingButton: ViewStyle;
  ghostNoteButtonGradient: ViewStyle;
  ghostNoteButtonText: TextStyle;
  treeMarkerContainer: ViewStyle;
  debateMarker: ViewStyle;
  debateMarkerIndicator: ViewStyle;
  treeMarker: ViewStyle;
  treeMarkerCount: ViewStyle;
  treeMarkerCountText: TextStyle;
  searchResultAvatarPlaceholder: ViewStyle;
  treeDetailContainer: ViewStyle;
  treeHeader: ViewStyle;
  treeIconContainer: ViewStyle;
  treeDetails: ViewStyle;
  treeLocationTitle: TextStyle;
  treeType: TextStyle;
  treeStatus: TextStyle;
  treeStatsContainer: ViewStyle;
  treeStatsTitle: TextStyle;
  treeStatsGrid: ViewStyle;
  treeStatCard: ViewStyle;
  treeStatNumber: TextStyle;
  treeStatLabel: TextStyle;
  environmentalImpact: ViewStyle;
  impactTitle: TextStyle;
  impactStats: ViewStyle;
  impactItem: ViewStyle;
  impactNumber: TextStyle;
  impactLabel: TextStyle;
  treeActionButtons: ViewStyle;
  treeActionButton: ViewStyle;
  treeActionButtonText: TextStyle;
  plantMoreButton: ViewStyle;
  shareButton: ViewStyle;
  modalOverlay: ViewStyle;
  plantTreeModalContent: ViewStyle;
  plantTreeModalHeader: ViewStyle;
  plantTreeModalTitle: TextStyle;
  plantTreeModalSubtitle: TextStyle;
  plantTreeModalBody: ViewStyle;
  treeBenefits: ViewStyle;
  benefitsTitle: TextStyle;
  benefitItem: ViewStyle;
  benefitText: TextStyle;
  treeCountDisplay: ViewStyle;
  currentCountText: TextStyle;
  nextCountText: TextStyle;
  plantTreeModalFooter: ViewStyle;
  modalButton: ViewStyle;
  cancelButton: ViewStyle;
  cancelButtonText: TextStyle;
  confirmPlantButton: ViewStyle;
  confirmPlantButtonText: TextStyle;
  ghostNoteSheetContainer: ViewStyle;
  ghostNoteSheetHeader: ViewStyle;
  ghostNoteCloseButton: ViewStyle;
};

const { width, height } = Dimensions.get('window');
const CARD_WIDTH = width;

// Merge trending styles into main styles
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
  },
  chatButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
    fontFamily: 'Inter_700Bold',
  },
  searchButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  screenModeContainer: {
    paddingVertical: 6,
    borderBottomColor: '#f0f0f0',
  },
  screenModeContent: {
    paddingHorizontal: 16,
  },
  screenModeItem: {
    paddingHorizontal: 14,
    paddingVertical: 10
  },
  screenModeItemActive: {
    elevation: 1,
  },
  screenModeText: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
    letterSpacing: 0.2,
    fontFamily: 'Inter_500Medium',
  },
  screenModeTextActive: {
    color: '#3B82F6',
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },
  searchButtonContainer: {
    position: 'absolute',
    bottom: 80,
    left: 20,
    right: 20,
    zIndex: 10,
  },
  searchButtonBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: 'rgb(0, 0, 0)',
  },
  searchButtonIcon: {
    marginRight: 12,
  },
  searchButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
  filterContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  categoryFilter: {
    flexDirection: 'row',
    marginBottom: 0,
  },
  categoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#f8f9fa',
    marginRight: 8,
    gap: 6,
    borderWidth: 1,
    borderColor: '#e9ecef',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  selectedCategory: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  categoryText: {
    fontSize: 13,
    color: '#495057',
    fontWeight: '500',
    fontFamily: 'Inter_500Medium',
  },
  selectedCategoryText: {
    color: '#fff',
  },
  searchAndOptionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  searchBarContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#e9ecef',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  searchIcon: {
    marginRight: 10,
    opacity: 0.6,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#333',
    fontFamily: 'Inter_400Regular',
    lineHeight: 18,
  },
  clearSearchButton: {
    padding: 4,
  },
  clearSearchText: {
    fontSize: 16,
    color: '#666',
    fontWeight: 'bold',
  },
  moreOptionsButton: {
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#e9ecef',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  moreOptionsModal: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    margin: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  moreOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  moreOptionText: {
    fontSize: 16,
    color: '#333',
    marginLeft: 12,
    fontFamily: 'Inter_400Regular',
  },
  filterTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
    fontFamily: 'Inter_600SemiBold',
  },
  selectedFilterItem: {
    backgroundColor: '#f0f8ff',
    borderLeftWidth: 3,
    borderLeftColor: '#3B82F6',
  },
  selectedFilterText: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  filterIndicator: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#3B82F6',
    borderRadius: 8,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterIndicatorText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  closeButton: {
    fontSize: 20,
    color: '#666',
    fontWeight: 'bold',
  },
  unfollowButton: {
    fontSize: 12,
    color: '#dc3545',
    fontWeight: '600',
  },
  partnershipDismissButton: {
    position: 'absolute',
    top: 8,
    left: 8,
    zIndex: 1001,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  partnershipDismissText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  searchResultsContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 8,
    marginTop: 8,
    maxHeight: 200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  searchResultsList: {
    maxHeight: 200,
  },
  searchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  searchResultContent: {
    flex: 1,
  },
  searchResultName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  searchResultCountry: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  searchResultType: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
    textTransform: 'capitalize',
  },
  followButtonInline: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3B82F6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderRadius: 6,
  },
  hotspotMarkerContainer: {
    alignItems: 'center',
    position: 'relative',
  },
  hotspotMarker: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 6,
  },
  hotspotIcon: {
    fontSize: 20,
  },
  hotspotPulse: {
    position: 'absolute',
    width: 60,
    height: 60,
    borderRadius: 30,
    opacity: 0.3,
    top: -10,
    left: -10,
  },
  hotspotScore: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#FF6B6B',
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 8,
    minWidth: 16,
    textAlign: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  mapContainer: {
    flex: 1,
  },
  map: {
    width: '100%',
    height: '100%',
  },
  mapOptionsOverlay: {
    position: 'absolute',
    top: 100,
    right: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 12,
    padding: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  mapOption: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginVertical: 4,
  },
  mapOptionActive: {
    backgroundColor: '#3B82F6',
  },
  mapOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  mapOptionTextActive: {
    color: '#fff',
  },
  markerContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'white',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
  },
  markerImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: 'hidden',
  },
  markerCategory: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#999',
    borderWidth: 1,
    borderColor: '#fff',
  },
  businessMarker: {
    backgroundColor: '#4CAF50',
  },
  politicsMarker: {
    backgroundColor: '#F44336',
  },
  entertainmentMarker: {
    backgroundColor: '#9C27B0',
  },

  // Day/Night Mode Glow Styles
  markerContainerGlow: {
    shadowColor: '#00BFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 12,
    elevation: 8,
  },
  markerImageGlow: {
    shadowColor: '#00BFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
  },
  markerCategoryGlow: {
    shadowColor: '#00BFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
    elevation: 4,
  },
  hotspotMarkerContainerGlow: {
    shadowColor: '#FF6B35',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 15,
    elevation: 8,
  },
  hotspotMarkerGlow: {
    shadowColor: '#FF6B35',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 10,
    elevation: 6,
  },
  hotspotPulseGlow: {
    shadowColor: '#FF6B35',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
    elevation: 10,
  },
  hotspotScoreGlow: {
    textShadowColor: '#FF6B35',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },

  // Night Mode Space Overlay
  nightModeOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(10, 10, 26, 0.3)',
  },
  star: {
    position: 'absolute',
    width: 2,
    height: 2,
    backgroundColor: '#fff',
    borderRadius: 1,
  },
  cityLight: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
    elevation: 5,
  },
  cityLightGlow: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 15,
    elevation: 3,
  },
  secondaryCityLight: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 2,
  },
  atmosphericGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(135, 206, 235, 0.05)',
    borderRadius: 0,
  },
  cityDebugLabel: {
    position: 'absolute',
    fontSize: 10,
    fontWeight: 'bold',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  testCityLight: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FF0000',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#FF0000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 10,
  },
  realisticCityLight: {
    position: 'absolute',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 6,
    elevation: 8,
  },
  realisticCityLightGlow: {
    position: 'absolute',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 4,
  },
  lightPollution: {
    position: 'absolute',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 30,
    elevation: 2,
  },
  regionalAtmosphericGlow: {
    position: 'absolute',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 40,
    elevation: 1,
  },
  globalAtmosphericGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(100, 149, 237, 0.03)',
  },

  // Debug Indicator
  debugIndicator: {
    position: 'absolute',
    top: 60,
    right: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    zIndex: 1000,
  },
  debugText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  testButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 4,
  },
  testButtonText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },

  marketMarker: {
    backgroundColor: '#34C759', // Green
  },
  eventsMarker: {
    backgroundColor: '#5856D6', // Purple
  },
  hashtagsMarker: {
    backgroundColor: '#FF2D55', // Pink
  },
  profileContainer: {
    padding: 0,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  profileAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginRight: 16,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  profileLocationText: {
    fontSize: 12,
    color: '#666',
  },
  profileLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    gap: 4,
  },
  profileCategory: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  profileCategoryText: {
    fontSize: 12,
    color: '#333',
    fontFamily: 'Inter_400Regular',
  },
  followButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  followButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  followingButton: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  followingButtonText: {
    color: '#000',
    fontWeight: '600',
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  profileBio: {
    fontSize: 14,
    lineHeight: 20,
    color: '#333',
    marginBottom: 16,
    fontFamily: 'Inter_400Regular',
  },
  profileStats: {
    flexDirection: 'row',
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  profileStat: {
    flex: 1,
    alignItems: 'center',
  },
  profileStatValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    marginBottom: 4,
    fontFamily: 'Inter_600SemiBold',
  },
  profileStatLabel: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'Inter_400Regular',
  },
  profileStatDivider: {
    width: 1,
    backgroundColor: '#e0e0e0',
    marginHorizontal: 16,
  },
  recentPostsTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
    fontFamily: 'Inter_600SemiBold',
    color: '#000',
  },
  postCard: {
    marginBottom: 16,
    borderRadius: 0,
    backgroundColor: '#f8f9fa',
    overflow: 'hidden',
    width: '100%',
  },
  postImage: {
    width: '100%',
    height: 300,
  },
  postContent: {
    padding: 16,
  },
  postCaption: {
    fontSize: 14,
    lineHeight: 20,
    color: '#333',
    marginBottom: 8,
    fontFamily: 'Inter_400Regular',
  },
  postStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  postLikes: {
    fontSize: 12,
    color: '#666',
    fontFamily: 'Inter_400Regular',
  },
  postComments: {
    fontSize: 12,
    color: '#666',
    fontFamily: 'Inter_400Regular',
  },
  postTime: {
    fontSize: 12,
    color: '#666',
    fontFamily: 'Inter_400Regular',
  },
  searchSheetContainer: {
    flex: 1,
    padding: 16,
  },
  searchSheetTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 16,
    textAlign: 'center',
    fontFamily: 'Inter_600SemiBold',
    color: '#000',
  },
  searchTabs: {
    flexDirection: 'row',
    marginBottom: 16,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  searchTab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  activeSearchTab: {
    backgroundColor: '#3B82F6',
  },
  searchTabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    fontFamily: 'Inter_600SemiBold',
  },
  activeSearchTabText: {
    color: '#fff',
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  searchSheetInput: {
    flex: 1,
    fontSize: 16,
    marginLeft: 8,
    paddingVertical: 6,
  },
  searchHint: {
    fontSize: 14,
    color: '#666',
    marginBottom: 20,
    textAlign: 'center',
  },
  searchResults: {
    flex: 1,
    marginTop: 16,
  },
  searchResultsContent: {
    paddingBottom: 150,
  },
  searchResultAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
  },
  searchResultAvatarPlaceholder: {
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  searchResultLocationIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#f0f8ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  searchResultInfo: {
    flex: 1,
  },
  searchResultBio: {
    fontSize: 14,
    color: '#666',
  },
  searchHintContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 32,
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
  searchContent: {
    flex: 1,
    marginTop: 8,
  },
  sportsMarkerContainer: {
    alignItems: 'center',
    position: 'relative',
  },
  sportsMarker: {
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
  sportsIcon: {
    fontSize: 20,
  },
  liveIndicator: {
    position: 'absolute',
    top: -8,
    backgroundColor: '#FF0000',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#fff',
  },
  liveText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  sportsEventContainer: {
    padding: 20,
  },
  sportsEventHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sportsEventTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    flex: 1,
  },
  sportsEventTeams: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  sportsEventVenue: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
  },
  sportsEventDateTime: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 16,
  },
  sportsEventPrice: {
    fontSize: 16,
    fontWeight: '600',
    color: '#10B981',
    marginBottom: 12,
  },
  sportsEventDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginBottom: 20,
  },
  ticketButton: {
    backgroundColor: '#3B82F6',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: 'center',
  },
  ticketButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  liveBadge: {
    backgroundColor: '#FF0000',
  },
  upcomingBadge: {
    backgroundColor: '#FF9500',
  },
  mapPostContainer: {
    flex: 1,
    padding: 20,
    minHeight: 400,
  },
  mapPostHeader: {
    marginBottom: 16,
  },
  mapUserInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  mapUserAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginRight: 12,
  },
  mapUserDetails: {
    flex: 1,
  },
  mapUserNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  mapUserName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    marginRight: 8,
  },
  mapVerifiedBadge: {
    backgroundColor: '#3B82F6',
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapVerifiedText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  mapUserCategory: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
    marginBottom: 2,
  },
  mapUserFollowers: {
    fontSize: 12,
    color: '#999',
  },
  mapLocationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  mapLocationText: {
    fontSize: 12,
    color: '#666',
  },
  mapPostContent: {
    marginBottom: 20,
  },
  mapPostText: {
    fontSize: 16,
    lineHeight: 22,
    color: '#000',
    marginBottom: 12,
  },
  mapMediaContainer: {
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
  },
  mapMediaPreview: {
    width: '100%',
    height: 200,
    backgroundColor: '#f5f5f5',
  },
  mapEngagementContainer: {
    marginBottom: 20,
  },
  mapEngagementTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
    marginBottom: 16,
  },
  mapStatsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  mapStatCard: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    gap: 4,
  },
  mapStatNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000',
  },
  mapStatLabel: {
    fontSize: 12,
    color: '#666',
  },
  mapPostActions: {
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    marginTop: 16,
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
  // Debate Marker Styles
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
  // Partnership Card Styles
  partnershipCard: {
    position: 'absolute',
    top: 40,
    left: 16,
    right: 16,
    zIndex: 1000,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 8,
  },
  partnershipGradient: {
    backgroundColor: '#10B981',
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
  shareButton: {
    backgroundColor: '#64748b',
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
  ghostNoteMarkerContainer: {
    alignItems: 'center',
    position: 'relative',
  },
  ghostNoteMarker: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#8B5CF6',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 8,
  },
  ghostNotePulse: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(139, 92, 246, 0.3)',
    borderWidth: 2,
    borderColor: 'rgba(139, 92, 246, 0.5)',
  },
  ghostNoteFloatingButton: {
    position: 'absolute',
    bottom: 100,
    right: 16,
    borderRadius: 28,
    overflow: 'hidden',
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  ghostNoteButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 8,
  },
  ghostNoteButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  ghostNoteSheetContainer: {
    flex: 1,
    padding: 20,
  },
  ghostNoteSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 10,
  },
  ghostNoteCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Trending Hashtags Styles
  trendingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    zIndex: 1000,
  },
  trendingContainer: {
    flex: 1,
    backgroundColor: '#fff',
    marginTop: 100,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 20,
  },
  trendingContent: {
    paddingBottom: 40,
  },
  trendingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    gap: 12,
  },
  trendingHeaderTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
  },
  trendingCountrySection: {
    marginTop: 24,
    paddingHorizontal: 20,
  },
  trendingCountryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  trendingCountryName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
  },
  trendingStateSection: {
    marginTop: 16,
    marginBottom: 8,
  },
  trendingStateName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  trendingHashtagsList: {
    gap: 8,
  },
  trendingHashtagItem: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  trendingHashtagContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  trendingHashtagText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#3B82F6',
    flex: 1,
  },
  trendingHashtagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10B981',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  trendingHashtagPosts: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff',
  },
  trendingHashtagCategory: {
    alignSelf: 'flex-start',
    backgroundColor: '#e9ecef',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  trendingHashtagCategoryText: {
    fontSize: 11,
    fontWeight: '500',
    color: '#666',
    textTransform: 'capitalize',
  },
  // Trending Marker Styles
  trendingMarkerContainer: {
    alignItems: 'center',
    position: 'relative',
  },
  trendingMarker: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 8,
  },
  trendingMarkerPulse: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(59, 130, 246, 0.3)',
    borderWidth: 2,
    borderColor: 'rgba(59, 130, 246, 0.5)',
  },
  trendingMarkerBadge: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#10B981',
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
    minWidth: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  trendingMarkerBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#fff',
  },
});

// Map region configuration
const INITIAL_REGION = {
  latitude: 37.0902,
  longitude: -95.7129,
  latitudeDelta: 50,
  longitudeDelta: 50,
};

// Category colors for markers
const CATEGORY_COLORS: Record<string, string> = {
  business: '#4CAF50',
  politics: '#F44336',
  entertainment: '#9C27B0',
  sports: '#FF9500',
  market: '#34C759',
  events: '#5856D6',
  hashtags: '#FF2D55',
  all: '#3B82F6',
  celebrity: '#9C27B0',
  entrepreneur: '#4CAF50',
  politician: '#F44336',
  technology: '#2196F3',
  weather: '#00BCD4',
  food: '#FF9800',
  environment: '#4CAF50',
  fashion: '#E91E63',
  lifestyle: '#9C27B0',
  nature: '#4CAF50',
};

// Country regions for map boundaries
const COUNTRY_REGIONS: Record<string, {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}> = {
  'all': {
    latitude: 37.0902,
    longitude: -95.7129,
    latitudeDelta: 50,
    longitudeDelta: 50,
  },
  'afghanistan': {
    latitude: 33.9391,
    longitude: 67.7100,
    latitudeDelta: 8,
    longitudeDelta: 8,
  },
  'albania': {
    latitude: 41.1533,
    longitude: 20.1683,
    latitudeDelta: 2,
    longitudeDelta: 2,
  },
  'algeria': {
    latitude: 28.0339,
    longitude: 1.6596,
    latitudeDelta: 15,
    longitudeDelta: 15,
  },
  'andorra': {
    latitude: 42.5063,
    longitude: 1.5218,
    latitudeDelta: 0.5,
    longitudeDelta: 0.5,
  },
  'angola': {
    latitude: -11.2027,
    longitude: 17.8739,
    latitudeDelta: 8,
    longitudeDelta: 8,
  },
  'antigua-barbuda': {
    latitude: 17.0608,
    longitude: -61.7964,
    latitudeDelta: 1,
    longitudeDelta: 1,
  },
  'argentina': {
    latitude: -38.4161,
    longitude: -63.6167,
    latitudeDelta: 20,
    longitudeDelta: 20,
  },
  'armenia': {
    latitude: 40.0691,
    longitude: 45.0382,
    latitudeDelta: 2,
    longitudeDelta: 2,
  },
  'australia': {
    latitude: -25.2744,
    longitude: 133.7751,
    latitudeDelta: 25,
    longitudeDelta: 25,
  },
  'austria': {
    latitude: 47.5162,
    longitude: 14.5501,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'azerbaijan': {
    latitude: 40.1431,
    longitude: 47.5769,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'bahamas': {
    latitude: 25.0343,
    longitude: -77.3963,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'bahrain': {
    latitude: 25.9304,
    longitude: 50.6378,
    latitudeDelta: 0.5,
    longitudeDelta: 0.5,
  },
  'bangladesh': {
    latitude: 23.6850,
    longitude: 90.3563,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'barbados': {
    latitude: 13.1939,
    longitude: -59.5432,
    latitudeDelta: 0.5,
    longitudeDelta: 0.5,
  },
  'belarus': {
    latitude: 53.7098,
    longitude: 27.9534,
    latitudeDelta: 4,
    longitudeDelta: 4,
  },
  'belgium': {
    latitude: 50.5039,
    longitude: 4.4699,
    latitudeDelta: 1.5,
    longitudeDelta: 1.5,
  },
  'belize': {
    latitude: 17.1899,
    longitude: -88.4976,
    latitudeDelta: 1.5,
    longitudeDelta: 1.5,
  },
  'benin': {
    latitude: 9.3077,
    longitude: 2.3158,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'bhutan': {
    latitude: 27.5142,
    longitude: 90.4336,
    latitudeDelta: 2,
    longitudeDelta: 2,
  },
  'bolivia': {
    latitude: -16.2902,
    longitude: -63.5887,
    latitudeDelta: 15,
    longitudeDelta: 15,
  },
  'bosnia-herzegovina': {
    latitude: 43.9159,
    longitude: 17.6791,
    latitudeDelta: 2,
    longitudeDelta: 2,
  },
  'botswana': {
    latitude: -22.3285,
    longitude: 24.6849,
    latitudeDelta: 10,
    longitudeDelta: 10,
  },
  'brazil': {
    latitude: -14.2350,
    longitude: -51.9253,
    latitudeDelta: 20,
    longitudeDelta: 20,
  },
  'brunei': {
    latitude: 4.5353,
    longitude: 114.7277,
    latitudeDelta: 1,
    longitudeDelta: 1,
  },
  'bulgaria': {
    latitude: 42.7339,
    longitude: 25.4858,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'burkina-faso': {
    latitude: 12.2383,
    longitude: -1.5616,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'burundi': {
    latitude: -3.3731,
    longitude: 29.9189,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'cabo-verde': {
    latitude: 16.5388,
    longitude: -23.0418,
    latitudeDelta: 1,
    longitudeDelta: 1,
  },
  'cambodia': {
    latitude: 12.5657,
    longitude: 104.9909,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'cameroon': {
    latitude: 7.3697,
    longitude: 12.3547,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'canada': {
    latitude: 56.1304,
    longitude: -106.3468,
    latitudeDelta: 20,
    longitudeDelta: 20,
  },
  'central-african-republic': {
    latitude: 6.6111,
    longitude: 20.9394,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'chad': {
    latitude: 15.4542,
    longitude: 18.7322,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'chile': {
    latitude: -35.6751,
    longitude: -71.5430,
    latitudeDelta: 10,
    longitudeDelta: 10,
  },
  'china': {
    latitude: 35.8617,
    longitude: 104.1954,
    latitudeDelta: 15,
    longitudeDelta: 15,
  },
  'colombia': {
    latitude: 4.5709,
    longitude: -74.2973,
    latitudeDelta: 10,
    longitudeDelta: 10,
  },
  'comoros': {
    latitude: -11.6455,
    longitude: 43.3333,
    latitudeDelta: 1,
    longitudeDelta: 1,
  },
  'congo': {
    latitude: -0.2280,
    longitude: 15.8277,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'congo-dr': {
    latitude: -4.0383,
    longitude: 15.2923,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'costa-rica': {
    latitude: 9.7489,
    longitude: -83.7534,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'croatia': {
    latitude: 45.1000,
    longitude: 15.2000,
    latitudeDelta: 2,
    longitudeDelta: 2,
  },
  'cuba': {
    latitude: 21.5218,
    longitude: -77.7812,
    latitudeDelta: 10,
    longitudeDelta: 10,
  },
  'cyprus': {
    latitude: 34.8516,
    longitude: 32.4833,
    latitudeDelta: 1,
    longitudeDelta: 1,
  },
  'czechia': {
    latitude: 49.8175,
    longitude: 15.4730,
    latitudeDelta: 2,
    longitudeDelta: 2,
  },
  'denmark': {
    latitude: 56.2639,
    longitude: 9.5018,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'djibouti': {
    latitude: 11.8251,
    longitude: 42.5903,
    latitudeDelta: 1,
    longitudeDelta: 1,
  },
  'dominica': {
    latitude: 15.4150,
    longitude: -61.3710,
    latitudeDelta: 1,
    longitudeDelta: 1,
  },
  'dominican-republic': {
    latitude: 18.7357,
    longitude: -70.1627,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'ecuador': {
    latitude: -1.8312,
    longitude: -78.1834,
    latitudeDelta: 10,
    longitudeDelta: 10,
  },
  'egypt': {
    latitude: 26.8206,
    longitude: 30.8025,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'el-salvador': {
    latitude: 13.7942,
    longitude: -88.8965,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'equatorial-guinea': {
    latitude: 1.6508,
    longitude: 10.2679,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'eritrea': {
    latitude: 15.1794,
    longitude: 39.7823,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'estonia': {
    latitude: 58.5953,
    longitude: 25.0136,
    latitudeDelta: 2,
    longitudeDelta: 2,
  },
  'eswatini': {
    latitude: -26.5225,
    longitude: 31.4659,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'ethiopia': {
    latitude: 9.1450,
    longitude: 40.4897,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'fiji': {
    latitude: -16.5782,
    longitude: 179.4147,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'finland': {
    latitude: 61.9241,
    longitude: 25.7482,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'france': {
    latitude: 46.2276,
    longitude: 2.2137,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'gabon': {
    latitude: -0.8037,
    longitude: 11.6094,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'gambia': {
    latitude: 13.4432,
    longitude: -15.3101,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'georgia': {
    latitude: 41.7151,
    longitude: 44.8271,
    latitudeDelta: 2,
    longitudeDelta: 2,
  },
  'germany': {
    latitude: 51.1657,
    longitude: 10.4515,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'ghana': {
    latitude: 7.9465,
    longitude: -1.0232,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'greece': {
    latitude: 39.0742,
    longitude: 21.8243,
    latitudeDelta: 2,
    longitudeDelta: 2,
  },
  'grenada': {
    latitude: 12.1165,
    longitude: -61.6790,
    latitudeDelta: 1,
    longitudeDelta: 1,
  },
  'guatemala': {
    latitude: 15.7835,
    longitude: -90.2308,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'guinea': {
    latitude: 9.9456,
    longitude: -9.7428,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'guinea-bissau': {
    latitude: 11.8037,
    longitude: -15.1804,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'guyana': {
    latitude: 4.8604,
    longitude: -58.9301,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'haiti': {
    latitude: 18.9712,
    longitude: -72.2852,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'honduras': {
    latitude: 15.1999,
    longitude: -86.2419,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'hungary': {
    latitude: 47.1625,
    longitude: 19.5033,
    latitudeDelta: 2,
    longitudeDelta: 2,
  },
  'iceland': {
    latitude: 64.9631,
    longitude: -19.0208,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'india': {
    latitude: 20.5937,
    longitude: 78.9629,
    latitudeDelta: 10,
    longitudeDelta: 10,
  },
  'indonesia': {
    latitude: -0.7893,
    longitude: 113.9213,
    latitudeDelta: 10,
    longitudeDelta: 10,
  },
  'iran': {
    latitude: 32.4279,
    longitude: 53.6880,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'iraq': {
    latitude: 33.2232,
    longitude: 43.6793,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'ireland': {
    latitude: 53.4129,
    longitude: -8.2439,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'israel': {
    latitude: 31.0461,
    longitude: 34.8516,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'italy': {
    latitude: 41.8719,
    longitude: 12.5674,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'jamaica': {
    latitude: 18.1096,
    longitude: -77.2975,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'japan': {
    latitude: 36.2048,
    longitude: 138.2529,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'jordan': {
    latitude: 31.2497,
    longitude: 36.9643,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'kazakhstan': {
    latitude: 48.0196,
    longitude: 66.9237,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'kenya': {
    latitude: -0.0236,
    longitude: 37.9062,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'kiribati': {
    latitude: -3.3704,
    longitude: 176.1667,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'kuwait': {
    latitude: 29.3117,
    longitude: 47.4818,
    latitudeDelta: 1,
    longitudeDelta: 1,
  },
  'kyrgyzstan': {
    latitude: 41.2043,
    longitude: 74.7661,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'laos': {
    latitude: 19.8563,
    longitude: 102.4955,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'latvia': {
    latitude: 56.8796,
    longitude: 24.6032,
    latitudeDelta: 2,
    longitudeDelta: 2,
  },
  'lebanon': {
    latitude: 33.8547,
    longitude: 35.8623,
    latitudeDelta: 2,
    longitudeDelta: 2,
  },
  'lesotho': {
    latitude: -29.6100,
    longitude: 28.2336,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'liberia': {
    latitude: 6.4280,
    longitude: -9.4295,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'libya': {
    latitude: 26.3351,
    longitude: 17.2283,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'liechtenstein': {
    latitude: 47.1660,
    longitude: 9.5554,
    latitudeDelta: 1,
    longitudeDelta: 1,
  },
  'lithuania': {
    latitude: 55.1694,
    longitude: 23.7562,
    latitudeDelta: 2,
    longitudeDelta: 2,
  },
  'luxembourg': {
    latitude: 49.8153,
    longitude: 6.1296,
    latitudeDelta: 1,
    longitudeDelta: 1,
  },
  'madagascar': {
    latitude: -18.7669,
    longitude: 46.8691,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'malawi': {
    latitude: -13.2543,
    longitude: 34.3015,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'malaysia': {
    latitude: 4.2105,
    longitude: 101.9758,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'maldives': {
    latitude: 3.2028,
    longitude: 73.2207,
    latitudeDelta: 1,
    longitudeDelta: 1,
  },
  'mali': {
    latitude: 17.5707,
    longitude: -3.9962,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'malta': {
    latitude: 35.8997,
    longitude: 14.5147,
    latitudeDelta: 1,
    longitudeDelta: 1,
  },
  'marshall-islands': {
    latitude: 7.1315,
    longitude: 171.1845,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'mauritania': {
    latitude: 21.0079,
    longitude: -10.9408,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'mauritius': {
    latitude: -20.3484,
    longitude: 57.5522,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'mexico': {
    latitude: 23.6345,
    longitude: -102.5528,
    latitudeDelta: 10,
    longitudeDelta: 10,
  },
  'micronesia': {
    latitude: 7.4256,
    longitude: 150.5508,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'moldova': {
    latitude: 47.4116,
    longitude: 28.3699,
    latitudeDelta: 2,
    longitudeDelta: 2,
  },
  'monaco': {
    latitude: 43.7384,
    longitude: 7.4246,
    latitudeDelta: 1,
    longitudeDelta: 1,
  },
  'mongolia': {
    latitude: 46.8625,
    longitude: 103.8467,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'montenegro': {
    latitude: 42.7086,
    longitude: 19.3744,
    latitudeDelta: 2,
    longitudeDelta: 2,
  },
  'morocco': {
    latitude: 31.7917,
    longitude: -7.0926,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'mozambique': {
    latitude: -18.6657,
    longitude: 35.5296,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'myanmar': {
    latitude: 21.9139,
    longitude: 95.9562,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'namibia': {
    latitude: -22.9576,
    longitude: 18.4904,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'nepal': {
    latitude: 28.3949,
    longitude: 84.1240,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'netherlands': {
    latitude: 52.1326,
    longitude: 5.2913,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'new-zealand': {
    latitude: -40.9006,
    longitude: 174.8860,
    latitudeDelta: 10,
    longitudeDelta: 10,
  },
  'uk': {
    latitude: 55.3781,
    longitude: -3.4360,
    latitudeDelta: 3,
    longitudeDelta: 3,
  },
  'usa': {
    latitude: 37.0902,
    longitude: -95.7129,
    latitudeDelta: 50,
    longitudeDelta: 50,
  },
};

export function ExploreScreen() {
  const authResult = useAuth();
  const user = authResult?.user || null;
  const { isFollowing: checkIsFollowing, followUser, unfollowUser } = useFollow(user?.id);
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string; lat?: string; lng?: string }>();
  
  const [selectedCategory, setSelectedCategory] = useState(params.category || 'verified');
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [verifiedFilter, setVerifiedFilter] = useState<string | null>(null);
  const [showPartnershipCard, setShowPartnershipCard] = useState(true);
  
  // Day/Night Mode state
  const [isNightMode, setIsNightMode] = useState(false);
  const [mapTheme, setMapTheme] = useState<MapTheme>(MAP_THEMES.day);
  const [mapRegion, setMapRegion] = useState(INITIAL_REGION);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  
  // Global Pulse state
  const [trendingHotspots, setTrendingHotspots] = useState<any[]>([]);
  const [selectedHotspot, setSelectedHotspot] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isMapReady, setIsMapReady] = useState(false);
  const [searchMode, setSearchMode] = useState<'profiles' | 'locations'>('profiles');
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isSearchSheetOpen, setIsSearchSheetOpen] = useState(false);
  const [backendProfiles, setBackendProfiles] = useState<any[]>([]);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [followLoading, setFollowLoading] = useState<{[key: string]: boolean}>({});
  const [showNotifications, setShowNotifications] = useState(false);
  const [selectedSportingEvent, setSelectedSportingEvent] = useState<any | null>(null);
  const [selectedMapPost, setSelectedMapPost] = useState<any | null>(null);
  
  const [selectedTreeLocation, setSelectedTreeLocation] = useState<any>(null);
  const [selectedDebate, setSelectedDebate] = useState<any>(null);
  const [treesPlantedCount, setTreesPlantedCount] = useState(7700);
  const [showPlantTreeModal, setShowPlantTreeModal] = useState(false);
  const [ghostNotes, setGhostNotes] = useState<any[]>([]);
  const [selectedGhostNote, setSelectedGhostNote] = useState<any>(null);
  const [showGhostNoteCreator, setShowGhostNoteCreator] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  
  // Add missing refs
  const profileBottomSheetRef = useRef<BottomSheetModal>(null);
  const searchBottomSheetRef = useRef<BottomSheetModal>(null);
  const sportsEventSheetRef = useRef<BottomSheetModal>(null);
  const mapPostSheetRef = useRef<BottomSheetModal>(null);
  const treeBottomSheetRef = useRef<BottomSheetModal>(null);
  const ghostNoteBottomSheetRef = useRef<BottomSheetModal>(null);
  const debateBottomSheetRef = useRef<BottomSheetModal>(null);
  const mapRef = useRef<MapView>(null);
  const searchTimeoutRef = useRef<number | null>(null);
  

  // Load explore data from backend
  const loadExploreData = useCallback(async () => {
    try {
      setIsLoading(true);
      const users = await exploreAPI.getUsers();
      setBackendProfiles(users as Profile[]);
    } catch (error) {
      console.error('Failed to load explore data:', error);
      // Use demo data as fallback
      setBackendProfiles(DEMO_PROFILES);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Load explore data on mount
  useEffect(() => {
    loadExploreData();
  }, [loadExploreData]);


  // Update category when params change
  useEffect(() => {
    if (params.category) {
      setSelectedCategory(params.category);
    }
  }, [params.category]);

  // Center the map when the homepage opens a specific location
  useEffect(() => {
    const latitude = Number(params.lat);
    const longitude = Number(params.lng);
    if (!isMapReady || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return;
    }
    mapRef.current?.animateToRegion({
      latitude,
      longitude,
      latitudeDelta: 8,
      longitudeDelta: 8,
    }, 800);
  }, [params.lat, params.lng, isMapReady]);

  const loadUserLocationAndGhostNotes = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const location = await Location.getCurrentPositionAsync({});
        const lat = location.coords.latitude;
        const lng = location.coords.longitude;
        setUserLocation({ lat, lng });
        if (selectedCategory === 'ghostnote') {
          const nearbyGhostNotes = await ghostNoteAPI.getNearby(lat, lng);
          setGhostNotes(nearbyGhostNotes);
        }
      }
    } catch (error) {
      console.error('Location error:', error);
    }
  }, [selectedCategory]);

  // Load user location and nearby GhostNotes
  useEffect(() => {
    if (selectedCategory === 'ghostnote') {
      loadUserLocationAndGhostNotes();
    }
  }, [selectedCategory, loadUserLocationAndGhostNotes]);


  // Reload ghost notes when map region changes (debounced)
  const regionChangeTimeoutRef = useRef<number | null>(null);
  const handleMapRegionChange = useCallback((region: any) => {
    if (!region || typeof region.latitude !== 'number' || typeof region.longitude !== 'number') {
      return;
    }
    
    setMapRegion(region);
    
    // Reload ghost notes when map region changes (debounced)
    if (selectedCategory === 'ghostnote') {
      if (regionChangeTimeoutRef.current) {
        clearTimeout(regionChangeTimeoutRef.current);
      }
      regionChangeTimeoutRef.current = setTimeout(() => {
        // Reload ghost notes when region changes
        loadUserLocationAndGhostNotes();
      }, 500);
    }
    
    // Debounce ghost note reloading when map region changes
    if (selectedCategory === 'ghostnote' && userLocation) {
      if (regionChangeTimeoutRef.current) {
        clearTimeout(regionChangeTimeoutRef.current);
      }
      
      regionChangeTimeoutRef.current = setTimeout(async () => {
        try {
          // Use map center to fetch ghost notes, but filter by user location
          const nearbyGhostNotes = await ghostNoteAPI.getNearby(region.latitude, region.longitude);
          setGhostNotes(nearbyGhostNotes);
        } catch (error) {
          console.error('Error loading ghost notes on region change:', error);
        }
      }, 500); // 500ms debounce
    }
  }, [selectedCategory, userLocation]);

  // Calculate distance between two points (Haversine formula)
  const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
    const R = 6371e3; // Earth radius in meters
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lng2 - lng1) * Math.PI / 180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c; // Distance in meters
  };

  // Filter GhostNotes by distance (1km radius) and 24-hour expiration
  const visibleGhostNotes = useMemo(() => {
    if (!userLocation || ghostNotes.length === 0) return [];
    
    const now = new Date().getTime();
    const twentyFourHours = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
    
    return ghostNotes.filter((note) => {
      // Check distance (1km = 1000m radius)
      const distance = calculateDistance(
        userLocation.lat,
        userLocation.lng,
        note.lat,
        note.lng
      );
      if (distance > 1000) return false; // Outside 1km radius
      
      // Check 24-hour expiration
      const createdAt = note.created_at ? new Date(note.created_at).getTime() : null;
      const expiresAt = note.expires_at ? new Date(note.expires_at).getTime() : null;
      
      if (expiresAt) {
        // If expires_at exists, check if it's in the future
        if (now >= expiresAt) return false;
      } else if (createdAt) {
        // If only created_at exists, check if it's within 24 hours
        const age = now - createdAt;
        if (age > twentyFourHours) return false;
      } else {
        // If no timestamp, exclude it (shouldn't happen, but safety check)
        return false;
      }
      
      return true;
    });
  }, [ghostNotes, userLocation]);
  
  // Get profiles based on current screen mode
  const getProfilesForCurrentMode = useCallback(() => {
    if (backendProfiles.length > 0) {
      return backendProfiles.map(user => ({
        id: user._id || user.id,
        name: user.name,
        avatar: user.avatar || 'https://via.placeholder.com/150',
        category: user.category || 'other',
        location: {
          latitude: user.coordinates?.latitude || (20.5937 + (Math.random() - 0.5) * 40),
          longitude: user.coordinates?.longitude || (78.9629 + (Math.random() - 0.5) * 40),
          city: user.location?.split(',')[0] || 'Unknown City',
          country: user.location?.split(',')[1]?.trim() || 'Unknown Country'
        },
        bio: user.bio || 'No bio available',
        followers: `${Math.floor(Math.random() * 1000)}K`,
        posts: [
          {
            id: `${user._id || user.id}-post-1`,
            image: user.avatar || 'https://via.placeholder.com/300',
            caption: 'Recent post from this user',
            likes: Math.floor(Math.random() * 10000),
            comments: Math.floor(Math.random() * 1000),
            timeAgo: '2h'
          }
        ]
      }));
    }
    
    return DEMO_PROFILES;
  }, [backendProfiles]);
  
  // Filter profiles based on selected category, country, and screen mode
  const filteredProfiles = useMemo(() => {
    const profilesForMode = getProfilesForCurrentMode();
    
    return profilesForMode.filter(profile => {
      const matchesCategory = selectedCategory === 'all' || 
        (selectedCategory === 'verified' && 
          (verifiedFilter === null ? ['celebrity', 'politician', 'entrepreneur', 'business'].includes(profile.category) : profile.category === verifiedFilter)) ||
        (selectedCategory === 'global-pulse' || selectedCategory === 'ghostnote');
      const matchesSearch = searchQuery === '' || 
        profile.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        profile.bio.toLowerCase().includes(searchQuery.toLowerCase());
      
      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, verifiedFilter, searchQuery, getProfilesForCurrentMode]);
  
  // Handle profile marker press
  const handleProfilePress = useCallback((profile: Profile) => {
    setSelectedProfile(profile);
    if (profileBottomSheetRef.current) {
      profileBottomSheetRef.current.present();
    }
  }, []);

  // Handle debate marker press
  const handleDebatePress = useCallback((debate: any) => {
    setSelectedDebate(debate);
    if (debateBottomSheetRef.current) {
      debateBottomSheetRef.current.present();
    }
  }, []);

  // Handle debate vote
  const handleDebateVote = useCallback(async (debateId: string, optionId: string) => {
    console.log('Voting on debate:', debateId, optionId);
    // TODO: Call API
  }, []);

  // Handle join debate
  const handleJoinDebate = useCallback((debateId: string) => {
    router.push({
      pathname: '/debate/[id]',
      params: { id: debateId },
    });
  }, [router]);

  // Handle follow/unfollow action
  const handleFollowToggle = useCallback(async (profileId: string, profileInfo?: any) => {
    if (followLoading[profileId]) return;
    
    try {
      setFollowLoading(prev => ({ ...prev, [profileId]: true }));
      
      const isCurrentlyFollowing = checkIsFollowing(profileId);
      
      if (isCurrentlyFollowing) {
        const success = await unfollowUser(profileId);
        if (success) {
          // Successfully unfollowed
        }
      } else {
        const success = await followUser(profileId, profileInfo);
        if (success) {
          // Successfully followed
        }
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to update follow status. Please try again.');
    } finally {
      setFollowLoading(prev => ({ ...prev, [profileId]: false }));
    }
  }, [followLoading, checkIsFollowing, followUser, unfollowUser]);
  
  // Handle opening search modal
  const handleOpenSearch = useCallback(() => {
    if (searchBottomSheetRef.current) {
      searchBottomSheetRef.current.present();
    }
  }, []);
  
  // Debounced search function
  const debouncedSearch = useCallback(async (query: string) => {
    if (!query.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    try {
      setIsSearching(true);
      
      const response = await searchAPI.search(query, searchMode === 'profiles' ? 'users' : 'locations') as SearchResponse;
      
      if (response) {
        const results = response.users || response.locations || [];
        setSearchResults(results);
      }
    } catch (error) {
      console.error('Search failed:', error);
      // Use demo data as fallback for search
      if (searchMode === 'profiles') {
        const demoResults = DEMO_PROFILES.filter(profile => 
          profile.name.toLowerCase().includes(query.toLowerCase()) ||
          profile.bio.toLowerCase().includes(query.toLowerCase())
        );
        setSearchResults(demoResults);
      } else {
        setSearchResults([]);
      }
    } finally {
      setIsSearching(false);
    }
  }, [searchMode]);

  // Handle search input change with debounce
  const handleSearchInputChange = useCallback((query: string) => {
    setSearchQuery(query);
    
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    
    if (query.trim()) {
      searchTimeoutRef.current = setTimeout(() => {
        debouncedSearch(query);
      }, 300);
    } else {
      setSearchResults([]);
      setIsSearching(false);
    }
  }, [debouncedSearch]);

  // Handle search submission
  const handleSearch = async (query: string) => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    
    await debouncedSearch(query);
    
    if (searchBottomSheetRef.current) {
      searchBottomSheetRef.current.dismiss();
    }
  };
  
  // Render backdrop for bottom sheet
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
  
  // Handle header search press - navigate to full screen search
  const handleHeaderSearchPress = useCallback(() => {
    router.push({ pathname: '/search' as any });
  }, [router]);

  // Swipe left gesture to open search
  const swipeGesture = useMemo(() => {
    return Gesture.Pan()
      .activeOffsetX([-10, -Infinity]) // Only trigger on left swipe
      .onEnd((event) => {
        if (event.translationX < -100) {
          // Swipe left more than 100px - open search
          router.push({ pathname: '/search' as any });
        }
      });
  }, [router]);

  // Handle bottom sheet close
  const handleSearchSheetDismiss = useCallback(() => {
    setIsSearchSheetOpen(false);
    setSearchQuery('');
    setSearchResults([]);
    setIsSearching(false);
    
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
  }, []);

  // Add keyboard listeners
  useEffect(() => {
    const keyboardWillShow = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        setKeyboardHeight(e.endCoordinates.height);
      }
    );
    
    const keyboardWillHide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setKeyboardHeight(0);
      }
    );

    return () => {
      keyboardWillShow.remove();
      keyboardWillHide.remove();
    };
  }, []);

  // Calculate snap points
  const snapPoints = useMemo(() => {
    return ['50%', '95%'];
  }, []);

  // Handle sporting event press
  const handleSportingEventPress = useCallback((event: any) => {
    setSelectedSportingEvent(event);
    sportsEventSheetRef.current?.present();
  }, []);

  // Handle ticket booking
  const handleTicketBooking = useCallback((event: any) => {
    Alert.alert(
      "Book Tickets",
      `Book tickets for ${event.title}?\n\nPrice: ${event.ticketPrice}`,
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Book Now", 
          onPress: () => Alert.alert("Success", "Redirecting to booking website...") 
        }
      ]
    );
  }, []);

  // Handle map post press
  const handleMapPostPress = useCallback((post: any) => {
    setSelectedMapPost(post);
    setTimeout(() => {
      mapPostSheetRef.current?.present();
    }, 100);
  }, []);

  // Format numbers for display
  const formatNumber = (num: number) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };


  // Handle tree location marker press
  const handleTreeLocationPress = useCallback((treeLocation: any) => {
    setSelectedTreeLocation(treeLocation);
    treeBottomSheetRef.current?.present();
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


  // Handle hotspot press
  const handleHotspotPress = useCallback((hotspot: any) => {
    setSelectedHotspot(hotspot);
    // You can add a bottom sheet here to show hotspot details
  }, []);

  // Initialize trending hotspots
  useEffect(() => {
    setTrendingHotspots(TRENDING_HOTSPOTS);
  }, []);

  // Day/Night Mode Detection and Theme Switching
  const checkTimeAndUpdateTheme = useCallback(() => {
    const now = new Date();
    const currentHour = now.getHours();
    
    // Determine if it's night time (8 PM to 6 AM)
    const shouldBeNightMode = currentHour >= DAY_NIGHT_CONFIG.NIGHT_START_HOUR || 
                             currentHour < DAY_NIGHT_CONFIG.DAY_START_HOUR;
    
    if (shouldBeNightMode !== isNightMode) {
      // Start fade transition
      Animated.timing(fadeAnim, {
        toValue: 0.3,
        duration: DAY_NIGHT_CONFIG.TRANSITION_DURATION / 2,
        useNativeDriver: true,
      }).start(() => {
        // Switch theme
        setIsNightMode(shouldBeNightMode);
        setMapTheme(shouldBeNightMode ? MAP_THEMES.night : MAP_THEMES.day);
        
        // Complete fade transition
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: DAY_NIGHT_CONFIG.TRANSITION_DURATION / 2,
          useNativeDriver: true,
        }).start();
      });
    }
  }, [isNightMode, fadeAnim]);

  // Check time on mount and set up interval
  useEffect(() => {
    // Initial check
    checkTimeAndUpdateTheme();
    
    // Set up interval to check every minute
    const interval = setInterval(checkTimeAndUpdateTheme, 60000);
    
    return () => clearInterval(interval);
  }, [checkTimeAndUpdateTheme]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <BottomSheetModalProvider>
        <GestureDetector gesture={swipeGesture}>
          <SafeAreaView style={styles.container}>
            <Header onSearchPress={handleHeaderSearchPress} />
          
          {/* Debug indicator removed */}
          
          <View style={styles.filterContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryFilter}>
              {CATEGORIES.map((category) => {
                const Icon = category.icon;
                return (
                  <Pressable
                    key={category.id}
                    style={[
                      styles.categoryItem,
                      selectedCategory === category.id && styles.selectedCategory,
                    ]}
                    onPress={() => setSelectedCategory(category.id)}
                  >
                    <Icon size={16} color={selectedCategory === category.id ? "#fff" : "#333"} />
                    <Text
                      style={[
                        styles.categoryText,
                        selectedCategory === category.id && styles.selectedCategoryText,
                      ]}
                    >
                      {category.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
          
          {/* Search bar removed; use header search instead */}
          
          <View style={styles.mapContainer}>

            {/* Partnership Card - Show only for Plant a Tree category */}
            {selectedCategory === 'plant-tree' && showPartnershipCard && (
              <View style={styles.partnershipCard}>
                <Pressable 
                  style={styles.partnershipDismissButton}
                  onPress={() => setShowPartnershipCard(false)}
                >
                  <Text style={styles.partnershipDismissText}>✕</Text>
                </Pressable>
                <View style={styles.partnershipGradient}>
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
                </View>
              </View>
            )}

            <Animated.View style={[styles.mapContainer, { opacity: fadeAnim }]}>
              <MapView
                style={[styles.map, mapTheme.style]}
                initialRegion={INITIAL_REGION}
                onMapReady={() => setIsMapReady(true)}
                onRegionChangeComplete={handleMapRegionChange}
                showsUserLocation={false}
                showsMyLocationButton={false}
                showsCompass={true}
                showsScale={true}
                mapType={mapTheme.mapType}
                ref={mapRef}
              >
              {selectedCategory === 'global-pulse' ? (
                // Show trending hotspots for Global Pulse
                trendingHotspots.map((hotspot) => (
                  <Marker
                    key={hotspot.id}
                    coordinate={{
                      latitude: hotspot.location.latitude,
                      longitude: hotspot.location.longitude,
                    }}
                    title={hotspot.title}
                    description={hotspot.description}
                    onPress={() => handleHotspotPress(hotspot)}
                  >
                    <View style={[
                      styles.hotspotMarkerContainer,
                      mapTheme.markerGlow && styles.hotspotMarkerContainerGlow
                    ]}>
                      <View style={[
                        styles.hotspotMarker,
                        { backgroundColor: hotspot.color },
                        mapTheme.markerGlow && styles.hotspotMarkerGlow
                      ]}>
                        <Text style={styles.hotspotIcon}>{hotspot.icon}</Text>
                      </View>
                      <View style={[
                        styles.hotspotPulse,
                        { backgroundColor: hotspot.color },
                        mapTheme.markerGlow && styles.hotspotPulseGlow
                      ]} />
                      <Text style={[
                        styles.hotspotScore,
                        mapTheme.markerGlow && styles.hotspotScoreGlow
                      ]}>{hotspot.trendingScore}</Text>
                    </View>
                  </Marker>
                ))
              ) : selectedCategory === 'ghostnote' ? (
                // Show GhostNotes
                visibleGhostNotes.map((ghostNote) => (
                  <Marker
                    key={ghostNote.id}
                    coordinate={{
                      latitude: ghostNote.lat,
                      longitude: ghostNote.lng,
                    }}
                    title={ghostNote.anonymous_name}
                    description={ghostNote.content.substring(0, 50) + '...'}
                    onPress={() => {
                      setSelectedGhostNote(ghostNote);
                      ghostNoteBottomSheetRef.current?.present();
                    }}
                  >
                    <View style={styles.ghostNoteMarkerContainer}>
                      <View style={styles.ghostNoteMarker}>
                        <Ghost size={24} color="#fff" />
                      </View>
                      <View style={styles.ghostNotePulse} />
                    </View>
                  </Marker>
                ))
              ) : selectedCategory === 'plant-tree' ? (
                // Show tree locations for Plant a Tree
                TREE_LOCATIONS.map((treeLocation) => (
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
                        <TreePine size={16} color="#fff" />
                      </View>
                      <View style={styles.treeMarkerCount}>
                        <Text style={styles.treeMarkerCountText}>{formatNumber(treeLocation.treesPlanted)}</Text>
                      </View>
                    </View>
                  </Marker>
                ))
              ) : selectedCategory === 'sports' ? (
                // Show sports events
                SPORTING_EVENTS.map((event) => (
                  <Marker
                    key={event.id}
                    coordinate={{
                      latitude: event.location.latitude,
                      longitude: event.location.longitude,
                    }}
                    title={event.title}
                    description={`${event.venue}, ${event.location.city}`}
                    onPress={() => handleSportingEventPress(event)}
                  >
                    <View style={styles.sportsMarkerContainer}>
                      <View style={[styles.sportsMarker, { backgroundColor: event.status === 'live' ? '#FF0000' : '#FF9500' }]}>
                        <Text style={styles.sportsIcon}>{event.icon}</Text>
                      </View>
                      {event.status === 'live' && (
                        <View style={styles.liveIndicator}>
                          <Text style={styles.liveText}>LIVE</Text>
                        </View>
                      )}
                    </View>
                  </Marker>
                ))
              ) : selectedCategory === 'verified' || selectedCategory === 'all' ? (
                // Show regular map posts for verified category
                MAP_POSTS.filter(post => 
                  selectedCategory === 'all' || 
                  (verifiedFilter === null ? ['celebrity', 'politician', 'entrepreneur', 'business'].includes(post.user.category) : post.user.category === verifiedFilter)
                ).map((post) => (
                  <Marker
                    key={post.id}
                    coordinate={{
                      latitude: post.location.latitude,
                      longitude: post.location.longitude,
                    }}
                    title={post.user.name}
                    description={post.content.text.substring(0, 100) + '...'}
                    onPress={() => handleMapPostPress(post)}
                  >
                    <View style={[
                      styles.markerContainer,
                      mapTheme.markerGlow && styles.markerContainerGlow
                    ]}>
                      <ExpoImage
                        source={{ uri: post.user.avatar }}
                        style={[
                          styles.markerImage,
                          mapTheme.markerGlow && styles.markerImageGlow
                        ]}
                        contentFit="cover"
                      />
                      <View style={[
                        styles.markerCategory,
                        { backgroundColor: CATEGORY_COLORS[post.user.category] || '#3B82F6' },
                        mapTheme.markerGlow && styles.markerCategoryGlow
                      ]} />
                    </View>
                  </Marker>
                ))
              ) : (
                // Show profiles for other categories
                filteredProfiles.map((profile) => (
                  <Marker
                    key={profile.id}
                    coordinate={{
                      latitude: profile.location.latitude,
                      longitude: profile.location.longitude,
                    }}
                    title={profile.name}
                    description={profile.bio}
                    onPress={() => handleProfilePress(profile)}
                  >
                    <View style={[
                      styles.markerContainer,
                      mapTheme.markerGlow && styles.markerContainerGlow
                    ]}>
                      <ExpoImage
                        source={{ uri: profile.avatar }}
                        style={[
                          styles.markerImage,
                          mapTheme.markerGlow && styles.markerImageGlow
                        ]}
                        contentFit="cover"
                      />
                      <View style={[
                        styles.markerCategory,
                        { backgroundColor: CATEGORY_COLORS[profile.category] || '#999' },
                        mapTheme.markerGlow && styles.markerCategoryGlow
                      ]} />
                    </View>
                  </Marker>
                ))
              )}

            </MapView>
            
            {/* Night Mode - Pure Satellite View */}
            {isNightMode && mapTheme.showCityLights && (
              <Animated.View 
                style={[
                  styles.nightModeOverlay,
                  { opacity: mapTheme.overlayOpacity }
                ]}
                pointerEvents="none"
              >
                {/* Stars background only */}
                {Array.from({ length: 50 }, (_, i) => (
                  <View
                    key={`star-${i}`}
                    style={[
                      styles.star,
                      {
                        left: Math.random() * width,
                        top: Math.random() * height,
                        opacity: Math.random() * 0.8 + 0.2,
                      },
                    ]}
                  />
                ))}
                
                {/* Global atmospheric horizon glow */}
                <View style={styles.globalAtmosphericGlow} />
              </Animated.View>
            )}
            
            </Animated.View>
          </View>

          {/* Search Bottom Sheet */}
          <BottomSheetModal
            ref={searchBottomSheetRef}
            snapPoints={snapPoints}
            backdropComponent={renderBackdrop}
            handleIndicatorStyle={{ backgroundColor: '#999' }}
            enablePanDownToClose={true}
            index={1}
            keyboardBehavior={Platform.OS === 'ios' ? 'fillParent' : 'extend'}
            android_keyboardInputMode="adjustResize"
            onDismiss={handleSearchSheetDismiss}
            style={styles.bottomSheet}
          >
            <BottomSheetView style={styles.searchSheetContainer}>
              <Text style={styles.searchSheetTitle}>Search</Text>
              
              {isSearchSheetOpen && (
                <View style={styles.searchInputContainer}>
                  <Search size={20} color="#666" />
                  <TextInput
                    style={styles.searchSheetInput}
                    placeholder="Search profiles, locations, and more..."
                    value={searchQuery}
                    onChangeText={handleSearchInputChange}
                    returnKeyType="search"
                    onSubmitEditing={() => handleSearch(searchQuery)}
                    autoCorrect={false}
                    autoCapitalize="none"
                  />
                  {searchQuery.length > 0 && (
                    <Pressable 
                      onPress={() => {
                        setSearchQuery('');
                        Keyboard.dismiss();
                      }}
                    >
                      <Text style={styles.clearSearchText}>Clear</Text>
                    </Pressable>
                  )}
                </View>
              )}
              
              <View style={styles.searchContent}>
                <View style={styles.searchTabs}>
                  <Pressable 
                    style={[
                      styles.searchTab, 
                      searchMode === 'profiles' && styles.activeSearchTab
                    ]}
                    onPress={() => setSearchMode('profiles')}
                  >
                    <Text style={[
                      styles.searchTabText,
                      searchMode === 'profiles' && styles.activeSearchTabText
                    ]}>Profiles</Text>
                  </Pressable>
                  
                  <Pressable 
                    style={[
                      styles.searchTab, 
                      searchMode === 'locations' && styles.activeSearchTab
                    ]}
                    onPress={() => setSearchMode('locations')}
                  >
                    <Text style={[
                      styles.searchTabText,
                      searchMode === 'locations' && styles.activeSearchTabText
                    ]}>Locations</Text>
                  </Pressable>
                </View>

                {searchQuery.length > 0 ? (
                  <ScrollView 
                    style={styles.searchResults}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="interactive"
                    contentContainerStyle={styles.searchResultsContent}
                  >
                    {isSearching ? (
                      <View style={styles.searchHintContainer}>
                        <Text style={styles.searchHint}>Searching...</Text>
                      </View>
                    ) : searchMode === 'profiles' && searchResults.length > 0 ? (
                      searchResults.map((user: any) => (
                        <Pressable 
                          key={user._id || user.id} 
                          style={styles.searchResultItem}
                          onPress={() => {
                            const profile = {
                              id: user._id || user.id,
                              name: user.name,
                              avatar: user.avatar || 'https://via.placeholder.com/150',
                              category: user.category || 'other',
                              location: {
                                latitude: 20.5937,
                                longitude: 78.9629,
                                city: user.location?.split(',')[0] || 'Unknown City',
                                country: user.location?.split(',')[1]?.trim() || 'Unknown Country'
                              },
                              bio: user.bio || 'No bio available',
                              followers: `${user.followersCount || 0}`,
                              posts: []
                            };
                            handleProfilePress(profile);
                            searchBottomSheetRef.current?.dismiss();
                          }}
                        >
                          {user.avatar && !user.avatar.includes('via.placeholder') && !user.avatar.includes('ui-avatars.com') && !user.avatar.includes('placehold.co') ? (
                            <Image 
                              source={{ uri: user.avatar }} 
                              style={styles.searchResultAvatar}
                            />
                          ) : (
                            <View style={[styles.searchResultAvatar, styles.searchResultAvatarPlaceholder]}>
                              <User size={20} color="#ccc" />
                            </View>
                          )}
                          <View style={styles.searchResultInfo}>
                            <Text style={styles.searchResultName}>{user.name}</Text>
                            <Text style={styles.searchResultBio} numberOfLines={1}>
                              {user.bio || `@${user.username}` || 'No bio available'}
                            </Text>
                          </View>
                        </Pressable>
                      ))
                    ) : searchMode === 'profiles' && searchQuery.length > 0 && searchResults.length === 0 && !isSearching ? (
                      <View style={styles.searchHintContainer}>
                        <Text style={styles.searchHint}>No profiles found for "{searchQuery}"</Text>
                      </View>
                    ) : searchMode === 'profiles' ? (
                      filteredProfiles.map((profile: Profile) => (
                        <Pressable 
                          key={profile.id} 
                          style={styles.searchResultItem}
                          onPress={() => {
                            handleProfilePress(profile);
                            searchBottomSheetRef.current?.dismiss();
                          }}
                        >
                          <Image 
                            source={{ uri: profile.avatar }} 
                            style={styles.searchResultAvatar}
                          />
                          <View style={styles.searchResultInfo}>
                            <Text style={styles.searchResultName}>{profile.name}</Text>
                            <Text style={styles.searchResultBio} numberOfLines={1}>
                              {profile.bio}
                            </Text>
                          </View>
                        </Pressable>
                      ))
                    ) : null}
                    
                  </ScrollView>
                ) : (
                  <View style={styles.searchHintContainer}>
                    <Text style={styles.searchHint}>
                      {searchMode === 'profiles' 
                        ? "Search for profiles by name or bio"
                        : "Search for countries and locations"}
                    </Text>
                  </View>
                )}
              </View>
            </BottomSheetView>
          </BottomSheetModal>
          
          <BottomSheetModal
            ref={profileBottomSheetRef}
            snapPoints={['60%', '90%']}
            backdropComponent={renderBackdrop}
            handleIndicatorStyle={{ backgroundColor: '#999' }}
            enablePanDownToClose={true}
          >
            {selectedProfile && (
              <BottomSheetView style={styles.profileContainer}>
                <View style={styles.profileHeader}>
                  <ExpoImage
                    source={{ uri: selectedProfile.avatar }}
                    style={styles.profileAvatar}
                    contentFit="cover"
                  />
                  <View style={styles.profileInfo}>
                    <Text style={styles.profileName}>{selectedProfile.name}</Text>
                    <Text style={styles.profileLocationText}>Posted From</Text>
                    <View style={styles.profileLocation}>
                      <MapPin size={14} color="#666" />
                      <Text style={styles.profileLocationText}>
                        {selectedProfile.location.city}, {selectedProfile.location.country}
                      </Text>
                    </View>
                    <View style={styles.profileCategory}>
                      <Text style={styles.profileCategoryText}>
                        {CATEGORIES.find(c => c.id === selectedProfile.category)?.name}
                      </Text>
                    </View>
                  </View>
                  <Pressable 
                    style={[
                      checkIsFollowing(selectedProfile.id) ? styles.followingButton : styles.followButton,
                      followLoading[selectedProfile.id] && styles.buttonDisabled
                    ]}
                    onPress={() => handleFollowToggle(selectedProfile.id, selectedProfile)}
                    disabled={followLoading[selectedProfile.id]}
                  >
                    <Text style={[
                      checkIsFollowing(selectedProfile.id) ? styles.followingButtonText : styles.followButtonText
                    ]}>
                      {followLoading[selectedProfile.id] 
                        ? 'Loading...' 
                        : checkIsFollowing(selectedProfile.id) 
                        ? 'Following' 
                        : 'Follow'}
                    </Text>
                  </Pressable>
                </View>
                
                <Text style={[styles.profileBio, {paddingHorizontal: 16}]}>{selectedProfile.bio}</Text>
                
                <View style={[styles.profileStats, {marginHorizontal: 16}]}>
                  <View style={styles.profileStat}>
                    <Text style={styles.profileStatValue}>{selectedProfile.followers}</Text>
                    <Text style={styles.profileStatLabel}>Followers</Text>
                  </View>
                  <View style={styles.profileStatDivider} />
                  <View style={styles.profileStat}>
                    <Text style={styles.profileStatValue}>{selectedProfile.posts.length}</Text>
                    <Text style={styles.profileStatLabel}>Posts</Text>
                  </View>
                </View>
                
                <Text style={[styles.recentPostsTitle, {paddingHorizontal: 16}]}>Recent Posts</Text>
                
                {selectedProfile.posts.map(post => (
                  <View key={`post-${post.id}-${selectedProfile.id}`} style={styles.postCard}>
                    <ExpoImage
                      source={{ uri: post.image }}
                      style={styles.postImage}
                      contentFit="cover"
                    />
                    <View style={styles.postContent}>
                      <Text style={styles.postCaption}>{post.caption}</Text>
                      <View style={styles.postStats}>
                        <Text style={styles.postLikes}>{(post.likes / 1000).toFixed(1)}K likes</Text>
                        <Text style={styles.postComments}>{(post.comments / 1000).toFixed(1)}K comments</Text>
                        <Text style={styles.postTime}>{post.timeAgo}</Text>
                      </View>
                    </View>
                  </View>
                ))}
              </BottomSheetView>
            )}
          </BottomSheetModal>

          {/* Sporting Events Bottom Sheet */}
          <BottomSheetModal
            ref={sportsEventSheetRef}
            snapPoints={['60%', '90%']}
            backdropComponent={renderBackdrop}
            handleIndicatorStyle={{ backgroundColor: '#999' }}
            enablePanDownToClose={true}
            index={0}
            enableContentPanningGesture={true}
            enableHandlePanningGesture={true}
            backgroundStyle={{ backgroundColor: '#fff' }}
          >
            {selectedSportingEvent && (
              <View style={styles.sportsEventContainer}>
                <View style={styles.sportsEventHeader}>
                  <Text style={styles.sportsEventTitle}>{selectedSportingEvent.title}</Text>
                  <View style={[
                    styles.statusBadge,
                    selectedSportingEvent.status === 'live' ? styles.liveBadge : styles.upcomingBadge
                  ]}>
                    <Text style={[styles.statusText, { color: '#fff' }]}>
                      {selectedSportingEvent.status === 'live' ? 'LIVE' : 'UPCOMING'}
                    </Text>
                  </View>
                </View>
                
                <Text style={styles.sportsEventTeams}>
                  {selectedSportingEvent.teams.join(' vs ')}
                </Text>
                
                <View style={styles.sportsEventDateTime}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Calendar size={16} color="#666" />
                    <Text style={{ marginLeft: 8, fontSize: 14, color: '#666' }}>
                      {selectedSportingEvent.date}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Clock size={16} color="#666" />
                    <Text style={{ marginLeft: 8, fontSize: 14, color: '#666' }}>
                      {selectedSportingEvent.time}
                    </Text>
                  </View>
                </View>
                
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                  <LocationIcon size={16} color="#666" />
                  <Text style={styles.sportsEventVenue}>
                    {selectedSportingEvent.venue}, {selectedSportingEvent.location.city}
                  </Text>
                </View>
                
                <Text style={styles.sportsEventPrice}>
                  Tickets: {selectedSportingEvent.ticketPrice}
                </Text>
                
                <Text style={styles.sportsEventDescription}>
                  {selectedSportingEvent.description}
                </Text>
                
                <Pressable 
                  style={styles.ticketButton}
                  onPress={() => handleTicketBooking(selectedSportingEvent)}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Ticket size={20} color="#fff" />
                    <Text style={[styles.ticketButtonText, { marginLeft: 8 }]}>
                      Book Tickets
                    </Text>
                  </View>
                </Pressable>
              </View>
            )}
          </BottomSheetModal>

          {/* Map Post Details Bottom Sheet */}
          <BottomSheetModal
            ref={mapPostSheetRef}
            snapPoints={useMemo(() => ['60%', '90%'], [])}
            backdropComponent={renderBackdrop}
            handleIndicatorStyle={{ backgroundColor: '#999', width: 50 }}
            enablePanDownToClose={true}
            index={0}
            enableContentPanningGesture={true}
            enableHandlePanningGesture={true}
            enableDynamicSizing={false}
            backgroundStyle={{ backgroundColor: '#fff' }}
            style={{ shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.25, shadowRadius: 4, elevation: 5 }}

            animateOnMount={true}
          >
            {selectedMapPost && (
              <BottomSheetView style={styles.mapPostContainer}>
                <ScrollView showsVerticalScrollIndicator={false}>
                  {/* User Header */}
                  <View style={styles.mapPostHeader}>
                    <View style={styles.mapUserInfo}>
                      <ExpoImage
                        source={{ uri: selectedMapPost.user.avatar }}
                        style={styles.mapUserAvatar}
                        contentFit="cover"
                      />
                      <View style={styles.mapUserDetails}>
                        <View style={styles.mapUserNameRow}>
                          <Text style={styles.mapUserName}>{selectedMapPost.user.name}</Text>
                          {selectedMapPost.user.verified && (
                            <View style={styles.mapVerifiedBadge}>
                              <Text style={styles.mapVerifiedText}>✓</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.mapUserCategory}>
                          {CATEGORIES.find(cat => cat.id === selectedMapPost.user.category)?.name}
                        </Text>
                        <Text style={styles.mapUserFollowers}>
                          {selectedMapPost.user.followers} followers
                        </Text>
                      </View>
                    </View>
                    <View style={styles.mapLocationInfo}>
                      <MapPin size={14} color="#666" />
                      <Text style={styles.mapLocationText}>
                        {selectedMapPost.location.city}, {selectedMapPost.location.country}
                      </Text>
                    </View>
                  </View>

                  {/* Post Content */}
                  <View style={styles.mapPostContent}>
                    <Text style={styles.mapPostText}>{selectedMapPost.content.text}</Text>
                    
                    {selectedMapPost.content.media && (
                      <View style={styles.mapMediaContainer}>
                        <ExpoImage
                          source={{ uri: selectedMapPost.content.media }}
                          style={styles.mapMediaPreview}
                          contentFit="cover"
                        />
                      </View>
                    )}
                  </View>

                  {/* Engagement Stats */}
                  <View style={styles.mapEngagementContainer}>
                    <Text style={styles.mapEngagementTitle}>Engagement Stats</Text>
                    
                    <View style={styles.mapStatsGrid}>
                      <View style={styles.mapStatCard}>
                        <Heart size={20} color="#FF3040" />
                        <Text style={styles.mapStatNumber}>
                          {formatNumber(selectedMapPost.stats.likes)}
                        </Text>
                        <Text style={styles.mapStatLabel}>Likes</Text>
                      </View>
                      
                      <View style={styles.mapStatCard}>
                        <MessageCircle size={20} color="#3B82F6" />
                        <Text style={styles.mapStatNumber}>
                          {formatNumber(selectedMapPost.stats.comments)}
                        </Text>
                        <Text style={styles.mapStatLabel}>Comments</Text>
                      </View>
                      
                      <View style={styles.mapStatCard}>
                        <Share2 size={20} color="#10B981" />
                        <Text style={styles.mapStatNumber}>
                          {formatNumber(selectedMapPost.stats.shares)}
                        </Text>
                        <Text style={styles.mapStatLabel}>Shares</Text>
                      </View>
                      
                      <View style={styles.mapStatCard}>
                        <Eye size={20} color="#8B5CF6" />
                        <Text style={styles.mapStatNumber}>
                          {formatNumber(selectedMapPost.stats.views)}
                        </Text>
                        <Text style={styles.mapStatLabel}>Views</Text>
                      </View>
                    </View>
                  </View>

                  {/* Follow Button */}
                  <View style={styles.mapPostActions}>
                    <Pressable 
                      style={[
                        checkIsFollowing(selectedMapPost.user.id) ? styles.followingButton : styles.followButton,
                        followLoading[selectedMapPost.user.id] && styles.buttonDisabled
                      ]}
                      onPress={() => handleFollowToggle(selectedMapPost.user.id, selectedMapPost.user)}
                      disabled={followLoading[selectedMapPost.user.id]}
                    >
                      <Text style={[
                        checkIsFollowing(selectedMapPost.user.id) ? styles.followingButtonText : styles.followButtonText
                      ]}>
                        {followLoading[selectedMapPost.user.id] 
                          ? 'Loading...' 
                          : checkIsFollowing(selectedMapPost.user.id) 
                          ? 'Following' 
                          : 'Follow'}
                      </Text>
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
          </SafeAreaView>
        </GestureDetector>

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

        <NotificationModal
          visible={showNotifications}
          onClose={() => setShowNotifications(false)}
        />

        {/* GhostNote Bottom Sheet */}
        <BottomSheetModal
          ref={ghostNoteBottomSheetRef}
          snapPoints={['60%', '90%']}
          backdropComponent={renderBackdrop}
          handleIndicatorStyle={{ backgroundColor: '#8B5CF6' }}
          enablePanDownToClose={true}
          index={0}
          backgroundStyle={{ backgroundColor: '#fff' }}
          onDismiss={() => setSelectedGhostNote(null)}
        >
          {selectedGhostNote && (
            <BottomSheetView style={styles.ghostNoteSheetContainer}>
              {/* Close Button */}
              <View style={styles.ghostNoteSheetHeader}>
                <Pressable
                  onPress={() => {
                    ghostNoteBottomSheetRef.current?.dismiss();
                    setSelectedGhostNote(null);
                  }}
                  style={styles.ghostNoteCloseButton}
                >
                  <X size={24} color="#666" />
                </Pressable>
              </View>
              <ScrollView showsVerticalScrollIndicator={false}>
                <GhostNoteCard
                  ghostNote={selectedGhostNote}
                  onReact={(id, emoji) => {
                    // Update local state
                    setGhostNotes((prev) =>
                      prev.map((note) =>
                        note.id === id
                          ? {
                              ...note,
                              reaction_counts: {
                                ...note.reaction_counts,
                                [emoji]: (note.reaction_counts?.[emoji] || 0) + 1,
                              },
                            }
                          : note
                      )
                    );
                  }}
                />
              </ScrollView>
            </BottomSheetView>
          )}
        </BottomSheetModal>
      </BottomSheetModalProvider>

        {/* GhostNote Creator Modal */}
        <GhostNoteCreator
          visible={showGhostNoteCreator}
          onClose={() => setShowGhostNoteCreator(false)}
          onSuccess={async () => {
            setShowGhostNoteCreator(false);
            // Reload GhostNotes
            if (userLocation) {
              const nearbyGhostNotes = await ghostNoteAPI.getNearby(userLocation.lat, userLocation.lng);
              setGhostNotes(nearbyGhostNotes);
            }
          }}
        />

        {/* More Options Modal */}
        <Modal
          visible={showMoreOptions}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setShowMoreOptions(false)}
        >
          <Pressable 
            style={styles.modalOverlay}
            onPress={() => setShowMoreOptions(false)}
          >
            <View style={styles.moreOptionsModal}>
              {selectedCategory === 'verified' ? (
                <>
                  <Text style={styles.filterTitle}>Filter by Type</Text>
                  <Pressable 
                    style={[styles.moreOptionItem, verifiedFilter === null && styles.selectedFilterItem]}
                    onPress={() => setVerifiedFilter(null)}
                  >
                    <User size={20} color={verifiedFilter === null ? "#3B82F6" : "#333"} />
                    <Text style={[styles.moreOptionText, verifiedFilter === null && styles.selectedFilterText]}>
                      All Verified
                    </Text>
                  </Pressable>
                  <Pressable 
                    style={[styles.moreOptionItem, verifiedFilter === 'celebrity' && styles.selectedFilterItem]}
                    onPress={() => setVerifiedFilter('celebrity')}
                  >
                    <Film size={20} color={verifiedFilter === 'celebrity' ? "#3B82F6" : "#333"} />
                    <Text style={[styles.moreOptionText, verifiedFilter === 'celebrity' && styles.selectedFilterText]}>
                      Celebrities
                    </Text>
                  </Pressable>
                  <Pressable 
                    style={[styles.moreOptionItem, verifiedFilter === 'entrepreneur' && styles.selectedFilterItem]}
                    onPress={() => setVerifiedFilter('entrepreneur')}
                  >
                    <Briefcase size={20} color={verifiedFilter === 'entrepreneur' ? "#3B82F6" : "#333"} />
                    <Text style={[styles.moreOptionText, verifiedFilter === 'entrepreneur' && styles.selectedFilterText]}>
                      Entrepreneurs
                    </Text>
                  </Pressable>
                  <Pressable 
                    style={[styles.moreOptionItem, verifiedFilter === 'politician' && styles.selectedFilterItem]}
                    onPress={() => setVerifiedFilter('politician')}
                  >
                    <Flag size={20} color={verifiedFilter === 'politician' ? "#3B82F6" : "#333"} />
                    <Text style={[styles.moreOptionText, verifiedFilter === 'politician' && styles.selectedFilterText]}>
                      Politicians
                    </Text>
                  </Pressable>
                  <Pressable 
                    style={[styles.moreOptionItem, verifiedFilter === 'business' && styles.selectedFilterItem]}
                    onPress={() => setVerifiedFilter('business')}
                  >
                    <Briefcase size={20} color={verifiedFilter === 'business' ? "#3B82F6" : "#333"} />
                    <Text style={[styles.moreOptionText, verifiedFilter === 'business' && styles.selectedFilterText]}>
                      Businesses
                    </Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Pressable style={styles.moreOptionItem}>
                    <Filter size={20} color="#333" />
                    <Text style={styles.moreOptionText}>Filter Results</Text>
                  </Pressable>
                  <Pressable style={styles.moreOptionItem}>
                    <MapPin size={20} color="#333" />
                    <Text style={styles.moreOptionText}>Location Settings</Text>
                  </Pressable>
                  <Pressable style={styles.moreOptionItem}>
                    <Bell size={20} color="#333" />
                    <Text style={styles.moreOptionText}>Notification Settings</Text>
                  </Pressable>
                  <Pressable style={styles.moreOptionItem}>
                    <User size={20} color="#333" />
                    <Text style={styles.moreOptionText}>Profile Settings</Text>
                  </Pressable>
                </>
              )}
            </View>
          </Pressable>
        </Modal>
      </GestureHandlerRootView>
    );
}

export default ExploreScreen;

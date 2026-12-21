// User types
export interface User {
  id: string;
  username: string;
  email: string;
  name: string;
  avatar: string;
  bio: string;
  followers: number;
  following: number;
  isVerified: boolean;
  isOnline?: boolean;
  location?: string;
  website?: string;
  lastSeen?: string;
  // Personal Information
  phoneNumber?: string;
  dateOfBirth?: string;
  gender?: 'male' | 'female' | 'other' | 'prefer-not-to-say';
  nationality?: string;
  occupation?: string;
  education?: string;
  relationshipStatus?: 'single' | 'in-relationship' | 'married' | 'divorced' | 'widowed' | 'prefer-not-to-say';
  // Privacy Settings
  isPrivate?: boolean;
  showEmail?: boolean;
  showPhoneNumber?: boolean;
  showDateOfBirth?: boolean;
  showLocation?: boolean;
  // Notification Settings
  pushNotifications?: boolean;
  emailNotifications?: boolean;
  smsNotifications?: boolean;
  // Account Settings
  twoFactorEnabled?: boolean;
  accountStatus?: 'active' | 'suspended' | 'deleted';
  // Badge Information
  hasGoldBadge?: boolean;
  goldBadgeExpiresAt?: string;
  createdAt?: string;
  updatedAt?: string;
  settings?: {
    privacy: string;
    notifications: boolean;
  };
}

// Post types
export interface Post {
  id: string;
  user: User;
  content: {
    caption: string;
    media: PostMedia[];
    time: string;
  };
  stats: {
    likes: number;
    comments: number;
    shares: number;
  };
  coordinates?: {
    latitude: number;
    longitude: number;
  };
  location?: string;
  taggedUsers?: User[];
  hashtags?: string[];
  category?: string;
  isReel?: boolean;
  duration?: number;
  filter?: string;
  liked?: boolean;
  saved?: boolean;
  createdAt?: string;
}

export interface PostMedia {
  type: 'image' | 'video';
  url: string;
  thumbnail?: string;
}

// Comment types
export interface Comment {
  id: string;
  user: User;
  text: string;
  createdAt: string;
  likes: User[];
  replies?: Comment[];
}

// Story types
export interface Story {
  id: string;
  user: User;
  media: {
    type: 'image' | 'video';
    url: string;
  };
  caption?: string;
  viewers: User[];
  expiresAt: string;
  createdAt: string;
}

// Reel types
export interface Reel {
  id: string;
  user: {
    name: string;
    avatar: string;
    verified: boolean;
  };
  video: string;
  caption: string;
  likes: number;
  comments: number;
  shares: number;
  category: string;
  music: string;
}

// Chat types
export interface Chat {
  _id: string;
  participants: User[];
  type: 'direct' | 'group';
  name?: string;
  avatar?: string;
  lastMessage?: {
    text: string;
    user: User;
    createdAt: string;
  };
  unreadCount?: number;
}

export interface Message {
  _id: string;
  text: string;
  user: User;
  createdAt: string;
  media?: {
    type: 'image' | 'video' | 'audio' | 'file';
    url: string;
  };
  replyTo?: Message;
  isRead?: boolean;
}

// Notification types
export interface Notification {
  _id: string;
  type: 'like' | 'comment' | 'follow' | 'mention' | 'message';
  fromUser: User;
  content: string;
  createdAt: string;
  isRead: boolean;
  target?: {
    type: 'post' | 'story' | 'profile';
    id: string;
  };
  postImage?: string;
}

// Product types (Marketplace)
export interface Product {
  id: string;
  seller: User;
  name: string;
  description: string;
  price: number;
  images: string[];
  category: string;
  location?: string;
  condition: 'new' | 'like-new' | 'good' | 'fair';
  tags: string[];
  isAvailable: boolean;
  createdAt: string;
}

// API Response types
export interface APIResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface LoginResponse {
  success: boolean;
  message?: string;
  accessToken?: string;
  refreshToken?: string;
  user?: {
    id: string;
    username: string;
    email: string;
    name: string;
    avatar?: string;
    role: string;
  };
  error?: string;
}

export interface RegisterResponse {
  success: boolean;
  message?: string;
  accessToken?: string;
  refreshToken?: string;
  user?: {
    id: string;
    username: string;
    email: string;
    name: string;
    avatar?: string;
    role: string;
  };
  error?: string;
}

// Search types
export interface SearchResult {
  users?: User[];
  posts?: Post[];
  locations?: {
    location: string;
    posts: Post[];
    postCount: number;
  }[];
  hashtags?: {
    hashtag: string;
    postCount: number;
    recentPosts: Post[];
  }[];
  metadata?: {
    query: string;
    type: string;
    page: number;
    limit: number;
    timestamp: string;
  };
}

// Explore types
export interface ExploreUser extends User {
  coordinates: {
    latitude: number;
    longitude: number;
  };
  category: string;
  distance?: number;
}

export interface ExplorePost extends Post {
  coordinates: {
    latitude: number;
    longitude: number;
  };
  distance?: number;
}

// Form types
export interface LoginForm {
  email: string;
  password: string;
}

export interface RegisterForm {
  username: string;
  email: string;
  password: string;
  name: string;
}

export interface CreatePostForm {
  caption: string;
  location: string;
  taggedUsers: string[];
  category: string;
  hashtags: string[];
  filter: string;
  isReel: boolean;
  media: File[];
}

// Error types
export interface APIError {
  message: string;
  status?: number;
  code?: string;
}
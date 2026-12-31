import type { ImageSource } from 'expo-image';

export interface StoryViewerUser {
  id: string;
  name: string;
  username: string;
  avatar?: string | null;
  viewedAt?: string;
  liked?: boolean;
  commentText?: string;
  commentId?: string;
}

export interface StoryItem {
  id: string;
  type: 'image' | 'video';
  media: ImageSource;
  thumbnailUrl?: string;
  duration: number; // ms
  timestamp: string;
  caption?: string;
  viewsCount?: number;
  viewersCount?: number;
  likesCount?: number;
  commentsCount?: number;
  viewers?: StoryViewerUser[];
}

export interface StoryUser {
  userId: string;
  username: string;
  avatar: ImageSource | null;
  cardCover: ImageSource;
  items: StoryItem[];
}

export const STORY_USERS: StoryUser[] = [];

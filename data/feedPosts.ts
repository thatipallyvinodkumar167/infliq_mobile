import type { ImageSource } from 'expo-image';

export interface PostMusic {
  enabled: boolean;
  title: string;
  artist: string;
  audioUrl?: string;
}

export interface FeedPostItem {
  id: string;
  userId: string;
  username: string;
  avatar: ImageSource;
  images: ImageSource[];
  caption: string;
  hashtags: string[];
  likesCount: string;
  initialLiked?: boolean;
  commentsCount: string;
  repostsCount: string;
  sharesCount: string;
  music: PostMusic | null;
}

const P1 = require('../assets/figma/feed/post-1.png');
const P2 = require('../assets/figma/feed/post-2.png');
const P3 = require('../assets/figma/feed/post-3.png');
const P4 = require('../assets/figma/feed/post-4.png');
const P5 = require('../assets/figma/feed/post-5.png');
const P6 = require('../assets/figma/feed/post-6.png');

const AVATAR_RIZWANA = require('../assets/figma/feed/post-avatar.png');
const AVATAR_2 = require('../assets/figma/feed/story-2-avatar.png');
const AVATAR_3 = require('../assets/figma/feed/story-3-avatar.png');
const AVATAR_4 = require('../assets/figma/feed/story-4-avatar.png');

export const FEED_POSTS: FeedPostItem[] = [
  {
    id: 'post-1',
    userId: 'user-rizwana',
    username: 'Rizwana',
    avatar: AVATAR_RIZWANA,
    images: [P1, P2, P3, P4, P5], // 5-image carousel WITH music
    caption: 'Behind the scenes capturing fluid color textures and ambient reflections for the upcoming Vision series.',
    hashtags: ['#Vision', '#Cinema', '#BehindTheScenes', '#Infliq'],
    likesCount: '2.5 K',
    commentsCount: '256',
    repostsCount: '32',
    sharesCount: '44',
    music: {
      enabled: true,
      title: 'Midnight Ambient',
      artist: 'Infliq Audio',
      audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    },
  },
  {
    id: 'post-2',
    userId: 'user-marcus',
    username: 'Marcus',
    avatar: AVATAR_2,
    images: [P2, P4, P6], // 3-image carousel WITHOUT music
    caption: 'Morning light across calm rolling hills—slowing down to frame every quiet detail.',
    hashtags: ['#Nature', '#Landscape', '#Minimal', '#Infliq'],
    likesCount: '1.8 K',
    commentsCount: '142',
    repostsCount: '19',
    sharesCount: '28',
    music: null,
  },
  {
    id: 'post-3',
    userId: 'user-nadia',
    username: 'Nadia',
    avatar: AVATAR_3,
    images: [P3], // Single-image post WITH music
    caption: 'Golden hour shadows and warm studio tones on set today.',
    hashtags: ['#Portrait', '#Lighting', '#Studio', '#Infliq'],
    likesCount: '3.1 K',
    commentsCount: '310',
    repostsCount: '54',
    sharesCount: '61',
    music: {
      enabled: true,
      title: 'Golden Horizon',
      artist: 'Pulse Collective',
      audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
    },
  },
  {
    id: 'post-4',
    userId: 'user-liam',
    username: 'Liam',
    avatar: AVATAR_4,
    images: [P4, P1, P6, P2], // 4-image carousel WITH music
    caption: 'Weekend trail run above the ridge—crisp air and endless horizons.',
    hashtags: ['#Adventure', '#Trails', '#Outdoors', '#Infliq'],
    likesCount: '940',
    commentsCount: '74',
    repostsCount: '11',
    sharesCount: '15',
    music: {
      enabled: true,
      title: 'Trail Echoes',
      artist: 'Studio North',
      audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
    },
  },
  {
    id: 'post-5',
    userId: 'user-rizwana',
    username: 'Rizwana',
    avatar: AVATAR_RIZWANA,
    images: [P5], // Single-image post WITHOUT music
    caption: 'Abstract gradients and motion studies for our new design system.',
    hashtags: ['#Design', '#Color', '#Art', '#Infliq'],
    likesCount: '4.2 K',
    commentsCount: '408',
    repostsCount: '89',
    sharesCount: '102',
    music: null,
  },
  {
    id: 'post-6',
    userId: 'user-marcus',
    username: 'Marcus',
    avatar: AVATAR_2,
    images: [P6, P3, P5], // 3-image carousel WITHOUT music
    caption: 'Late-night city geometry and neon reflections after the rain.',
    hashtags: ['#Urban', '#Night', '#Photography', '#Infliq'],
    likesCount: '1.2 K',
    commentsCount: '95',
    repostsCount: '14',
    sharesCount: '22',
    music: null,
  },
];

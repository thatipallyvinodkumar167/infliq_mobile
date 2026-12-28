import type { ImageSource } from 'expo-image';

export interface CreatorShort {
  id: string;
  thumbnail: ImageSource;
  views: string;
}

export interface CreatorProfile {
  id: string;
  name: string;
  handle: string;
  role: string;
  bio: string;
  email: string;
  avatar: ImageSource;
  verified: boolean;
  stats: {
    following: string;
    followers: string;
    posts: string;
    shorts: string;
  };
  gallery: ImageSource[];
  shorts: CreatorShort[];
}

const P1 = require('../assets/figma/feed/post-1.png');
const P2 = require('../assets/figma/feed/post-2.png');
const P3 = require('../assets/figma/feed/post-3.png');
const P4 = require('../assets/figma/feed/post-4.png');
const P5 = require('../assets/figma/feed/post-5.png');
const P6 = require('../assets/figma/feed/post-6.png');
const G1 = require('../assets/figma/profile/grid-01.png');
const G2 = require('../assets/figma/profile/grid-02.png');
const G3 = require('../assets/figma/profile/grid-tall-r1.png');
const G4 = require('../assets/figma/profile/grid-tall-l2.png');

export const CREATORS: Record<string, CreatorProfile> = {
  'user-rizwana': {
    id: 'user-rizwana',
    name: 'Rizwana',
    handle: 'rizwana',
    role: 'Visual Storyteller | Nature & Color',
    bio: 'Capturing landscapes, light, and everyday stories around the world.',
    email: 'rizwana@infliq.com',
    avatar: require('../assets/figma/feed/post-avatar.png'),
    verified: true,
    stats: { following: '218', followers: '48.2k', posts: '164', shorts: '39' },
    gallery: [P1, P3, P5, G1, G3, P2],
    shorts: [
      { id: 's1', thumbnail: G3, views: '142K' },
      { id: 's2', thumbnail: G4, views: '98.4K' },
      { id: 's3', thumbnail: P3, views: '76.1K' },
      { id: 's4', thumbnail: P5, views: '54.9K' },
    ],
  },
  'user-marcus': {
    id: 'user-marcus',
    name: 'Marcus',
    handle: 'marcus',
    role: 'Audio & Motion Director',
    bio: 'Spatial soundscapes, gradients, and late-night studio visuals.',
    email: 'marcus@infliq.com',
    avatar: require('../assets/figma/feed/story-2-avatar.png'),
    verified: true,
    stats: { following: '190', followers: '31.4k', posts: '112', shorts: '28' },
    gallery: [P2, P4, P6, G2, G4, P1],
    shorts: [
      { id: 's1', thumbnail: G4, views: '88.2K' },
      { id: 's2', thumbnail: P4, views: '61.5K' },
      { id: 's3', thumbnail: G2, views: '49.0K' },
      { id: 's4', thumbnail: P6, views: '33.7K' },
    ],
  },
  'user-nadia': {
    id: 'user-nadia',
    name: 'Nadia',
    handle: 'nadia',
    role: 'Botanical Artist & Photographer',
    bio: 'Macro textures, morning gardens, and slow living.',
    email: 'nadia@infliq.com',
    avatar: require('../assets/figma/feed/story-3-avatar.png'),
    verified: true,
    stats: { following: '310', followers: '62.1k', posts: '205', shorts: '51' },
    gallery: [P3, P5, G1, G3, P4, P2],
    shorts: [
      { id: 's1', thumbnail: P5, views: '210K' },
      { id: 's2', thumbnail: G3, views: '124K' },
      { id: 's3', thumbnail: G1, views: '95.3K' },
      { id: 's4', thumbnail: P3, views: '64.8K' },
    ],
  },
  'user-liam': {
    id: 'user-liam',
    name: 'Liam',
    handle: 'liampark',
    role: 'Adventure Filmmaker',
    bio: 'Trails, summits, and sunrise reels.',
    email: 'liam@infliq.com',
    avatar: require('../assets/figma/feed/story-4-avatar.png'),
    verified: true,
    stats: { following: '142', followers: '19.8k', posts: '88', shorts: '44' },
    gallery: [P4, P1, P6, G2, P3, G4],
    shorts: [
      { id: 's1', thumbnail: G2, views: '52.1K' },
      { id: 's2', thumbnail: P6, views: '41.9K' },
      { id: 's3', thumbnail: G4, views: '29.4K' },
      { id: 's4', thumbnail: P4, views: '18.6K' },
    ],
  },
};

export function getCreatorProfile(id: string, fallbackName?: string): CreatorProfile {
  if (CREATORS[id]) return CREATORS[id];
  const cleanName = fallbackName || id.replace(/^(user-|sugg-|f)/, '') || 'Creator';
  const displayName = cleanName.charAt(0).toUpperCase() + cleanName.slice(1);
  return {
    id,
    name: displayName,
    handle: displayName.toLowerCase().replace(/\s+/g, ''),
    role: `${displayName} | Creator on Infliq`,
    bio: 'Sharing moments, photography, and creative reels on Infliq.',
    email: `${displayName.toLowerCase().replace(/\s+/g, '')}@infliq.com`,
    avatar: require('../assets/figma/feed/story-1-avatar.png'),
    verified: true,
    stats: { following: '184', followers: '24.6k', posts: '96', shorts: '18' },
    gallery: [G1, G2, G3, P1, P2, P3],
    shorts: [
      { id: 's1', thumbnail: G3, views: '24.5K' },
      { id: 's2', thumbnail: G4, views: '19.1K' },
      { id: 's3', thumbnail: P3, views: '14.8K' },
      { id: 's4', thumbnail: P5, views: '11.2K' },
    ],
  };
}

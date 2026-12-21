export type MockStory = {
  id: string;
  name: string;
  avatar: string;
  verified: boolean;
  image: string;
  videoUrl?: string;
  timestamp: string;
  yours?: boolean;
};

export type MockFeedPost = {
  id: string;
  name: string;
  username: string;
  avatar: string;
  verified: boolean;
  location?: string;
  image?: string;
  videoUrl?: string | number;
  aspect: '1:1' | '4:5' | '16:9';
  /** Real width / height of the media when known. */
  ratio?: number;
  /** False when the video file has no audio track. */
  hasAudio?: boolean;
  caption: string;
  hashtags: string[];
  likes: number;
  comments: { id: string; user: string; text: string }[];
  timestamp: string;
};

const face = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=200&h=200&q=80`;
const photo = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=80`;

export const MOCK_STORIES: MockStory[] = [
  { id: 'st1', name: 'Your story', avatar: face('photo-1535713875002-d1d0cf377fde'), verified: false, image: photo('photo-1500530855697-b586d89ba3ee'), timestamp: 'now', yours: true },
  { id: 'st2', name: 'aanya', avatar: face('photo-1494790108377-be9c29b29330'), verified: true, image: photo('photo-1469474968028-56623f02e42e'), timestamp: '2h' },
  { id: 'st3', name: 'kabir', avatar: face('photo-1500648767791-00dcc994a43e'), verified: true, image: photo('photo-1470229722913-7c0e2dbbafd3'), timestamp: '3h' },
  { id: 'st4', name: 'hana', avatar: face('photo-1524504388940-b1c1722653e1'), verified: false, image: photo('photo-1493976040374-85c8e12f0c0e'), timestamp: '4h' },
  { id: 'st5', name: 'noah', avatar: face('photo-1507591064344-4c6ce005b128'), verified: true, image: photo('photo-1518770660439-4636190af475'), timestamp: '5h' },
  { id: 'st6', name: 'maya', avatar: face('photo-1534528741775-53994a69daeb'), verified: false, image: photo('photo-1440404653325-ab127d49abc1'), timestamp: '6h' },
  { id: 'st7', name: 'omar', avatar: face('photo-1507003211169-0a1dd7228f2d'), verified: true, image: photo('photo-1512453979798-5ea266f8880c'), timestamp: '7h' },
  { id: 'st8', name: 'leela', avatar: face('photo-1544005313-94ddf0286df2'), verified: true, image: photo('photo-1524492412937-b28074a5d7da'), timestamp: '8h' },
  { id: 'st9', name: 'lucas', avatar: face('photo-1463453091185-61582044d556'), verified: false, image: photo('photo-1502602898657-3e91760cbb34'), timestamp: '9h' },
  { id: 'st10', name: 'sofia', avatar: face('photo-1487412720507-e7ab37603c6f'), verified: false, image: photo('photo-1483729558449-99ef09a8c325'), timestamp: '10h' },
  { id: 'st11', name: 'ines', avatar: face('photo-1531123897727-8f129e1688ce'), verified: true, image: photo('photo-1467269204594-9661b134dd2b'), timestamp: '11h' },
  { id: 'st12', name: 'diego', avatar: face('photo-1547425260-76bcadfb4f2c'), verified: false, image: photo('photo-1518655048521-f130df041f66'), timestamp: '12h' },
  { id: 'st13', name: 'amira', avatar: face('photo-1529626455594-4ff0802cfb7e'), verified: true, image: photo('photo-1539768942893-daf53e448371'), timestamp: '13h' },
];

const SAMPLE = require('../assets/videos/short-b.mp4');

export const MOCK_FEED_POSTS: MockFeedPost[] = [
  { id: 'p1', name: 'Aanya Rao', username: 'aanya', avatar: face('photo-1494790108377-be9c29b29330'), verified: true, location: 'Hyderabad', image: photo('photo-1486406146926-c627a92ad1ab'), aspect: '1:1', caption: 'The new studio keeps the windows open until the light goes.', hashtags: ['#Hyderabad', '#IndianStartups'], likes: 18420, comments: [{ id: 'c1', user: 'noah', text: 'That light is unfair.' }], timestamp: '2 hours ago' },
  { id: 'p2', name: 'Kabir Mehta', username: 'kabir', avatar: face('photo-1500648767791-00dcc994a43e'), verified: true, location: 'Mumbai', image: photo('photo-1529253355930-ddbe423a2ac7'), aspect: '4:5', caption: 'One street, three moods, no second unit.', hashtags: ['#Mumbai', '#Film'], likes: 90211, comments: [], timestamp: '4 hours ago' },
  { id: 'p3', name: 'Hana Sato', username: 'hana', avatar: face('photo-1524504388940-b1c1722653e1'), verified: false, location: 'Tokyo', image: photo('photo-1540959733332-eab4deabeeaf'), aspect: '4:5', caption: 'After the rain the signs looked newly printed.', hashtags: ['#TokyoNights'], likes: 64012, comments: [{ id: 'c2', user: 'maya', text: 'Frame this.' }], timestamp: '5 hours ago' },
  { id: 'p4', name: 'Noah Kim', username: 'noah', avatar: face('photo-1507591064344-4c6ce005b128'), verified: true, location: 'Seoul', videoUrl: SAMPLE, aspect: '16:9', ratio: 640 / 360, hasAudio: false, caption: 'The demo that survived the morning meeting.', hashtags: ['#Technology', '#Innovation'], likes: 22110, comments: [], timestamp: '6 hours ago' },
  { id: 'p5', name: 'Maya Chen', username: 'maya', avatar: face('photo-1534528741775-53994a69daeb'), verified: false, location: 'Los Angeles', image: photo('photo-1440404653325-ab127d49abc1'), aspect: '16:9', caption: 'Wide on purpose. The room was the subject.', hashtags: ['#LosAngeles'], likes: 15880, comments: [], timestamp: '7 hours ago' },
  { id: 'p6', name: 'Omar Haddad', username: 'omar', avatar: face('photo-1507003211169-0a1dd7228f2d'), verified: true, location: 'Dubai', image: photo('photo-1512453979798-5ea266f8880c'), aspect: '1:1', caption: 'Materials first. The render can wait.', hashtags: ['#DesertArchitecture'], likes: 27650, comments: [], timestamp: '8 hours ago' },
  { id: 'p7', name: 'Priya Shah', username: 'priya', avatar: face('photo-1438761681033-6461ffad8d80'), verified: true, location: 'London', image: photo('photo-1513635269975-59663e0ac1ad'), aspect: '4:5', caption: 'Office hours, no decks, just objects on the table.', hashtags: ['#London', '#Innovation'], likes: 13440, comments: [], timestamp: '9 hours ago' },
  { id: 'p8', name: 'Jonah Ellis', username: 'jonah', avatar: face('photo-1506794778202-cad84cf45f1d'), verified: true, location: 'New York', image: photo('photo-1496442226666-8d4d0e62e6e9'), aspect: '1:1', caption: 'The city graded itself.', hashtags: ['#NewYork'], likes: 140220, comments: [], timestamp: '10 hours ago' },
  { id: 'p9', name: 'Lucas Meyer', username: 'lucas', avatar: face('photo-1463453091185-61582044d556'), verified: false, location: 'Paris', image: photo('photo-1502602898657-3e91760cbb34'), aspect: '4:5', caption: 'Quiet room, loud cloth.', hashtags: ['#FashionWeek'], likes: 33410, comments: [], timestamp: '11 hours ago' },
  { id: 'p10', name: 'Sofia Almeida', username: 'sofia', avatar: face('photo-1487412720507-e7ab37603c6f'), verified: false, location: 'São Paulo', image: photo('photo-1483729558449-99ef09a8c325'), aspect: '16:9', caption: 'The map of the new line is finally readable.', hashtags: ['#SaoPaulo'], likes: 8700, comments: [], timestamp: '12 hours ago' },
  { id: 'p11', name: 'Ethan Lim', username: 'ethan', avatar: face('photo-1472099645785-5658abf4ff4e'), verified: true, location: 'Singapore', image: photo('photo-1525625293386-3f8f99389edd'), aspect: '1:1', caption: 'Hardware that boots is the only RSVP.', hashtags: ['#LionCity', '#Technology'], likes: 9800, comments: [], timestamp: '13 hours ago' },
  { id: 'p12', name: 'Amira Nasser', username: 'amira', avatar: face('photo-1529626455594-4ff0802cfb7e'), verified: true, location: 'Cairo', image: photo('photo-1572252009286-268acec5ca0a'), aspect: '4:5', caption: 'We left the street in the mix.', hashtags: ['#CairoStreets'], likes: 19880, comments: [], timestamp: '14 hours ago' },
  { id: 'p13', name: 'Owen Blake', username: 'owen', avatar: face('photo-1492562080023-ab3db95bfbce'), verified: false, location: 'Sydney', image: photo('photo-1506973035872-a4ec16b8e8d9'), aspect: '16:9', caption: 'Wrapped before the wind changed its mind.', hashtags: ['#Sydney'], likes: 11200, comments: [], timestamp: '15 hours ago' },
  { id: 'p14', name: 'Ines Berg', username: 'ines', avatar: face('photo-1531123897727-8f129e1688ce'), verified: true, location: 'Berlin', image: photo('photo-1467269204594-9661b134dd2b'), aspect: '1:1', caption: 'The numbers are public. The argument can be shorter.', hashtags: ['#Berlin', '#ClimateAction'], likes: 11120, comments: [], timestamp: '16 hours ago' },
  { id: 'p15', name: 'Diego Vargas', username: 'diego', avatar: face('photo-1547425260-76bcadfb4f2c'), verified: false, location: 'Mexico City', image: photo('photo-1518655048521-f130df041f66'), aspect: '4:5', caption: 'Ship the version that embarrasses you a little.', hashtags: ['#MexicoFood', '#Innovation'], likes: 7340, comments: [], timestamp: '18 hours ago' },
  { id: 'p16', name: 'Leela Iyer', username: 'leela', avatar: face('photo-1544005313-94ddf0286df2'), verified: true, location: 'New Delhi', image: photo('photo-1524492412937-b28074a5d7da'), aspect: '1:1', caption: 'Read the riverfront note before you quote it.', hashtags: ['#Delhi'], likes: 15660, comments: [], timestamp: '20 hours ago' },
];

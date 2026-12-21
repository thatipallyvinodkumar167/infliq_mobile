export type VerifiedVoicePost = {
  id: string;
  name: string;
  username: string;
  avatar: string;
  category: 'celebrity' | 'entrepreneur' | 'politician' | 'business';
  text: string;
  image?: string;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  timestamp: string;
  likes: number;
  comments: number;
};

const face = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=200&h=200&q=80`;

export const MOCK_VERIFIED_VOICE: VerifiedVoicePost[] = [
  { id: 'vv1', name: 'Aanya Rao', username: 'aanya', avatar: face('photo-1494790108377-be9c29b29330'), category: 'entrepreneur', text: 'Hyderabad’s new product studio opens tonight. Building in public, with the city.', image: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80', city: 'Hyderabad', country: 'India', latitude: 17.385, longitude: 78.4867, timestamp: '2h', likes: 18420, comments: 640 },
  { id: 'vv2', name: 'Kabir Mehta', username: 'kabir', avatar: face('photo-1500648767791-00dcc994a43e'), category: 'celebrity', text: 'Mumbai, you still feel like a film set at golden hour.', image: 'https://images.unsplash.com/photo-1529253355930-ddbe423a2ac7?auto=format&fit=crop&w=1200&q=80', city: 'Mumbai', country: 'India', latitude: 19.076, longitude: 72.8777, timestamp: '4h', likes: 90211, comments: 2104 },
  { id: 'vv3', name: 'Leela Iyer', username: 'leela', avatar: face('photo-1544005313-94ddf0286df2'), category: 'politician', text: 'Delhi’s riverfront plan goes to public comment this week. Read it before you react.', city: 'New Delhi', country: 'India', latitude: 28.6139, longitude: 77.209, timestamp: '6h', likes: 12004, comments: 980 },
  { id: 'vv4', name: 'Omar Haddad', username: 'omar', avatar: face('photo-1507003211169-0a1dd7228f2d'), category: 'business', text: 'Dubai Design Week: three brands, one materials lab, zero waste samples.', image: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1200&q=80', city: 'Dubai', country: 'UAE', latitude: 25.2048, longitude: 55.2708, timestamp: '3h', likes: 22110, comments: 430 },
  { id: 'vv5', name: 'Priya Shah', username: 'priya', avatar: face('photo-1438761681033-6461ffad8d80'), category: 'entrepreneur', text: 'London office hours are open. Bring a prototype, not a pitch deck.', image: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=1200&q=80', city: 'London', country: 'UK', latitude: 51.5074, longitude: -0.1278, timestamp: '1h', likes: 15660, comments: 512 },
  { id: 'vv6', name: 'Jonah Ellis', username: 'jonah', avatar: face('photo-1506794778202-cad84cf45f1d'), category: 'celebrity', text: 'New York, one take, no second angle. The city did the lighting.', image: 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&w=1200&q=80', city: 'New York', country: 'USA', latitude: 40.7128, longitude: -74.006, timestamp: '5h', likes: 140220, comments: 4300 },
  { id: 'vv7', name: 'Maya Chen', username: 'maya', avatar: face('photo-1534528741775-53994a69daeb'), category: 'business', text: 'Los Angeles studio day. The edit is longer than the shoot, as usual.', image: 'https://images.unsplash.com/photo-1515895309288-a3815ab7cf81?auto=format&fit=crop&w=1200&q=80', city: 'Los Angeles', country: 'USA', latitude: 34.0522, longitude: -118.2437, timestamp: '8h', likes: 64012, comments: 1208 },
  { id: 'vv8', name: 'Ethan Lim', username: 'ethan', avatar: face('photo-1472099645785-5658abf4ff4e'), category: 'entrepreneur', text: 'Singapore’s night market for hardware starts Friday. Bring a board that boots.', city: 'Singapore', country: 'Singapore', latitude: 1.3521, longitude: 103.8198, timestamp: '7h', likes: 9800, comments: 266 },
  { id: 'vv9', name: 'Hana Sato', username: 'hana', avatar: face('photo-1524504388940-b1c1722653e1'), category: 'celebrity', text: 'Tokyo after rain. The street looked finished before we filmed it.', image: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=1200&q=80', city: 'Tokyo', country: 'Japan', latitude: 35.6762, longitude: 139.6503, timestamp: '9h', likes: 210440, comments: 5601 },
  { id: 'vv10', name: 'Lucas Meyer', username: 'lucas', avatar: face('photo-1463453091185-61582044d556'), category: 'business', text: 'Paris showroom is quiet on purpose. The clothes should be the loud part.', image: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1200&q=80', city: 'Paris', country: 'France', latitude: 48.8566, longitude: 2.3522, timestamp: '11h', likes: 33410, comments: 702 },
  { id: 'vv11', name: 'Sofia Almeida', username: 'sofia', avatar: face('photo-1487412720507-e7ab37603c6f'), category: 'politician', text: 'São Paulo transit vote is tomorrow. The maps are public. Use them.', city: 'São Paulo', country: 'Brazil', latitude: -23.5558, longitude: -46.6396, timestamp: '12h', likes: 8700, comments: 1540 },
  { id: 'vv12', name: 'Noah Kim', username: 'noah', avatar: face('photo-1507591064344-4c6ce005b128'), category: 'entrepreneur', text: 'Seoul founders’ breakfast: no slides, only working demos.', city: 'Seoul', country: 'South Korea', latitude: 37.5665, longitude: 126.978, timestamp: '3h', likes: 14220, comments: 388 },
  { id: 'vv13', name: 'Amira Nasser', username: 'amira', avatar: face('photo-1529626455594-4ff0802cfb7e'), category: 'celebrity', text: 'Cairo at dusk. We kept the street sound in the final cut.', image: 'https://images.unsplash.com/photo-1572252009286-268acec5ca0a?auto=format&fit=crop&w=1200&q=80', city: 'Cairo', country: 'Egypt', latitude: 30.0444, longitude: 31.2357, timestamp: '14h', likes: 27650, comments: 910 },
  { id: 'vv14', name: 'Owen Blake', username: 'owen', avatar: face('photo-1492562080023-ab3db95bfbce'), category: 'business', text: 'Sydney harbour shoot wrapped before the wind did.', image: 'https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?auto=format&fit=crop&w=1200&q=80', city: 'Sydney', country: 'Australia', latitude: -33.8688, longitude: 151.2093, timestamp: '16h', likes: 19880, comments: 455 },
  { id: 'vv15', name: 'Ines Berg', username: 'ines', avatar: face('photo-1531123897727-8f129e1688ce'), category: 'politician', text: 'Berlin energy debate is live. The numbers are in the thread.', city: 'Berlin', country: 'Germany', latitude: 52.52, longitude: 13.405, timestamp: '5h', likes: 11120, comments: 760 },
  { id: 'vv16', name: 'Diego Vargas', username: 'diego', avatar: face('photo-1547425260-76bcadfb4f2c'), category: 'entrepreneur', text: 'Mexico City builders’ night. Shipping is the only introduction.', city: 'Mexico City', country: 'Mexico', latitude: 19.4326, longitude: -99.1332, timestamp: '10h', likes: 7340, comments: 290 },
];

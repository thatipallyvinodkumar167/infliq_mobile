import type { ImageSource } from 'expo-image';

export interface GlobeCityMarker {
  id: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
  banner: ImageSource;
  eventIds: string[];
  featuredTitle: string;
  featuredDate: string;
  featuredCategory: string;
}

export interface PreviousEventItem {
  id: string;
  title: string;
  location: string;
  date: string;
  image: ImageSource;
}

export const GLOBE_CITIES: GlobeCityMarker[] = [
  {
    id: 'city-nyc',
    city: 'New York',
    country: 'USA',
    lat: 40.71,
    lon: -74.01,
    banner: require('../assets/figma/home/pulse/card-2232.png'),
    eventIds: ['evt-tech-conf', 'evt-design-atelier'],
    featuredTitle: 'Tech Summit 2026',
    featuredDate: 'May 2, 2026',
    featuredCategory: 'Tech',
  },
  {
    id: 'city-berlin',
    city: 'Berlin',
    country: 'Germany',
    lat: 52.52,
    lon: 13.4,
    banner: require('../assets/figma/home/pulse/card-2233.png'),
    eventIds: ['evt-neon-nights', 'evt-design-atelier'],
    featuredTitle: 'Music Festival 2026',
    featuredDate: 'Feb 9, 2026',
    featuredCategory: 'Music',
  },
  {
    id: 'city-hyd',
    city: 'Hyderabad',
    country: 'India',
    lat: 17.39,
    lon: 78.49,
    banner: require('../assets/figma/home/pulse/card-2234.png'),
    eventIds: ['evt-starlight-trek', 'evt-tech-conf'],
    featuredTitle: 'Starlight Creator Trek',
    featuredDate: 'Apr 20, 2026',
    featuredCategory: 'Outdoor',
  },
  {
    id: 'city-mum',
    city: 'Mumbai',
    country: 'India',
    lat: 19.08,
    lon: 72.88,
    banner: require('../assets/figma/home/pulse/card-2232.png'),
    eventIds: ['evt-neon-nights', 'evt-design-atelier'],
    featuredTitle: 'Mumbai Creator Fest',
    featuredDate: 'May 12, 2026',
    featuredCategory: 'Music',
  },
  {
    id: 'city-dxb',
    city: 'Dubai',
    country: 'UAE',
    lat: 25.2,
    lon: 55.27,
    banner: require('../assets/figma/home/pulse/card-2235.png'),
    eventIds: ['evt-tech-conf', 'evt-design-atelier'],
    featuredTitle: 'Future Horizon Summit',
    featuredDate: 'Jun 04, 2026',
    featuredCategory: 'Tech',
  },
  {
    id: 'city-london',
    city: 'London',
    country: 'UK',
    lat: 51.51,
    lon: -0.13,
    banner: require('../assets/figma/home/pulse/card-2235.png'),
    eventIds: ['evt-design-atelier', 'evt-neon-nights'],
    featuredTitle: 'Design Systems Atelier',
    featuredDate: 'Feb 14, 2026',
    featuredCategory: 'Design',
  },
  {
    id: 'city-paris',
    city: 'Paris',
    country: 'France',
    lat: 48.86,
    lon: 2.35,
    banner: require('../assets/figma/home/pulse/card-2236.png'),
    eventIds: ['evt-design-atelier', 'evt-starlight-trek'],
    featuredTitle: 'Art & Culture Expo 2026',
    featuredDate: 'Mar 18, 2026',
    featuredCategory: 'Culture',
  },
  {
    id: 'city-sg',
    city: 'Singapore',
    country: 'Singapore',
    lat: 1.35,
    lon: 103.82,
    banner: require('../assets/figma/home/pulse/card-2230.png'),
    eventIds: ['evt-tech-conf', 'evt-neon-nights'],
    featuredTitle: 'Global Creator Mixer',
    featuredDate: 'Jan 31, 2026',
    featuredCategory: 'Community',
  },
  {
    id: 'city-tokyo',
    city: 'Tokyo',
    country: 'Japan',
    lat: 35.68,
    lon: 139.69,
    banner: require('../assets/figma/home/pulse/card-2231.png'),
    eventIds: ['evt-starlight-trek', 'evt-neon-nights'],
    featuredTitle: 'Neon Nights Tokyo',
    featuredDate: 'Mar 23, 2026',
    featuredCategory: 'Music',
  },
  {
    id: 'city-sp',
    city: 'São Paulo',
    country: 'Brazil',
    lat: -23.55,
    lon: -46.63,
    banner: require('../assets/figma/home/pulse/card-2233.png'),
    eventIds: ['evt-design-atelier', 'evt-starlight-trek'],
    featuredTitle: 'Art & Culture Expo',
    featuredDate: 'Aug 5, 2026',
    featuredCategory: 'Culture',
  },
];

export const PREVIOUS_EVENTS: PreviousEventItem[] = [
  {
    id: 'prev-1',
    title: 'Infliq Design Week',
    location: 'San Francisco, USA',
    date: 'Nov 14, 2025',
    image: require('../assets/figma/home/pulse/card-2232.png'),
  },
  {
    id: 'prev-2',
    title: 'Creator Soundscape Live',
    location: 'London, UK',
    date: 'Oct 22, 2025',
    image: require('../assets/figma/home/pulse/card-2233.png'),
  },
  {
    id: 'prev-3',
    title: 'Hyderabad Tech & Art',
    location: 'Hyderabad, India',
    date: 'Sep 18, 2025',
    image: require('../assets/figma/home/pulse/card-2234.png'),
  },
  {
    id: 'prev-4',
    title: 'Tokyo Visual Summit',
    location: 'Tokyo, Japan',
    date: 'Aug 09, 2025',
    image: require('../assets/figma/home/pulse/card-2235.png'),
  },
];

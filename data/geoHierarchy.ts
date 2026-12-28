import type { ImageSource } from 'expo-image';

export type GeoLevel = 'world' | 'continent' | 'country' | 'city';

export interface GeoCityEvent {
  id: string;
  eventId: string;
  title: string;
  category: string;
  date: string;
  time: string;
  venue: string;
  price: string;
  area: string;
  latOffset: number;
  lonOffset: number;
  image: ImageSource;
}

export interface GeoCity {
  id: string;
  name: string;
  countryId: string;
  continentId: string;
  lat: number;
  lon: number;
  landmarks: { name: string; dx: number; dy: number }[];
  banner: ImageSource;
  events: GeoCityEvent[];
}

export interface GeoCountry {
  id: string;
  name: string;
  continentId: string;
  lat: number;
  lon: number;
  boundary: [number, number][];
}

export interface GeoContinent {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

const IMG_1 = require('../assets/figma/home/pulse/card-2232.png');
const IMG_2 = require('../assets/figma/home/pulse/card-2233.png');
const IMG_3 = require('../assets/figma/home/pulse/card-2234.png');
const IMG_4 = require('../assets/figma/home/pulse/card-2235.png');
const IMG_5 = require('../assets/figma/home/pulse/card-2236.png');
const IMG_6 = require('../assets/figma/home/pulse/card-2230.png');

export const GEO_CONTINENTS: GeoContinent[] = [
  { id: 'asia', name: 'Asia', lat: 26, lon: 92 },
  { id: 'europe', name: 'Europe', lat: 49, lon: 10 },
  { id: 'africa', name: 'Africa', lat: 4, lon: 20 },
  { id: 'na', name: 'North America', lat: 40, lon: -96 },
  { id: 'sa', name: 'South America', lat: -15, lon: -58 },
  { id: 'oceania', name: 'Australia/Oceania', lat: -25, lon: 138 },
  { id: 'antarctica', name: 'Antarctica', lat: -76, lon: 0 },
];

export const GEO_COUNTRIES: GeoCountry[] = [
  // Asia
  {
    id: 'india',
    name: 'India',
    continentId: 'asia',
    lat: 21.0,
    lon: 78.9,
    boundary: [
      [35, 74], [34, 79], [30, 81], [27, 88], [28, 96], [24, 94],
      [22, 88], [16, 81], [8, 77.5], [15, 74], [21, 72], [23, 68.5], [30, 74],
    ],
  },
  {
    id: 'japan',
    name: 'Japan',
    continentId: 'asia',
    lat: 36.2,
    lon: 138.2,
    boundary: [[44, 144], [40, 142], [35, 139], [32, 131], [35, 132], [40, 140]],
  },
  {
    id: 'singapore',
    name: 'Singapore',
    continentId: 'asia',
    lat: 1.35,
    lon: 103.82,
    boundary: [[1.47, 103.6], [1.47, 104.05], [1.22, 104.05], [1.22, 103.6]],
  },
  {
    id: 'uae',
    name: 'UAE',
    continentId: 'asia',
    lat: 24.4,
    lon: 54.6,
    boundary: [[26, 56], [24, 56], [22.6, 55], [24, 51.6], [25.3, 55.3]],
  },
  {
    id: 'china',
    name: 'China',
    continentId: 'asia',
    lat: 35.8,
    lon: 104.2,
    boundary: [[50, 120], [42, 124], [31, 122], [22, 114], [22, 100], [35, 76], [46, 88]],
  },
  {
    id: 'south-korea',
    name: 'South Korea',
    continentId: 'asia',
    lat: 36.5,
    lon: 127.8,
    boundary: [[38.5, 126], [38.2, 129], [35, 129], [34.5, 126]],
  },
  {
    id: 'thailand',
    name: 'Thailand',
    continentId: 'asia',
    lat: 15.8,
    lon: 100.9,
    boundary: [[20, 99], [18, 104], [12, 103], [8, 99], [14, 98]],
  },
  // Europe
  {
    id: 'uk',
    name: 'United Kingdom',
    continentId: 'europe',
    lat: 53.0,
    lon: -1.5,
    boundary: [[58.6, -5], [57, -2], [51, 1.4], [50, -5], [54, -4.5]],
  },
  {
    id: 'france',
    name: 'France',
    continentId: 'europe',
    lat: 46.6,
    lon: 2.2,
    boundary: [[51, 2.5], [49, 8], [43, 7.5], [42.5, -1.5], [48.5, -4.5]],
  },
  {
    id: 'germany',
    name: 'Germany',
    continentId: 'europe',
    lat: 51.1,
    lon: 10.4,
    boundary: [[55, 8.5], [54, 14], [47.5, 13], [47.6, 7.5], [51, 6]],
  },
  {
    id: 'italy',
    name: 'Italy',
    continentId: 'europe',
    lat: 42.8,
    lon: 12.6,
    boundary: [[46.5, 8], [46, 13.5], [40, 18], [38, 15.5], [44, 9]],
  },
  {
    id: 'spain',
    name: 'Spain',
    continentId: 'europe',
    lat: 40.4,
    lon: -3.7,
    boundary: [[43.5, -9], [43, 3], [37, -1], [36, -6]],
  },
  // North America
  {
    id: 'usa',
    name: 'United States',
    continentId: 'na',
    lat: 39.5,
    lon: -98.3,
    boundary: [[49, -124], [49, -67], [25, -80], [29, -97], [32, -117], [38, -123]],
  },
  {
    id: 'canada',
    name: 'Canada',
    continentId: 'na',
    lat: 56.1,
    lon: -106.3,
    boundary: [[70, -140], [68, -80], [50, -58], [45, -75], [49, -125]],
  },
  {
    id: 'mexico',
    name: 'Mexico',
    continentId: 'na',
    lat: 23.6,
    lon: -102.5,
    boundary: [[32, -117], [29, -97], [20, -87], [15, -93], [22, -106]],
  },
  // South America
  {
    id: 'brazil',
    name: 'Brazil',
    continentId: 'sa',
    lat: -14.2,
    lon: -51.9,
    boundary: [[4, -60], [0, -50], [-8, -35], [-24, -46], [-32, -53], [-16, -60], [-5, -70]],
  },
  {
    id: 'argentina',
    name: 'Argentina',
    continentId: 'sa',
    lat: -34.6,
    lon: -63.6,
    boundary: [[-22, -65], [-28, -56], [-38, -57], [-54, -68], [-40, -72]],
  },
  {
    id: 'colombia',
    name: 'Colombia',
    continentId: 'sa',
    lat: 4.6,
    lon: -74.3,
    boundary: [[11, -74], [8, -68], [0, -70], [2, -78]],
  },
  // Africa
  {
    id: 'south-africa',
    name: 'South Africa',
    continentId: 'africa',
    lat: -29.0,
    lon: 24.0,
    boundary: [[-22, 20], [-24, 32], [-34, 26], [-34, 18]],
  },
  {
    id: 'egypt',
    name: 'Egypt',
    continentId: 'africa',
    lat: 26.8,
    lon: 30.8,
    boundary: [[31.5, 25], [31, 34], [22, 36], [22, 25]],
  },
  {
    id: 'kenya',
    name: 'Kenya',
    continentId: 'africa',
    lat: -0.02,
    lon: 37.9,
    boundary: [[4, 34], [4, 41], [-4, 40], [-2, 34]],
  },
  {
    id: 'nigeria',
    name: 'Nigeria',
    continentId: 'africa',
    lat: 9.08,
    lon: 8.68,
    boundary: [[13, 4], [13, 14], [4, 9], [6, 3]],
  },
  // Australia/Oceania
  {
    id: 'australia',
    name: 'Australia',
    continentId: 'oceania',
    lat: -25.2,
    lon: 133.7,
    boundary: [[-12, 131], [-14, 143], [-24, 152], [-37, 149], [-35, 118], [-22, 114]],
  },
  {
    id: 'new-zealand',
    name: 'New Zealand',
    continentId: 'oceania',
    lat: -40.9,
    lon: 174.8,
    boundary: [[-35, 173], [-38, 178], [-46, 168], [-42, 171]],
  },
  // Antarctica
  {
    id: 'antarctica-hub',
    name: 'Antarctica Research',
    continentId: 'antarctica',
    lat: -77.8,
    lon: 166.7,
    boundary: [[-70, -60], [-72, 20], [-72, 100], [-75, 170], [-75, -140]],
  },
];

function makeCity(
  id: string,
  name: string,
  countryId: string,
  continentId: string,
  lat: number,
  lon: number,
  banner: ImageSource,
  landmarks: { name: string; dx: number; dy: number }[],
  events: GeoCityEvent[],
): GeoCity {
  return { id, name, countryId, continentId, lat, lon, banner, landmarks, events };
}

export const GEO_CITIES: GeoCity[] = [
  // India
  makeCity('hyderabad', 'Hyderabad', 'india', 'asia', 17.39, 78.49, IMG_3, [
    { name: 'HITEC City', dx: -44, dy: -22 },
    { name: 'Hussain Sagar', dx: 18, dy: -18 },
    { name: 'Banjara Hills', dx: -24, dy: 24 },
    { name: 'Gachibowli', dx: 42, dy: 26 },
  ], [
    { id: 'hyd-1', eventId: 'hyd-1', title: 'Hyderabad Tech Conference', category: 'Tech', date: 'May 02, 2026', time: '10:00 AM – 6:00 PM', venue: 'HICC Novotel, HITEC City', price: '₹ 1,499', area: 'HITEC City', latOffset: -0.05, lonOffset: -0.07, image: IMG_6 },
    { id: 'hyd-2', eventId: 'hyd-2', title: 'Deccan Music Festival', category: 'Music', date: 'Feb 09, 2026', time: '6:30 PM – 11:30 PM', venue: 'Gachibowli Stadium', price: '₹ 899', area: 'Gachibowli', latOffset: 0.06, lonOffset: 0.05, image: IMG_2 },
    { id: 'hyd-3', eventId: 'hyd-3', title: 'Banjara Hills Art & Food Expo', category: 'Food & Art', date: 'Feb 14, 2026', time: '2:00 PM – 9:00 PM', venue: 'Kalakriti Gallery, Banjara Hills', price: '₹ 499', area: 'Banjara Hills', latOffset: -0.02, lonOffset: 0.06, image: IMG_4 },
  ]),
  makeCity('mumbai', 'Mumbai', 'india', 'asia', 19.08, 72.88, IMG_1, [
    { name: 'Bandra', dx: -28, dy: -18 },
    { name: 'Colaba', dx: 22, dy: 22 },
  ], [
    { id: 'mum-1', eventId: 'mum-1', title: 'Mumbai Fashion & Music Gala', category: 'Fashion', date: 'Mar 12, 2026', time: '7:00 PM – 11:00 PM', venue: 'Jio World Centre, BKC', price: '₹ 1,999', area: 'Bandra', latOffset: 0.03, lonOffset: -0.04, image: IMG_2 },
    { id: 'mum-2', eventId: 'mum-2', title: 'Kala Ghoda Art & Food Fest', category: 'Art', date: 'Feb 14, 2026', time: '1:00 PM – 8:00 PM', venue: 'Kala Ghoda, Colaba', price: '₹ 599', area: 'Colaba', latOffset: -0.04, lonOffset: 0.04, image: IMG_4 },
  ]),
  makeCity('delhi', 'Delhi', 'india', 'asia', 28.61, 77.21, IMG_5, [
    { name: 'Connaught Place', dx: -24, dy: -16 },
    { name: 'Hauz Khas', dx: 24, dy: 20 },
  ], [
    { id: 'del-1', eventId: 'del-1', title: 'India AI & Creators Summit', category: 'Tech', date: 'May 02, 2026', time: '9:30 AM – 5:30 PM', venue: 'Bharat Mandapam, New Delhi', price: '₹ 1,299', area: 'Pragati Maidan', latOffset: 0.02, lonOffset: 0.03, image: IMG_6 },
  ]),
  makeCity('bengaluru', 'Bengaluru', 'india', 'asia', 12.97, 77.59, IMG_6, [
    { name: 'Indiranagar', dx: 28, dy: -16 },
    { name: 'Koramangala', dx: -24, dy: 20 },
  ], [
    { id: 'blr-1', eventId: 'blr-1', title: 'Bengaluru Startup & Dev Expo', category: 'Startup', date: 'May 02, 2026', time: '10:00 AM – 6:00 PM', venue: 'KTPO Centre, Whitefield', price: '₹ 999', area: 'Whitefield', latOffset: 0.03, lonOffset: 0.04, image: IMG_6 },
  ]),

  // USA
  makeCity('newyork', 'New York', 'usa', 'na', 40.71, -74.01, IMG_1, [
    { name: 'Manhattan', dx: -20, dy: -16 },
    { name: 'Brooklyn', dx: 24, dy: 18 },
  ], [
    { id: 'nyc-1', eventId: 'nyc-1', title: 'NYC Technology Conference', category: 'Tech', date: 'May 02, 2026', time: '9:00 AM – 5:00 PM', venue: 'Javits Center, Manhattan', price: '$ 149', area: 'Manhattan', latOffset: 0.03, lonOffset: -0.02, image: IMG_6 },
    { id: 'nyc-2', eventId: 'nyc-2', title: 'Broadway & Music Festival', category: 'Music', date: 'Feb 14, 2026', time: '6:00 PM – 10:30 PM', venue: 'Times Square Stage, NYC', price: '$ 119', area: 'Times Square', latOffset: -0.03, lonOffset: 0.03, image: IMG_2 },
  ]),
  makeCity('sanfrancisco', 'San Francisco', 'usa', 'na', 37.77, -122.42, IMG_3, [
    { name: 'Golden Gate', dx: -24, dy: -14 },
    { name: 'SoMa', dx: 22, dy: 16 },
  ], [
    { id: 'sf-1', eventId: 'sf-1', title: 'SF Creator & AI Summit', category: 'Tech', date: 'Apr 20, 2026', time: '10:00 AM – 6:00 PM', venue: 'Moscone West, SoMa', price: '$ 179', area: 'SoMa', latOffset: 0.02, lonOffset: 0.03, image: IMG_6 },
  ]),

  // Canada & Mexico
  makeCity('toronto', 'Toronto', 'canada', 'na', 43.65, -79.38, IMG_4, [
    { name: 'Downtown', dx: -18, dy: 12 },
  ], [
    { id: 'tor-1', eventId: 'tor-1', title: 'Toronto Design & Film Week', category: 'Design', date: 'Jun 10, 2026', time: '11:00 AM – 7:00 PM', venue: 'Metro Convention Centre', price: '$ 89', area: 'Downtown', latOffset: 0.02, lonOffset: -0.02, image: IMG_4 },
  ]),
  makeCity('mexicocity', 'Mexico City', 'mexico', 'na', 19.43, -99.13, IMG_5, [
    { name: 'Roma Norte', dx: 20, dy: 12 },
  ], [
    { id: 'mex-1', eventId: 'mex-1', title: 'CDMX Food & Culture Fest', category: 'Food', date: 'Jul 05, 2026', time: '1:00 PM – 9:00 PM', venue: 'Parque México, Roma Norte', price: '$ 45', area: 'Roma Norte', latOffset: 0.02, lonOffset: 0.02, image: IMG_5 },
  ]),

  // Europe
  makeCity('london', 'London', 'uk', 'europe', 51.51, -0.13, IMG_4, [
    { name: 'Westminster', dx: -22, dy: -14 },
    { name: 'Soho', dx: 24, dy: 14 },
  ], [
    { id: 'lon-1', eventId: 'lon-1', title: 'London Fashion Week 2026', category: 'Fashion', date: 'Feb 14, 2026', time: '2:00 PM – 8:00 PM', venue: '180 Strand, Westminster', price: '£ 120', area: 'Westminster', latOffset: 0.02, lonOffset: 0.03, image: IMG_4 },
    { id: 'lon-2', eventId: 'lon-2', title: 'London Live Music Concert', category: 'Music', date: 'Mar 22, 2026', time: '7:00 PM – 11:00 PM', venue: 'O2 Arena, London', price: '£ 95', area: 'Greenwich', latOffset: -0.03, lonOffset: -0.02, image: IMG_2 },
  ]),
  makeCity('paris', 'Paris', 'france', 'europe', 48.86, 2.35, IMG_5, [
    { name: 'Le Marais', dx: 24, dy: -12 },
  ], [
    { id: 'par-1', eventId: 'par-1', title: 'Paris Art & Food Exhibition', category: 'Art', date: 'Apr 20, 2026', time: '11:00 AM – 7:00 PM', venue: 'Grand Palais, Paris', price: '€ 85', area: 'Champs-Élysées', latOffset: 0.02, lonOffset: -0.02, image: IMG_5 },
  ]),
  makeCity('berlin', 'Berlin', 'germany', 'europe', 52.52, 13.4, IMG_2, [
    { name: 'Mitte', dx: -18, dy: 14 },
  ], [
    { id: 'ber-1', eventId: 'ber-1', title: 'Berlin Electronic Music Fest', category: 'Music', date: 'Jul 10, 2026', time: '8:00 PM – 3:00 AM', venue: 'Kraftwerk Berlin, Mitte', price: '€ 75', area: 'Mitte', latOffset: 0.02, lonOffset: 0.02, image: IMG_2 },
  ]),
  makeCity('rome', 'Rome', 'italy', 'europe', 41.9, 12.49, IMG_3, [
    { name: 'Trastevere', dx: -20, dy: 14 },
  ], [
    { id: 'rom-1', eventId: 'rom-1', title: 'Rome Culinary & Design Expo', category: 'Food', date: 'May 18, 2026', time: '12:00 PM – 8:00 PM', venue: 'Palazzo Esposizioni, Rome', price: '€ 65', area: 'Centro', latOffset: 0.02, lonOffset: 0.02, image: IMG_4 },
  ]),
  makeCity('madrid', 'Madrid', 'spain', 'europe', 40.42, -3.7, IMG_1, [
    { name: 'Gran Vía', dx: 20, dy: -12 },
  ], [
    { id: 'mad-1', eventId: 'mad-1', title: 'Madrid Summer Sounds', category: 'Music', date: 'Jun 21, 2026', time: '6:00 PM – 11:30 PM', venue: 'WiZink Center, Madrid', price: '€ 70', area: 'Salamanca', latOffset: 0.01, lonOffset: 0.02, image: IMG_2 },
  ]),

  // Asia (East / SE / Middle East)
  makeCity('tokyo', 'Tokyo', 'japan', 'asia', 35.68, 139.69, IMG_2, [
    { name: 'Shibuya', dx: -24, dy: 16 },
    { name: 'Shinjuku', dx: 20, dy: -16 },
  ], [
    { id: 'tok-1', eventId: 'tok-1', title: 'Tokyo Anime & Tech Expo', category: 'Tech & Anime', date: 'Feb 09, 2026', time: '10:00 AM – 8:00 PM', venue: 'Tokyo Big Sight, Odaiba', price: '¥ 4,500', area: 'Odaiba', latOffset: -0.02, lonOffset: -0.03, image: IMG_6 },
    { id: 'tok-2', eventId: 'tok-2', title: 'Shibuya Music Festival', category: 'Music', date: 'Mar 28, 2026', time: '6:00 PM – 11:30 PM', venue: 'Shibuya Stream Hall', price: '¥ 5,200', area: 'Shibuya', latOffset: 0.02, lonOffset: 0.03, image: IMG_2 },
  ]),
  makeCity('singapore', 'Singapore', 'singapore', 'asia', 1.35, 103.82, IMG_6, [
    { name: 'Marina Bay', dx: 24, dy: 14 },
  ], [
    { id: 'sg-1', eventId: 'sg-1', title: 'Singapore Startup Conference', category: 'Startup', date: 'May 02, 2026', time: '9:30 AM – 6:00 PM', venue: 'Marina Bay Sands Expo', price: 'S$ 140', area: 'Marina Bay', latOffset: 0.01, lonOffset: 0.02, image: IMG_6 },
    { id: 'sg-2', eventId: 'sg-2', title: 'Hawker Food & Culture Fest', category: 'Food', date: 'Jun 15, 2026', time: '12:00 PM – 9:30 PM', venue: 'Gardens by the Bay', price: 'S$ 35', area: 'Bayfront', latOffset: -0.02, lonOffset: -0.01, image: IMG_4 },
  ]),
  makeCity('dubai', 'Dubai', 'uae', 'asia', 25.2, 55.27, IMG_4, [
    { name: 'Downtown Dubai', dx: -20, dy: -14 },
  ], [
    { id: 'dxb-1', eventId: 'dxb-1', title: 'Dubai Future Tech Summit', category: 'Tech', date: 'Jun 04, 2026', time: '10:00 AM – 6:00 PM', venue: 'Museum of the Future, Dubai', price: 'AED 290', area: 'Trade Centre', latOffset: 0.02, lonOffset: 0.02, image: IMG_6 },
  ]),
  makeCity('seoul', 'Seoul', 'south-korea', 'asia', 37.56, 126.98, IMG_5, [
    { name: 'Gangnam', dx: 20, dy: 14 },
  ], [
    { id: 'seo-1', eventId: 'seo-1', title: 'Seoul K-Culture & Design Fest', category: 'Culture', date: 'Aug 12, 2026', time: '1:00 PM – 9:00 PM', venue: 'DDP Dongdaemun, Seoul', price: '₩ 45,000', area: 'Dongdaemun', latOffset: 0.01, lonOffset: 0.02, image: IMG_5 },
  ]),

  // South America
  makeCity('saopaulo', 'São Paulo', 'brazil', 'sa', -23.55, -46.63, IMG_5, [
    { name: 'Paulista', dx: -18, dy: 14 },
  ], [
    { id: 'sp-1', eventId: 'sp-1', title: 'São Paulo Art & Culture Expo', category: 'Art', date: 'Aug 05, 2026', time: '11:00 AM – 7:00 PM', venue: 'MASP, Avenida Paulista', price: 'R$ 120', area: 'Paulista', latOffset: 0.02, lonOffset: -0.02, image: IMG_5 },
  ]),
  makeCity('buenosaires', 'Buenos Aires', 'argentina', 'sa', -34.6, -58.38, IMG_2, [
    { name: 'Palermo', dx: 20, dy: -12 },
  ], [
    { id: 'ba-1', eventId: 'ba-1', title: 'Buenos Aires Music & Tango', category: 'Music', date: 'Sep 14, 2026', time: '7:00 PM – 11:30 PM', venue: 'Usina del Arte, Buenos Aires', price: '$ 55', area: 'La Boca', latOffset: -0.02, lonOffset: 0.02, image: IMG_2 },
  ]),

  // Africa
  makeCity('capetown', 'Cape Town', 'south-africa', 'africa', -33.92, 18.42, IMG_3, [
    { name: 'V&A Waterfront', dx: 22, dy: -14 },
  ], [
    { id: 'cpt-1', eventId: 'cpt-1', title: 'Cape Town Design & Ocean Fest', category: 'Design', date: 'Oct 10, 2026', time: '10:00 AM – 6:00 PM', venue: 'CTICC, Cape Town', price: 'R 450', area: 'Waterfront', latOffset: 0.02, lonOffset: 0.02, image: IMG_4 },
  ]),
  makeCity('cairo', 'Cairo', 'egypt', 'africa', 30.04, 31.23, IMG_1, [
    { name: 'Zamalek', dx: -18, dy: 14 },
  ], [
    { id: 'cai-1', eventId: 'cai-1', title: 'Cairo Heritage & Art Night', category: 'Culture', date: 'Nov 03, 2026', time: '5:00 PM – 10:00 PM', venue: 'Cairo Opera House, Zamalek', price: '$ 40', area: 'Zamalek', latOffset: 0.01, lonOffset: 0.02, image: IMG_5 },
  ]),
  makeCity('nairobi', 'Nairobi', 'kenya', 'africa', -1.29, 36.82, IMG_6, [
    { name: 'Westlands', dx: 18, dy: -12 },
  ], [
    { id: 'nbo-1', eventId: 'nbo-1', title: 'Africa Tech & Startup Meetup', category: 'Startup', date: 'Jul 24, 2026', time: '9:30 AM – 5:00 PM', venue: 'KICC, Nairobi', price: '$ 35', area: 'Westlands', latOffset: 0.02, lonOffset: 0.02, image: IMG_6 },
  ]),

  // Australia/Oceania
  makeCity('sydney', 'Sydney', 'australia', 'oceania', -33.86, 151.21, IMG_1, [
    { name: 'Darling Harbour', dx: -22, dy: 14 },
  ], [
    { id: 'syd-1', eventId: 'syd-1', title: 'Sydney Harbour Music & Light', category: 'Music', date: 'May 29, 2026', time: '6:00 PM – 11:00 PM', venue: 'Sydney Opera House Forecourt', price: 'A$ 95', area: 'Circular Quay', latOffset: 0.02, lonOffset: 0.02, image: IMG_2 },
  ]),
  makeCity('auckland', 'Auckland', 'new-zealand', 'oceania', -36.85, 174.76, IMG_3, [
    { name: 'Viaduct', dx: 18, dy: -12 },
  ], [
    { id: 'akl-1', eventId: 'akl-1', title: 'Auckland Creators Summit', category: 'Community', date: 'Aug 19, 2026', time: '10:00 AM – 5:30 PM', venue: 'Aotea Centre, Auckland', price: 'NZ$ 80', area: 'CBD', latOffset: 0.01, lonOffset: 0.02, image: IMG_1 },
  ]),

  // Antarctica
  makeCity('mcmurdo', 'McMurdo Station', 'antarctica-hub', 'antarctica', -77.84, 166.68, IMG_3, [
    { name: 'Ross Island', dx: 18, dy: -12 },
  ], [
    { id: 'ant-1', eventId: 'ant-1', title: 'Polar Science & Photo Showcase', category: 'Science', date: 'Dec 12, 2026', time: '12:00 PM – 4:00 PM', venue: 'Ross Island Science Dome', price: 'Free Pass', area: 'Ross Island', latOffset: 0.01, lonOffset: 0.01, image: IMG_3 },
  ]),
];

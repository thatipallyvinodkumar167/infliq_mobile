export type TrendingHashtag = {
  id: string;
  tag: string;
  country: string;
  region: string;
  rank: number;
  posts: number;
  latitude: number;
  longitude: number;
};

export const MOCK_HASHTAGS: TrendingHashtag[] = [
  { id: 'h1', tag: '#Hyderabad', country: 'India', region: 'Telangana', rank: 1, posts: 2400000, latitude: 17.385, longitude: 78.4867 },
  { id: 'h2', tag: '#IndianStartups', country: 'India', region: 'National', rank: 2, posts: 980000, latitude: 12.9716, longitude: 77.5946 },
  { id: 'h3', tag: '#MumbaiRains', country: 'India', region: 'Maharashtra', rank: 3, posts: 760000, latitude: 19.076, longitude: 72.8777 },
  { id: 'h4', tag: '#DelhiMetro', country: 'India', region: 'Delhi', rank: 4, posts: 540000, latitude: 28.6139, longitude: 77.209 },
  { id: 'h5', tag: '#Technology', country: 'USA', region: 'California', rank: 1, posts: 5100000, latitude: 37.7749, longitude: -122.4194 },
  { id: 'h6', tag: '#GlobalBusiness', country: 'USA', region: 'New York', rank: 2, posts: 1880000, latitude: 40.7128, longitude: -74.006 },
  { id: 'h7', tag: '#FashionWeek', country: 'France', region: 'Paris', rank: 1, posts: 3200000, latitude: 48.8566, longitude: 2.3522 },
  { id: 'h8', tag: '#ClimateAction', country: 'Kenya', region: 'Nairobi', rank: 1, posts: 890000, latitude: -1.2921, longitude: 36.8219 },
  { id: 'h9', tag: '#Football', country: 'England', region: 'London', rank: 1, posts: 6400000, latitude: 51.5074, longitude: -0.1278 },
  { id: 'h10', tag: '#Innovation', country: 'Israel', region: 'Tel Aviv', rank: 1, posts: 410000, latitude: 32.0853, longitude: 34.7818 },
  { id: 'h11', tag: '#TokyoNights', country: 'Japan', region: 'Tokyo', rank: 1, posts: 1500000, latitude: 35.6762, longitude: 139.6503 },
  { id: 'h12', tag: '#KPopComeback', country: 'South Korea', region: 'Seoul', rank: 2, posts: 2700000, latitude: 37.5665, longitude: 126.978 },
  { id: 'h13', tag: '#DesertArchitecture', country: 'UAE', region: 'Dubai', rank: 3, posts: 220000, latitude: 25.2048, longitude: 55.2708 },
  { id: 'h14', tag: '#LionCity', country: 'Singapore', region: 'Central', rank: 1, posts: 640000, latitude: 1.3521, longitude: 103.8198 },
  { id: 'h15', tag: '#AussieOpen', country: 'Australia', region: 'Melbourne', rank: 2, posts: 1100000, latitude: -37.8136, longitude: 144.9631 },
  { id: 'h16', tag: '#CapeTownLight', country: 'South Africa', region: 'Cape Town', rank: 4, posts: 180000, latitude: -33.9249, longitude: 18.4241 },
  { id: 'h17', tag: '#RioCarnival', country: 'Brazil', region: 'Rio', rank: 1, posts: 2100000, latitude: -22.9068, longitude: -43.1729 },
  { id: 'h18', tag: '#AndesTrail', country: 'Peru', region: 'Cusco', rank: 6, posts: 95000, latitude: -13.5319, longitude: -71.9675 },
  { id: 'h19', tag: '#NordicDesign', country: 'Sweden', region: 'Stockholm', rank: 3, posts: 260000, latitude: 59.3293, longitude: 18.0686 },
  { id: 'h20', tag: '#BerlinTechno', country: 'Germany', region: 'Berlin', rank: 5, posts: 740000, latitude: 52.52, longitude: 13.405 },
  { id: 'h21', tag: '#LagosCreators', country: 'Nigeria', region: 'Lagos', rank: 2, posts: 860000, latitude: 6.5244, longitude: 3.3792 },
  { id: 'h22', tag: '#CairoStreets', country: 'Egypt', region: 'Cairo', rank: 4, posts: 310000, latitude: 30.0444, longitude: 31.2357 },
  { id: 'h23', tag: '#MapleTech', country: 'Canada', region: 'Toronto', rank: 3, posts: 190000, latitude: 43.6532, longitude: -79.3832 },
  { id: 'h24', tag: '#MexicoFood', country: 'Mexico', region: 'Mexico City', rank: 2, posts: 1250000, latitude: 19.4326, longitude: -99.1332 },
  { id: 'h25', tag: '#LisbonLight', country: 'Portugal', region: 'Lisbon', rank: 7, posts: 140000, latitude: 38.7223, longitude: -9.1393 },
  { id: 'h26', tag: '#SeattleCoffee', country: 'USA', region: 'Washington', rank: 8, posts: 210000, latitude: 47.6062, longitude: -122.3321 },
  { id: 'h27', tag: '#BaliSlow', country: 'Indonesia', region: 'Bali', rank: 5, posts: 990000, latitude: -8.4095, longitude: 115.1889 },
];

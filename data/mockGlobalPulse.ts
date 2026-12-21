export type PulseCategory = 'Technology' | 'Business' | 'Sports' | 'Entertainment' | 'Environment' | 'World News';

export type GlobalPulseItem = {
  id: string;
  title: string;
  description: string;
  category: PulseCategory;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  discussions: number;
};

export const PULSE_COLORS: Record<PulseCategory, string> = {
  Technology: '#38BDF8',
  Business: '#F59E0B',
  Sports: '#22C55E',
  Entertainment: '#E879F9',
  Environment: '#34D399',
  'World News': '#FB7185',
};

export const MOCK_GLOBAL_PULSE: GlobalPulseItem[] = [
  { id: 'gp1', title: 'Chip export rules', description: 'Founders and suppliers are arguing over the new licensing window.', category: 'Technology', city: 'Taipei', country: 'Taiwan', latitude: 25.033, longitude: 121.5654, discussions: 48200 },
  { id: 'gp2', title: 'Harbour startup tax', description: 'A proposed levy on late-stage rounds is splitting the waterfront firms.', category: 'Business', city: 'Hong Kong', country: 'China', latitude: 22.3193, longitude: 114.1694, discussions: 22140 },
  { id: 'gp3', title: 'Night derby', description: 'The city is split over a final played under floodlights and transit delays.', category: 'Sports', city: 'Madrid', country: 'Spain', latitude: 40.4168, longitude: -3.7038, discussions: 91000 },
  { id: 'gp4', title: 'Festival lineup leak', description: 'An unfinished poster is moving faster than the official announcement.', category: 'Entertainment', city: 'Austin', country: 'USA', latitude: 30.2672, longitude: -97.7431, discussions: 15600 },
  { id: 'gp5', title: 'Reef heat alert', description: 'Divers are posting water temperatures ahead of the marine agency bulletin.', category: 'Environment', city: 'Cairns', country: 'Australia', latitude: -16.9186, longitude: 145.7781, discussions: 27400 },
  { id: 'gp6', title: 'Border rail pause', description: 'Commuters are tracking which morning services actually left the station.', category: 'World News', city: 'Johannesburg', country: 'South Africa', latitude: -26.2041, longitude: 28.0473, discussions: 19880 },
  { id: 'gp7', title: 'AI lab hours', description: 'Universities are debating overnight GPU access for student teams.', category: 'Technology', city: 'Toronto', country: 'Canada', latitude: 43.6532, longitude: -79.3832, discussions: 13220 },
  { id: 'gp8', title: 'Market open nerves', description: 'Traders are circling a rates rumor that has not been confirmed.', category: 'Business', city: 'Frankfurt', country: 'Germany', latitude: 50.1109, longitude: 8.6821, discussions: 30550 },
  { id: 'gp9', title: 'Marathon closures', description: 'Neighborhood groups want a shorter road closure along the river.', category: 'Sports', city: 'Chicago', country: 'USA', latitude: 41.8781, longitude: -87.6298, discussions: 8600 },
  { id: 'gp10', title: 'Premiere crowd', description: 'Fans are camping for a film that still has no public runtime.', category: 'Entertainment', city: 'Mumbai', country: 'India', latitude: 19.076, longitude: 72.8777, discussions: 64000 },
  { id: 'gp11', title: 'Smog school plan', description: 'Parents are comparing which districts will move classes indoors.', category: 'Environment', city: 'New Delhi', country: 'India', latitude: 28.6139, longitude: 77.209, discussions: 41020 },
  { id: 'gp12', title: 'Port slowdown', description: 'Containers are sitting an extra day and the grocery thread is growing.', category: 'World News', city: 'Rotterdam', country: 'Netherlands', latitude: 51.9244, longitude: 4.4777, discussions: 9900 },
  { id: 'gp13', title: 'Open-source summit', description: 'Maintainers want travel stipends, sponsors want stage time.', category: 'Technology', city: 'Lisbon', country: 'Portugal', latitude: 38.7223, longitude: -9.1393, discussions: 7400 },
  { id: 'gp14', title: 'Coffee futures', description: 'Cafes are posting new prices before the exchange does.', category: 'Business', city: 'Addis Ababa', country: 'Ethiopia', latitude: 9.032, longitude: 38.7469, discussions: 5100 },
  { id: 'gp15', title: 'Coastal match ban', description: 'High winds may move a final off the beach pitch.', category: 'Sports', city: 'Rio de Janeiro', country: 'Brazil', latitude: -22.9068, longitude: -43.1729, discussions: 22800 },
  { id: 'gp16', title: 'Gallery late opening', description: 'A sold-out show is being debated as access or as spectacle.', category: 'Entertainment', city: 'London', country: 'UK', latitude: 51.5074, longitude: -0.1278, discussions: 6700 },
];

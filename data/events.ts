import type { ImageSource } from 'expo-image';

export interface EventItem {
  id: string;
  title: string;
  category: string;
  month: string;
  day: string;
  dateLabel: string;
  timeLabel: string;
  gatesOpen: string;
  location: string;
  venueAddress: string;
  priceLabel: string;
  priceAmount: number;
  availableTickets: number;
  image: ImageSource;
  stackImages: ImageSource[];
  attendeeAvatars: ImageSource[];
  organizer: {
    name: string;
    role: string;
    verified: boolean;
  };
  about: string;
  highlights: string[];
  thingsToKnow: {
    duration: string;
    languages: string;
    ticketAge: string;
    entryAge: string;
    layout: string;
    seating: string;
    kidFriendly: boolean;
    petsAllowed: boolean;
  };
  terms: string[];
  schedule: { time: string; title: string }[];
}

export const GLOBAL_PULSE_EVENTS: EventItem[] = [
  {
    id: 'evt-starlight-trek',
    title: 'Starlight Creator Trek & Storytelling',
    category: 'Outdoor & Adventure',
    month: 'APR',
    day: '20',
    dateLabel: 'Sun, Apr 20, 2026',
    timeLabel: '5:00 AM – 10:00 AM',
    gatesOpen: 'Gates open at 4 AM',
    location: 'San Francisco, CA',
    venueAddress: 'Woodlands Civic Plaza, San Francisco, CA 94103, USA.',
    priceLabel: '₹ 1,299',
    priceAmount: 1299,
    availableTickets: 24,
    image: require('../assets/figma/home/pulse/card-2232.png'),
    stackImages: [
      require('../assets/figma/home/pulse/card-2233.png'),
      require('../assets/figma/home/pulse/card-2234.png'),
    ],
    attendeeAvatars: [
      require('../assets/figma/home/pulse/avatar-429.png'),
      require('../assets/figma/home/pulse/avatar-431.png'),
    ],
    organizer: {
      name: 'Infliq Outdoor Collective',
      role: 'Verified Creator Host',
      verified: true,
    },
    about:
      'Weekend creator trek, outdoor storytelling circle, and scenic trail showcase. Connect with photographers, filmmakers, and storytellers under the early morning sky before sunrise.',
    highlights: [
      'Guided sunrise ridge hike with pro creators',
      'Live acoustic & storytelling circle at the summit',
      'Complimentary artisan coffee & trail breakfast',
      'Instant RAW & mobile preset pack included',
    ],
    thingsToKnow: {
      duration: 'Duration 5 Hours',
      languages: 'Event will be in Hindi, English',
      ticketAge: 'Ticket needed for ages 8 above',
      entryAge: 'Entry allowed for ages 8 and above',
      layout: 'Layout Outdoor',
      seating: 'Seating arrangement standing',
      kidFriendly: true,
      petsAllowed: false,
    },
    terms: [
      'Tickets are non-refundable within 24 hours of event start.',
      'Carry a valid government ID and comfortable hiking footwear.',
      'Event may be rescheduled in case of severe weather.',
      'Photography & creator reels may be featured on Infliq Global Pulse.',
    ],
    schedule: [
      { time: '04:00 AM', title: 'Gates Open & Check-in at Woodlands Civic Plaza' },
      { time: '05:00 AM', title: 'Guided Starlight Ascent & Trail Briefing' },
      { time: '06:45 AM', title: 'Sunrise Golden Hour Creator Showcase' },
      { time: '08:15 AM', title: 'Storytelling Circle & Breakfast Mixer' },
      { time: '10:00 AM', title: 'Wrap-up & Group Descent' },
    ],
  },
  {
    id: 'evt-tech-conf',
    title: 'Tech Conference 2026',
    category: 'Technology & AI',
    month: 'MAY',
    day: '02',
    dateLabel: 'Sat, May 02, 2026',
    timeLabel: '10:00 AM – 6:00 PM',
    gatesOpen: 'Gates open at 9 AM',
    location: 'Downtown Innovation Hub',
    venueAddress: 'Pier 27 Innovation Pavilion, Embarcadero, San Francisco, CA.',
    priceLabel: '₹ 2,499',
    priceAmount: 2499,
    availableTickets: 42,
    image: require('../assets/figma/home/pulse/card-2236.png'),
    stackImages: [
      require('../assets/figma/home/pulse/card-2227.png'),
      require('../assets/figma/home/pulse/card-2228.png'),
    ],
    attendeeAvatars: [
      require('../assets/figma/home/pulse/avatar-436.png'),
      require('../assets/figma/home/pulse/avatar-437.png'),
    ],
    organizer: {
      name: 'Infliq Labs & Builders',
      role: 'Official Summit Partner',
      verified: true,
    },
    about:
      'A full-day summit bringing together mobile engineers, AI researchers, and product designers to demo next-generation spatial, real-time, and creator tools.',
    highlights: [
      '12+ keynote talks & live product teardowns',
      'Hands-on AI & React Native workshop zone',
      'Founder speed-networking & demo booths',
      'All-day gourmet lunch & espresso bar',
    ],
    thingsToKnow: {
      duration: 'Duration 8 Hours',
      languages: 'Event will be in English',
      ticketAge: 'Ticket needed for ages 16 above',
      entryAge: 'Entry allowed for ages 16 and above',
      layout: 'Layout Indoor Main Stage',
      seating: 'Seating arrangement theater & lounge',
      kidFriendly: false,
      petsAllowed: false,
    },
    terms: [
      'Badge pickup requires QR code confirmation at reception.',
      'No unauthorized commercial recording during closed workshops.',
      'Transfers allowed up to 12 hours before doors open.',
    ],
    schedule: [
      { time: '09:00 AM', title: 'Registration & Coffee Networking' },
      { time: '10:00 AM', title: 'Opening Keynote: Real-Time Social Future' },
      { time: '01:00 PM', title: 'Lunch & Creator Tech Expo' },
      { time: '03:00 PM', title: 'AI Design Systems Deep Dive' },
      { time: '06:00 PM', title: 'Closing Mixer' },
    ],
  },
  {
    id: 'evt-neon-nights',
    title: 'Neon Soundscape Live',
    category: 'Music & Culture',
    month: 'MAR',
    day: '18',
    dateLabel: 'Wed, Mar 18, 2026',
    timeLabel: '7:00 PM – 11:30 PM',
    gatesOpen: 'Gates open at 6 PM',
    location: 'SoMa Rooftop Arena',
    venueAddress: '450 Townsend St Rooftop, San Francisco, CA 94107, USA.',
    priceLabel: '₹ 1,799',
    priceAmount: 1799,
    availableTickets: 15,
    image: require('../assets/figma/home/pulse/card-2229.png'),
    stackImages: [
      require('../assets/figma/home/pulse/card-2230.png'),
      require('../assets/figma/home/pulse/card-2231.png'),
    ],
    attendeeAvatars: [
      require('../assets/figma/home/pulse/avatar-428.png'),
      require('../assets/figma/home/pulse/avatar-430.png'),
    ],
    organizer: {
      name: 'Pulse Audio Collective',
      role: 'Curated Music Experience',
      verified: true,
    },
    about:
      'An immersive open-air electronic & indie live set paired with projection-mapped visuals, skyline views, and interactive creator light installations.',
    highlights: [
      '360° spatial audio & projection-mapped stage',
      '3 headline indie-electronic live acts',
      'VIP skyline deck & zero-proof craft bar',
    ],
    thingsToKnow: {
      duration: 'Duration 4.5 Hours',
      languages: 'Event will be in English, Hindi',
      ticketAge: 'Ticket needed for ages 18 above',
      entryAge: 'Entry allowed for ages 18 and above',
      layout: 'Layout Rooftop Open-Air',
      seating: 'Seating arrangement standing & VIP pods',
      kidFriendly: false,
      petsAllowed: false,
    },
    terms: [
      'Valid 18+ photo ID mandatory at entry.',
      'Re-entry is not permitted after 9:00 PM.',
      'Professional flash photography is restricted near stage.',
    ],
    schedule: [
      { time: '06:00 PM', title: 'Doors Open & Rooftop Sunset Warmup' },
      { time: '07:30 PM', title: 'Opening Live Synth Set' },
      { time: '09:00 PM', title: 'Headliner: Neon Soundscape AV Show' },
      { time: '11:30 PM', title: 'Encore & Closing' },
    ],
  },
  {
    id: 'evt-design-atelier',
    title: 'Design Systems & Motion Atelier',
    category: 'Design & Craft',
    month: 'FEB',
    day: '14',
    dateLabel: 'Sat, Feb 14, 2026',
    timeLabel: '2:00 PM – 6:30 PM',
    gatesOpen: 'Gates open at 1:30 PM',
    location: 'Mission Design Loft',
    venueAddress: '780 Valencia St, Studio 4B, San Francisco, CA 94110.',
    priceLabel: '₹ 999',
    priceAmount: 999,
    availableTickets: 18,
    image: require('../assets/figma/home/pulse/card-2224.png'),
    stackImages: [
      require('../assets/figma/home/pulse/card-2225.png'),
      require('../assets/figma/home/pulse/card-2226.png'),
    ],
    attendeeAvatars: [
      require('../assets/figma/home/pulse/avatar-432.png'),
      require('../assets/figma/home/pulse/avatar-434.png'),
    ],
    organizer: {
      name: 'Studio Infliq',
      role: 'Design Community Host',
      verified: true,
    },
    about:
      'An intimate afternoon workshop on crafting expressive mobile micro-interactions, 3D card physics, and multi-theme design tokens from Figma to production.',
    highlights: [
      'Live Figma-to-React-Native motion breakdown',
      'Portfolio & component library critique session',
      'Take-home Figma token kit & refreshments',
    ],
    thingsToKnow: {
      duration: 'Duration 4.5 Hours',
      languages: 'Event will be in English',
      ticketAge: 'Ticket needed for all attendees',
      entryAge: 'Entry allowed for ages 14 and above',
      layout: 'Layout Indoor Studio',
      seating: 'Seating arrangement studio tables',
      kidFriendly: true,
      petsAllowed: true,
    },
    terms: [
      'Bring a laptop if you wish to follow along hands-on.',
      'Full refund available up to 48 hours prior.',
    ],
    schedule: [
      { time: '01:30 PM', title: 'Check-in & Espresso Bar' },
      { time: '02:00 PM', title: 'Token Architecture & Multi-Theme Setup' },
      { time: '04:00 PM', title: '3D Card Physics & Micro-Interactions Lab' },
      { time: '05:45 PM', title: 'Open Critique & Community Showcase' },
    ],
  },
];

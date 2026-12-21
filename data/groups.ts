import { 
  Lightbulb, 
  Brain, 
  TrendingUp, 
  Database, 
  Box, 
  Video, 
  Cube, 
  Atom, 
  Link, 
  Shield, 
  Satellite, 
  Rocket, 
  Plane, 
  Bot, 
  Cloud, 
  Settings, 
  Code, 
  CreditCard, 
  TrendingUp as TrendingUpIcon, 
  Briefcase, 
  Megaphone, 
  ShoppingBag, 
  Wallet, 
  BookOpen, 
  Terminal, 
  Palette, 
  Heart, 
  Activity, 
  Leaf, 
  Globe, 
  Camera, 
  Film, 
  Dumbbell, 
  MapPin, 
  Book 
} from 'lucide-react-native';

export interface Group {
  id: string;
  name: string;
  icon: any; // Lucide icon component
  members: number;
  description?: string;
}

// Generate random member count between 1K and 500K
const randomMembers = () => {
  const min = 1000;
  const max = 500000;
  const num = Math.floor(Math.random() * (max - min + 1)) + min;
  if (num >= 1000000) {
    return `${(num / 1000000).toFixed(1)}M`;
  } else if (num >= 1000) {
    return `${(num / 1000).toFixed(1)}K`;
  }
  return num.toString();
};

export const DEFAULT_GROUPS: Group[] = [
  {
    id: 'startups',
    name: 'Startups & Entrepreneurship',
    icon: Lightbulb,
    members: 125347,
    description: 'Where tomorrow\'s unicorns are born'
  },
  {
    id: 'ai',
    name: 'Artificial Intelligence',
    icon: Brain,
    members: 89234,
    description: 'Exploring the future of AI'
  },
  {
    id: 'ml',
    name: 'Machine Learning',
    icon: TrendingUp,
    members: 67891,
    description: 'Deep learning and neural networks'
  },
  {
    id: 'data-science',
    name: 'Data Science',
    icon: Database,
    members: 45678,
    description: 'Data analytics and insights'
  },
  {
    id: 'ar',
    name: 'Augmented Reality',
    icon: Box,
    members: 34567,
    description: 'AR experiences and development'
  },
  {
    id: 'vr',
    name: 'Virtual Reality',
    icon: Video,
    members: 28934,
    description: 'Immersive VR worlds'
  },
  {
    id: 'mr',
    name: 'Mixed Reality',
    icon: Cube,
    members: 23456,
    description: 'The future of mixed reality'
  },
  {
    id: 'quantum',
    name: 'Quantum Computing',
    icon: Atom,
    members: 18923,
    description: 'Quantum mechanics and computing'
  },
  {
    id: 'blockchain',
    name: 'Blockchain & Web3',
    icon: Link,
    members: 156789,
    description: 'Decentralized future'
  },
  {
    id: 'cybersecurity',
    name: 'Cybersecurity & Ethical Hacking',
    icon: Shield,
    members: 98765,
    description: 'Security and ethical hacking'
  },
  {
    id: 'satellite',
    name: 'Satellite Networks',
    icon: Satellite,
    members: 43210,
    description: 'Global connectivity through satellites'
  },
  {
    id: 'space',
    name: 'Space Tech & Rockets',
    icon: Rocket,
    members: 87654,
    description: 'Space exploration and rockets'
  },
  {
    id: 'aerospace',
    name: 'Aerospace Engineering',
    icon: Plane,
    members: 65432,
    description: 'Aviation and aerospace innovation'
  },
  {
    id: 'robotics',
    name: 'Robotics & Automation',
    icon: Bot,
    members: 54321,
    description: 'Robots and automation systems'
  },
  {
    id: 'cloud',
    name: 'Cloud Computing',
    icon: Cloud,
    members: 123456,
    description: 'Cloud infrastructure and services'
  },
  {
    id: 'devops',
    name: 'DevOps & Engineering',
    icon: Settings,
    members: 98765,
    description: 'DevOps practices and tools'
  },
  {
    id: 'developers',
    name: 'Software Developers',
    icon: Code,
    members: 234567,
    description: 'Coding and software development'
  },
  {
    id: 'fintech',
    name: 'Fintech & Digital Payments',
    icon: CreditCard,
    members: 145678,
    description: 'Financial technology innovation'
  },
  {
    id: 'investing',
    name: 'Investing & Stock Market',
    icon: TrendingUpIcon,
    members: 198765,
    description: 'Trading and investment strategies'
  },
  {
    id: 'vc',
    name: 'Angel Investing & VCs',
    icon: Briefcase,
    members: 87654,
    description: 'Venture capital and angel investing'
  },
  {
    id: 'business',
    name: 'Business & Marketing',
    icon: Megaphone,
    members: 167890,
    description: 'Business growth and marketing'
  },
  {
    id: 'ecommerce',
    name: 'E-Commerce & D2C Brands',
    icon: ShoppingBag,
    members: 134567,
    description: 'E-commerce and direct-to-consumer'
  },
  {
    id: 'finance',
    name: 'Personal Finance',
    icon: Wallet,
    members: 189234,
    description: 'Personal finance management'
  },
  {
    id: 'students',
    name: 'Students & Learning',
    icon: BookOpen,
    members: 245678,
    description: 'Education and student community'
  },
  {
    id: 'coding',
    name: 'Coding & Programmers Hub',
    icon: Terminal,
    members: 178901,
    description: 'Programming and coding community'
  },
  {
    id: 'design',
    name: 'UI/UX Designers',
    icon: Palette,
    members: 123456,
    description: 'Design and user experience'
  },
  {
    id: 'medical',
    name: 'Medical & Healthcare',
    icon: Heart,
    members: 156789,
    description: 'Healthcare and medical innovation'
  },
  {
    id: 'biotech',
    name: 'Biotech & DNA Science',
    icon: Activity,
    members: 98765,
    description: 'Biotechnology and genetics'
  },
  {
    id: 'energy',
    name: 'Renewable Energy',
    icon: Leaf,
    members: 112345,
    description: 'Clean and renewable energy'
  },
  {
    id: 'climate',
    name: 'Climate Change & Global Green',
    icon: Globe,
    members: 145678,
    description: 'Climate action and sustainability'
  },
  {
    id: 'photography',
    name: 'Photography & Filmmaking',
    icon: Camera,
    members: 134567,
    description: 'Photography and video production'
  },
  {
    id: 'movies',
    name: 'Movies & Entertainment',
    icon: Film,
    members: 198765,
    description: 'Film and entertainment industry'
  },
  {
    id: 'fitness',
    name: 'Fitness & Wellbeing',
    icon: Dumbbell,
    members: 167890,
    description: 'Health, fitness, and wellness'
  },
  {
    id: 'travel',
    name: 'Travel & Exploration',
    icon: MapPin,
    members: 189234,
    description: 'Travel and adventure'
  },
  {
    id: 'books',
    name: 'Books & Literature',
    icon: Book,
    members: 123456,
    description: 'Reading and literature'
  }
];

// Format member count for display
export const formatMemberCount = (count: number): string => {
  if (count >= 1000000) {
    return `${(count / 1000000).toFixed(1)}M`;
  } else if (count >= 1000) {
    return `${(count / 1000).toFixed(1)}K`;
  }
  return count.toString();
};


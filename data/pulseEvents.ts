import type { ImageSource } from 'expo-image';
import { GLOBAL_PULSE_EVENTS } from './events';
import { GEO_CITIES, GEO_COUNTRIES } from './geoHierarchy';

export interface PulseEvent {
  id: string;
  title: string;
  category: string;
  /** Start time in milliseconds. */
  at: number;
  month: string;
  day: string;
  dateLabel: string;
  timeLabel: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
  venue: string;
  price: string;
  about: string;
  host: string | null;
  image: ImageSource | null;
  /** Photo for the globe: a name from globeThumbs or an https address. */
  thumb: string | null;
  going: number;
  seatsLeft: number | null;
  avatars: ImageSource[];
  schedule: { time: string; title: string }[];
  /** True for the built-in examples. They have no record on the server. */
  sample: boolean;
}

export interface PulsePlace {
  key: string;
  name: string;
  lat: number;
  lng: number;
  events: PulseEvent[];
}

const PHOTOS: [string, ImageSource][] = [
  ['c2232', require('../assets/figma/home/pulse/card-2232.png')],
  ['c2224', require('../assets/figma/home/pulse/card-2224.png')],
  ['c2233', require('../assets/figma/home/pulse/card-2233.png')],
  ['c2231', require('../assets/figma/home/pulse/card-2231.png')],
  ['c2235', require('../assets/figma/home/pulse/card-2235.png')],
  ['c2230', require('../assets/figma/home/pulse/card-2230.png')],
  ['c2236', require('../assets/figma/home/pulse/card-2236.png')],
  ['c2226', require('../assets/figma/home/pulse/card-2226.png')],
  ['c2225', require('../assets/figma/home/pulse/card-2225.png')],
  ['c2234', require('../assets/figma/home/pulse/card-2234.png')],
  ['c2228', require('../assets/figma/home/pulse/card-2228.png')],
  ['c2229', require('../assets/figma/home/pulse/card-2229.png')],
  ['c2227', require('../assets/figma/home/pulse/card-2227.png')],
];
const FACES: ImageSource[] = [
  require('../assets/figma/home/pulse/avatar-429.png'),
  require('../assets/figma/home/pulse/avatar-431.png'),
  require('../assets/figma/home/pulse/avatar-434.png'),
  require('../assets/figma/home/pulse/avatar-435.png'),
  require('../assets/figma/home/pulse/avatar-437.png'),
  require('../assets/figma/home/pulse/avatar-439.png'),
  require('../assets/figma/home/pulse/avatar-430.png'),
];

/** More places: city | country | lat | lng | title | category | month-day | time | venue | price */
const MORE = `Los Angeles|United States|34.05|-118.24|Sunset Film Night|Film|6-12|7:00 PM|Grand Park|$ 25
Chicago|United States|41.88|-87.63|Lakeside Jazz Evening|Music|7-18|6:30 PM|Lakefront Stage|$ 40
Miami|United States|25.76|-80.19|Ocean Drive Dance Party|Music|3-27|8:00 PM|South Beach|$ 35
Vancouver|Canada|49.28|-123.12|Mountain Trail Meetup|Outdoor|8-8|8:00 AM|North Shore Trailhead|Free
Anchorage|United States|61.22|-149.9|Northern Lights Photo Walk|Photography|2-20|9:00 PM|Hillside Viewpoint|$ 20
Honolulu|United States|21.31|-157.86|Island Surf and Music Day|Sports|5-22|9:00 AM|Waikiki Beach|$ 30
Havana|Cuba|23.11|-82.37|Salsa on the Seafront|Dance|4-17|7:30 PM|The Malecon|$ 10
Bogota|Colombia|4.71|-74.07|Coffee and Design Market|Food|9-5|10:00 AM|Usaquen Market|$ 8
Lima|Peru|-12.05|-77.04|Coastal Food Festival|Food|10-3|12:00 PM|Miraflores Boardwalk|$ 15
Rio de Janeiro|Brazil|-22.91|-43.17|Samba Street Festival|Music|2-13|5:00 PM|Lapa Arches|R$ 60
Santiago|Chile|-33.45|-70.67|Andes Creators Meetup|Community|11-14|4:00 PM|Parque Forestal|Free
Reykjavik|Iceland|64.15|-21.94|Midnight Sun Concert|Music|6-20|10:00 PM|Harbour Stage|$ 45
Stockholm|Sweden|59.33|18.07|Nordic Design Days|Design|5-14|10:00 AM|Old Town Studio|$ 50
Istanbul|Turkey|41.01|28.98|Bosphorus Food Walk|Food|4-25|11:00 AM|Galata Quay|$ 18
Athens|Greece|37.98|23.73|Open-Air Theatre Night|Art|7-9|8:30 PM|Hillside Theatre|$ 28
Marrakesh|Morocco|31.63|-7.98|Desert Colours Art Fair|Art|3-20|3:00 PM|Medina Courtyard|$ 12
Dakar|Senegal|14.72|-17.47|Atlantic Drum Circle|Music|5-9|6:00 PM|Corniche Park|Free
Lagos|Nigeria|6.52|3.38|Afrobeats Live|Music|8-29|7:00 PM|Lagos Island Arena|$ 22
Addis Ababa|Ethiopia|9.03|38.74|Highland Run|Sports|11-21|7:00 AM|Meskel Square|$ 10
Riyadh|Saudi Arabia|24.71|46.68|Desert Stars Camp|Outdoor|12-4|6:00 PM|Edge of the Desert|$ 55
Almaty|Kazakhstan|43.24|76.89|Mountain Lake Hike|Outdoor|9-12|8:00 AM|Big Almaty Trail|$ 12
Kolkata|India|22.57|88.36|Riverside Book and Food Fair|Culture|1-24|11:00 AM|Riverfront Grounds|₹ 199
Chennai|India|13.08|80.27|Classical Music Evening|Music|12-19|6:00 PM|Marina Hall|₹ 499
Colombo|Sri Lanka|6.93|79.85|Spice Kitchen Workshop|Food|6-6|10:30 AM|Galle Face Green|$ 15
Bangkok|Thailand|13.76|100.5|Night Market Food Trail|Food|3-13|6:30 PM|Riverside Market|$ 16
Bali|Indonesia|-8.65|115.22|Sunrise Yoga Retreat|Wellness|7-25|5:30 AM|Sanur Beach|$ 38
Manila|Philippines|14.6|120.98|City Lights Photo Walk|Photography|10-17|6:00 PM|Intramuros Gate|Free
Shanghai|China|31.23|121.47|Future Makers Expo|Tech|9-19|10:00 AM|Riverside Hall|$ 48
Perth|Australia|-31.95|115.86|Beach Clean and Concert|Community|4-10|3:00 PM|Cottesloe Beach|Free
Suva|Fiji|-18.12|178.45|Pacific Island Music Day|Music|8-15|2:00 PM|Albert Park|$ 14`;

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const proper = (m: string) => m[0] + m.slice(1).toLowerCase();

export function dateParts(at: number) {
  const d = new Date(at);
  const month = MONTHS[d.getMonth()];
  return {
    month,
    day: String(d.getDate()).padStart(2, '0'),
    dateLabel: `${WEEKDAYS[d.getDay()]}, ${proper(month)} ${d.getDate()}, ${d.getFullYear()}`,
  };
}

/** Examples repeat every year, so they are always in the future. */
function nextDate(month: number, day: number, timeLabel: string, now: Date) {
  const t = /(\d+):(\d+)\s*(AM|PM)/i.exec(timeLabel);
  const hour = t ? (Number(t[1]) % 12) + (/PM/i.test(t[3]) ? 12 : 0) : 10;
  const minute = t ? Number(t[2]) : 0;
  const thisYear = new Date(now.getFullYear(), month, day, hour, minute);
  return (thisYear > now ? thisYear : new Date(now.getFullYear() + 1, month, day, hour, minute)).getTime();
}

export function sampleEvents(now = new Date()): PulseEvent[] {
  const out: PulseEvent[] = [];
  const add = (
    e: Pick<PulseEvent, 'id' | 'title' | 'category' | 'timeLabel' | 'city' | 'country' | 'lat' | 'lng' | 'venue' | 'price'> & Partial<PulseEvent>,
    month: number,
    day: number,
  ) => {
    const n = out.length;
    const at = nextDate(month, day, e.timeLabel, now);
    const [thumb, image] = PHOTOS[n % PHOTOS.length];
    out.push({
      at,
      ...dateParts(at),
      about: `${e.title} in ${e.city}. Meet creators and new friends, enjoy the programme and share your moments on INFLIQ.`,
      host: null,
      image,
      thumb,
      going: 12 + ((n * 17) % 79),
      seatsLeft: 20 + ((n * 13) % 60),
      avatars: [0, 1, 2, 3].map((k) => FACES[(n + k) % FACES.length]),
      schedule: [],
      sample: true,
      ...e,
    });
  };

  for (const city of GEO_CITIES) {
    const country = GEO_COUNTRIES.find((c) => c.id === city.countryId)?.name ?? '';
    for (const ev of city.events) {
      const [mon, day] = ev.date.replace(',', '').split(' ');
      add(
        {
          id: ev.id,
          title: ev.title.replace(/ 20\d\d$/, ''),
          category: ev.category,
          timeLabel: ev.time,
          city: city.name,
          country,
          lat: city.lat,
          lng: city.lon,
          venue: ev.venue,
          price: ev.price,
        },
        MONTHS.indexOf(mon.toUpperCase()),
        Number(day),
      );
    }
    if (city.id === 'sanfrancisco') {
      for (const ev of GLOBAL_PULSE_EVENTS) {
        add(
          {
            id: ev.id,
            title: ev.title.replace(/ 20\d\d$/, ''),
            category: ev.category,
            timeLabel: ev.timeLabel,
            city: city.name,
            country,
            lat: city.lat,
            lng: city.lon,
            venue: ev.venueAddress,
            price: ev.priceLabel,
            about: ev.about,
            host: ev.organizer.name,
            schedule: ev.schedule,
          },
          MONTHS.indexOf(ev.month),
          Number(ev.day),
        );
      }
    }
  }
  MORE.split('\n').forEach((line, i) => {
    const [city, country, lat, lng, title, category, date, timeLabel, venue, price] = line.split('|');
    const [m, d] = date.split('-').map(Number);
    add({ id: `more-${i + 1}`, title, category, timeLabel, city, country, lat: +lat, lng: +lng, venue, price }, m - 1, d);
  });
  return out;
}

const num = (v: unknown) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

function priceText(minor: number, currency: string) {
  if (!minor) return 'Free';
  const sign = ({ INR: '₹ ', USD: '$ ', EUR: '€ ', GBP: '£ ' } as Record<string, string>)[currency] ?? `${currency} `;
  const value = minor / 100;
  return sign + (minor % 100 ? value.toFixed(2) : String(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** One row of GET /events. Returns null when the event cannot be put on the globe. */
export function fromServer(row: any, samples: PulseEvent[]): PulseEvent | null {
  const at = new Date(row?.starts_at).getTime();
  if (!row?.id || !row.title || !Number.isFinite(at)) return null;
  let lat = num(row.lat);
  let lng = num(row.lng);
  const known = row.city ? samples.find((s) => plain(s.city) === plain(String(row.city).split(',')[0])) : undefined;
  if (lat === null || lng === null || (lat === 0 && lng === 0)) {
    if (!known) return null;
    lat = known.lat;
    lng = known.lng;
  }
  const time = (ms: number) => {
    const d = new Date(ms);
    return `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
  };
  const end = row.ends_at ? new Date(row.ends_at).getTime() : NaN;
  const sameDay = Number.isFinite(end) && new Date(end).toDateString() === new Date(at).toDateString();
  const going = num(row.attendeesCount) ?? 0;
  const capacity = num(row.capacity);
  const cover = typeof row.cover_url === 'string' && /^https?:\/\//.test(row.cover_url) ? row.cover_url : null;
  return {
    id: String(row.id),
    title: String(row.title),
    category: row.category ? String(row.category)[0].toUpperCase() + String(row.category).slice(1) : 'Event',
    at,
    ...dateParts(at),
    timeLabel: sameDay ? `${time(at)} – ${time(end)}` : time(at),
    city: String(row.city || known?.city || 'Pinned location'),
    country: known?.country ?? '',
    lat,
    lng,
    venue: String(row.venue || 'Location to be announced'),
    price: priceText(num(row.price_minor) ?? 0, String(row.currency || 'INR')),
    about: String(row.description || ''),
    host: row.organizer?.name || row.organizer?.username || null,
    image: cover ? { uri: cover } : null,
    thumb: cover,
    going,
    seatsLeft: capacity ? Math.max(0, capacity - going) : null,
    avatars: [],
    schedule: [],
    sample: false,
  };
}

/** One place per city. Places with real events come first. */
export function toPlaces(events: PulseEvent[]): PulsePlace[] {
  const map = new Map<string, PulsePlace>();
  for (const e of events) {
    const key = e.city === 'Pinned location' ? `${e.lat.toFixed(1)}|${e.lng.toFixed(1)}` : plain(e.city);
    const p = map.get(key);
    if (p) p.events.push(e);
    else map.set(key, { key, name: e.city, lat: e.lat, lng: e.lng, events: [e] });
  }
  const list = [...map.values()];
  for (const p of list) p.events.sort((a, b) => Number(a.sample) - Number(b.sample) || a.at - b.at);
  return list.sort((a, b) => Number(a.events[0].sample) - Number(b.events[0].sample) || b.events.length - a.events.length);
}

/** Events of the tapped places first, then everything else, nearest first, so the next card is always there. */
export function deckFrom(places: PulsePlace[], keys: string[]): PulseEvent[] {
  const first = keys.map((k) => places.find((p) => p.key === k)).filter((p): p is PulsePlace => !!p);
  if (!first.length) return places.flatMap((p) => p.events);
  const rad = Math.PI / 180;
  const o = first[0];
  const near = (p: PulsePlace) =>
    Math.sin(p.lat * rad) * Math.sin(o.lat * rad) + Math.cos(p.lat * rad) * Math.cos(o.lat * rad) * Math.cos((p.lng - o.lng) * rad);
  const rest = places.filter((p) => !first.includes(p)).sort((a, b) => near(b) - near(a));
  return [...first, ...rest].flatMap((p) => p.events);
}

export const searchable = plain;

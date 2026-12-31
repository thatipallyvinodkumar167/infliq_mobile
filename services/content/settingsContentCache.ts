import AsyncStorage from '@react-native-async-storage/async-storage';
import { contentV2Api } from '../infliqApi';

export interface SettingsAbout {
  headline?: string;
  description?: string;
  supportEmail?: string;
  websiteUrl?: string;
  webVersion?: string;
  mobileVersion?: string;
  updatedAt?: string;
}

export interface SettingsPolicy {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  content?: string;
  version?: string;
  effectiveDate?: string;
}

export interface SettingsFaq {
  id: string;
  question: string;
  category?: string;
  answer: string;
}

export interface SettingsHelpTopic {
  id: string;
  slug: string;
  title: string;
  description?: string;
  content?: string;
}

export interface SettingsContentBundle {
  about: SettingsAbout | null;
  policies: SettingsPolicy[];
  faqs: SettingsFaq[];
  helpTopics: SettingsHelpTopic[];
  fetchedAt: number;
}

const STORAGE_KEY = 'infliq_settings_content_bundle_v1';
const STALE_AFTER_MS = 5 * 60 * 1000;

let memoryBundle: SettingsContentBundle | null = null;
let inflightPreload: Promise<SettingsContentBundle | null> | null = null;

function normalizeBundle(raw: any): SettingsContentBundle | null {
  if (!raw || typeof raw !== 'object') return null;
  return {
    about: raw.about && typeof raw.about === 'object' ? raw.about : null,
    policies: Array.isArray(raw.policies) ? raw.policies : [],
    faqs: Array.isArray(raw.faqs) ? raw.faqs : [],
    helpTopics: Array.isArray(raw.helpTopics) ? raw.helpTopics : [],
    fetchedAt: typeof raw.fetchedAt === 'number' ? raw.fetchedAt : Date.now(),
  };
}

export function getCachedSettingsBundle(): SettingsContentBundle | null {
  return memoryBundle;
}

export function getCachedPolicy(slug: string): SettingsPolicy | null {
  return memoryBundle?.policies.find((p) => p.slug === slug) ?? null;
}

export async function preloadSettingsContent(force = false): Promise<SettingsContentBundle | null> {
  if (!memoryBundle) {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        memoryBundle = normalizeBundle(JSON.parse(raw));
      }
    } catch {
      // ignore storage read error
    }
  }

  const isFresh = memoryBundle && Date.now() - memoryBundle.fetchedAt < STALE_AFTER_MS;
  if (!force && isFresh) {
    return memoryBundle;
  }

  if (inflightPreload) return inflightPreload;

  inflightPreload = (async () => {
    try {
      const res: any = await contentV2Api.getSettingsBundle();
      const normalized = normalizeBundle({
        about: res?.about ?? null,
        policies: res?.policies ?? [],
        faqs: res?.faqs ?? [],
        helpTopics: res?.helpTopics ?? [],
        fetchedAt: Date.now(),
      });
      if (normalized) {
        memoryBundle = normalized;
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(normalized)).catch(() => {});
      }
      return memoryBundle;
    } catch {
      return memoryBundle;
    } finally {
      inflightPreload = null;
    }
  })();

  return inflightPreload;
}

/**
 * Returns cached settings content immediately if available (refreshing in background if stale),
 * otherwise awaits the live API preload.
 */
export async function loadSettingsBundle(): Promise<SettingsContentBundle | null> {
  if (memoryBundle) {
    if (Date.now() - memoryBundle.fetchedAt >= STALE_AFTER_MS) {
      void preloadSettingsContent(true);
    }
    return memoryBundle;
  }
  return preloadSettingsContent(true);
}

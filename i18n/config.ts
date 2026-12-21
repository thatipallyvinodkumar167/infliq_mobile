import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';

// Import all translation files using require for React Native compatibility
const en = require('./locales/en.json');
const zh = require('./locales/zh.json'); // Mandarin Chinese
const hi = require('./locales/hi.json'); // Hindi
const es = require('./locales/es.json'); // Spanish
const fr = require('./locales/fr.json'); // French
const ar = require('./locales/ar.json'); // Arabic
const bn = require('./locales/bn.json'); // Bengali
const pt = require('./locales/pt.json'); // Portuguese
const ru = require('./locales/ru.json'); // Russian
const ur = require('./locales/ur.json'); // Urdu
const id = require('./locales/id.json'); // Indonesian / Malay
const de = require('./locales/de.json'); // German
const ja = require('./locales/ja.json'); // Japanese
const sw = require('./locales/sw.json'); // Swahili
const mr = require('./locales/mr.json'); // Marathi
const te = require('./locales/te.json'); // Telugu
const tr = require('./locales/tr.json'); // Turkish
const ta = require('./locales/ta.json'); // Tamil
const vi = require('./locales/vi.json'); // Vietnamese
const ko = require('./locales/ko.json'); // Korean
const th = require('./locales/th.json'); // Thai
const it = require('./locales/it.json'); // Italian
const nl = require('./locales/nl.json'); // Dutch
const fil = require('./locales/fil.json'); // Filipino (Tagalog)
const fa = require('./locales/fa.json'); // Persian (Farsi)

// Language code mapping
export const LANGUAGE_MAP: Record<string, string> = {
  'English': 'en',
  'Mandarin Chinese': 'zh',
  'Hindi': 'hi',
  'Spanish': 'es',
  'French': 'fr',
  'Arabic': 'ar',
  'Bengali': 'bn',
  'Portuguese': 'pt',
  'Russian': 'ru',
  'Urdu': 'ur',
  'Indonesian / Malay': 'id',
  'German': 'de',
  'Japanese': 'ja',
  'Swahili': 'sw',
  'Marathi': 'mr',
  'Telugu': 'te',
  'Turkish': 'tr',
  'Tamil': 'ta',
  'Vietnamese': 'vi',
  'Korean': 'ko',
  'Thai': 'th',
  'Italian': 'it',
  'Dutch': 'nl',
  'Filipino (Tagalog)': 'fil',
  'Persian (Farsi)': 'fa',
};

export const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  zh: 'Mandarin Chinese',
  hi: 'Hindi',
  es: 'Spanish',
  fr: 'French',
  ar: 'Arabic',
  bn: 'Bengali',
  pt: 'Portuguese',
  ru: 'Russian',
  ur: 'Urdu',
  id: 'Indonesian / Malay',
  de: 'German',
  ja: 'Japanese',
  sw: 'Swahili',
  mr: 'Marathi',
  te: 'Telugu',
  tr: 'Turkish',
  ta: 'Tamil',
  vi: 'Vietnamese',
  ko: 'Korean',
  th: 'Thai',
  it: 'Italian',
  nl: 'Dutch',
  fil: 'Filipino (Tagalog)',
  fa: 'Persian (Farsi)',
};

const LANGUAGE_STORAGE_KEY = '@infliq:language';

// Device language, or English when the locale is missing or unsupported.
const getDeviceLanguage = (): string => {
  const primaryLocale = Localization.getLocales()[0];
  const deviceLang =
    primaryLocale?.languageCode ||
    primaryLocale?.languageTag?.split('-')[0] ||
    'en';

  if (LANGUAGE_NAMES[deviceLang]) {
    return deviceLang;
  }

  return 'en';
};

// Initialize i18n
const initI18n = async () => {
  try {
    // Get saved language or use device language
    const savedLanguage = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
    const language = savedLanguage || getDeviceLanguage();

    if (!i18n.isInitialized) {
      i18n
        .use(initReactI18next)
        .init({
          compatibilityJSON: 'v3',
          resources: {
            en: { translation: en },
            zh: { translation: zh },
            hi: { translation: hi },
            es: { translation: es },
            fr: { translation: fr },
            ar: { translation: ar },
            bn: { translation: bn },
            pt: { translation: pt },
            ru: { translation: ru },
            ur: { translation: ur },
            id: { translation: id },
            de: { translation: de },
            ja: { translation: ja },
            sw: { translation: sw },
            mr: { translation: mr },
            te: { translation: te },
            tr: { translation: tr },
            ta: { translation: ta },
            vi: { translation: vi },
            ko: { translation: ko },
            th: { translation: th },
            it: { translation: it },
            nl: { translation: nl },
            fil: { translation: fil },
            fa: { translation: fa },
          },
          lng: language,
          fallbackLng: 'en',
          interpolation: {
            escapeValue: false, // React already escapes
          },
          react: {
            useSuspense: false,
          },
        });
    } else {
      // Already initialized, just change language if needed
      if (savedLanguage && i18n.language !== savedLanguage) {
        await i18n.changeLanguage(savedLanguage);
      }
    }

    return i18n;
  } catch (error) {
    console.error('[i18n] Initialization error:', error);
    // Fallback initialization without saved language
    if (!i18n.isInitialized) {
      i18n
        .use(initReactI18next)
        .init({
          compatibilityJSON: 'v3',
          resources: {
            en: { translation: en },
          },
          lng: 'en',
          fallbackLng: 'en',
          interpolation: {
            escapeValue: false,
          },
          react: {
            useSuspense: false,
          },
        });
    }
    return i18n;
  }
};

// Change language
export const changeLanguage = async (languageCode: string): Promise<void> => {
  await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, languageCode);
  await i18n.changeLanguage(languageCode);
  // i18n.changeLanguage automatically emits 'languageChanged' event
  // which will trigger re-renders in components using useTranslation
};

// Get current language
export const getCurrentLanguage = (): string => {
  return i18n.language || 'en';
};

// Get language name from code
export const getLanguageName = (code: string): string => {
  return LANGUAGE_NAMES[code] || 'English';
};

// Get language code from name
export const getLanguageCode = (name: string): string => {
  return LANGUAGE_MAP[name] || 'en';
};

// Export both default and named exports for flexibility
export default initI18n;
export { i18n };


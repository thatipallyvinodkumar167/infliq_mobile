import AsyncStorage from '@react-native-async-storage/async-storage';
import { changeLanguage, getCurrentLanguage, getLanguageName, getLanguageCode, LANGUAGE_NAMES, LANGUAGE_MAP } from '../i18n/config';
import i18n from 'i18next';

const LANGUAGE_STORAGE_KEY = '@infliq:language';

export interface Language {
  code: string;
  name: string;
  nativeName: string;
}

export const SUPPORTED_LANGUAGES: Language[] = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'zh', name: 'Mandarin Chinese', nativeName: '中文' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
  { code: 'es', name: 'Spanish', nativeName: 'Español' },
  { code: 'fr', name: 'French', nativeName: 'Français' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو' },
  { code: 'id', name: 'Indonesian / Malay', nativeName: 'Bahasa Indonesia / Melayu' },
  { code: 'de', name: 'German', nativeName: 'Deutsch' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語' },
  { code: 'sw', name: 'Swahili', nativeName: 'Kiswahili' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt' },
  { code: 'ko', name: 'Korean', nativeName: '한국어' },
  { code: 'th', name: 'Thai', nativeName: 'ไทย' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands' },
  { code: 'fil', name: 'Filipino (Tagalog)', nativeName: 'Filipino (Tagalog)' },
  { code: 'fa', name: 'Persian (Farsi)', nativeName: 'فارسی' },
];

class LanguageService {
  private static instance: LanguageService;
  private currentLanguage: string = 'en';

  private constructor() {}

  public static getInstance(): LanguageService {
    if (!LanguageService.instance) {
      LanguageService.instance = new LanguageService();
    }
    return LanguageService.instance;
  }

  /**
   * Initialize language service
   */
  public async initialize(): Promise<void> {
    try {
      const savedLanguage = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (savedLanguage) {
        this.currentLanguage = savedLanguage;
        await changeLanguage(savedLanguage);
      } else {
        this.currentLanguage = getCurrentLanguage();
      }
    } catch (error) {
      console.error('[LanguageService] Error initializing:', error);
      this.currentLanguage = 'en';
    }
  }

  /**
   * Change app language
   */
  public async setLanguage(languageName: string): Promise<void> {
    try {
      const languageCode = getLanguageCode(languageName);
      await changeLanguage(languageCode);
      await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, languageCode);
      this.currentLanguage = languageCode;
    } catch (error) {
      console.error('[LanguageService] Error changing language:', error);
      throw error;
    }
  }

  /**
   * Get current language code
   */
  public getCurrentLanguageCode(): string {
    return this.currentLanguage || getCurrentLanguage();
  }

  /**
   * Get current language name
   */
  public getCurrentLanguageName(): string {
    return getLanguageName(this.currentLanguage);
  }

  /**
   * Get all supported languages
   */
  public getSupportedLanguages(): Language[] {
    return SUPPORTED_LANGUAGES;
  }

  /**
   * Check if language is RTL
   */
  public isRTL(languageCode?: string): boolean {
    const code = languageCode || this.currentLanguage;
    const rtlLanguages = ['ar', 'ur', 'fa', 'he'];
    return rtlLanguages.includes(code);
  }

  /**
   * Get text direction
   */
  public getTextDirection(languageCode?: string): 'ltr' | 'rtl' {
    return this.isRTL(languageCode) ? 'rtl' : 'ltr';
  }
}

export default LanguageService.getInstance();


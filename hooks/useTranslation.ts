import { useTranslation as useI18nTranslation } from 'react-i18next';
import { useMemo } from 'react';
import LanguageService from '../services/languageService';

/**
 * Custom hook for translations with additional utilities
 * Simplified to prevent errors and infinite loops
 */
export const useTranslation = () => {
  const { t, i18n } = useI18nTranslation();

  const currentLanguage = useMemo(() => {
    return i18n.language || 'en';
  }, [i18n.language]);

  const isRTL = useMemo(() => {
    return LanguageService.isRTL(currentLanguage);
  }, [currentLanguage]);

  const textDirection = useMemo(() => {
    return LanguageService.getTextDirection(currentLanguage);
  }, [currentLanguage]);

  const changeLanguage = async (languageName: string) => {
    try {
      await LanguageService.setLanguage(languageName);
    } catch (error) {
      console.error('[useTranslation] Error changing language:', error);
    }
  };

  return {
    t,
    currentLanguage,
    isRTL,
    textDirection,
    changeLanguage,
    supportedLanguages: LanguageService.getSupportedLanguages(),
  };
};


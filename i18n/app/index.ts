import * as SecureStore from 'expo-secure-store';
import { reloadAppAsync } from 'expo';
import { I18nManager } from 'react-native';
import { isRtl, makeTr, matchLanguage } from './core';
export { LANGUAGES, matchLanguage } from './core';

const KEY = 'infliq.language';
// Only the chosen file is read into memory.
const LOAD: Record<string, () => Record<string, string>> = {
  zh: () => require('./text/zh.json'), hi: () => require('./text/hi.json'), es: () => require('./text/es.json'), fr: () => require('./text/fr.json'),
  ar: () => require('./text/ar.json'), bn: () => require('./text/bn.json'), pt: () => require('./text/pt.json'), ru: () => require('./text/ru.json'),
  ur: () => require('./text/ur.json'), id: () => require('./text/id.json'), de: () => require('./text/de.json'), ja: () => require('./text/ja.json'),
  sw: () => require('./text/sw.json'), mr: () => require('./text/mr.json'), te: () => require('./text/te.json'), tr: () => require('./text/tr.json'),
  ta: () => require('./text/ta.json'), vi: () => require('./text/vi.json'), ko: () => require('./text/ko.json'), th: () => require('./text/th.json'),
  it: () => require('./text/it.json'), nl: () => require('./text/nl.json'), fil: () => require('./text/fil.json'), fa: () => require('./text/fa.json'),
};
/** Read straight away, before any screen is drawn. */
const read = () => { try { return matchLanguage(SecureStore.getItem(KEY)); } catch { return null; } };
export const chosen = read;
export const language = read() ?? 'en';
const load = () => { try { return LOAD[language]?.() ?? null; } catch { return null; } };
const made = makeTr(language, load());
export const tr = made.tr;
export const trNotice = made.trNotice;
export const localize = made.localize;
export const locale = made.locale;
/** The English behind a translated text, for code that looks at the words. */
export const english = made.english;

/** Labels and the reading direction are set once at the start, so a new language starts the app again. */
export async function applyLanguage(code: string) {
  SecureStore.setItem(KEY, code);
  const rtl = isRtl(code); I18nManager.allowRTL(rtl); I18nManager.forceRTL(rtl);
  if (code !== language) await reloadAppAsync('language changed');
}

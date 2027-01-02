import React from 'react';

/** The languages people can choose, in the order shown in Settings. Indonesian and Malay share one text. */
export const LANGUAGES = [
  { code: 'en', name: 'English', english: 'English' },
  { code: 'zh', name: '中文', english: 'Mandarin Chinese' },
  { code: 'hi', name: 'हिन्दी', english: 'Hindi' },
  { code: 'es', name: 'Español', english: 'Spanish' },
  { code: 'fr', name: 'Français', english: 'French' },
  { code: 'ar', name: 'العربية', english: 'Arabic' },
  { code: 'bn', name: 'বাংলা', english: 'Bengali' },
  { code: 'pt', name: 'Português', english: 'Portuguese' },
  { code: 'ru', name: 'Русский', english: 'Russian' },
  { code: 'ur', name: 'اردو', english: 'Urdu' },
  { code: 'id', name: 'Bahasa Indonesia / Melayu', english: 'Indonesian / Malay' },
  { code: 'de', name: 'Deutsch', english: 'German' },
  { code: 'ja', name: '日本語', english: 'Japanese' },
  { code: 'sw', name: 'Kiswahili', english: 'Swahili' },
  { code: 'mr', name: 'मराठी', english: 'Marathi' },
  { code: 'te', name: 'తెలుగు', english: 'Telugu' },
  { code: 'tr', name: 'Türkçe', english: 'Turkish' },
  { code: 'ta', name: 'தமிழ்', english: 'Tamil' },
  { code: 'vi', name: 'Tiếng Việt', english: 'Vietnamese' },
  { code: 'ko', name: '한국어', english: 'Korean' },
  { code: 'th', name: 'ไทย', english: 'Thai' },
  { code: 'it', name: 'Italiano', english: 'Italian' },
  { code: 'nl', name: 'Nederlands', english: 'Dutch' },
  { code: 'fil', name: 'Filipino', english: 'Filipino (Tagalog)' },
  { code: 'fa', name: 'فارسی', english: 'Persian (Farsi)' },
];
/** Turns what the account holds, such as "en-US" or "pt-BR", into one of the codes above. Malay uses the Indonesian text. */
export const matchLanguage = (saved?: string | null) => {
  const c = (saved ?? '').toLowerCase().split(/[-_]/)[0]; const code = c === 'ms' ? 'id' : c === 'tl' ? 'fil' : c;
  return LANGUAGES.find((l) => l.code === code)?.code ?? null;
};
const RTL = ['ar', 'ur', 'fa'];
export const isRtl = (code: string) => RTL.includes(code);

/** Words that are dropped into a sentence, such as the "post" in "Delete this post?". Names and other values are left alone. */
const WORDS = new Set(('post|posts|short|shorts|video|videos|story|stories|ghost note|verified voice|photo|photos|photos and videos|creator|business|personal|email address|mobile number|email|phone number|'
  + 'on|off|device|devices|person|people|comment|comments|reply|replies|public|private|admin|moderator|member|members|like|love|fire|laugh|clap|wow|followers|following|world|cover photo|event cover|community|a post|file|files|day|days|live stream|user|'
  + 'Blue|Purple|Gold|Light|Dark|Newest|Oldest|Default|Pinned|Camera|Microphone|Post|Short|Video|Story|Vision').split('|'));
/** Small differences such as capitals or a full stop do not need their own translation. */
const norm = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/’/g, "'").replace(/…/g, '...').replace(/\s*(\.{3}|[.:!])$/, '').replace(/\s+/g, ' ').trim();

export function makeTr(code: string, dict: Record<string, string> | null) {
  const loose = new Map<string, string>(); const back = new Map<string, string>();
  if (dict) for (const k of Object.keys(dict)) { const n = norm(k); if (!loose.has(n) || k === n) loose.set(n, dict[k]); back.set(dict[k], k); }
  const find = (key: string): string => {
    if (!dict) return key;
    if (dict[key]) return dict[key];
    const hit = loose.get(norm(key)); if (!hit) return key;
    const end = key.match(/(\.{3}|…|:|!)$/)?.[0]; const out = hit.replace(/\s*(\.{3}|…|[.:!。।])$/, '');
    return end ? out + end : /[.]$/.test(key) ? hit : out;
  };
  /** Finds the text in the chosen language. `{0}` is replaced by the first value; values may also be elements. */
  function tr(key: string, vals?: unknown[]): any {
    const text = typeof key === 'string' ? find(key) : key;
    if (!vals) return text;
    const at = (i: number) => { const v = vals[i]; return typeof v === 'string' && WORDS.has(v) && !key.includes(`@{${i}}`) ? find(v) : v; };
    const parts = text.split(/\{(\d+)\}/);
    if (vals.every((v) => v === null || v === undefined || typeof v !== 'object')) {
      // As in page text, nothing is shown for false and null.
      return parts.map((p: string, i: number) => { if (!(i % 2)) return p; const v = at(+p); return v == null || typeof v === 'boolean' ? '' : v; }).join('');
    }
    return React.createElement(React.Fragment, null, ...parts.map((p: string, i: number) => (i % 2 ? at(+p) as React.ReactNode : p)));
  }
  /** Notification text from the server, such as "commented: Nice photo". Only the first part is translated. */
  const trNotice = (text: string): string => { const m = /^([a-z][a-z ]{3,40}): ([\s\S]*)$/.exec(text); return m && dict?.[`${m[1]}: {0}`] ? tr(`${m[1]}: {0}`, [m[2]]) : tr(text); };
  /** Help, questions and policy titles come from the server. The parts that have a translation are shown in it. */
  const TEXT = /^(title|subtitle|headline|description|question|answer|category|content)$/;
  const localize = <T>(x: T): T => (!dict || !x || typeof x !== 'object' ? x : Array.isArray(x) ? x.map(localize) as T
    : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === 'string' && TEXT.test(k) ? find(v) : localize(v)])) as T);
  return { tr, trNotice, localize, english: (s: string) => back.get(s) ?? s, locale: code === 'en' ? undefined : code === 'zh' ? 'zh-CN' : `${code}-u-nu-latn` };
}

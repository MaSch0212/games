// Tiny i18n helper: picks the language from the browser (German or English), no dependencies.
// The player can choose one in the settings (kept in localStorage under "games.lang"); ?lang=de or ?lang=en does the
// same, for testing.
const SUPPORTED = ['en', 'de'];
const KEY = 'games.lang';

/** The languages on offer, each named in itself. */
export const LANGUAGES: { code: string; name: string }[] = [{ code: 'en', name: 'English' }, { code: 'de', name: 'Deutsch' }];

/** The language the player chose, or null to follow the device. */
export function chosenLang(): string | null {
  try {
    const saved = localStorage.getItem(KEY);
    return saved && SUPPORTED.includes(saved) ? saved : null;
  } catch { return null; }
}

/**
 * Chooses the language (null: the device's) and loads the page again in it: every page reads the language once, when
 * it starts. A ?lang= in the address would override the choice, so it goes.
 */
export function setLang(code: string | null, reload = (url: string) => (url === location.href ? location.reload() : location.replace(url))) {
  try {
    if (code && SUPPORTED.includes(code)) localStorage.setItem(KEY, code);
    else localStorage.removeItem(KEY);
  } catch { /* storage unavailable */ }
  try {
    // the way back (BackLink) names the page before in the old language: lead to the parent page instead
    const st = history.state;
    if (st && typeof st === 'object' && 'back' in st) history.replaceState({ ...st, back: undefined }, '');
  } catch { /* no history */ }
  const url = new URL(location.href);
  url.searchParams.delete('lang');
  reload(url.toString());
}

export function detectLang(): string {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q && SUPPORTED.includes(q)) { localStorage.setItem(KEY, q); return q; }
    const saved = localStorage.getItem(KEY);
    if (saved && SUPPORTED.includes(saved)) return saved;
  } catch { /* storage unavailable */ }
  for (const l of navigator.languages?.length ? navigator.languages : [navigator.language || 'en']) {
    const code = String(l).slice(0, 2).toLowerCase();
    if (SUPPORTED.includes(code)) return code;
  }
  return 'en';
}

/** The language dates are written in: English ones have the day first everywhere ("23 December"). For numbers it is `lang` itself. */
export const dateLang = (lang: string) => (lang === 'en' ? 'en-GB' : lang);

type Dict = Record<string, string>;

// dicts = { en: { key: 'text {name}' }, de: { ... } }. Missing German keys fall back to English, then to the key.
export function createI18n(dicts: Record<string, Dict>) {
  const lang = detectLang();
  document.documentElement.lang = lang;
  const t = (key: string, vars: Record<string, unknown> = {}): string => {
    const s = dicts[lang]?.[key] ?? dicts.en[key] ?? key;
    return s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
  };
  return { lang, t };
}

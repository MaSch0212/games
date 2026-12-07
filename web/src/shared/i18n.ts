// Tiny i18n helper: picks the language from the browser (German or English), no dependencies.
// Override for testing with ?lang=de or ?lang=en (remembered in localStorage under "games.lang").
const SUPPORTED = ['en', 'de'];

export function detectLang(): string {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q && SUPPORTED.includes(q)) { localStorage.setItem('games.lang', q); return q; }
    const saved = localStorage.getItem('games.lang');
    if (saved && SUPPORTED.includes(saved)) return saved;
  } catch { /* storage unavailable */ }
  for (const l of navigator.languages?.length ? navigator.languages : [navigator.language || 'en']) {
    const code = String(l).slice(0, 2).toLowerCase();
    if (SUPPORTED.includes(code)) return code;
  }
  return 'en';
}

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

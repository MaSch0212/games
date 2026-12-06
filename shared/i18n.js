// Tiny i18n helper: picks the language from the browser (German or English), no dependencies.
// Override for testing with ?lang=de or ?lang=en (remembered in localStorage under "games.lang").
const SUPPORTED = ['en', 'de'];

export function detectLang() {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (SUPPORTED.includes(q)) { localStorage.setItem('games.lang', q); return q; }
    const saved = localStorage.getItem('games.lang');
    if (SUPPORTED.includes(saved)) return saved;
  } catch { /* storage unavailable */ }
  for (const l of navigator.languages?.length ? navigator.languages : [navigator.language || 'en']) {
    const code = String(l).slice(0, 2).toLowerCase();
    if (SUPPORTED.includes(code)) return code;
  }
  return 'en';
}

// dicts = { en: { key: 'text {name}' }, de: { ... } }. Missing German keys fall back to English, then to the key.
export function createI18n(dicts) {
  const lang = detectLang();
  document.documentElement.lang = lang;
  const t = (key, vars = {}) => {
    const s = dicts[lang]?.[key] ?? dicts.en[key] ?? key;
    return s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`));
  };
  // Fills elements marked data-i18n (text), data-i18n-aria (aria-label) and data-i18n-title (title).
  const apply = (root = document) => {
    for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
    for (const el of root.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
    for (const el of root.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
  };
  return { lang, t, apply };
}

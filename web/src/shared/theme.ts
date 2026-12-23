// Light or dark: follows the device unless the player chose one in the settings (kept in localStorage under
// "games.theme"). The choice is set as data-theme on <html>; index.html does the same before the first paint, so the
// page never flashes in the wrong colours.
import { createSignal } from 'solid-js';

export type Theme = 'light' | 'dark';
const KEY = 'games.theme';
/** The colour of the browser's bar and the top strip, as the page's background in each theme (--ui-bg in tokens.css). */
const BAR: Record<Theme, string> = { dark: '#14171f', light: '#eef1f7' };

function saved(): Theme | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch { return null; }
}

const [chosen, setChosen] = createSignal<Theme | null>(saved());
const media = () => (typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: light)') : null);
const [deviceLight, setDeviceLight] = createSignal(media()?.matches ?? false);

/** The theme the player chose, or null to follow the device. */
export const chosenTheme = chosen;

/** The theme shown now. */
export const theme = (): Theme => chosen() ?? (deviceLight() ? 'light' : 'dark');

function apply() {
  const t = theme();
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR[t]);
  for (const f of listeners) f(t);
}

const listeners = new Set<(t: Theme) => void>();
/** Calls f whenever the theme shown changes (canvases repaint their colours). Returns the way to stop. */
export function onThemeChange(f: (t: Theme) => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

/** Chooses the theme (null: the device's) and shows it at once. */
export function setTheme(t: Theme | null) {
  try {
    if (t) localStorage.setItem(KEY, t);
    else localStorage.removeItem(KEY);
  } catch { /* storage unavailable */ }
  setChosen(t);
  apply();
}

/** Shows the theme and follows the device's setting while the player has not chosen one. */
export function watchTheme() {
  apply();
  const m = media();
  m?.addEventListener?.('change', (e) => {
    setDeviceLight(e.matches);
    if (!chosen()) apply();
  });
  // another tab changed the choice
  addEventListener('storage', (e) => {
    if (e.key !== KEY && e.key !== null) return;
    setChosen(saved());
    apply();
  });
}

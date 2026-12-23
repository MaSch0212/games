// The first time a player opens a game marked beta in games.json (any of its pages: the hub, a level from a link), a
// dialog tells them it is still in the works: its levels may change and its scores may be reset. Once per game and
// browser (localStorage). Mounted once, in the router's root (App.tsx), so every game gets it by its games.json entry.
import { useLocation } from '@solidjs/router';
import { createEffect, createRenderEffect, createResource, createSignal, Show } from 'solid-js';
import { createI18n } from './i18n';
import { Icon } from './Icon';
import { soundSetupOpen } from './SoundSetup';

type Game = { id: string; title: string; path: string; beta?: boolean; i18n?: Record<string, { title?: string }> };

const KEY = 'games.betaSeen';

const { lang, t } = createI18n({
  en: {
    title: '{game} is in beta',
    text: 'It is still in the works. Levels may change or be replaced, and your progress and scores in it may be reset.',
    ok: 'Got it',
  },
  de: {
    title: '{game} ist in der Beta',
    text: 'Es ist noch in Arbeit. Level können sich ändern oder ersetzt werden, und dein Fortschritt und deine Punkte darin können zurückgesetzt werden.',
    ok: 'Verstanden',
  },
});

/** The beta game a page belongs to (its path, or a page below it), or null. */
export function betaGameFor<G extends { path: string; beta?: boolean }>(games: G[], pathname: string): G | null {
  return games.find((g) => g.beta && (pathname === g.path || pathname.startsWith(g.path + '/'))) ?? null;
}

/** The ids of the beta games whose notice the player has seen. */
export function betaSeen(): string[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
}
export function markBetaSeen(id: string) {
  const seen = betaSeen();
  if (!seen.includes(id)) localStorage.setItem(KEY, JSON.stringify([...seen, id]));
}

const [shown, setShown] = createSignal(false);
/** Whether the beta notice is open, about to open or not known yet (what comes after it, such as What's new, waits). */
export const betaNoticeOpen = shown;

export function BetaNotice() {
  const location = useLocation();
  const [games] = createResource(async (): Promise<Game[]> => {
    const res = await fetch('/games.json').catch(() => null); // offline: no notice now, it comes on a later visit
    if (!res?.ok) return [];
    const list: unknown = await res.json().catch(() => null);
    return Array.isArray(list) ? list : []; // anything else (an error page, a test's stand-in server) means no beta game
  });
  const [open, setOpen] = createSignal<Game | null>(null);
  /** The game whose notice is still to come on this page. */
  const due = () => { const g = betaGameFor(games() ?? [], location.pathname); return g && !betaSeen().includes(g.id) ? g : null; };
  createEffect(() => {
    const g = due();
    if (g && !soundSetupOpen()) setOpen(g); // after the first start's sound setup
  });
  createRenderEffect(() => setShown(games.loading || !!open() || !!due())); // (at once: What's new is drawn right after it)
  const close = () => { const g = open(); if (g) markBetaSeen(g.id); setOpen(null); };
  return (
    <Show when={open()}>
      {(g) => (
        <div class="overlay beta-notice" role="dialog" aria-modal="true" aria-labelledby="beta-notice-title">
          <div class="dialog">
            <Icon name="flask-conical" />
            <h2 id="beta-notice-title">{t('title', { game: g().i18n?.[lang]?.title ?? g().title })}</h2>
            <p>{t('text')}</p>
            <button type="button" class="primary" data-sfx="close" ref={(el) => queueMicrotask(() => el.focus())} onClick={close}>{t('ok')}</button>
          </div>
        </div>
      )}
    </Show>
  );
}

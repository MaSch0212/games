// The first time a player opens a game marked beta in games.json (any of its pages: the hub, a level from a link), a
// dialog tells them it is still in the works: its levels may change and its scores may be reset. Once per game and
// browser (localStorage). Mounted once, in the router's root (App.tsx), so every game gets it by its games.json entry.
import { useLocation } from '@solidjs/router';
import { createEffect, createMemo, createResource, createSignal, onCleanup, Show } from 'solid-js';
import { createI18n } from './i18n';
import { Icon } from './Icon';
import { soundSetupOpen } from './SoundSetup';
import { Button } from './ui/Button';
import { Dialog } from './ui/Dialog';
import './beta-notice.css';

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

const told = new Set<string>(); // for storage that takes nothing: seen until the app is closed
/** The ids of the beta games whose notice the player has seen. */
export function betaSeen(): string[] {
  let kept: string[] = [];
  try { kept = JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { /* storage unavailable */ }
  return [...kept, ...told];
}
export function markBetaSeen(id: string) {
  const seen = betaSeen();
  if (seen.includes(id)) return;
  try { localStorage.setItem(KEY, JSON.stringify([...seen, id])); } catch { told.add(id); }
}

const [waits, setWaits] = createSignal<() => boolean>(() => false);
/** Whether the beta notice is open, about to open or not known yet (what comes after it, such as What's new, waits). */
export const betaNoticeOpen = () => waits()();

/**
 * Whether the first start's own dialogs (sound, a beta's notice) are over: what a game opens by itself waits for them,
 * so they come one after the other. Once true it stays so: a notice that comes later lies over the game's dialog.
 */
export const firstStartDone = () => createMemo<boolean>((was) => was || !(soundSetupOpen() || betaNoticeOpen()), false);

export const BetaDialog = (props: { game: string; onClose: () => void }) => (
  <Dialog class="ui-beta" label={t('title', { game: props.game })} title={t('title', { game: props.game })} cross={false} veil={false} onClose={() => props.onClose()}
    picture={<span class="ui-beta-icon"><Icon name="flask-conical" class="ui-i" /></span>}
    actions={<Button ref={(el) => { el.dataset.autofocus = ''; }} kind="gold" icon="check" sfx="close" onClick={() => props.onClose()}>{t('ok')}</Button>}>
    {t('text')}
  </Dialog>
);

export function BetaNotice() {
  const location = useLocation();
  const [games] = createResource(async (): Promise<Game[]> => {
    const res = await fetch('/games.json').catch(() => null); // offline: no notice now, it comes on a later visit
    if (!res?.ok) return [];
    const list: unknown = await res.json().catch(() => null);
    return Array.isArray(list) ? list : []; // anything else (an error page, a test's stand-in server) means no beta game
  });
  const [open, setOpen] = createSignal<Game | null>(null);
  // a level is not held up by a slow connection
  const [late, setLate] = createSignal(false), timer = setTimeout(() => setLate(true), 2000);
  /** The game whose notice is still to come on this page. */
  const due = () => { const g = betaGameFor(games() ?? [], location.pathname); return g && !betaSeen().includes(g.id) ? g : null; };
  createEffect(() => {
    const g = due();
    if (g && !soundSetupOpen()) setOpen(g); // after the first start's sound setup
  });
  // (asked each time, not told later: a game's page drawn in the same moment asks before any effect runs)
  setWaits(() => () => (games.loading && !late()) || !!open() || !!due());
  onCleanup(() => { clearTimeout(timer); setWaits(() => () => false); });
  const close = () => { const g = open(); if (g) markBetaSeen(g.id); setOpen(null); };
  return (
    <Show when={open()}>{(g) => <BetaDialog game={g().i18n?.[lang]?.title ?? g().title} onClose={close} />}</Show>
  );
}

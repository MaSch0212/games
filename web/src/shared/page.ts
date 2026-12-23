import { onCleanup } from 'solid-js';
import { setMusic } from './audio';

export type PageName = 'home' | 'hub' | 'game' | 'settings' | 'editor' | 'leaderboard' | 'achievements' | 'stats';
/** The pages that also open over a level (shared/play/OverLevel.tsx), and how one opens another there. */
export type LevelPage = 'settings' | 'achievements' | 'leaderboard';
export type OpenOver = (page: LevelPage) => void;
let current: PageName | null = null, previous: PageName | null = null;

/** Marks <body> with the current page, so each page's layout rules only apply while it is shown. */
export function usePageClass(name: PageName, title?: string) {
  previous = current;
  current = name;
  document.body.classList.add(name);
  if (name !== 'game') setMusic('menu'); // a game's page plays its own (Game.tsx of each game)
  if (title) document.title = title;
  onCleanup(() => document.body.classList.remove(name));
}

/** The page shown before the current one (null after the app was opened on this page). */
export const previousPage = () => previous;

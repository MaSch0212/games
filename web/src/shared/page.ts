import { onCleanup } from 'solid-js';

export type PageName = 'home' | 'hub' | 'game' | 'settings' | 'editor' | 'leaderboard' | 'achievements';
let current: PageName | null = null, previous: PageName | null = null;

/** Marks <body> with the current page, so each page's layout rules only apply while it is shown. */
export function usePageClass(name: PageName, title?: string) {
  previous = current;
  current = name;
  document.body.classList.add(name);
  if (title) document.title = title;
  onCleanup(() => document.body.classList.remove(name));
}

/** The page shown before the current one (null after the app was opened on this page). */
export const previousPage = () => previous;

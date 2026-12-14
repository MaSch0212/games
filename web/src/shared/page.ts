import { onCleanup } from 'solid-js';

/** Marks <body> with the current page, so each page's layout rules only apply while it is shown. */
export function usePageClass(name: 'home' | 'hub' | 'game' | 'settings' | 'editor' | 'leaderboard', title?: string) {
  document.body.classList.add(name);
  if (title) document.title = title;
  onCleanup(() => document.body.classList.remove(name));
}

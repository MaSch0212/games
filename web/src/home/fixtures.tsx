// For the tests of the home page: games in any state, and what is known of them.
import { Route, Router } from '@solidjs/router';
import { render } from '@solidjs/testing-library';
import type { JSX } from 'solid-js';
import { myGames } from '../shared/my-games';
import type { GameView, Today } from './game';
import type { Shown } from './pick';

export const view = (today: Today, over: Partial<GameView> = {}): GameView => ({ ready: true, next: null, done: 0, total: 9, today, todayHref: '/x/daily/2026-12-23', tier: 'Hard', streak: 2, ...over });
/** "Game 0" and on, each with its state of today; null: nothing is known of it. */
export const shownGames = (...days: (Today | null)[]): Shown[] => days.map((d, i) => {
  const id = `g${i}`, title = `Game ${i}`, path = `/g${i}`;
  return { id, title, path, game: { id, title, path }, view: d && view(d), waiting: false };
});
/** Draws it on a page of its own. */
export function show(what: () => JSX.Element) {
  window.history.replaceState(null, '', '/');
  return render(() => <Router><Route path="*" component={() => <>{what()}</>} /></Router>);
}
/** No favorites and nothing hidden. */
export function clearMyGames() {
  for (const id of myGames.lists().favorites) myGames.toggleFavorite(id);
  for (const id of myGames.lists().hidden) myGames.toggleHidden(id);
}

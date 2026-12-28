// The level just won, on this device. Its address stays the same until the player goes on, so an app that is closed on the
// win and opened again there (a phone does that, a reload too) would start the won level anew: it goes on to where the
// win leads instead. Only the start of the app does this; a won level opened from the list is played again as usual.
import { useLocation } from '@solidjs/router';
import { createEffect, on } from 'solid-js';

const KEY = 'games.won';

/** The level at this address is won. `next`: the address of what follows it (the next level, else the level's way back). */
export function noteWon(next: string) {
  try { localStorage.setItem(KEY, JSON.stringify([location.pathname, next])); } catch { /* full or unavailable: not noted */ }
}

/** The level is played again, or another page is open. */
export function forgetWon() {
  try { localStorage.removeItem(KEY); } catch { /* unavailable */ }
}

/** Before the app is drawn: opened on the level just won, it goes to what follows. */
export function leaveWonLevel() {
  let won: unknown = null;
  try { won = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* nothing that can be read */ }
  forgetWon();
  if (!Array.isArray(won) || won[0] !== location.pathname || typeof won[1] !== 'string' || !/^\/(?!\/)/.test(won[1])) return;
  history.replaceState(history.state, '', won[1]); // (the state: where the way back leads)
}

/** Forgets the win once another page is opened, so the level can be opened again later. In the Router's root. */
export function WatchWon() {
  const location = useLocation();
  createEffect(on(() => location.pathname, forgetWon, { defer: true }));
  return null;
}

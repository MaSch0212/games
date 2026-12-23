// A game's overview remembers how far down each of its views was scrolled, and comes back there from a page opened from it (a
// level, the editor, the leaderboard, the settings), by its back links or the browser's. Opened from the home page or
// on its own, it starts at the top. Kept in memory only: a reload starts at the top too.
import { useIsRouting, useLocation } from '@solidjs/router';
import { createEffect, on, onCleanup } from 'solid-js';
import { previousPage } from '../page';

const RETURN_FROM = ['game', 'editor', 'leaderboard', 'settings', 'achievements'];
const positions = new Map<string, number>(); // address (path and view) -> scrollY

/** Call while the overview at `path` is shown. Tells whether the player comes back to it. */
export function useHubScroll(path: string): boolean {
  // Saved while scrolling, not when leaving: by then the next address is in place and the router has scrolled up. The
  // address bar is the one to ask: the router's location changes before the page does.
  const onScroll = () => { if (window.location.pathname === path) positions.set(path + window.location.hash, window.scrollY); };
  addEventListener('scroll', onScroll, { passive: true });
  onCleanup(() => removeEventListener('scroll', onScroll));
  const y = positions.get(path + useLocation().hash), returned = RETURN_FROM.includes(previousPage() ?? '');
  if (!y || !returned) return returned && y !== undefined;
  // The router draws the page first and then changes the address and scrolls to the top: restore after that. The lists
  // fill in after the page appears (the levels load, the tabs render): keep trying until the page is tall enough, for a
  // moment at most, and give up as soon as the player scrolls or touches it.
  const STOP = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  let frame = 0, t0 = 0, started = false;
  const stop = () => { cancelAnimationFrame(frame); for (const e of STOP) removeEventListener(e, stop); };
  const attempt = () => {
    const reachable = document.documentElement.scrollHeight - window.innerHeight >= y - 1;
    window.scrollTo(0, y);
    if (reachable && Math.abs(window.scrollY - y) < 2) return stop();
    if (performance.now() - t0 > 1500) return stop();
    frame = requestAnimationFrame(attempt);
  };
  const start = () => {
    if (started) return;
    started = true; t0 = performance.now();
    for (const e of STOP) addEventListener(e, stop, { passive: true });
    frame = requestAnimationFrame(attempt);
  };
  const routing = useIsRouting();
  createEffect(on(routing, (r) => { if (!r) start(); }));
  onCleanup(stop);
  return true;
}

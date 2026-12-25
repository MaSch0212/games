// When each game was last played on this device, for Home's "Carry on". Only opening a level or a run of a mode counts,
// not a game's own page or its editor. It is not synced with the account.
import { useLocation } from '@solidjs/router';
import { createEffect, createSignal, on } from 'solid-js';
import { gameOf } from './playtime';
import { openShelf } from './tabs';

const KEY = 'games.last-played';
/** Pages under a game's address that are not for playing it. */
const NO_PLAY = ['editor', 'bench', 'try'];

export function createLastPlayed(storage?: Storage) {
  const [times, setTimes] = createSignal<Record<string, number>>({});
  /** Per game the later time stays, whoever wrote it. */
  const takeIn = (stored: unknown) => {
    if (!stored || typeof stored !== 'object') return;
    const next = { ...times() };
    for (const [game, at] of Object.entries(stored)) if (typeof at === 'number' && !(next[game]! >= at)) next[game] = at;
    setTimes(next);
  };
  const shelf = openShelf(KEY, takeIn, storage);
  takeIn(shelf.read());

  return {
    /** By the game's id; a game never played is not in it. */
    lastPlayed: times,
    /** `path`: the address of the page that was opened; one that plays no game is ignored. */
    markPlayed(path: string, at = Date.now()) {
      const game = gameOf(path), page = path.split('/')[2];
      if (!game || game === 'other' || !page || NO_PLAY.includes(page)) return;
      shelf.catchUp();
      if (times()[game]! >= at) return;
      setTimes({ ...times(), [game]: at });
      shelf.write(times());
    },
  };
}

export const { lastPlayed, markPlayed } = createLastPlayed();

/**
 * Notes the game of every page that is opened. It belongs in the router's root and asks the router for the address:
 * `window.location` still has the page being left when the new one is drawn.
 */
export function WatchPlayed() {
  const location = useLocation();
  // `on`: the address alone is followed, not the times markPlayed reads, or another tab's play would mark this page again
  createEffect(on(() => location.pathname, (path) => markPlayed(path)));
  return null;
}

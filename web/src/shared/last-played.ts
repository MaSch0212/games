// When each game was last played on this device, for Home's "Carry on". Only opening a level or a run of a mode counts,
// not a game's own page or its editor. It is not synced with the account.
import { createSignal } from 'solid-js';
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

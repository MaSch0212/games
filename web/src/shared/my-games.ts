// A player's favorite and hidden games: kept on the device and, signed in, with the account. Unlike progress, the two
// lists are never merged, as that would bring back what a player had removed: the later edit wins as a whole, and the
// server says which one that is. The lists also carry the key of the account they belong to, so one player's choice
// never reaches another's account.
import { createEffect, createRoot, createSignal, on } from 'solid-js';
import { refreshAccount, signedIn, signedOutElsewhere } from './account';
import { openShelf } from './tabs';

/** `at`: the time of the last edit in ms, 0: never edited. `owner`: the account's key, "": nobody's yet. */
export type Lists = { favorites: string[]; hidden: string[]; at: number; owner: string };
export type Arranged<T> = { favorites: T[]; more: T[]; hidden: T[] };

const KEY = 'games.my-games';
const ENDPOINT = '/api/account/games';
const DELAY = 1500; // a few stars in a row go out as one sync

/** Favorites in the order they were starred, the rest and the hidden as in `games`; unknown ids are left out. A hidden favorite is among the hidden. */
export function arrange<T extends { id: string }>(games: T[], lists: Pick<Lists, 'favorites' | 'hidden'>): Arranged<T> {
  const hidden = new Set(lists.hidden), starred = new Set(lists.favorites);
  const byId = new Map(games.map((g) => [g.id, g]));
  return {
    favorites: [...starred].flatMap((id) => (hidden.has(id) ? [] : byId.get(id) ?? [])),
    more: games.filter((g) => !starred.has(g.id) && !hidden.has(g.id)),
    hidden: games.filter((g) => hidden.has(g.id)),
  };
}

/** Lists as stored or answered by the server; null: not of that shape. */
function asLists(v: unknown): Lists | null {
  const o = v as Partial<Lists> | null;
  const ids = (l: unknown): l is string[] => Array.isArray(l) && l.every((id) => typeof id === 'string');
  if (!o || !ids(o.favorites) || !ids(o.hidden) || !Number.isFinite(o.at) || typeof o.owner !== 'string') return null;
  return { favorites: o.favorites, hidden: o.hidden, at: o.at!, owner: o.owner };
}

export function createMyGames(storage?: Storage) {
  const listeners: (() => void)[] = [];
  const shelf = openShelf(KEY, (stored) => {
    const other = asLists(stored);
    if (other) setLists(other); // as it is: what was stored last is what counts
  }, storage);
  const [lists, setLists] = createSignal<Lists>(asLists(shelf.read()) ?? { favorites: [], hidden: [], at: 0, owner: '' });

  /** The `at` of the last edit made in this tab; -1: none, as 0 is the `at` of lists never edited. */
  let edit = -1;

  function keep(next: Lists) {
    if (JSON.stringify(next) === JSON.stringify(lists())) return; // most syncs bring nothing new: no redraw, no write
    setLists(next);
    shelf.write(next);
  }

  function toggle(list: 'favorites' | 'hidden', id: string) {
    shelf.catchUp();
    const now = lists(), ids = now[list];
    edit = Math.max(Date.now(), now.at + 1); // grows even within a millisecond or with the clock set back
    keep({ ...now, [list]: ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id], at: edit });
    for (const f of listeners) f();
  }

  return {
    lists,
    edited: () => lists().at > 0,
    isFavorite: (id: string) => lists().favorites.includes(id),
    isHidden: (id: string) => lists().hidden.includes(id),
    toggleFavorite: (id: string) => toggle('favorites', id),
    toggleHidden: (id: string) => toggle('hidden', id),
    /** Takes the server's answer to `sent`. */
    absorb(sent: Lists, answer: Lists) {
      shelf.catchUp();
      const now = lists();
      // another tab brought in the lists of yet another account: this answer is too late
      if (now.owner !== '' && now.owner !== sent.owner && now.owner !== answer.owner) return;
      // an edit made while the answer was on its way stays and goes out next, unless the lists here are another account's
      if (now.at === sent.at || (now.owner !== '' && now.owner !== answer.owner)) return keep(answer);
      // the server takes the edit only if it is later than what it has, and this device's clock may be behind; lists
      // another tab took from the server are not raised, or they would count as an edit
      keep({ ...now, owner: answer.owner, at: now.at === edit ? Math.max(now.at, answer.at + 1) : now.at });
    },
    /** Calls f after every edit made here. */
    onChange(f: () => void) { listeners.push(f); },
  };
}

export const myGames = createMyGames();

/** Syncs on sign-in, after edits, when the network returns and when the app comes to the front or leaves it. */
export function watchMyGames() {
  let running: Promise<void> | null = null;
  let again = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function run() {
    do {
      again = false;
      if (!signedIn()) return;
      const sent = myGames.lists();
      let res: Response;
      try {
        // a device where nothing was ever edited sends no lists and takes the account's
        res = await (myGames.edited()
          ? fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sent) })
          : fetch(ENDPOINT, { cache: 'no-store' }));
      } catch {
        return; // offline: the next edit, the network coming back or the app coming to the front tries again
      }
      if (res.status === 401) {
        signedOutElsewhere();
        void refreshAccount();
        return;
      }
      if (!res.ok) return;
      const answer = asLists(await res.json().catch(() => null)); // null: a login page in between, say
      if (answer) myGames.absorb(sent, answer);
    } while (again);
  }

  function now() {
    clearTimeout(timer);
    if (running) again = true; // one at a time; what changed meanwhile goes right after
    else running = run().finally(() => { running = null; });
  }

  createRoot(() => createEffect(on(signedIn, (on) => { if (on) now(); })));
  myGames.onChange(() => {
    clearTimeout(timer);
    timer = setTimeout(now, DELAY);
  });
  window.addEventListener('online', now);
  document.addEventListener('visibilitychange', now);
}

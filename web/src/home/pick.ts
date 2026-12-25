// What the home page knows, apart from how it looks: today's numbers, what comes next and what to carry on with. Every
// game answers on its own, and the account's lists may come later still, so all of that settles once: after it, nothing
// the player may be about to tap changes its place until the page is opened again (or the edit view is closed).
import { batch, createEffect, createMemo, createSignal, mapArray, on, onCleanup, untrack } from 'solid-js';
import { gameTitle, type Game } from '../shared/games';
import { lastPlayed } from '../shared/last-played';
import { arrange, myGames, type Arranged } from '../shared/my-games';
import { answered, openHome, viewOf, type GameHome, type GameView, type Today } from './game';

/** `view`: null while nothing is known of the game, or when its part failed; `waiting`: it is on its way. */
export type Shown = { game: Game; id: string; title: string; path: string; view: GameView | null; waiting: boolean };
export type TodayNumbers = { solved: number; total: number; none: boolean; marks: Today[]; next: string[] };

/** Home waits this long for the games, then what is missing counts as not there yet. */
const SETTLE_MS = 2000;
/** The most games Carry on shows on any screen; a page with room for fewer takes the first. */
const CARRY = 3;

const stateOf = (g: Shown | undefined): Today => g?.view?.today ?? 'none';
const RANK: Record<Today, number> = { solved: 0, open: 1, none: 2 };
const byState = (shown: Shown[]) => [...shown].sort((a, b) => RANK[stateOf(a)] - RANK[stateOf(b)]);

/** `marks`: solved first; `next`: the ids whose challenge waits, in the given order. */
export function todayOf(shown: Shown[]): TodayNumbers {
  return {
    solved: shown.filter((g) => stateOf(g) === 'solved').length, total: shown.length, none: shown.every((g) => stateOf(g) === 'none'),
    marks: byState(shown).map(stateOf), next: shown.filter((g) => stateOf(g) === 'open').map((g) => g.id),
  };
}

/** Ids for Carry on: played last first, then games with progress in the given order, else the first game; at most `most`. */
export function carryOn(shown: Shown[], played: Record<string, number>, most: number): string[] {
  const at = (g: Shown) => played[g.id] ?? 0;
  const recent = shown.filter((g) => at(g) > 0).sort((a, b) => at(b) - at(a));
  const begun = shown.filter((g) => !at(g) && !!g.view?.done);
  const all = [...recent, ...begun];
  return (all.length ? all : shown.slice(0, 1)).slice(0, most).map((g) => g.id);
}

/** Edits of the lists made in this tab: they are told from lists that came from the account by this count. */
let edits = 0;
myGames.onChange(() => { edits++; });

/** What Home shows: its games in their groups, and what was settled. Reads `myGames` once, and once more on `rearrange()` (the edit view closed). */
export function useHome(games: () => Game[]) {
  const [lists, setLists] = createSignal(myGames.lists());
  // undefined: on its way, or never asked for as the game is hidden; null: it did not load
  const [homes, setHomes] = createSignal<Record<string, GameHome | null>>({});
  /** What keeps its place, by the games' ids; null: not settled yet. */
  const [kept, setKept] = createSignal<{ order: string[]; next: string[]; carry: string[] } | null>(null);

  const all = createMemo(mapArray(games, (game): Shown & { answered: boolean } => {
    // a memo of its own, so that one game's answer does not work out all the others again
    const home = createMemo(() => homes()[game.id]);
    const view = createMemo(() => viewOf(home()));
    return {
      game, id: game.id, title: gameTitle(game), path: game.path,
      get view() { return view(); },
      get waiting() { return home() === undefined ? !lists().hidden.includes(game.id) : view()?.ready === false; },
      get answered() { return answered(home(), view()); },
    };
  }));
  const groups = createMemo(() => arrange(all(), lists()));
  const shown = createMemo(() => [...groups().favorites, ...groups().more]);

  const asked = new Set<string>();
  createEffect(() => {
    for (const { id } of shown()) {
      if (asked.has(id)) continue;
      asked.add(id);
      void openHome(id).then((home) => setHomes((others) => ({ ...others, [id]: home })));
    }
  });

  /** Games that did not answer in time: they are not waited for a second time. */
  const givenUp = new Set<string>();
  const complete = () => games().length > 0 && shown().every((g) => givenUp.has(g.id) || g.answered);
  const pick = () => untrack(() => ({ order: byState(shown()).map((g) => g.id), next: todayOf(shown()).next, carry: carryOn(shown(), lastPlayed(), CARRY) }));
  createEffect(() => { if (!kept() && complete()) setKept(pick()); });
  // counted from when the list of games is there; `complete` is left out, so that no answer starts the time anew
  createEffect(() => {
    if (kept() || !games().length) return;
    const timer = setTimeout(() => {
      for (const g of shown()) if (!g.answered) givenUp.add(g.id);
      setKept(pick());
    }, SETTLE_MS);
    onCleanup(() => clearTimeout(timer));
  });

  // nothing waited when it settled: the first that does since fills the empty place, once; from then on it stays, too
  createEffect(() => {
    const k = kept();
    if (!k || k.next.length) return;
    const { next } = todayOf(shown());
    if (next.length) setKept({ ...k, next });
  });

  // a device without lists of its own takes the account's at once while nothing has settled. An edit made meanwhile
  // must not move the games being edited, and is only counted right after the lists have changed, hence the wait
  if (!myGames.edited()) {
    const before = edits;
    createEffect(on(myGames.lists, (now) => queueMicrotask(() => {
      if (edits === before && !untrack(kept)) setLists(now);
    }), { defer: true }));
  }

  const today = createMemo((): TodayNumbers => {
    const k = kept(), live = todayOf(shown());
    if (!k) return live;
    const byId = new Map(shown().map((g) => [g.id, g]));
    return { ...live, marks: k.order.map((id) => stateOf(byId.get(id))), next: k.next };
  });
  const carry = createMemo(() => kept()?.carry ?? carryOn(shown(), lastPlayed(), CARRY));

  return {
    groups: (): Arranged<Shown> => groups(),
    shown: (): Shown[] => shown(),
    settled: () => kept() !== null,
    today, carry,
    /** Settles anew, at once unless a game shown again has yet to answer; one that was given up on is not waited for. */
    rearrange() {
      untrack(() => batch(() => {
        setLists(myGames.lists());
        setKept(complete() ? pick() : null);
      }));
    },
  };
}

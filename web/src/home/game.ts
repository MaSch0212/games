// What the home page shows of a game: how far the player is, the level that comes next and today's challenge. Each game
// says it in its own web/src/<game>/home.ts (default export, made with gameHome), which is loaded on its own: a game that
// fails to load keeps its place, and the page waits for none longer than a moment. Which games there are says web/public/games.json.
import { createSignal } from 'solid-js';
import { localToday } from '../crates/state/daily';
import { now } from '../shared/holiday';
import { nextUpOf, type NextGoal } from '../shared/LevelFilters';

/** open: it waits to be solved; none: the list has none for today (offline, or the server is still making it) */
export type Today = 'open' | 'solved' | 'none';

export type GameHome = {
  /** Asks for what may be new (today's challenge); called each time the home page opens. */
  load(): void;
  /** Whether its levels are there: until then nothing is known of its progress. */
  ready(): boolean;
  /** Whether the server's answer to load() is still on its way: until then a challenge that is "none" may yet come. */
  asking?(): boolean;
  /** The level to continue with, `text` its number; null once everything is earned, or when there are no levels. */
  next(): { href: string; text: string } | null;
  readonly done: number;
  readonly total: number;
  today(): Today;
  /** Today's challenge, or without one the place where it will be. */
  readonly todayHref: string;
  /** How hard today's challenge is, in words. */
  todayTier(): string | null;
  /** The challenges solved on their day, days in a row. */
  streak(): number;
};

/** The date on this device; follows midnight while the page is open. */
const day = () => { now(); return localToday(); };

type Daily = { id: string; date: string };
/** A game's part of the home page, from its stores. */
export function gameHome<L extends { id: string }, D extends Daily>(g: {
  path: string;
  levels: () => L[]; ready?: () => boolean; load?: () => void;
  save: { isDone: (l: { id: string }) => boolean; onTime: (id: string) => boolean; nextUp: (list: L[]) => number };
  missing: (goal: NextGoal, l: L) => boolean;
  daily: { refresh: () => unknown; of: (date: string) => D | null; streak: (onTime: (id: string) => boolean, date: string) => number; tier: (l: D) => string };
}): GameHome {
  const { save, daily } = g;
  const today = () => daily.of(day());
  const [asking, setAsking] = createSignal(false);
  return {
    load() {
      g.load?.();
      setAsking(true);
      const heard = () => setAsking(false);
      Promise.resolve(daily.refresh()).then(heard, heard);
    },
    ready: () => g.ready?.() ?? true,
    asking,
    next() {
      const list = g.levels();
      const up = list.length ? nextUpOf(list, save.isDone, save.nextUp(list), g.missing) : null;
      return up && { href: `${g.path}/level/${up.i + 1}`, text: String(up.i + 1) };
    },
    get done() { return g.levels().filter(save.isDone).length; },
    get total() { return g.levels().length; },
    today() { const l = today(); return !l ? 'none' : save.isDone(l) ? 'solved' : 'open'; },
    get todayHref() { const l = today(); return l ? `${g.path}/daily/${l.date}` : `${g.path}#daily`; },
    todayTier() { const l = today(); return l && daily.tier(l); },
    streak: () => daily.streak(save.onTime, day()),
  };
}

/** What a game says of itself now. */
export type GameView = { ready: boolean; next: { href: string; text: string } | null; done: number; total: number; today: Today; todayHref: string; tier: string | null; streak: number };

/** Read all at once, so a game that fails takes only its own part of the page with it: null, as when it did not load. */
export function viewOf(home: GameHome | null | undefined): GameView | null {
  if (!home) return null;
  try {
    return { ready: home.ready(), next: home.next(), done: home.done, total: home.total, today: home.today(), todayHref: home.todayHref, tier: home.todayTier(), streak: home.streak() };
  } catch (e) {
    console.error(e);
    return null;
  }
}

/**
 * Whether a game has said all it can for now: its levels are there, and today's challenge or the word that there is none.
 * One that failed has too; undefined: its part is still loading. `view`: what viewOf made of it.
 */
export function answered(home: GameHome | null | undefined, view: GameView | null): boolean {
  if (home === undefined) return false;
  return !view || (view.ready && (view.today !== 'none' || !home?.asking?.()));
}

const FILES = import.meta.glob<GameHome>('../*/home.ts', { import: 'default' });

/** A game's part, loaded and asked for what is new; null when it has none or it did not load. */
export async function openHome(id: string, files = FILES): Promise<GameHome | null> {
  try {
    const home = await files[`../${id}/home.ts`]?.();
    home?.load();
    return home ?? null;
  } catch (e) {
    console.error(e);
    return null;
  }
}

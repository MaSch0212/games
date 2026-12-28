// Saved progress of Hive, keyed by level id: the fewest mistakes of a win without a tip (0 is a best), the fewest of a
// win with one (assisted: shown while there is no win without), the fastest win without a tip (seconds),
// Flawless (no mistake), Swift
// (no mistake within par time), the daily challenges won on their own day (onTime) and the help cards already seen.
// Synced with the account like the other games' (shared/sync.ts).
//
// The seen list only grows: the server and every device add theirs to it. To forget the cards seen all the same
// (forgetSeen), the list gets a mark, "round.N", and from then on a card counts as seen under "rN.<card>" only. The
// mark travels with the list, so every device of the account starts over with it, and none brings the old cards back.
import { createSignal } from 'solid-js';
import { createStore, unwrap } from 'solid-js/store';
import { openShelf } from '../../shared/tabs';

const KEY = 'games.hive.v1';
type Data = { best: Record<string, number>; assisted: Record<string, number>; time: Record<string, number>; flawless: Record<string, boolean>; swift: Record<string, boolean>; onTime: Record<string, boolean>; seen: string[] };
type Starred = { id: string; stars: [number, number] | number[]; par: number };

/** Stars for a win with `mistakes`: three up to the level's second line, two up to its first, else one. */
export function starsFor(lv: { stars: [number, number] | number[] }, mistakes: number) {
  return mistakes <= lv.stars[1] ? 3 : mistakes <= lv.stars[0] ? 2 : 1;
}

const ROUND = /^round\.(\d+)$/;
/** The round of a seen list: which time its cards start over (0: never forgotten). */
const roundOf = (seen: string[]) => seen.reduce((max, f) => { const m = ROUND.exec(f); return m ? Math.max(max, Number(m[1])) : max; }, 0);

export function createSave(storage?: Storage) {
  const parse = (stored: unknown): Data => {
    const s = stored as Partial<Data> | null;
    if (s && typeof s === 'object') return { best: s.best || {}, assisted: s.assisted || {}, time: s.time || {}, flawless: s.flawless || {}, swift: s.swift || {}, onTime: s.onTime || {}, seen: Array.isArray(s.seen) ? s.seen : [] };
    return { best: {}, assisted: {}, time: {}, flawless: {}, swift: {}, onTime: {}, seen: [] };
  };
  const [data, setData] = createStore<Data>(parse(null));
  /** Takes in progress made elsewhere, the best of both sides; tells whether anything changed. */
  const merge = (other: Partial<Data>): boolean => {
    let changed = false;
    for (const [id, n] of Object.entries(other.best ?? {})) {
      if (!Number.isInteger(n) || n < 0 || (data.best[id] != null && data.best[id] <= n)) continue;
      setData('best', id, n);
      changed = true;
    }
    for (const [id, n] of Object.entries(other.assisted ?? {})) {
      if (!Number.isInteger(n) || n < 0 || (data.assisted[id] != null && data.assisted[id] <= n)) continue;
      setData('assisted', id, n);
      changed = true;
    }
    for (const [id, n] of Object.entries(other.time ?? {})) {
      if (!Number.isInteger(n) || n < 0 || data.best[id] == null || (data.time[id] != null && data.time[id] <= n)) continue;
      setData('time', id, n);
      changed = true;
    }
    for (const key of ['flawless', 'swift', 'onTime'] as const) {
      for (const [id, on] of Object.entries(other[key] ?? {})) {
        // the badges need a win without a tip; on time counts with one too
        if (on !== true || data[key][id] || (data.best[id] == null && (key !== 'onTime' || data.assisted[id] == null))) continue;
        setData(key, id, true);
        changed = true;
      }
    }
    const fresh = (Array.isArray(other.seen) ? other.seen : []).filter((f) => typeof f === 'string' && !data.seen.includes(f));
    if (fresh.length) { setData('seen', [...data.seen, ...fresh]); changed = true; }
    return changed;
  };
  // another tab's results: the same merge, so neither tab takes away what the other won
  const shelf = openShelf(KEY, (stored) => {
    const more = merge(parse(stored));
    if (more) setRevision((r) => r + 1);
    return more;
  }, storage);
  setData(parse(shelf.read()));
  const [revision, setRevision] = createSignal(0);
  const listeners = new Set<() => void>();
  const write = () => { shelf.catchUp(); shelf.write(unwrap(data)); setRevision((r) => r + 1); };
  const persist = () => { write(); for (const f of listeners) f(); };
  /** The result shown: the fewest mistakes of a win without a tip, else of one with a tip. */
  const best = (id: string): number | undefined => data.best[id] ?? data.assisted[id];
  const isDone = (lv: { id: string }) => best(lv.id) != null;
  /** A help card's name in the seen list, in the list's round. */
  const card = (what: string) => { const r = roundOf(data.seen); return r ? `r${r}.${what}` : what; };
  return {
    revision,
    snapshot: (): Data => JSON.parse(JSON.stringify(unwrap(data))),
    best,
    isDone,
    /** Won, but only with the help of a tip so far (its stars are silver). */
    assisted: (id: string) => data.best[id] == null && data.assisted[id] != null,
    /** The fastest win (seconds), with or without mistakes. */
    bestTime: (id: string): number | undefined => data.time[id],
    flawless: (id: string) => !!data.flawless[id],
    swift: (id: string) => !!data.swift[id],
    onTime: (id: string) => !!data.onTime[id],
    starsOf: (lv: Starred) => (best(lv.id) == null ? 0 : starsFor(lv, best(lv.id)!)),
    seen: (what: string) => data.seen.includes(card(what)),
    markSeen(what: string) { if (!data.seen.includes(card(what))) { setData('seen', [...data.seen, card(what)]); persist(); } },
    /**
     * Forgets every help card seen, so each comes up again where a level needs it: here and, once synced, on every
     * device of the account. round: which time this is (1, then 2 …). Asked on several devices, it happens once: a
     * list that is in that round already keeps its cards.
     */
    forgetSeen(round: number) { if (roundOf(data.seen) < round) { setData('seen', [...data.seen, `round.${round}`]); persist(); } },
    /**
     * A win with `mistakes` in `seconds` (the timer's). onTime: a daily challenge won on its own day. usedTip: a win
     * with a tip is kept only while the level has no win without one, and earns no badge and no best time.
     */
    recordWin(lv: Starred, mistakes: number, seconds: number, onTime = false, usedTip = false) {
      const stars = starsFor(lv, mistakes);
      if (onTime) setData('onTime', lv.id, true);
      if (usedTip) {
        const shown = best(lv.id);
        const kept = data.best[lv.id] == null && (data.assisted[lv.id] == null || mistakes < data.assisted[lv.id]);
        if (kept) setData('assisted', lv.id, mistakes);
        persist();
        return { stars, isBest: kept, hadBest: shown != null, flawless: false, hadFlawless: !!data.flawless[lv.id], swift: false, hadSwift: !!data.swift[lv.id] };
      }
      const prev = data.best[lv.id];
      const isBest = prev == null || mistakes < prev;
      if (isBest) setData('best', lv.id, mistakes);
      const prevTime = data.time[lv.id];
      if (prevTime == null || seconds < prevTime) setData('time', lv.id, seconds);
      const hadFlawless = !!data.flawless[lv.id], hadSwift = !!data.swift[lv.id];
      const flawless = mistakes === 0, swift = flawless && seconds <= lv.par;
      if (flawless) setData('flawless', lv.id, true);
      if (swift) setData('swift', lv.id, true);
      persist();
      return { stars, isBest, hadBest: prev != null, flawless, hadFlawless, swift, hadSwift };
    },
    /** Takes in the progress merged on the server (the best of both sides); tells whether anything changed. */
    absorb(other: Partial<Data>): boolean {
      const changed = merge(other);
      if (changed) write(); // not a change of this device's own: nothing to send back
      return changed;
    },
    onChange(f: () => void) { listeners.add(f); return () => listeners.delete(f); },
    /** The first level not won yet (the last one when all are). */
    nextUp(list: { id: string }[]) { const i = list.findIndex((l) => !isDone(l)); return i < 0 ? list.length - 1 : i; },
    /** A level opens once the one before is won, and stays open once won itself (the campaign's order may change). */
    isPlayable(list: { id: string }[], i: number) { return i === 0 || isDone(list[i - 1]) || isDone(list[i]); },
  };
}

export const save = createSave();

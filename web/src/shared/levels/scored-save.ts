// Saved progress of a game whose levels are won with points (Bubbles, Jewels), keyed by level id: the best score of a win,
// Flawless (three stars without undo), the second badge without undo (`optimal`: Bubbles' Optimal, Jewels' Gem Cutter), the daily challenges won on
// their own day (onTime) and the help cards already seen. Synced with the account like Crates' (shared/sync.ts).
import { createSignal } from 'solid-js';
import { createStore, unwrap } from 'solid-js/store';
import { openShelf } from '../tabs';

type Data = { best: Record<string, number>; flawless: Record<string, boolean>; optimal: Record<string, boolean>; onTime: Record<string, boolean>; seen: string[] };

/** What the save has to know of a level. */
type Scored = { id: string };

/**
 * `key`: where it is kept. `starsFor`: the stars of a score. `over`: by how much a win with `count` (Bubbles: shots, Jewels:
 * special jewels made) is better than the second badge asks for; below 0 it is not earned. `quick`: that badge asks only
 * for a win without undo, whatever its stars (Bubbles: three of them).
 */
export function createScoredSave<L extends Scored>({ key: KEY, starsFor, over, quick = false }: { key: string; starsFor: (lv: L, score: number) => number; over: (lv: L, count: number) => number; quick?: boolean }, storage?: Storage) {
  const parse = (stored: unknown): Data => {
    const s = stored as Partial<Data> | null;
    if (s && typeof s === 'object') return { best: s.best || {}, flawless: s.flawless || {}, optimal: s.optimal || {}, onTime: s.onTime || {}, seen: Array.isArray(s.seen) ? s.seen : [] };
    return { best: {}, flawless: {}, optimal: {}, onTime: {}, seen: [] };
  };
  const [data, setData] = createStore<Data>(parse(null));
  /** Takes in progress made elsewhere, the best of both sides; tells whether anything changed. */
  const merge = (other: Partial<Data>): boolean => {
    let changed = false;
    for (const [id, score] of Object.entries(other.best ?? {})) {
      if (!Number.isInteger(score) || score < 1 || (data.best[id] != null && data.best[id] >= score)) continue;
      setData('best', id, score);
      changed = true;
    }
    for (const key of ['flawless', 'optimal', 'onTime'] as const) {
      for (const [id, on] of Object.entries(other[key] ?? {})) {
        if (on !== true || data[key][id] || data.best[id] == null) continue;
        setData(key, id, true);
        changed = true;
      }
    }
    const fresh = (Array.isArray(other.seen) ? other.seen : []).filter((f) => typeof f === 'string' && !data.seen.includes(f));
    if (fresh.length) {
      setData('seen', [...data.seen, ...fresh]);
      changed = true;
    }
    return changed;
  };
  // another tab's results: the same merge, so neither tab takes away what the other won
  const shelf = openShelf(KEY, (stored) => {
    const more = merge(parse(stored));
    if (more) setRevision((r) => r + 1);
    return more;
  }, storage);
  setData(parse(shelf.read()));
  const [revision, setRevision] = createSignal(0); // bumped on every change (the achievements follow it)
  const listeners = new Set<() => void>();
  const write = () => { shelf.catchUp(); shelf.write(unwrap(data)); setRevision((r) => r + 1); };
  /** A change made on this device: kept, and the account is told (sync). */
  const persist = () => { write(); for (const f of listeners) f(); };
  const best = (id: string): number | undefined => data.best[id];
  const isDone = (lv: { id: string }) => best(lv.id) != null;
  return {
    revision,
    /** A plain copy of the progress (the achievements read it). */
    snapshot: (): Data => JSON.parse(JSON.stringify(unwrap(data))),
    best,
    isDone,
    flawless: (id: string) => !!data.flawless[id],
    /** The second badge. Kept once earned. */
    optimal: (id: string) => !!data.optimal[id],
    /** A daily challenge won on its own day. Kept once earned. */
    onTime: (id: string) => !!data.onTime[id],
    starsOf: (lv: L) => (best(lv.id) == null ? 0 : starsFor(lv, best(lv.id)!)),
    seen: (what: string) => data.seen.includes(what),
    markSeen(what: string) { if (!data.seen.includes(what)) { setData('seen', [...data.seen, what]); persist(); } },
    /**
     * A win with `score` points and `count` for the second badge (`over`). flawless: three stars without undo; optimal: that (or,
     * with `quick`, any win without undo) with the count the badge asks for; beyond: with a better one. onTime: a daily challenge won on its
     * own day.
     */
    recordWin(lv: L, score: number, count: number, usedUndo: boolean, onTime = false) {
      const stars = starsFor(lv, score);
      if (stars >= 1 && onTime) setData('onTime', lv.id, true);
      const prev = best(lv.id);
      if (stars < 1) return { stars, isBest: false, hadBest: prev != null, flawless: false, hadFlawless: !!data.flawless[lv.id], optimal: false, hadOptimal: !!data.optimal[lv.id], beyond: false };
      const hadFlawless = !!data.flawless[lv.id];
      const isBest = prev == null || score > prev;
      if (isBest) setData('best', lv.id, score);
      const flawless = stars === 3 && !usedUndo;
      if (flawless) setData('flawless', lv.id, true);
      const optimal = (quick ? !usedUndo : flawless) && over(lv, count) >= 0;
      const hadOptimal = !!data.optimal[lv.id];
      if (optimal) setData('optimal', lv.id, true);
      persist();
      return { stars, isBest, hadBest: prev != null, flawless, hadFlawless, optimal, hadOptimal, beyond: !usedUndo && over(lv, count) > 0 };
    },
    /** Takes in the progress merged on the server (the best of both sides); tells whether anything changed. */
    absorb(other: Partial<Data>): boolean {
      const changed = merge(other);
      if (changed) write(); // not a change of this device's own: nothing to send back
      return changed;
    },
    /** Calls f after every change made on this device. */
    onChange(f: () => void) {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    /** The first level not solved yet (the last one when all are). */
    nextUp(list: L[]) { const i = list.findIndex((l) => !isDone(l)); return i < 0 ? list.length - 1 : i; },
    /** A level opens once the one before is solved, and stays open once solved itself. */
    isPlayable(list: L[], i: number) { return i === 0 || isDone(list[i - 1]!) || isDone(list[i]!); },
  };
}

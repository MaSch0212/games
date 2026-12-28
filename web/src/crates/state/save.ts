// Saved progress (campaign and endless levels share one record, keyed by level id).
import { createStore, unwrap } from 'solid-js/store';
import { openShelf } from '../../shared/tabs';
import { starsFor } from '../core/engine.js';
import type { LevelDef } from './types';

const KEY = 'games.crates.v2';
// best: fewest moves of a win without tips; assisted: fewest moves of a win with a tip (kept while there is no win
// without); flawless: a win with 3 stars and without undo; optimal: a flawless win in the best possible number of moves;
// filled: the Optimal badge was given to the results from before it was stored (see fillOptimal); onTime: daily
// challenges solved on their own day (in this device's time zone)
export type Data = {
  best: Record<string, number>; flawless: Record<string, boolean>; seen: string[];
  assisted: Record<string, number>; optimal: Record<string, boolean>; onTime: Record<string, boolean>; filled?: boolean;
};
const flags = (x: unknown): Record<string, boolean> => (x && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, boolean> : {});
const counts = (x: unknown): Record<string, number> => (x && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, number> : {});

/** `key`: where it is kept (Escape and Marbles save the same things, under keys of their own). `starsOfResult`: the stars of a result (Marbles has its own rule). */
export function createSave<L extends Pick<LevelDef, 'id' | 'par'> = Pick<LevelDef, 'id' | 'par'>>(storage?: Storage, key = KEY, starsOfResult: (result: number, def: L) => number = (n, l) => starsFor(n, l.par)) {
  const parse = (stored: unknown): Data => {
    const s = stored as Partial<Data> | null;
    if (s && typeof s === 'object') {
      return {
        best: s.best || {}, flawless: s.flawless || {}, seen: Array.isArray(s.seen) ? s.seen : [], assisted: counts(s.assisted),
        optimal: flags(s.optimal), onTime: flags(s.onTime), filled: s.filled === true,
      };
    }
    return { best: {}, flawless: {}, seen: [], assisted: {}, optimal: {}, onTime: {} };
  };
  const [data, setData] = createStore<Data>(parse(null));
  /** Takes in progress made elsewhere, the best of both sides; tells whether anything changed. */
  const merge = (other: Partial<Data>): boolean => {
    let changed = false;
    for (const [id, moves] of Object.entries(other.best ?? {})) {
      if (!Number.isInteger(moves) || moves < 1 || (data.best[id] != null && data.best[id] <= moves)) continue;
      setData('best', id, moves);
      changed = true;
    }
    for (const [id, on] of Object.entries(other.flawless ?? {})) {
      if (on !== true || data.flawless[id] || data.best[id] == null) continue;
      setData('flawless', id, true);
      changed = true;
    }
    for (const [id, on] of Object.entries(other.optimal ?? {})) {
      if (on !== true || data.optimal[id] || data.best[id] == null) continue;
      setData('optimal', id, true);
      changed = true;
    }
    for (const [id, on] of Object.entries(other.onTime ?? {})) {
      if (on !== true || data.onTime[id]) continue;
      setData('onTime', id, true);
      changed = true;
    }
    for (const [id, moves] of Object.entries(other.assisted ?? {})) {
      if (!Number.isInteger(moves) || moves < 1 || (data.assisted[id] != null && data.assisted[id] <= moves)) continue;
      setData('assisted', id, moves);
      changed = true;
    }
    const fresh = (Array.isArray(other.seen) ? other.seen : []).filter((f) => typeof f === 'string' && !data.seen.includes(f));
    if (fresh.length) {
      setData('seen', [...data.seen, ...fresh]);
      changed = true;
    }
    return changed;
  };
  // another tab's results: the same merge, so neither tab takes away what the other won
  const shelf = openShelf(key, (stored) => {
    const more = merge(parse(stored));
    if ((stored as Partial<Data>).filled === true) setData('filled', true);
    return more;
  }, storage);
  setData(parse(shelf.read()));
  const listeners = new Set<() => void>();
  const write = () => { shelf.catchUp(); shelf.write(unwrap(data)); };
  const persist = () => {
    write();
    listeners.forEach((f) => f());
  };

  /** The result shown for a level: the best win without tips, else the best win with one. */
  const shown = (id: string): number | undefined => data.best[id] ?? data.assisted[id];
  const isDone = (lv: { id: string }) => shown(lv.id) != null;
  const starsOf = (def: L): number => (shown(def.id) == null ? 0 : starsOfResult(shown(def.id)!, def));

  return {
    best: shown,
    /** Solved, but only with the help of a tip so far. */
    assisted: (id: string) => data.best[id] == null && data.assisted[id] != null,
    flawless: (id: string) => !!data.flawless[id],
    /**
     * Solved in one go without a tip and without undo, in the best possible number of moves (or fewer, should the solver
     * have missed a shorter way). Kept once earned, like Flawless.
     */
    optimal: (id: string) => !!data.optimal[id],
    /** A daily challenge solved on its own day (with or without a tip). Kept once earned. */
    onTime: (id: string) => !!data.onTime[id],
    seen: (feature: string) => data.seen.includes(feature),
    markSeen(features: string[]) {
      const fresh = features.filter((f) => !data.seen.includes(f));
      if (!fresh.length) return;
      setData('seen', [...data.seen, ...fresh]);
      persist();
    },
    /**
     * A win with a tip is kept only while the level has no win without one, and never earns a badge. Optimal also
     * needs a win without undo: it comes only with Flawless.
     * newBest compares with the result shown before. onTime: a daily challenge won on its own day.
     */
    recordWin(def: L, moves: number, usedUndo: boolean, usedTip = false, onTime = false) {
      const stars: number = starsOfResult(moves, def);
      if (onTime) setData('onTime', def.id, true);
      if (usedTip) {
        const prev = shown(def.id);
        const kept = data.best[def.id] == null && (data.assisted[def.id] == null || moves < data.assisted[def.id]);
        if (kept) setData('assisted', def.id, moves);
        persist();
        return { isBest: kept, hadBest: prev != null, stars, flawless: false, optimal: false };
      }
      const prev = data.best[def.id];
      const isBest = prev == null || moves < prev;
      const flawless = !usedUndo && stars === 3;
      const optimal = flawless && def.par > 0 && moves <= def.par;
      if (isBest) setData('best', def.id, moves);
      if (flawless) setData('flawless', def.id, true);
      if (optimal) setData('optimal', def.id, true);
      persist();
      return { isBest, hadBest: prev != null, stars, flawless, optimal };
    },
    /** Whether fillOptimal already ran on this device. */
    optimalFilled: () => !!data.filled,
    /**
     * Once per device: the Optimal badge for results from before it was stored (up to 1.0.0), on every level with the
     * Flawless badge whose best result is at most its best possible number of moves. Both may come from different wins,
     * so this is generous, like the server's migration of the accounts.
     */
    fillOptimal(levels: { id: string; par: number }[]) {
      if (data.filled) return;
      for (const l of levels) {
        const best = data.best[l.id];
        if (l.par > 0 && data.flawless[l.id] && best != null && best <= l.par && !data.optimal[l.id]) setData('optimal', l.id, true);
      }
      setData('filled', true);
      persist();
    },
    isDone,
    starsOf,
    /** A copy of everything, for syncing. */
    snapshot(): Data {
      const d = unwrap(data);
      return {
        best: { ...d.best }, flawless: { ...d.flawless }, seen: [...d.seen], assisted: { ...d.assisted }, optimal: { ...d.optimal },
        onTime: { ...d.onTime },
      };
    },
    /**
     * Takes in progress from elsewhere (the account): per level the fewest moves win (with and without tips apart), a
     * badge is kept once earned, and a tutorial seen anywhere counts as seen.
     * Returns whether anything changed here.
     */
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
    /**
     * A campaign level is playable when it is the first one, when the level before it is completed, or when it was
     * completed itself. Levels added in the middle of the campaign therefore never lock levels a player already reached.
     */
    isPlayable(levels: { id: string }[], i: number) {
      return i === 0 || (i > 0 && i < levels.length && (isDone(levels[i - 1]) || isDone(levels[i])));
    },
    /** The level to play next: the first playable one that is not completed (the last one when all are). */
    nextUp(levels: { id: string }[]) {
      for (let i = 0; i < levels.length; i++) if (!isDone(levels[i]) && (i === 0 || isDone(levels[i - 1]))) return i;
      return Math.max(0, levels.length - 1);
    },
  };
}

export type Save = ReturnType<typeof createSave>;
export const save = createSave();

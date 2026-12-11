// Saved progress (campaign, endless and lab levels share one record, keyed by level id).
import { createStore, unwrap } from 'solid-js/store';
import { starsFor } from '../core/engine.js';
import type { LevelDef } from './types';

const KEY = 'games.sokoban.v2';
export type Data = { best: Record<string, number>; flawless: Record<string, boolean>; seen: string[] };

export function createSave(storage?: Storage) {
  const read = (): Data => {
    try {
      const s = JSON.parse((storage ?? localStorage).getItem(KEY)!);
      if (s && typeof s === 'object') return { best: s.best || {}, flawless: s.flawless || {}, seen: Array.isArray(s.seen) ? s.seen : [] };
    } catch { /* ignore */ }
    return { best: {}, flawless: {}, seen: [] };
  };
  const [data, setData] = createStore<Data>(read());
  const listeners = new Set<() => void>();
  const write = () => {
    try { (storage ?? localStorage).setItem(KEY, JSON.stringify(unwrap(data))); } catch { /* storage unavailable */ }
  };
  const persist = () => {
    write();
    listeners.forEach((f) => f());
  };

  const isDone = (lv: { id: string }) => data.best[lv.id] != null;
  const starsOf = (def: { id: string; par: number }): number => (data.best[def.id] == null ? 0 : starsFor(data.best[def.id], def.par));

  return {
    best: (id: string): number | undefined => data.best[id],
    flawless: (id: string) => !!data.flawless[id],
    seen: (feature: string) => data.seen.includes(feature),
    markSeen(features: string[]) {
      const fresh = features.filter((f) => !data.seen.includes(f));
      if (!fresh.length) return;
      setData('seen', [...data.seen, ...fresh]);
      persist();
    },
    recordWin(def: LevelDef, moves: number, usedUndo: boolean) {
      const prev = data.best[def.id];
      const isBest = prev == null || moves < prev;
      const stars: number = starsFor(moves, def.par);
      const flawless = !usedUndo && stars === 3;
      if (isBest) setData('best', def.id, moves);
      if (flawless) setData('flawless', def.id, true);
      persist();
      return { isBest, hadBest: prev != null, stars, flawless };
    },
    isDone,
    starsOf,
    /** A copy of everything, for syncing. */
    snapshot(): Data {
      const d = unwrap(data);
      return { best: { ...d.best }, flawless: { ...d.flawless }, seen: [...d.seen] };
    },
    /**
     * Takes in progress from elsewhere (the account): per level the fewest moves win, a flawless badge is kept once
     * earned, and a tutorial seen anywhere counts as seen. Returns whether anything changed here.
     */
    absorb(other: Partial<Data>): boolean {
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
      const fresh = (Array.isArray(other.seen) ? other.seen : []).filter((f) => typeof f === 'string' && !data.seen.includes(f));
      if (fresh.length) {
        setData('seen', [...data.seen, ...fresh]);
        changed = true;
      }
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

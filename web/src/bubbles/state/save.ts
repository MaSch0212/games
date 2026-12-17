// Saved progress of Bubbles, keyed by level id: the most bubbles left at a win, Flawless (three stars without undo),
// Par (no more shots than the best solution known, par, without undo) and the help cards already seen.
import { createStore, unwrap } from 'solid-js/store';
import { starsFor } from '../core/engine.js';
import type { BubbleLevel } from '../levels';

const KEY = 'games.bubbles.v1';
type Data = { best: Record<string, number>; flawless: Record<string, boolean>; par: Record<string, boolean>; seen: string[] };

export function createSave(storage?: Storage) {
  const read = (): Data => {
    try {
      const s = JSON.parse((storage ?? localStorage).getItem(KEY)!);
      if (s && typeof s === 'object') return { best: s.best || {}, flawless: s.flawless || {}, par: s.par || {}, seen: Array.isArray(s.seen) ? s.seen : [] };
    } catch { /* ignore */ }
    return { best: {}, flawless: {}, par: {}, seen: [] };
  };
  const [data, setData] = createStore<Data>(read());
  const persist = () => { try { (storage ?? localStorage).setItem(KEY, JSON.stringify(unwrap(data))); } catch { /* storage unavailable */ } };
  const best = (id: string): number | undefined => data.best[id];
  const isDone = (lv: { id: string }) => best(lv.id) != null;
  return {
    best,
    isDone,
    flawless: (id: string) => !!data.flawless[id],
    /** Won in no more shots than par, without undo. Kept once earned. */
    par: (id: string) => !!data.par[id],
    starsOf: (lv: BubbleLevel) => (best(lv.id) == null ? 0 : starsFor(lv, best(lv.id)!)),
    seen: (what: string) => data.seen.includes(what),
    markSeen(what: string) { if (!data.seen.includes(what)) { setData('seen', [...data.seen, what]); persist(); } },
    /**
     * A win with `left` bubbles left in the cannon. par: no more shots than par without undo (it always comes with
     * Flawless: par shots leave more bubbles than three stars need); underPar: fewer shots than par.
     */
    recordWin(lv: BubbleLevel, left: number, usedUndo: boolean) {
      const stars = starsFor(lv, left);
      const prev = best(lv.id);
      const isBest = prev == null || left > prev;
      if (isBest) setData('best', lv.id, left);
      const flawless = stars === 3 && !usedUndo;
      if (flawless) setData('flawless', lv.id, true);
      const shots = lv.shots - left;
      const par = !usedUndo && shots <= lv.par;
      const hadPar = !!data.par[lv.id];
      if (par) setData('par', lv.id, true);
      persist();
      return { stars, isBest, hadBest: prev != null, flawless, par, hadPar, underPar: !usedUndo && shots < lv.par };
    },
    /** The first level not solved yet (the last one when all are). */
    nextUp(list: BubbleLevel[]) { const i = list.findIndex((l) => !isDone(l)); return i < 0 ? list.length - 1 : i; },
    /** A level opens once the one before is solved. */
    isPlayable(list: BubbleLevel[], i: number) { return i === 0 || isDone(list[i - 1]); },
  };
}

export const save = createSave();

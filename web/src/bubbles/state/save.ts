// Saved progress of Bubbles, keyed by level id: the best score of a win, Flawless (three stars without undo), Optimal
// (three stars in no more shots than the best solution known, par, without undo) and the help cards already seen.
// v2: scores instead of the bubbles left (Bubbles is in Beta; the old progress starts over).
import { createSignal } from 'solid-js';
import { createStore, unwrap } from 'solid-js/store';
import { starsFor } from '../core/engine.js';
import type { BubbleLevel } from '../levels';

const KEY = 'games.bubbles.v2';
type Data = { best: Record<string, number>; flawless: Record<string, boolean>; optimal: Record<string, boolean>; seen: string[] };

export function createSave(storage?: Storage) {
  const read = (): Data => {
    try {
      const s = JSON.parse((storage ?? localStorage).getItem(KEY)!);
      if (s && typeof s === 'object') return { best: s.best || {}, flawless: s.flawless || {}, optimal: s.optimal || {}, seen: Array.isArray(s.seen) ? s.seen : [] };
    } catch { /* ignore */ }
    return { best: {}, flawless: {}, optimal: {}, seen: [] };
  };
  const [data, setData] = createStore<Data>(read());
  const [revision, setRevision] = createSignal(0); // bumped on every change (the achievements follow it)
  const persist = () => { try { (storage ?? localStorage).setItem(KEY, JSON.stringify(unwrap(data))); } catch { /* storage unavailable */ } setRevision((r) => r + 1); };
  const best = (id: string): number | undefined => data.best[id];
  const isDone = (lv: { id: string }) => best(lv.id) != null;
  return {
    revision,
    /** A plain copy of the progress (the achievements read it). */
    snapshot: (): Data => JSON.parse(JSON.stringify(unwrap(data))),
    best,
    isDone,
    flawless: (id: string) => !!data.flawless[id],
    /** Won with three stars in no more shots than par, without undo. Kept once earned. */
    optimal: (id: string) => !!data.optimal[id],
    starsOf: (lv: BubbleLevel) => (best(lv.id) == null ? 0 : starsFor(lv, best(lv.id)!)),
    seen: (what: string) => data.seen.includes(what),
    markSeen(what: string) { if (!data.seen.includes(what)) { setData('seen', [...data.seen, what]); persist(); } },
    /**
     * A win with `score` points in `shots` shots. flawless: three stars without undo; optimal: that, in no more shots
     * than par; beyond: fewer shots than par, without undo.
     */
    recordWin(lv: BubbleLevel, score: number, shots: number, usedUndo: boolean) {
      const stars = starsFor(lv, score);
      const prev = best(lv.id);
      if (stars < 1) return { stars, isBest: false, hadBest: prev != null, flawless: false, hadFlawless: !!data.flawless[lv.id], optimal: false, hadOptimal: !!data.optimal[lv.id], beyond: false };
      const hadFlawless = !!data.flawless[lv.id];
      const isBest = prev == null || score > prev;
      if (isBest) setData('best', lv.id, score);
      const flawless = stars === 3 && !usedUndo;
      if (flawless) setData('flawless', lv.id, true);
      const optimal = flawless && shots <= lv.par;
      const hadOptimal = !!data.optimal[lv.id];
      if (optimal) setData('optimal', lv.id, true);
      persist();
      return { stars, isBest, hadBest: prev != null, flawless, hadFlawless, optimal, hadOptimal, beyond: !usedUndo && shots < lv.par };
    },
    /** The first level not solved yet (the last one when all are). */
    nextUp(list: BubbleLevel[]) { const i = list.findIndex((l) => !isDone(l)); return i < 0 ? list.length - 1 : i; },
    /** A level opens once the one before is solved. */
    isPlayable(list: BubbleLevel[], i: number) { return i === 0 || isDone(list[i - 1]); },
  };
}

export const save = createSave();

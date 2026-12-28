// Tips, and whether a position can still be won, from a web worker (workers/tip-worker.js) started when first asked.
import { compile } from '../core/board.js';
import { findTip } from '../core/tips.js';
import type { Layout, State, Tap } from '../core/types';
import { copyLayout } from '../state/server-level';

export type Found = { status: 'ok' | 'stuck' | 'unknown'; tap?: Tap };
/** A small search, for the question whether it can still be won. */
export const QUICK = { beam: 300, ms: 2500 };

export function createTipFinder(level: Layout) {
  const plain = copyLayout(level);
  let worker: Worker | null | undefined, id = 0; // undefined: not started yet; null: workers do not work here
  const waiting = new Map<number, (r: Found) => void>();
  function start() {
    try { worker = new Worker(new URL('../workers/tip-worker.js', import.meta.url), { type: 'module' }); }
    catch { worker = null; return; }
    worker.onmessage = (e) => { const { id: of, ...r } = e.data; waiting.get(of)?.(r); waiting.delete(of); };
    worker.onerror = (e) => {
      console.error('Marbles: the worker for tips failed', e.message);
      worker?.terminate();
      worker = null;
      for (const done of waiting.values()) done({ status: 'unknown' });
      waiting.clear();
    };
  }
  /** quick: only whether it can still be won, with a small search. */
  function find(state: State, quick = false): Promise<Found> {
    if (worker === undefined) start();
    if (!worker) return new Promise((done) => setTimeout(() => done(findTip(compile(plain), state, quick ? { beam: 60, ms: 200 } : undefined)), 0));
    const of = ++id;
    return new Promise((done) => { waiting.set(of, done); worker!.postMessage({ id: of, level: plain, state, quick: quick ? QUICK : undefined }); });
  }
  return { find, destroy() { worker?.terminate(); worker = null; waiting.clear(); } };
}

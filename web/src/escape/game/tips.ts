// Tips, and whether a position can still be won, from a web worker (workers/tip-worker.js) started when first asked.
import { compile } from '../core/board.js';
import { findTip } from '../core/tips.js';
import type { Layout, Move, State } from '../core/types';

export type Found = { status: 'ok' | 'stuck' | 'unknown'; move?: Move };

export function createTipFinder(level: Layout) {
  const plain: Layout = { rows: level.rows, blocks: level.blocks, kinds: level.kinds, exits: level.exits };
  let worker: Worker | null | undefined, id = 0; // undefined: not started yet; null: workers do not work here
  const waiting = new Map<number, (r: Found) => void>();
  function start() {
    try { worker = new Worker(new URL('../workers/tip-worker.js', import.meta.url), { type: 'module' }); }
    catch { worker = null; return; }
    worker.onmessage = (e) => { const { id: of, ...r } = e.data; waiting.get(of)?.(r); waiting.delete(of); };
    worker.onerror = (e) => {
      console.error('Escape: the worker for tips failed', e.message);
      worker?.terminate();
      worker = null;
      for (const done of waiting.values()) done({ status: 'unknown' });
      waiting.clear();
    };
  }
  /** quick: only whether it can still be won, with a small search. */
  function find(state: State, quick = false): Promise<Found> {
    if (worker === undefined) start();
    if (!worker) return new Promise((done) => setTimeout(() => done(findTip(compile(plain), state, quick ? { maxStates: 20000, ms: 200 } : undefined)), 0));
    const of = ++id;
    return new Promise((done) => { waiting.set(of, done); worker!.postMessage({ id: of, level: plain, state, quick }); });
  }
  return { find, destroy() { worker?.terminate(); worker = null; waiting.clear(); } };
}

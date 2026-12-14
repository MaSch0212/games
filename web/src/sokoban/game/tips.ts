// Finds tips in a web worker, started on the first tip asked for. Without workers the search runs on the page.
import { parseLevel, stateKey } from '../core/engine.js';
import { findTip } from '../core/hint.js';
import { stats } from './stats';

export type Tip = {
  route: number[];
  dir: number;
  kind: 'push' | 'teleport' | 'key' | 'lock' | 'crumble' | 'latch' | 'pull' | 'magnet' | 'belt' | 'walk';
  from: number;
  to: number;
  box: { from: number; to: number } | null;
};
export type TipResult = { status: 'ok'; tip: Tip } | { status: 'stuck' | 'unknown' };

/** Everything in a position but the player: a tip stays valid while this does not change. */
export const boardKey = (state: unknown) => stateKey(state).replace(/^[^|]*\|/, '');

export function createTipFinder() {
  let worker: Worker | null | undefined; // undefined: not started yet
  let id = 0;
  const waiting = new Map<number, (r: TipResult) => void>();

  const start = () => {
    try { worker = new Worker(new URL('../workers/hint-worker.js', import.meta.url), { type: 'module' }); }
    catch { worker = null; return; }
    worker.onmessage = (e) => {
      const { id: rid, ms, ...r } = e.data;
      stats.tipMs += ms ?? 0;
      waiting.get(rid)?.(r as TipResult);
      waiting.delete(rid);
    };
    worker.onerror = () => {
      worker?.terminate();
      worker = null;
      for (const done of waiting.values()) done({ status: 'unknown' });
      waiting.clear();
    };
  };

  return {
    find(rows: string[], state: unknown): Promise<TipResult> {
      if (worker === undefined) start();
      if (!worker) {
        return new Promise((done) => setTimeout(() => done(findTip(parseLevel(rows), state) as TipResult), 0));
      }
      const rid = ++id;
      return new Promise((done) => {
        waiting.set(rid, done);
        worker!.postMessage({ id: rid, rows, state });
      });
    },
    destroy() {
      worker?.terminate();
      worker = null;
      waiting.clear();
    },
  };
}

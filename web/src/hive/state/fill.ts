// The editor's Generate: a level made into the comb the player drew (core/check.js fillShape), in a few web workers
// with seeds of their own (as Endless's): the first that hits the difficulty wins, else the closest any found.
import { targetTier, BUDGET } from '../core/endless.js';
import type { Custom } from './endless';
import type { Layout } from './mine';

type WorkerLike = { postMessage(m: unknown): void; terminate(): void; onmessage: ((e: MessageEvent) => void) | null; onerror: ((e: ErrorEvent) => void) | null };
type Filled = Layout & { tier: number; exact: boolean };

const spawnWorker = (): WorkerLike => new Worker(new URL('../workers/fill-worker.js', import.meta.url), { type: 'module' });
const WORKERS = typeof navigator === 'undefined' ? 1 : Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));

/** Fills `level`'s comb with a level of `choice` (difficulty and clues): { promise (null: none found), cancel }. */
export function fill(level: Layout, choice: Custom, { spawn = spawnWorker, workers = WORKERS } = {}) {
  const tier = targetTier(Math.random, choice.difficulty);
  const running = new Set<WorkerLike>();
  let best: Filled | null = null, settled = false, pending = 0;
  let resolve!: (g: Filled | null) => void;
  const promise = new Promise<Filled | null>((r) => { resolve = r; });
  const finish = (g: Filled | null) => {
    if (settled) return;
    settled = true;
    for (const w of running) w.terminate();
    running.clear();
    resolve(g);
  };
  const answered = (w: WorkerLike, got: Filled | null) => {
    if (settled || !running.delete(w)) return;
    w.terminate();
    pending--;
    if (got?.exact) return finish(got);
    if (got && (!best || Math.abs(got.tier - tier) < Math.abs(best.tier - tier))) best = got;
    if (!pending) finish(best);
  };
  for (let i = 0; i < workers; i++) {
    try {
      const w = spawn();
      w.onmessage = (e) => { if (e.data.type === 'done') answered(w, e.data.level); };
      w.onerror = () => answered(w, null);
      running.add(w);
      pending++;
      w.postMessage({ level, tier, feats: [...choice.feats], seed: Math.floor(Math.random() * 2 ** 31), timeMs: Math.min(20000, BUDGET[tier - 1]) });
    } catch { break; }
  }
  if (!pending) finish(null);
  return { promise, cancel: () => finish(null) };
}

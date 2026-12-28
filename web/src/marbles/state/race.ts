// Several web workers look for one level, each with a seed of its own: the first that finds one exactly as asked wins,
// else the one nearest to the difficulty. For Endless and for the editor's Generate.
import type { Made } from '../core/types';

type WorkerLike = { postMessage(m: unknown): void; terminate(): void; onmessage: ((e: MessageEvent) => void) | null; onerror: ((e: ErrorEvent) => void) | null };
export type Spawn = () => WorkerLike;

const seed = () => Math.floor(Math.random() * 2 ** 31);

/** `how`: what each worker is told, besides its seed; `here`: makes the level on this thread, where no worker starts. */
export function race(how: object, tier: number, { spawn, workers, here }: { spawn: Spawn; workers: number; here: (seed: number) => Made | null }) {
  const running = new Set<WorkerLike>();
  let best: Made | null = null, settled = false, pending = 0;
  let resolve!: (g: Made | null) => void;
  const promise = new Promise<Made | null>((r) => { resolve = r; });
  const finish = (g: Made | null) => {
    if (settled) return;
    settled = true;
    for (const w of running) w.terminate();
    running.clear();
    resolve(g);
  };
  const answered = (w: WorkerLike, got: Made | null) => {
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
      w.onerror = (e) => { console.error('Marbles: a worker that makes levels failed', e.message); answered(w, null); };
      running.add(w);
      pending++;
      w.postMessage({ ...how, seed: seed() });
    } catch { break; }
  }
  if (!pending) setTimeout(() => finish(here(seed())), 0);
  return { promise, cancel: () => finish(null) };
}

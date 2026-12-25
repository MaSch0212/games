// Checks levels from the editor in a web worker (core/check.js): whether a way to win is found, the moves, craft, the star
// lines and the difficulty. Results are kept for the session, so asking again for the same level is instant. As Bubbles'.
import { checkLevel } from '../core/check.js';
import { copyLayout, layoutKey, type JewelCheck, type Layout } from './mine';

export type CheckResult = Exclude<JewelCheck, { status: 'invalid' }> | { status: 'invalid'; errors: string[] };

type Job = { id: number; key: string; level: Layout; resolve: (r: CheckResult | null) => void };

const done = new Map<string, CheckResult>();
const running = new Map<string, Promise<CheckResult | null>>();
let worker: Worker | null | undefined; // undefined: not started yet; null: workers do not work here
let queue: Job[] = [];
let nextId = 0;

function start() {
  try { worker = new Worker(new URL('../workers/check-worker.js', import.meta.url), { type: 'module' }); }
  catch { worker = null; return; }
  worker.onmessage = (e) => {
    const job = queue.find((j) => j.id === e.data.id);
    queue = queue.filter((j) => j !== job);
    job?.resolve(e.data.result);
  };
  worker.onerror = () => {
    worker?.terminate();
    worker = null;
    for (const j of queue) j.resolve({ status: 'unknown' });
    queue = [];
  };
}

/** Stops the worker; what it was doing answers null. */
function abort() {
  worker?.terminate();
  worker = undefined;
  for (const j of queue) { running.delete(j.key); j.resolve(null); }
  queue = [];
}

/** The result for a level if it is known already. */
export const knownCheck = (l: Layout): CheckResult | undefined => done.get(layoutKey(l));

/**
 * Checks a level. With replace (the editor, after every change), checks of other levels still running are dropped and
 * answer null, so the newest one never waits behind an old one.
 */
export function check(level: Layout, { replace = false } = {}): Promise<CheckResult | null> {
  const k = layoutKey(level);
  const known = done.get(k);
  if (known) return Promise.resolve(known);
  if (replace && queue.some((j) => j.key !== k)) abort();
  const pending = running.get(k);
  if (pending) return pending;
  if (worker === undefined) start();
  const copy = copyLayout(level);
  const p = new Promise<CheckResult | null>((resolve) => {
    if (!worker) { setTimeout(() => resolve(checkLevel(copy) as CheckResult), 0); return; }
    const job = { id: ++nextId, key: k, level: copy, resolve };
    queue.push(job);
    worker.postMessage({ id: job.id, level: copy });
  }).then((r) => {
    if (running.get(k) === p) running.delete(k);
    if (r && (r.status !== 'unknown' || worker)) done.set(k, r); // a crashed worker's "unknown" may be tried again
    return r;
  });
  running.set(k, p);
  return p;
}

/** What a player's level keeps of a result (not the errors). */
export function stored(r: CheckResult): JewelCheck {
  return r.status === 'invalid' ? { status: 'invalid' } : r;
}

// Checks layouts from the editor in a web worker (core/check.js): solvable or not, the best solution and the
// difficulty. Results are kept for the session, so asking again for the same layout is instant.
import { checkLevel } from '../core/check.js';

export type CheckResult =
  | { status: 'ok'; par: number; pushes: number; path: number[]; score: number; tier: number; label: string; mech: string[] }
  | { status: 'unsolvable' | 'unknown' }
  | { status: 'invalid'; errors: string[] };

type Job = { id: number; key: string; rows: string[]; resolve: (r: CheckResult | null) => void };

const done = new Map<string, CheckResult>();
const running = new Map<string, Promise<CheckResult | null>>();
let worker: Worker | null | undefined; // undefined: not started yet; null: workers do not work here
let queue: Job[] = []; // sent to the worker, in order; the first one is being worked on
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

const key = (rows: string[]) => rows.join('\n');

/** The result for rows if it is known already. */
export const knownCheck = (rows: string[]): CheckResult | undefined => done.get(key(rows));

/**
 * Checks rows. With replace (the editor, after every change), checks of other layouts still running are dropped and
 * answer null, so the newest layout never waits behind an old one.
 */
export function check(rows: string[], { replace = false } = {}): Promise<CheckResult | null> {
  const k = key(rows);
  const known = done.get(k);
  if (known) return Promise.resolve(known);
  if (replace && queue.some((j) => j.key !== k)) abort();
  const pending = running.get(k);
  if (pending) return pending;
  if (worker === undefined) start();
  const p = new Promise<CheckResult | null>((resolve) => {
    if (!worker) { setTimeout(() => resolve(checkLevel(rows) as CheckResult), 0); return; }
    const job = { id: ++nextId, key: k, rows: [...rows], resolve };
    queue.push(job);
    worker.postMessage({ id: job.id, rows: job.rows });
  }).then((r) => {
    if (running.get(k) === p) running.delete(k);
    if (r && (r.status !== 'unknown' || worker)) done.set(k, r); // a crashed worker's "unknown" may be tried again
    return r;
  });
  running.set(k, p);
  return p;
}

/** What a player's level keeps of a result (not the solution: it is found again when wanted). */
export function stored(r: CheckResult) {
  return r.status === 'ok'
    ? { status: 'ok' as const, par: r.par, score: r.score, tier: r.tier, label: r.label, mech: [...r.mech] }
    : { status: r.status };
}

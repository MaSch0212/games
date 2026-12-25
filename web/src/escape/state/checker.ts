// Checks levels from the editor in a web worker (core/check.js): whether they can be won, in how many moves, and the
// difficulty. Results are kept for the session, so asking again for the same level is instant. As Bubbles'.
import { checkLevel } from '../core/check.js';
import type { Layout, Move } from '../core/types';
import type { EscapeCheck } from './mine';

export type CheckResult = (Extract<EscapeCheck, { status: 'ok' }> & { solution: Move[] }) | { status: 'unsolvable' | 'unknown' } | { status: 'invalid'; errors: string[] };

export type CheckInput = Layout;
type Job = { id: number; key: string; level: CheckInput; resolve: (r: CheckResult | null) => void };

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
  worker.onerror = (e) => {
    console.error('Escape: the worker that checks levels failed', e.message);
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

export const keyOf = (l: CheckInput) => JSON.stringify([l.rows, l.blocks, l.kinds, l.exits]);

/** The result for a level if it is known already. */
export const knownCheck = (l: CheckInput): CheckResult | undefined => done.get(keyOf(l));

/**
 * Checks a level. With replace (the editor, after every change), checks of other levels still running are dropped and
 * answer null, so the newest one never waits behind an old one.
 */
export function check(level: CheckInput, { replace = false } = {}): Promise<CheckResult | null> {
  const k = keyOf(level);
  const known = done.get(k);
  if (known) return Promise.resolve(known);
  if (replace && queue.some((j) => j.key !== k)) abort();
  const pending = running.get(k);
  if (pending) return pending;
  if (worker === undefined) start();
  const copy: CheckInput = { rows: [...level.rows], blocks: [...level.blocks], kinds: [...level.kinds], exits: [...level.exits] };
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

/** What a player's level keeps of a result (neither the errors nor the solution). */
export function stored(r: CheckResult): EscapeCheck {
  return r.status === 'ok'
    ? { status: 'ok', par: r.par, tier: r.tier, label: r.label, features: [...r.features] }
    : { status: r.status };
}

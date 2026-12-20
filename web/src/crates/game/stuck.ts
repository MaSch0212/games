// Stuck detection. After every move the current state is checked for solvability: a short search right away (enough for
// most positions), otherwise a long one in a web worker. A level is only declared stuck when the search has covered
// everything that can still be reached (a proof), never on a guess.
import { stateKey } from '../core/engine.js';
import { search } from '../core/solver.js';
import { stats } from './stats';

type Verdict = 'ok' | 'stuck' | 'unknown';

export function createStuckDetector(onChange: (stuck: boolean) => void) {
  let worker: Worker | null = null;
  try { worker = new Worker(new URL('../workers/stuck-worker.js', import.meta.url), { type: 'module' }); }
  catch { worker = null; }
  let L: any = null, stuck = false, timer: ReturnType<typeof setTimeout> | undefined, checkId = 0, token = 0, current = '';
  const verdicts = new Map<string, Verdict>(); // by state key, per attempt

  const set = (v: boolean) => {
    if (stuck === v) return;
    stuck = v;
    onChange(v);
  };
  if (worker) {
    worker.onmessage = (e) => {
      const m = e.data;
      stats.workerMs += m.ms ?? 0;
      if (m.lvl !== token) return;
      verdicts.set(m.key, m.result);
      if (m.key === current) set(m.result === 'stuck');
    };
    worker.onerror = () => { worker = null; };
  }

  // looking at no more than maxStates positions; 'unknown' when the search gave up
  const judge = (st: unknown, maxStates: number): Verdict => {
    const a = stats.on ? performance.now() : 0;
    const r = search(L, st, { mode: 'any', maxStates });
    if (stats.on) stats.quickMs += performance.now() - a;
    return r.solvable ? 'ok' : r.exhausted ? 'stuck' : 'unknown';
  };

  return {
    init(level: any, rows: string[]) {
      L = level;
      clearTimeout(timer);
      token++;
      verdicts.clear();
      current = stateKey(level.start);
      verdicts.set(current, 'ok'); // every shipped level is verified solvable
      set(false);
      worker?.postMessage({ type: 'init', lvl: token, rows });
    },
    isStuck: () => stuck,
    check(state: any, parentStuck: boolean, won: boolean) {
      clearTimeout(timer);
      current = stateKey(state);
      if (won) return set(false);
      const key = current;
      if (parentStuck) verdicts.set(key, 'stuck'); // anything reachable from a dead state is dead
      const known = verdicts.get(key);
      if (known) return set(known === 'stuck');
      const quick = judge(state, 2500);
      if (quick !== 'unknown') { verdicts.set(key, quick); return set(quick === 'stuck'); }
      set(false);
      if (!worker) return;
      const id = ++checkId, lvl = token;
      timer = setTimeout(() => worker?.postMessage({ type: 'check', lvl, id, key, state }), 120);
    },
    /** The verdict for any state, computed on the spot if the worker has not reported it yet. */
    verdictOf(state: unknown): Verdict {
      const key = stateKey(state);
      let v = verdicts.get(key);
      if (!v) { v = judge(state, 300000); verdicts.set(key, v); }
      return v;
    },
    destroy() {
      clearTimeout(timer);
      worker?.terminate();
      worker = null;
    },
  };
}

// Bubbles tools: candidates and finished levels in parallel (worker_threads), for build-levels.mjs and measure.mjs.
// The same file is the worker: it runs the tasks below on the core's generator.
import os from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { initialState, loadLevel, shoot, swapped } from '../../web/src/bubbles/core/engine.js';
import { candidate, judgeFor, specialChecks } from '../../web/src/bubbles/core/generator.js';
import { judge, play } from '../../web/src/bubbles/core/judge.js';
import { solvePoints } from '../../web/src/bubbles/core/solver.js';
import { validate } from './assemble.mjs';

/** The beam of a campaign level's final solve (its par). */
export const TIGHT_BEAM = 600;
/** The wide beam on a board taller than TALL_ROWS (a tall level: 600 took minutes there). */
export const TALL_BEAM = 200, TALL_ROWS = 35;
/** The longest a candidate's solve may take in the campaign build (row breakers on Expert take up to ~25 s). */
export const SOLVE_CAP_MS = 40000;

/** What a candidate's result keeps for the pool and the measurements (small: it crosses threads). */
function compact(r, ms) {
  const j = r.j ?? {};
  return {
    ok: r.ok, why: r.why, ms: Math.round(ms), t: Object.fromEntries(Object.entries(r.t).map(([k, v]) => [k, Math.round(v)])),
    level: r.level, gap: j.gap, excess: j.excess, s: r.s && { dropShare: r.s.dropShare, top1: r.s.top1, tail: r.s.tail, setup: r.s.setup },
    largest: r.info?.largest, neck: r.info?.neck, test: r.test && { pass: r.test.pass, share: r.test.share, fired: r.test.fired, greedyFirst: r.test.greedyFirst },
    want: r.want, style: r.style, uses: r.uses,
  };
}

const TASKS = {
  /** Candidates of one kind for `seeds`: opts as generator.candidate's. */
  candidates(tier, seeds, opts) {
    return seeds.map((seed) => {
      const t0 = performance.now();
      const r = candidate(tier, seed, { ...opts, deadline: Date.now() + (opts.capMs ?? SOLVE_CAP_MS) });
      return { seed, ...compact(r, performance.now() - t0) };
    });
  },
  /**
   * A chosen level's last step: par from the wide beam (kept when it needs fewer shots, or as many for more points),
   * the full judge, the special tests again, and 32 casual games on other seeds for the check.
   */
  finalize(lv, slot) {
    const t0 = performance.now();
    const def = { cols: lv.cols, rows: lv.rows, seed: lv.seed, ...(lv.pegs ? { pegs: lv.pegs } : {}), ...(lv.goal ? { goal: lv.goal } : {}), ...(lv.powers ? { powers: true } : {}) };
    const { J, room } = judgeFor(lv.tier, { tutorial: !!slot.tutorial, tall: slot.tall ?? 1 });
    const L = loadLevel({ ...def, shots: room });
    const beam = lv.rows.length > TALL_ROWS ? TALL_BEAM : TIGHT_BEAM;
    const wide = solvePoints(L, initialState(L), { beam, maxShots: lv.par });
    let st = initialState(L);
    for (const m of lv.solution) { if (m.swap) st = swapped(st); st = shoot(L, st, m.deg).state; }
    const base = { shots: lv.solution.length, points: st.score, moves: lv.solution };
    const sol = wide && (wide.shots < base.shots || (wide.shots === base.shots && wide.points > base.points)) ? wide : base;
    const j = judge(def, sol, lv.tier, { mode: 'full', J, greedy: play(L, 'greedy', 1), room });
    const why = [...j.why];
    let solution = j.solution;
    if (j.stars) {
      let c = specialChecks(def, solution, lv.tier, slot);
      if (c.why.length && sol.shots === j.par && sol.moves !== solution) {
        const again = specialChecks(def, sol.moves, lv.tier, slot);
        if (!again.why.length) { solution = sol.moves; c = again; }
      }
      why.push(...c.why);
    }
    const out = { ok: !why.length, why, parPool: lv.par, wideShots: wide?.shots ?? null, ms: Math.round(performance.now() - t0) };
    if (!j.stars) return out;
    const level = { ...lv, par: j.par, shots: j.shots, points: j.points, stars: j.stars, solution, q: +j.q.toFixed(3), beam };
    return { ...out, level, gap: j.gap, check: validate({ ...def, shots: j.shots, stars: j.stars }, 32) };
  },
};

if (!isMainThread && workerData?.bubblesPool) {
  parentPort.on('message', ({ id, task, args }) => {
    try { parentPort.postMessage({ id, result: TASKS[task](...args) }); }
    catch (e) { parentPort.postMessage({ id, error: String(e?.stack ?? e) }); }
  });
}

/** A pool of `n` workers: run(task, ...args) -> Promise of the task's result; close() ends them. */
export function createPool(n = Math.max(1, (os.availableParallelism?.() ?? os.cpus().length) - 1)) {
  const idle = [], queue = [], waiting = new Map();
  let next = 0;
  const workers = Array.from({ length: n }, () => {
    const w = new Worker(new URL(import.meta.url), { workerData: { bubblesPool: true } });
    w.on('message', ({ id, result, error }) => {
      const p = waiting.get(id);
      waiting.delete(id);
      if (error) p.reject(new Error(error)); else p.resolve(result);
      idle.push(w);
      pump();
    });
    w.on('error', (e) => { for (const p of waiting.values()) p.reject(e); });
    idle.push(w);
    return w;
  });
  function pump() {
    while (idle.length && queue.length) {
      const w = idle.pop(), job = queue.shift();
      waiting.set(job.id, job);
      w.postMessage({ id: job.id, task: job.task, args: job.args });
    }
  }
  return {
    size: n,
    run(task, ...args) {
      return new Promise((resolve, reject) => { queue.push({ id: next++, task, args, resolve, reject }); pump(); });
    },
    close: () => Promise.all(workers.map((w) => w.terminate())),
  };
}

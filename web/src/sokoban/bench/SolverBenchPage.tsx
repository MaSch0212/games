// /sokoban/bench/solver: how long the stuck check's searches take on this device. A tool for comparing versions of the
// solver (run it before and after a change, on the same device), not a page for players: English only, linked only
// from the board benchmark. The positions come from tools/make-solver-bench.mjs.
//  - Playing through: each level's best solution, move by move, checked after every move as the game does it (the
//    quick search on the spot, the long one when that cannot decide; verdicts kept per position).
//  - Detours: positions off the solution that the quick search cannot decide, each searched as the long search in the
//    worker does.
// Every verdict is compared with the one recorded, so a faster solver must still decide the same.
import { A } from '@solidjs/router';
import { createSignal, onCleanup, Show } from 'solid-js';
import { parseLevel, stateKey, step } from '../core/engine.js';
import { search } from '../core/solver.js';
import data from './solver-positions.json';

type Verdict = 'ok' | 'stuck' | 'unknown';
type Position = { id: string; n: number; moves: string; verdict: Verdict; states: number };
const verdictOf = (r: { solvable: boolean; exhausted: boolean }): Verdict => (r.solvable ? 'ok' : r.exhausted ? 'stuck' : 'unknown');
const levelNo = new Map((data.positions as Position[]).map((p) => [p.id, p.n]));

const breathe = () => new Promise((r) => setTimeout(r, 0));
// A plain loop that a JIT compiler makes about 20 times faster than an interpreter: shows whether this browser compiles
// JavaScript (iOS Lockdown Mode, for one, turns that off, together with WebAssembly).
function jsSpeed() {
  const a = new Int32Array(1 << 16);
  const t = performance.now();
  let x = 0;
  for (let k = 0; k < 400; k++) for (let i = 0; i < a.length; i++) { a[i] = (a[i] + i * k) | 0; x ^= a[i]; }
  return `simple loop ${ms(performance.now() - t)} ms (${x & 1}), WebAssembly ${typeof WebAssembly === 'object' ? 'available' : 'MISSING (JIT off? Lockdown Mode?)'}`;
}
const ms = (v: number) => (v < 10 ? v.toFixed(1) : Math.round(v).toString());

export function SolverBenchPage() {
  document.title = 'Solver benchmark';
  const [lines, setLines] = createSignal<string[]>([]);
  const [running, setRunning] = createSignal(false);
  let stopped = false;
  const say = (line: string) => setLines((l) => [...l, line]);

  async function run() {
    if (running()) return;
    setRunning(true);
    setLines([]);
    say(jsSpeed());
    await breathe();
    const t0 = performance.now();
    let mismatches = 0;

    // playing through
    let quickMs = 0, quickN = 0, longMs = 0, longN = 0, longStates = 0;
    for (const [id, sol] of Object.entries(data.solutions as Record<string, string>)) {
      const L = parseLevel((data.rows as Record<string, string[]>)[id]);
      const known = new Map<string, Verdict>([[stateKey(L.start), 'ok']]);
      let S = L.start, lq = 0, ll = 0, lln = 0;
      for (const ch of sol) {
        S = step(L, S, +ch)!.state;
        const key = stateKey(S);
        if (known.has(key)) continue;
        await breathe(); // never block the page for long: a phone reloads a page that hangs
        if (stopped) return;
        let a = performance.now();
        let r = search(L, S, { mode: 'any', maxStates: data.quick });
        lq += performance.now() - a; quickN++;
        if (verdictOf(r) === 'unknown') {
          a = performance.now();
          r = search(L, S, { mode: 'any', maxStates: data.long });
          ll += performance.now() - a; lln++; longStates += r.states;
        }
        const v = verdictOf(r);
        known.set(key, v);
        if (v !== 'ok' && v !== 'unknown') mismatches++; // every position on a best solution is solvable
      }
      quickMs += lq; longMs += ll; longN += lln;
      say(`play level ${levelNo.get(id)} (${sol.length} moves): quick ${ms(lq)} ms, long ${ms(ll)} ms (${lln}x)`);
      await breathe();
      if (stopped) return;
    }
    say(`playing through: ${ms(quickMs + longMs)} ms (quick searches ${quickN}x ${ms(quickMs)} ms, long ${longN}x ${ms(longMs)} ms)`);

    // detours
    let detourMs = 0, detourStates = 0;
    for (const p of data.positions as Position[]) {
      const L = parseLevel((data.rows as Record<string, string[]>)[p.id]);
      let S = L.start;
      for (const ch of p.moves) S = step(L, S, +ch)!.state;
      const a = performance.now();
      const r = search(L, S, { mode: 'any', maxStates: data.long });
      const took = performance.now() - a, v = verdictOf(r);
      detourMs += took; detourStates += r.states;
      const off = v !== p.verdict ? `  MISMATCH: recorded ${p.verdict}` : r.states !== p.states ? `  (recorded ${p.states} states)` : '';
      if (v !== p.verdict) mismatches++;
      say(`detour level ${p.n} +${p.moves.length}: ${v}, ${r.states} states, ${ms(took)} ms${off}`);
      await breathe();
      if (stopped) return;
    }
    say(`detours: ${ms(detourMs)} ms, ${detourStates} states, ${Math.round(detourStates / detourMs)} states/ms`);
    say(`${ms(performance.now() - t0)} ms in all, pauses between searches included; ${mismatches ? `${mismatches} MISMATCHES` : 'all verdicts as recorded'}`);
    say(navigator.userAgent);
    setRunning(false);
  }

  onCleanup(() => { stopped = true; });
  setTimeout(run, 300);

  return (
    <main style={{ padding: '12px', display: 'flex', 'flex-direction': 'column', gap: '12px', 'align-items': 'center' }}>
      <h1 style={{ margin: 0, 'font-size': '1.3rem' }}>Solver benchmark</h1>
      <p style={{ margin: 0, 'max-width': '40rem' }}>
        How long the stuck check after a move takes: playing each level's best solution through, then detours off the solution
        that only the long search can decide. Lower is better. Compare runs on the same device only. <A href="/sokoban/bench">Board benchmark</A>
      </p>
      <Show when={lines().length || running()}>
        <pre style={{ margin: 0, 'white-space': 'pre-wrap', 'max-width': '40rem', 'user-select': 'text' }}>{lines().join('\n')}{running() ? '\nrunning…' : ''}</pre>
      </Show>
      <div style={{ display: 'flex', gap: '8px' }}>
        <button type="button" disabled={running()} onClick={run}>Run again</button>
        <button type="button" disabled={running() || !lines().length} onClick={() => void navigator.clipboard?.writeText(lines().join('\n'))}>Copy results</button>
      </div>
    </main>
  );
}

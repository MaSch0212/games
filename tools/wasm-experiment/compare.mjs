// Runs the same search calls through the JavaScript core (fast.js) and through the Go port compiled to WebAssembly,
// and writes them to a file for the native Go build (cmd/native). Times include the crossing into and out of WASM
// (encoding the level and position, copying the result back) but not the JS-only bookkeeping around it.
//   GOOS=js GOARCH=wasm go build -trimpath -ldflags="-s -w" -o <dir>/soko.wasm ./cmd/wasm
//   node compare.mjs <dir>/soko.wasm <dir>/cases.bin [runs]
//   go run ./cmd/native <dir>/cases.bin [runs]
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { parseLevel, step, stateKey } from '../../web/src/sokoban/core/engine.js';
import { Search } from '../../web/src/sokoban/core/fast.js';
import { search } from '../../web/src/sokoban/core/solver.js';
import { makeRng, layout } from '../../web/src/sokoban/core/generator.js';
import { configFor, SIZE_CFG } from '../../web/src/sokoban/core/endless-gen.js';

const [wasmFile, casesFile, runsArg = '3'] = process.argv.slice(2);
const runs = Number(runsArg);

// ----- cases -----
const { levels } = JSON.parse(readFileSync(new URL('../../server/internal/catalog/data/levels.json', import.meta.url), 'utf8'));
const HARD = [102, 124, 97, 93, 162, 129, 178, 120, 135, 116].map((i) => parseLevel(levels[i].rows));
const MODES = { moves: 0, pushes: 1, any: 2 };
const groups = [];
groups.push({ name: 'solve (hard)', cases: HARD.map((L) => ({ L, st: L.start, op: 0, mode: 'moves', maxStates: 6000000, exact: true, noGoal: false })) });
const dead = [], seen = new Set();
for (const L of HARD) {
  const r = search(L, L.start, { mode: 'pushes', maxStates: 2000000 });
  let S = L.start;
  const states = [S];
  for (const di of r.path) { const s = step(L, S, di); S = s.state; if (s.ev.push) states.push(S); }
  for (let k = 0; k < states.length - 1; k++) {
    const P = new Search(L, states[k], { exact: true });
    P.load(P.root);
    const np = P.walk(states[k].p);
    for (let j = 0; j < np; j++) {
      const id = P.tryPush(P.pushQ[j], P.pushD[j], P.pushN[j]);
      if (id < 0 || !P.isNew) continue;
      const st = P.stateOf(id), key = stateKey({ ...st, p: 0 });
      if (seen.has(key)) continue;
      seen.add(key);
      const c = search(L, st, { mode: 'any', maxStates: 1500000 });
      if (!c.solvable && c.exhausted && c.expanded > 2500) dead.push({ L, st, expanded: c.expanded });
    }
  }
}
dead.sort((a, b) => b.expanded - a.expanded);
groups.push({ name: 'stuck', cases: dead.slice(0, 24).map(({ L, st }) => ({ L, st, op: 0, mode: 'any', maxStates: 1500000, exact: false, noGoal: false })) });
groups.push({ name: 'measure graph', cases: HARD.map((L) => ({ L, st: L.start, op: 1, mode: 'moves', maxStates: 1500000, exact: false, noGoal: false })) });
const gen = [];
for (const [size, target, seed] of [['xlarge', 5, 1], ['xlarge', 5, 2], ['large', 5, 7], ['xlarge', 4, 5]]) {
  const rng = makeRng(seed);
  for (let t = 0; t < 12; t++) {
    const base = layout(rng, configFor(rng, { size, feats: [] }, target));
    if (base) { const L = parseLevel(base); gen.push({ L, st: L.start, op: 1, mode: 'moves', maxStates: SIZE_CFG[size].maxStates, exact: false, noGoal: true }); }
  }
}
groups.push({ name: 'generator graph', cases: gen });

// ----- encoding (see core/codec.go) -----
const ids = new WeakMap();
let nextId = 1;
const levelPart = new WeakMap();
function encode(c) {
  const { L, st } = c;
  let lp = levelPart.get(L);
  if (!lp) {
    if (!ids.has(L)) ids.set(L, nextId++);
    lp = [ids.get(L), L.w, L.h, ...L.kind, ...L.aux, ...L.target, ...L.twin];
    levelPart.set(L, lp);
  }
  return Int32Array.from([...lp, st.p, st.bp.length, ...st.bp, ...st.bc, st.fl.length, ...st.fl, c.op, MODES[c.mode], c.maxStates, c.exact ? 1 : 0, c.noGoal ? 1 : 0]);
}
function jsCall(c) {
  const S = new Search(c.L, c.st, { exact: c.exact, noGoal: c.noGoal });
  if (c.op === 0) { const g = S.run({ mode: c.mode, maxStates: c.maxStates }); let r; while (!(r = g.next()).done); return r.value; }
  return S.explore({ maxStates: c.maxStates });
}
function jsEncodeOut(c, r) { // the JS result in the WASM output layout, for the fingerprint
  if (c.op === 0) return Int32Array.from([+r.solvable, +r.exhausted, r.moves ?? 0, r.pushes ?? 0, r.states, r.expanded, ...(r.path ?? [])]);
  const ne = r.edgeTo.length;
  return Int32Array.from([r.count, r.expanded, +r.complete, ne, ...r.depth.subarray(0, r.count), ...r.edgeStart, ...r.edgeTo, ...r.edgeFrom, ...r.edgeDest]);
}
function wasmCall(c) {
  const out = globalThis.sokoCall(new Uint8Array(encode(c).buffer));
  const a = new Int32Array(out.buffer);
  if (c.op === 0) return { solvable: !!a[0], exhausted: !!a[1], moves: a[2], pushes: a[3], states: a[4], expanded: a[5], path: a.subarray(6) };
  const count = a[0], expanded = a[1], ne = a[3];
  let o = 4;
  const take = (len) => { const v = a.subarray(o, o + len); o += len; return v; };
  return { raw: a, count, expanded, complete: !!a[2], depth: take(count), edgeStart: take(expanded + 1), edgeTo: take(ne), edgeFrom: take(ne), edgeDest: take(ne) };
}

// ----- native cases file -----
const words = [groups.length];
for (const g of groups) {
  words.push(g.name.length, ...[...g.name].map((ch) => ch.charCodeAt(0)), g.cases.length);
  for (const c of g.cases) { const e = encode(c); words.push(e.length, ...e); }
}
writeFileSync(casesFile, new Uint8Array(Int32Array.from(words).buffer));

// ----- WASM -----
const goroot = execSync('go env GOROOT').toString().trim();
await import(pathToFileURL(`${goroot}/lib/wasm/wasm_exec.js`).href);
const go = new globalThis.Go();
const bytes = readFileSync(wasmFile);
let t = performance.now();
const { instance } = await WebAssembly.instantiate(bytes, go.importObject);
go.run(instance);
console.log(`wasm: ${bytes.length} bytes, compile + start ${(performance.now() - t).toFixed(0)} ms`);

const fp = (outs) => { const h = createHash('sha256'); for (const o of outs) h.update(new Uint8Array(o.buffer, o.byteOffset, o.byteLength)); return h.digest('hex').slice(0, 12); };
const stat = (times) => { times.sort((a, b) => a - b); return `median ${times[times.length >> 1].toFixed(0).padStart(6)} ms   min ${times[0].toFixed(0).padStart(6)}   max ${times[times.length - 1].toFixed(0).padStart(6)}`; };
console.log(`node ${process.version}, ${runs} runs`);
for (const g of groups) {
  for (const [label, call, enc] of [['js', jsCall, (c, r) => jsEncodeOut(c, r)], ['wasm', wasmCall, (c, r) => (c.op === 0 ? Int32Array.from([+r.solvable, +r.exhausted, r.moves, r.pushes, r.states, r.expanded, ...r.path]) : r.raw)]]) {
    const times = [];
    let outs;
    for (let k = 0; k < runs; k++) {
      const res = [];
      const t0 = performance.now();
      for (const c of g.cases) res.push(call(c));
      times.push(performance.now() - t0);
      outs = res;
    }
    console.log(`${(g.name + ' ' + label).padEnd(22)} ${stat(times)}   fingerprint ${fp(outs.map((r, i) => enc(g.cases[i], r)))}  (${g.cases.length} calls)`);
  }
}
// cost of crossing alone: the encoded input in, the output copied back, for the largest explore result
const big = groups.find((g) => g.name === 'measure graph').cases[0];
const inBytes = encode(big).byteLength, outRes = wasmCall(big);
console.log(`largest call: ${inBytes} bytes in, ${outRes.raw.byteLength} bytes out`);
process.exit(0);

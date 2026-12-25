// Compares the fast solver with the simple reference solver on the shipped levels and on random levels with all mechanics.
// Usage: node tools/test/solver.test.mjs [--random 3000] [--seed 1] [--levels 1/2]
//   --levels 1/2   only the first of two shares of the shipped levels, 0/1 none of them (CI runs the shares side by side)
import { readFileSync } from 'node:fs';
import { parseLevel, step, isWon } from '../../web/src/crates/core/engine.js';
import { search } from '../../web/src/crates/core/solver.js';
import { Search } from '../../web/src/crates/core/fast.js';
import { measure } from '../../web/src/crates/core/analyze.js';
import { refSearch } from './ref-solver.mjs';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i > 0 ? Number(process.argv[i + 1]) : def; };
let seed = arg('seed', 1);
const rnd = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));

// A random small level: any mix of tiles, not necessarily solvable (unsolvable ones test the dead-position rules).
function randomLevel() {
  const w = ri(5, 8), h = ri(5, 7);
  const g = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (x === 0 || y === 0 || x === w - 1 || y === h - 1 ? '#' : ' ')));
  const free = () => { for (let t = 0; t < 200; t++) { const x = ri(1, w - 2), y = ri(1, h - 2); if (g[y][x] === ' ') return [x, y]; } return null; };
  const put = (ch) => { const c = free(); if (c) g[c[1]][c[0]] = ch; return !!c; };
  // a laser emitter in the outer wall, firing into the room
  const emitter = () => {
    const side = ri(0, 3), x = side < 2 ? ri(1, w - 2) : side === 2 ? 0 : w - 1, y = side >= 2 ? ri(1, h - 2) : side === 0 ? 0 : h - 1;
    g[y][x] = 'DULR'[side];
  };
  for (let i = ri(0, 5); i > 0; i--) put('#');
  const colours = rnd() < 0.35 ? ri(1, 2) : 0;
  const boxes = ri(1, 3);
  for (let i = 0; i < boxes; i++) {
    const col = colours ? ri(0, colours) : 0;
    put('$ABC'[col]);
    if (rnd() < 0.9) put(col === 0 && rnd() < 0.25 ? '_' : '.abc'[col]); // sometimes a spare box without a target
  }
  if (rnd() < 0.15) put('*');
  if (rnd() < 0.3) for (let i = ri(1, 4); i > 0; i--) put('~');
  if (rnd() < 0.3) for (let i = ri(1, 3); i > 0; i--) put('^v<>'[ri(0, 3)]);
  if (rnd() < 0.3) { for (let i = ri(1, 2); i > 0; i--) put('O'); if (rnd() < 0.8) put('$'); }
  if (rnd() < 0.3) { // doors of any kind (open while a plate is held / inverted / every plate)
    const id = ri(0, 1);
    put('xy'[id]); put(['XY', 'IJ', 'EF'][ri(0, 2)][id]); if (rnd() < 0.4) put('xy'[id]);
    if (rnd() < 0.3) put(['XY', 'IJ', 'EF'][ri(0, 2)][id]);
  }
  if (rnd() < 0.3) { // latching switches, with a door of any kind on their letter
    const id = ri(0, 1);
    put('fg'[id]); put(['XY', 'IJ', 'EF'][ri(0, 2)][id]); if (rnd() < 0.4) put(rnd() < 0.5 ? 'fg'[id] : 'xy'[id]);
  }
  if (rnd() < 0.25) { put('1'); put('1'); }
  if (rnd() < 0.3) { put('4'); put('4'); if (rnd() < 0.3) { put('5'); put('5'); } } // box teleporters
  if (rnd() < 0.3) for (let i = ri(1, 4); i > 0; i--) put(':'); // crumbling floor
  if (rnd() < 0.3) for (let i = ri(1, 2); i > 0; i--) put('pqr'[ri(0, colours || 1)]); // paint tiles
  if (rnd() < 0.3) { for (let i = ri(1, 2); i > 0; i--) put('k'); for (let i = ri(1, 2); i > 0; i--) put('H'); } // keys and locks
  if (rnd() < 0.3) for (let i = ri(1, 2); i > 0; i--) put('%'); // exits
  if (rnd() < 0.3) for (let i = ri(1, 4); i > 0; i--) put('nswe'[ri(0, 3)]); // conveyor belts
  if (rnd() < 0.3) for (let i = ri(1, 2); i > 0; i--) put('m'); // magnets
  if (rnd() < 0.3) for (let i = ri(1, 3); i > 0; i--) put('/\\'[ri(0, 1)]); // deflectors
  if (rnd() < 0.3) for (let i = ri(1, 4); i > 0; i--) put('=');
  if (rnd() < 0.3) for (let i = ri(1, 2); i > 0; i--) emitter();
  put(rnd() < 0.1 ? '+' : '@');
  return g.map((r) => r.join(''));
}

function replays(L, start, path) {
  let S = start;
  for (const di of path) { const r = step(L, S, di); if (!r) return false; S = r.state; }
  return isWon(L, S);
}
const countPushes = (L, start, path) => { let S = start, n = 0; for (const di of path) { const r = step(L, S, di); if (r.ev.push) n++; S = r.state; } return n; };

// the share of the shipped levels to check: every `shares`-th one, from the `share`-th on
const at = process.argv.indexOf('--levels');
const [share, shares] = at > 0 ? (process.argv[at + 1] ?? '').split('/').map(Number) : [1, 1];
if (!Number.isInteger(share) || !Number.isInteger(shares) || share < 0 || shares < 1 || share > shares) {
  console.error('--levels takes a share such as 1/2');
  process.exit(1);
}

let checked = 0, solvable = 0, bad = 0;
function check(name, rows, start) {
  const L = parseLevel(rows);
  if (L.start.p < 0 || !L.targets.length || L.errors.some((e) => e.includes('laser') || e.includes('loop'))) return;
  const S = start ?? L.start;
  const ref = refSearch(L, S, { maxStates: 400000 });
  if (!ref.solvable && !ref.exhausted) return; // too big for the reference
  checked++;
  const fail = (msg) => { bad++; console.log(`FAIL ${name}: ${msg}\n${rows.join('\n')}\nstate ${JSON.stringify(S)}`); };
  for (const mode of ['moves', 'pushes', 'any']) {
    const r = search(L, S, { mode, maxStates: 4000000 });
    if (r.solvable !== ref.solvable) return fail(`${mode}: solvable ${r.solvable}, reference ${ref.solvable}`);
    if (!r.solvable) { if (!r.exhausted) fail(`${mode}: not exhausted`); continue; }
    if (!replays(L, S, r.path)) return fail(`${mode}: path does not solve the level in the engine`);
    if (r.moves !== r.path.length) return fail(`${mode}: moves ${r.moves} but path has ${r.path.length}`);
    if (r.pushes !== countPushes(L, S, r.path)) return fail(`${mode}: push count is wrong`);
    if (mode === 'moves' && r.moves !== ref.moves) return fail(`moves ${r.moves}, reference ${ref.moves}`);
    if (mode === 'pushes' && r.pushes > countPushes(L, S, ref.path)) return fail(`pushes ${r.pushes} is more than the reference solution needs`);
  }
  // the classifier's measurements come from the whole push graph: they must agree with the searches
  if (!start) {
    const m = measure(L, { maxStates: 400000 });
    if (!!m !== ref.solvable) return fail(`measure says ${m ? 'solvable' : 'unsolvable'}, reference ${ref.solvable}`);
    if (m && m.pushes !== search(L, S, { mode: 'pushes', maxStates: 4000000 }).pushes) return fail(`measure counts ${m.pushes} pushes, the search another number`);
    if (m && (m.sessions > m.pushes || m.detour < 0 || m.traps < 0 || m.traps > 1 || m.lost < 0 || m.lost > 1)) return fail('measurements out of range ' + JSON.stringify(m));
  }
  if (ref.solvable) solvable++;
  return ref;
}

// area() floods whole rows as bit masks: it must give the same area as the cell by cell flood, from any cell of it
let areas = 0;
function checkAreas(name, rows) {
  const L = parseLevel(rows);
  if (L.start.p < 0 || L.errors.some((e) => e.includes('laser') || e.includes('loop'))) return;
  const S = new Search(L, L.start, { noGoal: true });
  if (!S.canon) return;
  S.explore({ maxStates: 2000 });
  for (let i = 0; i < S.count; i++) {
    S.load(i);
    const rec = S.pool.subarray(i * S.R, (i + 1) * S.R), min = rec[0];
    const want = S.areaByCell(min), wantBits = S.tmpRegion.slice();
    let last = min;
    for (let c = 0; c < L.n; c++) if ((wantBits[c >> 5] >>> (c & 31)) & 1) last = c;
    for (const p of [min, last]) {
      const got = S.area(p, rec);
      areas++;
      if (got !== want || S.tmpRegion.some((v, k) => v !== wantBits[k])) { bad++; console.log(`FAIL ${name}: area of node ${i} from ${p}\n${rows.join('\n')}`); return; }
    }
  }
}

const { levels } = JSON.parse(readFileSync(new URL('../../server/internal/catalog/data/levels.json', import.meta.url), 'utf8'));
levels.forEach((lv, i) => { if (i % shares !== share - 1) return; check('level ' + (i + 1), lv.rows); checkAreas('level ' + (i + 1), lv.rows); });
console.log(`shipped levels: ${checked} checked, ${bad} failed`);

const N = arg('random', 3000);
for (let i = 0; i < N; i++) {
  const rows = randomLevel();
  const ref = check('random ' + i, rows);
  checkAreas('random ' + i, rows);
  // also from a position in the middle of a game (stuck detection starts there)
  if (ref?.solvable && ref.path.length > 3) {
    const L = parseLevel(rows);
    let S = L.start;
    for (let k = 0; k < ref.path.length >> 1; k++) S = step(L, S, ref.path[k]).state;
    for (let k = 0; k < 3; k++) { const r = step(L, S, ri(0, 3)); if (r) S = r.state; }
    check('random ' + i + ' mid-game', rows, S);
  }
}
console.log(`total: ${checked} checked (${solvable} solvable), ${areas} areas compared, ${bad} failed`);
process.exit(bad ? 1 : 0);

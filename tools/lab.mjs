// Level lab: the level designer's workbench. Checks hand-made levels and helps to tune them.
//
// A level file is a JSON array; every entry is { "idea": "...", "want": "Hard", "rows": ["#####", ...] } (or just the rows).
// Text format of the rows: see web/src/sokoban/core/engine.js.
//
//   node tools/lab.mjs check  file.json [--only 3,4] [--solution] [--show]
//       Verifies every level: valid, solvable, best possible moves, measurements, difficulty, whether each special
//       tile type is used by the solution and matters. Exit code 1 if a level is broken or misses its "want" label.
//   node tools/lab.mjs goals  file.json --only 3 [--min 12] [--max 40] [--prefer tricky|plain] [--count 5]
//       Keeps walls, tiles, boxes and player of the level, drops its targets and proposes target positions
//       (far away and tricky ones first), each with its rating.
//   node tools/lab.mjs starts file.json --only 3 [--tries 400] [--count 5]
//       Keeps walls, tiles and targets, and proposes start positions for the boxes and the player.
//   node tools/lab.mjs gen [--size medium] [--tier Expert] [--feats ice,door] [--count 3] [--seed 1]
//       Prints generated levels (raw material; hand-made levels should be designed, not generated).
import { readFileSync } from 'node:fs';
import { parseLevel, step } from '../web/src/sokoban/core/engine.js';
import { search } from '../web/src/sokoban/core/solver.js';
import { trace, assignmentBound } from '../web/src/sokoban/core/analyze.js';
import { classify, WEIGHTS } from '../web/src/sokoban/core/classify.js';
import { rate, generateLevel } from '../web/src/sokoban/core/endless-gen.js';
import { makeRng, proposeGoals } from '../web/src/sokoban/core/generator.js';

const [cmd, ...rest] = process.argv.slice(2);
const flag = (name) => rest.includes('--' + name);
const opt = (name, def) => { const i = rest.indexOf('--' + name); return i >= 0 ? rest[i + 1] : def; };
const file = rest[0];
const MAX_STATES = Number(opt('max-states', 1500000));

function loadFile() {
  const data = JSON.parse(readFileSync(file, 'utf8'));
  const only = opt('only') ? opt('only').split(',').map(Number) : null;
  return data.map((e, i) => ({ n: i + 1, ...(Array.isArray(e) ? { rows: e } : e) })).filter((e) => !only || only.includes(e.n));
}
const pad = (rows) => { const w = Math.max(...rows.map((r) => r.length)); return rows.map((r) => r.padEnd(w, '#')); };

// What the level becomes without one mechanic (to see whether the mechanic matters).
const STRIP = {
  ice: (r) => r.replace(/~/g, ' '),
  arrow: (r) => r.replace(/[\^v<>]/g, ' '),
  tele: (r) => r.replace(/[123]/g, ' '),
  door: (r) => r.replace(/[xyzXYZ]/g, ' '),
  hole: (r) => r.replace(/O/g, ' '),
  fence: (r) => r.replace(/=/g, ' '),
  color: (r) => r.replace(/[ABC]/g, '$').replace(/[abc]/g, '.'),
};
// The solution as letters: lower case = walk, upper case = push.
function solutionText(L, path) {
  let out = '', S = L.start;
  for (const d of path) { const r = step(L, S, d); out += r.ev.push ? 'UDLR'[d] : 'udlr'[d]; S = r.state; }
  return `${out}   (${path.length} moves, ${trace(L, path).pushes} pushes)`;
}

function describe(r) {
  const m = r.measures, c = classify(m, r.used);
  const f = (v) => v.toFixed(2).replace(/^0/, '');
  return [
    `${r.label} (score ${r.score})   best possible ${r.par} moves, ${m.pushes} pushes, ${m.sessions} box sessions, detour ${m.detour}, greedy ${m.greedy}, traps ${f(m.traps)}, lost ${f(m.lost)}${m.exact ? '' : ' (estimates: big level)'}`,
    `score parts 0-1: ` + Object.keys(WEIGHTS).map((k) => `${k === 'mech' ? 'mechanics' : k} ${f(c.parts[k])} (${WEIGHTS[k]}%)`).join('  '),
  ];
}

function check() {
  let bad = 0;
  const summary = [];
  for (const e of loadFile()) {
    const rows = pad(e.rows);
    const head = `#${e.n}${e.idea ? '  ' + e.idea : ''}`;
    console.log(head);
    if (flag('show')) console.log(rows.map((r) => '    ' + r).join('\n'));
    const L = parseLevel(rows);
    const problems = [...L.errors];
    if (L.w > 14 || L.h > 12) problems.push(`too big (${L.w}x${L.h}, at most 14x12)`);
    const r = problems.length ? null : rate(rows, MAX_STATES);
    if (!r && !problems.length) problems.push('NOT SOLVABLE (or too big to solve)');
    if (!r) { bad++; console.log('    BROKEN: ' + problems.join('; ') + '\n'); summary.push(`#${e.n} BROKEN`); continue; }
    for (const line of describe(r)) console.log('    ' + line);
    const notes = [];
    for (const m of L.mech) {
      if (m !== 'color' && !r.used.includes(m)) { notes.push(`${m}: on the map but NOT USED by the best solution`); continue; }
      const r2 = rate(pad(rows.map(STRIP[m])), MAX_STATES);
      const matters = !r2 || r2.par !== r.par || r2.pushes !== r.pushes;
      notes.push(matters ? `${m}: matters (without it: ${r2 ? r2.par + ' moves' : 'unsolvable'})` : `${m}: DOES NOT MATTER (same solution length without it)`);
    }
    if (notes.length) console.log('    ' + notes.join('; '));
    const flawed = notes.some((s) => /NOT USED|DOES NOT MATTER/.test(s));
    let verdict = 'ok';
    if (e.want && e.want !== r.label) { verdict = `wanted ${e.want}, is ${r.label}`; }
    if (flawed) verdict = (verdict === 'ok' ? '' : verdict + ', ') + 'a mechanic is decorative';
    if (verdict !== 'ok') bad++;
    console.log(`    ${L.w}x${L.h}, ${L.start.bp.length} boxes, mechanics used: [${r.used.join(', ')}]  =>  ${verdict === 'ok' ? 'OK' : 'CHECK: ' + verdict}`);
    if (flag('solution')) console.log('    solution: ' + solutionText(L, search(L, L.start, { mode: 'moves', maxStates: MAX_STATES * 4 }).path));
    console.log('');
    summary.push(`#${e.n} ${r.label} ${r.score}${verdict === 'ok' ? '' : '  <-- ' + verdict}`);
  }
  console.log('Summary: ' + summary.join(' | '));
  process.exit(bad ? 1 : 0);
}

function show(rows, r) {
  console.log(rows.map((x) => '    ' + x).join('\n'));
  console.log('    "rows": ' + JSON.stringify(rows));
  if (r) for (const line of describe(r)) console.log('    ' + line);
  console.log('');
}

function goals() {
  const rng = makeRng(Number(opt('seed', 1)));
  for (const e of loadFile()) {
    // drop the targets
    const rows = pad(e.rows).map((r) => r.replace(/[.abc]/g, ' ').replace(/\*/g, '$').replace(/\+/g, '@'));
    const want = { minPushes: Number(opt('min', 6)), maxPushes: Number(opt('max', 1e9)), prefer: opt('prefer', 'tricky') };
    const props = proposeGoals(rng, rows, want, { count: Number(opt('count', 5)), maxStates: 400000 });
    console.log(`#${e.n}: ${props.length} proposals`);
    for (const p of props) show(p.rows, rate(p.rows, MAX_STATES));
  }
}

function starts() {
  const rng = makeRng(Number(opt('seed', 1)));
  const ri = (n) => Math.floor(rng() * n);
  for (const e of loadFile()) {
    const rows = pad(e.rows);
    const L0 = parseLevel(rows);
    const colours = L0.start.bc.slice(); // same boxes as drawn, new places
    const bare = rows.map((r) => r.replace(/[$ABC@]/g, ' ').replace(/\*/g, '.').replace(/\+/g, '.'));
    const freeCells = [];
    bare.forEach((r, y) => [...r].forEach((c, x) => { if (c === ' ') freeCells.push([x, y]); }));
    const found = new Map();
    for (let t = 0; t < Number(opt('tries', 400)); t++) {
      const g = bare.map((r) => r.split(''));
      const cells = freeCells.slice();
      const take = () => cells.splice(ri(cells.length), 1)[0];
      for (const col of colours) { const [x, y] = take(); g[y][x] = '$ABC'[col]; }
      const [px, py] = take();
      g[py][px] = '@';
      const cand = g.map((r) => r.join(''));
      const L = parseLevel(cand);
      const s = search(L, L.start, { mode: 'pushes', maxStates: 60000 });
      if (!s.solvable) continue;
      found.set(cand.join('\n'), { rows: cand, rank: s.pushes + 2 * (s.pushes - assignmentBound(L)) });
    }
    const top = [...found.values()].sort((a, b) => b.rank - a.rank).slice(0, Number(opt('count', 5)));
    console.log(`#${e.n}: ${found.size} solvable starts found, best ${top.length}:`);
    for (const p of top) show(p.rows, rate(p.rows, MAX_STATES));
  }
}

function gen() {
  const tier = opt('tier', 'Hard');
  const feats = opt('feats', '') ? opt('feats').split(',') : [];
  for (let i = 0; i < Number(opt('count', 3)); i++) {
    const r = generateLevel({ size: opt('size', 'medium'), difficulty: tier.toLowerCase(), feats }, { seed: Number(opt('seed', 1)) * 1000 + i, budgetMs: 4000 });
    if (!r) { console.log('nothing found'); continue; }
    show(r.rows, rate(r.rows, MAX_STATES));
  }
}

if (cmd === 'check') check();
else if (cmd === 'goals') goals();
else if (cmd === 'starts') starts();
else if (cmd === 'gen') gen();
else { console.log('usage: node tools/lab.mjs check|goals|starts|gen ...   (see the top of tools/lab.mjs)'); process.exit(2); }

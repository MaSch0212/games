// Bubbles: the campaign's hand-built tutorial levels (three per chapter, before its generated levels). Reads
// tools/bubbles/levels/tutorials.json (the source, format in tools/bubbles/levels/README.md), checks, solves and judges
// every level the way the generator does for a tutorial, and writes tools/bubbles/levels/tutorials.built.json.
//   node tools/bubbles/hand.mjs                    builds all, prints a table, exits 1 on any problem
//   node tools/bubbles/hand.mjs --only blast       builds that chapter only (nothing is written)
//   node tools/bubbles/hand.mjs --show blast       builds that chapter and prints its levels with the solution's shots
//   node tools/bubbles/hand.mjs --seeds blast/2 [--from 1 --to 300]   tries seeds for one level (a quicker solve),
//                                                  best first: the seed with the lesson's par and an early special
// Deterministic: the solver and the judge draw no random numbers but their seeded ones.
import { readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import * as E from '../../web/src/bubbles/core/engine.js';
import { editorDef, EDITOR_COLS, levelErrors } from '../../web/src/bubbles/core/check.js';
import { JUDGE, judge } from '../../web/src/bubbles/core/judge.js';
import { solvePoints } from '../../web/src/bubbles/core/solver.js';
import { replay, ruleBreaks, specialTest, triggers } from '../../web/src/bubbles/core/specials.js';
import { specialChecks } from '../../web/src/bubbles/core/generator.js';

const SRC = fileURLToPath(new URL('./levels/tutorials.json', import.meta.url));
const OUT = fileURLToPath(new URL('./levels/tutorials.built.json', import.meta.url));

/** The chapters in campaign order, each with the feature it teaches (featuresOf's names; basics: none). */
export const CHAPTERS = ['basics', 'stone', 'blast', 'bomb', 'breaker', 'wild', 'pegs', 'cloud', 'turn', 'countdown', 'chameleon',
  'ice', 'clear', 'paint', 'key', 'firefly', 'powers'];
/** Per level of a chapter (1 to 3): the most rows (level 1 and 2 on one screen) and the most colours. */
const LIMITS = [{ rows: E.LOW_ROW + 1, colors: 3, par: [3, 5] }, { rows: E.LOW_ROW + 1, colors: 4, par: [3, 6] }, { rows: 14, colors: 4, par: [3, 7] }];
/** The search: beam and most shots of the solve (a tutorial is small), and the shots the simulated players get. */
const BEAM = 600, MAX_SHOTS = 20, ROOM = 40;
/** A tutorial may be straightforward: the tier-1 rules without the self-solving test. */
const J = { ...JUDGE[0], gap: 0 };

// ---- the source notation ----
// A row is the engine's characters (engine.js cellChar), or, when it holds a space, tokens separated by spaces: the
// engine's characters and these names for the specials that have no letter of their own (c a colour 1..6):
//   ic ice   kc key   lc lock   fc firefly   nK countdown with K shots to go (1..9)   mcd chameleon c turning d   P paint
const NAMED = {
  i: (a) => E.ICE + +a, k: (a) => E.KEY + +a, l: (a) => E.LOCK + +a, f: (a) => E.FLY + +a, n: (a) => E.countdown(+a),
  m: (a) => E.chameleon(+a[0], +a[1]),
};
/** One source row as the engine's row string. */
export function parseRow(row) {
  if (!row.includes(' ')) return row;
  return row.trim().split(/\s+/).map((t) => {
    if (t.length === 1) return t === 'P' ? E.cellChar(E.PAINT) : t;
    const f = NAMED[t[0]], v = f ? f(t.slice(1)) : NaN;
    if (!(v > 0) || E.charCell(E.cellChar(v)) !== v) throw new Error(`unknown cell "${t}" in row "${row}"`);
    return E.cellChar(v);
  }).join('');
}
/** A cell value in the source notation (for --show). */
function tokenOf(v) {
  if (E.isIce(v)) return 'i' + (v - E.ICE);
  if (E.isKey(v)) return 'k' + (v - E.KEY);
  if (E.isLock(v)) return 'l' + (v - E.LOCK);
  if (E.isFly(v)) return 'f' + (v - E.FLY);
  if (E.isCount(v)) return 'n' + E.countOf(v);
  if (E.isCham(v)) return 'm' + E.colorOf(v) + E.chamNext(v);
  if (E.isPaint(v)) return 'P';
  return E.cellChar(v);
}

/** The band of y a peg's middle may take: the generator's (generator.js fixtures), below the lowest row, above the cannon. */
const PEG_Y = [(E.LOW_ROW + 1) * E.RH + E.PEG_R + 0.1, (E.VIEW_ROWS - 2.9) * E.RH];

/** The level's definition as the game plays it (check.js editorDef: the goal from the cells) with its pegs. */
export function defOf(lv) {
  const rows = lv.rows.map(parseRow);
  const def = editorDef({ rows, seed: lv.seed, powers: !!lv.powers });
  if (lv.pegs?.length) def.pegs = lv.pegs;
  return def;
}

const colorsOf = (rows) => {
  const s = new Set();
  for (const r of rows) for (const ch of r) { const c = E.hueOf(E.charCell(ch)); if (c) s.add(c); }
  return s.size;
};

/** The shots of a solution, replayed: per shot what the game does ({ r: shoot's result, swap, deg, colour }). */
function shotsOf(def, solution) {
  const L = E.loadLevel({ ...def, shots: ROOM });
  let st = E.initialState(L);
  const out = [];
  for (const m of solution) {
    if (m.swap) st = E.swapped(st);
    const colour = st.cur, r = E.shoot(L, st, m.deg);
    if (!r) { out.push({ m, colour, r: null }); break; }
    out.push({ m, colour, r, st });
    st = r.state;
  }
  return { L, out, end: st };
}

/** The index (from 0) of the first shot that sets off the chapter's feature, or -1. */
function firstUse(def, solution, chapter) {
  if (chapter === 'basics') return -1;
  if (chapter === 'powers') return replay(def, solution).shots.findIndex((x) => x.t.powers > 0);
  return specialTest(def, solution, chapter, 1).firstIdx;
}

/** Builds one level: { level (the built entry), problems, info } (see the head of the file). */
export function build(lv, n, { beam = BEAM } = {}) {
  const problems = [];
  const def = defOf(lv);
  const ci = CHAPTERS.indexOf(lv.chapter), lim = LIMITS[n - 1];
  if (ci < 0) problems.push('unknown chapter');
  def.rows.forEach((r, i) => { if (r.length !== (i & 1 ? EDITOR_COLS - 1 : EDITOR_COLS)) problems.push(`row ${i}: ${r.length} cells`); });
  problems.push(...levelErrors(def.rows), ...ruleBreaks(def.rows, EDITOR_COLS).map((x) => 'rule: ' + x));
  // what the level shows: its chapter's feature, nothing from a later chapter, and on level 1 nothing else at all
  const feats = E.featuresOf(def);
  if (lv.chapter !== 'basics' && !feats.includes(lv.chapter)) problems.push('no ' + lv.chapter);
  for (const f of feats) {
    if (f === lv.chapter) continue;
    if (CHAPTERS.indexOf(f) > ci || f === 'bomb' && ci < CHAPTERS.indexOf('bomb')) problems.push('later feature ' + f);
    // stones may help a level 1 lesson from the stone chapter on
    else if ((n === 1 && !(f === 'stone' && ci > CHAPTERS.indexOf('stone'))) || lv.chapter === 'basics') problems.push('other feature ' + f);
  }
  // pegs sit between the lowest row and the cannon
  for (const g of def.pegs ?? []) if ((g[1] + g[3]) / 2 < PEG_Y[0] || (g[1] + g[3]) / 2 > PEG_Y[1]) problems.push('peg out of place');
  const colors = colorsOf(def.rows);
  if (def.rows.length > lim.rows) problems.push(`${def.rows.length} rows`);
  if (colors > lim.colors) problems.push(`${colors} colours`);
  const info = { rows: def.rows.length, colors, par: 0, shots: 0, stars: [], first: -1 };
  if (problems.length) return { level: null, problems, info };

  // solve (wide beam), judge as tier 1 (full), the special tests, the replay
  const L = E.loadLevel({ ...def, shots: ROOM });
  const sol = solvePoints(L, E.initialState(L), { beam, maxShots: MAX_SHOTS });
  if (!sol) return { level: null, problems: ['unsolved'], info };
  const j = judge(def, sol, 1, { mode: 'full', beam, J, collect: true, room: ROOM });
  problems.push(...j.why.map((w) => (w === 'skill band' ? 'skill band (casual +' + j.excess + ')' : w)));
  const main = ['basics', 'powers'].includes(lv.chapter) ? [] : lv.chapter === 'firefly' ? [] : [lv.chapter];
  const opts = { specials: main, goal: def.goal ?? null, powers: !!def.powers, tutorial: n === 1 };
  let solution = j.solution, tested = specialChecks(def, solution, 1, opts);
  if (tested.why.length && sol.shots === j.par && sol.moves !== solution) {
    const again = specialChecks(def, sol.moves, 1, opts);
    if (!again.why.length) { solution = sol.moves; tested = again; }
  }
  problems.push(...tested.why);
  const first = firstUse(def, solution, lv.chapter);
  if (lv.chapter !== 'basics' && first < 0) problems.push(lv.chapter + ' unused');
  if (n === 1 && first >= 3) problems.push('special late');
  const { end, out } = shotsOf(def, solution);
  if (!E.isWon(end) || out.length !== j.par || solution.length !== j.par) problems.push('replay');
  if (j.par < lim.par[0] || j.par > lim.par[1]) problems.push(`par ${j.par}`);
  Object.assign(info, { par: j.par, shots: j.shots, stars: j.stars ?? [], first });
  const level = {
    chapter: lv.chapter, name: lv.name, cols: EDITOR_COLS, rows: def.rows, seed: def.seed, ...(def.pegs ? { pegs: def.pegs } : {}),
    ...(def.goal ? { goal: def.goal } : {}), ...(def.powers ? { powers: true } : {}), tier: 1, par: j.par, shots: j.shots,
    points: j.points, stars: j.stars, solution,
  };
  return { level, problems, info };
}

// ---- printing ----

const pad = (s, n) => String(s).padEnd(n);
const cellName = (L, i) => `r${E.cellRow(L, i)}c${E.cellCol(L, i)}`;
/** The board as text, odd rows shifted half a cell, in the source notation (2 characters a cell). */
function boardText(L, cells, rows) {
  const out = [];
  for (let r = 0; r < rows; r++) {
    let s = r & 1 ? '  ' : ' ';
    for (let c = 0; c < L.rowW(r); c++) s += pad(cells[r * L.W + c] ? tokenOf(cells[r * L.W + c]) : '.', 4);
    out.push(s.trimEnd());
  }
  return out.join('\n');
}
function show(lv, n, res) {
  const def = defOf(lv), L = E.loadLevel({ ...def, shots: ROOM }), st = E.initialState(L);
  console.log(`\n== ${lv.chapter} ${n}: ${lv.name} (seed ${def.seed}${def.pegs ? ', pegs ' + JSON.stringify(def.pegs) : ''}${def.goal ? ', goal ' + def.goal : ''}${def.powers ? ', powers' : ''})`);
  console.log(boardText(L, st.cells, def.rows.length));
  if (!res.level) { console.log('  ' + res.problems.join(', ')); return; }
  console.log(`par ${res.level.par}, shots ${res.level.shots}, stars ${res.level.stars.join(' / ')}, best ${res.level.points}`);
  const { out } = shotsOf(def, res.level.solution);
  out.forEach(({ m, colour, r }, k) => {
    if (!r) { console.log(`  ${k + 1}. ${m.deg} blocked`); return; }
    const via = r.path.slice(1, -1).map((p) => (p.peg ? 'peg' : 'wall'));
    const t = triggers(r), set = Object.entries(t).filter(([, x]) => x > 0).map(([f, x]) => `${f} ${x}`);
    console.log(`  ${k + 1}. ${m.swap ? 'swap, ' : ''}colour ${colour} at ${m.deg}°${via.length ? ' via ' + via.join('+') : ''} -> ${cellName(L, r.cell)}: `
      + `${r.popped.length} popped, ${r.dropped.length} dropped, ${r.score.total} points${set.length ? ' [' + set.join(', ') + ']' : ''}`);
  });
}

// ---- seeds ----

/** Tries seeds for one level with a quicker solve; prints the best. */
function seeds(lv, n, from, to) {
  const rows = [];
  for (let seed = from; seed <= to; seed++) {
    const def = defOf({ ...lv, seed }), L = E.loadLevel({ ...def, shots: ROOM });
    const sol = solvePoints(L, E.initialState(L), { beam: 60, maxShots: 12 });
    if (!sol) continue;
    const first = firstUse(def, sol.moves, lv.chapter);
    rows.push({ seed, par: sol.shots, first, points: sol.points, swaps: sol.moves.filter((m) => m.swap).length });
  }
  const lim = LIMITS[n - 1];
  const target = lim.par[0] + (n === 1 ? 1 : 2);
  rows.sort((a, b) => Math.abs(a.par - target) - Math.abs(b.par - target) || (a.first < 0) - (b.first < 0) || a.first - b.first || a.swaps - b.swaps || b.points - a.points);
  console.log(`${lv.chapter} ${n}: ${rows.length} seeds solved; best:`);
  for (const r of rows.slice(0, 15)) console.log(`  seed ${pad(r.seed, 5)} par ${r.par}  special at ${r.first + 1}  swaps ${r.swaps}  points ${r.points}`);
}

// ---- main ----

function main() {
  try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {} // the build is long: leave the machine to its owner
  const args = process.argv.slice(2);
  const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
  const src = JSON.parse(readFileSync(SRC, 'utf8')).levels;
  const num = new Map(); // level -> its number in its chapter
  for (const lv of src) { const k = src.filter((x) => x.chapter === lv.chapter).indexOf(lv) + 1; num.set(lv, k); }

  if (opt('--seeds')) {
    const [ch, k] = opt('--seeds').split('/');
    const lv = src.find((x) => x.chapter === ch && num.get(x) === +k);
    if (!lv) throw new Error('no level ' + opt('--seeds'));
    seeds(lv, +k, +(opt('--from') ?? 1), +(opt('--to') ?? 300));
    return 0;
  }

  const only = opt('--only') ?? opt('--show');
  const todo = only ? src.filter((x) => only.split(',').includes(x.chapter)) : src;
  let bad = 0;
  const built = [];
  console.log('chapter     #  rows col par shots stars            special  problems');
  for (const lv of todo) {
    const n = num.get(lv);
    const res = build(lv, n);
    const { info } = res;
    if (res.problems.length) bad++;
    built.push(res.level);
    console.log(`${pad(lv.chapter, 11)} ${n}  ${pad(info.rows, 4)} ${pad(info.colors, 3)} ${pad(info.par || '-', 3)} ${pad(info.shots || '-', 5)} ${pad(info.stars.join('/') || '-', 16)} `
      + `${pad(info.first >= 0 ? 'shot ' + (info.first + 1) : '-', 8)} ${res.problems.join(', ') || 'ok'}`);
    if (opt('--show')) show(lv, n, res);
  }
  // the source's order and count: every chapter, in campaign order, three levels each
  if (!only) {
    const order = src.map((x) => x.chapter);
    const want = CHAPTERS.flatMap((c) => [c, c, c]);
    if (order.join() !== want.join()) { console.log('the levels are not 3 per chapter in campaign order'); bad++; }
  }
  console.log(`${todo.length - bad} of ${todo.length} levels pass`);
  if (!only && !bad) writeFileSync(OUT, JSON.stringify({ levels: built }, null, 1) + '\n');
  return bad ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exit(main());

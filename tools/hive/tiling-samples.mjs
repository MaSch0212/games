// Makes six levels to try the new tilings in the real game before their generator is built (plan 2 replaces this):
// octagons and blocks, Easy, Medium and Hard, written to web/src/hive/dev/tiling-samples.json (played at /hive/try/1..6
// in dev). A noisy oval comb, honey about 40 % with most 0s turned to honey, counts with run marks and hidden ones by
// tier, line clues on about 30 % of the spots they may go; then start cells opened one at a time until it is solved by
// logic, kept when its tier is the one asked for.
//
//   node tools/hive/tiling-samples.mjs
import { writeFileSync } from 'node:fs';
import { parSeconds } from '../../web/src/hive/core/par.js';
import { starLines, rate } from '../../web/src/hive/core/classify.js';
import { makeRng, shuffle } from '../../web/src/hive/core/random.js';
import { APART, HIDDEN, PLAIN, RADIUS, TOGETHER, isTogether, levelErrors, linesClash, makeLine, parse, serialize } from '../../web/src/hive/core/rules.js';
import { solve } from '../../web/src/hive/core/solver.js';

/** Block sizes and how often each is drawn (the spec's mix: most 1 × 1). */
const SIZES = [[1, 1, 66], [1, 2, 10], [2, 1, 10], [2, 2, 6], [2, 3, 1.5], [3, 2, 1.5], [3, 3, 1], [1, 3, 2], [3, 1, 2]];
const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
/** Per tier: board size (octagons across × down, or units), and which marks it uses. */
const TIERS = [
  { oct: [6, 5], blocks: [9, 7], runs: 0, hidden: 0, radius: 0 },
  { oct: [7, 6], blocks: [11, 8], runs: 0.25, hidden: 0, radius: 0.03 },
  { oct: [9, 7], blocks: [13, 9], runs: 0.35, hidden: 0.08, radius: 0.06 },
];

/** The comb: positions inside a noisy oval. */
function oval(rng, w, h, valid) {
  const bumps = Array.from({ length: 5 }, () => [rng() * Math.PI * 2, 0.08 + rng() * 0.12, 1 + Math.floor(rng() * 3)]);
  return (x, y) => {
    if (!valid(x, y)) return false;
    const dx = (x - (w - 1) / 2) / (w / 2 + 0.3), dy = (y - (h - 1) / 2) / (h / 2 + 0.3), a = Math.atan2(dy, dx);
    return Math.hypot(dx, dy) < 1 + bumps.reduce((k, [p, s, f]) => k + s * Math.sin(f * a + p), 0) - 0.05;
  };
}

/** A level's layout (all cells capped and empty, no marks) for the tiling. */
function layout(rng, tiling, tier) {
  if (tiling === 'oct') {
    const [cols, rows] = TIERS[tier - 1].oct, w = cols * 2 - 1, h = rows * 2 - 1;
    const oval0 = oval(rng, w, h, (x, y) => (x & 1) === (y & 1));
    // a square on the rim stays only with three or four of its octagons: fewer, and it dangles off the comb
    const inside = (x, y) => oval0(x, y) && (!(x & 1) || [[1, 1], [1, -1], [-1, 1], [-1, -1]].filter(([a, b]) => oval0(x + a, y + b)).length >= 3);
    const lines = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (inside(x, y) ? 'e' : '.')).join(''));
    return { tiling, w, h, rows: lines, marks: lines.map((r) => r.replace(/e/g, 'n')), lines: [] };
  }
  const [w, h] = TIERS[tier - 1].blocks;
  const inside = oval(rng, w, h, () => true);
  const owner = Array(w * h).fill(-1), sizes = [];
  const total = SIZES.reduce((k, s) => k + s[2], 0);
  // blocks laid in random order, not row by row: each spot takes a drawn size if it fits, else a 1 × 1 cell
  for (const i of shuffle(rng, [...Array(w * h).keys()])) {
    const x = i % w, y = Math.floor(i / w);
    if (!inside(x, y) || owner[i] >= 0) continue;
    let r = rng() * total, [bw, bh] = SIZES[0];
    for (const [a, b, k] of SIZES) if ((r -= k) < 0) { [bw, bh] = [a, b]; break; }
    const fits = (a, b) => { for (let q = y; q < y + b; q++) for (let p = x; p < x + a; p++) if (p >= w || q >= h || !inside(p, q) || owner[q * w + p] >= 0) return false; return true; };
    if (!fits(bw, bh)) [bw, bh] = [1, 1];
    for (let q = y; q < y + bh; q++) for (let p = x; p < x + bw; p++) owner[q * w + p] = sizes.length;
    sizes.push([bw, bh]);
  }
  // letters: each block one apart from every block it touches by an edge
  const letter = Array(sizes.length).fill('.');
  sizes.forEach(([bw, bh], k) => {
    if (bw === 1 && bh === 1) return;
    const near = new Set();
    owner.forEach((o, i) => {
      if (o !== k) return;
      const x = i % w, y = Math.floor(i / w);
      for (const [p, q] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (p >= 0 && q >= 0 && p < w && q < h && owner[q * w + p] >= 0) near.add(letter[owner[q * w + p]]);
    });
    letter[k] = [...LETTERS].find((ch) => !near.has(ch));
  });
  const grid = (f) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => f(owner[y * w + x], x, y)).join(''));
  const anchor = (o, x, y) => owner.indexOf(o) === y * w + x;
  return {
    tiling, w, h, rows: grid((o) => (o < 0 ? '.' : 'e')), marks: grid((o, x, y) => (o >= 0 && anchor(o, x, y) ? 'n' : '.')),
    blocks: grid((o) => (o < 0 ? '.' : letter[o])), lines: [],
  };
}

/** One try: honey, marks, line clues, then start cells opened until solved by logic. */
function attempt(rng, tiling, tier) {
  const t = TIERS[tier - 1], board = parse(layout(rng, tiling, tier)), { n } = board;
  if (n < 12) return null;
  for (let c = 0; c < n; c++) board.honey[c] = rng() < 0.4 ? 1 : 0;
  // most 0s become honey: a 0 says little and opens a hole in the picture
  for (const c of shuffle(rng, [...Array(n).keys()])) if (!board.honey[c] && !board.rings[c].some((v) => v >= 0 && board.honey[v]) && rng() < 0.85) board.honey[c] = 1;
  for (let c = 0; c < n; c++) {
    board.open[c] = 0;
    if (board.honey[c]) { board.mark[c] = rng() < t.radius ? RADIUS : 0; continue; }
    const flags = board.rings[c].map((v) => v >= 0 && board.honey[v] === 1), k = flags.filter(Boolean).length;
    board.mark[c] = rng() < t.hidden ? HIDDEN : k >= 2 && rng() < t.runs ? (isTogether(flags, true) ? TOGETHER : APART) : PLAIN;
  }
  // line clues: on cells whose clue edge faces a gap or the border
  board.lines = [];
  for (let c = 0; c < n; c++) for (const dir of board.geo.lineDirs) {
    const [x, y] = board.pos[c], p = board.geo.behind(x, y, dir);
    if (!board.geo.starts(x, y, dir) || (p && board.idx[p[1] * board.w + p[0]] >= 0)) continue;
    if (rng() > 0.3) continue;
    const line = makeLine(board, c, dir, PLAIN);
    if (line.cells.length < 2 || line.cells.length > 10) continue;
    const hon = line.cells.filter((v) => board.honey[v]).length;
    if (hon >= 2 && rng() < t.runs) line.mod = isTogether(line.cells.map((v) => board.honey[v] === 1), false) ? TOGETHER : APART;
    const at = (l) => [...(l.at ?? board.pos[l.cell]), l.dir];
    if (board.lines.some((m) => linesClash(at(m), at(line), board.geo))) continue;
    board.lines.push(line);
  }
  if (!board.lines.length) return null;
  // open start cells, one at a time: an empty cell next to an open one when there is one
  const empty = [...Array(n).keys()].filter((c) => !board.honey[c]);
  for (let k = 0; k < n; k++) {
    if (solve(board).solved) break;
    const shut = empty.filter((c) => !board.open[c]);
    if (!shut.length) return null;
    const near = shut.filter((c) => board.rings[c].some((v) => v >= 0 && board.open[v]));
    const pool = near.length && rng() < 0.7 ? near : shut;
    board.open[pool[Math.floor(rng() * pool.length)]] = 1;
  }
  const solved = solve(board);
  if (!solved.solved || board.open.every((o) => o)) return null;
  const got = Math.max(1, rate(board, solved).tier);
  if (got !== tier) return null;
  const level = serialize(board, { id: `try-${tiling}-${tier}`, tier, stars: starLines(board, tier, solved), par: Math.max(1, parSeconds(board, solved)) });
  return levelErrors(level).length ? null : level;
}

const out = [];
for (const tiling of ['oct', 'blocks']) for (const tier of [1, 2, 3]) {
  const t0 = Date.now();
  let level = null, seed = 1;
  for (; !level && Date.now() - t0 < 20000; seed++) level = attempt(makeRng(seed * 7919 + tier * 31 + (tiling === 'oct' ? 0 : 5)), tiling, tier);
  if (!level) throw new Error(`no ${tiling} level of tier ${tier} in 20 s`);
  console.log(`${tiling} tier ${tier}: seed ${seed - 1}, ${parse(level).n} cells, ${level.lines.length} lines, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  out.push(level);
}
writeFileSync(new URL('../../web/src/hive/dev/tiling-samples.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');

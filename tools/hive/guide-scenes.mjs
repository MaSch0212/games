// Searches small boards for the strategy guide's scenes (web/src/hive/game/guide-scenes.js): for each variation of each
// technique (core/tips.js VARIANTS) a tiny level whose next step, as a tip gives it, is that, with as few clues beside
// the ones the tip lights as possible, and nothing harder after it. Prints the best few per variation; the ones chosen
// are kept by hand. A third of the boards get a line clue (the variations with one need it).
//
//   node tools/hive/guide-scenes.mjs [technique | technique.variation ...] [--tries 200000] [--seed 1] [--w 5] [--h 4] [--cells 16] [--lines 0.33]
import { APART, TOGETHER, clueHolds, parse } from '../../web/src/hive/core/rules.js';
import { solve } from '../../web/src/hive/core/solver.js';
import { findTip, tipVariant, VARIANTS } from '../../web/src/hive/core/tips.js';
import { makeRng } from '../../web/src/hive/core/random.js';

const args = process.argv.slice(2);
const opt = (name, d) => { const i = args.indexOf('--' + name); return i >= 0 ? +args.splice(i, 2)[1] : d; };
const tries = opt('tries', 200000), seed = opt('seed', 1), maxW = opt('w', 5), maxH = opt('h', 4), maxN = opt('cells', 16), pLine = opt('lines', 0.33);
const ALL = Object.entries(VARIANTS).flatMap(([t, vs]) => vs.map((v) => `${t}.${v}`));
const want = args.length ? ALL.filter((id) => args.includes(id) || args.includes(id.split('.')[0])) : ALL;
const rng = makeRng(seed);
const pick = (a, b) => a + Math.floor(rng() * (b - a + 1));
/** How many clues a tip of the technique lights. */
const CLUES = { single: [1, 1], run: [1, 1], left: [0, 0], inside: [2, 2], overlap: [2, 2], holds: [3, 3], three: [3, 3], count: [1, 2] };
const DIRS = ['s', 'se', 'sw'];
const best = Object.fromEntries(want.map((t) => [t, []]));

for (let k = 0; k < tries; k++) {
  const w = pick(3, maxW), h = pick(2, maxH), pOpen = 0.15 + rng() * 0.4, pHoney = 0.25 + rng() * 0.35, runs = rng() < 0.3;
  const rows = [], marks = [];
  for (let y = 0; y < h; y++) {
    let r = '', m = '';
    for (let x = 0; x < w; x++) {
      if (rng() < 0.12) { r += '.'; m += '.'; continue; }
      const honey = rng() < pHoney, open = rng() < (honey ? pOpen * 0.3 : pOpen);
      r += honey ? (open ? 'H' : 'h') : open ? 'E' : 'e';
      m += honey ? '.' : runs && rng() < 0.3 ? (rng() < 0.5 ? 'c' : 'a') : 'n';
    }
    rows.push(r); marks.push(m);
  }
  const level = { w, h, rows, marks, lines: [] };
  let board;
  try { board = parse(level); } catch { continue; }
  if (rng() < pLine) { // one line clue, from a cell with nothing behind it
    const c = pick(0, board.n - 1), dir = DIRS[pick(0, 2)], behind = board.geo.behind(...board.pos[c], dir);
    if (behind && board.idx[behind[1] * w + behind[0]] >= 0) continue;
    level.lines = [[...board.pos[c], dir, '']];
    try { board = parse(level); } catch { continue; }
    if (board.lines[0].cells.length < 2) continue;
  }
  if (board.n < 5 || board.n > maxN) continue;
  // a run mark must be true
  let sound = true;
  for (let c = 0; c < board.n && sound; c++) if ((board.mark[c] === TOGETHER || board.mark[c] === APART) && !clueHolds(board, { kind: 'cell', cell: c })) sound = false;
  if (!sound) continue;
  const open0 = Uint8Array.from(board.open);
  const tip = findTip(board, open0);
  if (!tip || !(tip.tech in CLUES)) continue;
  const id = `${tip.tech}.${tipVariant(board, open0, tip)}`;
  if (!(id in best)) continue;
  // a line clue only where the variation is about one
  if (level.lines.length && !tip.from.some((f) => f[0] === 'l')) continue;
  const [lo, hi] = CLUES[tip.tech];
  if (tip.from.length < lo || tip.from.length > hi) continue;
  if ((tip.tech === 'left' || tip.tech === 'count') !== tip.total) continue;
  const s = solve(board, { scale: 5 });
  if (!s.solved) continue;
  const hard = s.steps.filter((x) => x.grade > 1).length;
  if (hard > (['single', 'run', 'left'].includes(tip.tech) ? 0 : 1)) continue;
  const opens = [...open0].filter((o, c) => o && !board.honey[c]).length;
  const first = s.steps[0].cells.length;
  const caps = board.n - [...open0].reduce((a, b) => a + b, 0);
  const score = board.n + 3 * Math.max(0, opens - tip.from.length) + (first > 3 ? first : 0) + (caps < 3 ? 5 : 0) + [...open0].filter((o, c) => o && board.honey[c]).length * (tip.tech === 'left' ? 0 : 2);
  const list = best[id];
  const key = JSON.stringify(level);
  if (list.some((x) => x.key === key)) continue;
  list.push({ score, key, level, tip, steps: s.steps.map((x) => `${x.grade}${x.tech ? ':' + x.tech : ''}(${x.cells.length})`).join(' ') });
  list.sort((a, b) => a.score - b.score);
  list.length = Math.min(list.length, 4);
}
for (const t of want) {
  console.log(`\n== ${t}`);
  for (const x of best[t]) console.log(`score ${x.score}  { w: ${x.level.w}, h: ${x.level.h}, rows: ${JSON.stringify(x.level.rows)}, marks: ${JSON.stringify(x.level.marks)}${x.level.lines.length ? `, lines: ${JSON.stringify(x.level.lines)}` : ''} }\n   tip cell ${x.tip.cell} from ${x.tip.from} steps ${x.steps}`);
}

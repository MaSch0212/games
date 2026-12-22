// What follows a tip: follows the tips through every level of the test pack (a tip at every move, which is not how a
// player asks: mostly when stuck). After a tip the player applies its clue in full (every cell those clues settle).
// Then either a single clue in view settles a cell it did not before, or only a harder step up to the level's grade
// has become possible (or easier than it was), or nothing has. Counted apart from `findTip`, to check its choice:
// "missed" is a tip that nothing easy follows although another tip there was to give had it.
// Run: node tools/hive/tip-leads.mjs (see docs/hive-difficulty.md, 2026-12-22).
import { readFileSync } from 'node:fs';
import { parse } from '../../web/src/hive/core/rules.js';
import { createSolver, solve, TOTAL_WINDOW } from '../../web/src/hive/core/solver.js';
import { findTip } from '../../web/src/hive/core/tips.js';

const pack = JSON.parse(readFileSync(new URL('../../web/src/hive/dev/pack.json', import.meta.url), 'utf8'));
const withOpen = (board, open, cells = []) => {
  const next = Uint8Array.from(open);
  for (const c of cells) next[c] = 1;
  return { ...board, open: next };
};
const keyOf = (srcs) => [...srcs].sort().join(',');
const grouped = (pairs) => {
  const groups = new Map();
  for (const [c, srcs] of pairs) {
    const k = keyOf(srcs);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(c);
  }
  return [...groups.values()];
};

/** The cells one clue in view settles by itself, with their clues. */
const direct = (board, open, cells) => {
  const r = solve(withOpen(board, open, cells), { maxLevel: 1, maxSteps: 1, useTotal: false, reveal: false });
  return (r.steps[0]?.cells ?? []).filter((c) => r.why.has(c)).map((c) => [c, r.why.get(c)]);
};

/**
 * Every tip there is to give up to the level's grade: `tips` (the cells one set of clues settles, with the grade),
 * and `reach` (cell -> the lowest grade that settles it from the board as it stands).
 */
const position = (board, open, tier) => {
  const reach = new Map(), tips = [];
  const easy = solve(withOpen(board, open), { maxLevel: 1, maxSteps: 1, useTotal: false, reveal: false });
  for (const c of easy.steps[0]?.cells ?? []) reach.set(c, 1);
  for (const cells of grouped(direct(board, open))) tips.push({ grade: 1, cells });
  const solvers = [createSolver(withOpen(board, open), { useTotal: false })];
  if (solvers[0].unknown <= TOTAL_WINDOW) solvers.push(createSolver(withOpen(board, open)));
  for (let g = 2; g <= tier; g++) {
    const here = [];
    for (const s of solvers) {
      const found = [...s.peek(g)].filter(([c]) => !reach.has(c));
      for (const cells of grouped(found.map(([c, b]) => [c, b.srcs]))) tips.push({ grade: g, cells });
      here.push(...found.map(([c]) => c));
    }
    for (const c of here) reach.set(c, g);
  }
  return { reach, tips };
};

/** What follows these cells: 'single' (a clue in view settles something new), 'harder' (a step up to the grade), ''. */
const after = (board, open, tip, tier, pos, known) => {
  // (after a harder step, what single clues reach anyway one after the other is no news)
  const old = new Set([...known, ...(tip.grade > 1 ? [...pos.reach].filter(([, g]) => g === 1).map(([c]) => c) : [])]);
  if (direct(board, open, tip.cells).some(([c]) => !old.has(c) && !tip.cells.includes(c))) return 'single';
  const s = createSolver(withOpen(board, open, tip.cells));
  for (let g = 2; g <= tier; g++) for (const c of s.peek(g).keys()) if ((pos.reach.get(c) ?? Infinity) > g) return 'harder';
  return '';
};

const rows = {};
for (const l of pack) {
  const board = parse(l);
  const open = Uint8Array.from(board.open);
  const r = (rows[l.tier] ??= { tips: 0, single: 0, harder: 0, nothing: 0, missedSingle: 0, missedHarder: 0, past: 0, several: 0 });
  for (let guard = 0; guard < 3000; guard++) {
    const tip = findTip(board, open, { top: l.tier });
    if (!tip) break;
    const pos = position(board, open, l.tier);
    const known = direct(board, open).map(([c]) => c);
    // the tip among those there are to give (a trial, or a step above the level's grade, is in none: by itself then)
    // (a tip of several cells: those, each settled by one clue)
    const mine = tip.cells ? { grade: 1, cells: tip.cells.map((x) => x.cell) }
      : pos.tips.find((t) => t.cells.includes(tip.cell)) ?? { grade: 6, cells: [tip.cell] };
    const left = board.honey.length - open.reduce((a, b) => a + b, 0) - mine.cells.length;
    if (left > 0) {
      const what = after(board, open, mine, l.tier, pos, known);
      r.tips++;
      r[what || 'nothing']++;
      if (mine.grade > Math.min(...pos.tips.map((t) => t.grade), 6)) r.past++;
      if (tip.cells) r.several++;
      if (what !== 'single') {
        const others = pos.tips.filter((t) => t !== mine).map((t) => after(board, open, t, l.tier, pos, known));
        if (others.includes('single')) r.missedSingle++;
        else if (!what && others.includes('harder')) r.missedHarder++;
      }
    }
    for (const c of mine.cells) open[c] = 1;
  }
}
const cols = ['tips', 'single', 'harder', 'nothing', 'missedSingle', 'missedHarder', 'past', 'several'];
console.log('tier | tips | a single clue follows | only a harder step | nothing | missed: another tip had a single clue | missed: another made a harder step possible | past an easier step | of several cells');
const sum = Object.fromEntries(cols.map((k) => [k, 0]));
for (const [t, r] of Object.entries(rows)) {
  console.log([t, ...cols.map((k) => r[k])].join(' | '));
  for (const k of cols) sum[k] += r[k];
}
console.log(['all', ...cols.map((k) => sum[k])].join(' | '));

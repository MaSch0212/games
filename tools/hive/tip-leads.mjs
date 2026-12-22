// How often a tip leads nowhere: follows the tips through every level of the test pack. After a tip the player applies
// its clue (every cell that clue settles by itself); the tip "leads on" when a cell can then be worked out from one
// clue in view that could not before. Run: node tools/hive/tip-leads.mjs (see docs/hive-difficulty.md).
import { readFileSync } from 'node:fs';
import { parse, HIDDEN, RADIUS } from '../../web/src/hive/core/rules.js';
import { createSolver, solve } from '../../web/src/hive/core/solver.js';
import { findTip } from '../../web/src/hive/core/tips.js';

const pack = JSON.parse(readFileSync(new URL('../../web/src/hive/dev/pack.json', import.meta.url), 'utf8'));
// the cells one clue in view settles by itself, by clue: Map(srcs -> cells)
const direct = (board, open) => {
  const now = { ...board, open: Uint8Array.from(open) };
  const r = solve(now, { maxSteps: 1, useTotal: false });
  const groups = new Map();
  const step = r.steps[0];
  if (!step || step.grade > 1) return groups;
  for (const c of step.cells) {
    const why = r.why.get(c);
    if (!why || !why.every((s) => s[0] !== 'c' || open[+s.slice(1)])) continue;
    const k = why.join(',');
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(c);
  }
  return groups;
};
const flat = (g) => new Set([...g.values()].flat());
const freshAfter = (board, open, cells, before) => {
  const o = Uint8Array.from(open); for (const c of cells) o[c] = 1;
  let n = 0; for (const c of flat(direct(board, o))) if (!before.has(c)) n++;
  return n;
};
// the cells of the harder step a tip comes from, by the clues that settle them (as `findTip` finds the step)
const harder = (board, open) => {
  const now = { ...board, open: Uint8Array.from(open) };
  let r = solve(now, { maxSteps: 1, useTotal: false });
  if (!r.steps.length || r.steps[0].grade > 1) {
    const t = solve(now, { maxSteps: 1 });
    if (t.steps.length && (!r.steps.length || t.steps[0].grade < r.steps[0].grade)) r = t;
  }
  const groups = new Map();
  for (const c of r.steps[0]?.cells ?? []) {
    const k = r.why.get(c)?.join(',') ?? 'cell' + c;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(c);
  }
  return groups;
};
// the cells the clues of a tip settle together, for a tip that passed over the easiest step (`pastDeadEnd`)
const pastGroup = (board, open, tip) => {
  const key = [...tip.from, ...(tip.total ? ['total'] : [])].sort().join(',');
  for (const useTotal of [false, true]) {
    const s = createSolver({ ...board, open: Uint8Array.from(open) }, { useTotal });
    for (let g = 2; g <= 5; g++) {
      const found = s.peek(g);
      if ([...(found.get(tip.cell)?.srcs ?? [])].sort().join(',') !== key) continue;
      return [...found.keys()].filter((c) => [...found.get(c).srcs].sort().join(',') === key);
    }
  }
  return [tip.cell];
};
const rows = {};
for (const l of pack) {
  const board = parse(l);
  const open = Uint8Array.from(board.open);
  const r = (rows[l.tier] ??= { easy: 0, easyDead: 0, easyDeadAlt: 0, hard: 0, hardDead: 0, hardDeadAlt: 0, past: 0, pastDead: 0, mute: 0, muteDead: 0 });
  for (let guard = 0; guard < 3000; guard++) {
    const tip = findTip(board, open, { top: l.tier });
    if (!tip) break;
    const groups = direct(board, open), before = flat(groups);
    const easy = tip.tech === 'single' || tip.tech === 'run';
    const steps = easy ? groups : harder(board, open);
    // (a tip on a cell the easiest step does not settle passed over that step)
    const past = ![...steps.values()].some((g) => g.includes(tip.cell));
    const mine = past ? pastGroup(board, open, tip) : [...steps.values()].find((g) => g.includes(tip.cell));
    const fresh = freshAfter(board, open, mine, before);
    const left = board.honey.length - open.reduce((a, b) => a + b, 0) - mine.length;
    const mute = tip.honey ? board.mark[tip.cell] !== RADIUS : board.mark[tip.cell] === HIDDEN;
    const dead = !fresh && left > 0;
    if (mute) { r.mute++; if (dead) r.muteDead++; }
    if (past) { r.past++; if (dead) r.pastDead++; }
    else if (easy) {
      r.easy++;
      if (dead) { r.easyDead++; if ([...groups.values()].some((g) => g !== mine && freshAfter(board, open, g, before) > 0)) r.easyDeadAlt++; }
    } else {
      r.hard++;
      if (dead) { r.hardDead++; if ([...steps.values()].some((g) => g !== mine && freshAfter(board, open, g, before) > 0)) r.hardDeadAlt++; }
    }
    for (const c of mine) open[c] = 1;
  }
}
console.log('tier | one-clue tips | lead nowhere | of those: another clue in view led on | harder tips | lead nowhere | of those: other clues of that step led on | tips past an easier step | lead nowhere | tips on honey or "?" | lead nowhere');
const sum = { easy: 0, easyDead: 0, easyDeadAlt: 0, hard: 0, hardDead: 0, hardDeadAlt: 0, past: 0, pastDead: 0, mute: 0, muteDead: 0 };
for (const [t, r] of Object.entries(rows)) { console.log(t, '|', r.easy, '|', r.easyDead, '|', r.easyDeadAlt, '|', r.hard, '|', r.hardDead, '|', r.hardDeadAlt, '|', r.past, '|', r.pastDead, '|', r.mute, '|', r.muteDead); for (const k in sum) sum[k] += r[k]; }
console.log('all', '|', sum.easy, '|', sum.easyDead, '|', sum.easyDeadAlt, '|', sum.hard, '|', sum.hardDead, '|', sum.hardDeadAlt, '|', sum.past, '|', sum.pastDead, '|', sum.mute, '|', sum.muteDead);

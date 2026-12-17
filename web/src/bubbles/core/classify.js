// Bubbles: the classifier. A level's difficulty comes from how often a simple player wins it within its shots: the
// player takes the shot that clears the most (falls count double), or else one that puts the bubble next to its own
// colour, with some randomness. Many such games give a win rate; the size, the colours, the rows hidden above the
// screen and the slack (shots beyond par) add to it.
import { cellRow, groups, LOW_ROW, rand, shotsLeft } from './engine.js';
import { moves } from './solver.js';

const LABELS = ['Easy', 'Medium', 'Hard', 'Expert', 'Master'];
/** The lowest score of tiers 2 to 5. */
export const TIER_FROM = [15, 23, 34, 47];

function sameNeighbours(L, cells, cell, color) {
  let n = 0;
  for (let k = 0; k < 6; k++) { const j = L.nb[cell * 6 + k]; if (j >= 0 && cells[j] === color) n++; }
  return n;
}

/** One game of the simple player. Returns whether it won. */
export function playout(L, st0, seed) {
  let s = seed >>> 0;
  const r01 = () => { const [n, u] = rand(s); s = n; return u; };
  let st = st0;
  while (st.left > 0 && shotsLeft(L, st) > 0) {
    const ms = moves(L, st);
    if (!ms.length) return false;
    let best = null, bestScore = -Infinity;
    for (const m of ms) {
      const r = m.result;
      const gain = r.popped.length + 2 * r.dropped.length;
      const colour = m.swap ? st.next : st.cur;
      // a bubble left behind next to its own colour is worth something, low on the board more (it stays in view)
      const build = sameNeighbours(L, st.cells, m.cell, colour) * 0.8 + cellRow(L, m.cell) * 0.02;
      const score = (gain > 0 ? 10 + gain : build) + r01() * 2.5;
      if (score > bestScore) { bestScore = score; best = m; }
    }
    st = best.result.state;
  }
  return st.left === 0;
}

/**
 * The difficulty of a level: { score (0-100), tier (1-5), label, winRate }. `games`: how many playouts.
 */
export function classify(L, st, { games = 24, seed = 7 } = {}) {
  let wins = 0;
  for (let g = 0; g < games; g++) if (playout(L, st, seed + g * 7919)) wins++;
  const winRate = wins / games;
  const def = L.def;
  const colours = new Set(def.rows.join('').replace(/\./g, '')).size;
  const hidden = Math.max(0, def.rows.length - 1 - LOW_ROW);
  const slack = def.shots - def.par;
  const bubbles = st.left;
  const singles = groups(L, st.cells).filter((n) => n === 1).length;
  const score = Math.max(0, Math.min(100, Math.round(
    (1 - winRate) * 55 + (colours - 3) * 6 + hidden * 1.2 + Math.min(bubbles, 180) * 0.08
    + singles * 0.25 - Math.min(slack, 10) * 1.5 + 8,
  )));
  let tier = 1;
  while (tier < 5 && score >= TIER_FROM[tier - 1]) tier++;
  return { score, tier, label: LABELS[tier - 1], winRate };
}

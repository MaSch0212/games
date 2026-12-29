// The editor's check of a player's own level, and its Generate: what the Workshop's web workers run.
import { compile } from './board.js';
import { LABELS, rate } from './classify.js';
import { PLAN } from './generator.js';
import { makeLevel } from './level.js';
import { resultOf } from './play.js';
import { solve } from './solver.js';

/**
 * The check of a level: { status: 'ok', par, tier, label, features, solution (its taps) }, { status: 'unsolvable' }, { status: 'unknown' } (too
 * much to search) or { status: 'invalid', errors } (board.js compile).
 * @param {import('./types').Layout} level
 */
export function checkLevel(level, { beam = 2000, ms = 20000 } = {}) {
  const B = compile(level, { now: true });
  if (B.errors) return { status: 'invalid', errors: B.errors };
  const r = solve(B, undefined, { beam, ms });
  if (r.status !== 'solved') return { status: r.status === 'stuck' ? 'unsolvable' : 'unknown' };
  const { tier, features } = rate(B);
  return { status: 'ok', par: resultOf(r), tier, label: LABELS[tier - 1], features, solution: r.taps };
}

/**
 * A level of `tier` on the board drawn in `level` (where it has cells; boxes, trays and the rest are made anew), with extras by
 * chance (`allow`, `pick` as level.js makeLevel).
 * @param {{ level: import('./types').Layout, tier: number, allow?: string[] | null, pick?: string[] | null, seed?: number, timeMs?: number }} opts
 * @returns {import('./types').Made | null}
 */
export function fillBoard({ level, tier, allow = null, pick = null, seed = 1, timeMs = 15000 }) {
  const w = level.rows[0].length, h = level.rows.length, at = Uint8Array.from(level.rows.join(''), (c) => (c === '#' ? 0 : 1));
  const cells = at.reduce((a, b) => a + b, 0), plan = PLAN[tier];
  // a small board carries fewer colours than its difficulty has elsewhere, and its belt need not fill as much
  const colors = plan.colors.map((n) => Math.max(1, Math.min(n, Math.round(cells / 2.5))));
  return makeLevel({ tier, allow, pick, seed, timeMs, shape: { w, h, at }, plan: { ...plan, colors, boxes: [cells, cells], full: Math.min(2, tier - 1) } });
}

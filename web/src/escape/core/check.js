// The editor's check of a player's own level, and its Generate: what the Workshop's web workers run.
import { compile } from './board.js';
import { LABELS, rate } from './classify.js';
import { makeLevel } from './level.js';
import { PLAN } from './generator.js';
import { solve } from './solver.js';

/**
 * The check of a level: { status: 'ok', par, tier, label, features, solution (its moves) }, { status: 'unsolvable' }, { status: 'unknown' } (too
 * much to search) or { status: 'invalid', errors } (board.js compile).
 * @param {import('./types').Layout} level
 */
export function checkLevel(level, { maxStates = 2500000, ms = 20000 } = {}) {
  const B = compile(level);
  if (B.errors) return { status: 'invalid', errors: B.errors };
  const r = solve(B, undefined, { maxStates, ms });
  if (r.status !== 'solved') return { status: r.status === 'stuck' ? 'unsolvable' : 'unknown' };
  const { tier, features } = rate(B, r);
  return { status: 'ok', par: r.par, tier, label: LABELS[tier - 1], features, solution: r.moves };
}

/**
 * A level of `tier` in the field drawn in `level` (its floor; exits, blocks and the rest are made anew), with extras by
 * chance (`allow`, `pick` as level.js makeLevel).
 * @param {{ level: import('./types').Layout, tier: number, allow?: string[] | null, pick?: string[] | null, seed?: number, timeMs?: number }} opts
 * @returns {import('./types').Made | null}
 */
export function fillField({ level, tier, allow = null, pick = null, seed = 1, timeMs = 20000 }) {
  // the field without its frame of walls: the generator puts that round it
  const w = level.rows[0].length - 2, h = level.rows.length - 2, at = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) at[y * w + x] = /[.a-gt-z]/.test(level.rows[y + 1][x + 1]) ? 1 : 0;
  const cells = at.reduce((a, b) => a + b, 0), plan = PLAN[tier];
  // a small field carries fewer colours than its difficulty has elsewhere
  const colors = plan.colors.map((n) => Math.max(2, Math.min(n, Math.round(cells / 6))));
  return makeLevel({ tier, allow, pick, seed, timeMs, mask: { w, h, at, kind: 'drawn' }, plan: { ...plan, colors }, maxStates: tier >= 4 ? 90000 : 40000 });
}

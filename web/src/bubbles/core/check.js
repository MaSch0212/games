// Bubbles: checks a level built in the editor (the Workshop). First whether it can be played at all, then the solver's
// fewest shots (par) and the same judge as the campaign's (judge.js) for the shot limit, the best known score and the
// star lines. The difficulty is the tier whose par window and skill band the level fits best: an author's level is
// not made for a tier, so no rule of a tier rejects it.
import { cellRow, charCell, COLORS, featuresOf, FLY, initialState, isKey, isLock, KEY, LOCK, loadLevel } from './engine.js';
import { play, judge, quantile } from './judge.js';
import { solvePoints } from './solver.js';
import { LABELS, TIERS } from './tiers.js';

export const MAX_ROWS = 100;
export const EDITOR_COLS = 11;

/**
 * The level's definition as the engine plays it: a level with fireflies has their goal.
 * @param {{ rows: string[], seed: number, powers?: boolean }} level
 * @returns {{ cols: number, rows: string[], seed: number, goal?: string, powers?: boolean }}
 */
export function editorDef({ rows, seed, powers }) {
  /** @type {{ cols: number, rows: string[], seed: number, goal?: string, powers?: boolean }} */
  const def = { cols: EDITOR_COLS, rows, seed: seed >>> 0 };
  if (rows.some((r) => [...r].some((ch) => { const v = charCell(ch); return v >= FLY && v <= FLY + COLORS; }))) def.goal = 'fireflies';
  if (powers) def.powers = true;
  return def;
}

/**
 * What stops a level from being played, as message keys: 'empty' (no bubble), 'tall' (more than MAX_ROWS rows),
 * 'floating' (bubbles that hang on nothing: they would fall at once), 'lock' (a lock without a key of its colour).
 */
export function levelErrors(rows) {
  const errors = [];
  if (rows.length > MAX_ROWS) errors.push('tall');
  const L = loadLevel({ cols: EDITOR_COLS, rows, shots: 0 });
  const cells = initialState(L).cells;
  let any = false;
  const held = new Uint8Array(L.N), todo = [];
  for (let i = 0; i < L.N; i++) {
    if (!cells[i]) continue;
    any = true;
    if (cellRow(L, i) === 0) { held[i] = 1; todo.push(i); }
  }
  if (!any) return ['empty'];
  while (todo.length) {
    const i = todo.pop();
    for (let k = 0; k < 6; k++) { const j = L.nb[i * 6 + k]; if (j >= 0 && cells[j] && !held[j]) { held[j] = 1; todo.push(j); } }
  }
  for (let i = 0; i < L.N; i++) if (cells[i] && !held[i]) { errors.push('floating'); break; }
  const keys = new Set(), locks = new Set();
  for (const v of cells) { if (isKey(v)) keys.add(v - KEY); if (isLock(v)) locks.add(v - LOCK); }
  if ([...locks].some((c) => !keys.has(c))) errors.push('lock');
  return errors;
}

/** The tier a level fits best: its par in the tier's window and the casual player's extra shots in its band. */
export function fitTier(par, excess) {
  const off = (x, [lo, hi]) => (x < lo ? lo - x : x > hi ? x - hi : 0);
  let best = 1, bestD = Infinity;
  TIERS.forEach((t, k) => {
    const d = off(par, t.judge.par) + 0.5 * off(excess, t.judge.band);
    if (d < bestD) { best = k + 1; bestD = d; }
  });
  return best;
}

/**
 * Checks a level: { status: 'invalid', errors } | { status: 'unsolvable' } (the solver found no way to clear it) |
 * { status: 'unknown' } (it ran out of time) | { status: 'ok', par, shots, points, stars, tier, label, mech, solution }.
 * `deadline`: a Date.now() time the solver must stop at.
 * @param {{ rows: string[], seed: number, powers?: boolean }} level
 */
export function checkLevel(level, { deadline = Date.now() + 10000, beam } = {}) {
  const errors = levelErrors(level.rows);
  if (errors.length) return { status: 'invalid', errors };
  const def = editorDef(level);
  // room for the solver and the simulated players: a tall level takes many shots, and a narrower search to be done in time
  const most = Math.max(60, level.rows.length * 3);
  beam ??= level.rows.length > 40 ? 30 : 120;
  const L = loadLevel({ ...def, shots: most + 20 });
  const sol = solvePoints(L, initialState(L), { beam, deadline, maxShots: most });
  if (!sol) return { status: Date.now() > deadline ? 'unknown' : 'unsolvable' };
  const greedy = play(L, 'greedy', 1);
  const casual = [];
  for (let g = 0; g < 8; g++) casual.push(play(L, 'casual', 11 + g * 7919));
  const excess = quantile(casual.map((g) => (g.won ? g.shots : Math.max(99, most + 39))), 0.5) - sol.shots;
  const tier = fitTier(sol.shots, excess);
  const j = judge(def, sol, tier, { collect: true, beam, greedy, room: most + 20 });
  if (!j.stars) return { status: 'unknown' };
  return {
    status: 'ok', par: j.par, shots: j.shots, points: j.points, stars: j.stars, tier, label: LABELS[tier - 1],
    mech: featuresOf(def), solution: j.solution,
  };
}

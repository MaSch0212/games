// A Master of Endless made from a seed: a very hard board that was grown beforehand (seeds.js, tools/escape/build-seeds.mjs).
// A level with several knots is rare, so a search for one from nothing takes a second or half a minute, as luck has it. From
// a seed it takes as long as it may: the board is turned or mirrored, its colours are swapped, and then it is changed bit by
// bit, each change kept only while the level stays as hard.
import { compile } from './board.js';
import { knots, rate } from './classify.js';
import { change, draftOf, hopeful, idle, toLevel } from './generator.js';
import { makeRng, pick, shuffle } from './random.js';
import { solve } from './solver.js';

/** How hard these levels are: `tough` (classify.js knots) from and to, and the knots and the moves that make room they have at least. */
export const BAND = { from: 32, to: 48, knots: 2, extra: 7 };
/** How large a search one look may take. */
export const STATES = 30000;

/**
 * What a level is worth, or null when it cannot be cleared (or not within the search). `strict`: null too when its solution alone
 * shows that it is not in the band, which saves rating it.
 * @param {import('./types').Layout} level
 */
export function weigh(level, maxStates = STATES, strict = false) {
  const B = compile(level);
  if (B.errors || !hopeful(B)) return null;
  const r = solve(B, undefined, { maxStates });
  if (r.status !== 'solved') return null;
  if (strict && (r.extra < BAND.extra || knots(r.moves, 0).count < BAND.knots)) return null;
  const rating = rate(B, r);
  return { level, r, rating, ...knots(r.moves, rating.score) };
}
export const inBand = (x) => x.rating.tier === 5 && x.tough >= BAND.from && x.tough <= BAND.to && x.count >= BAND.knots && x.rating.extra >= BAND.extra;

/** The draft turned (`turn` quarter turns), mirrored when `flip`, its colours swapped by `colors` (index: the old one). */
export function turned(D, turn, flip, colors) {
  const across = turn % 2 === 1, W = across ? D.H : D.W, H = across ? D.W : D.H;
  const cell = (c) => {
    let x = c % D.W, y = (c / D.W) | 0, w = D.W, h = D.H;
    for (let i = 0; i < turn; i++) { [x, y] = [h - 1 - y, x]; [w, h] = [h, w]; }
    return y * W + (flip ? W - 1 - x : x);
  };
  const way = (d) => { const t = (d + turn) % 4; return flip && t % 2 ? 4 - t : t; };
  const map = (a, f = (v) => v) => { const out = new Uint8Array(W * H); a.forEach((v, c) => { out[cell(c)] = f(v); }); return out; };
  const col = (c) => (c ? colors[c] : 0), sorted = (cells) => cells.map(cell).sort((a, b) => a - b);
  return {
    ...D, W, H, floor: map(D.floor), mat: map(D.mat, col), paint: map(D.paint, col), paints: D.paints.map(col), colors: D.colors.map(col),
    exits: D.exits.map((e) => ({ ...e, cells: sorted(e.cells), dir: way(e.dir), color: col(e.color), other: col(e.other) })),
    blocks: D.blocks.map((b) => ({ ...b, cells: sorted(b.cells), color: col(b.color), inner: col(b.inner), axis: b.axis && across ? (b.axis === 'h' ? 'v' : 'h') : b.axis })),
  };
}

/** Whether a quarter turn would make another level of it: an exit of one cell with floor on two sides of it is read as one up or down (board.js). */
const upright = (D) => D.exits.some((e) => e.cells.length === 1 && [1, D.W].every((by) => D.floor[e.cells[0] - by] || D.floor[e.cells[0] + by]));
/** The seed's draft, turned, mirrored and in other colours, by chance. */
export function another(level, rng) {
  const D = draftOf(level);
  return turned(D, upright(D) ? 2 * Math.floor(rng() * 2) : Math.floor(rng() * 4), rng() < 0.5, [0, ...shuffle(rng, [1, 2, 3, 4, 5, 6, 7])]);
}

const sizeOf = (l) => Math.max(l.rows.length, l.rows[0].length) - 2;
/**
 * The seeds the Options allow: `allow` and `pick` as makeLevel's, `size` a name of FIELD_SIZES or 'auto'.
 * @param {any[]} seeds @param {{ allow?: string[] | null, pick?: string[] | null, size?: string }} opts @returns {any[]}
 */
export const seedsFor = (seeds, { allow = null, pick: only = null, size = 'auto' }) => seeds.filter((l) =>
  l.features.every((f) => (only ?? allow ?? l.features).includes(f)) && (!only?.length || l.features.length > 0)
  && (size === 'auto' || (size === 'large' ? sizeOf(l) >= 8 : size === 'medium' && sizeOf(l) <= 7)));

/** A new level from one of `seeds`: as makeLevel's, or null without a seed. `timeMs`: how long it may be changed; at most `changes` times. */
export function fromSeed(seeds, { seed = 1, timeMs = 1500, changes = 60 }) {
  if (!seeds.length) return null;
  const t0 = Date.now(), rng = makeRng(seed), from = pick(rng, seeds);
  let D = another(from, rng);
  const first = { level: toLevel(D), rating: { tier: 5, features: from.features }, r: { par: from.par } }, kept = [];
  while (kept.length < changes && Date.now() - t0 < timeMs) {
    const next = change(D, rng), x = next && weigh(toLevel(next), STATES, true);
    if (x && inBand(x) && from.features.every((f) => x.rating.features.includes(f))) { D = next; kept.push(x); }
  }
  // the last one whose extras all do something
  const last = kept.reverse().find((x) => !idle(x.level, x.r, from.features, STATES).length) ?? first;
  return { ...last.level, par: last.r.par, tier: 5, features: last.rating.features, exact: true };
}

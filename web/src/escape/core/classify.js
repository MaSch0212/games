// How hard a level is. Three things make one hard for a person: the moves that have to be spent on making room (`extra`:
// each has to be thought of, nothing on the board asks for it), how much there is to look at until the next block can leave
// (`looked`, from simulated games: five single moves are easy, five that only help together are not) and whether the
// nearest exit is a trap (`fails`), and a little how much there is to keep an eye on. Many blocks alone make a level long.
import { apply, burnt, isWon, movable, occupancy, reach, start, wayFree, waysOut } from './play.js';
import { makeRng, shuffle } from './random.js';
import { canGoWrong } from './solver.js';

export const TIERS = ['easy', 'medium', 'hard', 'expert', 'master'];
export const LABELS = ['Easy', 'Medium', 'Hard', 'Expert', 'Master'];
/** The score from which on a level is Medium, Hard, Expert, Master. */
export const LINES = [6, 10, 14, 19.5];
/** The middle of each tier's scores, what the generator aims at. */
export const AIM = [4, 8, 12, 16.7, 23];
export const tierOf = (score) => 1 + LINES.filter((l) => score >= l).length;

const GAMES = 3, SIGHT = 1200, TRIES = 3, LOST = 100;

/**
 * How much somebody has to think who looks ahead: they take an exit when there is one, else search for the nearest one, all
 * they can do with one move, with two, and so on, and go there. `looked`: the positions looked at in a whole game, `fails`:
 * how often the nearest exit led to where nothing goes on (or no further than SIGHT positions) and they started over; both
 * the middle of several games. Fuses that would run out are seen.
 */
export function think(B, seed = 1, games = GAMES) {
  const risky = canGoWrong(B);
  const rng = makeRng(seed), occ = new Uint8Array(B.n), looked = [], fails = [];
  const n = B.blocks.length, codes = new Uint16Array(2 * n + B.exits.length + 1);
  const key = (S) => { codes.set(S.pos); codes.set(S.skin, n); codes.set(S.used, 2 * n); codes[codes.length - 1] = S.moves % 2; return String.fromCharCode.apply(null, codes); };
  /** All moves of S: through exits, or else the others. */
  const moves = (S, exits) => {
    const out = [];
    occupancy(B, S, occ);
    for (let b = 0; b < B.blocks.length; b++) {
      if ((exits && !B.blocks[b].color) || !movable(B, S, b) || (exits && !wayFree(B, S, b, occ))) continue;
      const list = reach(B, S, b, occ);
      if (exits) { for (const p of list) for (const l of waysOut(B, S, b, p, occ)) out.push([b, p, l.dir]); } else for (let i = 1; i < list.length; i++) out.push([b, list[i]]);
    }
    return out;
  };
  /** The state after the nearest exit, or null; n: positions looked at. */
  const nearest = (S) => {
    let layer = [S], n = 0;
    const seen = new Set([key(S)]);
    while (layer.length) {
      for (const T of shuffle(rng, layer)) {
        n++;
        const outs = moves(T, true).map((m) => apply(B, T, m)).filter((t) => burnt(B, t) < 0);
        if (outs.length) return { to: outs[Math.floor(rng() * outs.length)], n };
      }
      const next = [];
      for (const T of layer) {
        for (const m of moves(T, false)) {
          const t = apply(B, T, m), k = key(t);
          if (seen.has(k) || burnt(B, t) >= 0) continue;
          seen.add(k);
          next.push(t);
        }
        if (seen.size > SIGHT) break;
      }
      if (seen.size > SIGHT) {
        for (const T of next) { n++; const outs = moves(T, true).map((m) => apply(B, T, m)).filter((t) => burnt(B, t) < 0); if (outs.length) return { to: outs[0], n }; }
        return { to: null, n: risky ? LOST : n }; // (most likely lost, and somebody who sees that does not look on)
      }
      layer = next;
    }
    return { to: null, n: 0 }; // nothing goes on: that is seen without looking at it all
  };
  for (let g = 0; g < games; g++) {
    let S = start(B), n = 0, f = 0;
    while (!isWon(B, S) && f < TRIES) {
      const r = nearest(S);
      n += r.n;
      if (r.to) S = r.to; else { f++; if (f < TRIES) S = start(B); }
    }
    looked.push(n / (1 + f));
    fails.push(f);
  }
  const middle = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  return { looked: middle(looked), fails: middle(fails) };
}

/**
 * The knots of a solution: where two or more moves in a row have to make room before the next block can leave. A level with one
 * is over once that is undone, so `tough`, what a Master of Endless is chosen by, counts each and how deep they are.
 * @param {import('./types').Move[]} moves @param {number} score the level's (rate)
 */
export function knots(moves, score) {
  let count = 0, deep = 0, run = 0;
  for (const m of [...moves, [0, 0, 0]]) {
    if (m.length === 2) run++;
    else { if (run > 1) { count++; deep += run - 1; } run = 0; }
  }
  return { count, deep, tough: score + 2 * count + deep };
}

/** How many of the extras (features.js) a compiled level uses. */
export function featuresOf(B) {
  const f = [];
  const any = (t) => B.blocks.some(t);
  if (any((b) => !b.color && !b.crate)) f.push('stone');
  if (any((b) => b.axis)) f.push('arrow');
  if (any((b) => b.ice)) f.push('ice');
  if (B.layers) f.push('layer');
  if (any((b) => b.crate)) f.push('crate');
  if (any((b) => b.lock)) f.push('lock');
  if (B.shutters) f.push('shutter');
  if (B.exits.some((e) => e.ice)) f.push('frost');
  if (B.exits.some((e) => e.lock)) f.push('latch');
  if (B.changes) f.push('change');
  if (B.counts) f.push('count');
  if (B.mats) f.push('mat');
  if (B.paints) f.push('paint');
  if (B.fuses) f.push('fuse');
  return f;
}

/**
 * The rating of a solved level (`r`: solver.js solve).
 * @param {import('./types').Board} B @param {{ extra?: number }} r @returns {import('./types').Rating}
 */
export function rate(B, r, seed = 1) {
  const { looked, fails } = think(B, seed), features = featuresOf(B);
  const score = Math.max(0, 1.55 * r.extra + 1.55 * Math.log2(1 + looked) + 0.1 * B.need + 0.5 * features.length + 0.8 * fails - 3.5);
  return { score: Math.round(score * 100) / 100, tier: tierOf(score), extra: r.extra, looked: Math.round(looked), fails, features };
}

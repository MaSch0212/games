// How hard a level is. Three things make one hard for a person: the moves that have to be spent on making room (`extra`:
// each has to be thought of, nothing on the board asks for it), how long somebody who only tries things wanders about
// until the board is clear (`wander`, from simulated games), and how much there is to keep an eye on.
import { apply, isWon, movable, occupancy, reach, start, waysOut } from './play.js';
import { makeRng } from './random.js';

export const TIERS = ['easy', 'medium', 'hard', 'expert', 'master'];
export const LABELS = ['Easy', 'Medium', 'Hard', 'Expert', 'Master'];
/** The score from which on a level is Medium, Hard, Expert, Master. */
export const LINES = [6, 10, 14, 18.5];
/** The middle of each tier's scores, what the generator aims at. */
export const AIM = [4, 8, 12, 16.2, 21];
export const tierOf = (score) => 1 + LINES.filter((l) => score >= l).length;

const GAMES = 14, LIMIT = 400;

/**
 * How many moves besides those through exits a player makes who takes an exit when there is one and else drags any block
 * anywhere: the middle of several games, each at most LIMIT (one that is stuck starts over and counts on). Fuses do not
 * count here: somebody who sees one burn deals with it first.
 */
export function wander(B, seed = 1, games = GAMES) {
  const rng = makeRng(seed), occ = new Uint8Array(B.n), all = [];
  for (let g = 0; g < games; g++) {
    let S = start(B), n = 0, idle = 0;
    while (n < LIMIT && !isWon(B, S)) {
      occupancy(B, S, occ);
      const outs = [], rest = [];
      for (let b = 0; b < B.blocks.length; b++) {
        if (!movable(B, S, b)) continue;
        const list = reach(B, S, b, occ);
        for (const p of list) for (const l of waysOut(B, S, b, p, occ)) outs.push([b, p, l.dir]);
        if (list.length > 1) rest.push([b, list]);
      }
      if (outs.length) { S = apply(B, S, outs[Math.floor(rng() * outs.length)]); idle = 0; }
      else if (rest.length) {
        const [b, list] = rest[Math.floor(rng() * rest.length)];
        S = apply(B, S, [b, list[1 + Math.floor(rng() * (list.length - 1))]]);
        n++; idle++;
      } else { S = start(B); n += 5; idle = 0; }
      // nothing has left for long: something may have gone wrong for good
      if (idle > 60) { S = start(B); n += 5; idle = 0; }
    }
    all.push(Math.min(n, LIMIT));
  }
  all.sort((a, b) => a - b);
  return all[all.length >> 1];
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
  const w = wander(B, seed), features = featuresOf(B);
  const score = 1.55 * r.extra + 0.95 * Math.log2(1 + w) + 0.14 * B.need + 0.45 * features.length + (B.fuses ? 0.8 : 0);
  return { score: Math.round(score * 100) / 100, tier: tierOf(score), extra: r.extra, wander: w, features };
}
